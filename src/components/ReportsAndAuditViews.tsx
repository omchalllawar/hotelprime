import React, { useCallback, useEffect, useState } from 'react';
import { Download, Plus, Printer } from 'lucide-react';
import { api } from '../lib/api.ts';
import { formatCurrency, todayIsoDate } from '../shared/domain.ts';
import type { PaymentMethod } from '../shared/types.ts';
import {
  LoadingRows,
  Modal,
  SectionHeader,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
} from './Ui.tsx';

export function ReportsView({
  onNotify,
}: {
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [type, setType] = useState<'revenue' | 'bookings' | 'expenses' | 'occupancy'>('revenue');
  const [from, setFrom] = useState('2026-01-01');
  const [to, setTo] = useState(todayIsoDate());
  const [report, setReport] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [expOpen, setExpOpen] = useState(false);
  const [expForm, setExpForm] = useState({
    category: 'UTILITIES',
    title: '',
    amount: 10000,
    expenseDate: todayIsoDate(),
    vendor: '',
    paymentMethod: 'ONLINE' as PaymentMethod,
    notes: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ type, from, to });
      const res = await api.get(`/api/reports?${qs}`);
      setReport(res);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to generate report.');
    } finally {
      setLoading(false);
    }
  }, [from, onNotify, to, type]);

  useEffect(() => {
    load();
  }, [load]);

  const exportCsv = async () => {
    try {
      const qs = new URLSearchParams({ type, from, to, format: 'csv' });
      const csvText = await api.get<string>(`/api/reports?${qs}`);
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hotelprime-${type}-${from}-to-${to}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to export CSV.');
    }
  };

  const logExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/expenses', expForm);
      onNotify('success', 'Expense recorded.');
      setExpOpen(false);
      setExpForm({
        category: 'UTILITIES',
        title: '',
        amount: 10000,
        expenseDate: todayIsoDate(),
        vendor: '',
        paymentMethod: 'ONLINE',
        notes: '',
      });
      setType('expenses');
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not log expense.');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Reports & Analytics"
        subtitle="Filter live operational reports by date range, log property expenses, export CSV, or print statements."
        action={
          <>
            <button type="button" onClick={() => setExpOpen(true)} className={btnSecondary}>
              <Plus className="w-4 h-4" />
              Log Expense
            </button>
            <button type="button" onClick={() => window.print()} className={btnSecondary}>
              <Printer className="w-4 h-4" />
              Print
            </button>
            <button type="button" onClick={exportCsv} className={btnPrimary}>
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          </>
        }
      />

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="rp-type" className={labelClass}>Report Type</label>
          <select id="rp-type" className={inputClass} value={type} onChange={(e) => setType(e.target.value as any)}>
            <option value="revenue">Revenue & Payments</option>
            <option value="bookings">Bookings Summary</option>
            <option value="expenses">Property Expenses</option>
            <option value="occupancy">Room Occupancy</option>
          </select>
        </div>
        <div>
          <label htmlFor="rp-from" className={labelClass}>From</label>
          <input id="rp-from" type="date" className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label htmlFor="rp-to" className={labelClass}>To</label>
          <input id="rp-to" type="date" className={inputClass} value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>

      {report && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-800 bg-[#0F1629] px-4 py-3.5">
            <p className="text-xs text-slate-400">Revenue Total</p>
            <p className="mt-1 font-mono text-xl font-semibold text-emerald-400 tabular-nums">{formatCurrency(report.summary.revenueTotal)}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0F1629] px-4 py-3.5">
            <p className="text-xs text-slate-400">Expenses Total</p>
            <p className="mt-1 font-mono text-xl font-semibold text-amber-400 tabular-nums">{formatCurrency(report.summary.expenseTotal)}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0F1629] px-4 py-3.5">
            <p className="text-xs text-slate-400">Net Operating Margin</p>
            <p className={`mt-1 font-mono text-xl font-semibold tabular-nums ${report.summary.netProfit >= 0 ? 'text-white' : 'text-red-400'}`}>
              {formatCurrency(report.summary.netProfit)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0F1629] px-4 py-3.5">
            <p className="text-xs text-slate-400">Bookings in Range</p>
            <p className="mt-1 font-mono text-xl font-semibold text-blue-400 tabular-nums">{report.summary.bookingCount}</p>
          </div>
        </div>
      )}

      {loading || !report ? (
        <LoadingRows />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629] print-surface">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
                {report.headers.map((h: string) => (
                  <th key={h} className="text-left px-4 py-3 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {report.rows.map((row: unknown[], idx: number) => (
                <tr key={idx} className="hover:bg-slate-800/30">
                  {row.map((cell, ci) => {
                    const hdr = String(report.headers[ci] || '').toLowerCase();
                    const isMoney = hdr.includes('amount') || hdr.includes('total') || hdr.includes('rate');
                    return (
                      <td key={ci} className="px-4 py-2.5 text-xs text-slate-200 font-mono tabular-nums whitespace-nowrap">
                        {typeof cell === 'number' && isMoney ? formatCurrency(cell) : String(cell)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={expOpen} title="Log Property Expense" onClose={() => setExpOpen(false)}>
        <form onSubmit={logExpense} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ex-cat" className={labelClass}>Category</label>
              <select id="ex-cat" className={inputClass} value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}>
                {['UTILITIES', 'SUPPLIES', 'PAYROLL', 'MAINTENANCE', 'MARKETING', 'FNB'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ex-amt" className={labelClass}>Amount (INR)</label>
              <input id="ex-amt" type="number" min={1} required className={inputClass} value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <label htmlFor="ex-title" className={labelClass}>Title</label>
            <input id="ex-title" required className={inputClass} value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ex-vendor" className={labelClass}>Vendor</label>
              <input id="ex-vendor" required className={inputClass} value={expForm.vendor} onChange={(e) => setExpForm({ ...expForm, vendor: e.target.value })} />
            </div>
            <div>
              <label htmlFor="ex-date" className={labelClass}>Date</label>
              <input id="ex-date" type="date" required className={inputClass} value={expForm.expenseDate} onChange={(e) => setExpForm({ ...expForm, expenseDate: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setExpOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Save Expense</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function AuditView({
  onNotify,
}: {
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [data, setData] = useState<{ logs: any[]; roles: any[] } | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api
      .get('/api/audit-logs')
      .then(setData)
      .catch((err) => onNotify('error', err instanceof Error ? err.message : 'Unable to load audit logs.'));
  }, [onNotify]);

  if (!data) {
    return (
      <div>
        <SectionHeader title="Security & Audit Logs" />
        <LoadingRows />
      </div>
    );
  }

  const q = search.trim().toLowerCase();
  const filteredLogs = data.logs.filter(
    (l) =>
      !q ||
      String(l.actorName).toLowerCase().includes(q) ||
      String(l.action).toLowerCase().includes(q) ||
      String(l.summary).toLowerCase().includes(q) ||
      String(l.entityType).toLowerCase().includes(q),
  );

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Security & Audit Logs"
        subtitle="Role permission matrix and immutable record of operational changes."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {data.roles.map((r) => (
          <div key={r.id} className="rounded-xl border border-slate-800 bg-[#0F1629] p-4">
            <p className="text-sm font-semibold text-white">{r.label}</p>
            <p className="text-xs text-slate-400 mt-1">{r.description}</p>
          </div>
        ))}
      </div>

      <input
        className={`${inputClass} max-w-xs`}
        placeholder="Filter logs by actor, action, or summary..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
              <th className="text-left px-4 py-3 font-medium">Timestamp</th>
              <th className="text-left px-4 py-3 font-medium">Actor</th>
              <th className="text-left px-4 py-3 font-medium">Action</th>
              <th className="text-left px-4 py-3 font-medium">Target</th>
              <th className="text-left px-4 py-3 font-medium">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {filteredLogs.map((l) => (
              <tr key={l.id} className="hover:bg-slate-800/30">
                <td className="px-4 py-2.5 font-mono text-xs text-slate-400 whitespace-nowrap">{l.createdAt.slice(0, 19).replace('T', ' ')}</td>
                <td className="px-4 py-2.5 text-xs text-slate-200 whitespace-nowrap">{l.actorName}</td>
                <td className="px-4 py-2.5 font-mono text-xs text-violet-300 whitespace-nowrap">{l.action}</td>
                <td className="px-4 py-2.5 font-mono text-xs text-slate-400 whitespace-nowrap">{l.entityType} #{l.entityId}</td>
                <td className="px-4 py-2.5 text-xs text-slate-300">{l.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
