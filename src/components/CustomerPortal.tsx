import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, FileText, Star } from 'lucide-react';
import { api } from '../lib/api.ts';
import { startRazorpayCheckout, type GatewayConfig } from '../lib/razorpay.ts';
import { formatCurrency } from '../shared/domain.ts';
import { type CustomerTab } from '../lib/router.ts';
import type { PublicUser } from '../shared/types.ts';
import { InvoiceModal, type DetailedInvoice } from './InvoiceModal.tsx';
import {
  ConfirmModal,
  EmptyState,
  ImageUploader,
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

export function CustomerPortal({
  user,
  activeTab,
  onGoPublic,
  onNotify,
}: {
  user: PublicUser;
  activeTab: CustomerTab;
  onGoPublic: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [bookings, setBookings] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<DetailedInvoice[]>([]);
  const [roomTypes, setRoomTypes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const tab = activeTab;
  const [selectedInvoice, setSelectedInvoice] = useState<DetailedInvoice | null>(null);
  const [gateway, setGateway] = useState<GatewayConfig | null>(null);
  const [payingInvoiceId, setPayingInvoiceId] = useState<number | null>(null);
  const [setupInfoOpen, setSetupInfoOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<any | null>(null);
  const [reviewForm, setReviewForm] = useState({ roomTypeId: 1, rating: 5, title: '', comment: '' });
  const [profile, setProfile] = useState({
    fullName: user.fullName,
    phone: user.phone,
    city: '',
    idType: 'Passport',
    idNumber: '',
    avatarUrl: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, iRes, rtRes, meRes, gwRes] = await Promise.all([
        api.get('/api/bookings'),
        api.get('/api/invoices'),
        api.get('/api/room-types'),
        api.get('/api/auth/me'),
        api.get<GatewayConfig>('/api/payments/gateway-config').catch(() => null),
      ]);
      setBookings(bRes.bookings || []);
      setInvoices(iRes.invoices || []);
      setRoomTypes(rtRes.roomTypes || []);
      if (gwRes) setGateway(gwRes);
      if (rtRes.roomTypes?.[0]) {
        setReviewForm((f) => ({ ...f, roomTypeId: f.roomTypeId || rtRes.roomTypes[0].id }));
      }
      if (meRes.customer) {
        setProfile({
          fullName: meRes.user?.fullName ?? user.fullName,
          phone: meRes.user?.phone ?? user.phone,
          city: meRes.customer.city || '',
          idType: meRes.customer.idType || 'Passport',
          idNumber: meRes.customer.idNumber || '',
          avatarUrl: meRes.customer.avatarUrl || '',
        });
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load guest portal.');
    } finally {
      setLoading(false);
    }
  }, [onNotify, user.fullName, user.phone]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCancel = async (id: number, code: string) => {
    try {
      await api.post(`/api/bookings/${id}/cancel`);
      onNotify('info', `Reservation ${code} cancelled.`);
      loadData();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not cancel reservation.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.customerId) return;
    try {
      await api.put(`/api/customers/${user.customerId}`, profile);
      onNotify('success', 'Guest profile updated.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not save profile.');
    }
  };

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/reviews', reviewForm);
      onNotify('success', 'Thank you for sharing your stay review.');
      setReviewOpen(false);
      setReviewForm({ roomTypeId: roomTypes[0]?.id ?? 1, rating: 5, title: '', comment: '' });
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not submit review.');
    }
  };

  const handlePayOnline = async (inv: DetailedInvoice) => {
    if (!gateway?.enabled) {
      setSetupInfoOpen(true);
      return;
    }
    setPayingInvoiceId(inv.id);
    try {
      const done = await startRazorpayCheckout({ invoiceId: inv.id });
      onNotify('success', `Payment ${done.paymentCode} verified for ${done.invoiceNumber}.`);
      loadData();
    } catch (err) {
      onNotify('info', err instanceof Error ? err.message : 'Online payment was not completed.');
    } finally {
      setPayingInvoiceId(null);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={
          tab === 'bookings'
            ? `My Reservations`
            : tab === 'invoices'
              ? 'Invoices & Payments'
              : 'Guest Profile & ID'
        }
        subtitle={
          tab === 'bookings'
            ? `Welcome, ${user.fullName}. Manage your upcoming and past stays.`
            : tab === 'invoices'
              ? 'Download GST tax invoices and review payment records.'
              : 'Keep your contact details and check-in ID verification up to date.'
        }
        action={
          <>
            <button type="button" onClick={() => setReviewOpen(true)} className={btnSecondary}>
              <Star className="w-4 h-4" />
              Write Review
            </button>
            <button type="button" onClick={onGoPublic} className={btnPrimary}>
              Book Another Stay
            </button>
          </>
        }
      />

      {loading ? (
        <LoadingRows />
      ) : tab === 'bookings' ? (
        bookings.length === 0 ? (
          <EmptyState
            title="No reservations yet"
            description="Search available suites on our booking website to plan your first stay."
            action={
              <button type="button" onClick={onGoPublic} className={btnPrimary}>
                Browse Suites
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="text-left px-4 py-3 font-medium">Booking</th>
                  <th className="text-left px-4 py-3 font-medium">Suite</th>
                  <th className="text-left px-4 py-3 font-medium">Dates</th>
                  <th className="text-right px-4 py-3 font-medium">Room Total</th>
                  <th className="text-left px-4 py-3 font-medium">Status</th>
                  <th className="text-right px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3 font-mono text-xs text-slate-200">{b.bookingCode}</td>
                    <td className="px-4 py-3 text-xs text-slate-200">
                      {b.roomTypeName} · Room {b.roomNumber}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400 tabular-nums">
                      {b.checkInDate} → {b.checkOutDate} ({b.nights}n)
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-white">
                      {formatCurrency(b.roomTotal)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusLabel value={b.status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {(b.status === 'CONFIRMED' || b.status === 'PENDING') && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(b)}
                          className={btnDanger}
                          aria-label={`Cancel reservation ${b.bookingCode}`}
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : tab === 'invoices' ? (
        invoices.length === 0 ? (
          <EmptyState title="No invoices yet" description="Tax invoices appear automatically once a reservation is confirmed." />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="text-left px-4 py-3 font-medium">Invoice</th>
                  <th className="text-left px-4 py-3 font-medium">Booking</th>
                  <th className="text-right px-4 py-3 font-medium">Total</th>
                  <th className="text-right px-4 py-3 font-medium">Paid</th>
                  <th className="text-right px-4 py-3 font-medium">Balance</th>
                  <th className="text-left px-4 py-3 font-medium">Status</th>
                  <th className="text-right px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {invoices.map((inv) => {
                  const bal = Math.max(0, inv.totalAmount - inv.paidAmount);
                  return (
                    <tr key={inv.id} className="hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-mono text-xs text-white whitespace-nowrap">{inv.invoiceNumber}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-400 whitespace-nowrap">{inv.bookingCode}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-white whitespace-nowrap">
                        {formatCurrency(inv.totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-emerald-400 whitespace-nowrap">
                        {formatCurrency(inv.paidAmount)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-amber-400 whitespace-nowrap">
                        {formatCurrency(bal)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusLabel value={inv.status} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {bal > 0 && inv.status !== 'REFUNDED' && (
                            <button
                              type="button"
                              disabled={payingInvoiceId === inv.id}
                              onClick={() => handlePayOnline(inv)}
                              className={`${btnPrimary} py-1 px-2.5 text-xs`}
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              {payingInvoiceId === inv.id ? 'Opening…' : 'Pay Now'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedInvoice(inv)}
                            className={`${btnSecondary} py-1 px-2.5 text-xs`}
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Invoice
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <form onSubmit={handleSaveProfile} className="max-w-xl rounded-2xl border border-slate-800 bg-[#0F1629] p-6 space-y-4">
          <ImageUploader
            label="Profile Photo"
            value={profile.avatarUrl}
            onChange={(url) => setProfile((p) => ({ ...p, avatarUrl: url }))}
            kind="customer"
            shape="avatar"
            placeholder={profile.fullName || user.fullName}
          />
          <div>
            <label htmlFor="prof-name" className={labelClass}>Full Name</label>
            <input id="prof-name" className={inputClass} value={profile.fullName} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="prof-phone" className={labelClass}>Phone</label>
              <input id="prof-phone" className={inputClass} value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
            </div>
            <div>
              <label htmlFor="prof-city" className={labelClass}>City</label>
              <input id="prof-city" className={inputClass} value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="prof-idt" className={labelClass}>ID Type</label>
              <select id="prof-idt" className={inputClass} value={profile.idType} onChange={(e) => setProfile({ ...profile, idType: e.target.value })}>
                <option>Passport</option>
                <option>Aadhaar</option>
                <option>Driving License</option>
              </select>
            </div>
            <div>
              <label htmlFor="prof-idn" className={labelClass}>ID Number</label>
              <input id="prof-idn" className={inputClass} value={profile.idNumber} onChange={(e) => setProfile({ ...profile, idNumber: e.target.value })} />
            </div>
          </div>
          <button type="submit" className={btnPrimary}>Save Profile</button>
        </form>
      )}

      <InvoiceModal invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />

      <Modal open={reviewOpen} title="Submit Guest Review" subtitle="Share your perspective on HotelPrime." onClose={() => setReviewOpen(false)}>
        <form onSubmit={handleReview} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rv-rt" className={labelClass}>Suite Category</label>
              <select id="rv-rt" className={inputClass} value={reviewForm.roomTypeId} onChange={(e) => setReviewForm({ ...reviewForm, roomTypeId: Number(e.target.value) })}>
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>{rt.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="rv-rating" className={labelClass}>Rating</label>
              <select id="rv-rating" className={inputClass} value={reviewForm.rating} onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}>
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>{r} Stars</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="rv-title" className={labelClass}>Headline</label>
            <input id="rv-title" required className={inputClass} value={reviewForm.title} onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })} placeholder="Memorable twilight stay" />
          </div>
          <div>
            <label htmlFor="rv-body" className={labelClass}>Your Experience</label>
            <textarea id="rv-body" required rows={4} minLength={10} className={inputClass} value={reviewForm.comment} onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })} placeholder="Share highlights from your suite, dining, or concierge service." />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReviewOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Publish Review</button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={!!cancelTarget}
        title={cancelTarget ? `Cancel Reservation ${cancelTarget.bookingCode}?` : ''}
        message={cancelTarget ? `Are you sure you want to cancel your stay in Room ${cancelTarget.roomNumber} (${cancelTarget.checkInDate} → ${cancelTarget.checkOutDate})?` : ''}
        confirmLabel="Cancel Stay"
        onConfirm={async () => {
          if (cancelTarget) await handleCancel(cancelTarget.id, cancelTarget.bookingCode);
        }}
        onClose={() => setCancelTarget(null)}
      />

      <Modal
        open={setupInfoOpen}
        title="Online Payments Coming Soon"
        subtitle="Real UPI, Card & Netbanking checkout via Razorpay"
        onClose={() => setSetupInfoOpen(false)}
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
          <p>
            Online payment checkout is built in and ready for live Razorpay payments (UPI, Debit/Credit Cards, and Netbanking), but the hotel has not connected its Razorpay API keys yet.
          </p>
          <p className="text-slate-400">
            Hotel administrators can activate real online payments by adding <span className="font-mono text-slate-200">RAZORPAY_KEY_ID</span> and <span className="font-mono text-slate-200">RAZORPAY_KEY_SECRET</span> in the server&apos;s Secrets settings. Meanwhile, please settle your balance at the front desk.
          </p>
          <div className="flex justify-end pt-2">
            <button type="button" onClick={() => setSetupInfoOpen(false)} className={btnPrimary}>
              Got it
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
