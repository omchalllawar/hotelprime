export type RoleName =
  | 'SUPER_ADMIN'
  | 'HOTEL_ADMIN'
  | 'RECEPTIONIST'
  | 'ACCOUNTANT'
  | 'HOUSEKEEPING'
  | 'RESTAURANT'
  | 'CUSTOMER';

export type RoomStatus = 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'CLEANING' | 'MAINTENANCE';
export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED';
export type InvoiceStatus = 'UNPAID' | 'PARTIAL' | 'PAID' | 'REFUNDED';
export type PaymentMethod = 'CASH' | 'UPI' | 'CARD' | 'ONLINE';
export type PaymentType = 'PAYMENT' | 'REFUND';
export type PaymentStatus = 'COMPLETED' | 'PENDING' | 'REFUNDED';
export type OrderType = 'DINE_IN' | 'ROOM_SERVICE' | 'TAKEAWAY';
export type OrderStatus = 'PLACED' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELLED';
export type TableStatus = 'AVAILABLE' | 'OCCUPIED' | 'RESERVED';
export type HousekeepingTaskType = 'TURNOVER' | 'DAILY' | 'DEEP_CLEAN' | 'INSPECTION';
export type TaskPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type HousekeepingStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'INSPECTED';
export type MaintenanceSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type MaintenanceStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
export type InventoryCategory = 'SUPPLIES' | 'CLEANING' | 'INGREDIENTS' | 'AMENITIES';
export type StockTxType = 'STOCK_IN' | 'STOCK_OUT' | 'ADJUSTMENT';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'LEAVE';
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface Role {
  id: number;
  name: RoleName;
  label: string;
  description: string;
  permissions: string[];
}

export interface User {
  id: number;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  fullName: string;
  phone: string;
  roleId: number;
  isActive: boolean;
  createdAt: string;
}

export interface PublicUser {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  roleId: number;
  role: RoleName;
  roleLabel: string;
  isActive: boolean;
  customerId?: number | null;
  staffId?: number | null;
  createdAt: string;
}

export interface Customer {
  id: number;
  userId: number;
  idType: string;
  idNumber: string;
  address: string;
  city: string;
  country: string;
  dateOfBirth: string;
  loyaltyTier: 'Classic' | 'Silver' | 'Gold' | 'Platinum';
  accountStatus: 'ACTIVE' | 'SUSPENDED';
  avatarUrl?: string;
  createdAt: string;
}

export interface Department {
  id: number;
  name: string;
  description: string;
  managerUserId: number | null;
}

export interface Staff {
  id: number;
  userId: number;
  employeeCode: string;
  departmentId: number;
  jobTitle: string;
  joinDate: string;
  baseSalary: number;
  employmentStatus: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';
  performanceScore: number;
}

export interface RoomType {
  id: number;
  name: string;
  slug: string;
  basePrice: number;
  maxGuests: number;
  bedConfig: string;
  areaSqft: number;
  description: string;
  imageUrl: string;
}

export interface RoomAmenity {
  id: number;
  roomTypeId: number;
  name: string;
  category: string;
}

export interface Room {
  id: number;
  roomNumber: string;
  roomTypeId: number;
  floor: number;
  capacity: number;
  pricePerNight: number;
  status: RoomStatus;
  description: string;
  imageUrl: string;
  isActive: boolean;
}

export interface Booking {
  id: number;
  bookingCode: string;
  customerId: number;
  roomId: number;
  checkInDate: string; // YYYY-MM-DD
  checkOutDate: string; // YYYY-MM-DD
  numGuests: number;
  nightlyRate: number;
  nights: number;
  roomTotal: number;
  status: BookingStatus;
  specialRequests: string;
  actualCheckIn: string | null;
  actualCheckOut: string | null;
  createdBy: number;
  createdAt: string;
}

export interface BookingGuest {
  id: number;
  bookingId: number;
  fullName: string;
  age: number;
  idType: string;
  idNumber: string;
  isPrimary: boolean;
}

export interface Invoice {
  id: number;
  invoiceNumber: string;
  bookingId: number;
  customerId: number;
  subtotalRoom: number;
  subtotalFood: number;
  subtotalServices: number;
  discountAmount: number;
  gstRate: number;
  gstAmount: number;
  totalAmount: number;
  paidAmount: number;
  status: InvoiceStatus;
  issuedAt: string;
}

export interface InvoiceItem {
  id: number;
  invoiceId: number;
  itemType: 'ROOM' | 'FOOD' | 'SERVICE' | 'DISCOUNT';
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  referenceId: string | null;
}

export interface Payment {
  id: number;
  paymentCode: string;
  invoiceId: number;
  bookingId: number;
  amount: number;
  method: PaymentMethod;
  referenceNo: string;
  paymentType: PaymentType;
  status: PaymentStatus;
  recordedBy: number;
  paidAt: string;
  note: string;
}

export interface FoodCategory {
  id: number;
  name: string;
  description: string;
  displayOrder: number;
}

export interface FoodMenuItem {
  id: number;
  categoryId: number;
  name: string;
  description: string;
  price: number;
  isVeg: boolean;
  isAvailable: boolean;
  prepTimeMins: number;
  imageUrl: string;
}

export interface RestaurantTable {
  id: number;
  tableNumber: string;
  capacity: number;
  location: string;
  status: TableStatus;
}

export interface FoodOrder {
  id: number;
  orderCode: string;
  orderType: OrderType;
  tableId: number | null;
  bookingId: number | null;
  customerId: number | null;
  status: OrderStatus;
  subtotal: number;
  gstAmount: number;
  totalAmount: number;
  chargedToRoom: boolean;
  notes: string;
  createdAt: string;
}

export interface FoodOrderItem {
  id: number;
  orderId: number;
  menuItemId: number;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  notes: string;
}

export interface HousekeepingTask {
  id: number;
  roomId: number;
  assignedStaffId: number | null;
  taskType: HousekeepingTaskType;
  priority: TaskPriority;
  status: HousekeepingStatus;
  notes: string;
  scheduledFor: string;
  completedAt: string | null;
  createdAt: string;
}

export interface MaintenanceRequest {
  id: number;
  roomId: number;
  reportedBy: number;
  assignedStaffId: number | null;
  title: string;
  description: string;
  severity: MaintenanceSeverity;
  status: MaintenanceStatus;
  createdAt: string;
  resolvedAt: string | null;
}

export interface Supplier {
  id: number;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  category: string;
}

export interface InventoryItem {
  id: number;
  sku: string;
  name: string;
  category: InventoryCategory;
  unit: string;
  quantityOnHand: number;
  reorderLevel: number;
  unitCost: number;
  supplierId: number | null;
  updatedAt: string;
}

export interface StockTransaction {
  id: number;
  inventoryId: number;
  txType: StockTxType;
  quantity: number;
  unitCost: number;
  referenceNote: string;
  performedBy: number;
  createdAt: string;
}

export interface AttendanceRecord {
  id: number;
  staffId: number;
  attendanceDate: string;
  checkIn: string;
  checkOut: string;
  status: AttendanceStatus;
}

export interface SalaryRecord {
  id: number;
  staffId: number;
  payPeriod: string; // YYYY-MM
  baseSalary: number;
  bonus: number;
  deductions: number;
  netSalary: number;
  status: 'PENDING' | 'PAID';
  paidAt: string | null;
}

export interface LeaveRequest {
  id: number;
  staffId: number;
  leaveType: 'ANNUAL' | 'SICK' | 'CASUAL' | 'EMERGENCY';
  startDate: string;
  endDate: string;
  reason: string;
  status: LeaveStatus;
  reviewedBy: number | null;
  createdAt: string;
}

export interface Expense {
  id: number;
  category: 'UTILITIES' | 'SUPPLIES' | 'PAYROLL' | 'MAINTENANCE' | 'MARKETING' | 'FNB';
  title: string;
  amount: number;
  expenseDate: string;
  vendor: string;
  paymentMethod: PaymentMethod;
  recordedBy: number;
  notes: string;
}

export interface Review {
  id: number;
  bookingId: number | null;
  customerId: number;
  roomTypeId: number;
  rating: number;
  title: string;
  comment: string;
  isPublished: boolean;
  createdAt: string;
}

export interface Notification {
  id: number;
  userId: number | null;
  roleId: number | null;
  title: string;
  message: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ALERT';
  isRead: boolean;
  linkSection: string;
  createdAt: string;
}

export interface AuditLog {
  id: number;
  actorUserId: number;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  ipAddress: string;
  createdAt: string;
}

export interface DatabaseSchema {
  roles: Role[];
  users: User[];
  customers: Customer[];
  departments: Department[];
  staff: Staff[];
  roomTypes: RoomType[];
  roomAmenities: RoomAmenity[];
  rooms: Room[];
  bookings: Booking[];
  bookingGuests: BookingGuest[];
  invoices: Invoice[];
  invoiceItems: InvoiceItem[];
  payments: Payment[];
  foodCategories: FoodCategory[];
  foodMenu: FoodMenuItem[];
  restaurantTables: RestaurantTable[];
  foodOrders: FoodOrder[];
  foodOrderItems: FoodOrderItem[];
  housekeepingTasks: HousekeepingTask[];
  maintenanceRequests: MaintenanceRequest[];
  suppliers: Supplier[];
  inventory: InventoryItem[];
  stockTransactions: StockTransaction[];
  attendance: AttendanceRecord[];
  salaryRecords: SalaryRecord[];
  leaveRequests: LeaveRequest[];
  expenses: Expense[];
  reviews: Review[];
  notifications: Notification[];
  auditLogs: AuditLog[];
  nextIds: Record<string, number>;
}

export interface DashboardSummary {
  kpis: {
    totalRooms: number;
    occupiedRooms: number;
    availableRooms: number;
    reservedRooms: number;
    cleaningRooms: number;
    maintenanceRooms: number;
    todayRevenue: number;
    monthlyRevenue: number;
    totalCustomers: number;
    todayCheckIns: number;
    todayCheckOuts: number;
    pendingPayments: number;
    cancelledBookings: number;
    occupancyPct: number;
  };
  monthlyRevenueSeries: Array<{ month: string; revenue: number; expenses: number; bookings: number }>;
  occupancyBreakdown: Array<{ name: string; value: number; color: string }>;
  bookingStatsSeries: Array<{ status: string; count: number }>;
  customerGrowthSeries: Array<{ month: string; customers: number; repeatRate: number }>;
  recentBookings: Array<Booking & { customerName: string; roomNumber: string; roomTypeName: string }>;
  recentPayments: Array<Payment & { invoiceNumber: string; customerName: string }>;
  roomStatusGrid: Array<{ id: number; roomNumber: string; roomTypeName: string; floor: number; status: RoomStatus }>;
  activities: AuditLog[];
  lowStockCount: number;
  pendingHousekeepingCount: number;
  openMaintenanceCount: number;
}
