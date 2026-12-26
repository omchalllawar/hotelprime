import crypto from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRazorpayAmountPaise,
  getRazorpayConfig,
  verifyRazorpaySignature,
} from './razorpay.ts';

test('getRazorpayConfig enables gateway only when both keys exist', () => {
  assert.equal(getRazorpayConfig({}).enabled, false);
  assert.equal(getRazorpayConfig({ RAZORPAY_KEY_ID: 'rzp_test_123' }).enabled, false);
  assert.equal(
    getRazorpayConfig({ RAZORPAY_KEY_ID: 'rzp_test_123', RAZORPAY_KEY_SECRET: 'sec_456' }).enabled,
    true,
  );
});

test('computeRazorpayAmountPaise converts INR accurately and caps at server balance', () => {
  assert.deepEqual(computeRazorpayAmountPaise(15000.5), {
    amountInr: 15000.5,
    amountPaise: 1500050,
  });
  assert.deepEqual(computeRazorpayAmountPaise(15000, 5000), {
    amountInr: 5000,
    amountPaise: 500000,
  });
  assert.throws(() => computeRazorpayAmountPaise(0), /already paid/i);
  assert.throws(() => computeRazorpayAmountPaise(5000, 9000), /exceeds/i);
  assert.throws(() => computeRazorpayAmountPaise(5000, 0.5), /minimum/i);
});

test('verifyRazorpaySignature accepts valid HMAC-SHA256 and rejects tampered signatures', () => {
  const secret = 'test_secret_key';
  const orderId = 'order_ABC123';
  const paymentId = 'pay_XYZ789';
  const validSig = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  assert.equal(
    verifyRazorpaySignature({ orderId, paymentId, signature: validSig, keySecret: secret }),
    true,
  );
  assert.equal(
    verifyRazorpaySignature({ orderId, paymentId: 'pay_TAMPERED', signature: validSig, keySecret: secret }),
    false,
  );
  assert.equal(
    verifyRazorpaySignature({ orderId, paymentId, signature: 'bad', keySecret: secret }),
    false,
  );
});
