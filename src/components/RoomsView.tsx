import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api.ts';
import { formatCurrency } from '../shared/domain.ts';
import type { PublicUser, RoomStatus } from '../shared/types.ts';
import {
  ConfirmModal,
  EmptyState,
  ImageUploader,
  LoadingRows,
  Modal,
  ResilientImage,
  SectionHeader,
  StatusLabel,
  btnDanger,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
} from './Ui.tsx';

export function RoomsView({
  user,
  onNotify,
}: {
  user: PublicUser;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [rooms, setRooms] = useState<any[]>([]);
  const [roomTypes, setRoomTypes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [viewing, setViewing] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [form, setForm] = useState({
    roomNumber: '',
    roomTypeId: 1,
    floor: 1,
    capacity: 2,
    pricePerNight: 6500,
    status: 'AVAILABLE' as RoomStatus,
    description: '',
    imageUrl: '',
    applyToCategory: false,
  });

  const isAdmin = user.role === 'SUPER_ADMIN' || user.role === 'HOTEL_ADMIN';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (search.trim()) qs.set('q', search.trim());
      const [rRes, rtRes] = await Promise.all([
        api.get(`/api/rooms?${qs}`),
        api.get('/api/room-types'),
      ]);
      setRooms(rRes.rooms || []);
      setRoomTypes(rtRes.roomTypes || []);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load rooms.');
    } finally {
      setLoading(false);
    }
  }, [onNotify, search, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    const first = roomTypes[0];
    setForm({
      roomNumber: '',
      roomTypeId: first?.id ?? 1,
      floor: 1,
      capacity: first?.maxGuests ?? 2,
      pricePerNight: first?.basePrice ?? 6500,
      status: 'AVAILABLE',
      description: '',
      imageUrl: first?.imageUrl ?? '',
      applyToCategory: false,
    });
    setModalOpen(true);
  };

  const openEdit = (r: any) => {
    setEditing(r);
    setForm({
      roomNumber: r.roomNumber,
      roomTypeId: r.roomTypeId,
      floor: r.floor,
      capacity: r.capacity,
      pricePerNight: r.pricePerNight,
      status: r.status,
      description: r.description,
      imageUrl: r.imageUrl || '',
      applyToCategory: false,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/api/rooms/${editing.id}`, form);
        onNotify('success', `Room ${form.roomNumber} updated.`);
      } else {
        await api.post('/api/rooms', form);
        onNotify('success', `Room ${form.roomNumber} added.`);
      }
      setModalOpen(false);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not save room.');
    }
  };

  const handleDelete = async (r: any) => {
    try {
      await api.del(`/api/rooms/${r.id}`);
      onNotify('info', `Room ${r.roomNumber} archived.`);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not delete room.');
    }
  };

  const handleQuickStatus = async (r: any, status: RoomStatus) => {
    try {
      await api.put(`/api/rooms/${r.id}`, { status });
      onNotify('success', `Room ${r.roomNumber} set to ${status}.`);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Room Management"
        subtitle="Manage room inventory, nightly rates, categories, and live availability statuses."
        action={
          isAdmin && (
            <button type="button" onClick={openAdd} className={btnPrimary}>
              <Plus className="w-4 h-4" />
              Add Room
            </button>
          )
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          className={`${inputClass} max-w-xs`}
          placeholder="Search room number or category..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="flex items-center gap-1 p-1 bg-[#0F1629] border border-slate-800 rounded-lg overflow-x-auto">
          {['', 'AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING', 'MAINTENANCE'].map((st) => (
            <button
              key={st || 'ALL'}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                statusFilter === st ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {st ? st.charAt(0) + st.slice(1).toLowerCase() : 'All'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingRows />
      ) : rooms.length === 0 ? (
        <EmptyState title="No rooms match" description="Adjust your filters or add a new room to inventory." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
                <th className="text-left px-4 py-3 font-medium">Room</th>
                <th className="text-left px-4 py-3 font-medium">Category</th>
                <th className="text-right px-4 py-3 font-medium">Floor</th>
                <th className="text-right px-4 py-3 font-medium">Capacity</th>
                <th className="text-right px-4 py-3 font-medium">Nightly Rate</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rooms.map((r) => (
                <tr key={r.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <ResilientImage
                        src={r.imageUrl}
                        alt={`Room ${r.roomNumber}`}
                        className="w-12 h-8 rounded-md object-cover border border-slate-800 shrink-0 hidden sm:block"
                        fallbackTitle={r.roomNumber}
                      />
                      <span className="font-mono font-semibold text-white">{r.roomNumber}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-200 whitespace-nowrap">{r.roomTypeName}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-400 whitespace-nowrap">{r.floor}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-400 whitespace-nowrap">{r.capacity}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-white">
                    {formatCurrency(r.pricePerNight)}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Status for room ${r.roomNumber}`}
                      value={r.status}
                      onChange={(e) => handleQuickStatus(r, e.target.value as RoomStatus)}
                      className="bg-transparent border border-slate-700/70 rounded-md px-2 py-1 text-xs text-slate-200 focus:border-violet-500 focus:outline-none"
                    >
                      {['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING', 'MAINTENANCE'].map((s) => (
                        <option key={s} value={s} className="bg-[#0F1629]">
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewing(r)}
                        className={`${btnSecondary} py-1 px-2 text-xs`}
                        aria-label={`View room ${r.roomNumber} details`}
                        title="View Details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(r)}
                            className={`${btnSecondary} py-1 px-2.5 text-xs`}
                            aria-label={`Edit room ${r.roomNumber}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(r)}
                            className={btnDanger}
                            aria-label={`Archive room ${r.roomNumber}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {!isAdmin && <StatusLabel value={r.status} />}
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
        title={editing ? `Edit Room ${editing.roomNumber}` : 'Add New Room'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rm-num" className={labelClass}>Room Number</label>
              <input id="rm-num" required className={inputClass} value={form.roomNumber} onChange={(e) => setForm({ ...form, roomNumber: e.target.value })} placeholder="503" />
            </div>
            <div>
              <label htmlFor="rm-type" className={labelClass}>Room Category</label>
              <select
                id="rm-type"
                className={inputClass}
                value={form.roomTypeId}
                onChange={(e) => {
                  const nextId = Number(e.target.value);
                  const rt = roomTypes.find((x) => x.id === nextId);
                  setForm((f) => ({
                    ...f,
                    roomTypeId: nextId,
                    ...(editing
                      ? {}
                      : {
                          pricePerNight: rt?.basePrice ?? f.pricePerNight,
                          capacity: rt?.maxGuests ?? f.capacity,
                          imageUrl: rt?.imageUrl ?? f.imageUrl,
                        }),
                  }));
                }}
              >
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>{rt.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="rm-floor" className={labelClass}>Floor</label>
              <input id="rm-floor" type="number" min={1} required className={inputClass} value={form.floor} onChange={(e) => setForm({ ...form, floor: Number(e.target.value) })} />
            </div>
            <div>
              <label htmlFor="rm-cap" className={labelClass}>Capacity</label>
              <input id="rm-cap" type="number" min={1} max={12} required className={inputClass} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} />
            </div>
            <div>
              <label htmlFor="rm-price" className={labelClass}>Price / Night</label>
              <input id="rm-price" type="number" min={500} required className={inputClass} value={form.pricePerNight} onChange={(e) => setForm({ ...form, pricePerNight: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <label htmlFor="rm-status" className={labelClass}>Status</label>
            <select id="rm-status" className={inputClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as RoomStatus })}>
              {['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING', 'MAINTENANCE'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <ImageUploader
            label="Room Photo"
            value={form.imageUrl}
            onChange={(url) => setForm((f) => ({ ...f, imageUrl: url }))}
            kind="room"
            shape="landscape"
          />
          {editing && isAdmin && (
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                className="rounded border-slate-700 bg-[#0A101F] accent-violet-600"
                checked={form.applyToCategory}
                onChange={(e) => setForm({ ...form, applyToCategory: e.target.checked })}
              />
              Also update this suite category&apos;s photo on the public website
            </label>
          )}
          <div>
            <label htmlFor="rm-desc" className={labelClass}>Description</label>
            <textarea id="rm-desc" rows={2} className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>{editing ? 'Save Changes' : 'Create Room'}</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!viewing}
        title={viewing ? `Room ${viewing.roomNumber} — ${viewing.roomTypeName}` : ''}
        onClose={() => setViewing(null)}
        maxWidth="max-w-lg"
      >
        {viewing && (
          <div className="space-y-4">
            <div className="aspect-[16/10] rounded-xl overflow-hidden border border-slate-800">
              <ResilientImage
                src={viewing.imageUrl}
                alt={`Room ${viewing.roomNumber} preview`}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg border border-slate-800 bg-[#0A101F] p-3">
                <p className="text-slate-400">Nightly Rate</p>
                <p className="font-mono text-sm font-semibold text-white mt-0.5">{formatCurrency(viewing.pricePerNight)}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0A101F] p-3">
                <p className="text-slate-400">Floor / Guests</p>
                <p className="font-mono text-sm font-semibold text-white mt-0.5">F{viewing.floor} · {viewing.capacity} max</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0A101F] p-3">
                <p className="text-slate-400">Current Status</p>
                <div className="mt-1"><StatusLabel value={viewing.status} /></div>
              </div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{viewing.description}</p>
            {viewing.amenities?.length > 0 && (
              <div>
                <p className="text-xs font-medium text-slate-400 mb-1.5">Included Amenities</p>
                <p className="text-xs text-slate-200">{viewing.amenities.map((a: any) => a.name).join(' · ')}</p>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    const target = viewing;
                    setViewing(null);
                    openEdit(target);
                  }}
                  className={btnPrimary}
                >
                  Edit Room / Change Photo
                </button>
              )}
              <button type="button" onClick={() => setViewing(null)} className={btnSecondary}>Close</button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={!!deleteTarget}
        title={deleteTarget ? `Archive Room ${deleteTarget.roomNumber}?` : ''}
        message="This removes the room from active inventory and public availability search. Rooms with active or upcoming reservations cannot be archived."
        confirmLabel="Archive Room"
        onConfirm={async () => {
          if (deleteTarget) await handleDelete(deleteTarget);
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
