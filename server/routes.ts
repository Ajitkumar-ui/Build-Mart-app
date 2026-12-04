import crypto from 'node:crypto';
import express from 'express';
import { getDb, hashPassword, verifyPassword } from './db.ts';
import {
  clearSessionCookie,
  extractUserFromRequest,
  requireAdmin,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  verifyCsrfProtection,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  calculateOrderTotals,
  canCustomerCancel,
  canTransitionDeliveryStatus,
  compareSupplierOffers,
  isValidAvailability,
  isValidDeliveryStatus,
  validateBookingInput,
  validateRegistrationInput,
} from '../src/lib/domain.ts';
import type {
  AdminStats,
  BookingItem,
  BookingRecord,
  Category,
  DeliveryStatus,
  Product,
  Supplier,
  SupplierOffer,
  User,
} from '../src/types.ts';

function hydrateProducts(search?: string, categoryId?: number, brand?: string): Product[] {
  const db = getDb();
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (search && search.trim()) {
    const q = `%${search.trim()}%`;
    conditions.push(
      '(p.product_name LIKE ? OR p.brand LIKE ? OR p.description LIKE ? OR c.category_name LIKE ?)'
    );
    params.push(q, q, q, q);
  }
  if (categoryId && Number.isInteger(categoryId) && categoryId > 0) {
    conditions.push('p.category_id = ?');
    params.push(categoryId);
  }
  if (brand && brand.trim() && brand !== 'All') {
    conditions.push('p.brand = ?');
    params.push(brand.trim());
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const productRows = db
    .prepare(
      `
      SELECT
        p.product_id,
        p.product_name,
        p.category_id,
        c.category_name,
        p.brand,
        p.description,
        p.image,
        p.unit
      FROM products p
      JOIN categories c ON p.category_id = c.category_id
      ${whereClause}
      ORDER BY p.product_id ASC
      `
    )
    .all(...params) as Array<{
    product_id: number;
    product_name: string;
    category_id: number;
    category_name: string;
    brand: string;
    description: string;
    image: string;
    unit: string;
  }>;

  const offerRows = db
    .prepare(
      `
      SELECT
        sp.id,
        sp.supplier_id,
        sp.product_id,
        s.supplier_name,
        s.city AS supplier_city,
        s.phone AS supplier_phone,
        s.email AS supplier_email,
        s.address AS supplier_address,
        sp.price,
        sp.availability
      FROM supplier_products sp
      JOIN suppliers s ON sp.supplier_id = s.supplier_id
      ORDER BY sp.price ASC
      `
    )
    .all() as unknown as SupplierOffer[];

  const offersByProduct = new Map<number, SupplierOffer[]>();
  for (const offer of offerRows) {
    const list = offersByProduct.get(offer.product_id) || [];
    list.push(offer);
    offersByProduct.set(offer.product_id, list);
  }

  return productRows.map((p) => {
    const rawOffers = offersByProduct.get(p.product_id) || [];
    const sortedOffers = compareSupplierOffers(rawOffers, 'lowest');
    const available = sortedOffers.filter((o) => o.availability !== 'Out of Stock');
    const pool = available.length > 0 ? available : sortedOffers;
    const lowest = pool.length > 0 ? Math.min(...pool.map((o) => o.price)) : null;
    const highest = sortedOffers.length > 0 ? Math.max(...sortedOffers.map((o) => o.price)) : null;

    return {
      ...p,
      lowest_price: lowest,
      highest_price: highest,
      supplier_count: sortedOffers.length,
      offers: sortedOffers,
    };
  });
}

function hydrateBookings(whereSql: string, params: Array<string | number>): BookingRecord[] {
  const db = getDb();
  const rows = db
    .prepare(
      `
      SELECT
        b.booking_id,
        b.booking_code,
        b.user_id,
        b.supplier_id,
        s.supplier_name,
        s.city AS supplier_city,
        s.phone AS supplier_phone,
        b.customer_name,
        u.email AS customer_email,
        b.customer_phone,
        b.booking_date,
        b.total_amount,
        b.delivery_address,
        b.expected_delivery_date,
        b.booking_status,
        COALESCE(d.delivery_status, b.booking_status) AS delivery_status,
        COALESCE(d.notes, '') AS delivery_notes,
        COALESCE(d.updated_at, b.booking_date) AS delivery_updated_at
      FROM bookings b
      JOIN suppliers s ON b.supplier_id = s.supplier_id
      JOIN users u ON b.user_id = u.user_id
      LEFT JOIN deliveries d ON b.booking_id = d.booking_id
      ${whereSql}
      ORDER BY b.booking_id DESC
      `
    )
    .all(...params) as Array<Omit<BookingRecord, 'items'>>;

  if (rows.length === 0) return [];

  const bookingIds = rows.map((r) => r.booking_id);
  const placeholders = bookingIds.map(() => '?').join(', ');
  const itemRows = db
    .prepare(
      `
      SELECT
        bi.item_id,
        bi.booking_id,
        bi.product_id,
        p.product_name,
        p.brand,
        p.unit,
        p.image,
        bi.quantity,
        bi.unit_price,
        bi.subtotal
      FROM booking_items bi
      JOIN products p ON bi.product_id = p.product_id
      WHERE bi.booking_id IN (${placeholders})
      ORDER BY bi.item_id ASC
      `
    )
    .all(...bookingIds) as unknown as BookingItem[];

  const itemsMap = new Map<number, BookingItem[]>();
  for (const item of itemRows) {
    const list = itemsMap.get(item.booking_id) || [];
    list.push(item);
    itemsMap.set(item.booking_id, list);
  }

  return rows.map((r) => ({
    ...r,
    items: itemsMap.get(r.booking_id) || [],
  }));
}

function getAuthFlags() {
  const db = getDb();
  const envPass = process.env.ADMIN_PASSCODE?.trim() || '';
  const envEmail = (process.env.ADMIN_EMAIL?.trim() || 'admin@buildcompare.local').toLowerCase();
  const adminRow = db
    .prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'")
    .get() as { cnt: number };
  return {
    envAdminConfigured: envPass.length > 0,
    envAdminEmail: envPass.length > 0 ? envEmail : null,
    adminClaimRequired: envPass.length === 0 && adminRow.cnt === 0,
  };
}

export function createApiRouter(): express.Router {
  const router = express.Router();
  router.use(verifyCsrfProtection);

  // Health & Auth status
  router.get('/auth/me', (req, res) => {
    const user = extractUserFromRequest(req);
    const flags = getAuthFlags();
    res.json({
      user,
      ...flags,
    });
  });

  // Customer Registration
  router.post('/auth/register', (req, res) => {
    const { name, email, phone, password } = req.body || {};
    const errors = validateRegistrationInput({ name, email, phone, password });
    if (Object.keys(errors).length > 0) {
      res.status(400).json({ error: Object.values(errors)[0], fieldErrors: errors });
      return;
    }

    const db = getDb();
    const cleanEmail = String(email).trim().toLowerCase();
    const existing = db
      .prepare('SELECT user_id FROM users WHERE email = ?')
      .get(cleanEmail) as { user_id: number } | undefined;

    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = hashPassword(String(password));
    const result = db
      .prepare(
        'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)'
      )
      .run(String(name).trim(), cleanEmail, String(phone).trim(), passwordHash, 'customer');

    const user = db
      .prepare(
        'SELECT user_id, name, email, phone, role, created_at FROM users WHERE user_id = ?'
      )
      .get(Number(result.lastInsertRowid)) as unknown as User;

    const token = signSessionToken(user.user_id, user.role);
    setSessionCookie(res, token);
    res.status(201).json({ user, token });
  });

  // One-time first-run Admin Setup (only active when ADMIN_PASSCODE env is unset and no admin exists)
  router.post('/auth/admin-setup', (req, res) => {
    const flags = getAuthFlags();
    if (!flags.adminClaimRequired) {
      res.status(409).json({
        error: 'Administrator account is already configured.',
      });
      return;
    }

    const { name, email, phone, password } = req.body || {};
    const errors = validateRegistrationInput({
      name: name || 'BuildCompare Admin',
      email,
      phone: phone || '9000000000',
      password,
    });
    if (Object.keys(errors).length > 0) {
      res.status(400).json({ error: Object.values(errors)[0], fieldErrors: errors });
      return;
    }

    const db = getDb();
    const cleanEmail = String(email).trim().toLowerCase();
    const passwordHash = hashPassword(String(password));

    db.exec('BEGIN IMMEDIATE');
    try {
      const checkAdmin = db
        .prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'")
        .get() as { cnt: number };
      if (checkAdmin.cnt > 0) {
        db.exec('ROLLBACK');
        res.status(409).json({ error: 'Administrator account is already claimed.' });
        return;
      }

      const existingEmail = db
        .prepare('SELECT user_id FROM users WHERE email = ?')
        .get(cleanEmail) as { user_id: number } | undefined;

      if (existingEmail) {
        db.exec('ROLLBACK');
        res.status(409).json({ error: 'That email is already registered as a customer.' });
        return;
      }

      const inserted = db
        .prepare(
          'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)'
        )
        .run(
          String(name || 'BuildCompare Administrator').trim(),
          cleanEmail,
          String(phone || '+91 90000 00000').trim(),
          passwordHash,
          'admin'
        );

      db.exec('COMMIT');

      const user = db
        .prepare(
          'SELECT user_id, name, email, phone, role, created_at FROM users WHERE user_id = ?'
        )
        .get(Number(inserted.lastInsertRowid)) as unknown as User;

      const token = signSessionToken(user.user_id, user.role);
      setSessionCookie(res, token);
      res.status(201).json({ user, token });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  // Login (Customer or Admin)
  router.post('/auth/login', (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const db = getDb();
    const cleanEmail = String(email).trim().toLowerCase();
    const envPass = process.env.ADMIN_PASSCODE?.trim() || '';
    const envEmail = (process.env.ADMIN_EMAIL?.trim() || 'admin@buildcompare.local').toLowerCase();

    // If ADMIN_PASSCODE is configured via environment, verify against it for admin login
    if (envPass && cleanEmail === envEmail) {
      const passA = Buffer.from(String(password), 'utf8');
      const passB = Buffer.from(envPass, 'utf8');
      if (passA.length !== passB.length || !crypto.timingSafeEqual(passA, passB)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      let adminUser = db
        .prepare(
          'SELECT user_id, name, email, phone, role, created_at FROM users WHERE email = ?'
        )
        .get(envEmail) as User | undefined;

      if (!adminUser) {
        const resInsert = db
          .prepare(
            'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)'
          )
          .run(
            'Platform Administrator',
            envEmail,
            '+91 90000 00000',
            hashPassword(envPass),
            'admin'
          );
        adminUser = db
          .prepare(
            'SELECT user_id, name, email, phone, role, created_at FROM users WHERE user_id = ?'
          )
          .get(Number(resInsert.lastInsertRowid)) as unknown as User;
      }

      const token = signSessionToken(adminUser.user_id, 'admin');
      setSessionCookie(res, token);
      res.json({ user: adminUser, token });
      return;
    }

    const row = db
      .prepare(
        'SELECT user_id, name, email, phone, password_hash, role, created_at FROM users WHERE email = ?'
      )
      .get(cleanEmail) as (User & { password_hash: string }) | undefined;

    if (!row || !verifyPassword(String(password), row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const user: User = {
      user_id: row.user_id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      created_at: row.created_at,
    };

    const token = signSessionToken(user.user_id, user.role);
    setSessionCookie(res, token);
    res.json({ user, token });
  });

  router.post('/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // Update Customer/User Profile
  router.put('/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const authUser = req.authUser!;
    const { name, phone } = req.body || {};
    if (!name || String(name).trim().length < 2) {
      res.status(400).json({ error: 'Name must be at least 2 characters.' });
      return;
    }
    const phoneDigits = String(phone || '').replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      res.status(400).json({ error: 'Enter a valid 10 to 15 digit phone number.' });
      return;
    }

    const db = getDb();
    db.prepare('UPDATE users SET name = ?, phone = ? WHERE user_id = ?').run(
      String(name).trim(),
      String(phone).trim(),
      authUser.user_id
    );

    const updated = db
      .prepare(
        'SELECT user_id, name, email, phone, role, created_at FROM users WHERE user_id = ?'
      )
      .get(authUser.user_id) as unknown as User;

    res.json({ user: updated });
  });

  // Public Catalog Endpoints
  router.get('/categories', (_req, res) => {
    const db = getDb();
    const rows = db
      .prepare(
        `
        SELECT
          c.category_id,
          c.category_name,
          c.description,
          COUNT(p.product_id) AS product_count
        FROM categories c
        LEFT JOIN products p ON c.category_id = p.category_id
        GROUP BY c.category_id
        ORDER BY c.category_id ASC
        `
      )
      .all() as unknown as Array<Category & { product_count: number }>;
    res.json({ categories: rows });
  });

  router.get('/suppliers', (_req, res) => {
    const db = getDb();
    const rows = db
      .prepare(
        `
        SELECT
          s.supplier_id,
          s.supplier_name,
          s.phone,
          s.email,
          s.address,
          s.city,
          COUNT(sp.id) AS offered_products_count
        FROM suppliers s
        LEFT JOIN supplier_products sp ON s.supplier_id = sp.supplier_id
        GROUP BY s.supplier_id
        ORDER BY s.supplier_id ASC
        `
      )
      .all() as unknown as Array<Supplier & { offered_products_count: number }>;
    res.json({ suppliers: rows });
  });

  router.get('/products', (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const brand = typeof req.query.brand === 'string' ? req.query.brand : undefined;
    const catParam = req.query.categoryId ? Number(req.query.categoryId) : undefined;
    const products = hydrateProducts(search, catParam, brand);

    const db = getDb();
    const brandRows = db
      .prepare('SELECT DISTINCT brand FROM products ORDER BY brand ASC')
      .all() as Array<{ brand: string }>;

    res.json({
      products,
      brands: brandRows.map((b) => b.brand),
    });
  });

  router.get('/products/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const all = hydrateProducts();
    const product = all.find((p) => p.product_id === id);
    if (!product) {
      res.status(404).json({ error: 'Construction material not found.' });
      return;
    }
    res.json({ product });
  });

  // Customer Bookings & Delivery Tracking
  router.get('/bookings', requireAuth, (req: AuthenticatedRequest, res) => {
    const authUser = req.authUser!;
    const bookings =
      authUser.role === 'admin'
        ? hydrateBookings('', [])
        : hydrateBookings('WHERE b.user_id = ?', [authUser.user_id]);
    res.json({ bookings });
  });

  router.post('/bookings', requireAuth, (req: AuthenticatedRequest, res) => {
    const authUser = req.authUser!;
    const body = req.body || {};
    const productId = Number(body.productId);
    const supplierId = Number(body.supplierId);
    const quantity = Number(body.quantity);
    const customerName = String(body.customerName || '').trim();
    const customerPhone = String(body.customerPhone || '').trim();
    const deliveryAddress = String(body.deliveryAddress || '').trim();
    const expectedDeliveryDate = String(body.expectedDeliveryDate || '').trim();

    const errors = validateBookingInput({
      productId,
      supplierId,
      quantity,
      customerName,
      customerPhone,
      deliveryAddress,
      expectedDeliveryDate,
    });
    if (Object.keys(errors).length > 0) {
      res.status(400).json({ error: Object.values(errors)[0], fieldErrors: errors });
      return;
    }

    const db = getDb();
    // Server-side price & availability lookup
    const offer = db
      .prepare(
        `
        SELECT sp.price, sp.availability
        FROM supplier_products sp
        JOIN products p ON sp.product_id = p.product_id
        JOIN suppliers s ON sp.supplier_id = s.supplier_id
        WHERE sp.product_id = ? AND sp.supplier_id = ?
        `
      )
      .get(productId, supplierId) as
      | { price: number; availability: string }
      | undefined;

    if (!offer) {
      res.status(404).json({
        error: 'The selected supplier does not offer this construction material.',
      });
      return;
    }
    if (offer.availability === 'Out of Stock') {
      res.status(400).json({
        error: 'This supplier currently marks this material as Out of Stock. Choose another supplier.',
      });
      return;
    }

    const totals = calculateOrderTotals(offer.price, quantity);
    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const bookingCode = `BC-2026-${Date.now().toString().slice(-4)}${suffix}`;

    db.exec('BEGIN IMMEDIATE');
    try {
      const bookingRes = db
        .prepare(
          `
          INSERT INTO bookings (
            booking_code, user_id, supplier_id, customer_name, customer_phone,
            total_amount, delivery_address, expected_delivery_date, booking_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Booking Placed')
          `
        )
        .run(
          bookingCode,
          authUser.user_id,
          supplierId,
          customerName,
          customerPhone,
          totals.totalAmount,
          deliveryAddress,
          expectedDeliveryDate
        );

      const bookingId = Number(bookingRes.lastInsertRowid);

      db.prepare(
        `
        INSERT INTO booking_items (booking_id, product_id, quantity, unit_price, subtotal)
        VALUES (?, ?, ?, ?, ?)
        `
      ).run(bookingId, productId, totals.quantity, totals.unitPrice, totals.subtotal);

      db.prepare(
        `
        INSERT INTO deliveries (booking_id, delivery_status, notes)
        VALUES (?, 'Booking Placed', 'Order received and awaiting supplier confirmation.')
        `
      ).run(bookingId);

      db.exec('COMMIT');

      const [created] = hydrateBookings('WHERE b.booking_id = ?', [bookingId]);
      res.status(201).json({ booking: created });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  router.patch('/bookings/:id/cancel', requireAuth, (req: AuthenticatedRequest, res) => {
    const authUser = req.authUser!;
    const bookingId = Number(req.params.id);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      res.status(400).json({ error: 'Invalid booking ID.' });
      return;
    }

    const db = getDb();
    const existing = db
      .prepare('SELECT booking_id, user_id, booking_status FROM bookings WHERE booking_id = ?')
      .get(bookingId) as
      | { booking_id: number; user_id: number; booking_status: DeliveryStatus }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (authUser.role !== 'admin' && existing.user_id !== authUser.user_id) {
      res.status(403).json({ error: 'You do not have permission to cancel this booking.' });
      return;
    }
    if (!canCustomerCancel(existing.booking_status)) {
      res.status(400).json({
        error: `Cannot cancel a booking once it is "${existing.booking_status}".`,
      });
      return;
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare("UPDATE bookings SET booking_status = 'Cancelled' WHERE booking_id = ?").run(
        bookingId
      );
      db.prepare(
        `
        UPDATE deliveries
        SET delivery_status = 'Cancelled',
            notes = 'Cancelled by customer prior to dispatch.',
            updated_at = datetime('now')
        WHERE booking_id = ?
        `
      ).run(bookingId);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const [updated] = hydrateBookings('WHERE b.booking_id = ?', [bookingId]);
    res.json({ booking: updated });
  });

  // ============================================================================
  // ADMINISTRATOR ROUTES (Strictly protected by requireAdmin)
  // ============================================================================
  router.get('/admin/stats', requireAdmin, (_req, res) => {
    const db = getDb();
    const customers = (
      db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'customer'").get() as {
        cnt: number;
      }
    ).cnt;
    const materials = (db.prepare('SELECT COUNT(*) AS cnt FROM products').get() as { cnt: number })
      .cnt;
    const suppliers = (db.prepare('SELECT COUNT(*) AS cnt FROM suppliers').get() as { cnt: number })
      .cnt;
    const totalBookings = (
      db.prepare('SELECT COUNT(*) AS cnt FROM bookings').get() as { cnt: number }
    ).cnt;
    const pendingBookings = (
      db
        .prepare(
          "SELECT COUNT(*) AS cnt FROM bookings WHERE booking_status NOT IN ('Delivered', 'Cancelled')"
        )
        .get() as { cnt: number }
    ).cnt;
    const deliveredOrders = (
      db
        .prepare("SELECT COUNT(*) AS cnt FROM bookings WHERE booking_status = 'Delivered'")
        .get() as { cnt: number }
    ).cnt;
    const cancelledOrders = (
      db
        .prepare("SELECT COUNT(*) AS cnt FROM bookings WHERE booking_status = 'Cancelled'")
        .get() as { cnt: number }
    ).cnt;
    const totalValueRow = db
      .prepare(
        "SELECT COALESCE(SUM(total_amount), 0) AS total FROM bookings WHERE booking_status != 'Cancelled'"
      )
      .get() as { total: number };

    const bookingsByStatus = db
      .prepare(
        'SELECT booking_status AS status, COUNT(*) AS count FROM bookings GROUP BY booking_status'
      )
      .all() as Array<{ status: string; count: number }>;

    const materialsByCategory = db
      .prepare(
        `
        SELECT c.category_name, COUNT(p.product_id) AS count
        FROM categories c
        LEFT JOIN products p ON c.category_id = p.category_id
        GROUP BY c.category_id
        ORDER BY count DESC, c.category_name ASC
        `
      )
      .all() as Array<{ category_name: string; count: number }>;

    const stats: AdminStats = {
      total_customers: customers,
      total_materials: materials,
      total_suppliers: suppliers,
      total_bookings: totalBookings,
      pending_bookings: pendingBookings,
      delivered_orders: deliveredOrders,
      cancelled_orders: cancelledOrders,
      total_booking_value: totalValueRow.total,
      bookings_by_status: bookingsByStatus,
      materials_by_category: materialsByCategory,
    };

    res.json({ stats });
  });

  router.get('/admin/customers', requireAdmin, (_req, res) => {
    const db = getDb();
    const customers = db
      .prepare(
        `
        SELECT
          u.user_id,
          u.name,
          u.email,
          u.phone,
          u.role,
          u.created_at,
          COUNT(b.booking_id) AS booking_count,
          COALESCE(SUM(CASE WHEN b.booking_status != 'Cancelled' THEN b.total_amount ELSE 0 END), 0) AS total_spent
        FROM users u
        LEFT JOIN bookings b ON u.user_id = b.user_id
        WHERE u.role = 'customer'
        GROUP BY u.user_id
        ORDER BY u.user_id DESC
        `
      )
      .all();
    res.json({ customers });
  });

  // Admin: Product CRUD
  router.post('/admin/products', requireAdmin, (req, res) => {
    const {
      product_name,
      category_id,
      brand,
      description,
      image,
      unit,
      initial_supplier_id,
      initial_price,
      initial_availability,
    } = req.body || {};

    if (!product_name || !brand || !unit || !category_id) {
      res.status(400).json({ error: 'Product name, category, brand, and unit are required.' });
      return;
    }

    const db = getDb();
    const cat = db
      .prepare('SELECT category_id FROM categories WHERE category_id = ?')
      .get(Number(category_id)) as { category_id: number } | undefined;
    if (!cat) {
      res.status(400).json({ error: 'Invalid category selected.' });
      return;
    }

    const safeImage =
      typeof image === 'string' &&
      (image.startsWith('/src/assets/images/') || image.startsWith('svg:'))
        ? image
        : 'svg:material';

    db.exec('BEGIN IMMEDIATE');
    try {
      const inserted = db
        .prepare(
          'INSERT INTO products (product_name, category_id, brand, description, image, unit) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(
          String(product_name).trim(),
          cat.category_id,
          String(brand).trim(),
          String(description || '').trim() || 'Standard specification construction material.',
          safeImage,
          String(unit).trim()
        );
      const productId = Number(inserted.lastInsertRowid);

      if (initial_supplier_id && Number(initial_price) > 0) {
        const avail = isValidAvailability(String(initial_availability || 'In Stock'))
          ? String(initial_availability)
          : 'In Stock';
        db.prepare(
          'INSERT INTO supplier_products (supplier_id, product_id, price, availability) VALUES (?, ?, ?, ?)'
        ).run(Number(initial_supplier_id), productId, Number(initial_price), avail);
      }
      db.exec('COMMIT');

      const created = hydrateProducts().find((p) => p.product_id === productId);
      res.status(201).json({ product: created });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  router.put('/admin/products/:id', requireAdmin, (req, res) => {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const { product_name, category_id, brand, description, unit } = req.body || {};
    if (!product_name || !brand || !unit || !category_id) {
      res.status(400).json({ error: 'Product name, category, brand, and unit are required.' });
      return;
    }

    const db = getDb();
    const info = db
      .prepare(
        'UPDATE products SET product_name = ?, category_id = ?, brand = ?, description = ?, unit = ? WHERE product_id = ?'
      )
      .run(
        String(product_name).trim(),
        Number(category_id),
        String(brand).trim(),
        String(description || '').trim(),
        String(unit).trim(),
        productId
      );

    if (info.changes === 0) {
      res.status(404).json({ error: 'Material not found.' });
      return;
    }
    const updated = hydrateProducts().find((p) => p.product_id === productId);
    res.json({ product: updated });
  });

  router.delete('/admin/products/:id', requireAdmin, (req, res) => {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    const db = getDb();
    const bookedRef = db
      .prepare('SELECT COUNT(*) AS cnt FROM booking_items WHERE product_id = ?')
      .get(productId) as { cnt: number };

    if (bookedRef.cnt > 0) {
      res.status(409).json({
        error:
          'Cannot delete a material that has existing customer booking records. Mark its supplier offers as Out of Stock instead.',
      });
      return;
    }

    const info = db.prepare('DELETE FROM products WHERE product_id = ?').run(productId);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Material not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Admin: Supplier CRUD
  router.post('/admin/suppliers', requireAdmin, (req, res) => {
    const { supplier_name, phone, email, address, city } = req.body || {};
    if (!supplier_name || !phone || !email || !address || !city) {
      res.status(400).json({ error: 'All supplier fields are required.' });
      return;
    }
    const db = getDb();
    const info = db
      .prepare(
        'INSERT INTO suppliers (supplier_name, phone, email, address, city) VALUES (?, ?, ?, ?, ?)'
      )
      .run(
        String(supplier_name).trim(),
        String(phone).trim(),
        String(email).trim(),
        String(address).trim(),
        String(city).trim()
      );
    const supplier = db
      .prepare('SELECT * FROM suppliers WHERE supplier_id = ?')
      .get(Number(info.lastInsertRowid)) as unknown as Supplier;
    res.status(201).json({ supplier });
  });

  router.put('/admin/suppliers/:id', requireAdmin, (req, res) => {
    const supplierId = Number(req.params.id);
    const { supplier_name, phone, email, address, city } = req.body || {};
    if (!Number.isInteger(supplierId) || supplierId <= 0) {
      res.status(400).json({ error: 'Invalid supplier ID.' });
      return;
    }
    if (!supplier_name || !phone || !email || !address || !city) {
      res.status(400).json({ error: 'All supplier fields are required.' });
      return;
    }
    const db = getDb();
    const info = db
      .prepare(
        'UPDATE suppliers SET supplier_name = ?, phone = ?, email = ?, address = ?, city = ? WHERE supplier_id = ?'
      )
      .run(
        String(supplier_name).trim(),
        String(phone).trim(),
        String(email).trim(),
        String(address).trim(),
        String(city).trim(),
        supplierId
      );
    if (info.changes === 0) {
      res.status(404).json({ error: 'Supplier not found.' });
      return;
    }
    const supplier = db
      .prepare('SELECT * FROM suppliers WHERE supplier_id = ?')
      .get(supplierId) as unknown as Supplier;
    res.json({ supplier });
  });

  router.delete('/admin/suppliers/:id', requireAdmin, (req, res) => {
    const supplierId = Number(req.params.id);
    if (!Number.isInteger(supplierId) || supplierId <= 0) {
      res.status(400).json({ error: 'Invalid supplier ID.' });
      return;
    }
    const db = getDb();
    const bookedRef = db
      .prepare('SELECT COUNT(*) AS cnt FROM bookings WHERE supplier_id = ?')
      .get(supplierId) as { cnt: number };

    if (bookedRef.cnt > 0) {
      res.status(409).json({
        error: 'Cannot delete a supplier with existing booking records.',
      });
      return;
    }
    const info = db.prepare('DELETE FROM suppliers WHERE supplier_id = ?').run(supplierId);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Supplier not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Admin: Upsert / Update Supplier Product Pricing
  router.post('/admin/offers', requireAdmin, (req, res) => {
    const supplierId = Number(req.body?.supplier_id);
    const productId = Number(req.body?.product_id);
    const price = Number(req.body?.price);
    const availability = String(req.body?.availability || 'In Stock');

    if (!Number.isInteger(supplierId) || !Number.isInteger(productId) || !Number.isFinite(price) || price <= 0) {
      res.status(400).json({ error: 'Valid supplier, product, and positive price are required.' });
      return;
    }
    if (!isValidAvailability(availability)) {
      res.status(400).json({ error: 'Invalid availability status.' });
      return;
    }

    const db = getDb();
    db.prepare(
      `
      INSERT INTO supplier_products (supplier_id, product_id, price, availability)
      VALUES (?, ?, ?, ?)
      ON CONFLICT (supplier_id, product_id)
      DO UPDATE SET price = excluded.price, availability = excluded.availability
      `
    ).run(supplierId, productId, price, availability);

    const product = hydrateProducts().find((p) => p.product_id === productId);
    res.json({ product });
  });

  router.delete('/admin/offers/:id', requireAdmin, (req, res) => {
    const offerId = Number(req.params.id);
    if (!Number.isInteger(offerId) || offerId <= 0) {
      res.status(400).json({ error: 'Invalid offer ID.' });
      return;
    }
    const db = getDb();
    const info = db.prepare('DELETE FROM supplier_products WHERE id = ?').run(offerId);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Supplier price offer not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Admin: Update Booking & Delivery Status
  router.patch('/admin/bookings/:id/status', requireAdmin, (req, res) => {
    const bookingId = Number(req.params.id);
    const nextStatus = String(req.body?.status || '');
    const notes = String(req.body?.notes || '').trim();

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      res.status(400).json({ error: 'Invalid booking ID.' });
      return;
    }
    if (!isValidDeliveryStatus(nextStatus)) {
      res.status(400).json({ error: 'Invalid delivery status selected.' });
      return;
    }

    const db = getDb();
    const existing = db
      .prepare('SELECT booking_id, booking_status FROM bookings WHERE booking_id = ?')
      .get(bookingId) as { booking_id: number; booking_status: DeliveryStatus } | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }

    if (!canTransitionDeliveryStatus(existing.booking_status, nextStatus)) {
      res.status(400).json({
        error: `Cannot move status backward or modify a ${existing.booking_status} order to ${nextStatus}.`,
      });
      return;
    }

    const defaultNotesByStatus: Record<DeliveryStatus, string> = {
      'Booking Placed': 'Order received and awaiting supplier confirmation.',
      'Booking Confirmed': 'Supplier yard confirmed stock and dispatch schedule.',
      'Materials Prepared': 'Materials stacked, verified, and staged for loading.',
      'Out for Delivery': 'Dispatched from supplier yard and en route to delivery address.',
      Delivered: 'Delivered to site and signed off.',
      Cancelled: 'Booking cancelled by administrator.',
    };
    const effectiveNotes = notes || defaultNotesByStatus[nextStatus as DeliveryStatus];

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('UPDATE bookings SET booking_status = ? WHERE booking_id = ?').run(
        nextStatus,
        bookingId
      );
      db.prepare(
        `
        UPDATE deliveries
        SET delivery_status = ?,
            notes = ?,
            updated_at = datetime('now')
        WHERE booking_id = ?
        `
      ).run(nextStatus, effectiveNotes, bookingId);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const [updated] = hydrateBookings('WHERE b.booking_id = ?', [bookingId]);
    res.json({ booking: updated });
  });

  return router;
}
