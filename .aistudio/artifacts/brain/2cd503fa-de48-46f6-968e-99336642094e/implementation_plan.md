# HotelPrime — Luxury Hotel Management System (Phase 1 Architecture & Plan)

HotelPrime (*Luxury Stays. Smarter Management.*) is a full-stack, multi-role commercial hotel management platform unifying a luxury customer booking website with six operational staff portals on a single normalized relational SQL database.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> **Runtime & Database Platform Alignment**
> This AI Studio workspace runs on a **Node.js + React + Vite + Express (TypeScript)** environment backed by **Cloud SQL for PostgreSQL** (via **Drizzle ORM**) and **Firebase Authentication** — it cannot execute a Java 17 / Spring Boot / Maven / MySQL 8 server directly inside the live preview container.
>
> All 30 relational tables, foreign keys, database transactions, double-booking prevention, server-side validation, role-based access control (RBAC), GST billing, restaurant-to-room posting, housekeeping automation, and live dashboard metrics will be built as a real database-connected PostgreSQL application in this workspace. Please confirm before Phase 2 begins if you would like to proceed with **React + Express + Cloud SQL PostgreSQL + Drizzle ORM** for the live running app.

> [!NOTE]
> **Phase-by-Phase Approval**
> Per your request, no application code or database packages have been installed yet. Once you approve this Phase 1 blueprint, the next step will prompt you to enable the **Cloud SQL** database instance in the AI Studio setup card so we can provision the live relational database and begin Phase 2.

---

## 1. Overview & Core Concept

- **What It Does**: Delivers a complete hotel operations suite connecting a public luxury booking site (room discovery, live availability search, reservations, invoice downloads, and guest reviews) to role-isolated back-office portals sharing one authoritative SQL database.
- **Target Personas (7 Distinct Roles)**:
  1. **Super Admin** — Full platform control, user/role administration, hotel settings, expenses, audit logs, and analytics.
  2. **Hotel Admin** — Executive KPI dashboard, rooms, reservations, customers, staff, inventory, reports, and approvals.
  3. **Receptionist** — Front-desk arrivals/departures, guest & booking verification, room assignment, check-in/check-out, and walk-in bookings.
  4. **Accountant** — Invoices, GST calculation, payment records, refunds, expense ledger, and financial/tax reporting.
  5. **Housekeeping Staff** — Cleaning task queues, room status updates, inspection checklists, and maintenance tickets.
  6. **Restaurant Staff** — Menu management, table grid, dine-in & room-service order tracking, kitchen workflow, and posting charges to active room folios.
  7. **Customer** — Self-service registration/login, browsing rooms, real-time availability check, booking, eligible cancellations, payment/invoice access, and stay reviews.
- **Core Operational Value**: Eliminates double bookings via database transactions, automatically syncs room statuses across reservations and housekeeping, consolidates room and dining charges into a single GST-compliant invoice, and computes every dashboard KPI live from SQL queries.

---

## 2. User Experience & Visual Design

### Aesthetic Direction
A refined, dark luxury hospitality command center — calm, high-contrast, architectural, and free of generic template clutter.

### Color Palette & Tokens (60–30–10 Discipline)
- **Canvas (60%)**: Deep midnight navy `--background: #070B14` and subtle structural backdrop `#0A101F`.
- **Structural Surfaces (30%)**: Elevated dark slate `#0F1629` and hover surface `#151E36` with single-level hairline borders (`#1E293B`), avoiding nested card-inside-card boxes.
- **Primary Accents (10%)**: Curated royal violet (`#7C3AED`) for primary actions and active navigation states, paired with electric sapphire (`#3B82F6`) for interactive chart series and secondary highlights.
- **Semantic State Palette** (always paired with explicit text labels — never color alone):
  - Available / Paid / Completed: Emerald `#10B981`
  - Occupied / In Progress: Electric Blue `#3B82F6`
  - Reserved / Cleaning / Pending: Amber `#F59E0B`
  - Maintenance / Cancelled / Low Stock / Overdue: Crimson `#EF4444`

### Typography & Spatial Rules
- **Display & Headings**: `Plus Jakarta Sans` (SemiBold 600 / Bold 700, `text-wrap: balance`).
- **Body & UI Controls**: `DM Sans` (Regular 400 / Medium 500, crisp legibility on dark surfaces with subtle optical weight).
- **Metrics, Tables, Invoices & Dates**: `JetBrains Mono` / `tabular-nums` so currency columns, room numbers, percentages, and GST figures align vertically.
- **Restraint Rules**: Clean unboxed metadata using typographic separators (`·`), single-line navigation controls, no decorative pulsing dots, no thick colored left accent bars, and no fake system telemetry tickers.
- **Luxury Visual Assets**: Generated high-resolution photography for the customer booking hero, featured suites, fine-dining restaurant, and spa/facilities with styled dark fallback frames.

### Layout Structure
- **Staff Portals**: Fixed 256px responsive sidebar (collapsing to a mobile drawer), single-row top bar (breadcrumb trail, live search, notification panel, account menu), and full-width workspace viewport (`1440px` baseline) featuring 12 live KPI tiles, interactive Chart.js-style Recharts visualizations (Monthly Revenue, Occupancy Doughnut, Booking Statistics, Revenue Comparison, Customer Growth), and compact tabular data grids (`36px–44px` rows).
- **Customer Booking Website**: Clean 3-zone top navigation bar (HotelPrime wordmark, concise links, Sign In / Book Stay CTA), full-bleed hero with integrated check-in / check-out / guest availability search bar, featured room tiers, facilities & restaurant showcase, verified guest reviews, and contact footer.
- **Interactive States**: Skeleton loading states, actionable empty states, confirmation modals for destructive actions, inline validation errors, toast notifications, and printable invoice/report views.

---

## 3. Key Product Decisions & Trade-Offs

- **Relational Persistence (Cloud SQL PostgreSQL + Drizzle ORM)**
  - *Chosen Approach*: Normalized PostgreSQL schema with strict primary keys, foreign keys, unique constraints, composite indexes, and ACID transactions.
  - *Why*: Cloud SQL in AI Studio provides hosted PostgreSQL natively with Drizzle ORM, delivering identical relational integrity, joins, constraints, and transaction guarantees requested for MySQL 8.
  - *Alternative Passed Over*: Local/browser storage (fails multi-portal shared state) or NoSQL document storage (weaker transactional overlap protection and relational reporting joins).
- **Authentication & Role Enforcement**
  - *Chosen Approach*: Firebase Authentication with cryptographic server-side ID token verification (`Bearer` header), synchronized via atomic upsert to the PostgreSQL `users` table paired with a strict `roles` matrix. Demo quick-access credentials or seeded role accounts can be provided only after authentication rules are clearly scoped.
  - *Why*: Guarantees zero plaintext password storage, eliminates custom session-hijacking risks, and enforces RBAC on every single Express `/api/*` endpoint.
- **Double-Booking Prevention**
  - *Chosen Approach*: PostgreSQL transaction with row-level lock checking date overlap (`existing.check_in < new.check_out AND existing.check_out > new.check_in`) for all active booking statuses (`PENDING`, `CONFIRMED`, `CHECKED_IN`) before insert/update.
  - *Why*: Prevents concurrent reservation race conditions regardless of whether the request comes from the public customer site or the receptionist desk.
- **Billing & Payment Security**
  - *Chosen Approach*: Server-computed room charges, dining/room-service folio items, additional services, discounts, and configurable GST (e.g., slab-based 12% / 18%). Payment records log method (`CASH`, `UPI`, `CARD`, `ONLINE`), transaction reference, and status — **never storing card numbers or CVV**.
  - *Why*: Keeps financial records audit-ready and prevents client-side price tampering.

---

## 4. Technical Architecture & Data Strategy

### System Architecture Diagram

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                  │
│                  React 19 + TypeScript + Tailwind CSS v4                   │
├──────────────────────────────┬─────────────────────────────────────────────┤
│  Public Luxury Website       │  Role-Isolated Operational Portals          │
│  • Hero & Availability Search│  • Super Admin    • Hotel Admin             │
│  • Room Catalog & Details    │  • Receptionist   • Accountant              │
│  • Guest Checkout & Folio    │  • Housekeeping   • Restaurant              │
│  • Invoice Print & Reviews   │  • Customer Self-Service Dashboard          │
└──────────────────────────────┴─────────────────────┬───────────────────────┘
                                                     │ HTTPS JSON + Bearer ID Token
                                                     ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                         API & SECURITY LAYER                               │
│                  Express Server (TypeScript / Node.js)                     │
│  ┌──────────────┐  ┌────────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ Auth Verify  │  │ RBAC Middleware│  │ Validation   │  │ Audit Logger │  │
│  │ (Firebase)   │─▶│ (7 Roles)      │─▶│ & Sanitize   │─▶│ (All Writes) │  │
│  └──────────────┘  └────────────────┘  └──────────────┘  └──────────────┘  │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │ Domain Services: Rooms · Bookings · Check-in/Out · Billing & GST ·   │  │
│  │ Restaurant & Room Service · Housekeeping · Staff · Inventory · KPI   │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────┬───────────────────────┘
                                                     │ Drizzle ORM + pg.Pool
                                                     ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                          RELATIONAL DATA LAYER                             │
│                 Cloud SQL for PostgreSQL (30 Normalized Tables)            │
│   ACID Transactions · Foreign Keys · Unique Indexes · Overlap Guards       │
└────────────────────────────────────────────────────────────────────────────┘
```

### Logical Module Separation
Instead of placing the application in a single file, the architecture cleanly separates:
- **Database Layer**: Relational schema definitions (30 tables + FK relations), pool configuration, atomic user sync, transactional booking & billing queries, and idempotent seed script.
- **API & Security Layer**: Authentication verification middleware, role authorization guards, input validators, centralized error handler, and modular route groups per domain (Auth, Dashboard, Rooms, Bookings, Customers, Front Desk, Billing, Restaurant, Housekeeping, Staff, Inventory, Reports, Reviews, Notifications, Audit Logs).
- **Pure Domain Logic (Unit Tested)**: Date overlap checks, stay-night calculation, GST & discount math, room status transition state machine, invoice numbering, and CSV export formatters — decoupled and verified with automated tests.
- **Frontend Layer**: Shared design primitives (data table, modal, toast, skeleton, KPI tile, chart wrappers, printable invoice), role-aware navigation shell, public customer website, and focused portal workspaces.

### Complete 30-Table Relational Schema & Key Relationships

| Domain | Table | Primary Key | Key Columns & Foreign Keys |
| :--- | :--- | :--- | :--- |
| **1. Access & Users** | `roles` | `id` | `name` (UNIQUE: 7 roles), `description`, `permissions_json` |
| | `users` | `id` | `uid` (UNIQUE auth ID), `email` (UNIQUE), `full_name`, `phone`, `role_id` → `roles.id`, `is_active`, `created_at` |
| | `customers` | `id` | `user_id` → `users.id` (UNIQUE), `id_type`, `id_number`, `address`, `city`, `country`, `date_of_birth`, `loyalty_tier`, `account_status` |
| | `departments` | `id` | `name` (UNIQUE), `description`, `manager_user_id` → `users.id` |
| | `staff` | `id` | `user_id` → `users.id` (UNIQUE), `employee_code` (UNIQUE), `department_id` → `departments.id`, `job_title`, `join_date`, `base_salary`, `employment_status` |
| **2. Rooms & Catalog** | `room_types` | `id` | `name` (UNIQUE: Standard, Deluxe, Executive, Suite, Presidential Suite), `base_price`, `max_guests`, `bed_config`, `area_sqft`, `description` |
| | `rooms` | `id` | `room_number` (UNIQUE), `room_type_id` → `room_types.id`, `floor`, `capacity`, `price_per_night`, `status` (AVAILABLE, OCCUPIED, RESERVED, CLEANING, MAINTENANCE), `description`, `image_url`, `is_active` |
| | `room_amenities` | `id` | `room_type_id` → `room_types.id`, `name`, `category`, `icon` |
| **3. Reservations** | `bookings` | `id` | `booking_code` (UNIQUE), `customer_id` → `customers.id`, `room_id` → `rooms.id`, `check_in_date`, `check_out_date`, `num_guests`, `nightly_rate`, `nights`, `room_total`, `status` (PENDING, CONFIRMED, CHECKED_IN, CHECKED_OUT, CANCELLED), `special_requests`, `actual_check_in`, `actual_check_out`, `created_by` → `users.id` |
| | `booking_guests` | `id` | `booking_id` → `bookings.id`, `full_name`, `age`, `id_type`, `id_number`, `is_primary` |
| **4. Billing & Payments** | `invoices` | `id` | `invoice_number` (UNIQUE), `booking_id` → `bookings.id`, `customer_id` → `customers.id`, `subtotal_room`, `subtotal_food`, `subtotal_services`, `discount_amount`, `gst_rate`, `gst_amount`, `total_amount`, `paid_amount`, `status` (UNPAID, PARTIAL, PAID, REFUNDED), `issued_at` |
| | `invoice_items` | `id` | `invoice_id` → `invoices.id`, `item_type` (ROOM, FOOD, SERVICE, DISCOUNT), `description`, `quantity`, `unit_price`, `line_total`, `reference_id` |
| | `payments` | `id` | `payment_code` (UNIQUE), `invoice_id` → `invoices.id`, `booking_id` → `bookings.id`, `amount`, `method` (CASH, UPI, CARD, ONLINE), `reference_no`, `payment_type` (PAYMENT, REFUND), `status` (COMPLETED, PENDING, REFUNDED), `recorded_by` → `users.id`, `paid_at` |
| **5. Restaurant** | `food_categories` | `id` | `name` (UNIQUE), `description`, `display_order` |
| | `food_menu` | `id` | `category_id` → `food_categories.id`, `name`, `description`, `price`, `is_veg`, `is_available`, `prep_time_mins`, `image_url` |
| | `restaurant_tables` | `id` | `table_number` (UNIQUE), `capacity`, `location`, `status` (AVAILABLE, OCCUPIED, RESERVED) |
| | `food_orders` | `id` | `order_code` (UNIQUE), `order_type` (DINE_IN, ROOM_SERVICE, TAKEAWAY), `table_id` → `restaurant_tables.id`, `booking_id` → `bookings.id`, `customer_id` → `customers.id`, `status` (PLACED, PREPARING, READY, SERVED, CANCELLED), `subtotal`, `gst_amount`, `total_amount`, `charged_to_room`, `created_at` |
| | `food_order_items` | `id` | `order_id` → `food_orders.id`, `menu_item_id` → `food_menu.id`, `quantity`, `unit_price`, `line_total`, `notes` |
| **6. Housekeeping** | `housekeeping_tasks` | `id` | `room_id` → `rooms.id`, `assigned_staff_id` → `staff.id`, `task_type` (TURNOVER, DAILY, DEEP_CLEAN, INSPECTION), `priority` (LOW, NORMAL, HIGH, URGENT), `status` (PENDING, IN_PROGRESS, COMPLETED, INSPECTED), `notes`, `scheduled_for`, `completed_at` |
| | `maintenance_requests` | `id` | `room_id` → `rooms.id`, `reported_by` → `users.id`, `assigned_staff_id` → `staff.id`, `title`, `description`, `severity` (LOW, MEDIUM, HIGH, CRITICAL), `status` (OPEN, IN_PROGRESS, RESOLVED, CLOSED), `resolved_at` |
| **7. Inventory** | `suppliers` | `id` | `name`, `contact_person`, `phone`, `email`, `address`, `category` |
| | `inventory` | `id` | `sku` (UNIQUE), `name`, `category` (SUPPLIES, CLEANING, INGREDIENTS, AMENITIES), `unit`, `quantity_on_hand`, `reorder_level`, `unit_cost`, `supplier_id` → `suppliers.id`, `updated_at` |
| | `stock_transactions` | `id` | `inventory_id` → `inventory.id`, `tx_type` (STOCK_IN, STOCK_OUT, ADJUSTMENT), `quantity`, `unit_cost`, `reference_note`, `performed_by` → `users.id`, `created_at` |
| **8. HR & Expenses** | `attendance` | `id` | `staff_id` → `staff.id`, `attendance_date`, `check_in`, `check_out`, `status` (PRESENT, ABSENT, HALF_DAY, LEAVE), UNIQUE(`staff_id`, `attendance_date`) |
| | `salary_records` | `id` | `staff_id` → `staff.id`, `pay_period` (`YYYY-MM`), `base_salary`, `bonus`, `deductions`, `net_salary`, `status` (PENDING, PAID), `paid_at` |
| | `leave_requests` | `id` | `staff_id` → `staff.id`, `leave_type`, `start_date`, `end_date`, `reason`, `status` (PENDING, APPROVED, REJECTED), `reviewed_by` → `users.id` |
| | `expenses` | `id` | `category`, `title`, `amount`, `expense_date`, `vendor`, `payment_method`, `recorded_by` → `users.id`, `notes` |
| **9. Engagement & Logs** | `reviews` | `id` | `booking_id` → `bookings.id`, `customer_id` → `customers.id`, `room_type_id` → `room_types.id`, `rating` (1–5), `title`, `comment`, `is_published`, `created_at` |
| | `notifications` | `id` | `user_id` → `users.id`, `role_id` → `roles.id`, `title`, `message`, `type`, `is_read`, `link_path`, `created_at` |
| | `audit_logs` | `id` | `actor_user_id` → `users.id`, `action`, `entity_type`, `entity_id`, `summary`, `ip_address`, `created_at` |

### Key Relational Indexes & Automatic Workflows
- Composite index on `bookings(room_id, check_in_date, check_out_date, status)` for fast availability checks and overlap prevention.
- Indexes on `payments(paid_at, status)`, `invoices(status, issued_at)`, `housekeeping_tasks(status, assigned_staff_id)`, and `inventory(quantity_on_hand, reorder_level)`.
- **Status Automation**:
  - Booking created (`CONFIRMED`) → Room set to `RESERVED` (if arriving today).
  - Guest checked in → Booking `CHECKED_IN`, Room `OCCUPIED`, auto-drafts invoice with room charge line item.
  - Room-service order marked `SERVED` with `charged_to_room = true` → Auto-appends `FOOD` line item to active booking invoice and recalculates GST.
  - Guest checked out → Booking `CHECKED_OUT`, Room `CLEANING`, auto-creates high-priority `TURNOVER` task in `housekeeping_tasks`.
  - Housekeeping marks turnover task `INSPECTED` → Room automatically returns to `AVAILABLE`.

---

## 5. Phased Implementation Roadmap

1. **Phase 1 (Current — Ready for Review)**: System architecture, 30-table ER schema, RBAC design, visual identity, and execution roadmap.
2. **Phase 2 — Database & Auth Foundation**: Provision Cloud SQL PostgreSQL, apply all 30 tables via Drizzle ORM, seed realistic luxury hotel records (rooms, room types, amenities, menu, tables, staff, inventory, suppliers, historical bookings/invoices/payments, reviews), and wire Firebase Auth + 7-role RBAC middleware + audit logging.
3. **Phase 3 — Luxury Design System & Admin Dashboard**: Build the responsive dark navy/violet shell, top bar, breadcrumbs, notifications, global search, all 12 live KPI tiles, and 5 interactive charts connected to real SQL aggregation endpoints.
4. **Phase 4 — Room Management**: Complete CRUD for rooms and room types, amenities, category/status filters, availability controls, and image handling.
5. **Phase 5 — Reservation Management**: Full booking CRUD, interactive booking calendar, transactional double-booking prevention, automatic stay-duration pricing, search, and cancellation rules.
6. **Phase 6 — Customer Portal & Public Luxury Website**: Complete customer-facing website with generated luxury imagery, live availability search, booking checkout, reservation history, invoice downloads, and review submission sharing the exact same database.
7. **Phase 7 — Receptionist Check-In & Check-Out**: Arrivals/departures workbench, guest ID verification, room assignment, check-in/check-out transactions, extra service charges, and auto-generated housekeeping turnovers.
8. **Phase 8 — Billing, GST & Payments**: Automatic invoice generation, itemized room/food/service lines, discounts, GST calculation, Cash/UPI/Card/Online payment records (no stored card data), refunds, and printable PDF-ready invoices.
9. **Phase 9 — Restaurant & Housekeeping Portals**: Menu & table CRUD, dine-in & room-service order tracking, kitchen status pipeline, folio charge posting, cleaning task assignment, room inspection, and maintenance tickets.
10. **Phase 10 — Staff & Inventory Management**: Employee directory, departments, attendance tracking, salary records, leave approval workflow, supplier directory, stock in/out transactions, and automated low-stock alerts.
11. **Phase 11 — Reports & Analytics**: Daily/monthly/yearly revenue, occupancy, booking, customer, payment, expense, and staff reports with date filtering, search, print view, and CSV export.
12. **Phase 12 — Testing, Security Audit & Verification**: Unit tests for pure pricing/overlap/GST/state-machine logic, full live browser walkthrough across portals, accessibility & contrast review, responsive mobile checks, and final polish.

---

*Once you approve this Phase 1 blueprint, reply to proceed and we will enable the Cloud SQL database and begin building.*
