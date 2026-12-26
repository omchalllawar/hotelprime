import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Pencil, Plus } from 'lucide-react';
import { api } from '../lib/api.ts';
import { addDaysIso, calculateNights, formatCurrency, todayIsoDate } from '../shared/domain.ts';
import {
  ConfirmModal,
  EmptyState,
  LoadingRows,
  Modal,
  SectionHeader,
  StatusLabel,
  btnDanger,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
} from './Ui.tsx';

export function BookingsView({
  onNotify,
}: {
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [bookings, setBookings] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'calendar'>('table');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [cancelTarget, setCancelTarget] = useState<any | null>(null);
  const [form, setForm] = useState({
    customerId: 0,
    roomId: 0,
    checkInDate: todayIsoDate(),
    checkOutDate: addDaysIso(todayIsoDate(), 2),
    numGuests: 2,
    specialRequests: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (search.trim()) qs.set('q', search.trim());
      const [bRes, rRes, cRes] = await Promise.all([
        api.get(`/api/bookings?${qs}`),
        api.get('/api/rooms'),
        api.get('/api/customers'),
      ]);
      setBookings(bRes.bookings || []);
      setRooms(rRes.rooms || []);
      setCustomers(cRes.customers || []);
      setForm((f) => ({
        ...f,
        customerId: f.customerId || cRes.customers?.[0]?.id || 0,
        roomId: f.roomId || rRes.rooms?.find((x: any) => x.status === 'AVAILABLE')?.id || rRes.rooms?.[0]?.id || 0,
      }));
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load reservations.');
    } finally {
      setLoading(false);
    }
  }, [onNotify, search, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      customerId: customers[0]?.id || 0,
      roomId: rooms.find((x: any) => x.status === 'AVAILABLE')?.id || rooms[0]?.id || 0,
      checkInDate: todayIsoDate(),
      checkOutDate: addDaysIso(todayIsoDate(), 2),
      numGuests: 2,
      specialRequests: '',
    });
    setModalOpen(true);
  };

  const openEdit = (b: any) => {
    setEditing(b);
    setForm({
      customerId: b.customerId,
      roomId: b.roomId,
      checkInDate: b.checkInDate,
      checkOutDate: b.checkOutDate,
      numGuests: b.numGuests,
      specialRequests: b.specialRequests || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        const res = await api.put(`/api/bookings/${editing.id}`, {
          roomId: form.roomId,
          checkInDate: form.checkInDate,
          checkOutDate: form.checkOutDate,
          numGuests: form.numGuests,
          specialRequests: form.specialRequests,
        });
        onNotify('success', `Reservation ${res.booking.bookingCode} updated and invoice recalculated.`);
      } else {
        const res = await api.post('/api/bookings', form);
        onNotify('success', `Reservation ${res.booking.bookingCode} created.`);
      }
      setModalOpen(false);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not save reservation.');
    }
  };

  const handleCancel = async (id: number, code: string) => {
    try {
      await api.post(`/api/bookings/${id}/cancel`);
      onNotify('info', `Booking ${code} cancelled.`);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Cancellation failed.');
    }
  };

  const calendarDays = Array.from({ length: 10 }, (_, i) => addDaysIso(todayIsoDate(), i - 2));
  const selectedRoom = rooms.find((r) => r.id === form.roomId);
  const nights = calculateNights(form.checkInDate, form.checkOutDate);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Reservations"
        subtitle="Create, filter, inspect calendar occupancy, and cancel reservations with double-booking prevention."
        action={
          <>
            <div className="flex items-center gap-1 p-1 bg-[#0F1629] border border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${viewMode === 'table' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${viewMode === 'calendar' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                Calendar
              </button>
            </div>
            <button type="button" onClick={openCreate} className={btnPrimary}>
              <Plus className="w-4 h-4" />
              New Booking
            </button>
          </>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          className={`${inputClass} max-w-xs`}
          placeholder="Search booking ID, guest, or room..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Filter by reservation status"
          className={`${inputClass} max-w-[190px]`}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CHECKED_IN">Checked In</option>
          <option value="CHECKED_OUT">Checked Out</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {loading ? (
        <LoadingRows />
      ) : viewMode === 'calendar' ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0A101F] text-slate-400">
                <th className="text-left px-3 py-2.5 font-medium min-w-[110px]">Room</th>
                {calendarDays.map((d) => (
                  <th key={d} className={`px-2 py-2.5 text-center font-mono min-w-[78px] ${d === todayIsoDate() ? 'text-violet-300' : ''}`}>
                    {d.slice(5)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rooms.map((room) => (
                <tr key={room.id}>
                  <td className="px-3 py-2.5 font-mono text-white whitespace-nowrap">
                    {room.roomNumber} <span className="text-slate-500 font-sans">· {room.roomTypeName}</span>
                  </td>
                  {calendarDays.map((day) => {
                    const hit = bookings.find(
                      (b) =>
                        b.roomId === room.id &&
                        b.status !== 'CANCELLED' &&
                        b.checkInDate <= day &&
                        b.checkOutDate > day,
                    );
                    return (
                      <td key={day} className="px-1 py-1.5 text-center">
                        {hit ? (
                          <div
                            title={`${hit.bookingCode} — ${hit.customerName} (${hit.status})`}
                            className={`rounded px-1.5 py-1 text-[10px] font-medium truncate ${
                              hit.status === 'CHECKED_IN'
                                ? 'bg-blue-600/30 text-blue-200 border border-blue-500/40'
                                : hit.status === 'CONFIRMED'
                                  ? 'bg-amber-500/25 text-amber-200 border border-amber-500/40'
                                  : 'bg-slate-700/40 text-slate-300'
                            }`}
                          >
                            {hit.customerName.split(' ')[0]}
                          </div>
                        ) : (
                          <span className="text-slate-700">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : bookings.length === 0 ? (
        <EmptyState title="No reservations found" description="Create a new booking or clear active filters." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
                <th className="text-left px-4 py-3 font-medium">Booking ID</th>
                <th className="text-left px-4 py-3 font-medium">Guest</th>
                <th className="text-left px-4 py-3 font-medium">Room</th>
                <th className="text-left px-4 py-3 font-medium">Check-in → Out</th>
                <th className="text-right px-4 py-3 font-medium">Room Total</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {bookings.map((b) => (
                <tr key={b.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 font-mono text-xs text-white whitespace-nowrap">{b.bookingCode}</td>
                  <td className="px-4 py-3 text-xs text-slate-200 whitespace-nowrap">{b.customerName}</td>
                  <td className="px-4 py-3 text-xs text-slate-300 whitespace-nowrap">
                    {b.roomNumber} · {b.roomTypeName}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-400 whitespace-nowrap">
                    {b.checkInDate} → {b.checkOutDate} ({b.nights}n)
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-white whitespace-nowrap">
                    {formatCurrency(b.roomTotal)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap"><StatusLabel value={b.status} /></td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {b.status !== 'CANCELLED' && b.status !== 'CHECKED_OUT' && (
                        <button
                          type="button"
                          onClick={() => openEdit(b)}
                          className={`${btnSecondary} py-1 px-2.5 text-xs`}
                          aria-label={`Modify booking ${b.bookingCode}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                      )}
                      {(b.status === 'CONFIRMED' || b.status === 'PENDING') && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(b)}
                          className={btnDanger}
                          aria-label={`Cancel booking ${b.bookingCode}`}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? `Modify Reservation — ${editing.bookingCode}` : 'Create Reservation'}
        subtitle={editing ? 'Changes recalculate nightly total and invoice GST automatically.' : 'Server enforces overlap locking inside a transaction.'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <div>
              <label htmlFor="bk-cust" className={labelClass}>Guest</label>
              <select id="bk-cust" required className={inputClass} value={form.customerId} onChange={(e) => setForm({ ...form, customerId: Number(e.target.value) })}>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.fullName} ({c.email})</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="bk-room" className={labelClass}>Room</label>
            <select id="bk-room" required className={inputClass} value={form.roomId} onChange={(e) => setForm({ ...form, roomId: Number(e.target.value) })}>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  Room {r.roomNumber} · {r.roomTypeName} — {formatCurrency(r.pricePerNight)}/night ({r.status})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="bk-in" className={labelClass}>Check-in</label>
              <input id="bk-in" type="date" required className={inputClass} value={form.checkInDate} onChange={(e) => setForm({ ...form, checkInDate: e.target.value })} />
            </div>
            <div>
              <label htmlFor="bk-out" className={labelClass}>Check-out</label>
              <input id="bk-out" type="date" required className={inputClass} value={form.checkOutDate} onChange={(e) => setForm({ ...form, checkOutDate: e.target.value })} />
            </div>
            <div>
              <label htmlFor="bk-guests" className={labelClass}>Guests</label>
              <input id="bk-guests" type="number" min={1} max={6} required className={inputClass} value={form.numGuests} onChange={(e) => setForm({ ...form, numGuests: Number(e.target.value) })} />
            </div>
          </div>
          {selectedRoom && nights > 0 && (
            <p className="text-xs text-slate-300 font-mono bg-[#0A101F] border border-slate-800 rounded-lg px-3 py-2">
              {nights} nights × {formatCurrency(selectedRoom.pricePerNight)} = {formatCurrency(nights * selectedRoom.pricePerNight)} (before GST)
            </p>
          )}
          <div>
            <label htmlFor="bk-notes" className={labelClass}>Special Requests</label>
            <textarea id="bk-notes" rows={2} className={inputClass} value={form.specialRequests} onChange={(e) => setForm({ ...form, specialRequests: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{editing ? 'Save Changes' : 'Confirm Booking'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={!!cancelTarget}
        title={cancelTarget ? `Cancel Booking ${cancelTarget.bookingCode}?` : ''}
        message={cancelTarget ? `Cancel ${cancelTarget.customerName}'s stay in Room ${cancelTarget.roomNumber} (${cancelTarget.checkInDate} → ${cancelTarget.checkOutDate}) and release the room back to available inventory?` : ''}
        confirmLabel="Cancel Booking"
        onConfirm={async () => {
          if (cancelTarget) await handleCancel(cancelTarget.id, cancelTarget.bookingCode);
        }}
        onClose={() => setCancelTarget(null)}
      />
    </div>
  );
}
