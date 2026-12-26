import React, { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Plus, RefreshCw } from 'lucide-react';
import { api } from '../lib/api.ts';
import { formatCurrency, type PortalSection } from '../shared/domain.ts';
import type { DashboardSummary } from '../shared/types.ts';
import { LoadingRows, SectionHeader, StatusLabel, btnPrimary, btnSecondary } from './Ui.tsx';

function KpiTile({
  label,
  value,
  meta,
  accent,
}: {
  label: string;
  value: string | number;
  meta?: string;
  accent?: 'emerald' | 'blue' | 'amber' | 'red' | 'violet';
}) {
  const valueTone =
    accent === 'emerald'
      ? 'text-emerald-400'
      : accent === 'blue'
        ? 'text-blue-400'
        : accent === 'amber'
          ? 'text-amber-400'
          : accent === 'red'
            ? 'text-red-400'
            : accent === 'violet'
              ? 'text-violet-300'
              : 'text-white';

  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#0F1629] px-4 py-3.5">
      <p className="text-xs text-slate-400">{label}</p>
      <p className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${valueTone}`}>{value}</p>
      {meta && <p className="mt-1 text-[11px] text-slate-500">{meta}</p>}
    </div>
  );
}

const tooltipStyle = {
  backgroundColor: '#0A101F',
  border: '1px solid #1E293B',
  borderRadius: '10px',
  fontSize: '12px',
  color: '#E2E8F0',
};

export function DashboardView({
  onNavigate,
  onNotify,
}: {
  onNavigate: (section: PortalSection) => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<DashboardSummary>('/api/dashboard');
      setData(res);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading || !data) {
    return (
      <div>
        <SectionHeader title="Executive Dashboard" subtitle="Live metrics calculated directly from database records." />
        <LoadingRows rows={8} />
      </div>
    );
  }

  const { kpis } = data;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Executive Dashboard"
        subtitle="Real-time hospitality overview calculated from reservations, folios, rooms, and expenses."
        action={
          <>
            <button type="button" onClick={load} className={btnSecondary} aria-label="Refresh dashboard">
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
            <button type="button" onClick={() => onNavigate('bookings')} className={btnPrimary}>
              <Plus className="w-4 h-4" />
              New Reservation
            </button>
          </>
        }
      />

      {/* 12 Live KPI Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiTile label="Total Rooms" value={kpis.totalRooms} meta="Active inventory" />
        <KpiTile label="Occupied" value={kpis.occupiedRooms} meta={`${kpis.occupancyPct}% occupancy`} accent="blue" />
        <KpiTile label="Available" value={kpis.availableRooms} meta="Ready for check-in" accent="emerald" />
        <KpiTile label="Reserved" value={kpis.reservedRooms} meta="Arrivals held" accent="amber" />
        <KpiTile label="Today's Revenue" value={formatCurrency(kpis.todayRevenue)} meta="Completed payments" accent="violet" />
        <KpiTile label="Monthly Revenue" value={formatCurrency(kpis.monthlyRevenue)} meta="Current month net" accent="emerald" />

        <KpiTile label="Total Customers" value={kpis.totalCustomers} meta="Registered guests" />
        <KpiTile label="Today's Check-ins" value={kpis.todayCheckIns} meta="Scheduled arrivals" accent="blue" />
        <KpiTile label="Today's Check-outs" value={kpis.todayCheckOuts} meta="Scheduled departures" accent="amber" />
        <KpiTile label="Pending Payments" value={formatCurrency(kpis.pendingPayments)} meta="Open folio balance" accent="amber" />
        <KpiTile label="Cancelled Bookings" value={kpis.cancelledBookings} meta="All-time cancellations" accent="red" />
        <KpiTile label="Occupancy Rate" value={`${kpis.occupancyPct}%`} meta={`${kpis.cleaningRooms} cleaning · ${kpis.maintenanceRooms} maint.`} accent="violet" />
      </div>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-[#0F1629] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Monthly Revenue</h2>
              <p className="text-xs text-slate-400">Net settled payments over the last 6 months</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs text-violet-400 hover:text-violet-300 inline-flex items-center gap-1 cursor-pointer"
            >
              Reports <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.monthlyRevenueSeries}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#7C3AED" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748B" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val: any) => [formatCurrency(Number(val)), 'Revenue']} />
                <Area type="monotone" dataKey="revenue" stroke="#7C3AED" strokeWidth={2.5} fill="url(#revGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0F1629] p-5">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-white">Room Occupancy</h2>
            <p className="text-xs text-slate-400">Live room status distribution</p>
          </div>
          <div className="h-[190px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.occupancyBreakdown.filter((x) => x.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {data.occupancyBreakdown
                    .filter((x) => x.value > 0)
                    .map((entry) => (
                      <Cell key={entry.name} fill={entry.color} stroke="#0F1629" strokeWidth={2} />
                    ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs mt-2">
            {data.occupancyBreakdown.map((item) => (
              <div key={item.name} className="flex items-center justify-between text-slate-300">
                <span className="inline-flex items-center gap-2 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  {item.name}
                </span>
                <span className="font-mono tabular-nums text-white">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Secondary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-[#0F1629] p-5">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Revenue vs Expenses</h2>
              <p className="text-xs text-slate-400">Monthly operating comparison</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-400 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-blue-500" aria-hidden="true" />
                Rev
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-sm bg-slate-500" aria-hidden="true" />
                Exp
              </span>
            </div>
          </div>
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyRevenueSeries}>
                <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val: any) => formatCurrency(Number(val))} />
                <Bar dataKey="revenue" name="Revenue" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#64748B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0F1629] p-5">
          <h2 className="text-sm font-semibold text-white">Booking Statistics</h2>
          <p className="text-xs text-slate-400 mb-4">Breakdown across reservation lifecycle</p>
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.bookingStatsSeries} layout="vertical">
                <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <YAxis type="category" dataKey="status" stroke="#94A3B8" fontSize={10} width={96} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" fill="#7C3AED" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0F1629] p-5">
          <h2 className="text-sm font-semibold text-white">Customer Growth</h2>
          <p className="text-xs text-slate-400 mb-4">Cumulative registered guest accounts</p>
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.customerGrowthSeries}>
                <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="customers" name="Guests" stroke="#10B981" strokeWidth={2.5} dot={{ r: 3, fill: '#10B981' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Operational Tables & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-[#0F1629] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
            <h2 className="text-sm font-semibold text-white">Recent Reservations</h2>
            <button
              type="button"
              onClick={() => onNavigate('bookings')}
              className="text-xs text-violet-400 hover:text-violet-300 cursor-pointer"
            >
              View all
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-800/70 text-slate-400 bg-[#0A101F]/60">
                  <th className="text-left px-4 py-2.5 font-medium">ID</th>
                  <th className="text-left px-4 py-2.5 font-medium">Guest</th>
                  <th className="text-left px-4 py-2.5 font-medium">Room</th>
                  <th className="text-left px-4 py-2.5 font-medium">Stay Dates</th>
                  <th className="text-right px-4 py-2.5 font-medium">Total</th>
                  <th className="text-left px-4 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {data.recentBookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-2.5 font-mono text-slate-300">{b.bookingCode}</td>
                    <td className="px-4 py-2.5 text-slate-200">{b.customerName}</td>
                    <td className="px-4 py-2.5 text-slate-400">{b.roomNumber} · {b.roomTypeName}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-400">
                      {b.checkInDate} → {b.checkOutDate}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-white">
                      {formatCurrency(b.roomTotal)}
                    </td>
                    <td className="px-4 py-2.5"><StatusLabel value={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0F1629] p-5">
            <h2 className="text-sm font-semibold text-white mb-3">Quick Actions</h2>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => onNavigate('frontdesk')} className={`${btnSecondary} text-xs py-2 justify-start`}>
                Check-in Desk
              </button>
              <button type="button" onClick={() => onNavigate('billing')} className={`${btnSecondary} text-xs py-2 justify-start`}>
                Billing & GST
              </button>
              <button type="button" onClick={() => onNavigate('housekeeping')} className={`${btnSecondary} text-xs py-2 justify-start`}>
                Housekeeping ({data.pendingHousekeepingCount})
              </button>
              <button type="button" onClick={() => onNavigate('inventory')} className={`${btnSecondary} text-xs py-2 justify-start`}>
                Low Stock ({data.lowStockCount})
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0F1629] p-5">
            <h2 className="text-sm font-semibold text-white mb-3">Recent Payments</h2>
            <div className="space-y-2.5 text-xs">
              {data.recentPayments.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/60 last:border-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-slate-200 truncate">{p.customerName}</p>
                    <p className="text-slate-500 font-mono">{p.invoiceNumber} · {p.method}</p>
                  </div>
                  <span className={`font-mono tabular-nums shrink-0 ${p.paymentType === 'REFUND' ? 'text-red-400' : 'text-emerald-400'}`}>
                    {p.paymentType === 'REFUND' ? '-' : '+'}{formatCurrency(p.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Room Status Grid & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-[#0F1629] p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-white">Room Status Overview</h2>
            <button type="button" onClick={() => onNavigate('rooms')} className="text-xs text-violet-400 hover:text-violet-300 cursor-pointer">
              Manage Rooms
            </button>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {data.roomStatusGrid.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onNavigate('rooms')}
                className="text-left rounded-lg border border-slate-800/90 hover:border-violet-500/50 hover:bg-[#131C33] bg-[#0A101F] p-2.5 transition-colors cursor-pointer"
                aria-label={`Open room ${r.roomNumber} (${r.roomTypeName}, ${r.status})`}
              >
                <p className="font-mono text-sm font-semibold text-white">{r.roomNumber}</p>
                <p className="text-[11px] text-slate-500 truncate">{r.roomTypeName}</p>
                <div className="mt-1"><StatusLabel value={r.status} /></div>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0F1629] p-5">
          <h2 className="text-sm font-semibold text-white mb-3">Recent Activity</h2>
          <div className="space-y-3 text-xs">
            {data.activities.slice(0, 6).map((act) => (
              <div key={act.id} className="pb-2.5 border-b border-slate-800/60 last:border-0 last:pb-0">
                <p className="text-slate-200 leading-snug">{act.summary}</p>
                <p className="text-slate-500 mt-0.5">{act.actorName} · {act.createdAt.slice(0, 10)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
