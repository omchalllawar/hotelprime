import { addDaysIso, computeInvoiceTotals, determineGstRate, todayIsoDate } from '../src/shared/domain.ts';
import type { DatabaseSchema } from '../src/shared/types.ts';
import { hashPassword } from './security.ts';

export const HOTEL_IMAGES = {
  hero: '/src/assets/images/hero_luxury_hotel_1798304294946.jpg',
  presidential: '/src/assets/images/room_presidential_suite_1798304293176.jpg',
  executive: '/src/assets/images/room_executive_suite_1798304293861.jpg',
  deluxe: '/src/assets/images/room_deluxe_king_1798304295409.jpg',
  dining: '/src/assets/images/dining_fine_restaurant_1798304295402.jpg',
  spa: '/src/assets/images/facility_infinity_spa_1798304296427.jpg',
};

function makeUserPassword(pw: string) {
  return hashPassword(pw);
}

export function createSeedDatabase(): DatabaseSchema {
  const today = todayIsoDate();
  const yMinus = (days: number) => addDaysIso(today, -days);
  const yPlus = (days: number) => addDaysIso(today, days);
  const isoAt = (date: string, time = '10:30:00') => `${date}T${time}.000Z`;

  const demoPass = 'HotelPrime@2026';

  const roles: DatabaseSchema['roles'] = [
    {
      id: 1,
      name: 'SUPER_ADMIN',
      label: 'Super Admin',
      description: 'Unrestricted platform administration, security audit logs, and system governance.',
      permissions: ['*'],
    },
    {
      id: 2,
      name: 'HOTEL_ADMIN',
      label: 'Hotel Admin',
      description: 'Executive oversight of rooms, reservations, billing, staff, inventory, and reports.',
      permissions: ['dashboard', 'rooms', 'bookings', 'customers', 'frontdesk', 'billing', 'restaurant', 'housekeeping', 'staff', 'inventory', 'reports', 'audit'],
    },
    {
      id: 3,
      name: 'RECEPTIONIST',
      label: 'Receptionist',
      description: 'Front-desk arrivals, departures, guest verification, bookings, and folio settlement.',
      permissions: ['dashboard', 'frontdesk', 'bookings', 'rooms', 'customers', 'billing'],
    },
    {
      id: 4,
      name: 'ACCOUNTANT',
      label: 'Accountant',
      description: 'Invoicing, GST compliance, payments, refunds, expenses, and financial analytics.',
      permissions: ['dashboard', 'billing', 'reports', 'bookings', 'customers'],
    },
    {
      id: 5,
      name: 'HOUSEKEEPING',
      label: 'Housekeeping Staff',
      description: 'Room turnover tasks, cleaning inspections, and maintenance ticket resolution.',
      permissions: ['housekeeping', 'rooms'],
    },
    {
      id: 6,
      name: 'RESTAURANT',
      label: 'Restaurant Staff',
      description: 'Menu management, tables, kitchen orders, room service, and pantry stock.',
      permissions: ['restaurant', 'bookings', 'inventory'],
    },
    {
      id: 7,
      name: 'CUSTOMER',
      label: 'Customer',
      description: 'Public booking website, reservations, invoices, payments, and stay reviews.',
      permissions: ['customer_portal'],
    },
  ];

  const userSeeds = [
    { id: 1, email: 'superadmin@hotelprime.com', fullName: 'Vikramaditya Mehta', phone: '+91 98201 10001', roleId: 1 },
    { id: 2, email: 'admin@hotelprime.com', fullName: 'Ananya Deshmukh', phone: '+91 98201 10002', roleId: 2 },
    { id: 3, email: 'reception@hotelprime.com', fullName: 'Rohan Kulkarni', phone: '+91 98201 10003', roleId: 3 },
    { id: 4, email: 'accounts@hotelprime.com', fullName: 'Priya Nair', phone: '+91 98201 10004', roleId: 4 },
    { id: 5, email: 'housekeeping@hotelprime.com', fullName: 'Sunita Pawar', phone: '+91 98201 10005', roleId: 5 },
    { id: 6, email: 'restaurant@hotelprime.com', fullName: 'Chef Kabir Malhotra', phone: '+91 98201 10006', roleId: 6 },
    { id: 7, email: 'guest@hotelprime.com', fullName: 'Arjun Sharma', phone: '+91 98201 20001', roleId: 7 },
    { id: 8, email: 'meera.iyer@example.com', fullName: 'Meera Iyer', phone: '+91 98201 20002', roleId: 7 },
    { id: 9, email: 'dev.kapoor@example.com', fullName: 'Dev Kapoor', phone: '+91 98201 20003', roleId: 7 },
    { id: 10, email: 'elena.rostova@example.com', fullName: 'Elena Rostova', phone: '+44 7700 900123', roleId: 7 },
    { id: 11, email: 'siddharth.rao@example.com', fullName: 'Siddharth Rao', phone: '+91 98201 20005', roleId: 7 },
    { id: 12, email: 'tanvi.joshi@example.com', fullName: 'Tanvi Joshi', phone: '+91 98201 20006', roleId: 7 },
    { id: 13, email: 'marcus.chen@example.com', fullName: 'Marcus Chen', phone: '+65 8123 4567', roleId: 7 },
    { id: 14, email: 'amit.verma@hotelprime.com', fullName: 'Amit Verma', phone: '+91 98201 10007', roleId: 5 },
  ];

  const users: DatabaseSchema['users'] = userSeeds.map((u, idx) => {
    const { hash, salt } = makeUserPassword(demoPass);
    return {
      ...u,
      passwordHash: hash,
      passwordSalt: salt,
      isActive: true,
      createdAt: isoAt(yMinus(160 - idx * 8)),
    };
  });

  const departments: DatabaseSchema['departments'] = [
    { id: 1, name: 'Executive Management', description: 'Property leadership and general operations.', managerUserId: 1 },
    { id: 2, name: 'Front Office', description: 'Concierge, reception, arrivals, and guest relations.', managerUserId: 3 },
    { id: 3, name: 'Finance & Accounting', description: 'Billing, GST taxation, payroll, and audits.', managerUserId: 4 },
    { id: 4, name: 'Housekeeping', description: 'Suite turnover, deep cleaning, and room inspection.', managerUserId: 5 },
    { id: 5, name: 'Food & Beverage', description: 'Fine dining, bar, kitchen, and in-room dining.', managerUserId: 6 },
    { id: 6, name: 'Engineering & Maintenance', description: 'HVAC, electrical, plumbing, and facility upkeep.', managerUserId: 2 },
  ];

  const staff: DatabaseSchema['staff'] = [
    { id: 1, userId: 1, employeeCode: 'EMP-001', departmentId: 1, jobTitle: 'Managing Director', joinDate: '2022-01-10', baseSalary: 185000, employmentStatus: 'ACTIVE', performanceScore: 98 },
    { id: 2, userId: 2, employeeCode: 'EMP-002', departmentId: 1, jobTitle: 'General Manager', joinDate: '2022-06-15', baseSalary: 145000, employmentStatus: 'ACTIVE', performanceScore: 96 },
    { id: 3, userId: 3, employeeCode: 'EMP-003', departmentId: 2, jobTitle: 'Lead Receptionist', joinDate: '2023-03-01', baseSalary: 58000, employmentStatus: 'ACTIVE', performanceScore: 94 },
    { id: 4, userId: 4, employeeCode: 'EMP-004', departmentId: 3, jobTitle: 'Senior Accountant', joinDate: '2023-05-12', baseSalary: 72000, employmentStatus: 'ACTIVE', performanceScore: 95 },
    { id: 5, userId: 5, employeeCode: 'EMP-005', departmentId: 4, jobTitle: 'Housekeeping Supervisor', joinDate: '2022-11-20', baseSalary: 48000, employmentStatus: 'ACTIVE', performanceScore: 92 },
    { id: 6, userId: 6, employeeCode: 'EMP-006', departmentId: 5, jobTitle: 'Executive Chef', joinDate: '2023-01-08', baseSalary: 112000, employmentStatus: 'ACTIVE', performanceScore: 97 },
    { id: 7, userId: 14, employeeCode: 'EMP-007', departmentId: 4, jobTitle: 'Senior Room Attendant', joinDate: '2024-02-14', baseSalary: 32000, employmentStatus: 'ACTIVE', performanceScore: 89 },
  ];

  const customers: DatabaseSchema['customers'] = [
    { id: 1, userId: 7, idType: 'Passport', idNumber: 'M8421904', address: '14 Pali Hill, Bandra West', city: 'Mumbai', country: 'India', dateOfBirth: '1991-04-12', loyaltyTier: 'Platinum', accountStatus: 'ACTIVE', createdAt: isoAt(yMinus(150)) },
    { id: 2, userId: 8, idType: 'Aadhaar', idNumber: 'XXXX-XXXX-4412', address: '22 Indiranagar 100ft Rd', city: 'Bengaluru', country: 'India', dateOfBirth: '1988-09-21', loyaltyTier: 'Gold', accountStatus: 'ACTIVE', createdAt: isoAt(yMinus(130)) },
    { id: 3, userId: 9, idType: 'Passport', idNumber: 'Z3912041', address: '8 Golf Links', city: 'New Delhi', country: 'India', dateOfBirth: '1985-01-19', loyaltyTier: 'Gold', accountStatus: 'ACTIVE', createdAt: isoAt(yMinus(110)) },
    { id: 4, userId: 10, idType: 'Passport', idNumber: 'GB9041128', address: '17 Kensington Park Rd', city: 'London', country: 'United Kingdom', dateOfBirth: '1993-07-03', loyaltyTier: 'Silver', accountStatus: 'ACTIVE', createdAt: isoAt(yMinus(80)) },
    { id: 5, userId: 11, idType: 'Driving License', idNumber: 'MH12-2018-00921', address: '5 Koregaon Park', city: 'Pune', country: 'India', dateOfBirth: '1990-12-08', loyaltyTier: 'Silver', accountStatus: 'ACTIVE', createdAt: isoAt(yMinus(55)) },
    { id: 6, userId: 12, idType: 'Aadhaar', idNumber: 'XXXX-XXXX-7789', address: '41 Jubilee Hills', city: 'Hyderabad', country: 'India', dateOfBirth: '1995-03-14', loyaltyTier: 'Classic', accountStatus: 'ACTIVE', createdAt: isoAt(yMinus(32)) },
    { id: 7, userId: 13, idType: 'Passport', idNumber: 'SG5510294', address: '10 Marina Blvd', city: 'Singapore', country: 'Singapore', dateOfBirth: '1987-10-29', loyaltyTier: 'Platinum', accountStatus: 'ACTIVE', createdAt: isoAt(yMinus(18)) },
  ];

  const roomTypes: DatabaseSchema['roomTypes'] = [
    {
      id: 1,
      name: 'Standard',
      slug: 'standard',
      basePrice: 5500,
      maxGuests: 2,
      bedConfig: '1 Queen Bed',
      areaSqft: 320,
      description: 'Quiet contemporary sanctuary with warm ambient lighting, rainfall shower, and acoustic glazing.',
      imageUrl: HOTEL_IMAGES.deluxe,
    },
    {
      id: 2,
      name: 'Deluxe',
      slug: 'deluxe',
      basePrice: 7400,
      maxGuests: 2,
      bedConfig: '1 King Bed',
      areaSqft: 440,
      description: 'Refined corner king room draped in tailored indigo wool, herringbone oak floors, and evening city views.',
      imageUrl: HOTEL_IMAGES.deluxe,
    },
    {
      id: 3,
      name: 'Executive',
      slug: 'executive',
      basePrice: 11800,
      maxGuests: 3,
      bedConfig: '1 King Bed + Daybed',
      areaSqft: 620,
      description: 'Designed for discerning travelers with a private work lounge, espresso bar, and twilight skyline glass walls.',
      imageUrl: HOTEL_IMAGES.executive,
    },
    {
      id: 4,
      name: 'Suite',
      slug: 'suite',
      basePrice: 16500,
      maxGuests: 4,
      bedConfig: '1 King Bed + Lounge Sofa',
      areaSqft: 890,
      description: 'Separate living parlor in smoked walnut and marble, freestanding soaking tub, and complimentary lounge access.',
      imageUrl: HOTEL_IMAGES.executive,
    },
    {
      id: 5,
      name: 'Presidential Suite',
      slug: 'presidential-suite',
      basePrice: 34000,
      maxGuests: 4,
      bedConfig: 'Master King + Private Dining',
      areaSqft: 1850,
      description: 'Top-floor penthouse residence with panoramic skyline views, Nero Marquina fireplace, private butler, and chauffeur transfer.',
      imageUrl: HOTEL_IMAGES.presidential,
    },
  ];

  const roomAmenities: DatabaseSchema['roomAmenities'] = [
    { id: 1, roomTypeId: 1, name: 'High-speed Wi-Fi', category: 'Connectivity' },
    { id: 2, roomTypeId: 1, name: 'Rainfall Shower', category: 'Bath' },
    { id: 3, roomTypeId: 1, name: '55" Smart OLED TV', category: 'Media' },
    { id: 4, roomTypeId: 2, name: 'High-speed Wi-Fi', category: 'Connectivity' },
    { id: 5, roomTypeId: 2, name: 'Italian Percale Linens', category: 'Comfort' },
    { id: 6, roomTypeId: 2, name: 'Nespresso Atelier Bar', category: 'Dining' },
    { id: 7, roomTypeId: 2, name: 'City Skyline View', category: 'View' },
    { id: 8, roomTypeId: 3, name: 'Executive Lounge Access', category: 'Privilege' },
    { id: 9, roomTypeId: 3, name: 'Dedicated Work Desk', category: 'Business' },
    { id: 10, roomTypeId: 3, name: 'Deep Soaking Tub', category: 'Bath' },
    { id: 11, roomTypeId: 3, name: 'Complimentary Pressing', category: 'Service' },
    { id: 12, roomTypeId: 4, name: 'Separate Living Parlor', category: 'Space' },
    { id: 13, roomTypeId: 4, name: 'Airport Chauffeur (One-way)', category: 'Transfer' },
    { id: 14, roomTypeId: 4, name: 'Curated Mini Bar', category: 'Dining' },
    { id: 15, roomTypeId: 5, name: '24/7 Private Butler', category: 'Service' },
    { id: 16, roomTypeId: 5, name: 'Panoramic Penthouse Terrace', category: 'View' },
    { id: 17, roomTypeId: 5, name: 'In-Suite Marble Fireplace', category: 'Comfort' },
    { id: 18, roomTypeId: 5, name: 'Round-Trip Luxury Chauffeur', category: 'Transfer' },
  ];

  const rooms: DatabaseSchema['rooms'] = [
    { id: 1, roomNumber: '101', roomTypeId: 1, floor: 1, capacity: 2, pricePerNight: 5500, status: 'AVAILABLE', description: 'Garden-courtyard Standard Queen room.', imageUrl: HOTEL_IMAGES.deluxe, isActive: true },
    { id: 2, roomNumber: '102', roomTypeId: 1, floor: 1, capacity: 2, pricePerNight: 5500, status: 'OCCUPIED', description: 'Quiet Standard Queen near lobby atrium.', imageUrl: HOTEL_IMAGES.deluxe, isActive: true },
    { id: 3, roomNumber: '103', roomTypeId: 1, floor: 1, capacity: 2, pricePerNight: 5800, status: 'CLEANING', description: 'Standard Queen with courtyard terrace.', imageUrl: HOTEL_IMAGES.deluxe, isActive: true },
    { id: 4, roomNumber: '104', roomTypeId: 1, floor: 1, capacity: 2, pricePerNight: 5500, status: 'AVAILABLE', description: 'Standard Queen accessible suite.', imageUrl: HOTEL_IMAGES.deluxe, isActive: true },
    { id: 5, roomNumber: '201', roomTypeId: 2, floor: 2, capacity: 2, pricePerNight: 7400, status: 'OCCUPIED', description: 'Deluxe King overlooking reflecting pool.', imageUrl: HOTEL_IMAGES.deluxe, isActive: true },
    { id: 6, roomNumber: '202', roomTypeId: 2, floor: 2, capacity: 2, pricePerNight: 7400, status: 'RESERVED', description: 'Corner Deluxe King with brass sconces.', imageUrl: HOTEL_IMAGES.deluxe, isActive: true },
    { id: 7, roomNumber: '203', roomTypeId: 2, floor: 2, capacity: 2, pricePerNight: 7500, status: 'AVAILABLE', description: 'High-window Deluxe King room.', imageUrl: HOTEL_IMAGES.deluxe, isActive: true },
    { id: 8, roomNumber: '204', roomTypeId: 2, floor: 2, capacity: 2, pricePerNight: 7400, status: 'MAINTENANCE', description: 'Deluxe King scheduled for HVAC calibration.', imageUrl: HOTEL_IMAGES.deluxe, isActive: true },
    { id: 9, roomNumber: '301', roomTypeId: 3, floor: 3, capacity: 3, pricePerNight: 11800, status: 'OCCUPIED', description: 'Executive King with panoramic corner glass.', imageUrl: HOTEL_IMAGES.executive, isActive: true },
    { id: 10, roomNumber: '302', roomTypeId: 3, floor: 3, capacity: 3, pricePerNight: 11800, status: 'AVAILABLE', description: 'Executive King with lounge alcove.', imageUrl: HOTEL_IMAGES.executive, isActive: true },
    { id: 11, roomNumber: '303', roomTypeId: 3, floor: 3, capacity: 3, pricePerNight: 12200, status: 'RESERVED', description: 'Executive skyline room near club lounge.', imageUrl: HOTEL_IMAGES.executive, isActive: true },
    { id: 12, roomNumber: '304', roomTypeId: 3, floor: 3, capacity: 3, pricePerNight: 11800, status: 'CLEANING', description: 'Executive corner study suite.', imageUrl: HOTEL_IMAGES.executive, isActive: true },
    { id: 13, roomNumber: '401', roomTypeId: 4, floor: 4, capacity: 4, pricePerNight: 16500, status: 'OCCUPIED', description: 'Walnut Suite with separate living salon.', imageUrl: HOTEL_IMAGES.executive, isActive: true },
    { id: 14, roomNumber: '402', roomTypeId: 4, floor: 4, capacity: 4, pricePerNight: 16500, status: 'AVAILABLE', description: 'Grand skyline Suite with soaking tub.', imageUrl: HOTEL_IMAGES.executive, isActive: true },
    { id: 15, roomNumber: '403', roomTypeId: 4, floor: 4, capacity: 4, pricePerNight: 17200, status: 'RESERVED', description: 'Corner Suite overlooking rooftop pool.', imageUrl: HOTEL_IMAGES.executive, isActive: true },
    { id: 16, roomNumber: '501', roomTypeId: 5, floor: 5, capacity: 4, pricePerNight: 34000, status: 'OCCUPIED', description: 'West-wing Presidential Penthouse Suite.', imageUrl: HOTEL_IMAGES.presidential, isActive: true },
    { id: 17, roomNumber: '502', roomTypeId: 5, floor: 5, capacity: 4, pricePerNight: 36000, status: 'AVAILABLE', description: 'East-wing Presidential Penthouse Suite.', imageUrl: HOTEL_IMAGES.presidential, isActive: true },
    { id: 18, roomNumber: '205', roomTypeId: 2, floor: 2, capacity: 2, pricePerNight: 7500, status: 'AVAILABLE', description: 'Quiet rear-wing Deluxe King sanctuary.', imageUrl: HOTEL_IMAGES.deluxe, isActive: true },
  ];

  // Bookings spanning the last 6 months plus today's live arrivals/departures/in-house
  const bookings: DatabaseSchema['bookings'] = [
    // Historical checked-out bookings for real multi-month revenue charts
    { id: 1, bookingCode: 'HP-1001', customerId: 1, roomId: 16, checkInDate: yMinus(152), checkOutDate: yMinus(149), numGuests: 2, nightlyRate: 34000, nights: 3, roomTotal: 102000, status: 'CHECKED_OUT', specialRequests: 'Chauffeur pickup', actualCheckIn: isoAt(yMinus(152), '14:15:00'), actualCheckOut: isoAt(yMinus(149), '11:00:00'), createdBy: 3, createdAt: isoAt(yMinus(155)) },
    { id: 2, bookingCode: 'HP-1002', customerId: 2, roomId: 13, checkInDate: yMinus(124), checkOutDate: yMinus(120), numGuests: 2, nightlyRate: 16500, nights: 4, roomTotal: 66000, status: 'CHECKED_OUT', specialRequests: 'Late breakfast', actualCheckIn: isoAt(yMinus(124), '15:00:00'), actualCheckOut: isoAt(yMinus(120), '11:10:00'), createdBy: 3, createdAt: isoAt(yMinus(128)) },
    { id: 3, bookingCode: 'HP-1003', customerId: 3, roomId: 9, checkInDate: yMinus(96), checkOutDate: yMinus(92), numGuests: 2, nightlyRate: 11800, nights: 4, roomTotal: 47200, status: 'CHECKED_OUT', specialRequests: 'High floor', actualCheckIn: isoAt(yMinus(96), '14:30:00'), actualCheckOut: isoAt(yMinus(92), '10:45:00'), createdBy: 3, createdAt: isoAt(yMinus(100)) },
    { id: 4, bookingCode: 'HP-1004', customerId: 4, roomId: 17, checkInDate: yMinus(65), checkOutDate: yMinus(62), numGuests: 2, nightlyRate: 36000, nights: 3, roomTotal: 108000, status: 'CHECKED_OUT', specialRequests: 'Champagne welcome', actualCheckIn: isoAt(yMinus(65), '13:45:00'), actualCheckOut: isoAt(yMinus(62), '11:30:00'), createdBy: 10, createdAt: isoAt(yMinus(72)) },
    { id: 5, bookingCode: 'HP-1005', customerId: 5, roomId: 14, checkInDate: yMinus(38), checkOutDate: yMinus(35), numGuests: 3, nightlyRate: 16500, nights: 3, roomTotal: 49500, status: 'CHECKED_OUT', specialRequests: 'Extra pillow', actualCheckIn: isoAt(yMinus(38), '14:00:00'), actualCheckOut: isoAt(yMinus(35), '11:05:00'), createdBy: 3, createdAt: isoAt(yMinus(44)) },
    { id: 6, bookingCode: 'HP-1006', customerId: 6, roomId: 5, checkInDate: yMinus(18), checkOutDate: yMinus(15), numGuests: 2, nightlyRate: 7400, nights: 3, roomTotal: 22200, status: 'CHECKED_OUT', specialRequests: '', actualCheckIn: isoAt(yMinus(18), '14:20:00'), actualCheckOut: isoAt(yMinus(15), '10:50:00'), createdBy: 12, createdAt: isoAt(yMinus(22)) },
    { id: 7, bookingCode: 'HP-1007', customerId: 7, roomId: 16, checkInDate: yMinus(9), checkOutDate: yMinus(6), numGuests: 2, nightlyRate: 34000, nights: 3, roomTotal: 102000, status: 'CHECKED_OUT', specialRequests: 'Private dining table', actualCheckIn: isoAt(yMinus(9), '13:20:00'), actualCheckOut: isoAt(yMinus(6), '11:15:00'), createdBy: 13, createdAt: isoAt(yMinus(14)) },
    // Active in-house CHECKED_IN guests
    { id: 8, bookingCode: 'HP-1008', customerId: 1, roomId: 16, checkInDate: yMinus(2), checkOutDate: yPlus(2), numGuests: 2, nightlyRate: 34000, nights: 4, roomTotal: 136000, status: 'CHECKED_IN', specialRequests: 'Evening turndown with lavender oil', actualCheckIn: isoAt(yMinus(2), '14:00:00'), actualCheckOut: null, createdBy: 7, createdAt: isoAt(yMinus(6)) },
    { id: 9, bookingCode: 'HP-1009', customerId: 2, roomId: 13, checkInDate: yMinus(2), checkOutDate: today, numGuests: 2, nightlyRate: 16500, nights: 2, roomTotal: 33000, status: 'CHECKED_IN', specialRequests: 'Late checkout requested if possible', actualCheckIn: isoAt(yMinus(2), '15:10:00'), actualCheckOut: null, createdBy: 3, createdAt: isoAt(yMinus(5)) },
    { id: 10, bookingCode: 'HP-1010', customerId: 3, roomId: 9, checkInDate: yMinus(1), checkOutDate: yPlus(3), numGuests: 2, nightlyRate: 11800, nights: 4, roomTotal: 47200, status: 'CHECKED_IN', specialRequests: 'Feather-free bedding', actualCheckIn: isoAt(yMinus(1), '13:50:00'), actualCheckOut: null, createdBy: 9, createdAt: isoAt(yMinus(4)) },
    { id: 11, bookingCode: 'HP-1011', customerId: 4, roomId: 5, checkInDate: yMinus(1), checkOutDate: today, numGuests: 2, nightlyRate: 7400, nights: 1, roomTotal: 7400, status: 'CHECKED_IN', specialRequests: 'Airport drop at noon', actualCheckIn: isoAt(yMinus(1), '16:00:00'), actualCheckOut: null, createdBy: 3, createdAt: isoAt(yMinus(3)) },
    { id: 12, bookingCode: 'HP-1012', customerId: 5, roomId: 2, checkInDate: yMinus(1), checkOutDate: yPlus(1), numGuests: 2, nightlyRate: 5500, nights: 2, roomTotal: 11000, status: 'CHECKED_IN', specialRequests: '', actualCheckIn: isoAt(yMinus(1), '14:40:00'), actualCheckOut: null, createdBy: 3, createdAt: isoAt(yMinus(2)) },
    // Today's confirmed arrivals (RESERVED)
    { id: 13, bookingCode: 'HP-1013', customerId: 7, roomId: 15, checkInDate: today, checkOutDate: yPlus(3), numGuests: 2, nightlyRate: 17200, nights: 3, roomTotal: 51600, status: 'CONFIRMED', specialRequests: 'Rooftop pool cabana reservation', actualCheckIn: null, actualCheckOut: null, createdBy: 13, createdAt: isoAt(yMinus(2)) },
    { id: 14, bookingCode: 'HP-1014', customerId: 6, roomId: 11, checkInDate: today, checkOutDate: yPlus(2), numGuests: 2, nightlyRate: 12200, nights: 2, roomTotal: 24400, status: 'CONFIRMED', specialRequests: 'Vegetarian welcome platter', actualCheckIn: null, actualCheckOut: null, createdBy: 12, createdAt: isoAt(yMinus(1)) },
    { id: 15, bookingCode: 'HP-1015', customerId: 4, roomId: 6, checkInDate: today, checkOutDate: yPlus(2), numGuests: 2, nightlyRate: 7400, nights: 2, roomTotal: 14800, status: 'CONFIRMED', specialRequests: 'Early check-in if ready', actualCheckIn: null, actualCheckOut: null, createdBy: 3, createdAt: isoAt(yMinus(1)) },
    // Cancelled booking
    { id: 16, bookingCode: 'HP-1016', customerId: 5, roomId: 10, checkInDate: yMinus(10), checkOutDate: yMinus(8), numGuests: 2, nightlyRate: 11800, nights: 2, roomTotal: 23600, status: 'CANCELLED', specialRequests: 'Flight rescheduled', actualCheckIn: null, actualCheckOut: null, createdBy: 3, createdAt: isoAt(yMinus(14)) },
  ];

  const bookingGuests: DatabaseSchema['bookingGuests'] = bookings.map((b, idx) => {
    const cust = customers.find((c) => c.id === b.customerId)!;
    const usr = users.find((u) => u.id === cust.userId)!;
    return {
      id: idx + 1,
      bookingId: b.id,
      fullName: usr.fullName,
      age: 32,
      idType: cust.idType,
      idNumber: cust.idNumber,
      isPrimary: true,
    };
  });

  const invoices: DatabaseSchema['invoices'] = [];
  const invoiceItems: DatabaseSchema['invoiceItems'] = [];
  const payments: DatabaseSchema['payments'] = [];

  let invSeq = 1;
  let itemSeq = 1;
  let paySeq = 1;

  for (const b of bookings) {
    if (b.status === 'CANCELLED') continue;
    const gstRate = determineGstRate(b.nightlyRate);
    const itemsForInv: Array<DatabaseSchema['invoiceItems'][number]> = [
      {
        id: itemSeq++,
        invoiceId: invSeq,
        itemType: 'ROOM',
        description: `Room Stay (${b.nights} night${b.nights > 1 ? 's' : ''}) — Booking ${b.bookingCode}`,
        quantity: b.nights,
        unitPrice: b.nightlyRate,
        lineTotal: b.roomTotal,
        referenceId: b.bookingCode,
      },
    ];
    if (b.id === 8) {
      itemsForInv.push({
        id: itemSeq++,
        invoiceId: invSeq,
        itemType: 'FOOD',
        description: 'Room Service — Truffle Risotto & Smoked Old Fashioned',
        quantity: 1,
        unitPrice: 4400,
        lineTotal: 4400,
        referenceId: 'ORD-0001',
      });
      itemsForInv.push({
        id: itemSeq++,
        invoiceId: invSeq,
        itemType: 'SERVICE',
        description: 'Private Chauffeur Airport Transfer',
        quantity: 1,
        unitPrice: 3500,
        lineTotal: 3500,
        referenceId: 'SVC-CHAUFFEUR',
      });
    } else if (b.id === 9 || b.id === 10) {
      itemsForInv.push({
        id: itemSeq++,
        invoiceId: invSeq,
        itemType: 'FOOD',
        description: 'Fine Dining — Chef Tasting Selection',
        quantity: 1,
        unitPrice: 2800,
        lineTotal: 2800,
        referenceId: `ORD-000${b.id - 7}`,
      });
    }

    const totals = computeInvoiceTotals(itemsForInv, gstRate, b.id === 1 ? 5000 : 0);
    const isPaidFull = b.status === 'CHECKED_OUT';
    const isPartial = b.id === 8 || b.id === 10 || b.id === 13;
    const paidAmount = isPaidFull ? totals.totalAmount : isPartial ? Math.round(totals.totalAmount * 0.45) : 0;
    const invStatus = paidAmount >= totals.totalAmount ? 'PAID' : paidAmount > 0 ? 'PARTIAL' : 'UNPAID';

    const issuedDate = b.status === 'CHECKED_OUT' ? b.checkOutDate : b.createdAt.slice(0, 10);

    invoices.push({
      id: invSeq,
      invoiceNumber: `INV-${String(invSeq).padStart(4, '0')}`,
      bookingId: b.id,
      customerId: b.customerId,
      subtotalRoom: totals.subtotalRoom,
      subtotalFood: totals.subtotalFood,
      subtotalServices: totals.subtotalServices,
      discountAmount: totals.discountAmount,
      gstRate,
      gstAmount: totals.gstAmount,
      totalAmount: totals.totalAmount,
      paidAmount,
      status: invStatus,
      issuedAt: isoAt(issuedDate, '11:00:00'),
    });

    invoiceItems.push(...itemsForInv);

    if (paidAmount > 0) {
      const methods: Array<DatabaseSchema['payments'][number]['method']> = ['UPI', 'CARD', 'ONLINE', 'CASH'];
      payments.push({
        id: paySeq,
        paymentCode: `PAY-${String(paySeq).padStart(4, '0')}`,
        invoiceId: invSeq,
        bookingId: b.id,
        amount: paidAmount,
        method: methods[paySeq % methods.length],
        referenceNo: `TXN${20260000 + paySeq * 137}`,
        paymentType: 'PAYMENT',
        status: 'COMPLETED',
        recordedBy: 4,
        paidAt: b.id === 8 ? isoAt(today, '09:45:00') : b.id === 13 ? isoAt(today, '08:15:00') : isoAt(issuedDate, '11:20:00'),
        note: isPaidFull ? 'Final folio settlement' : 'Advance deposit received',
      });
      paySeq++;
    }
    invSeq++;
  }

  const foodCategories: DatabaseSchema['foodCategories'] = [
    { id: 1, name: 'Starters & Small Plates', description: 'Seasonal amuse-bouche and charcoal small plates.', displayOrder: 1 },
    { id: 2, name: 'Main Course', description: 'Signature Indian heritage and European classics.', displayOrder: 2 },
    { id: 3, name: 'Artisan Desserts', description: 'French patisserie and saffron infusions.', displayOrder: 3 },
    { id: 4, name: 'Lounge & Beverages', description: 'Single-origin coffees, mocktails, and cellar pairings.', displayOrder: 4 },
  ];

  const foodMenu: DatabaseSchema['foodMenu'] = [
    { id: 1, categoryId: 1, name: 'Truffle Burrata Bruschetta', description: 'Charred sourdough, heirloom tomatoes, black truffle oil.', price: 950, isVeg: true, isAvailable: true, prepTimeMins: 14, imageUrl: HOTEL_IMAGES.dining },
    { id: 2, categoryId: 1, name: 'Smoked Malabar Prawns', description: 'Curry leaf butter, toasted garlic, lime zest.', price: 1450, isVeg: false, isAvailable: true, prepTimeMins: 18, imageUrl: HOTEL_IMAGES.dining },
    { id: 3, categoryId: 1, name: 'Tandoori Artichoke Hearts', description: 'Saffron yogurt marinade, micro herbs, mint emulsion.', price: 890, isVeg: true, isAvailable: true, prepTimeMins: 20, imageUrl: HOTEL_IMAGES.dining },
    { id: 4, categoryId: 2, name: 'Black Truffle Risotto', description: 'Aged Carnaroli rice, Parmigiano-Reggiano, wild mushrooms.', price: 2100, isVeg: true, isAvailable: true, prepTimeMins: 25, imageUrl: HOTEL_IMAGES.dining },
    { id: 5, categoryId: 2, name: 'Slow-Braised Lamb Rogan Josh', description: 'Kashmiri saffron jus, flaky garlic naan.', price: 2450, isVeg: false, isAvailable: true, prepTimeMins: 30, imageUrl: HOTEL_IMAGES.dining },
    { id: 6, categoryId: 2, name: 'Pan-Seared Chilean Sea Bass', description: 'Fennel puree, saffron champagne veloute.', price: 2950, isVeg: false, isAvailable: true, prepTimeMins: 24, imageUrl: HOTEL_IMAGES.dining },
    { id: 7, categoryId: 2, name: 'Dal Prime (24-Hour Simmer)', description: 'Black lentils, smoked ghee, cultured cream.', price: 1150, isVeg: true, isAvailable: true, prepTimeMins: 20, imageUrl: HOTEL_IMAGES.dining },
    { id: 8, categoryId: 3, name: 'Valrhona Dark Chocolate Dome', description: 'Salted caramel core, hazelnut praline, gold leaf.', price: 850, isVeg: true, isAvailable: true, prepTimeMins: 12, imageUrl: HOTEL_IMAGES.dining },
    { id: 9, categoryId: 3, name: 'Saffron Cardamom Panna Cotta', description: 'Pistachio tuile, rosewater berries.', price: 780, isVeg: true, isAvailable: true, prepTimeMins: 10, imageUrl: HOTEL_IMAGES.dining },
    { id: 10, categoryId: 4, name: 'Midnight Smoked Old Fashioned', description: 'Cedar smoke, zero-proof or cellar reserve options.', price: 1200, isVeg: true, isAvailable: true, prepTimeMins: 8, imageUrl: HOTEL_IMAGES.dining },
    { id: 11, categoryId: 4, name: 'Yuzu Elderflower Spritz', description: 'Cold-pressed yuzu, botanical tonic, thyme.', price: 650, isVeg: true, isAvailable: true, prepTimeMins: 6, imageUrl: HOTEL_IMAGES.dining },
    { id: 12, categoryId: 4, name: 'Single-Origin Pour Over', description: 'Chikmagalur estate micro-lot roast.', price: 480, isVeg: true, isAvailable: true, prepTimeMins: 8, imageUrl: HOTEL_IMAGES.dining },
  ];

  const restaurantTables: DatabaseSchema['restaurantTables'] = [
    { id: 1, tableNumber: 'T-01', capacity: 2, location: 'Window Terrace', status: 'OCCUPIED' },
    { id: 2, tableNumber: 'T-02', capacity: 2, location: 'Window Terrace', status: 'AVAILABLE' },
    { id: 3, tableNumber: 'T-03', capacity: 4, location: 'Main Velvet Lounge', status: 'RESERVED' },
    { id: 4, tableNumber: 'T-04', capacity: 4, location: 'Main Velvet Lounge', status: 'AVAILABLE' },
    { id: 5, tableNumber: 'T-05', capacity: 6, location: 'Chef Counter', status: 'OCCUPIED' },
    { id: 6, tableNumber: 'T-06', capacity: 8, location: 'Private Dining Vault', status: 'AVAILABLE' },
    { id: 7, tableNumber: 'T-07', capacity: 2, location: 'Rooftop Bar', status: 'AVAILABLE' },
    { id: 8, tableNumber: 'T-08', capacity: 4, location: 'Rooftop Bar', status: 'RESERVED' },
  ];

  const foodOrders: DatabaseSchema['foodOrders'] = [
    { id: 1, orderCode: 'ORD-0001', orderType: 'ROOM_SERVICE', tableId: null, bookingId: 8, customerId: 1, status: 'SERVED', subtotal: 4400, gstAmount: 792, totalAmount: 5192, chargedToRoom: true, notes: 'Deliver to Presidential Suite 501', createdAt: isoAt(today, '07:45:00') },
    { id: 2, orderCode: 'ORD-0002', orderType: 'DINE_IN', tableId: 1, bookingId: 9, customerId: 2, status: 'PREPARING', subtotal: 2800, gstAmount: 504, totalAmount: 3304, chargedToRoom: false, notes: 'No peanuts', createdAt: isoAt(today, '08:25:00') },
    { id: 3, orderCode: 'ORD-0003', orderType: 'ROOM_SERVICE', tableId: null, bookingId: 10, customerId: 3, status: 'PLACED', subtotal: 1430, gstAmount: 257.4, totalAmount: 1687.4, chargedToRoom: false, notes: 'Breakfast tray for Room 301', createdAt: isoAt(today, '08:40:00') },
    { id: 4, orderCode: 'ORD-0004', orderType: 'DINE_IN', tableId: 5, bookingId: null, customerId: null, status: 'READY', subtotal: 5400, gstAmount: 972, totalAmount: 6372, chargedToRoom: false, notes: 'VIP corporate table', createdAt: isoAt(today, '08:05:00') },
  ];

  const foodOrderItems: DatabaseSchema['foodOrderItems'] = [
    { id: 1, orderId: 1, menuItemId: 4, quantity: 1, unitPrice: 2100, lineTotal: 2100, notes: 'Extra truffle' },
    { id: 2, orderId: 1, menuItemId: 10, quantity: 1, unitPrice: 1200, lineTotal: 1200, notes: '' },
    { id: 3, orderId: 1, menuItemId: 7, quantity: 1, unitPrice: 1100, lineTotal: 1100, notes: '' },
    { id: 4, orderId: 2, menuItemId: 1, quantity: 1, unitPrice: 950, lineTotal: 950, notes: '' },
    { id: 5, orderId: 2, menuItemId: 8, quantity: 1, unitPrice: 850, lineTotal: 850, notes: '' },
    { id: 6, orderId: 2, menuItemId: 12, quantity: 2, unitPrice: 500, lineTotal: 1000, notes: '' },
    { id: 7, orderId: 3, menuItemId: 1, quantity: 1, unitPrice: 950, lineTotal: 950, notes: '' },
    { id: 8, orderId: 3, menuItemId: 12, quantity: 1, unitPrice: 480, lineTotal: 480, notes: '' },
    { id: 9, orderId: 4, menuItemId: 6, quantity: 1, unitPrice: 2950, lineTotal: 2950, notes: '' },
    { id: 10, orderId: 4, menuItemId: 5, quantity: 1, unitPrice: 2450, lineTotal: 2450, notes: '' },
  ];

  const housekeepingTasks: DatabaseSchema['housekeepingTasks'] = [
    { id: 1, roomId: 3, assignedStaffId: 5, taskType: 'TURNOVER', priority: 'HIGH', status: 'IN_PROGRESS', notes: 'Full linen swap and bathroom sanitization', scheduledFor: today, completedAt: null, createdAt: isoAt(today, '07:10:00') },
    { id: 2, roomId: 12, assignedStaffId: 7, taskType: 'TURNOVER', priority: 'URGENT', status: 'PENDING', notes: 'Upcoming Executive arrival at 2:00 PM', scheduledFor: today, completedAt: null, createdAt: isoAt(today, '07:30:00') },
    { id: 3, roomId: 16, assignedStaffId: 5, taskType: 'DAILY', priority: 'NORMAL', status: 'PENDING', notes: 'Presidential suite refresh & floral update', scheduledFor: today, completedAt: null, createdAt: isoAt(today, '08:00:00') },
    { id: 4, roomId: 14, assignedStaffId: 7, taskType: 'INSPECTION', priority: 'NORMAL', status: 'INSPECTED', notes: 'Verified spotless and ready for guests', scheduledFor: today, completedAt: isoAt(today, '07:50:00'), createdAt: isoAt(yMinus(1), '18:00:00') },
    { id: 5, roomId: 10, assignedStaffId: 7, taskType: 'DEEP_CLEAN', priority: 'LOW', status: 'COMPLETED', notes: 'Carpet steam clean complete; awaiting inspection', scheduledFor: today, completedAt: isoAt(today, '08:15:00'), createdAt: isoAt(yMinus(1), '16:00:00') },
  ];

  const maintenanceRequests: DatabaseSchema['maintenanceRequests'] = [
    { id: 1, roomId: 8, reportedBy: 5, assignedStaffId: 7, title: 'Smart HVAC Thermostat Calibration', description: 'Cooling sensor reads 2°C above ambient temperature.', severity: 'HIGH', status: 'IN_PROGRESS', createdAt: isoAt(yMinus(1), '14:20:00'), resolvedAt: null },
    { id: 2, roomId: 15, reportedBy: 3, assignedStaffId: null, title: 'Balcony Door Soft-Close Latch', description: 'Adjust sliding glass door alignment prior to arrival.', severity: 'MEDIUM', status: 'OPEN', createdAt: isoAt(today, '07:55:00'), resolvedAt: null },
    { id: 3, roomId: 4, reportedBy: 5, assignedStaffId: 7, title: 'Dimmer Sconce Bulb Replacement', description: 'Bedside left reading lamp flickering.', severity: 'LOW', status: 'RESOLVED', createdAt: isoAt(yMinus(4), '11:00:00'), resolvedAt: isoAt(yMinus(3), '15:30:00') },
  ];

  const suppliers: DatabaseSchema['suppliers'] = [
    { id: 1, name: 'Vanguard Luxury Linens', contactPerson: 'Rakesh Sethi', phone: '+91 98111 45001', email: 'orders@vanguardlinens.example', address: 'Lower Parel, Mumbai', category: 'Linens & Amenities' },
    { id: 2, name: 'Botanica Clean Supply Co.', contactPerson: 'Neha Kulkarni', phone: '+91 98111 45002', email: 'supply@botanicaclean.example', address: 'Thane West, MH', category: 'Housekeeping' },
    { id: 3, name: 'Gourmet Provenance India', contactPerson: 'Aarav Bhatia', phone: '+91 98111 45003', email: 'trade@gourmetprov.example', address: 'Vashi, Navi Mumbai', category: 'F&B Ingredients' },
    { id: 4, name: 'Aura Bath & Spa Essentials', contactPerson: 'Simran Gill', phone: '+91 98111 45004', email: 'concierge@aurabath.example', address: 'Bandra Kurla Complex', category: 'Guest Amenities' },
  ];

  const inventory: DatabaseSchema['inventory'] = [
    { id: 1, sku: 'LIN-KING-500', name: 'Italian Percale King Duvet Set', category: 'AMENITIES', unit: 'sets', quantityOnHand: 42, reorderLevel: 15, unitCost: 3400, supplierId: 1, updatedAt: isoAt(yMinus(2)) },
    { id: 2, sku: 'CLN-ECO-05L', name: 'Eco-Enzyme Surface Sanitizer (5L)', category: 'CLEANING', unit: 'cans', quantityOnHand: 6, reorderLevel: 12, unitCost: 780, supplierId: 2, updatedAt: isoAt(yMinus(1)) },
    { id: 3, sku: 'FNB-TRUF-250', name: 'Black Winter Truffle Oil (250ml)', category: 'INGREDIENTS', unit: 'bottles', quantityOnHand: 4, reorderLevel: 8, unitCost: 2650, supplierId: 3, updatedAt: isoAt(today) },
    { id: 4, sku: 'AMN-BATH-100', name: 'Botanical Bath Amenity Kit', category: 'AMENITIES', unit: 'kits', quantityOnHand: 185, reorderLevel: 50, unitCost: 420, supplierId: 4, updatedAt: isoAt(yMinus(3)) },
    { id: 5, sku: 'FNB-RICE-05K', name: 'Carnaroli Risotto Rice (5kg)', category: 'INGREDIENTS', unit: 'bags', quantityOnHand: 18, reorderLevel: 6, unitCost: 1850, supplierId: 3, updatedAt: isoAt(yMinus(5)) },
    { id: 6, sku: 'SUP-SLIP-PR', name: 'Plush Velvet Guest Slippers', category: 'SUPPLIES', unit: 'pairs', quantityOnHand: 140, reorderLevel: 40, unitCost: 180, supplierId: 1, updatedAt: isoAt(yMinus(4)) },
    { id: 7, sku: 'FNB-COFF-01K', name: 'Chikmagalur Espresso Beans (1kg)', category: 'INGREDIENTS', unit: 'bags', quantityOnHand: 22, reorderLevel: 10, unitCost: 1120, supplierId: 3, updatedAt: isoAt(yMinus(1)) },
    { id: 8, sku: 'CLN-GLAS-02L', name: 'Streak-Free Architectural Glass Cleaner', category: 'CLEANING', unit: 'bottles', quantityOnHand: 29, reorderLevel: 10, unitCost: 340, supplierId: 2, updatedAt: isoAt(yMinus(6)) },
  ];

  const stockTransactions: DatabaseSchema['stockTransactions'] = [
    { id: 1, inventoryId: 1, txType: 'STOCK_IN', quantity: 20, unitCost: 3400, referenceNote: 'PO-2026-118 restock', performedBy: 2, createdAt: isoAt(yMinus(8)) },
    { id: 2, inventoryId: 2, txType: 'STOCK_OUT', quantity: 8, unitCost: 780, referenceNote: 'Floor 1-5 turnover batch', performedBy: 5, createdAt: isoAt(yMinus(2)) },
    { id: 3, inventoryId: 3, txType: 'STOCK_OUT', quantity: 3, unitCost: 2650, referenceNote: 'Evening tasting menu service', performedBy: 6, createdAt: isoAt(today, '07:00:00') },
  ];

  const attendance: DatabaseSchema['attendance'] = staff.map((s, i) => ({
    id: i + 1,
    staffId: s.id,
    attendanceDate: today,
    checkIn: i === 4 ? '06:55' : '08:50',
    checkOut: '',
    status: i === 6 ? 'HALF_DAY' : 'PRESENT',
  }));

  const currentPeriod = today.slice(0, 7);
  const salaryRecords: DatabaseSchema['salaryRecords'] = staff.map((s, i) => ({
    id: i + 1,
    staffId: s.id,
    payPeriod: currentPeriod,
    baseSalary: s.baseSalary,
    bonus: i === 5 ? 12000 : 0,
    deductions: Math.round(s.baseSalary * 0.05),
    netSalary: s.baseSalary + (i === 5 ? 12000 : 0) - Math.round(s.baseSalary * 0.05),
    status: i < 4 ? 'PAID' : 'PENDING',
    paidAt: i < 4 ? isoAt(yMinus(2), '16:00:00') : null,
  }));

  const leaveRequests: DatabaseSchema['leaveRequests'] = [
    { id: 1, staffId: 7, leaveType: 'CASUAL', startDate: yPlus(4), endDate: yPlus(5), reason: 'Family function in Nashik', status: 'PENDING', reviewedBy: null, createdAt: isoAt(yMinus(1)) },
    { id: 2, staffId: 3, leaveType: 'ANNUAL', startDate: yPlus(14), endDate: yPlus(18), reason: 'Planned vacation', status: 'APPROVED', reviewedBy: 2, createdAt: isoAt(yMinus(7)) },
  ];

  const expenses: DatabaseSchema['expenses'] = [
    { id: 1, category: 'UTILITIES', title: 'Monthly HVAC & Power Grid Bill', amount: 142000, expenseDate: yMinus(5), vendor: 'Metro Energy Utility', paymentMethod: 'ONLINE', recordedBy: 4, notes: 'Tower A & rooftop pool heater' },
    { id: 2, category: 'SUPPLIES', title: 'Luxury Linens & Bath Amenity Restock', amount: 88500, expenseDate: yMinus(12), vendor: 'Vanguard Luxury Linens', paymentMethod: 'ONLINE', recordedBy: 4, notes: 'PO-2026-118' },
    { id: 3, category: 'FNB', title: 'Fresh Seafood & Imported Produce', amount: 64200, expenseDate: yMinus(4), vendor: 'Gourmet Provenance India', paymentMethod: 'CARD', recordedBy: 4, notes: 'Weekly kitchen replenishment' },
    { id: 4, category: 'MAINTENANCE', title: 'Elevator Preventive Inspection', amount: 28000, expenseDate: yMinus(18), vendor: 'Apex Lift Engineering', paymentMethod: 'ONLINE', recordedBy: 4, notes: 'Annual certification' },
    { id: 5, category: 'MARKETING', title: 'Digital Brand & Luxury Travel Campaign', amount: 45000, expenseDate: yMinus(9), vendor: 'Meridian Media', paymentMethod: 'CARD', recordedBy: 2, notes: 'Q4 holiday campaign' },
  ];

  const reviews: DatabaseSchema['reviews'] = [
    { id: 1, bookingId: 1, customerId: 1, roomTypeId: 5, rating: 5, title: 'Unrivalled twilight views and discreet service', comment: 'From the chauffeur arrival to the Nero Marquina suite overlooking the skyline, every single detail felt calm and effortless.', isPublished: true, createdAt: isoAt(yMinus(145)) },
    { id: 2, bookingId: 2, customerId: 2, roomTypeId: 4, rating: 5, title: 'Architectural calm in the heart of the city', comment: 'The soundproofing is extraordinary and the room-service black truffle risotto rivaled our favorite restaurant in Milan.', isPublished: true, createdAt: isoAt(yMinus(115)) },
    { id: 3, bookingId: 4, customerId: 4, roomTypeId: 5, rating: 5, title: 'Our new benchmark for luxury stays', comment: 'The rooftop infinity pool at blue hour is unforgettable. Seamless check-in and crystal-clear GST folio billing on checkout.', isPublished: true, createdAt: isoAt(yMinus(58)) },
    { id: 4, bookingId: 5, customerId: 5, roomTypeId: 4, rating: 4, title: 'Warm hospitality and spotless interiors', comment: 'Loved the walnut parlor and fast Wi-Fi for morning calls. Housekeeping turnover was remarkably prompt.', isPublished: true, createdAt: isoAt(yMinus(30)) },
    { id: 5, bookingId: 7, customerId: 7, roomTypeId: 5, rating: 5, title: 'Impeccable from concierge to dining', comment: 'Private dining vault and suite butler anticipated everything before we asked. Already booked our return stay.', isPublished: true, createdAt: isoAt(yMinus(4)) },
  ];

  const notifications: DatabaseSchema['notifications'] = [
    { id: 1, userId: null, roleId: 2, title: 'Low Inventory Alert', message: 'Black Winter Truffle Oil and Eco-Enzyme Sanitizer are below reorder level.', type: 'WARNING', isRead: false, linkSection: 'inventory', createdAt: isoAt(today, '08:05:00') },
    { id: 2, userId: null, roleId: 3, title: 'Today Arrivals Ready', message: '3 confirmed reservations arriving today (Rooms 202, 303, 403).', type: 'INFO', isRead: false, linkSection: 'frontdesk', createdAt: isoAt(today, '07:40:00') },
    { id: 3, userId: null, roleId: 5, title: 'Urgent Turnover Request', message: 'Room 304 requires priority turnover before 2:00 PM check-in.', type: 'ALERT', isRead: false, linkSection: 'housekeeping', createdAt: isoAt(today, '07:32:00') },
    { id: 4, userId: null, roleId: 4, title: 'Deposit Received', message: 'Advance payment recorded for Booking HP-1013 (INV-0013).', type: 'SUCCESS', isRead: true, linkSection: 'billing', createdAt: isoAt(today, '08:16:00') },
  ];

  const auditLogs: DatabaseSchema['auditLogs'] = [
    { id: 1, actorUserId: 3, actorName: 'Rohan Kulkarni', action: 'CHECK_IN', entityType: 'BOOKING', entityId: 'HP-1010', summary: 'Checked in Dev Kapoor to Executive Room 301', ipAddress: '127.0.0.1', createdAt: isoAt(yMinus(1), '13:52:00') },
    { id: 2, actorUserId: 4, actorName: 'Priya Nair', action: 'PAYMENT_RECORDED', entityType: 'INVOICE', entityId: 'INV-0008', summary: 'Recorded advance deposit payment via UPI for Suite 501', ipAddress: '127.0.0.1', createdAt: isoAt(today, '09:45:00') },
    { id: 3, actorUserId: 6, actorName: 'Chef Kabir Malhotra', action: 'FOLIO_CHARGE', entityType: 'FOOD_ORDER', entityId: 'ORD-0001', summary: 'Posted room-service order ORD-0001 to Booking HP-1008', ipAddress: '127.0.0.1', createdAt: isoAt(today, '07:58:00') },
    { id: 4, actorUserId: 5, actorName: 'Sunita Pawar', action: 'TASK_INSPECTED', entityType: 'ROOM', entityId: '402', summary: 'Inspected Suite 402 — status updated to Available', ipAddress: '127.0.0.1', createdAt: isoAt(today, '07:50:00') },
  ];

  const nextIds: Record<string, number> = {
    roles: roles.length + 1,
    users: users.length + 1,
    customers: customers.length + 1,
    departments: departments.length + 1,
    staff: staff.length + 1,
    roomTypes: roomTypes.length + 1,
    roomAmenities: roomAmenities.length + 1,
    rooms: rooms.length + 1,
    bookings: bookings.length + 1,
    bookingGuests: bookingGuests.length + 1,
    invoices: invoices.length + 1,
    invoiceItems: invoiceItems.length + 1,
    payments: payments.length + 1,
    foodCategories: foodCategories.length + 1,
    foodMenu: foodMenu.length + 1,
    restaurantTables: restaurantTables.length + 1,
    foodOrders: foodOrders.length + 1,
    foodOrderItems: foodOrderItems.length + 1,
    housekeepingTasks: housekeepingTasks.length + 1,
    maintenanceRequests: maintenanceRequests.length + 1,
    suppliers: suppliers.length + 1,
    inventory: inventory.length + 1,
    stockTransactions: stockTransactions.length + 1,
    attendance: attendance.length + 1,
    salaryRecords: salaryRecords.length + 1,
    leaveRequests: leaveRequests.length + 1,
    expenses: expenses.length + 1,
    reviews: reviews.length + 1,
    notifications: notifications.length + 1,
    auditLogs: auditLogs.length + 1,
  };

  return {
    roles,
    users,
    customers,
    departments,
    staff,
    roomTypes,
    roomAmenities,
    rooms,
    bookings,
    bookingGuests,
    invoices,
    invoiceItems,
    payments,
    foodCategories,
    foodMenu,
    restaurantTables,
    foodOrders,
    foodOrderItems,
    housekeepingTasks,
    maintenanceRequests,
    suppliers,
    inventory,
    stockTransactions,
    attendance,
    salaryRecords,
    leaveRequests,
    expenses,
    reviews,
    notifications,
    auditLogs,
    nextIds,
  };
}
