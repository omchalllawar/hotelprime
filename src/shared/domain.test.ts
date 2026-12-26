import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateNights,
  canAccessSection,
  computeInvoiceTotals,
  computeOccupancyPct,
  datesOverlap,
  determineGstRate,
  escapeCsvCell,
  isValidRoomTransition,
  toCsv,
} from './domain.ts';

test('datesOverlap prevents double booking while allowing same-day turnover', () => {
  assert.equal(datesOverlap('2026-12-26', '2026-12-29', '2026-12-27', '2026-12-30'), true);
  assert.equal(datesOverlap('2026-12-26', '2026-12-29', '2026-12-26', '2026-12-28'), true);
  assert.equal(datesOverlap('2026-12-26', '2026-12-29', '2026-12-29', '2026-12-31'), false);
  assert.equal(datesOverlap('2026-12-29', '2026-12-31', '2026-12-26', '2026-12-29'), false);
});

test('calculateNights computes exact stay duration', () => {
  assert.equal(calculateNights('2026-12-26', '2026-12-29'), 3);
  assert.equal(calculateNights('2026-12-26', '2026-12-26'), 0);
  assert.equal(calculateNights('2026-12-30', '2026-12-26'), 0);
});

test('determineGstRate applies standard hospitality slabs', () => {
  assert.equal(determineGstRate(6500), 12);
  assert.equal(determineGstRate(7500), 12);
  assert.equal(determineGstRate(12500), 18);
});

test('computeInvoiceTotals calculates room, food, services, discount, and GST', () => {
  const totals = computeInvoiceTotals(
    [
      { itemType: 'ROOM', lineTotal: 25000 },
      { itemType: 'FOOD', lineTotal: 3200 },
      { itemType: 'SERVICE', lineTotal: 1800 },
    ],
    18,
    2000,
  );
  assert.equal(totals.subtotalRoom, 25000);
  assert.equal(totals.subtotalFood, 3200);
  assert.equal(totals.subtotalServices, 1800);
  assert.equal(totals.discountAmount, 2000);
  assert.equal(totals.taxableAmount, 28000);
  assert.equal(totals.gstAmount, 5040);
  assert.equal(totals.totalAmount, 33040);
});

test('computeOccupancyPct handles zero rooms safely', () => {
  assert.equal(computeOccupancyPct(0, 0), 0);
  assert.equal(computeOccupancyPct(12, 18), 66.67);
});

test('isValidRoomTransition enforces housekeeping turnover flow', () => {
  assert.equal(isValidRoomTransition('OCCUPIED', 'CLEANING'), true);
  assert.equal(isValidRoomTransition('OCCUPIED', 'AVAILABLE'), false);
  assert.equal(isValidRoomTransition('CLEANING', 'AVAILABLE'), true);
});

test('escapeCsvCell neutralizes formula injection and quotes commas', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('Suite, Tower A'), '"Suite, Tower A"');
  assert.equal(toCsv(['Room', 'Rate'], [['101', 6500]]), 'Room,Rate\r\n101,6500');
});

test('RBAC matrix isolates portal sections strictly by role', () => {
  assert.equal(canAccessSection('SUPER_ADMIN', 'audit'), true);
  assert.equal(canAccessSection('RECEPTIONIST', 'frontdesk'), true);
  assert.equal(canAccessSection('RECEPTIONIST', 'staff'), false);
  assert.equal(canAccessSection('HOUSEKEEPING', 'housekeeping'), true);
  assert.equal(canAccessSection('HOUSEKEEPING', 'billing'), false);
  assert.equal(canAccessSection('RESTAURANT', 'restaurant'), true);
  assert.equal(canAccessSection('ACCOUNTANT', 'billing'), true);
  assert.equal(canAccessSection('CUSTOMER', 'dashboard'), false);
  assert.equal(canAccessSection('CUSTOMER', 'customer_portal'), true);
});
