# BuildCompare — College Mini-Project Academic Documentation

## 1. Project Title
**Construction Materials Comparison, Booking and Delivery App (BuildCompare)**

## 2. Abstract
Procuring structural and finishing construction materials such as cement, TMT steel bars, bricks, M-sand, and aggregates traditionally requires homeowners and contractors to visit or call multiple hardware shops to verify pricing and stock availability. **BuildCompare** is a full-stack web platform that centralizes standardized material catalogs, compares sample supplier pricing side by side, highlights the lowest available supplier rate, enables online booking with server-side cost calculation, and provides five-stage delivery status tracking alongside an administrator operations dashboard.

## 3. Introduction & Problem Statement
- **Existing System**: Manual inquiry across scattered local dealers, inconsistent quotation formats, lack of transparent price comparison per unit, and no unified order or delivery stage visibility.
- **Proposed System**: A centralized relational database-backed web application connecting Customers, Suppliers, and Administrators with role-based access control, transparent supplier offer comparison, unique booking IDs, and stage-based delivery updates.

## 4. Objectives & Scope
1. Provide a searchable catalog across 12 construction material categories.
2. Highlight the lowest in-stock supplier offer with sorting by lowest and highest price.
3. Calculate booking totals strictly on the server to prevent client-side price tampering.
4. Track orders through 5 stages (`Booking Placed`, `Booking Confirmed`, `Materials Prepared`, `Out for Delivery`, `Delivered`) plus `Cancelled`.
5. Empower administrators to manage materials, suppliers, pricing, customers, and dispatch statuses.
6. *Scope Note*: All sample prices are clearly marked as demonstration data; tracking is status-based without external GPS hardware or payment gateway charges.

## 5. Hardware & Software Requirements
- **Hardware**: Dual-core processor (i3/Ryzen 3+), 4 GB RAM minimum (8 GB recommended), 500 MB free disk space.
- **Software**: Windows 10/11 or Linux, VS Code, Node.js v22+ / Python 3.11+, SQLite (local) / PostgreSQL (cloud deployment), Modern Browser (Chrome/Edge).

## 6. System Architecture & Data Flow
- **Presentation Tier**: Responsive React + TypeScript + Tailwind CSS UI (and Bootstrap 5 Jinja2 templates in `flask_version/`).
- **Application Tier**: Express REST API (`server.ts` / `server/routes.ts`) or Python Flask (`flask_version/app.py`) enforcing authentication, CSRF validation, and server-side pricing.
- **Data Tier**: Normalized SQLite relational database (`instance/construction.db`) with foreign-key constraints, expandable to PostgreSQL on Render.

### Level-0 / Level-1 Data Flow
1. Customer submits search/filter -> Backend queries `products`, `categories`, `supplier_products`, `suppliers` -> Returns sorted comparison matrix.
2. Authenticated Customer submits booking -> Server verifies authoritative unit price -> Transaction writes `bookings`, `booking_items`, and `deliveries` -> Returns unique `booking_code`.
3. Administrator updates delivery stage -> Server validates state transition -> Updates `bookings` and `deliveries` -> Customer tracker reflects updated stage.

## 7. Entity-Relationship (ER) & Relational Database Design
- **Users** (`user_id` PK, `name`, `email` UNIQUE, `phone`, `password_hash`, `role`, `created_at`)
- **Categories** (`category_id` PK, `category_name` UNIQUE, `description`)
- **Suppliers** (`supplier_id` PK, `supplier_name`, `phone`, `email`, `address`, `city`)
- **Products** (`product_id` PK, `product_name`, `category_id` FK, `brand`, `description`, `image`, `unit`)
- **Supplier_Products** (`id` PK, `supplier_id` FK, `product_id` FK, `price`, `availability`) — resolves M:N between Suppliers and Products.
- **Bookings** (`booking_id` PK, `booking_code` UNIQUE, `user_id` FK, `supplier_id` FK, `total_amount`, `delivery_address`, `expected_delivery_date`, `booking_status`)
- **Booking_Items** (`item_id` PK, `booking_id` FK, `product_id` FK, `quantity`, `unit_price`, `subtotal`)
- **Deliveries** (`delivery_id` PK, `booking_id` FK UNIQUE, `delivery_status`, `notes`, `updated_at`)

## 8. Software Testing & Sample Test Cases
| Test ID | Scenario | Expected Result | Status |
|---|---|---|---|
| TC-01 | Register new customer account | Password hashed, user saved, signed in | Pass |
| TC-02 | Compare UltraTech Cement across 3+ suppliers | Lowest in-stock price (₹375) highlighted | Pass |
| TC-03 | Book 20 bags at ₹380/bag | Server computes ₹7,600 and generates unique `BC-...` ID | Pass |
| TC-04 | Reload browser after booking | Session persists and booking appears in history | Pass |
| TC-05 | Non-admin requests `/api/admin/stats` | Returns HTTP 401/403 Forbidden | Pass |
| TC-06 | Admin updates delivery stage to `Out for Delivery` | Customer tracker shows updated stage immediately | Pass |

## 9. Advantages, Limitations & Future Enhancements
- **Advantages**: Eliminates multiple shop visits, transparent pricing, relational data integrity, server-side total validation.
- **Limitations**: Demonstration sample prices (no live ERP/dealer feed), status-based delivery updates (no live GPS telemetry), no online payment gateway.
- **Future Enhancements**: Live supplier inventory webhooks, UPI/card payment gateway integration, automated GST invoice PDF export, and driver GPS location tracking.
