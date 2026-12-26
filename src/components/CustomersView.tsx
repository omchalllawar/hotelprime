import React, { useCallback, useEffect, useState } from 'react';
import { History, Pencil, Plus } from 'lucide-react';
import { api } from '../lib/api.ts';
import { formatCurrency } from '../shared/domain.ts';
import {
  Avatar,
  EmptyState,
  ImageUploader,
  LoadingRows,
  Modal,
  SectionHeader,
  StatusLabel,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
} from './Ui.tsx';

export function CustomersView({
  onNotify,
}: {
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [historyData, setHistoryData] = useState<any | null>(null);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    idType: 'Passport',
    idNumber: '',
    city: '',
    country: 'India',
    accountStatus: 'ACTIVE',
    avatarUrl: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/customers?q=${encodeURIComponent(search.trim())}`);
      setCustomers(res.customers || []);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load customers.');
    } finally {
      setLoading(false);
    }
  }, [onNotify, search]);

  useEffect(() => {
    load();
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    setForm({ fullName: '', email: '', phone: '', idType: 'Passport', idNumber: '', city: '', country: 'India', accountStatus: 'ACTIVE', avatarUrl: '' });
    setModalOpen(true);
  };

  const openEdit = (c: any) => {
    setEditing(c);
    setForm({
      fullName: c.fullName || '',
      email: c.email || '',
      phone: c.phone || '',
      idType: c.idType || 'Passport',
      idNumber: c.idNumber || '',
      city: c.city || '',
      country: c.country || 'India',
      accountStatus: c.accountStatus || 'ACTIVE',
      avatarUrl: c.avatarUrl || '',
    });
    setModalOpen(true);
  };

  const openHistory = async (c: any) => {
    try {
      const res = await api.get(`/api/customers/${c.id}/history`);
      setHistoryData(res);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load guest history.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/api/customers/${editing.id}`, {
          fullName: form.fullName,
          phone: form.phone,
          idType: form.idType,
          idNumber: form.idNumber,
          city: form.city,
          country: form.country,
          accountStatus: form.accountStatus,
          avatarUrl: form.avatarUrl,
        });
        onNotify('success', `Guest profile updated for ${form.fullName}.`);
      } else {
        await api.post('/api/customers', form);
        onNotify('success', `Guest profile created for ${form.fullName}.`);
      }
      setModalOpen(false);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not save customer.');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Customers"
        subtitle="Guest directory, ID verification records, booking frequency, and lifetime spend."
        action={
          <button type="button" onClick={openAdd} className={btnPrimary}>
            <Plus className="w-4 h-4" />
            Add Guest
          </button>
        }
      />

      <input
        className={`${inputClass} max-w-xs`}
        placeholder="Search name, email, phone, or city..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {loading ? (
        <LoadingRows />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
                <th className="text-left px-3 py-3 font-medium">Guest</th>
                <th className="text-left px-3 py-3 font-medium">Contact</th>
                <th className="text-left px-3 py-3 font-medium">ID Document</th>
                <th className="text-left px-3 py-3 font-medium hidden 2xl:table-cell">City</th>
                <th className="text-right px-2.5 py-3 font-medium whitespace-nowrap">Stays</th>
                <th className="text-right px-3 py-3 font-medium whitespace-nowrap">Spend</th>
                <th className="text-left px-3 py-3 font-medium whitespace-nowrap">Tier / Status</th>
                <th className="text-right px-3 py-3 font-medium whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-slate-800/30">
                  <td className="px-3 py-3 text-xs font-medium text-white whitespace-nowrap">
                    <div className="flex items-center gap-2.5">
                      <Avatar src={c.avatarUrl} name={c.fullName || 'Guest'} size="sm" />
                      <div>
                        <p>{c.fullName}</p>
                        <p className="text-[11px] font-normal text-slate-500 2xl:hidden">{c.city || '—'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-400 whitespace-nowrap">
                    {c.email}
                    <br />
                    <span className="font-mono text-slate-500">{c.phone}</span>
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-300 whitespace-nowrap">
                    {c.idType} · <span className="font-mono text-slate-400">{c.idNumber}</span>
                  </td>
                  <td className="px-3 py-3 text-xs text-slate-400 whitespace-nowrap hidden 2xl:table-cell">{c.city || '—'}</td>
                  <td className="px-2.5 py-3 text-right font-mono text-xs text-slate-200 whitespace-nowrap">{c.bookingCount}</td>
                  <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-emerald-400 whitespace-nowrap">
                    {formatCurrency(c.totalSpend)}
                  </td>
                  <td className="px-3 py-3 text-xs whitespace-nowrap">
                    <span className="text-violet-300 mr-1.5">{c.loyaltyTier}</span>
                    <StatusLabel value={c.accountStatus} />
                  </td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openHistory(c)}
                        className={`${btnSecondary} py-1 px-2 text-xs`}
                        aria-label={`View booking history for ${c.fullName}`}
                        title="Booking History"
                      >
                        <History className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className={`${btnSecondary} py-1 px-2.5 text-xs`}
                        aria-label={`Edit guest ${c.fullName}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} title={editing ? `Edit Guest — ${editing.fullName}` : 'Register Guest Profile'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave} className="space-y-4">
          <ImageUploader
            label="Guest Photo"
            value={form.avatarUrl}
            onChange={(url) => setForm((f) => ({ ...f, avatarUrl: url }))}
            kind="customer"
            shape="avatar"
            placeholder={form.fullName || 'Guest'}
          />
          <div>
            <label htmlFor="cg-name" className={labelClass}>Full Name</label>
            <input id="cg-name" required className={inputClass} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cg-email" className={labelClass}>Email</label>
              <input id="cg-email" type="email" required disabled={!!editing} className={`${inputClass} disabled:opacity-60`} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label htmlFor="cg-phone" className={labelClass}>Phone</label>
              <input id="cg-phone" required className={inputClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cg-idt" className={labelClass}>ID Type</label>
              <select id="cg-idt" className={inputClass} value={form.idType} onChange={(e) => setForm({ ...form, idType: e.target.value })}>
                <option>Passport</option>
                <option>Aadhaar</option>
                <option>Driving License</option>
              </select>
            </div>
            <div>
              <label htmlFor="cg-idn" className={labelClass}>ID Number</label>
              <input id="cg-idn" required className={inputClass} value={form.idNumber} onChange={(e) => setForm({ ...form, idNumber: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cg-city" className={labelClass}>City</label>
              <input id="cg-city" className={inputClass} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div>
              <label htmlFor="cg-country" className={labelClass}>Country</label>
              <input id="cg-country" className={inputClass} value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
            </div>
          </div>
          {editing && (
            <div>
              <label htmlFor="cg-status" className={labelClass}>Account Status</label>
              <select id="cg-status" className={inputClass} value={form.accountStatus} onChange={(e) => setForm({ ...form, accountStatus: e.target.value })}>
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{editing ? 'Save Changes' : 'Save Guest'}</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!historyData}
        title={historyData ? `Guest History — ${historyData.customer.fullName}` : ''}
        subtitle={historyData ? `${historyData.customer.email} · ${historyData.customer.loyaltyTier} Tier` : ''}
        onClose={() => setHistoryData(null)}
        maxWidth="max-w-2xl"
      >
        {historyData && (
          <div className="space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
              <Avatar src={historyData.customer.avatarUrl} name={historyData.customer.fullName} size="lg" />
              <div>
                <p className="text-sm font-semibold text-white">{historyData.customer.fullName}</p>
                <p className="text-xs text-slate-400">{historyData.customer.city || '—'} · {historyData.customer.idType} {historyData.customer.idNumber}</p>
              </div>
            </div>
            {historyData.bookings.length === 0 ? (
              <EmptyState title="No stays recorded" description="This guest has no reservations yet." />
            ) : (
              <div className="overflow-x-auto border border-slate-800 rounded-xl">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0A101F] text-slate-400">
                      <th className="text-left px-3 py-2 font-medium">Booking</th>
                      <th className="text-left px-3 py-2 font-medium">Room</th>
                      <th className="text-left px-3 py-2 font-medium">Stay Dates</th>
                      <th className="text-right px-3 py-2 font-medium">Total</th>
                      <th className="text-left px-3 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {historyData.bookings.map((b: any) => (
                      <tr key={b.id}>
                        <td className="px-3 py-2 font-mono text-white whitespace-nowrap">{b.bookingCode}</td>
                        <td className="px-3 py-2 text-slate-300 whitespace-nowrap">{b.roomNumber} · {b.roomTypeName}</td>
                        <td className="px-3 py-2 font-mono text-slate-400 whitespace-nowrap">{b.checkInDate} → {b.checkOutDate}</td>
                        <td className="px-3 py-2 text-right font-mono text-white whitespace-nowrap">{formatCurrency(b.roomTotal)}</td>
                        <td className="px-3 py-2 whitespace-nowrap"><StatusLabel value={b.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {historyData.reviews.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-slate-800">
                <p className="text-xs font-medium text-slate-400">Published Reviews</p>
                {historyData.reviews.map((rv: any) => (
                  <div key={rv.id} className="rounded-lg border border-slate-800 bg-[#0A101F] p-3 text-xs">
                    <p className="font-medium text-white">{rv.title} <span className="text-amber-400 ml-2">{rv.rating}/5</span></p>
                    <p className="text-slate-400 mt-1">{rv.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
