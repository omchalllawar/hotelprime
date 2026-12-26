import React, { useCallback, useEffect, useState } from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { api } from '../lib/api.ts';
import { formatCurrency } from '../shared/domain.ts';
import {
  ConfirmModal,
  EmptyState,
  LoadingRows,
  Modal,
  SectionHeader,
  StatusLabel,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
} from './Ui.tsx';

export function FrontDeskView({
  onNotify,
}: {
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [arrivals, setArrivals] = useState<any[]>([]);
  const [departures, setDepartures] = useState<any[]>([]);
  const [inHouse, setInHouse] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkInTarget, setCheckInTarget] = useState<any | null>(null);
  const [checkOutTarget, setCheckOutTarget] = useState<any | null>(null);
  const [verifyForm, setVerifyForm] = useState({ idType: 'Passport', idNumber: '', roomId: 0 });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, rRes] = await Promise.all([api.get('/api/frontdesk'), api.get('/api/rooms')]);
      setArrivals(res.arrivals || []);
      setDepartures(res.departures || []);
      setInHouse(res.inHouse || []);
      setRooms(rRes.rooms || []);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load front desk queue.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInTarget) return;
    try {
      await api.post(`/api/frontdesk/${checkInTarget.id}/check-in`, verifyForm);
      onNotify('success', `Checked in ${checkInTarget.customerName} to Room ${checkInTarget.roomNumber}.`);
      setCheckInTarget(null);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Check-in failed.');
    }
  };

  const handleCheckOut = async (b: any) => {
    try {
      await api.post(`/api/frontdesk/${b.id}/check-out`);
      onNotify('success', `Checked out ${b.bookingCode}. Room ${b.roomNumber} moved to Housekeeping turnover.`);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Check-out failed.');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Check-in & Check-out Desk"
        subtitle="Verify guest identification, assign suites, check guests in, and trigger automatic housekeeping turnover on departure."
      />

      {loading ? (
        <LoadingRows />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-white">Today's Arrivals ({arrivals.length})</h2>
              {arrivals.length === 0 ? (
                <EmptyState title="All arrivals checked in" description="Confirmed reservations due today will appear here." />
              ) : (
                <div className="space-y-3">
                  {arrivals.map((b) => (
                    <div key={b.id} className="rounded-2xl border border-slate-800 bg-[#0F1629] p-4 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-white">{b.customerName}</p>
                        <p className="text-xs text-slate-400 font-mono mt-0.5">
                          {b.bookingCode} · Room {b.roomNumber} ({b.roomTypeName}) · {b.nights}n
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          ID: {b.customerIdType || 'Unverified'} {b.customerIdNumber}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCheckInTarget(b);
                          setVerifyForm({
                            idType: b.customerIdType || 'Passport',
                            idNumber: b.customerIdNumber || '',
                            roomId: b.roomId,
                          });
                        }}
                        className={`${btnPrimary} text-xs px-3 py-2`}
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        Check In
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-white">Due Departures ({departures.length})</h2>
              {departures.length === 0 ? (
                <EmptyState title="No departures pending" description="Guests scheduled to depart today will appear here." />
              ) : (
                <div className="space-y-3">
                  {departures.map((b) => (
                    <div key={b.id} className="rounded-2xl border border-slate-800 bg-[#0F1629] p-4 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-white">{b.customerName}</p>
                        <p className="text-xs text-slate-400 font-mono mt-0.5">
                          {b.bookingCode} · Room {b.roomNumber} · Invoice {b.invoiceNumber || 'Draft'}
                        </p>
                        <p className="text-xs text-amber-400 font-mono mt-1">
                          Balance: {formatCurrency(Math.max(0, b.invoiceTotal - b.invoicePaid))}
                        </p>
                      </div>
                      <button type="button" onClick={() => setCheckOutTarget(b)} className={`${btnSecondary} text-xs px-3 py-2`}>
                        <LogOut className="w-3.5 h-3.5" />
                        Check Out
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-white">Currently In-House ({inHouse.length})</h2>
            <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
                    <th className="text-left px-4 py-3 font-medium">Room</th>
                    <th className="text-left px-4 py-3 font-medium">Guest</th>
                    <th className="text-left px-4 py-3 font-medium">Booking</th>
                    <th className="text-left px-4 py-3 font-medium">Departure</th>
                    <th className="text-right px-4 py-3 font-medium">Folio Total</th>
                    <th className="text-right px-4 py-3 font-medium">Balance</th>
                    <th className="text-left px-4 py-3 font-medium">Invoice Status</th>
                    <th className="text-right px-4 py-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {inHouse.map((b) => {
                    const bal = Math.max(0, b.invoiceTotal - b.invoicePaid);
                    return (
                      <tr key={b.id} className="hover:bg-slate-800/30">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-white whitespace-nowrap">{b.roomNumber}</td>
                        <td className="px-4 py-3 text-xs text-slate-200 whitespace-nowrap">{b.customerName}</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-400 whitespace-nowrap">{b.bookingCode}</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-400 whitespace-nowrap">{b.checkOutDate}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-white whitespace-nowrap">{formatCurrency(b.invoiceTotal)}</td>
                        <td className={`px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap ${bal > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                          {formatCurrency(bal)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap"><StatusLabel value={b.invoiceStatus || 'UNPAID'} /></td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button type="button" onClick={() => setCheckOutTarget(b)} className={`${btnSecondary} py-1 px-2.5 text-xs`}>
                            Check Out
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      <Modal open={!!checkInTarget} title={checkInTarget ? `Guest Verification — ${checkInTarget.bookingCode}` : ''} onClose={() => setCheckInTarget(null)}>
        {checkInTarget && (
          <form onSubmit={handleCheckIn} className="space-y-4">
            <p className="text-xs text-slate-300">
              Checking in <span className="font-semibold text-white">{checkInTarget.customerName}</span> into Room{' '}
              <span className="font-mono text-white">{checkInTarget.roomNumber}</span>.
            </p>
            <div>
              <label htmlFor="vf-room" className={labelClass}>Assigned Room</label>
              <select
                id="vf-room"
                className={inputClass}
                value={verifyForm.roomId}
                onChange={(e) => setVerifyForm({ ...verifyForm, roomId: Number(e.target.value) })}
              >
                {rooms
                  .filter((r) => r.id === checkInTarget.roomId || r.status === 'AVAILABLE')
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      Room {r.roomNumber} · {r.roomTypeName} ({r.status})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label htmlFor="vf-type" className={labelClass}>ID Document Type</label>
              <select id="vf-type" className={inputClass} value={verifyForm.idType} onChange={(e) => setVerifyForm({ ...verifyForm, idType: e.target.value })}>
                <option>Passport</option>
                <option>Aadhaar</option>
                <option>Driving License</option>
              </select>
            </div>
            <div>
              <label htmlFor="vf-num" className={labelClass}>Document Reference Number</label>
              <input id="vf-num" required className={inputClass} value={verifyForm.idNumber} onChange={(e) => setVerifyForm({ ...verifyForm, idNumber: e.target.value })} placeholder="Enter verified ID number" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCheckInTarget(null)} className={btnSecondary}>Cancel</button>
              <button type="submit" className={btnPrimary}>Complete Check-In</button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={!!checkOutTarget}
        title={checkOutTarget ? `Check Out Room ${checkOutTarget.roomNumber}?` : ''}
        message={
          checkOutTarget
            ? Math.max(0, checkOutTarget.invoiceTotal - checkOutTarget.invoicePaid) > 0
              ? `${checkOutTarget.customerName} (${checkOutTarget.bookingCode}) still has an open balance of ${formatCurrency(
                  Math.max(0, checkOutTarget.invoiceTotal - checkOutTarget.invoicePaid),
                )}. Confirm check-out to finalize stay and trigger housekeeping turnover?`
              : `Confirm check-out for ${checkOutTarget.customerName} (${checkOutTarget.bookingCode})? The room will automatically move to Housekeeping turnover.`
            : ''
        }
        confirmLabel="Complete Check-Out"
        destructive={false}
        onConfirm={async () => {
          if (checkOutTarget) await handleCheckOut(checkOutTarget);
        }}
        onClose={() => setCheckOutTarget(null)}
      />
    </div>
  );
}
