import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const INSTANCE_DIR = path.resolve(process.cwd(), 'instance');
const DB_PATH = path.join(INSTANCE_DIR, 'construction.db');

let dbInstance: DatabaseSync | null = null;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  if (!fs.existsSync(INSTANCE_DIR)) {
    fs.mkdirSync(INSTANCE_DIR, { recursive: true });
  }

  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  initSchema(db);
  seedDatabase(db);

  dbInstance = db;
  return db;
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      user_id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      supplier_id INTEGER PRIMARY KEY AUTOINCREMENT,
      supplier_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      category_id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      product_id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_name TEXT NOT NULL,
      category_id INTEGER NOT NULL,
      brand TEXT NOT NULL,
      description TEXT NOT NULL,
      image TEXT NOT NULL,
      unit TEXT NOT NULL,
      FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS supplier_products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      supplier_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      price REAL NOT NULL CHECK (price >= 0),
      availability TEXT NOT NULL DEFAULT 'In Stock' CHECK (availability IN ('In Stock', 'Limited Stock', 'Out of Stock')),
      UNIQUE (supplier_id, product_id),
      FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bookings (
      booking_id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_code TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      supplier_id INTEGER NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      booking_date TEXT NOT NULL DEFAULT (datetime('now')),
      total_amount REAL NOT NULL CHECK (total_amount >= 0),
      delivery_address TEXT NOT NULL,
      expected_delivery_date TEXT NOT NULL,
      booking_status TEXT NOT NULL DEFAULT 'Booking Placed' CHECK (
        booking_status IN (
          'Booking Placed',
          'Booking Confirmed',
          'Materials Prepared',
          'Out for Delivery',
          'Delivered',
          'Cancelled'
        )
      ),
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
      FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS booking_items (
      item_id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price REAL NOT NULL CHECK (unit_price >= 0),
      subtotal REAL NOT NULL CHECK (subtotal >= 0),
      FOREIGN KEY (booking_id) REFERENCES bookings(booking_id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS deliveries (
      delivery_id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL UNIQUE,
      delivery_status TEXT NOT NULL DEFAULT 'Booking Placed' CHECK (
        delivery_status IN (
          'Booking Placed',
          'Booking Confirmed',
          'Materials Prepared',
          'Out for Delivery',
          'Delivered',
          'Cancelled'
        )
      ),
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (booking_id) REFERENCES bookings(booking_id) ON DELETE CASCADE
    );
  `);
}

function seedDatabase(db: DatabaseSync): void {
  const catCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM categories').get() as { cnt: number };
  if (catCountRow.cnt > 0) return;

  db.exec('BEGIN IMMEDIATE');
  try {
    const insertCat = db.prepare(
      'INSERT INTO categories (category_name, description) VALUES (?, ?)'
    );
    const categories: Array<[string, string]> = [
      ['Cement', 'OPC 43/53, PPC, and composite structural cement bags for foundations and slabs.'],
      ['Steel and TMT Bars', 'Fe 500D and Fe 550D thermo-mechanically treated reinforcement bars.'],
      ['Bricks', 'Kiln-fired terracotta clay bricks, fly-ash bricks, and AAC lightweight blocks.'],
      ['Sand', 'Graded river sand and plastering sand washed for mortar consistency.'],
      ['M-Sand', 'Manufactured concrete sand and plastering M-Sand meeting IS 383 Zone II.'],
      ['Aggregates', 'Crushed granite coarse aggregates in 10mm, 20mm, and 40mm gradations.'],
      ['Tiles', 'Double-charged vitrified floor tiles and ceramic wall tiles for interiors.'],
      ['Paints', 'Weatherproof exterior emulsions, washable interior emulsions, and primers.'],
      ['Plumbing Materials', 'CPVC, UPVC, and SWR drainage pipes with brass and polymer fittings.'],
      ['Electrical Materials', 'Flame-retardant copper house wires, modular switches, and MCB boards.'],
      ['Roofing Materials', 'Galvalume corrugated roofing sheets, ridges, and waterproofing membranes.'],
      ['Construction Tools', 'Spirit levels, masonry trowels, steel cutting blades, and safety gear.'],
    ];
    for (const [name, desc] of categories) {
      insertCat.run(name, desc);
    }

    const catMap = new Map<string, number>();
    const catRows = db.prepare('SELECT category_id, category_name FROM categories').all() as Array<{
      category_id: number;
      category_name: string;
    }>;
    for (const row of catRows) {
      catMap.set(row.category_name, row.category_id);
    }

    const insertSupplier = db.prepare(
      'INSERT INTO suppliers (supplier_name, phone, email, address, city) VALUES (?, ?, ?, ?, ?)'
    );
    const suppliers: Array<[string, string, string, string, string]> = [
      [
        'Sri Sai BuildMart',
        '+91 98450 11220',
        'orders@srisaibuildmart.demo',
        'Plot 18, Peenya Industrial Estate Phase II',
        'Bengaluru',
      ],
      [
        'Deccan Infra Depot',
        '+91 98451 33440',
        'dispatch@deccaninfra.demo',
        '44 Mysore Road Timber Yard Layout',
        'Bengaluru',
      ],
      [
        'Metro Hardware & Traders',
        '+91 98452 55660',
        'sales@metrotraders.demo',
        '89 Whitefield Main Road, Mahadevapura',
        'Bengaluru',
      ],
      [
        'Kaveri Construction Supply',
        '+91 98453 77880',
        'supply@kavericons.demo',
        '112 Ring Road Industrial Suburb',
        'Mysuru',
      ],
      [
        'Apex Steel & Cement Yard',
        '+91 98454 99001',
        'desk@apexyard.demo',
        '7B Hebbal Outer Ring Road',
        'Bengaluru',
      ],
      [
        'Nandi Aggregates & Masonry',
        '+91 98455 22334',
        'logistics@nandiaggregates.demo',
        '24 Doddaballapur Highway Yard',
        'Bengaluru',
      ],
    ];
    for (const sup of suppliers) {
      insertSupplier.run(...sup);
    }

    const supMap = new Map<string, number>();
    const supRows = db.prepare('SELECT supplier_id, supplier_name FROM suppliers').all() as Array<{
      supplier_id: number;
      supplier_name: string;
    }>;
    for (const row of supRows) {
      supMap.set(row.supplier_name, row.supplier_id);
    }

    const imgCement = '/src/assets/images/material_cement_bags_1796405290218.jpg';
    const imgSteel = '/src/assets/images/material_steel_tmt_1796405291148.jpg';
    const imgBricks = '/src/assets/images/material_red_bricks_1796405291048.jpg';
    const imgSand = '/src/assets/images/material_aggregates_sand_1796405292236.jpg';
    const imgTiles = '/src/assets/images/material_tiles_paints_1796405292256.jpg';

    const insertProduct = db.prepare(
      'INSERT INTO products (product_name, category_id, brand, description, image, unit) VALUES (?, ?, ?, ?, ?, ?)'
    );

    const products: Array<[string, string, string, string, string, string]> = [
      [
        'UltraTech OPC 53 Grade Cement',
        'Cement',
        'UltraTech',
        'High-strength Ordinary Portland Cement engineered for RCC slabs, columns, and heavy structural foundations (50 kg bag).',
        imgCement,
        '50 kg bag',
      ],
      [
        'ACC Suraksha Power PPC Cement',
        'Cement',
        'ACC',
        'Pozzolana Portland Cement offering crack resistance, dense concrete matrix, and long-term durability (50 kg bag).',
        imgCement,
        '50 kg bag',
      ],
      [
        'Ambuja Plus Roof Special Cement',
        'Cement',
        'Ambuja',
        'Moisture-resistant blended cement designed for watertight roofing slabs and masonry plastering (50 kg bag).',
        imgCement,
        '50 kg bag',
      ],
      [
        'JSW Neosteel Fe 550D TMT Bar (12mm)',
        'Steel and TMT Bars',
        'JSW Steel',
        'High-ductility earthquake-resistant 12mm ribbed reinforcement bar with superior weldability and bend strength.',
        imgSteel,
        '12m bar (10.7 kg)',
      ],
      [
        'Tata Tiscon 550SD TMT Rebar (16mm)',
        'Steel and TMT Bars',
        'Tata Tiscon',
        'Super-ductile 16mm primary structural steel bar ideal for load-bearing beams and multi-storey columns.',
        imgSteel,
        '12m bar (18.9 kg)',
      ],
      [
        'Wire-Cut Terracotta Red Clay Bricks',
        'Bricks',
        'Bharath Kilns',
        'Uniformly fired class-A red clay bricks with crisp edges and low water absorption for load-bearing walls.',
        imgBricks,
        '1,000 bricks',
      ],
      [
        'Aerocon AAC Lightweight Blocks (600x200x150mm)',
        'Bricks',
        'HIL Aerocon',
        'Autoclaved Aerated Concrete masonry blocks providing thermal insulation and faster wall construction.',
        imgBricks,
        '100 blocks',
      ],
      [
        'Washed Natural River Sand (Fine Grade)',
        'Sand',
        'Cauvery Basin',
        'Silt-free screened river sand suited for smooth interior wall plastering and finishing mortar.',
        imgSand,
        'Metric Ton',
      ],
      [
        'Double-Washed Concrete M-Sand (Zone II)',
        'M-Sand',
        'Nandi Crushers',
        'Cubical crushed granite manufactured sand conforming to IS 383 Zone II for high-strength concrete mixes.',
        imgSand,
        'Metric Ton',
      ],
      [
        '20mm Graded Crushed Granite Aggregates',
        'Aggregates',
        'Nandi Crushers',
        'Angular, dust-screened 20mm coarse stone jelly for structural concrete slabs, footings, and beams.',
        imgSand,
        'Metric Ton',
      ],
      [
        'Kajaria Eternity Matte Vitrified Floor Tiles (600x600mm)',
        'Tiles',
        'Kajaria',
        'Scratch-resistant double-charged vitrified porcelain floor tiles in architectural stone grey finish (4 tiles/box).',
        imgTiles,
        'Box (1.44 sq.m)',
      ],
      [
        'Asian Paints Apex Ultima Weatherproof Exterior (20L)',
        'Paints',
        'Asian Paints',
        'High-durability exterior acrylic emulsion with dirt-pickup resistance and UV protection.',
        imgTiles,
        '20L Drum',
      ],
      [
        'Ashirvad FlowGuard Plus CPVC Pipe (1 inch, 3m)',
        'Plumbing Materials',
        'Ashirvad',
        'Hot and cold potable water CPVC SDR 11 pipe resistant to scaling and high pressure.',
        imgTiles,
        '3m Length',
      ],
      [
        'Polycab FlameGuard FRLS Copper Wire (1.5 sq.mm, 90m)',
        'Electrical Materials',
        'Polycab',
        '99.97% pure electrolytic annealed copper conductor with flame-retardant low-smoke PVC insulation.',
        'svg:electrical',
        '90m Coil',
      ],
      [
        'Tata BlueScope Colorbond Roofing Sheet (0.5mm, 10ft)',
        'Roofing Materials',
        'Tata BlueScope',
        'Zinc-aluminium alloy coated trapezoidal corrugated steel sheet engineered for industrial and residential roofs.',
        'svg:roofing',
        'Sheet (10ft x 3.5ft)',
      ],
      [
        'Stanley FatMax Masonry & Site Level Kit',
        'Construction Tools',
        'Stanley',
        'Heavy-duty 600mm box spirit level, steel measuring tape (8m), claw hammer, and forged brick trowel.',
        imgTiles,
        'Kit (4 pcs)',
      ],
    ];

    for (const prod of products) {
      const catId = catMap.get(prod[1]);
      if (!catId) throw new Error(`Missing category: ${prod[1]}`);
      insertProduct.run(prod[0], catId, prod[2], prod[3], prod[4], prod[5]);
    }

    const prodMap = new Map<string, number>();
    const prodRows = db.prepare('SELECT product_id, product_name FROM products').all() as Array<{
      product_id: number;
      product_name: string;
    }>;
    for (const row of prodRows) {
      prodMap.set(row.product_name, row.product_id);
    }

    const insertOffer = db.prepare(
      'INSERT INTO supplier_products (supplier_id, product_id, price, availability) VALUES (?, ?, ?, ?)'
    );

    const offers: Array<[string, string, number, 'In Stock' | 'Limited Stock' | 'Out of Stock']> = [
      // UltraTech Cement — matches prompt example (₹380, ₹390, ₹375)
      ['Sri Sai BuildMart', 'UltraTech OPC 53 Grade Cement', 380, 'In Stock'],
      ['Deccan Infra Depot', 'UltraTech OPC 53 Grade Cement', 390, 'In Stock'],
      ['Metro Hardware & Traders', 'UltraTech OPC 53 Grade Cement', 375, 'In Stock'],
      ['Apex Steel & Cement Yard', 'UltraTech OPC 53 Grade Cement', 384, 'Limited Stock'],

      // ACC Cement
      ['Sri Sai BuildMart', 'ACC Suraksha Power PPC Cement', 368, 'In Stock'],
      ['Deccan Infra Depot', 'ACC Suraksha Power PPC Cement', 362, 'In Stock'],
      ['Kaveri Construction Supply', 'ACC Suraksha Power PPC Cement', 374, 'In Stock'],

      // Ambuja Cement
      ['Metro Hardware & Traders', 'Ambuja Plus Roof Special Cement', 372, 'In Stock'],
      ['Apex Steel & Cement Yard', 'Ambuja Plus Roof Special Cement', 365, 'In Stock'],
      ['Deccan Infra Depot', 'Ambuja Plus Roof Special Cement', 379, 'Limited Stock'],

      // Steel TMT 12mm
      ['Apex Steel & Cement Yard', 'JSW Neosteel Fe 550D TMT Bar (12mm)', 645, 'In Stock'],
      ['Sri Sai BuildMart', 'JSW Neosteel Fe 550D TMT Bar (12mm)', 660, 'In Stock'],
      ['Deccan Infra Depot', 'JSW Neosteel Fe 550D TMT Bar (12mm)', 652, 'In Stock'],
      ['Kaveri Construction Supply', 'JSW Neosteel Fe 550D TMT Bar (12mm)', 670, 'Out of Stock'],

      // Steel TMT 16mm
      ['Apex Steel & Cement Yard', 'Tata Tiscon 550SD TMT Rebar (16mm)', 1180, 'In Stock'],
      ['Metro Hardware & Traders', 'Tata Tiscon 550SD TMT Rebar (16mm)', 1210, 'In Stock'],
      ['Sri Sai BuildMart', 'Tata Tiscon 550SD TMT Rebar (16mm)', 1195, 'Limited Stock'],

      // Red Clay Bricks
      ['Nandi Aggregates & Masonry', 'Wire-Cut Terracotta Red Clay Bricks', 8400, 'In Stock'],
      ['Deccan Infra Depot', 'Wire-Cut Terracotta Red Clay Bricks', 8750, 'In Stock'],
      ['Kaveri Construction Supply', 'Wire-Cut Terracotta Red Clay Bricks', 8250, 'In Stock'],

      // AAC Blocks
      ['Sri Sai BuildMart', 'Aerocon AAC Lightweight Blocks (600x200x150mm)', 5900, 'In Stock'],
      ['Metro Hardware & Traders', 'Aerocon AAC Lightweight Blocks (600x200x150mm)', 6150, 'In Stock'],
      ['Nandi Aggregates & Masonry', 'Aerocon AAC Lightweight Blocks (600x200x150mm)', 5820, 'Limited Stock'],

      // River Sand
      ['Nandi Aggregates & Masonry', 'Washed Natural River Sand (Fine Grade)', 1850, 'In Stock'],
      ['Kaveri Construction Supply', 'Washed Natural River Sand (Fine Grade)', 1790, 'In Stock'],
      ['Deccan Infra Depot', 'Washed Natural River Sand (Fine Grade)', 1920, 'Limited Stock'],

      // M-Sand
      ['Nandi Aggregates & Masonry', 'Double-Washed Concrete M-Sand (Zone II)', 1120, 'In Stock'],
      ['Sri Sai BuildMart', 'Double-Washed Concrete M-Sand (Zone II)', 1180, 'In Stock'],
      ['Apex Steel & Cement Yard', 'Double-Washed Concrete M-Sand (Zone II)', 1150, 'In Stock'],

      // Aggregates
      ['Nandi Aggregates & Masonry', '20mm Graded Crushed Granite Aggregates', 940, 'In Stock'],
      ['Deccan Infra Depot', '20mm Graded Crushed Granite Aggregates', 985, 'In Stock'],
      ['Kaveri Construction Supply', '20mm Graded Crushed Granite Aggregates', 960, 'In Stock'],

      // Tiles
      ['Metro Hardware & Traders', 'Kajaria Eternity Matte Vitrified Floor Tiles (600x600mm)', 1280, 'In Stock'],
      ['Sri Sai BuildMart', 'Kajaria Eternity Matte Vitrified Floor Tiles (600x600mm)', 1340, 'In Stock'],
      ['Deccan Infra Depot', 'Kajaria Eternity Matte Vitrified Floor Tiles (600x600mm)', 1310, 'Limited Stock'],

      // Paints
      ['Metro Hardware & Traders', 'Asian Paints Apex Ultima Weatherproof Exterior (20L)', 6850, 'In Stock'],
      ['Sri Sai BuildMart', 'Asian Paints Apex Ultima Weatherproof Exterior (20L)', 6990, 'In Stock'],
      ['Kaveri Construction Supply', 'Asian Paints Apex Ultima Weatherproof Exterior (20L)', 6780, 'In Stock'],

      // Plumbing
      ['Metro Hardware & Traders', 'Ashirvad FlowGuard Plus CPVC Pipe (1 inch, 3m)', 345, 'In Stock'],
      ['Sri Sai BuildMart', 'Ashirvad FlowGuard Plus CPVC Pipe (1 inch, 3m)', 360, 'In Stock'],
      ['Deccan Infra Depot', 'Ashirvad FlowGuard Plus CPVC Pipe (1 inch, 3m)', 352, 'In Stock'],

      // Electrical
      ['Metro Hardware & Traders', 'Polycab FlameGuard FRLS Copper Wire (1.5 sq.mm, 90m)', 1690, 'In Stock'],
      ['Sri Sai BuildMart', 'Polycab FlameGuard FRLS Copper Wire (1.5 sq.mm, 90m)', 1740, 'In Stock'],
      ['Apex Steel & Cement Yard', 'Polycab FlameGuard FRLS Copper Wire (1.5 sq.mm, 90m)', 1715, 'Limited Stock'],

      // Roofing
      ['Apex Steel & Cement Yard', 'Tata BlueScope Colorbond Roofing Sheet (0.5mm, 10ft)', 1420, 'In Stock'],
      ['Deccan Infra Depot', 'Tata BlueScope Colorbond Roofing Sheet (0.5mm, 10ft)', 1480, 'In Stock'],
      ['Kaveri Construction Supply', 'Tata BlueScope Colorbond Roofing Sheet (0.5mm, 10ft)', 1455, 'In Stock'],

      // Tools
      ['Metro Hardware & Traders', 'Stanley FatMax Masonry & Site Level Kit', 2450, 'In Stock'],
      ['Sri Sai BuildMart', 'Stanley FatMax Masonry & Site Level Kit', 2520, 'In Stock'],
      ['Deccan Infra Depot', 'Stanley FatMax Masonry & Site Level Kit', 2490, 'In Stock'],
    ];

    for (const [supName, prodName, price, avail] of offers) {
      const sId = supMap.get(supName);
      const pId = prodMap.get(prodName);
      if (!sId || !pId) throw new Error(`Missing mapping for ${supName} / ${prodName}`);
      insertOffer.run(sId, pId, price, avail);
    }

    // Seed sample customer records with realistic demo bookings (no admin credentials hardcoded)
    const demoCustPassHash = hashPassword('DemoCustomer2026');
    const insertUser = db.prepare(
      'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)'
    );
    const custRes = insertUser.run(
      'Arjun Deshmukh',
      'arjun.builder@example.com',
      '+91 98801 44556',
      demoCustPassHash,
      'customer'
    );
    const demoCustomerId = Number(custRes.lastInsertRowid);

    const cust2Res = insertUser.run(
      'Priya Nair',
      'priya.architect@example.com',
      '+91 98456 77889',
      demoCustPassHash,
      'customer'
    );
    const demoCustomer2Id = Number(cust2Res.lastInsertRowid);

    const insertBooking = db.prepare(`
      INSERT INTO bookings (
        booking_code, user_id, supplier_id, customer_name, customer_phone,
        booking_date, total_amount, delivery_address, expected_delivery_date, booking_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertBookingItem = db.prepare(`
      INSERT INTO booking_items (booking_id, product_id, quantity, unit_price, subtotal)
      VALUES (?, ?, ?, ?, ?)
    `);
    const insertDelivery = db.prepare(`
      INSERT INTO deliveries (booking_id, delivery_status, notes, updated_at)
      VALUES (?, ?, ?, datetime('now'))
    `);

    // Booking 1: Out for Delivery
    const sup1 = supMap.get('Metro Hardware & Traders')!;
    const prod1 = prodMap.get('UltraTech OPC 53 Grade Cement')!;
    const b1 = insertBooking.run(
      'BC-2026-1041',
      demoCustomerId,
      sup1,
      'Arjun Deshmukh',
      '+91 98801 44556',
      '2026-12-01 10:15:00',
      15000,
      'Plot 27, HSR Layout Sector 2, Bengaluru 560102',
      '2026-12-05',
      'Out for Delivery'
    );
    const b1Id = Number(b1.lastInsertRowid);
    insertBookingItem.run(b1Id, prod1, 40, 375, 15000);
    insertDelivery.run(
      b1Id,
      'Out for Delivery',
      'Dispatched from Whitefield depot on flatbed truck.'
    );

    // Booking 2: Delivered
    const sup2 = supMap.get('Apex Steel & Cement Yard')!;
    const prod2 = prodMap.get('JSW Neosteel Fe 550D TMT Bar (12mm)')!;
    const b2 = insertBooking.run(
      'BC-2026-1034',
      demoCustomerId,
      sup2,
      'Arjun Deshmukh',
      '+91 98801 44556',
      '2026-11-24 14:30:00',
      32250,
      'Plot 27, HSR Layout Sector 2, Bengaluru 560102',
      '2026-11-26',
      'Delivered'
    );
    const b2Id = Number(b2.lastInsertRowid);
    insertBookingItem.run(b2Id, prod2, 50, 645, 32250);
    insertDelivery.run(
      b2Id,
      'Delivered',
      'Signed off at site gate by site supervisor.'
    );

    // Booking 3: Booking Confirmed (second customer)
    const sup3 = supMap.get('Nandi Aggregates & Masonry')!;
    const prod3 = prodMap.get('Double-Washed Concrete M-Sand (Zone II)')!;
    const b3 = insertBooking.run(
      'BC-2026-1044',
      demoCustomer2Id,
      sup3,
      'Priya Nair',
      '+91 98456 77889',
      '2026-12-03 09:40:00',
      11200,
      'Site 14, Malleswaram West 11th Cross, Bengaluru 560055',
      '2026-12-07',
      'Booking Confirmed'
    );
    const b3Id = Number(b3.lastInsertRowid);
    insertBookingItem.run(b3Id, prod3, 10, 1120, 11200);
    insertDelivery.run(
      b3Id,
      'Booking Confirmed',
      'Supplier confirmed tipper truck slot.'
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
