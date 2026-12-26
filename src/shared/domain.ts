import type { BookingStatus, InvoiceItem, RoleName, RoomStatus } from './types.ts';

export const ACTIVE_BOOKING_STATUSES: ReadonlySet<BookingStatus> = new Set([
  'PENDING',
  'CONFIRMED',
  'CHECKED_IN',
]);

/**
 * Returns true if two [checkIn, checkOut) date intervals overlap.
 * Same-day checkout and next-guest check-in do NOT overlap.
 */
export function datesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

/**
 * Calculates number of nights between two YYYY-MM-DD dates.
 * Returns 0 if end <= start or invalid date strings.
 */
export function calculateNights(checkInDate: string, checkOutDate: string): number {
  const start = Date.parse(`${checkInDate}T00:00:00Z`);
  const end = Date.parse(`${checkOutDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return 0;
  }
  return Math.round((end - start) / 86_400_000);
}

/**
 * Determines Indian hotel hospitality GST slab rate based on nightly room tariff.
 * Standard slab: 12% for nightly rate <= 7500, 18% above 7500.
 */
export function determineGstRate(nightlyRate: number): number {
  return nightlyRate > 7500 ? 18 : 12;
}

export interface InvoiceTotals {
  subtotalRoom: number;
  subtotalFood: number;
  subtotalServices: number;
  discountAmount: number;
  taxableAmount: number;
  gstRate: number;
  gstAmount: number;
  totalAmount: number;
}

/**
 * Computes itemized invoice totals with GST strictly rounded to 2 decimal places.
 */
export function computeInvoiceTotals(
  items: Pick<InvoiceItem, 'itemType' | 'lineTotal'>[],
  gstRate: number,
  explicitDiscount = 0,
): InvoiceTotals {
  let subtotalRoom = 0;
  let subtotalFood = 0;
  let subtotalServices = 0;
  let itemDiscounts = 0;

  for (const item of items) {
    const val = Number(item.lineTotal) || 0;
    if (item.itemType === 'ROOM') subtotalRoom += val;
    else if (item.itemType === 'FOOD') subtotalFood += val;
    else if (item.itemType === 'SERVICE') subtotalServices += val;
    else if (item.itemType === 'DISCOUNT') itemDiscounts += Math.abs(val);
  }

  const gross = subtotalRoom + subtotalFood + subtotalServices;
  const discountAmount = Math.min(gross, Math.max(0, round2(itemDiscounts + explicitDiscount)));
  const taxableAmount = Math.max(0, round2(gross - discountAmount));
  const gstAmount = round2((taxableAmount * gstRate) / 100);
  const totalAmount = round2(taxableAmount + gstAmount);

  return {
    subtotalRoom: round2(subtotalRoom),
    subtotalFood: round2(subtotalFood),
    subtotalServices: round2(subtotalServices),
    discountAmount,
    taxableAmount,
    gstRate,
    gstAmount,
    totalAmount,
  };
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computeOccupancyPct(occupiedCount: number, totalRooms: number): number {
  if (totalRooms <= 0) return 0;
  return round2((occupiedCount / totalRooms) * 100);
}

const ALLOWED_ROOM_TRANSITIONS: Record<RoomStatus, RoomStatus[]> = {
  AVAILABLE: ['AVAILABLE', 'RESERVED', 'OCCUPIED', 'CLEANING', 'MAINTENANCE'],
  RESERVED: ['RESERVED', 'OCCUPIED', 'AVAILABLE', 'CLEANING', 'MAINTENANCE'],
  OCCUPIED: ['OCCUPIED', 'CLEANING', 'MAINTENANCE'],
  CLEANING: ['CLEANING', 'AVAILABLE', 'MAINTENANCE'],
  MAINTENANCE: ['MAINTENANCE', 'CLEANING', 'AVAILABLE'],
};

export function isValidRoomTransition(from: RoomStatus, to: RoomStatus): boolean {
  return ALLOWED_ROOM_TRANSITIONS[from]?.includes(to) ?? false;
}

export function formatCode(prefix: string, seq: number): string {
  const padded = String(seq).padStart(4, '0');
  return `${prefix}-${padded}`;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(baseDate: string, days: number): string {
  const d = new Date(`${baseDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Escapes RFC-4180 CSV fields and prevents spreadsheet formula injection.
 */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return lines.join('\r\n');
}

export type PortalSection =
  | 'dashboard'
  | 'rooms'
  | 'bookings'
  | 'customers'
  | 'frontdesk'
  | 'billing'
  | 'restaurant'
  | 'housekeeping'
  | 'staff'
  | 'inventory'
  | 'reports'
  | 'audit'
  | 'customer_portal';

const ROLE_SECTIONS: Record<RoleName, PortalSection[]> = {
  SUPER_ADMIN: [
    'dashboard',
    'rooms',
    'bookings',
    'customers',
    'frontdesk',
    'billing',
    'restaurant',
    'housekeeping',
    'staff',
    'inventory',
    'reports',
    'audit',
  ],
  HOTEL_ADMIN: [
    'dashboard',
    'rooms',
    'bookings',
    'customers',
    'frontdesk',
    'billing',
    'restaurant',
    'housekeeping',
    'staff',
    'inventory',
    'reports',
    'audit',
  ],
  RECEPTIONIST: ['dashboard', 'frontdesk', 'bookings', 'rooms', 'customers', 'billing'],
  ACCOUNTANT: ['dashboard', 'billing', 'reports', 'bookings', 'customers'],
  HOUSEKEEPING: ['housekeeping', 'rooms'],
  RESTAURANT: ['restaurant', 'bookings', 'inventory'],
  CUSTOMER: ['customer_portal'],
};

export function getAllowedSections(role: RoleName): PortalSection[] {
  return ROLE_SECTIONS[role] ?? ['customer_portal'];
}

export function canAccessSection(role: RoleName, section: PortalSection): boolean {
  return getAllowedSections(role).includes(section);
}
