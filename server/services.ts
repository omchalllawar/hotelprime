import {
  ACTIVE_BOOKING_STATUSES,
  computeInvoiceTotals,
  computeOccupancyPct,
  datesOverlap,
  determineGstRate,
  formatCode,
  round2,
  todayIsoDate,
} from '../src/shared/domain.ts';
import type {
  DashboardSummary,
  DatabaseSchema,
  Notification,
  PublicUser,
} from '../src/shared/types.ts';
import { nextId } from './db.ts';

export function logAudit(
  db: DatabaseSchema,
  actor: PublicUser,
  action: string,
  entityType: string,
  entityId: string | number,
  summary: string,
  ipAddress = '127.0.0.1',
): void {
  db.auditLogs.unshift({
    id: nextId(db, 'auditLogs'),
    actorUserId: actor.id,
    actorName: actor.fullName,
    action,
    entityType,
    entityId: String(entityId),
    summary,
    ipAddress,
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 250) {
    db.auditLogs.length = 250;
  }
}

export function pushNotification(
  db: DatabaseSchema,
  payload: Omit<Notification, 'id' | 'isRead' | 'createdAt'>,
): void {
  db.notifications.unshift({
    ...payload,
    id: nextId(db, 'notifications'),
    isRead: false,
    createdAt: new Date().toISOString(),
  });
  if (db.notifications.length > 100) {
    db.notifications.length = 100;
  }
}

export function hasBookingConflict(
  db: DatabaseSchema,
  roomId: number,
  checkInDate: string,
  checkOutDate: string,
  excludeBookingId?: number,
): boolean {
  return db.bookings.some((b) => {
    if (b.roomId !== roomId) return false;
    if (excludeBookingId !== undefined && b.id === excludeBookingId) return false;
    if (!ACTIVE_BOOKING_STATUSES.has(b.status)) return false;
    return datesOverlap(checkInDate, checkOutDate, b.checkInDate, b.checkOutDate);
  });
}

export function getAvailableRoomsForRange(
  db: DatabaseSchema,
  checkInDate: string,
  checkOutDate: string,
  guests = 1,
  roomTypeId?: number,
) {
  return db.rooms.filter((room) => {
    if (!room.isActive) return false;
    if (room.status === 'MAINTENANCE') return false;
    if (room.capacity < guests) return false;
    if (roomTypeId && room.roomTypeId !== roomTypeId) return false;
    return !hasBookingConflict(db, room.id, checkInDate, checkOutDate);
  });
}

export function recalculateInvoice(db: DatabaseSchema, invoiceId: number, explicitDiscount?: number) {
  const invoice = db.invoices.find((inv) => inv.id === invoiceId);
  if (!invoice) return null;
  const items = db.invoiceItems.filter((it) => it.invoiceId === invoiceId);
  const discountToUse = explicitDiscount !== undefined ? explicitDiscount : invoice.discountAmount;
  const totals = computeInvoiceTotals(items, invoice.gstRate, discountToUse);

  invoice.subtotalRoom = totals.subtotalRoom;
  invoice.subtotalFood = totals.subtotalFood;
  invoice.subtotalServices = totals.subtotalServices;
  invoice.discountAmount = totals.discountAmount;
  invoice.gstAmount = totals.gstAmount;
  invoice.totalAmount = totals.totalAmount;

  const totalPayments = db.payments
    .filter((p) => p.invoiceId === invoiceId && p.status !== 'PENDING')
    .reduce((acc, p) => (p.paymentType === 'REFUND' ? acc - p.amount : acc + p.amount), 0);

  invoice.paidAmount = Math.max(0, round2(totalPayments));

  if (invoice.paidAmount === 0 && db.payments.some((p) => p.invoiceId === invoiceId && p.paymentType === 'REFUND')) {
    invoice.status = 'REFUNDED';
  } else if (invoice.paidAmount >= invoice.totalAmount && invoice.totalAmount > 0) {
    invoice.status = 'PAID';
  } else if (invoice.paidAmount > 0) {
    invoice.status = 'PARTIAL';
  } else {
    invoice.status = 'UNPAID';
  }

  return invoice;
}

export function ensureInvoiceForBooking(db: DatabaseSchema, bookingId: number) {
  const existing = db.invoices.find((inv) => inv.bookingId === bookingId);
  if (existing) return existing;

  const booking = db.bookings.find((b) => b.id === bookingId);
  if (!booking) return null;

  const invId = nextId(db, 'invoices');
  const gstRate = determineGstRate(booking.nightlyRate);
  const item = {
    id: nextId(db, 'invoiceItems'),
    invoiceId: invId,
    itemType: 'ROOM' as const,
    description: `Room Stay (${booking.nights} night${booking.nights > 1 ? 's' : ''}) — Booking ${booking.bookingCode}`,
    quantity: booking.nights,
    unitPrice: booking.nightlyRate,
    lineTotal: booking.roomTotal,
    referenceId: booking.bookingCode,
  };
  db.invoiceItems.push(item);

  const totals = computeInvoiceTotals([item], gstRate, 0);
  const invoice = {
    id: invId,
    invoiceNumber: formatCode('INV', invId),
    bookingId: booking.id,
    customerId: booking.customerId,
    subtotalRoom: totals.subtotalRoom,
    subtotalFood: 0,
    subtotalServices: 0,
    discountAmount: 0,
    gstRate,
    gstAmount: totals.gstAmount,
    totalAmount: totals.totalAmount,
    paidAmount: 0,
    status: 'UNPAID' as const,
    issuedAt: new Date().toISOString(),
  };
  db.invoices.push(invoice);
  return invoice;
}

export function getCustomerDisplayName(db: DatabaseSchema, customerId: number): string {
  const cust = db.customers.find((c) => c.id === customerId);
  if (!cust) return 'Walk-in Guest';
  const usr = db.users.find((u) => u.id === cust.userId);
  return usr?.fullName ?? 'Guest';
}

export function computeDashboardSummary(db: DatabaseSchema): DashboardSummary {
  const today = todayIsoDate();
  const currentMonth = today.slice(0, 7);

  const activeRooms = db.rooms.filter((r) => r.isActive);
  const totalRooms = activeRooms.length;
  const occupiedRooms = activeRooms.filter((r) => r.status === 'OCCUPIED').length;
  const availableRooms = activeRooms.filter((r) => r.status === 'AVAILABLE').length;
  const reservedRooms = activeRooms.filter((r) => r.status === 'RESERVED').length;
  const cleaningRooms = activeRooms.filter((r) => r.status === 'CLEANING').length;
  const maintenanceRooms = activeRooms.filter((r) => r.status === 'MAINTENANCE').length;

  const netPaymentValue = (p: DatabaseSchema['payments'][number]) =>
    p.paymentType === 'REFUND' ? -p.amount : p.amount;

  const todayRevenue = round2(
    db.payments
      .filter((p) => p.status === 'COMPLETED' && p.paidAt.slice(0, 10) === today)
      .reduce((acc, p) => acc + netPaymentValue(p), 0),
  );

  const monthlyRevenue = round2(
    db.payments
      .filter((p) => p.status === 'COMPLETED' && p.paidAt.slice(0, 7) === currentMonth)
      .reduce((acc, p) => acc + netPaymentValue(p), 0),
  );

  const todayCheckIns = db.bookings.filter(
    (b) => b.checkInDate === today && (b.status === 'CONFIRMED' || b.status === 'CHECKED_IN'),
  ).length;

  const todayCheckOuts = db.bookings.filter(
    (b) => b.checkOutDate === today && (b.status === 'CHECKED_IN' || b.status === 'CHECKED_OUT'),
  ).length;

  const pendingPayments = round2(
    db.invoices
      .filter((inv) => inv.status === 'UNPAID' || inv.status === 'PARTIAL')
      .reduce((acc, inv) => acc + Math.max(0, inv.totalAmount - inv.paidAmount), 0),
  );

  const cancelledBookings = db.bookings.filter((b) => b.status === 'CANCELLED').length;
  const occupancyPct = computeOccupancyPct(occupiedRooms, totalRooms);

  // Build trailing 6-month revenue / expenses / bookings series strictly from DB records
  const monthlyMap = new Map<string, { revenue: number; expenses: number; bookings: number; customers: number }>();
  const now = new Date(`${today}T00:00:00Z`);
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    monthlyMap.set(key, { revenue: 0, expenses: 0, bookings: 0, customers: 0 });
  }

  for (const p of db.payments) {
    if (p.status !== 'COMPLETED') continue;
    const key = p.paidAt.slice(0, 7);
    const bucket = monthlyMap.get(key);
    if (bucket) bucket.revenue = round2(bucket.revenue + netPaymentValue(p));
  }
  for (const e of db.expenses) {
    const key = e.expenseDate.slice(0, 7);
    const bucket = monthlyMap.get(key);
    if (bucket) bucket.expenses = round2(bucket.expenses + e.amount);
  }
  for (const b of db.bookings) {
    const key = b.checkInDate.slice(0, 7);
    const bucket = monthlyMap.get(key);
    if (bucket) bucket.bookings += 1;
  }

  const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
  const monthlyRevenueSeries = Array.from(monthlyMap.entries()).map(([key, v]) => ({
    month: monthFmt.format(new Date(`${key}-01T00:00:00Z`)),
    revenue: v.revenue,
    expenses: v.expenses,
    bookings: v.bookings,
  }));

  let runningCustomers = 0;
  const customerGrowthSeries = Array.from(monthlyMap.keys()).map((key) => {
    const addedThisMonth = db.customers.filter((c) => c.createdAt.slice(0, 7) === key).length;
    const earlier = db.customers.filter((c) => c.createdAt.slice(0, 7) < key).length;
    runningCustomers = earlier + addedThisMonth;
    const bookedInMonth = new Set(
      db.bookings.filter((b) => b.checkInDate.slice(0, 7) === key).map((b) => b.customerId),
    );
    const repeatCount = Array.from(bookedInMonth).filter(
      (cid) => db.bookings.filter((b) => b.customerId === cid).length > 1,
    ).length;
    return {
      month: monthFmt.format(new Date(`${key}-01T00:00:00Z`)),
      customers: runningCustomers,
      repeatRate: bookedInMonth.size > 0 ? Math.round((repeatCount / bookedInMonth.size) * 100) : 0,
    };
  });

  const occupancyBreakdown = [
    { name: 'Occupied', value: occupiedRooms, color: '#3B82F6' },
    { name: 'Available', value: availableRooms, color: '#10B981' },
    { name: 'Reserved', value: reservedRooms, color: '#F59E0B' },
    { name: 'Cleaning', value: cleaningRooms, color: '#8B5CF6' },
    { name: 'Maintenance', value: maintenanceRooms, color: '#EF4444' },
  ];

  const statuses: Array<DatabaseSchema['bookings'][number]['status']> = [
    'CONFIRMED',
    'CHECKED_IN',
    'CHECKED_OUT',
    'PENDING',
    'CANCELLED',
  ];
  const bookingStatsSeries = statuses.map((s) => ({
    status: s.replace('_', ' '),
    count: db.bookings.filter((b) => b.status === s).length,
  }));

  const recentBookings = [...db.bookings]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8)
    .map((b) => {
      const room = db.rooms.find((r) => r.id === b.roomId);
      const rt = db.roomTypes.find((t) => t.id === room?.roomTypeId);
      return {
        ...b,
        customerName: getCustomerDisplayName(db, b.customerId),
        roomNumber: room?.roomNumber ?? '—',
        roomTypeName: rt?.name ?? 'Room',
      };
    });

  const recentPayments = [...db.payments]
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt))
    .slice(0, 6)
    .map((p) => {
      const inv = db.invoices.find((i) => i.id === p.invoiceId);
      const b = db.bookings.find((bk) => bk.id === p.bookingId);
      return {
        ...p,
        invoiceNumber: inv?.invoiceNumber ?? '—',
        customerName: b ? getCustomerDisplayName(db, b.customerId) : 'Guest',
      };
    });

  const roomStatusGrid = activeRooms.map((r) => ({
    id: r.id,
    roomNumber: r.roomNumber,
    roomTypeName: db.roomTypes.find((rt) => rt.id === r.roomTypeId)?.name ?? 'Room',
    floor: r.floor,
    status: r.status,
  }));

  return {
    kpis: {
      totalRooms,
      occupiedRooms,
      availableRooms,
      reservedRooms,
      cleaningRooms,
      maintenanceRooms,
      todayRevenue,
      monthlyRevenue,
      totalCustomers: db.customers.length,
      todayCheckIns,
      todayCheckOuts,
      pendingPayments,
      cancelledBookings,
      occupancyPct,
    },
    monthlyRevenueSeries,
    occupancyBreakdown,
    bookingStatsSeries,
    customerGrowthSeries,
    recentBookings,
    recentPayments,
    roomStatusGrid,
    activities: db.auditLogs.slice(0, 8),
    lowStockCount: db.inventory.filter((item) => item.quantityOnHand <= item.reorderLevel).length,
    pendingHousekeepingCount: db.housekeepingTasks.filter(
      (t) => t.status === 'PENDING' || t.status === 'IN_PROGRESS',
    ).length,
    openMaintenanceCount: db.maintenanceRequests.filter(
      (m) => m.status === 'OPEN' || m.status === 'IN_PROGRESS',
    ).length,
  };
}
