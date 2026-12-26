import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, FileText, Percent, Plus, IndianRupee, RotateCcw } from 'lucide-react';
import { api } from '../lib/api.ts';
import { startRazorpayCheckout, type GatewayConfig } from '../lib/razorpay.ts';
import { formatCurrency } from '../shared/domain.ts';
import type { PaymentMethod } from '../shared/types.ts';
import { InvoiceModal, type DetailedInvoice } from './InvoiceModal.tsx';
import {
  LoadingRows,
  Modal,
  SectionHeader,
  StatusLabel,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
} from './Ui.tsx';

export function BillingView({
  onNotify,
}: {
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [invoices, setInvoices] = useState<DetailedInvoice[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'invoices' | 'payments'>('invoices');
  const [viewing, setViewing] = useState<DetailedInvoice | null>(null);

  const [payTarget, setPayTarget] = useState<DetailedInvoice | null>(null);
  const [payForm, setPayForm] = useState({
    amount: 0,
    method: 'UPI' as PaymentMethod,
    paymentType: 'PAYMENT' as 'PAYMENT' | 'REFUND',
    referenceNo: '',
    note: '',
  });

  const [chargeTarget, setChargeTarget] = useState<DetailedInvoice | null>(null);
  const [chargeForm, setChargeForm] = useState({
    itemType: 'SERVICE' as 'SERVICE' | 'FOOD' | 'ROOM',
    description: '',
    quantity: 1,
    unitPrice: 1500,
  });

  const [discountTarget, setDiscountTarget] = useState<DetailedInvoice | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [gateway, setGateway] = useState<GatewayConfig | null>(null);
  const [gatewayOpen, setGatewayOpen] = useState(false);
  const [gatewayBusy, setGatewayBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [iRes, pRes, gwRes] = await Promise.all([
        api.get('/api/invoices'),
        api.get('/api/payments'),
        api.get<GatewayConfig>('/api/payments/gateway-config').catch(() => null),
      ]);
      setInvoices(iRes.invoices || []);
      setPayments(pRes.payments || []);
      if (gwRes) setGateway(gwRes);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load billing data.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    try {
      await api.post('/api/payments', {
        invoiceId: payTarget.id,
        ...payForm,
      });
      onNotify('success', `${payForm.paymentType === 'REFUND' ? 'Refund' : 'Payment'} recorded for ${payTarget.invoiceNumber}.`);
      setPayTarget(null);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not record payment.');
    }
  };

  const handleAddCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chargeTarget) return;
    try {
      await api.post(`/api/invoices/${chargeTarget.id}/items`, chargeForm);
      onNotify('success', `Charge added to ${chargeTarget.invoiceNumber} with GST recalculated.`);
      setChargeTarget(null);
      setChargeForm({ itemType: 'SERVICE', description: '', quantity: 1, unitPrice: 1500 });
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not add folio charge.');
    }
  };

  const handleDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!discountTarget) return;
    try {
      await api.post(`/api/invoices/${discountTarget.id}/discount`, { discountAmount });
      onNotify('success', `Discount updated for ${discountTarget.invoiceNumber} with GST recalculated.`);
      setDiscountTarget(null);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not apply discount.');
    }
  };

  const launchOnlineCheckout = async () => {
    if (!payTarget) return;
    if (!gateway?.enabled) {
      setGatewayOpen(true);
      return;
    }
    setGatewayBusy(true);
    try {
      const done = await startRazorpayCheckout({
        invoiceId: payTarget.id,
        amountInr: payForm.amount,
      });
      onNotify('success', `Online payment ${done.paymentCode} verified for ${done.invoiceNumber}.`);
      setPayTarget(null);
      load();
    } catch (err) {
      onNotify('info', err instanceof Error ? err.message : 'Online payment was not completed.');
    } finally {
      setGatewayBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Billing & Payments"
        subtitle="Automatic GST invoicing, folio charges, refunds, and live Razorpay online payment verification (no card numbers stored)."
        action={
          <button
            type="button"
            onClick={() => setGatewayOpen(true)}
            className={btnSecondary}
          >
            <CreditCard className="w-4 h-4" />
            {gateway?.enabled ? 'Razorpay Connected' : 'Setup Online Payments'}
          </button>
        }
      />

      <div className="flex items-center gap-1 p-1 bg-[#0F1629] border border-slate-800 rounded-lg w-fit">
        <button type="button" onClick={() => setTab('invoices')} className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'invoices' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'}`}>
          GST Invoices ({invoices.length})
        </button>
        <button type="button" onClick={() => setTab('payments')} className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'payments' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'}`}>
          Payment Ledger ({payments.length})
        </button>
      </div>

      {loading ? (
        <LoadingRows />
      ) : tab === 'invoices' ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
                <th className="text-left px-4 py-3 font-medium">Invoice</th>
                <th className="text-left px-4 py-3 font-medium">Guest / Room</th>
                <th className="text-right px-4 py-3 font-medium">Subtotal</th>
                <th className="text-right px-4 py-3 font-medium">GST</th>
                <th className="text-right px-4 py-3 font-medium">Total</th>
                <th className="text-right px-4 py-3 font-medium">Balance</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {invoices.map((inv) => {
                const bal = Math.max(0, inv.totalAmount - inv.paidAmount);
                const sub = inv.subtotalRoom + inv.subtotalFood + inv.subtotalServices;
                return (
                  <tr key={inv.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3 font-mono text-xs text-white whitespace-nowrap">{inv.invoiceNumber}</td>
                    <td className="px-4 py-3 text-xs text-slate-200 whitespace-nowrap">
                      {inv.customerName}
                      <span className="text-slate-500 ml-1.5">· Rm {inv.roomNumber}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-300 whitespace-nowrap">{formatCurrency(sub)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-400 whitespace-nowrap">{formatCurrency(inv.gstAmount)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-white font-medium whitespace-nowrap">{formatCurrency(inv.totalAmount)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-amber-400 whitespace-nowrap">{formatCurrency(bal)}</td>
                    <td className="px-4 py-3 whitespace-nowrap"><StatusLabel value={inv.status} /></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setChargeTarget(inv)}
                          className={`${btnSecondary} py-1 px-2 text-xs`}
                          aria-label={`Add charge to ${inv.invoiceNumber}`}
                          title="Add Charge"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDiscountTarget(inv);
                            setDiscountAmount(inv.discountAmount || 0);
                          }}
                          className={`${btnSecondary} py-1 px-2 text-xs`}
                          aria-label={`Apply discount to ${inv.invoiceNumber}`}
                          title="Apply Discount"
                        >
                          <Percent className="w-3.5 h-3.5" />
                        </button>
                        {bal > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayTarget(inv);
                              setPayForm({ amount: bal, method: 'UPI', paymentType: 'PAYMENT', referenceNo: '', note: '' });
                            }}
                            className={`${btnPrimary} py-1 px-2.5 text-xs`}
                            aria-label={`Record payment for ${inv.invoiceNumber}`}
                          >
                            <IndianRupee className="w-3 h-3" />
                            Pay
                          </button>
                        )}
                        {inv.paidAmount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayTarget(inv);
                              setPayForm({ amount: inv.paidAmount, method: 'UPI', paymentType: 'REFUND', referenceNo: '', note: '' });
                            }}
                            className={`${btnSecondary} py-1 px-2 text-xs text-red-300 border-red-500/30 hover:bg-red-500/10`}
                            aria-label={`Issue refund for ${inv.invoiceNumber}`}
                            title="Issue Refund"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setViewing(inv)}
                          className={`${btnSecondary} py-1 px-2.5 text-xs`}
                          aria-label={`View invoice ${inv.invoiceNumber}`}
                          title="View Invoice"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
                <th className="text-left px-4 py-3 font-medium">Payment ID</th>
                <th className="text-left px-4 py-3 font-medium">Invoice</th>
                <th className="text-left px-4 py-3 font-medium">Guest</th>
                <th className="text-left px-4 py-3 font-medium">Method / Ref</th>
                <th className="text-left px-4 py-3 font-medium">Date</th>
                <th className="text-right px-4 py-3 font-medium">Amount</th>
                <th className="text-left px-4 py-3 font-medium">Type</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 font-mono text-xs text-white whitespace-nowrap">{p.paymentCode}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-300 whitespace-nowrap">{p.invoiceNumber}</td>
                  <td className="px-4 py-3 text-xs text-slate-200 whitespace-nowrap">{p.customerName}</td>
                  <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">{p.method} · <span className="font-mono">{p.referenceNo}</span></td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-400 whitespace-nowrap">{p.paidAt.slice(0, 10)}</td>
                  <td className={`px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap ${p.paymentType === 'REFUND' ? 'text-red-400' : 'text-emerald-400'}`}>
                    {p.paymentType === 'REFUND' ? '-' : '+'}{formatCurrency(p.amount)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap"><StatusLabel value={p.paymentType === 'REFUND' ? 'REFUNDED' : p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <InvoiceModal invoice={viewing} onClose={() => setViewing(null)} />

      <Modal open={!!payTarget} title={payTarget ? `Record Settlement — ${payTarget.invoiceNumber}` : ''} onClose={() => setPayTarget(null)}>
        {payTarget && (
          <form onSubmit={handlePayment} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="pay-type" className={labelClass}>Type</label>
                <select id="pay-type" className={inputClass} value={payForm.paymentType} onChange={(e) => setPayForm({ ...payForm, paymentType: e.target.value as 'PAYMENT' | 'REFUND' })}>
                  <option value="PAYMENT">Payment</option>
                  <option value="REFUND">Refund</option>
                </select>
              </div>
              <div>
                <label htmlFor="pay-method" className={labelClass}>Method</label>
                <select id="pay-method" className={inputClass} value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value as PaymentMethod })}>
                  <option value="UPI">UPI</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Debit / Credit Card</option>
                  <option value="ONLINE">Online Transfer</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="pay-amt" className={labelClass}>Amount (INR)</label>
              <input id="pay-amt" type="number" step="0.01" min={1} required className={inputClass} value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })} />
            </div>
            <div>
              <label htmlFor="pay-ref" className={labelClass}>Transaction Reference</label>
              <input id="pay-ref" className={inputClass} value={payForm.referenceNo} onChange={(e) => setPayForm({ ...payForm, referenceNo: e.target.value })} placeholder="UPI / bank reference (never enter card number)" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
              {payForm.paymentType === 'PAYMENT' ? (
                <button
                  type="button"
                  disabled={gatewayBusy}
                  onClick={launchOnlineCheckout}
                  className={`${btnSecondary} text-xs`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  {gatewayBusy ? 'Opening…' : 'Collect via Razorpay'}
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button type="button" onClick={() => setPayTarget(null)} className={btnSecondary}>Cancel</button>
                <button type="submit" className={btnPrimary}>Record {payForm.paymentType === 'REFUND' ? 'Refund' : 'Payment'}</button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!chargeTarget} title={chargeTarget ? `Add Charge — ${chargeTarget.invoiceNumber}` : ''} onClose={() => setChargeTarget(null)}>
        {chargeTarget && (
          <form onSubmit={handleAddCharge} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ch-type" className={labelClass}>Charge Type</label>
                <select id="ch-type" className={inputClass} value={chargeForm.itemType} onChange={(e) => setChargeForm({ ...chargeForm, itemType: e.target.value as any })}>
                  <option value="SERVICE">Additional Service</option>
                  <option value="FOOD">Food & Dining</option>
                  <option value="ROOM">Room Upgrade</option>
                </select>
              </div>
              <div>
                <label htmlFor="ch-qty" className={labelClass}>Quantity</label>
                <input id="ch-qty" type="number" min={1} required className={inputClass} value={chargeForm.quantity} onChange={(e) => setChargeForm({ ...chargeForm, quantity: Number(e.target.value) })} />
              </div>
            </div>
            <div>
              <label htmlFor="ch-desc" className={labelClass}>Description</label>
              <input id="ch-desc" required className={inputClass} value={chargeForm.description} onChange={(e) => setChargeForm({ ...chargeForm, description: e.target.value })} placeholder="Airport transfer, spa treatment, laundry..." />
            </div>
            <div>
              <label htmlFor="ch-price" className={labelClass}>Unit Price (INR)</label>
              <input id="ch-price" type="number" min={1} required className={inputClass} value={chargeForm.unitPrice} onChange={(e) => setChargeForm({ ...chargeForm, unitPrice: Number(e.target.value) })} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setChargeTarget(null)} className={btnSecondary}>Cancel</button>
              <button type="submit" className={btnPrimary}>Add to Folio</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!discountTarget} title={discountTarget ? `Apply Discount — ${discountTarget.invoiceNumber}` : ''} onClose={() => setDiscountTarget(null)} maxWidth="max-w-md">
        {discountTarget && (
          <form onSubmit={handleDiscount} className="space-y-4">
            <p className="text-xs text-slate-400">
              Gross subtotal:{' '}
              <span className="font-mono text-white">
                {formatCurrency(discountTarget.subtotalRoom + discountTarget.subtotalFood + discountTarget.subtotalServices)}
              </span>
              . GST will recalculate automatically after applying this discount.
            </p>
            <div>
              <label htmlFor="disc-amt" className={labelClass}>Discount Amount (INR)</label>
              <input
                id="disc-amt"
                type="number"
                min={0}
                step="1"
                required
                className={inputClass}
                value={discountAmount}
                onChange={(e) => setDiscountAmount(Number(e.target.value))}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDiscountTarget(null)} className={btnSecondary}>Cancel</button>
              <button type="submit" className={btnPrimary}>Apply Discount</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={gatewayOpen}
        title="Razorpay Online Payment Gateway"
        subtitle={gateway?.enabled ? 'Live checkout is connected and verifying signatures' : 'Setup required to accept real UPI, Cards, and Netbanking'}
        onClose={() => setGatewayOpen(false)}
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
          {gateway?.enabled ? (
            <>
              <p className="text-emerald-400 font-medium">
                Connected — Key ID: <span className="font-mono">{gateway.keyId}</span>
              </p>
              <p className="text-slate-400">
                Guests can click <strong className="text-white">Pay Now</strong> on any unpaid invoice inside the Guest Portal, and staff can click <strong className="text-white">Collect via Razorpay</strong> inside the payment modal. Every payment is verified server-side with HMAC-SHA256 before updating the invoice.
              </p>
            </>
          ) : (
            <>
              <p>
                HotelPrime supports real <strong className="text-white">Razorpay Standard Checkout</strong> (UPI, Debit/Credit Cards, Netbanking, and Wallets). Card numbers never touch your server.
              </p>
              <ol className="list-decimal list-inside space-y-1.5 text-slate-400">
                <li>Create a free Razorpay account and copy your Test or Live API keys.</li>
                <li>Open <strong className="text-slate-200">Settings → Secrets</strong> in AI Studio (or your server <span className="font-mono">.env</span>).</li>
                <li>Add <span className="font-mono text-violet-300">RAZORPAY_KEY_ID</span> and <span className="font-mono text-violet-300">RAZORPAY_KEY_SECRET</span>.</li>
                <li>Restart the app — <strong className="text-slate-200">Pay Now</strong> activates automatically.</li>
              </ol>
            </>
          )}
          <div className="flex justify-end pt-2">
            <button type="button" onClick={() => setGatewayOpen(false)} className={btnPrimary}>
              Close
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
