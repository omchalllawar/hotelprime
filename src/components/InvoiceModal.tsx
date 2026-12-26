import { Printer } from 'lucide-react';
import { formatCurrency } from '../shared/domain.ts';
import { Modal, StatusLabel, btnPrimary, btnSecondary } from './Ui.tsx';

export interface DetailedInvoice {
  id: number;
  invoiceNumber: string;
  bookingCode: string;
  roomNumber: string;
  customerName: string;
  subtotalRoom: number;
  subtotalFood: number;
  subtotalServices: number;
  discountAmount: number;
  gstRate: number;
  gstAmount: number;
  totalAmount: number;
  paidAmount: number;
  status: string;
  issuedAt: string;
  items: Array<{
    id: number;
    itemType: string;
    description: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  payments: Array<{
    id: number;
    paymentCode: string;
    amount: number;
    method: string;
    paymentType: string;
    paidAt: string;
  }>;
}

export function InvoiceModal({
  invoice,
  onClose,
}: {
  invoice: DetailedInvoice | null;
  onClose: () => void;
}) {
  if (!invoice) return null;
  const balance = Math.max(0, invoice.totalAmount - invoice.paidAmount);

  return (
    <Modal
      open={!!invoice}
      title={`Tax Invoice ${invoice.invoiceNumber}`}
      subtitle={`Booking ${invoice.bookingCode} · Suite ${invoice.roomNumber}`}
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <div className="print-surface space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-800">
          <div>
            <p className="font-display text-xl font-bold text-white tracking-tight">HotelPrime</p>
            <p className="text-xs text-slate-400 mt-1">14 Marine Drive Promenade, Mumbai 400021</p>
            <p className="text-xs text-slate-400">concierge@hotelprime.com · +91 22 6800 9400</p>
          </div>
          <div className="text-right text-xs space-y-1">
            <p className="font-mono text-slate-200 font-semibold">{invoice.invoiceNumber}</p>
            <p className="text-slate-400">Issued {invoice.issuedAt.slice(0, 10)}</p>
            <StatusLabel value={invoice.status} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 text-xs">
          <div>
            <p className="text-slate-400">Billed To</p>
            <p className="text-sm font-medium text-white mt-0.5">{invoice.customerName}</p>
          </div>
          <div className="text-right">
            <p className="text-slate-400">Reservation Reference</p>
            <p className="text-sm font-mono text-slate-200 mt-0.5">
              {invoice.bookingCode} / Room {invoice.roomNumber}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-800 rounded-xl">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]">
                <th className="text-left px-4 py-2.5 font-medium">Description</th>
                <th className="text-right px-4 py-2.5 font-medium">Qty</th>
                <th className="text-right px-4 py-2.5 font-medium">Rate</th>
                <th className="text-right px-4 py-2.5 font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {invoice.items.map((it) => (
                <tr key={it.id} className="text-xs">
                  <td className="px-4 py-2.5 text-slate-200">
                    <span className="text-slate-500 mr-2">{it.itemType}</span>
                    {it.description}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-300">{it.quantity}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-300">
                    {formatCurrency(it.unitPrice)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-100 font-medium">
                    {formatCurrency(it.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="ml-auto max-w-xs space-y-2 text-xs">
          <div className="flex justify-between text-slate-400">
            <span>Room Charges</span>
            <span className="font-mono tabular-nums text-slate-200">{formatCurrency(invoice.subtotalRoom)}</span>
          </div>
          {invoice.subtotalFood > 0 && (
            <div className="flex justify-between text-slate-400">
              <span>Dining & Room Service</span>
              <span className="font-mono tabular-nums text-slate-200">{formatCurrency(invoice.subtotalFood)}</span>
            </div>
          )}
          {invoice.subtotalServices > 0 && (
            <div className="flex justify-between text-slate-400">
              <span>Additional Services</span>
              <span className="font-mono tabular-nums text-slate-200">{formatCurrency(invoice.subtotalServices)}</span>
            </div>
          )}
          {invoice.discountAmount > 0 && (
            <div className="flex justify-between text-emerald-400">
              <span>Discount Applied</span>
              <span className="font-mono tabular-nums">-{formatCurrency(invoice.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-slate-400">
            <span>GST ({invoice.gstRate}%)</span>
            <span className="font-mono tabular-nums text-slate-200">{formatCurrency(invoice.gstAmount)}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-slate-800 text-sm font-semibold text-white">
            <span>Total Amount</span>
            <span className="font-mono tabular-nums">{formatCurrency(invoice.totalAmount)}</span>
          </div>
          <div className="flex justify-between text-emerald-400">
            <span>Amount Paid</span>
            <span className="font-mono tabular-nums">{formatCurrency(invoice.paidAmount)}</span>
          </div>
          <div className="flex justify-between text-amber-400 font-medium">
            <span>Balance Due</span>
            <span className="font-mono tabular-nums">{formatCurrency(balance)}</span>
          </div>
        </div>

        {invoice.payments.length > 0 && (
          <div className="pt-4 border-t border-slate-800">
            <h3 className="text-xs font-medium text-slate-400 mb-2">Payment History</h3>
            <div className="space-y-1.5 text-xs">
              {invoice.payments.map((p) => (
                <div key={p.id} className="flex items-center justify-between text-slate-300">
                  <span>
                    <span className="font-mono text-slate-400">{p.paymentCode}</span> · {p.method} · {p.paidAt.slice(0, 10)}
                  </span>
                  <span className={`font-mono tabular-nums ${p.paymentType === 'REFUND' ? 'text-red-400' : 'text-emerald-400'}`}>
                    {p.paymentType === 'REFUND' ? '-' : '+'}
                    {formatCurrency(p.amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="no-print flex items-center justify-end gap-2 pt-4 border-t border-slate-800">
          <button type="button" onClick={onClose} className={btnSecondary}>
            Close
          </button>
          <button type="button" onClick={() => window.print()} className={btnPrimary}>
            <Printer className="w-4 h-4" />
            Print / Save PDF
          </button>
        </div>
      </div>
    </Modal>
  );
}
