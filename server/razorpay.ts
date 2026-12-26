import crypto from 'node:crypto';
import { round2 } from '../src/shared/domain.ts';

export interface RazorpayConfig {
  enabled: boolean;
  keyId: string;
  keySecret: string;
}

export function getRazorpayConfig(env: NodeJS.ProcessEnv = process.env): RazorpayConfig {
  const keyId = (env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (env.RAZORPAY_KEY_SECRET || '').trim();
  return {
    enabled: Boolean(keyId && keySecret),
    keyId,
    keySecret,
  };
}

/**
 * Computes exact payable amount in INR paise strictly capped at the server-side remaining invoice balance.
 */
export function computeRazorpayAmountPaise(
  balanceInr: number,
  requestedInr?: number,
): { amountInr: number; amountPaise: number } {
  const cleanBalance = round2(Math.max(0, balanceInr));
  if (cleanBalance <= 0) {
    throw new Error('This invoice is already paid in full.');
  }
  const target = requestedInr !== undefined ? round2(requestedInr) : cleanBalance;
  if (!Number.isFinite(target) || target < 1) {
    throw new Error('Minimum online payment amount is INR 1.');
  }
  if (target > cleanBalance + 0.01) {
    throw new Error(`Payment amount exceeds remaining balance (INR ${cleanBalance}).`);
  }
  const safeInr = Math.min(target, cleanBalance);
  const amountPaise = Math.round(safeInr * 100);
  if (amountPaise < 100) {
    throw new Error('Minimum online payment amount is INR 1.');
  }
  return { amountInr: safeInr, amountPaise };
}

/**
 * Verifies Razorpay checkout HMAC-SHA256 signature in constant time.
 */
export function verifyRazorpaySignature({
  orderId,
  paymentId,
  signature,
  keySecret,
}: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret: string;
}): boolean {
  if (!orderId || !paymentId || !signature || !keySecret) return false;
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature.trim(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function createRazorpayOrder({
  keyId,
  keySecret,
  amountPaise,
  receipt,
  notes,
}: {
  keyId: string;
  keySecret: string;
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{ id: string; amount: number; currency: string }> {
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt: receipt.slice(0, 40),
      notes,
    }),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as { error?: { description?: string } } | null;
    const msg = errBody?.error?.description || `Payment gateway error (${res.status}).`;
    throw new Error(msg);
  }
  return (await res.json()) as { id: string; amount: number; currency: string };
}
