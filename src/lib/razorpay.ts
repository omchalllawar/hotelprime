import { api } from './api.ts';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (resp: any) => void) => void;
    };
  }
}

export interface GatewayConfig {
  enabled: boolean;
  provider: 'razorpay';
  keyId: string | null;
  currency: 'INR';
}

function loadRazorpayScript(): Promise<void> {
  if (typeof window !== 'undefined' && window.Razorpay) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Could not load Razorpay Checkout.')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load Razorpay Checkout.'));
    document.body.appendChild(script);
  });
}

export async function startRazorpayCheckout({
  invoiceId,
  amountInr,
}: {
  invoiceId: number;
  amountInr?: number;
}): Promise<{ ok: true; paymentCode: string; invoiceNumber: string }> {
  const order = await api.post<{
    orderId: string;
    amountPaise: number;
    currency: string;
    keyId: string;
    invoiceNumber: string;
    prefill: { name: string; email: string; contact: string };
  }>('/api/payments/razorpay/order', { invoiceId, amount: amountInr });

  await loadRazorpayScript();
  if (!window.Razorpay) {
    throw new Error('Payment checkout could not initialize in this browser.');
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const rzp = new window.Razorpay!({
      key: order.keyId,
      amount: order.amountPaise,
      currency: order.currency,
      name: 'HotelPrime',
      description: `Invoice ${order.invoiceNumber}`,
      order_id: order.orderId,
      prefill: order.prefill,
      theme: { color: '#7c3aed' },
      modal: {
        ondismiss: () => {
          if (!settled) {
            settled = true;
            reject(new Error('Payment cancelled.'));
          }
        },
      },
      handler: async (resp: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        if (settled) return;
        settled = true;
        try {
          const verified = await api.post<{ payment: { paymentCode: string }; invoice: { invoiceNumber: string } }>(
            '/api/payments/razorpay/verify',
            {
              invoiceId,
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature,
            },
          );
          resolve({
            ok: true,
            paymentCode: verified.payment.paymentCode,
            invoiceNumber: verified.invoice.invoiceNumber,
          });
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Payment verification failed.'));
        }
      },
    });

    rzp.on('payment.failed', (resp: any) => {
      if (!settled) {
        settled = true;
        reject(new Error(resp?.error?.description || 'Payment failed.'));
      }
    });
    rzp.open();
  });
}
