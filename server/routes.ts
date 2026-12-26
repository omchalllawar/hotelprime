import express from 'express';
import { z } from 'zod';
import {
  calculateNights,
  formatCode,
  round2,
  toCsv,
  todayIsoDate,
} from '../src/shared/domain.ts';
import type { RoleName, RoomStatus } from '../src/shared/types.ts';
import { getDb, nextId, withTransaction } from './db.ts';
import { isSafeImageUrl, resolveUploadedImage, saveUploadedImage } from './media.ts';
import {
  computeRazorpayAmountPaise,
  createRazorpayOrder,
  getRazorpayConfig,
  verifyRazorpaySignature,
} from './razorpay.ts';
import {
  clearSessionCookie,
  csrfGuard,
  getSessionUserId,
  hashPassword,
  requireRoles,
  setSessionCookie,
  toPublicUser,
  verifyPassword,
  type AuthedRequest,
} from './security.ts';
import { HOTEL_IMAGES } from './seed.ts';
import {
  computeDashboardSummary,
  ensureInvoiceForBooking,
  getAvailableRoomsForRange,
  getCustomerDisplayName,
  hasBookingConflict,
  logAudit,
  pushNotification,
  recalculateInvoice,
} from './services.ts';

const router = express.Router();

const STAFF_ROLES: RoleName[] = [
  'SUPER_ADMIN',
  'HOTEL_ADMIN',
  'RECEPTIONIST',
  'ACCOUNTANT',
  'HOUSEKEEPING',
  'RESTAURANT',
];

// Attach authUser if valid session cookie present
router.use((req: AuthedRequest, _res, next) => {
  const uid = getSessionUserId(req);
  if (uid !== null) {
    const db = getDb();
    const user = db.users.find((u) => u.id === uid && u.isActive);
    if (user) {
      req.authUser = toPublicUser(db, user);
    }
  }
  next();
});

// CSRF protection on all mutations
router.use(csrfGuard);

function handleValidationError(res: express.Response, err: unknown, fallback = 'Invalid request data.') {
  if (err instanceof z.ZodError) {
    res.status(400).json({ error: err.issues[0]?.message ?? fallback, issues: err.issues });
    return;
  }
  const msg = err instanceof Error ? err.message : fallback;
  res.status(400).json({ error: msg });
}

function enrichRoom(db: ReturnType<typeof getDb>, r: ReturnType<typeof getDb>['rooms'][number]) {
  const rt = db.roomTypes.find((t) => t.id === r.roomTypeId);
  const amenities = db.roomAmenities.filter((a) => a.roomTypeId === r.roomTypeId);
  return { ...r, roomType: rt ?? null, roomTypeName: rt?.name ?? 'Room', amenities };
}

function enrichBooking(db: ReturnType<typeof getDb>, b: ReturnType<typeof getDb>['bookings'][number]) {
  const room = db.rooms.find((r) => r.id === b.roomId);
  const rt = db.roomTypes.find((t) => t.id === room?.roomTypeId);
  const customer = db.customers.find((c) => c.id === b.customerId);
  const user = db.users.find((u) => u.id === customer?.userId);
  const invoice = db.invoices.find((inv) => inv.bookingId === b.id);
  const guests = db.bookingGuests.filter((g) => g.bookingId === b.id);
  return {
    ...b,
    roomNumber: room?.roomNumber ?? '—',
    roomTypeName: rt?.name ?? 'Room',
    roomImage: room?.imageUrl ?? HOTEL_IMAGES.deluxe,
    customerName: user?.fullName ?? 'Guest',
    customerEmail: user?.email ?? '',
    customerPhone: user?.phone ?? '',
    customerIdType: customer?.idType ?? '',
    customerIdNumber: customer?.idNumber ?? '',
    invoiceId: invoice?.id ?? null,
    invoiceNumber: invoice?.invoiceNumber ?? null,
    invoiceStatus: invoice?.status ?? null,
    invoiceTotal: invoice?.totalAmount ?? 0,
    invoicePaid: invoice?.paidAmount ?? 0,
    guests,
  };
}

// ============================================================
// IMAGE UPLOADS (VALIDATED & CONFINED TO data/uploads)
// ============================================================

router.post('/uploads/image', requireRoles(), (req: AuthedRequest, res) => {
  const schema = z.object({
    dataUrl: z.string().min(32),
    kind: z.enum(['room', 'customer']).default('room'),
  });
  try {
    const { dataUrl, kind } = schema.parse(req.body);
    const role = req.authUser!.role;
    if (kind === 'room' && !['SUPER_ADMIN', 'HOTEL_ADMIN', 'RECEPTIONIST'].includes(role)) {
      res.status(403).json({ error: 'Only administrators or receptionists may upload room photos.' });
      return;
    }
    const saved = saveUploadedImage(dataUrl);
    res.status(201).json(saved);
  } catch (err) {
    handleValidationError(res, err, 'Could not upload image.');
  }
});

router.get('/uploads/:filename', (req, res) => {
  const info = resolveUploadedImage(String(req.params.filename || ''));
  if (!info) {
    res.status(404).json({ error: 'Image not found.' });
    return;
  }
  res.setHeader('Content-Type', info.mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(info.filePath);
});

// ============================================================
// PUBLIC WEBSITE ENDPOINTS
// ============================================================

router.get('/public/catalog', (_req, res) => {
  const db = getDb();
  const roomTypes = db.roomTypes.map((rt) => {
    const roomsOfType = db.rooms.filter((r) => r.roomTypeId === rt.id && r.isActive);
    const availableCount = roomsOfType.filter((r) => r.status === 'AVAILABLE').length;
    return {
      ...rt,
      totalCount: roomsOfType.length,
      availableCount,
      amenities: db.roomAmenities.filter((a) => a.roomTypeId === rt.id),
    };
  });

  const reviews = db.reviews
    .filter((rv) => rv.isPublished)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6)
    .map((rv) => ({
      ...rv,
      customerName: getCustomerDisplayName(db, rv.customerId),
      roomTypeName: db.roomTypes.find((rt) => rt.id === rv.roomTypeId)?.name ?? 'Suite',
    }));

  const signatureMenu = db.foodMenu.filter((m) => m.isAvailable).slice(0, 6).map((m) => ({
    ...m,
    categoryName: db.foodCategories.find((c) => c.id === m.categoryId)?.name ?? 'Signature',
  }));

  const fullMenu = db.foodMenu.filter((m) => m.isAvailable).map((m) => ({
    ...m,
    categoryName: db.foodCategories.find((c) => c.id === m.categoryId)?.name ?? 'Dining',
  }));

  res.json({
    hotel: {
      name: 'HotelPrime',
      tagline: 'Luxury Stays. Smarter Management.',
      heroImage: HOTEL_IMAGES.hero,
      diningImage: HOTEL_IMAGES.dining,
      spaImage: HOTEL_IMAGES.spa,
      address: '14 Marine Drive Promenade, Nariman Point, Mumbai 400021',
      phone: '+91 22 6800 9400',
      email: 'concierge@hotelprime.com',
      checkInTime: '2:00 PM',
      checkOutTime: '11:00 AM',
    },
    roomTypes,
    reviews,
    signatureMenu,
    foodCategories: db.foodCategories,
    fullMenu,
    stats: {
      totalSuites: db.rooms.filter((r) => r.isActive).length,
      avgRating:
        db.reviews.length > 0
          ? round2(db.reviews.reduce((a, r) => a + r.rating, 0) / db.reviews.length)
          : 4.9,
      reviewCount: db.reviews.length,
    },
  });
});

router.get('/public/availability', (req, res) => {
  const checkIn = String(req.query.checkIn || todayIsoDate());
  const checkOut = String(req.query.checkOut || '');
  const guests = Math.max(1, Number(req.query.guests) || 1);
  const roomTypeId = req.query.roomTypeId ? Number(req.query.roomTypeId) : undefined;

  if (!checkOut || calculateNights(checkIn, checkOut) <= 0) {
    res.status(400).json({ error: 'Check-out date must be after check-in date.' });
    return;
  }

  const db = getDb();
  const nights = calculateNights(checkIn, checkOut);
  const rooms = getAvailableRoomsForRange(db, checkIn, checkOut, guests, roomTypeId).map((r) => ({
    ...enrichRoom(db, r),
    nights,
    estimatedRoomTotal: round2(r.pricePerNight * nights),
  }));

  res.json({ checkIn, checkOut, guests, nights, rooms });
});

router.post('/public/contact', async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(120),
    email: z.string().email(),
    subject: z.string().min(2).max(160),
    message: z.string().min(5).max(2000),
  });
  try {
    const data = schema.parse(req.body);
    await withTransaction((db) => {
      pushNotification(db, {
        userId: null,
        roleId: 3,
        title: `Concierge Inquiry: ${data.subject}`,
        message: `${data.name} (${data.email}): ${data.message.slice(0, 140)}`,
        type: 'INFO',
        linkSection: 'dashboard',
      });
    });
    res.status(201).json({ ok: true, message: 'Thank you. Our concierge desk has received your inquiry.' });
  } catch (err) {
    handleValidationError(res, err);
  }
});

// ============================================================
// AUTHENTICATION ENDPOINTS
// ============================================================

router.get('/auth/me', (req: AuthedRequest, res) => {
  if (!req.authUser) {
    res.json({ user: null });
    return;
  }
  const db = getDb();
  const customer = db.customers.find((c) => c.userId === req.authUser!.id) ?? null;
  res.json({ user: req.authUser, customer });
});

router.post('/auth/login', (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(4),
    portal: z.enum(['customer', 'staff']).optional(),
  });
  try {
    const { email, password, portal } = schema.parse(req.body);
    const db = getDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user || !user.isActive) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (!verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const pub = toPublicUser(db, user);
    // Enforce strict customer vs staff login portal separation after password verification
    if (portal === 'customer' && pub.role !== 'CUSTOMER') {
      res.status(403).json({
        error: 'This is a staff account. Please sign in through the Admin & Staff Portal.',
      });
      return;
    }
    if (portal === 'staff' && pub.role === 'CUSTOMER') {
      res.status(403).json({
        error: 'Guest accounts cannot access the Admin Portal. Please use Guest Login.',
      });
      return;
    }
    const token = setSessionCookie(req, res, user.id);
    res.json({ user: pub, token });
  } catch (err) {
    handleValidationError(res, err, 'Please provide valid credentials.');
  }
});

router.post('/auth/register', async (req, res) => {
  const schema = z.object({
    fullName: z.string().min(2).max(120),
    email: z.string().email(),
    phone: z.string().min(7).max(24),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    idType: z.string().min(2).max(40).optional(),
    idNumber: z.string().min(2).max(60).optional(),
    city: z.string().max(80).optional(),
    country: z.string().max(80).optional(),
  });
  try {
    const data = schema.parse(req.body);
    const created = await withTransaction((db) => {
      const exists = db.users.some((u) => u.email.toLowerCase() === data.email.trim().toLowerCase());
      if (exists) {
        throw new Error('An account with this email already exists.');
      }
      const { hash, salt } = hashPassword(data.password);
      const userId = nextId(db, 'users');
      const now = new Date().toISOString();
      const user = {
        id: userId,
        email: data.email.trim().toLowerCase(),
        passwordHash: hash,
        passwordSalt: salt,
        fullName: data.fullName.trim(),
        phone: data.phone.trim(),
        roleId: 7, // CUSTOMER
        isActive: true,
        createdAt: now,
      };
      db.users.push(user);

      const custId = nextId(db, 'customers');
      db.customers.push({
        id: custId,
        userId,
        idType: data.idType || 'Passport',
        idNumber: data.idNumber || 'PENDING',
        address: '',
        city: data.city || '',
        country: data.country || 'India',
        dateOfBirth: '',
        loyaltyTier: 'Classic',
        accountStatus: 'ACTIVE',
        createdAt: now,
      });

      const pub = toPublicUser(db, user);
      logAudit(db, pub, 'CUSTOMER_REGISTER', 'USER', userId, `New guest account registered: ${pub.email}`, req.ip);
      return pub;
    });

    const token = setSessionCookie(req, res, created.id);
    res.status(201).json({ user: created, token });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.post('/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

// ============================================================
// DASHBOARD & NOTIFICATIONS
// ============================================================

router.get('/dashboard', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RECEPTIONIST', 'ACCOUNTANT'), (_req, res) => {
  const db = getDb();
  res.json(computeDashboardSummary(db));
});

router.get('/notifications', requireRoles(), (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.authUser!;
  const isExecutive = user.role === 'SUPER_ADMIN' || user.role === 'HOTEL_ADMIN';
  const list = db.notifications
    .filter((n) => isExecutive || n.userId === user.id || n.roleId === user.roleId)
    .slice(0, 25);
  res.json({ notifications: list });
});

router.post('/notifications/:id/read', requireRoles(), async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  await withTransaction((db) => {
    const n = db.notifications.find((x) => x.id === id);
    if (n) n.isRead = true;
  });
  res.json({ ok: true });
});

// ============================================================
// ROOMS & ROOM TYPES
// ============================================================

router.get('/room-types', requireRoles(), (_req, res) => {
  const db = getDb();
  res.json({
    roomTypes: db.roomTypes.map((rt) => ({
      ...rt,
      amenities: db.roomAmenities.filter((a) => a.roomTypeId === rt.id),
    })),
  });
});

router.get('/rooms', requireRoles(...STAFF_ROLES), (req, res) => {
  const db = getDb();
  const statusFilter = req.query.status ? String(req.query.status) : '';
  const typeFilter = req.query.roomTypeId ? Number(req.query.roomTypeId) : 0;
  const search = String(req.query.q || '').trim().toLowerCase();

  const rooms = db.rooms
    .filter((r) => r.isActive)
    .filter((r) => !statusFilter || r.status === statusFilter)
    .filter((r) => !typeFilter || r.roomTypeId === typeFilter)
    .map((r) => enrichRoom(db, r))
    .filter(
      (r) =>
        !search ||
        r.roomNumber.toLowerCase().includes(search) ||
        r.roomTypeName.toLowerCase().includes(search) ||
        r.description.toLowerCase().includes(search),
    );
  res.json({ rooms });
});

router.post('/rooms', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN'), async (req: AuthedRequest, res) => {
  const schema = z.object({
    roomNumber: z.string().min(1).max(16),
    roomTypeId: z.coerce.number().int().positive(),
    floor: z.coerce.number().int().min(1).max(50),
    capacity: z.coerce.number().int().min(1).max(12),
    pricePerNight: z.coerce.number().positive(),
    status: z.enum(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING', 'MAINTENANCE']).default('AVAILABLE'),
    description: z.string().max(400).default(''),
    imageUrl: z.string().max(400).optional(),
  });
  try {
    const data = schema.parse(req.body);
    if (data.imageUrl && !isSafeImageUrl(data.imageUrl)) {
      res.status(400).json({ error: 'Please provide a valid http(s) or relative image URL.' });
      return;
    }
    const created = await withTransaction((db) => {
      if (db.rooms.some((r) => r.isActive && r.roomNumber.toLowerCase() === data.roomNumber.trim().toLowerCase())) {
        throw new Error(`Room ${data.roomNumber} already exists.`);
      }
      const rt = db.roomTypes.find((t) => t.id === data.roomTypeId);
      if (!rt) throw new Error('Selected room category not found.');
      const room = {
        id: nextId(db, 'rooms'),
        roomNumber: data.roomNumber.trim(),
        roomTypeId: data.roomTypeId,
        floor: data.floor,
        capacity: data.capacity,
        pricePerNight: round2(data.pricePerNight),
        status: data.status as RoomStatus,
        description: data.description.trim() || rt.description,
        imageUrl: data.imageUrl?.trim() || rt.imageUrl,
        isActive: true,
      };
      db.rooms.push(room);
      logAudit(db, req.authUser!, 'ROOM_CREATED', 'ROOM', room.roomNumber, `Added ${rt.name} Room ${room.roomNumber}`, req.ip);
      return enrichRoom(db, room);
    });
    res.status(201).json({ room: created });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.put('/rooms/:id', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RECEPTIONIST', 'HOUSEKEEPING'), async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const schema = z.object({
    roomNumber: z.string().min(1).max(16).optional(),
    roomTypeId: z.coerce.number().int().positive().optional(),
    floor: z.coerce.number().int().min(1).max(50).optional(),
    capacity: z.coerce.number().int().min(1).max(12).optional(),
    pricePerNight: z.coerce.number().positive().optional(),
    status: z.enum(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING', 'MAINTENANCE']).optional(),
    description: z.string().max(400).optional(),
    imageUrl: z.string().max(400).optional(),
    applyToCategory: z.boolean().optional(),
  });
  try {
    const data = schema.parse(req.body);
    if (data.imageUrl && !isSafeImageUrl(data.imageUrl)) {
      res.status(400).json({ error: 'Please provide a valid http(s) or relative image URL.' });
      return;
    }
    const updated = await withTransaction((db) => {
      const room = db.rooms.find((r) => r.id === id && r.isActive);
      if (!room) throw new Error('Room not found.');

      const role = req.authUser!.role;
      if ((role === 'HOUSEKEEPING' || role === 'RECEPTIONIST') && (data.pricePerNight !== undefined || data.roomNumber !== undefined)) {
        throw new Error('Only administrators may modify room pricing or numbers.');
      }

      if (data.roomNumber !== undefined) room.roomNumber = data.roomNumber.trim();
      if (data.roomTypeId !== undefined) room.roomTypeId = data.roomTypeId;
      if (data.floor !== undefined) room.floor = data.floor;
      if (data.capacity !== undefined) room.capacity = data.capacity;
      if (data.pricePerNight !== undefined) room.pricePerNight = round2(data.pricePerNight);
      if (data.status !== undefined) room.status = data.status;
      if (data.description !== undefined) room.description = data.description.trim();
      if (data.imageUrl !== undefined && data.imageUrl.trim()) {
        const cleanUrl = data.imageUrl.trim();
        room.imageUrl = cleanUrl;
        if (data.applyToCategory && (role === 'SUPER_ADMIN' || role === 'HOTEL_ADMIN')) {
          const rt = db.roomTypes.find((t) => t.id === room.roomTypeId);
          if (rt) rt.imageUrl = cleanUrl;
        }
      }

      logAudit(db, req.authUser!, 'ROOM_UPDATED', 'ROOM', room.roomNumber, `Updated Room ${room.roomNumber} (${room.status})`, req.ip);
      return enrichRoom(db, room);
    });
    res.json({ room: updated });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.delete('/rooms/:id', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN'), async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  try {
    await withTransaction((db) => {
      const room = db.rooms.find((r) => r.id === id && r.isActive);
      if (!room) throw new Error('Room not found.');
      const activeBooking = db.bookings.some(
        (b) => b.roomId === id && (b.status === 'CONFIRMED' || b.status === 'CHECKED_IN' || b.status === 'PENDING'),
      );
      if (activeBooking) {
        throw new Error('Cannot delete a room with active or upcoming reservations.');
      }
      room.isActive = false;
      logAudit(db, req.authUser!, 'ROOM_DELETED', 'ROOM', room.roomNumber, `Archived Room ${room.roomNumber}`, req.ip);
    });
    res.json({ ok: true });
  } catch (err) {
    handleValidationError(res, err);
  }
});

// ============================================================
// RESERVATIONS / BOOKINGS
// ============================================================

router.get('/bookings', requireRoles(), (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.authUser!;
  const status = req.query.status ? String(req.query.status) : '';
  const search = String(req.query.q || '').trim().toLowerCase();

  let list = db.bookings;
  if (user.role === 'CUSTOMER') {
    const cust = db.customers.find((c) => c.userId === user.id);
    list = cust ? list.filter((b) => b.customerId === cust.id) : [];
  }

  const enriched = list
    .filter((b) => !status || b.status === status)
    .map((b) => enrichBooking(db, b))
    .filter(
      (b) =>
        !search ||
        b.bookingCode.toLowerCase().includes(search) ||
        b.customerName.toLowerCase().includes(search) ||
        b.roomNumber.toLowerCase().includes(search),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  res.json({ bookings: enriched });
});

router.post('/bookings', requireRoles(), async (req: AuthedRequest, res) => {
  const schema = z.object({
    customerId: z.coerce.number().int().positive().optional(),
    roomId: z.coerce.number().int().positive(),
    checkInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    checkOutDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    numGuests: z.coerce.number().int().min(1).max(12),
    specialRequests: z.string().max(600).default(''),
  });
  try {
    const data = schema.parse(req.body);
    const created = await withTransaction((db) => {
      const user = req.authUser!;
      let targetCustomerId = data.customerId;
      if (user.role === 'CUSTOMER') {
        const cust = db.customers.find((c) => c.userId === user.id);
        if (!cust) throw new Error('Customer profile not found.');
        targetCustomerId = cust.id;
      } else if (!targetCustomerId) {
        throw new Error('Please select a guest for this reservation.');
      }

      const room = db.rooms.find((r) => r.id === data.roomId && r.isActive);
      if (!room) throw new Error('Selected room not found.');
      if (room.status === 'MAINTENANCE') throw new Error('Selected room is currently under maintenance.');
      if (data.numGuests > room.capacity) {
        throw new Error(`Room ${room.roomNumber} accommodates up to ${room.capacity} guests.`);
      }

      const nights = calculateNights(data.checkInDate, data.checkOutDate);
      if (nights <= 0) {
        throw new Error('Check-out date must be strictly after check-in date.');
      }

      // Strict transactional double-booking prevention
      if (hasBookingConflict(db, room.id, data.checkInDate, data.checkOutDate)) {
        throw new Error(`Room ${room.roomNumber} is already booked for overlapping dates. Please pick another room or date range.`);
      }

      const id = nextId(db, 'bookings');
      const bookingCode = `HP-${1000 + id}`;
      const roomTotal = round2(room.pricePerNight * nights);
      const booking = {
        id,
        bookingCode,
        customerId: targetCustomerId,
        roomId: room.id,
        checkInDate: data.checkInDate,
        checkOutDate: data.checkOutDate,
        numGuests: data.numGuests,
        nightlyRate: room.pricePerNight,
        nights,
        roomTotal,
        status: 'CONFIRMED' as const,
        specialRequests: data.specialRequests.trim(),
        actualCheckIn: null,
        actualCheckOut: null,
        createdBy: user.id,
        createdAt: new Date().toISOString(),
      };
      db.bookings.push(booking);

      const cust = db.customers.find((c) => c.id === targetCustomerId);
      const custUser = db.users.find((u) => u.id === cust?.userId);
      db.bookingGuests.push({
        id: nextId(db, 'bookingGuests'),
        bookingId: id,
        fullName: custUser?.fullName ?? 'Guest',
        age: 30,
        idType: cust?.idType ?? 'ID',
        idNumber: cust?.idNumber ?? 'PENDING',
        isPrimary: true,
      });

      // Automatically reserve room if check-in is today and room is available
      if (data.checkInDate === todayIsoDate() && room.status === 'AVAILABLE') {
        room.status = 'RESERVED';
      }

      // Auto-generate invoice folio
      ensureInvoiceForBooking(db, id);

      logAudit(
        db,
        user,
        'BOOKING_CREATED',
        'BOOKING',
        bookingCode,
        `Reserved Room ${room.roomNumber} (${data.checkInDate} to ${data.checkOutDate}) for ${custUser?.fullName ?? 'Guest'}`,
        req.ip,
      );
      pushNotification(db, {
        userId: null,
        roleId: 3,
        title: `New Reservation ${bookingCode}`,
        message: `${custUser?.fullName ?? 'Guest'} reserved Room ${room.roomNumber} (${nights} nights).`,
        type: 'SUCCESS',
        linkSection: 'bookings',
      });
      return enrichBooking(db, booking);
    });
    res.status(201).json({ booking: created });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.put('/bookings/:id', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RECEPTIONIST'), async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const schema = z.object({
    roomId: z.coerce.number().int().positive().optional(),
    checkInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    checkOutDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    numGuests: z.coerce.number().int().min(1).max(12).optional(),
    specialRequests: z.string().max(600).optional(),
  });
  try {
    const data = schema.parse(req.body);
    const updated = await withTransaction((db) => {
      const booking = db.bookings.find((b) => b.id === id);
      if (!booking) throw new Error('Reservation not found.');
      if (booking.status === 'CANCELLED' || booking.status === 'CHECKED_OUT') {
        throw new Error('Completed or cancelled reservations cannot be modified.');
      }
      const nextRoomId = data.roomId ?? booking.roomId;
      const nextIn = data.checkInDate ?? booking.checkInDate;
      const nextOut = data.checkOutDate ?? booking.checkOutDate;
      const room = db.rooms.find((r) => r.id === nextRoomId && r.isActive);
      if (!room) throw new Error('Room not found.');

      const nights = calculateNights(nextIn, nextOut);
      if (nights <= 0) throw new Error('Check-out date must be after check-in date.');
      if (hasBookingConflict(db, nextRoomId, nextIn, nextOut, booking.id)) {
        throw new Error(`Room ${room.roomNumber} is unavailable for the selected dates.`);
      }

      booking.roomId = nextRoomId;
      booking.checkInDate = nextIn;
      booking.checkOutDate = nextOut;
      booking.nights = nights;
      booking.nightlyRate = room.pricePerNight;
      booking.roomTotal = round2(room.pricePerNight * nights);
      if (data.numGuests !== undefined) booking.numGuests = data.numGuests;
      if (data.specialRequests !== undefined) booking.specialRequests = data.specialRequests.trim();

      // Update room charge line item on invoice
      const inv = db.invoices.find((i) => i.bookingId === booking.id);
      if (inv) {
        const roomItem = db.invoiceItems.find((it) => it.invoiceId === inv.id && it.itemType === 'ROOM');
        if (roomItem) {
          roomItem.quantity = nights;
          roomItem.unitPrice = room.pricePerNight;
          roomItem.lineTotal = booking.roomTotal;
          roomItem.description = `Room Stay (${nights} night${nights > 1 ? 's' : ''}) — Booking ${booking.bookingCode}`;
        }
        recalculateInvoice(db, inv.id);
      }

      logAudit(db, req.authUser!, 'BOOKING_UPDATED', 'BOOKING', booking.bookingCode, `Modified reservation ${booking.bookingCode}`, req.ip);
      return enrichBooking(db, booking);
    });
    res.json({ booking: updated });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.post('/bookings/:id/cancel', requireRoles(), async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  try {
    const cancelled = await withTransaction((db) => {
      const booking = db.bookings.find((b) => b.id === id);
      if (!booking) throw new Error('Reservation not found.');
      const user = req.authUser!;
      if (user.role === 'CUSTOMER') {
        const cust = db.customers.find((c) => c.userId === user.id);
        if (!cust || booking.customerId !== cust.id) {
          throw new Error('You may only cancel your own reservations.');
        }
      }
      if (booking.status === 'CHECKED_IN' || booking.status === 'CHECKED_OUT') {
        throw new Error('Checked-in or completed stays cannot be cancelled.');
      }
      booking.status = 'CANCELLED';
      const room = db.rooms.find((r) => r.id === booking.roomId);
      if (room && room.status === 'RESERVED') {
        room.status = 'AVAILABLE';
      }
      logAudit(db, user, 'BOOKING_CANCELLED', 'BOOKING', booking.bookingCode, `Cancelled reservation ${booking.bookingCode}`, req.ip);
      return enrichBooking(db, booking);
    });
    res.json({ booking: cancelled });
  } catch (err) {
    handleValidationError(res, err);
  }
});

// ============================================================
// FRONT DESK: CHECK-IN & CHECK-OUT
// ============================================================

router.get('/frontdesk', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RECEPTIONIST'), (_req, res) => {
  const db = getDb();
  const today = todayIsoDate();
  const arrivals = db.bookings
    .filter((b) => b.status === 'CONFIRMED' && b.checkInDate <= today)
    .map((b) => enrichBooking(db, b));
  const inHouse = db.bookings
    .filter((b) => b.status === 'CHECKED_IN')
    .map((b) => enrichBooking(db, b));
  const departures = db.bookings
    .filter((b) => b.status === 'CHECKED_IN' && b.checkOutDate <= today)
    .map((b) => enrichBooking(db, b));
  res.json({ arrivals, departures, inHouse });
});

router.post('/frontdesk/:bookingId/check-in', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RECEPTIONIST'), async (req: AuthedRequest, res) => {
  const bookingId = Number(req.params.bookingId);
  const schema = z.object({
    idType: z.string().min(2).max(40).optional(),
    idNumber: z.string().min(2).max(60).optional(),
    roomId: z.coerce.number().int().positive().optional(),
  });
  try {
    const data = schema.parse(req.body ?? {});
    const updated = await withTransaction((db) => {
      const booking = db.bookings.find((b) => b.id === bookingId);
      if (!booking) throw new Error('Booking not found.');
      if (booking.status !== 'CONFIRMED' && booking.status !== 'PENDING') {
        throw new Error('Only confirmed reservations can be checked in.');
      }
      if (data.roomId && data.roomId !== booking.roomId) {
        const nextRoom = db.rooms.find((r) => r.id === data.roomId && r.isActive);
        if (!nextRoom) throw new Error('Assigned room not found.');
        if (hasBookingConflict(db, nextRoom.id, booking.checkInDate, booking.checkOutDate, booking.id)) {
          throw new Error(`Room ${nextRoom.roomNumber} is occupied or reserved.`);
        }
        const prevRoom = db.rooms.find((r) => r.id === booking.roomId);
        if (prevRoom && prevRoom.status === 'RESERVED') prevRoom.status = 'AVAILABLE';
        booking.roomId = nextRoom.id;
      }

      const room = db.rooms.find((r) => r.id === booking.roomId);
      if (!room) throw new Error('Room not found.');
      booking.status = 'CHECKED_IN';
      booking.actualCheckIn = new Date().toISOString();
      room.status = 'OCCUPIED';

      const cust = db.customers.find((c) => c.id === booking.customerId);
      if (cust) {
        if (data.idType) cust.idType = data.idType;
        if (data.idNumber) cust.idNumber = data.idNumber;
      }

      ensureInvoiceForBooking(db, booking.id);
      logAudit(db, req.authUser!, 'CHECK_IN', 'BOOKING', booking.bookingCode, `Checked in guest to Room ${room.roomNumber}`, req.ip);
      return enrichBooking(db, booking);
    });
    res.json({ booking: updated });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.post('/frontdesk/:bookingId/check-out', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RECEPTIONIST'), async (req: AuthedRequest, res) => {
  const bookingId = Number(req.params.bookingId);
  try {
    const result = await withTransaction((db) => {
      const booking = db.bookings.find((b) => b.id === bookingId);
      if (!booking) throw new Error('Booking not found.');
      if (booking.status !== 'CHECKED_IN') {
        throw new Error('Only checked-in stays can be checked out.');
      }
      booking.status = 'CHECKED_OUT';
      booking.actualCheckOut = new Date().toISOString();

      const room = db.rooms.find((r) => r.id === booking.roomId);
      if (room) {
        room.status = 'CLEANING';
        // Automatically generate high-priority housekeeping turnover task
        const hkStaff = db.staff.find((s) => s.departmentId === 4 && s.employmentStatus === 'ACTIVE');
        db.housekeepingTasks.unshift({
          id: nextId(db, 'housekeepingTasks'),
          roomId: room.id,
          assignedStaffId: hkStaff?.id ?? null,
          taskType: 'TURNOVER',
          priority: 'HIGH',
          status: 'PENDING',
          notes: `Auto-assigned turnover after checkout of ${booking.bookingCode}`,
          scheduledFor: todayIsoDate(),
          completedAt: null,
          createdAt: new Date().toISOString(),
        });
        pushNotification(db, {
          userId: null,
          roleId: 5,
          title: `Turnover Needed: Room ${room.roomNumber}`,
          message: `Guest checked out (${booking.bookingCode}). Room marked for cleaning.`,
          type: 'WARNING',
          linkSection: 'housekeeping',
        });
      }

      const invoice = ensureInvoiceForBooking(db, booking.id);
      logAudit(db, req.authUser!, 'CHECK_OUT', 'BOOKING', booking.bookingCode, `Checked out ${booking.bookingCode} — Room marked Cleaning`, req.ip);
      return { booking: enrichBooking(db, booking), invoice };
    });
    res.json(result);
  } catch (err) {
    handleValidationError(res, err);
  }
});

// ============================================================
// CUSTOMERS
// ============================================================

router.get('/customers', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RECEPTIONIST', 'ACCOUNTANT'), (req, res) => {
  const db = getDb();
  const q = String(req.query.q || '').trim().toLowerCase();
  const customers = db.customers
    .map((c) => {
      const user = db.users.find((u) => u.id === c.userId);
      const customerBookings = db.bookings.filter((b) => b.customerId === c.id);
      const totalSpend = round2(
        db.invoices
          .filter((inv) => inv.customerId === c.id)
          .reduce((acc, inv) => acc + inv.paidAmount, 0),
      );
      return {
        ...c,
        fullName: user?.fullName ?? 'Guest',
        email: user?.email ?? '',
        phone: user?.phone ?? '',
        bookingCount: customerBookings.length,
        totalSpend,
      };
    })
    .filter(
      (c) =>
        !q ||
        c.fullName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q),
    );
  res.json({ customers });
});

router.post('/customers', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RECEPTIONIST'), async (req: AuthedRequest, res) => {
  const schema = z.object({
    fullName: z.string().min(2).max(120),
    email: z.string().email(),
    phone: z.string().min(7).max(24),
    idType: z.string().min(2).max(40).default('Passport'),
    idNumber: z.string().min(2).max(60).default('PENDING'),
    city: z.string().max(80).default(''),
    country: z.string().max(80).default('India'),
    address: z.string().max(240).default(''),
    avatarUrl: z.string().max(400).optional(),
  });
  try {
    const data = schema.parse(req.body);
    if (data.avatarUrl && !isSafeImageUrl(data.avatarUrl)) {
      res.status(400).json({ error: 'Please provide a valid http(s) or relative image URL.' });
      return;
    }
    const created = await withTransaction((db) => {
      if (db.users.some((u) => u.email.toLowerCase() === data.email.trim().toLowerCase())) {
        throw new Error('Email already registered.');
      }
      const { hash, salt } = hashPassword('GuestPrime@2026');
      const now = new Date().toISOString();
      const userId = nextId(db, 'users');
      db.users.push({
        id: userId,
        email: data.email.trim().toLowerCase(),
        passwordHash: hash,
        passwordSalt: salt,
        fullName: data.fullName.trim(),
        phone: data.phone.trim(),
        roleId: 7,
        isActive: true,
        createdAt: now,
      });
      const cust = {
        id: nextId(db, 'customers'),
        userId,
        idType: data.idType,
        idNumber: data.idNumber,
        address: data.address,
        city: data.city,
        country: data.country,
        dateOfBirth: '',
        loyaltyTier: 'Classic' as const,
        accountStatus: 'ACTIVE' as const,
        avatarUrl: data.avatarUrl?.trim() || '',
        createdAt: now,
      };
      db.customers.push(cust);
      logAudit(db, req.authUser!, 'CUSTOMER_CREATED', 'CUSTOMER', cust.id, `Created guest profile ${data.fullName}`, req.ip);
      return { ...cust, fullName: data.fullName, email: data.email, phone: data.phone, bookingCount: 0, totalSpend: 0 };
    });
    res.status(201).json({ customer: created });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.put('/customers/:id', requireRoles(), async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const schema = z.object({
    fullName: z.string().min(2).max(120).optional(),
    phone: z.string().min(7).max(24).optional(),
    idType: z.string().max(40).optional(),
    idNumber: z.string().max(60).optional(),
    address: z.string().max(240).optional(),
    city: z.string().max(80).optional(),
    country: z.string().max(80).optional(),
    accountStatus: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
    avatarUrl: z.string().max(400).optional(),
  });
  try {
    const data = schema.parse(req.body);
    if (data.avatarUrl && !isSafeImageUrl(data.avatarUrl)) {
      res.status(400).json({ error: 'Please provide a valid http(s) or relative image URL.' });
      return;
    }
    const updated = await withTransaction((db) => {
      const cust = db.customers.find((c) => c.id === id);
      if (!cust) throw new Error('Customer not found.');
      const user = req.authUser!;
      if (user.role === 'CUSTOMER' && cust.userId !== user.id) {
        throw new Error('Unauthorized profile edit.');
      }
      const custUser = db.users.find((u) => u.id === cust.userId);
      if (custUser) {
        if (data.fullName) custUser.fullName = data.fullName.trim();
        if (data.phone) custUser.phone = data.phone.trim();
      }
      if (data.idType !== undefined) cust.idType = data.idType;
      if (data.idNumber !== undefined) cust.idNumber = data.idNumber;
      if (data.address !== undefined) cust.address = data.address;
      if (data.city !== undefined) cust.city = data.city;
      if (data.country !== undefined) cust.country = data.country;
      if (data.avatarUrl !== undefined) cust.avatarUrl = data.avatarUrl.trim();
      if (data.accountStatus && (user.role === 'SUPER_ADMIN' || user.role === 'HOTEL_ADMIN')) {
        cust.accountStatus = data.accountStatus;
      }
      logAudit(db, user, 'CUSTOMER_UPDATED', 'CUSTOMER', cust.id, `Updated guest profile ${custUser?.fullName ?? cust.id}`, req.ip);
      return {
        ...cust,
        fullName: custUser?.fullName ?? '',
        email: custUser?.email ?? '',
        phone: custUser?.phone ?? '',
      };
    });
    res.json({ customer: updated });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.get('/customers/:id/history', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RECEPTIONIST', 'ACCOUNTANT'), (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const cust = db.customers.find((c) => c.id === id);
  if (!cust) {
    res.status(404).json({ error: 'Customer not found.' });
    return;
  }
  const user = db.users.find((u) => u.id === cust.userId);
  const bookings = db.bookings
    .filter((b) => b.customerId === id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((b) => enrichBooking(db, b));
  const reviews = db.reviews
    .filter((rv) => rv.customerId === id)
    .map((rv) => ({
      ...rv,
      roomTypeName: db.roomTypes.find((rt) => rt.id === rv.roomTypeId)?.name ?? 'Suite',
    }));
  res.json({
    customer: {
      ...cust,
      fullName: user?.fullName ?? 'Guest',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
    },
    bookings,
    reviews,
  });
});

// ============================================================
// BILLING, INVOICES & PAYMENTS
// ============================================================

router.get('/invoices', requireRoles(), (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.authUser!;
  let list = db.invoices;
  if (user.role === 'CUSTOMER') {
    const cust = db.customers.find((c) => c.userId === user.id);
    list = cust ? list.filter((inv) => inv.customerId === cust.id) : [];
  }
  const invoices = [...list]
    .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))
    .map((inv) => {
      const booking = db.bookings.find((b) => b.id === inv.bookingId);
      const room = db.rooms.find((r) => r.id === booking?.roomId);
      return {
        ...inv,
        customerName: getCustomerDisplayName(db, inv.customerId),
        bookingCode: booking?.bookingCode ?? '—',
        roomNumber: room?.roomNumber ?? '—',
        items: db.invoiceItems.filter((it) => it.invoiceId === inv.id),
        payments: db.payments.filter((p) => p.invoiceId === inv.id),
      };
    });
  res.json({ invoices });
});

router.post('/invoices/:id/items', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RECEPTIONIST', 'ACCOUNTANT'), async (req: AuthedRequest, res) => {
  const invoiceId = Number(req.params.id);
  const schema = z.object({
    itemType: z.enum(['SERVICE', 'FOOD', 'ROOM']),
    description: z.string().min(2).max(200),
    quantity: z.coerce.number().int().min(1).max(100),
    unitPrice: z.coerce.number().positive(),
  });
  try {
    const data = schema.parse(req.body);
    const inv = await withTransaction((db) => {
      const invoice = db.invoices.find((i) => i.id === invoiceId);
      if (!invoice) throw new Error('Invoice not found.');
      db.invoiceItems.push({
        id: nextId(db, 'invoiceItems'),
        invoiceId,
        itemType: data.itemType,
        description: data.description.trim(),
        quantity: data.quantity,
        unitPrice: round2(data.unitPrice),
        lineTotal: round2(data.quantity * data.unitPrice),
        referenceId: 'MANUAL-CHARGE',
      });
      const updated = recalculateInvoice(db, invoiceId);
      logAudit(db, req.authUser!, 'CHARGE_ADDED', 'INVOICE', invoice.invoiceNumber, `Added ${data.description} (${data.quantity * data.unitPrice})`, req.ip);
      return updated;
    });
    res.status(201).json({ invoice: inv });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.post('/invoices/:id/discount', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'ACCOUNTANT'), async (req: AuthedRequest, res) => {
  const invoiceId = Number(req.params.id);
  const schema = z.object({ discountAmount: z.coerce.number().min(0) });
  try {
    const { discountAmount } = schema.parse(req.body);
    const inv = await withTransaction((db) => {
      const updated = recalculateInvoice(db, invoiceId, round2(discountAmount));
      if (!updated) throw new Error('Invoice not found.');
      logAudit(db, req.authUser!, 'DISCOUNT_APPLIED', 'INVOICE', updated.invoiceNumber, `Applied discount ${discountAmount}`, req.ip);
      return updated;
    });
    res.json({ invoice: inv });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.get('/payments', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RECEPTIONIST', 'ACCOUNTANT'), (_req, res) => {
  const db = getDb();
  const payments = [...db.payments]
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt))
    .map((p) => {
      const inv = db.invoices.find((i) => i.id === p.invoiceId);
      const b = db.bookings.find((bk) => bk.id === p.bookingId);
      return {
        ...p,
        invoiceNumber: inv?.invoiceNumber ?? '—',
        bookingCode: b?.bookingCode ?? '—',
        customerName: b ? getCustomerDisplayName(db, b.customerId) : 'Guest',
      };
    });
  res.json({ payments });
});

router.post('/payments', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RECEPTIONIST', 'ACCOUNTANT'), async (req: AuthedRequest, res) => {
  const schema = z.object({
    invoiceId: z.coerce.number().int().positive(),
    amount: z.coerce.number().positive(),
    method: z.enum(['CASH', 'UPI', 'CARD', 'ONLINE']),
    paymentType: z.enum(['PAYMENT', 'REFUND']).default('PAYMENT'),
    referenceNo: z.string().max(80).default(''),
    note: z.string().max(240).default(''),
  });
  try {
    const data = schema.parse(req.body);
    const result = await withTransaction((db) => {
      const invoice = db.invoices.find((i) => i.id === data.invoiceId);
      if (!invoice) throw new Error('Invoice not found.');

      const balance = round2(invoice.totalAmount - invoice.paidAmount);
      if (data.paymentType === 'PAYMENT' && data.amount > balance + 0.01) {
        throw new Error(`Payment amount exceeds balance due (${balance}).`);
      }
      if (data.paymentType === 'REFUND' && data.amount > invoice.paidAmount + 0.01) {
        throw new Error(`Refund cannot exceed total paid amount (${invoice.paidAmount}).`);
      }

      const pid = nextId(db, 'payments');
      const payment = {
        id: pid,
        paymentCode: formatCode('PAY', pid),
        invoiceId: invoice.id,
        bookingId: invoice.bookingId,
        amount: round2(data.amount),
        method: data.method,
        referenceNo: data.referenceNo.trim() || `REF-${Date.now().toString().slice(-6)}`,
        paymentType: data.paymentType,
        status: data.paymentType === 'REFUND' ? ('REFUNDED' as const) : ('COMPLETED' as const),
        recordedBy: req.authUser!.id,
        paidAt: new Date().toISOString(),
        note: data.note.trim() || (data.paymentType === 'REFUND' ? 'Guest refund processed' : 'Folio payment received'),
      };
      db.payments.push(payment);
      const updatedInvoice = recalculateInvoice(db, invoice.id);
      logAudit(db, req.authUser!, data.paymentType === 'REFUND' ? 'REFUND_RECORDED' : 'PAYMENT_RECORDED', 'INVOICE', invoice.invoiceNumber, `${data.paymentType} ${data.amount} via ${data.method}`, req.ip);
      return { payment, invoice: updatedInvoice };
    });
    res.status(201).json(result);
  } catch (err) {
    handleValidationError(res, err);
  }
});

// Track server-created gateway orders so verification enforces exact invoice & amount match
const pendingGatewayOrders = new Map<
  string,
  { invoiceId: number; amountInr: number; userId: number; createdAt: number }
>();

router.get('/payments/gateway-config', requireRoles(), (_req, res) => {
  const cfg = getRazorpayConfig();
  res.json({
    enabled: cfg.enabled,
    provider: 'razorpay',
    keyId: cfg.enabled ? cfg.keyId : null,
    currency: 'INR',
  });
});

router.post('/payments/razorpay/order', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RECEPTIONIST', 'ACCOUNTANT', 'CUSTOMER'), async (req: AuthedRequest, res) => {
  const schema = z.object({
    invoiceId: z.coerce.number().int().positive(),
    amount: z.coerce.number().positive().optional(),
  });
  try {
    const cfg = getRazorpayConfig();
    if (!cfg.enabled) {
      res.status(503).json({
        error: 'Online payment gateway is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings → Secrets.',
      });
      return;
    }

    const { invoiceId, amount } = schema.parse(req.body);
    const db = getDb();
    const invoice = db.invoices.find((i) => i.id === invoiceId);
    if (!invoice) {
      res.status(404).json({ error: 'Invoice not found.' });
      return;
    }

    const actor = req.authUser!;
    const cust = db.customers.find((c) => c.id === invoice.customerId);
    if (actor.role === 'CUSTOMER' && cust?.userId !== actor.id) {
      res.status(403).json({ error: 'You may only pay your own invoices.' });
      return;
    }

    const balance = round2(invoice.totalAmount - invoice.paidAmount);
    const { amountInr, amountPaise } = computeRazorpayAmountPaise(balance, amount);
    const order = await createRazorpayOrder({
      keyId: cfg.keyId,
      keySecret: cfg.keySecret,
      amountPaise,
      receipt: invoice.invoiceNumber,
      notes: { invoiceId: String(invoice.id), invoiceNumber: invoice.invoiceNumber },
    });

    pendingGatewayOrders.set(order.id, {
      invoiceId: invoice.id,
      amountInr,
      userId: actor.id,
      createdAt: Date.now(),
    });

    const guestUser = db.users.find((u) => u.id === cust?.userId);
    res.status(201).json({
      orderId: order.id,
      amountPaise: order.amount,
      amountInr,
      currency: order.currency,
      keyId: cfg.keyId,
      invoiceNumber: invoice.invoiceNumber,
      prefill: {
        name: guestUser?.fullName ?? actor.fullName,
        email: guestUser?.email ?? actor.email,
        contact: guestUser?.phone ?? actor.phone,
      },
    });
  } catch (err) {
    handleValidationError(res, err, 'Could not start online payment.');
  }
});

router.post('/payments/razorpay/verify', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RECEPTIONIST', 'ACCOUNTANT', 'CUSTOMER'), async (req: AuthedRequest, res) => {
  const schema = z.object({
    invoiceId: z.coerce.number().int().positive(),
    razorpay_order_id: z.string().min(6).max(80),
    razorpay_payment_id: z.string().min(6).max(80),
    razorpay_signature: z.string().min(16).max(200),
  });
  try {
    const cfg = getRazorpayConfig();
    if (!cfg.enabled) {
      res.status(503).json({ error: 'Online payment gateway is not configured.' });
      return;
    }

    const data = schema.parse(req.body);
    const pending = pendingGatewayOrders.get(data.razorpay_order_id);
    if (!pending || pending.invoiceId !== data.invoiceId) {
      res.status(400).json({ error: 'Payment order does not match this invoice.' });
      return;
    }

    const actor = req.authUser!;
    if (actor.role === 'CUSTOMER' && pending.userId !== actor.id) {
      res.status(403).json({ error: 'You may only verify your own payment.' });
      return;
    }

    const valid = verifyRazorpaySignature({
      orderId: data.razorpay_order_id,
      paymentId: data.razorpay_payment_id,
      signature: data.razorpay_signature,
      keySecret: cfg.keySecret,
    });
    if (!valid) {
      res.status(400).json({ error: 'Payment signature verification failed.' });
      return;
    }

    const result = await withTransaction((db) => {
      const invoice = db.invoices.find((i) => i.id === data.invoiceId);
      if (!invoice) throw new Error('Invoice not found.');

      const existing = db.payments.find(
        (p) => p.referenceNo === data.razorpay_payment_id && p.paymentType === 'PAYMENT',
      );
      if (existing) {
        return { payment: existing, invoice };
      }

      const pid = nextId(db, 'payments');
      const payment = {
        id: pid,
        paymentCode: formatCode('PAY', pid),
        invoiceId: invoice.id,
        bookingId: invoice.bookingId,
        amount: pending.amountInr,
        method: 'ONLINE' as const,
        referenceNo: data.razorpay_payment_id,
        paymentType: 'PAYMENT' as const,
        status: 'COMPLETED' as const,
        recordedBy: actor.id,
        paidAt: new Date().toISOString(),
        note: `Verified Razorpay payment (${data.razorpay_order_id})`,
      };
      db.payments.push(payment);
      const updatedInvoice = recalculateInvoice(db, invoice.id);
      logAudit(
        db,
        actor,
        'ONLINE_PAYMENT_VERIFIED',
        'INVOICE',
        invoice.invoiceNumber,
        `Verified Razorpay payment ${pending.amountInr} (${data.razorpay_payment_id})`,
        req.ip,
      );
      pushNotification(db, {
        userId: null,
        roleId: 4,
        title: `Online Payment Received: ${invoice.invoiceNumber}`,
        message: `₹${pending.amountInr} verified via Razorpay (${data.razorpay_payment_id}).`,
        type: 'SUCCESS',
        linkSection: 'billing',
      });
      return { payment, invoice: updatedInvoice };
    });

    pendingGatewayOrders.delete(data.razorpay_order_id);
    res.status(201).json(result);
  } catch (err) {
    handleValidationError(res, err, 'Could not verify payment.');
  }
});

// ============================================================
// RESTAURANT & ROOM SERVICE
// ============================================================

router.get('/restaurant', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RESTAURANT', 'RECEPTIONIST'), (_req, res) => {
  const db = getDb();
  const menu = db.foodMenu.map((m) => ({
    ...m,
    categoryName: db.foodCategories.find((c) => c.id === m.categoryId)?.name ?? 'Menu',
  }));
  const orders = [...db.foodOrders]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((o) => {
      const booking = o.bookingId ? db.bookings.find((b) => b.id === o.bookingId) : null;
      const room = booking ? db.rooms.find((r) => r.id === booking.roomId) : null;
      const table = o.tableId ? db.restaurantTables.find((t) => t.id === o.tableId) : null;
      return {
        ...o,
        bookingCode: booking?.bookingCode ?? null,
        roomNumber: room?.roomNumber ?? null,
        tableNumber: table?.tableNumber ?? null,
        items: db.foodOrderItems
          .filter((it) => it.orderId === o.id)
          .map((it) => ({
            ...it,
            itemName: db.foodMenu.find((m) => m.id === it.menuItemId)?.name ?? 'Dish',
          })),
      };
    });

  const activeBookings = db.bookings
    .filter((b) => b.status === 'CHECKED_IN')
    .map((b) => ({
      id: b.id,
      bookingCode: b.bookingCode,
      roomNumber: db.rooms.find((r) => r.id === b.roomId)?.roomNumber ?? '—',
      customerName: getCustomerDisplayName(db, b.customerId),
    }));

  res.json({
    categories: db.foodCategories,
    menu,
    tables: db.restaurantTables,
    orders,
    activeBookings,
  });
});

router.post('/restaurant/menu', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RESTAURANT'), async (req: AuthedRequest, res) => {
  const schema = z.object({
    categoryId: z.coerce.number().int().positive(),
    name: z.string().min(2).max(120),
    description: z.string().max(300).default(''),
    price: z.coerce.number().positive(),
    isVeg: z.boolean().default(true),
    prepTimeMins: z.coerce.number().int().min(1).max(180).default(18),
  });
  try {
    const data = schema.parse(req.body);
    const item = await withTransaction((db) => {
      const m = {
        id: nextId(db, 'foodMenu'),
        ...data,
        price: round2(data.price),
        isAvailable: true,
        imageUrl: HOTEL_IMAGES.dining,
      };
      db.foodMenu.push(m);
      logAudit(db, req.authUser!, 'MENU_CREATED', 'FOOD_MENU', m.id, `Added dish ${m.name}`, req.ip);
      return m;
    });
    res.status(201).json({ item });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.put('/restaurant/menu/:id', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RESTAURANT'), async (req, res) => {
  const id = Number(req.params.id);
  const schema = z.object({
    name: z.string().min(2).max(120).optional(),
    price: z.coerce.number().positive().optional(),
    isAvailable: z.boolean().optional(),
    description: z.string().max(300).optional(),
  });
  try {
    const data = schema.parse(req.body);
    const item = await withTransaction((db) => {
      const m = db.foodMenu.find((x) => x.id === id);
      if (!m) throw new Error('Menu item not found.');
      if (data.name !== undefined) m.name = data.name;
      if (data.price !== undefined) m.price = round2(data.price);
      if (data.isAvailable !== undefined) m.isAvailable = data.isAvailable;
      if (data.description !== undefined) m.description = data.description;
      return m;
    });
    res.json({ item });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.delete('/restaurant/menu/:id', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RESTAURANT'), async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  try {
    await withTransaction((db) => {
      const idx = db.foodMenu.findIndex((x) => x.id === id);
      if (idx === -1) throw new Error('Menu item not found.');
      const [removed] = db.foodMenu.splice(idx, 1);
      logAudit(db, req.authUser!, 'MENU_DELETED', 'FOOD_MENU', removed.id, `Deleted dish ${removed.name}`, req.ip);
    });
    res.json({ ok: true });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.put('/restaurant/tables/:id', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RESTAURANT'), async (req, res) => {
  const id = Number(req.params.id);
  const schema = z.object({ status: z.enum(['AVAILABLE', 'OCCUPIED', 'RESERVED']) });
  try {
    const { status } = schema.parse(req.body);
    const table = await withTransaction((db) => {
      const t = db.restaurantTables.find((x) => x.id === id);
      if (!t) throw new Error('Table not found.');
      t.status = status;
      return t;
    });
    res.json({ table });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.post('/restaurant/orders', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RESTAURANT', 'RECEPTIONIST'), async (req: AuthedRequest, res) => {
  const schema = z.object({
    orderType: z.enum(['DINE_IN', 'ROOM_SERVICE', 'TAKEAWAY']),
    tableId: z.coerce.number().int().positive().nullable().optional(),
    bookingId: z.coerce.number().int().positive().nullable().optional(),
    chargeToRoom: z.boolean().default(false),
    notes: z.string().max(300).default(''),
    items: z
      .array(
        z.object({
          menuItemId: z.coerce.number().int().positive(),
          quantity: z.coerce.number().int().min(1).max(30),
        }),
      )
      .min(1, 'Select at least one menu item.'),
  });
  try {
    const data = schema.parse(req.body);
    const order = await withTransaction((db) => {
      let subtotal = 0;
      const lineItems = data.items.map((it) => {
        const menuItem = db.foodMenu.find((m) => m.id === it.menuItemId);
        if (!menuItem) throw new Error('Menu item not found.');
        const lineTotal = round2(menuItem.price * it.quantity);
        subtotal += lineTotal;
        return { menuItem, quantity: it.quantity, lineTotal };
      });
      subtotal = round2(subtotal);
      const gstAmount = round2(subtotal * 0.18);
      const totalAmount = round2(subtotal + gstAmount);

      let customerId: number | null = null;
      if (data.bookingId) {
        const booking = db.bookings.find((b) => b.id === data.bookingId);
        if (!booking) throw new Error('Referenced booking not found.');
        customerId = booking.customerId;
      }

      const oid = nextId(db, 'foodOrders');
      const newOrder = {
        id: oid,
        orderCode: formatCode('ORD', oid),
        orderType: data.orderType,
        tableId: data.tableId ?? null,
        bookingId: data.bookingId ?? null,
        customerId,
        status: 'PLACED' as const,
        subtotal,
        gstAmount,
        totalAmount,
        chargedToRoom: false,
        notes: data.notes.trim(),
        createdAt: new Date().toISOString(),
      };
      db.foodOrders.unshift(newOrder);

      for (const li of lineItems) {
        db.foodOrderItems.push({
          id: nextId(db, 'foodOrderItems'),
          orderId: oid,
          menuItemId: li.menuItem.id,
          quantity: li.quantity,
          unitPrice: li.menuItem.price,
          lineTotal: li.lineTotal,
          notes: '',
        });
      }

      if (data.tableId) {
        const t = db.restaurantTables.find((x) => x.id === data.tableId);
        if (t) t.status = 'OCCUPIED';
      }

      if (data.chargeToRoom && data.bookingId) {
        const inv = ensureInvoiceForBooking(db, data.bookingId);
        if (inv) {
          db.invoiceItems.push({
            id: nextId(db, 'invoiceItems'),
            invoiceId: inv.id,
            itemType: 'FOOD',
            description: `Restaurant Order ${newOrder.orderCode} (${lineItems.map((l) => `${l.quantity}x ${l.menuItem.name}`).join(', ')})`,
            quantity: 1,
            unitPrice: subtotal,
            lineTotal: subtotal,
            referenceId: newOrder.orderCode,
          });
          recalculateInvoice(db, inv.id);
          newOrder.chargedToRoom = true;
        }
      }

      logAudit(db, req.authUser!, 'ORDER_CREATED', 'FOOD_ORDER', newOrder.orderCode, `Placed ${data.orderType} order ${newOrder.orderCode} (${totalAmount})`, req.ip);
      return newOrder;
    });
    res.status(201).json({ order });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.put('/restaurant/orders/:id/status', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RESTAURANT'), async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const schema = z.object({ status: z.enum(['PLACED', 'PREPARING', 'READY', 'SERVED', 'CANCELLED']) });
  try {
    const { status } = schema.parse(req.body);
    const updated = await withTransaction((db) => {
      const order = db.foodOrders.find((o) => o.id === id);
      if (!order) throw new Error('Order not found.');
      order.status = status;
      if ((status === 'SERVED' || status === 'CANCELLED') && order.tableId) {
        const table = db.restaurantTables.find((t) => t.id === order.tableId);
        if (table) table.status = 'AVAILABLE';
      }
      logAudit(db, req.authUser!, 'ORDER_STATUS', 'FOOD_ORDER', order.orderCode, `Order ${order.orderCode} → ${status}`, req.ip);
      return order;
    });
    res.json({ order: updated });
  } catch (err) {
    handleValidationError(res, err);
  }
});

// ============================================================
// HOUSEKEEPING & MAINTENANCE
// ============================================================

router.get('/housekeeping', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'HOUSEKEEPING', 'RECEPTIONIST'), (_req, res) => {
  const db = getDb();
  const tasks = db.housekeepingTasks.map((t) => {
    const room = db.rooms.find((r) => r.id === t.roomId);
    const st = db.staff.find((s) => s.id === t.assignedStaffId);
    const usr = st ? db.users.find((u) => u.id === st.userId) : null;
    return {
      ...t,
      roomNumber: room?.roomNumber ?? '—',
      roomStatus: room?.status ?? 'AVAILABLE',
      assignedName: usr?.fullName ?? 'Unassigned',
    };
  });
  const maintenance = db.maintenanceRequests.map((m) => {
    const room = db.rooms.find((r) => r.id === m.roomId);
    const reporter = db.users.find((u) => u.id === m.reportedBy);
    return {
      ...m,
      roomNumber: room?.roomNumber ?? '—',
      reporterName: reporter?.fullName ?? 'Staff',
    };
  });
  const staffList = db.staff
    .filter((s) => s.departmentId === 4 || s.departmentId === 6)
    .map((s) => ({
      id: s.id,
      fullName: db.users.find((u) => u.id === s.userId)?.fullName ?? s.employeeCode,
      jobTitle: s.jobTitle,
    }));

  res.json({ tasks, maintenance, staffList });
});

router.post('/housekeeping/tasks', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'HOUSEKEEPING', 'RECEPTIONIST'), async (req: AuthedRequest, res) => {
  const schema = z.object({
    roomId: z.coerce.number().int().positive(),
    assignedStaffId: z.coerce.number().int().positive().nullable().optional(),
    taskType: z.enum(['TURNOVER', 'DAILY', 'DEEP_CLEAN', 'INSPECTION']),
    priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).default('NORMAL'),
    notes: z.string().max(300).default(''),
    scheduledFor: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  });
  try {
    const data = schema.parse(req.body);
    const task = await withTransaction((db) => {
      const room = db.rooms.find((r) => r.id === data.roomId);
      if (!room) throw new Error('Room not found.');
      const t = {
        id: nextId(db, 'housekeepingTasks'),
        roomId: data.roomId,
        assignedStaffId: data.assignedStaffId ?? null,
        taskType: data.taskType,
        priority: data.priority,
        status: 'PENDING' as const,
        notes: data.notes.trim(),
        scheduledFor: data.scheduledFor ?? todayIsoDate(),
        completedAt: null,
        createdAt: new Date().toISOString(),
      };
      db.housekeepingTasks.unshift(t);
      if (data.taskType === 'TURNOVER' && room.status !== 'OCCUPIED') {
        room.status = 'CLEANING';
      }
      logAudit(db, req.authUser!, 'TASK_CREATED', 'HOUSEKEEPING', room.roomNumber, `Created ${data.taskType} task for Room ${room.roomNumber}`, req.ip);
      return t;
    });
    res.status(201).json({ task });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.put('/housekeeping/tasks/:id/status', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'HOUSEKEEPING'), async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const schema = z.object({ status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED', 'INSPECTED']) });
  try {
    const { status } = schema.parse(req.body);
    const task = await withTransaction((db) => {
      const t = db.housekeepingTasks.find((x) => x.id === id);
      if (!t) throw new Error('Housekeeping task not found.');
      t.status = status;
      if (status === 'COMPLETED' || status === 'INSPECTED') {
        t.completedAt = new Date().toISOString();
      }
      // Automatic room release when inspected
      const room = db.rooms.find((r) => r.id === t.roomId);
      if (room && status === 'INSPECTED' && room.status === 'CLEANING') {
        room.status = 'AVAILABLE';
        pushNotification(db, {
          userId: null,
          roleId: 3,
          title: `Room ${room.roomNumber} Ready`,
          message: `Inspection passed. Room ${room.roomNumber} is now available for check-in.`,
          type: 'SUCCESS',
          linkSection: 'rooms',
        });
      }
      logAudit(db, req.authUser!, 'TASK_UPDATED', 'HOUSEKEEPING', room?.roomNumber ?? t.roomId, `Housekeeping task #${t.id} → ${status}`, req.ip);
      return t;
    });
    res.json({ task });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.post('/maintenance', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'HOUSEKEEPING', 'RECEPTIONIST'), async (req: AuthedRequest, res) => {
  const schema = z.object({
    roomId: z.coerce.number().int().positive(),
    title: z.string().min(3).max(160),
    description: z.string().max(500).default(''),
    severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  });
  try {
    const data = schema.parse(req.body);
    const record = await withTransaction((db) => {
      const room = db.rooms.find((r) => r.id === data.roomId);
      if (!room) throw new Error('Room not found.');
      const m = {
        id: nextId(db, 'maintenanceRequests'),
        roomId: data.roomId,
        reportedBy: req.authUser!.id,
        assignedStaffId: null,
        title: data.title.trim(),
        description: data.description.trim(),
        severity: data.severity,
        status: 'OPEN' as const,
        createdAt: new Date().toISOString(),
        resolvedAt: null,
      };
      db.maintenanceRequests.unshift(m);
      if (data.severity === 'CRITICAL' && room.status !== 'OCCUPIED') {
        room.status = 'MAINTENANCE';
      }
      logAudit(db, req.authUser!, 'MAINTENANCE_OPENED', 'ROOM', room.roomNumber, `Maintenance opened: ${data.title}`, req.ip);
      return m;
    });
    res.status(201).json({ maintenance: record });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.put('/maintenance/:id/status', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'HOUSEKEEPING'), async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const schema = z.object({ status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']) });
  try {
    const { status } = schema.parse(req.body);
    const record = await withTransaction((db) => {
      const m = db.maintenanceRequests.find((x) => x.id === id);
      if (!m) throw new Error('Maintenance request not found.');
      m.status = status;
      if (status === 'RESOLVED' || status === 'CLOSED') {
        m.resolvedAt = new Date().toISOString();
        const room = db.rooms.find((r) => r.id === m.roomId);
        if (room && room.status === 'MAINTENANCE') {
          const otherOpen = db.maintenanceRequests.some(
            (x) => x.roomId === room.id && x.id !== id && (x.status === 'OPEN' || x.status === 'IN_PROGRESS'),
          );
          if (!otherOpen) room.status = 'CLEANING';
        }
      }
      return m;
    });
    res.json({ maintenance: record });
  } catch (err) {
    handleValidationError(res, err);
  }
});

// ============================================================
// STAFF, ATTENDANCE, SALARY & LEAVE
// ============================================================

router.get('/staff', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN'), (_req, res) => {
  const db = getDb();
  const staff = db.staff.map((s) => {
    const user = db.users.find((u) => u.id === s.userId);
    const dept = db.departments.find((d) => d.id === s.departmentId);
    return {
      ...s,
      fullName: user?.fullName ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      departmentName: dept?.name ?? 'General',
    };
  });
  const attendance = db.attendance.map((a) => {
    const st = db.staff.find((s) => s.id === a.staffId);
    const usr = st ? db.users.find((u) => u.id === st.userId) : null;
    return { ...a, staffName: usr?.fullName ?? 'Employee', employeeCode: st?.employeeCode ?? '' };
  });
  const salaries = db.salaryRecords.map((sr) => {
    const st = db.staff.find((s) => s.id === sr.staffId);
    const usr = st ? db.users.find((u) => u.id === st.userId) : null;
    return { ...sr, staffName: usr?.fullName ?? 'Employee', employeeCode: st?.employeeCode ?? '' };
  });
  const leaves = db.leaveRequests.map((l) => {
    const st = db.staff.find((s) => s.id === l.staffId);
    const usr = st ? db.users.find((u) => u.id === st.userId) : null;
    return { ...l, staffName: usr?.fullName ?? 'Employee', employeeCode: st?.employeeCode ?? '' };
  });
  res.json({ departments: db.departments, staff, attendance, salaries, leaves });
});

router.post('/staff', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN'), async (req: AuthedRequest, res) => {
  const schema = z.object({
    fullName: z.string().min(2).max(120),
    email: z.string().email(),
    phone: z.string().min(7).max(24),
    departmentId: z.coerce.number().int().positive(),
    jobTitle: z.string().min(2).max(80),
    baseSalary: z.coerce.number().positive(),
    roleId: z.coerce.number().int().min(2).max(6).default(3),
  });
  try {
    const data = schema.parse(req.body);
    const created = await withTransaction((db) => {
      if (db.users.some((u) => u.email.toLowerCase() === data.email.trim().toLowerCase())) {
        throw new Error('Staff email already exists.');
      }
      const { hash, salt } = hashPassword('HotelPrime@2026');
      const userId = nextId(db, 'users');
      db.users.push({
        id: userId,
        email: data.email.trim().toLowerCase(),
        passwordHash: hash,
        passwordSalt: salt,
        fullName: data.fullName.trim(),
        phone: data.phone.trim(),
        roleId: data.roleId,
        isActive: true,
        createdAt: new Date().toISOString(),
      });
      const sid = nextId(db, 'staff');
      const member = {
        id: sid,
        userId,
        employeeCode: formatCode('EMP', sid),
        departmentId: data.departmentId,
        jobTitle: data.jobTitle.trim(),
        joinDate: todayIsoDate(),
        baseSalary: round2(data.baseSalary),
        employmentStatus: 'ACTIVE' as const,
        performanceScore: 90,
      };
      db.staff.push(member);
      logAudit(db, req.authUser!, 'STAFF_ADDED', 'STAFF', member.employeeCode, `Registered ${data.fullName} (${data.jobTitle})`, req.ip);
      return member;
    });
    res.status(201).json({ staff: created });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.put('/staff/leaves/:id', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN'), async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const schema = z.object({ status: z.enum(['APPROVED', 'REJECTED']) });
  try {
    const { status } = schema.parse(req.body);
    const leave = await withTransaction((db) => {
      const l = db.leaveRequests.find((x) => x.id === id);
      if (!l) throw new Error('Leave request not found.');
      l.status = status;
      l.reviewedBy = req.authUser!.id;
      logAudit(db, req.authUser!, 'LEAVE_REVIEWED', 'LEAVE', id, `Leave #${id} ${status}`, req.ip);
      return l;
    });
    res.json({ leave });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.post('/staff/salaries/:id/pay', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'ACCOUNTANT'), async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  try {
    const record = await withTransaction((db) => {
      const sr = db.salaryRecords.find((x) => x.id === id);
      if (!sr) throw new Error('Salary record not found.');
      sr.status = 'PAID';
      sr.paidAt = new Date().toISOString();
      logAudit(db, req.authUser!, 'SALARY_PAID', 'SALARY', id, `Paid salary for period ${sr.payPeriod}`, req.ip);
      return sr;
    });
    res.json({ salary: record });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.post('/staff/attendance', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN'), async (req: AuthedRequest, res) => {
  const schema = z.object({
    staffId: z.coerce.number().int().positive(),
    attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    checkIn: z.string().max(20).default('09:00'),
    status: z.enum(['PRESENT', 'ABSENT', 'HALF_DAY', 'LEAVE']),
  });
  try {
    const data = schema.parse(req.body);
    const record = await withTransaction((db) => {
      const member = db.staff.find((s) => s.id === data.staffId);
      if (!member) throw new Error('Employee not found.');
      const existing = db.attendance.find(
        (a) => a.staffId === data.staffId && a.attendanceDate === data.attendanceDate,
      );
      if (existing) {
        existing.status = data.status;
        existing.checkIn = data.status === 'ABSENT' || data.status === 'LEAVE' ? '' : data.checkIn;
        logAudit(db, req.authUser!, 'ATTENDANCE_UPDATED', 'STAFF', member.employeeCode, `Updated attendance (${data.attendanceDate}) → ${data.status}`, req.ip);
        return existing;
      }
      const created = {
        id: nextId(db, 'attendance'),
        staffId: data.staffId,
        attendanceDate: data.attendanceDate,
        checkIn: data.status === 'ABSENT' || data.status === 'LEAVE' ? '' : data.checkIn,
        checkOut: '',
        status: data.status,
      };
      db.attendance.unshift(created);
      logAudit(db, req.authUser!, 'ATTENDANCE_LOGGED', 'STAFF', member.employeeCode, `Logged attendance (${data.attendanceDate}) → ${data.status}`, req.ip);
      return created;
    });
    res.status(201).json({ attendance: record });
  } catch (err) {
    handleValidationError(res, err);
  }
});

// ============================================================
// INVENTORY & SUPPLIERS
// ============================================================

router.get('/inventory', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RESTAURANT', 'HOUSEKEEPING'), (_req, res) => {
  const db = getDb();
  const items = db.inventory.map((it) => ({
    ...it,
    supplierName: db.suppliers.find((s) => s.id === it.supplierId)?.name ?? 'Direct',
    isLowStock: it.quantityOnHand <= it.reorderLevel,
  }));
  const transactions = [...db.stockTransactions]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 30)
    .map((tx) => ({
      ...tx,
      itemName: db.inventory.find((i) => i.id === tx.inventoryId)?.name ?? 'Item',
      actorName: db.users.find((u) => u.id === tx.performedBy)?.fullName ?? 'Staff',
    }));
  res.json({ items, suppliers: db.suppliers, transactions });
});

router.post('/inventory/transaction', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RESTAURANT', 'HOUSEKEEPING'), async (req: AuthedRequest, res) => {
  const schema = z.object({
    inventoryId: z.coerce.number().int().positive(),
    txType: z.enum(['STOCK_IN', 'STOCK_OUT', 'ADJUSTMENT']),
    quantity: z.coerce.number().int().positive(),
    referenceNote: z.string().max(200).default(''),
  });
  try {
    const data = schema.parse(req.body);
    const updated = await withTransaction((db) => {
      const item = db.inventory.find((i) => i.id === data.inventoryId);
      if (!item) throw new Error('Inventory item not found.');
      if (data.txType === 'STOCK_OUT' && data.quantity > item.quantityOnHand) {
        throw new Error(`Insufficient stock. Available: ${item.quantityOnHand} ${item.unit}.`);
      }
      if (data.txType === 'STOCK_IN') item.quantityOnHand += data.quantity;
      else if (data.txType === 'STOCK_OUT') item.quantityOnHand -= data.quantity;
      else item.quantityOnHand = data.quantity;
      item.updatedAt = new Date().toISOString();

      db.stockTransactions.unshift({
        id: nextId(db, 'stockTransactions'),
        inventoryId: item.id,
        txType: data.txType,
        quantity: data.quantity,
        unitCost: item.unitCost,
        referenceNote: data.referenceNote.trim() || `${data.txType} adjustment`,
        performedBy: req.authUser!.id,
        createdAt: new Date().toISOString(),
      });
      logAudit(db, req.authUser!, 'STOCK_TX', 'INVENTORY', item.sku, `${data.txType} ${data.quantity} ${item.unit} of ${item.name}`, req.ip);
      return item;
    });
    res.status(201).json({ item: updated });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.post('/inventory', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'RESTAURANT', 'HOUSEKEEPING'), async (req: AuthedRequest, res) => {
  const schema = z.object({
    sku: z.string().min(2).max(32),
    name: z.string().min(2).max(120),
    category: z.enum(['SUPPLIES', 'CLEANING', 'INGREDIENTS', 'AMENITIES']),
    supplierId: z.coerce.number().int().positive(),
    unit: z.string().min(1).max(24).default('units'),
    quantityOnHand: z.coerce.number().int().min(0).default(0),
    reorderLevel: z.coerce.number().int().min(0).default(10),
    unitCost: z.coerce.number().positive(),
  });
  try {
    const data = schema.parse(req.body);
    const created = await withTransaction((db) => {
      if (db.inventory.some((i) => i.sku.toLowerCase() === data.sku.trim().toLowerCase())) {
        throw new Error(`SKU ${data.sku} already exists.`);
      }
      const item = {
        id: nextId(db, 'inventory'),
        sku: data.sku.trim().toUpperCase(),
        name: data.name.trim(),
        category: data.category,
        supplierId: data.supplierId,
        unit: data.unit.trim(),
        quantityOnHand: data.quantityOnHand,
        reorderLevel: data.reorderLevel,
        unitCost: round2(data.unitCost),
        updatedAt: new Date().toISOString(),
      };
      db.inventory.unshift(item);
      logAudit(db, req.authUser!, 'INVENTORY_ADDED', 'INVENTORY', item.sku, `Added inventory item ${item.name}`, req.ip);
      return item;
    });
    res.status(201).json({ item: created });
  } catch (err) {
    handleValidationError(res, err);
  }
});

// ============================================================
// EXPENSES, REVIEWS, REPORTS & AUDIT LOGS
// ============================================================

router.get('/expenses', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'ACCOUNTANT'), (_req, res) => {
  const db = getDb();
  res.json({ expenses: [...db.expenses].sort((a, b) => b.expenseDate.localeCompare(a.expenseDate)) });
});

router.post('/expenses', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'ACCOUNTANT'), async (req: AuthedRequest, res) => {
  const schema = z.object({
    category: z.enum(['UTILITIES', 'SUPPLIES', 'PAYROLL', 'MAINTENANCE', 'MARKETING', 'FNB']),
    title: z.string().min(2).max(160),
    amount: z.coerce.number().positive(),
    expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    vendor: z.string().min(2).max(120),
    paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'ONLINE']),
    notes: z.string().max(300).default(''),
  });
  try {
    const data = schema.parse(req.body);
    const expense = await withTransaction((db) => {
      const e = {
        id: nextId(db, 'expenses'),
        ...data,
        amount: round2(data.amount),
        recordedBy: req.authUser!.id,
      };
      db.expenses.unshift(e);
      logAudit(db, req.authUser!, 'EXPENSE_LOGGED', 'EXPENSE', e.id, `Logged ${data.category} expense: ${data.title}`, req.ip);
      return e;
    });
    res.status(201).json({ expense });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.post('/reviews', requireRoles('CUSTOMER', 'SUPER_ADMIN', 'HOTEL_ADMIN'), async (req: AuthedRequest, res) => {
  const schema = z.object({
    bookingId: z.coerce.number().int().positive().nullable().optional(),
    roomTypeId: z.coerce.number().int().positive(),
    rating: z.coerce.number().int().min(1).max(5),
    title: z.string().min(3).max(120),
    comment: z.string().min(10).max(1000),
  });
  try {
    const data = schema.parse(req.body);
    const review = await withTransaction((db) => {
      const cust = db.customers.find((c) => c.userId === req.authUser!.id);
      if (!cust) throw new Error('Customer profile required to post a review.');
      const rv = {
        id: nextId(db, 'reviews'),
        bookingId: data.bookingId ?? null,
        customerId: cust.id,
        roomTypeId: data.roomTypeId,
        rating: data.rating,
        title: data.title.trim(),
        comment: data.comment.trim(),
        isPublished: true,
        createdAt: new Date().toISOString(),
      };
      db.reviews.unshift(rv);
      return rv;
    });
    res.status(201).json({ review });
  } catch (err) {
    handleValidationError(res, err);
  }
});

router.get('/reports', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN', 'ACCOUNTANT'), (req, res) => {
  const db = getDb();
  const type = String(req.query.type || 'revenue');
  const from = String(req.query.from || '2026-01-01');
  const to = String(req.query.to || todayIsoDate());

  const paymentsInRange = db.payments.filter((p) => {
    const d = p.paidAt.slice(0, 10);
    return d >= from && d <= to;
  });
  const expensesInRange = db.expenses.filter((e) => e.expenseDate >= from && e.expenseDate <= to);
  const bookingsInRange = db.bookings.filter((b) => b.checkInDate >= from && b.checkInDate <= to);

  const revenueTotal = round2(
    paymentsInRange.reduce((acc, p) => (p.paymentType === 'REFUND' ? acc - p.amount : acc + p.amount), 0),
  );
  const expenseTotal = round2(expensesInRange.reduce((acc, e) => acc + e.amount, 0));

  let headers: string[] = [];
  let rows: unknown[][] = [];

  if (type === 'bookings') {
    headers = ['Booking ID', 'Guest', 'Room', 'Check-in', 'Check-out', 'Nights', 'Room Total', 'Status'];
    rows = bookingsInRange.map((b) => [
      b.bookingCode,
      getCustomerDisplayName(db, b.customerId),
      db.rooms.find((r) => r.id === b.roomId)?.roomNumber ?? '—',
      b.checkInDate,
      b.checkOutDate,
      b.nights,
      b.roomTotal,
      b.status,
    ]);
  } else if (type === 'expenses') {
    headers = ['Date', 'Category', 'Title', 'Vendor', 'Method', 'Amount'];
    rows = expensesInRange.map((e) => [e.expenseDate, e.category, e.title, e.vendor, e.paymentMethod, e.amount]);
  } else if (type === 'occupancy') {
    headers = ['Room', 'Category', 'Floor', 'Rate', 'Status'];
    rows = db.rooms
      .filter((r) => r.isActive)
      .map((r) => [
        r.roomNumber,
        db.roomTypes.find((rt) => rt.id === r.roomTypeId)?.name ?? 'Room',
        r.floor,
        r.pricePerNight,
        r.status,
      ]);
  } else {
    headers = ['Payment ID', 'Date', 'Invoice', 'Guest', 'Method', 'Type', 'Amount'];
    rows = paymentsInRange.map((p) => {
      const inv = db.invoices.find((i) => i.id === p.invoiceId);
      const bk = db.bookings.find((b) => b.id === p.bookingId);
      return [
        p.paymentCode,
        p.paidAt.slice(0, 10),
        inv?.invoiceNumber ?? '—',
        bk ? getCustomerDisplayName(db, bk.customerId) : 'Guest',
        p.method,
        p.paymentType,
        p.amount,
      ];
    });
  }

  if (req.query.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="hotelprime-${type}-report.csv"`);
    res.send(toCsv(headers, rows));
    return;
  }

  res.json({
    type,
    from,
    to,
    summary: {
      revenueTotal,
      expenseTotal,
      netProfit: round2(revenueTotal - expenseTotal),
      bookingCount: bookingsInRange.length,
    },
    headers,
    rows,
  });
});

router.get('/audit-logs', requireRoles('SUPER_ADMIN', 'HOTEL_ADMIN'), (_req, res) => {
  const db = getDb();
  res.json({ logs: db.auditLogs, roles: db.roles });
});

export default router;
