# BuildCompare — 12-Slide Presentation Outline & 30 Viva Q&A

## Part A: 12-Slide PowerPoint Presentation Outline
1. **Title Slide**: BuildCompare — Construction Materials Comparison, Booking and Delivery App.
2. **Introduction**: Digitalizing procurement of structural & finishing construction supplies.
3. **Problem Statement**: Fragmented local yards, opaque pricing, and time-consuming dealer phone calls.
4. **Objectives**: Multi-supplier comparison, transparent unit pricing, online booking, and delivery stage tracking.
5. **Existing vs. Proposed System**: Comparison table (Manual shop visits vs. Centralized BuildCompare platform).
6. **Technology Stack**: React/TypeScript + Express + SQLite (Live App) & Python/Flask + SQLite/PostgreSQL (Reference Edition).
7. **System Architecture**: 3-tier Client-Server-Database flow with security boundaries.
8. **Database Design (ER Schema)**: 8 normalized tables with foreign keys (`users`, `suppliers`, `categories`, `products`, `supplier_products`, `bookings`, `booking_items`, `deliveries`).
9. **Core Modules**: Price Comparison Matrix, Supplier Catalog, Booking Engine, Delivery Tracker, Admin Dashboard.
10. **Application Screenshots Checklist**: Home Hero, Comparison Table, Booking Receipt, Customer Tracker, Admin Analytics.
11. **Testing & Security Results**: Unit tests (`node:test`), RBAC verification, server-side price calculation, persistence checks.
12. **Conclusion & Future Scope**: Summary of impact plus roadmap (live ERP feeds, payment gateway, GST invoices).

---

## Part B: 30 Viva Questions & Clear Answers

1. **What is BuildCompare?** A full-stack web application that lets customers compare construction material prices across multiple suppliers, place online bookings, and track delivery stages.
2. **What problem does it solve?** It eliminates visiting multiple hardware shops manually by presenting side-by-side supplier pricing and stock availability in one place.
3. **How are supplier prices modeled in the database?** Through the `supplier_products` junction table linking `suppliers` and `products` with `price` and `availability` columns.
4. **Why do we use a junction table (`supplier_products`)?** Because one supplier sells many materials and one material is sold by many suppliers (Many-to-Many relationship).
5. **How does the Price Comparison module pick the lowest price?** It filters out `Out of Stock` offers first, finds the minimum price among available suppliers, and highlights that offer.
6. **Why is the booking total calculated on the server instead of trusting the client?** A malicious user could edit browser inputs or intercept requests; looking up `price` from the database on the server prevents price tampering.
7. **How are user passwords stored securely?** They are hashed using `scrypt` (or Werkzeug PBKDF2 in Flask) with a unique random salt—never stored as plain text.
8. **What is the difference between Authentication and Authorization?** Authentication verifies *who* the user is (login); Authorization verifies *what* role/resource they are allowed to access (e.g., Admin-only routes).
9. **How do you prevent SQL Injection?** By using parameterized queries (`?` placeholders) in every SQL statement instead of string concatenation.
10. **What is CSRF protection and how is it enforced?** Cross-Site Request Forgery protection ensures state-changing requests (`POST`/`PATCH`/`DELETE`) originate from our app via custom headers (`X-Requested-With`) or CSRF tokens (`Flask-WTF`).
11. **What are the five delivery tracking stages?** Booking Placed, Booking Confirmed, Materials Prepared, Out for Delivery, and Delivered (plus Cancelled).
12. **When can a customer cancel a booking?** Only while the order is in early stages (`Booking Placed` or `Booking Confirmed`), before dispatch.
13. **Why is `booking_items` separated from `bookings`?** It normalizes line items so a single booking header can hold itemized quantities, unit prices, and subtotals cleanly.
14. **What does `PRAGMA foreign_keys = ON` do in SQLite?** It enforces referential integrity so child rows cannot reference non-existent parent records.
15. **Why can't an admin delete a product that already has bookings?** Deleting it would break historical invoice records in `booking_items`; the server blocks deletion and suggests marking offers Out of Stock.
16. **What is `node:sqlite` / `sqlite3`?** Lightweight embedded relational SQL database engines stored in a single file (`instance/construction.db`).
17. **Why should SQLite be replaced with PostgreSQL for Render production?** Render's container filesystem is ephemeral and resets on restarts; managed PostgreSQL preserves customer and booking records persistently.
18. **How are unique Booking IDs generated?** By combining a year prefix (`BC-2026-`) with a timestamp suffix and cryptographic random hex bytes.
19. **What is Role-Based Access Control (RBAC)?** Restricting endpoints and UI consoles based on the authenticated user's `role` (`customer` vs `admin`).
20. **How are sessions maintained across browser reloads?** Via signed `HttpOnly` session cookies (`SameSite=None; Secure; Partitioned`) verified on the server.
21. **Why use `HttpOnly` cookies instead of `localStorage` for tokens?** `HttpOnly` cookies cannot be read by JavaScript, protecting session credentials against XSS attacks.
22. **What is `tabular-nums` in CSS?** A font feature ensuring digits occupy equal width so prices and quantities align vertically in comparison tables.
23. **How does the app ensure responsive design on mobile and desktop?** Using Tailwind CSS responsive grid breakpoints (`sm:`, `md:`, `lg:`) and a collapsible mobile navigation drawer.
24. **What HTTP status codes does the API return for errors?** `400` for validation errors, `401` for unauthenticated access, `403` for unauthorized/admin-only access, `404` for missing records, `409` for conflicts.
25. **Why are database transactions (`BEGIN IMMEDIATE ... COMMIT`) used during booking?** To ensure `bookings`, `booking_items`, and `deliveries` succeed or roll back together atomically.
26. **Does BuildCompare claim live GPS tracking or real-time market feeds?** No; all prices are explicitly labeled as demonstration sample rates and tracking is status-based.
27. **What is the purpose of `.gitignore`?** To keep local secrets (`.env`), Python virtual environments (`venv/`), `node_modules/`, and local database files (`instance/*.db`) out of GitHub.
28. **What does `gunicorn app:app` do on Render?** Gunicorn runs a production-grade WSGI HTTP server for the Flask application instead of Flask's single-threaded dev server.
29. **How can the pure business logic be tested independently of the UI?** Pure functions (`compareSupplierOffers`, `calculateOrderTotals`, validation) live in `src/lib/domain.ts` and are tested via `node:test`.
30. **What future enhancements could extend BuildCompare?** Live supplier inventory APIs, online payment gateway integration, automated GST PDF invoices, and driver GPS updates.
