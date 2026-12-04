import os
import sqlite3
import uuid
from datetime import datetime
from functools import wraps

from flask import (
    Flask,
    abort,
    flash,
    g,
    redirect,
    render_template,
    request,
    session,
    url_for,
)
from flask_wtf.csrf import CSRFProtect
from werkzeug.security import check_password_hash, generate_password_hash

from config import Config

app = Flask(__name__)
app.config.from_object(Config)
csrf = CSRFProtect(app)

DELIVERY_STAGES = [
    "Booking Placed",
    "Booking Confirmed",
    "Materials Prepared",
    "Out for Delivery",
    "Delivered",
    "Cancelled",
]


def get_db():
    if "db" not in g:
        os.makedirs(app.config["INSTANCE_DIR"], exist_ok=True)
        conn = sqlite3.connect(app.config["SQLITE_PATH"])
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        g.db = conn
    return g.db


@app.teardown_appcontext
def close_db(exception=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db():
    db = get_db()
    db.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            user_id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            phone TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'customer',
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
            price REAL NOT NULL,
            availability TEXT NOT NULL DEFAULT 'In Stock',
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
            total_amount REAL NOT NULL,
            delivery_address TEXT NOT NULL,
            expected_delivery_date TEXT NOT NULL,
            booking_status TEXT NOT NULL DEFAULT 'Booking Placed',
            FOREIGN KEY (user_id) REFERENCES users(user_id),
            FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id)
        );
        CREATE TABLE IF NOT EXISTS booking_items (
            item_id INTEGER PRIMARY KEY AUTOINCREMENT,
            booking_id INTEGER NOT NULL,
            product_id INTEGER NOT NULL,
            quantity INTEGER NOT NULL,
            unit_price REAL NOT NULL,
            subtotal REAL NOT NULL,
            FOREIGN KEY (booking_id) REFERENCES bookings(booking_id) ON DELETE CASCADE,
            FOREIGN KEY (product_id) REFERENCES products(product_id)
        );
        CREATE TABLE IF NOT EXISTS deliveries (
            delivery_id INTEGER PRIMARY KEY AUTOINCREMENT,
            booking_id INTEGER NOT NULL UNIQUE,
            delivery_status TEXT NOT NULL DEFAULT 'Booking Placed',
            notes TEXT NOT NULL DEFAULT '',
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (booking_id) REFERENCES bookings(booking_id) ON DELETE CASCADE
        );
        """
    )
    if db.execute("SELECT COUNT(*) FROM categories").fetchone()[0] == 0:
        seed_sample_data(db)
    db.commit()


def seed_sample_data(db):
    categories = [
        ("Cement", "OPC and PPC structural cement bags."),
        ("Steel and TMT Bars", "Fe 500D and Fe 550D reinforcement bars."),
        ("Bricks", "Terracotta clay bricks and AAC blocks."),
        ("Sand", "Washed river sand for plastering."),
        ("M-Sand", "IS 383 Zone II manufactured sand."),
        ("Aggregates", "20mm crushed granite stone jelly."),
        ("Tiles", "Vitrified and ceramic floor/wall tiles."),
        ("Paints", "Exterior and interior acrylic emulsions."),
        ("Plumbing Materials", "CPVC and UPVC pressure pipes."),
        ("Electrical Materials", "FRLS insulated copper wiring."),
        ("Roofing Materials", "Color-coated corrugated roofing sheets."),
        ("Construction Tools", "Spirit levels, trowels, and site tools."),
    ]
    db.executemany(
        "INSERT INTO categories (category_name, description) VALUES (?, ?)", categories
    )
    suppliers = [
        ("Sri Sai BuildMart", "+91 98450 11220", "orders@srisaibuildmart.demo", "Peenya Phase II", "Bengaluru"),
        ("Deccan Infra Depot", "+91 98451 33440", "dispatch@deccaninfra.demo", "44 Mysore Road", "Bengaluru"),
        ("Metro Hardware & Traders", "+91 98452 55660", "sales@metrotraders.demo", "89 Whitefield Rd", "Bengaluru"),
    ]
    db.executemany(
        "INSERT INTO suppliers (supplier_name, phone, email, address, city) VALUES (?, ?, ?, ?, ?)",
        suppliers,
    )
    db.execute(
        "INSERT INTO products (product_name, category_id, brand, description, image, unit) VALUES (?, 1, ?, ?, ?, ?)",
        (
            "UltraTech OPC 53 Grade Cement",
            "UltraTech",
            "High-strength Ordinary Portland Cement (50 kg bag).",
            "cement.jpg",
            "50 kg bag",
        ),
    )
    db.executemany(
        "INSERT INTO supplier_products (supplier_id, product_id, price, availability) VALUES (?, 1, ?, 'In Stock')",
        [(1, 380.0), (2, 390.0), (3, 375.0)],
    )


def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if "user_id" not in session:
            flash("Please sign in to continue.", "warning")
            return redirect(url_for("login"))
        return fn(*args, **kwargs)
    return wrapper


def admin_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if session.get("role") != "admin":
            abort(403)
        return fn(*args, **kwargs)
    return wrapper


@app.route("/")
def index():
    db = get_db()
    products = db.execute(
        """
        SELECT p.*, c.category_name, MIN(sp.price) AS lowest_price
        FROM products p
        JOIN categories c ON p.category_id = c.category_id
        LEFT JOIN supplier_products sp ON p.product_id = sp.product_id
        GROUP BY p.product_id
        """
    ).fetchall()
    return render_template("index.html", products=products)


@app.route("/materials")
def materials():
    db = get_db()
    q = request.args.get("q", "").strip()
    cat_id = request.args.get("category_id", "").strip()
    sql = """
        SELECT p.*, c.category_name, MIN(sp.price) AS lowest_price
        FROM products p
        JOIN categories c ON p.category_id = c.category_id
        LEFT JOIN supplier_products sp ON p.product_id = sp.product_id
        WHERE 1=1
    """
    params = []
    if q:
        sql += " AND (p.product_name LIKE ? OR p.brand LIKE ?)"
        params.extend([f"%{q}%", f"%{q}%"])
    if cat_id.isdigit():
        sql += " AND p.category_id = ?"
        params.append(int(cat_id))
    sql += " GROUP BY p.product_id"
    rows = db.execute(sql, params).fetchall()
    categories = db.execute("SELECT * FROM categories").fetchall()
    return render_template("materials.html", products=rows, categories=categories)


@app.route("/compare")
def compare():
    db = get_db()
    product_id = request.args.get("product_id", type=int)
    sort_dir = "DESC" if request.args.get("sort") == "highest" else "ASC"
    products = db.execute("SELECT * FROM products").fetchall()
    selected_id = product_id or (products[0]["product_id"] if products else None)
    offers = []
    if selected_id:
        offers = db.execute(
            f"""
            SELECT sp.*, s.supplier_name, s.city, s.phone, p.brand, p.unit
            FROM supplier_products sp
            JOIN suppliers s ON sp.supplier_id = s.supplier_id
            JOIN products p ON sp.product_id = p.product_id
            WHERE sp.product_id = ?
            ORDER BY sp.price {sort_dir}
            """,
            (selected_id,),
        ).fetchall()
    return render_template(
        "compare.html", products=products, offers=offers, selected_id=selected_id
    )


@app.route("/register", methods=["GET", "POST"])
def register():
    if request.method == "POST":
        name = request.form.get("name", "").strip()
        email = request.form.get("email", "").strip().lower()
        phone = request.form.get("phone", "").strip()
        password = request.form.get("password", "")
        if not name or not email or len(password) < 6:
            flash("All fields are required and password must be >= 6 characters.", "danger")
            return redirect(url_for("register"))
        db = get_db()
        if db.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone():
            flash("Email is already registered.", "danger")
            return redirect(url_for("register"))
        db.execute(
            "INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, 'customer')",
            (name, email, phone, generate_password_hash(password)),
        )
        db.commit()
        flash("Account created successfully. Please sign in.", "success")
        return redirect(url_for("login"))
    return render_template("register.html")


@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        db = get_db()
        user = db.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        if not user or not check_password_hash(user["password_hash"], password):
            flash("Invalid email or password.", "danger")
            return redirect(url_for("login"))
        session["user_id"] = user["user_id"]
        session["role"] = user["role"]
        session["name"] = user["name"]
        return redirect(url_for("admin_dashboard" if user["role"] == "admin" else "customer_dashboard"))
    return render_template("login.html")


@app.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("index"))


@app.route("/book", methods=["GET", "POST"])
@login_required
def book():
    db = get_db()
    if request.method == "POST":
        product_id = request.form.get("product_id", type=int)
        supplier_id = request.form.get("supplier_id", type=int)
        quantity = request.form.get("quantity", type=int)
        address = request.form.get("delivery_address", "").strip()
        expected_date = request.form.get("expected_delivery_date", "").strip()
        customer_name = request.form.get("customer_name", session.get("name", "")).strip()
        customer_phone = request.form.get("customer_phone", "").strip()

        offer = db.execute(
            "SELECT price, availability FROM supplier_products WHERE product_id = ? AND supplier_id = ?",
            (product_id, supplier_id),
        ).fetchone()
        if not offer or offer["availability"] == "Out of Stock" or not quantity or quantity <= 0:
            flash("Invalid selection or out-of-stock supplier.", "danger")
            return redirect(url_for("book"))

        unit_price = float(offer["price"])
        total_amount = round(unit_price * quantity, 2)
        booking_code = f"BC-{datetime.utcnow().strftime('%Y')}-{uuid.uuid4().hex[:6].upper()}"

        cur = db.execute(
            """
            INSERT INTO bookings (booking_code, user_id, supplier_id, customer_name, customer_phone,
                                  total_amount, delivery_address, expected_delivery_date, booking_status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Booking Placed')
            """,
            (
                booking_code,
                session["user_id"],
                supplier_id,
                customer_name,
                customer_phone,
                total_amount,
                address,
                expected_date,
            ),
        )
        booking_id = cur.lastrowid
        db.execute(
            "INSERT INTO booking_items (booking_id, product_id, quantity, unit_price, subtotal) VALUES (?, ?, ?, ?, ?)",
            (booking_id, product_id, quantity, unit_price, total_amount),
        )
        db.execute(
            "INSERT INTO deliveries (booking_id, delivery_status, notes) VALUES (?, 'Booking Placed', 'Order received.')",
            (booking_id,),
        )
        db.commit()
        return redirect(url_for("my_bookings"))

    products = db.execute("SELECT * FROM products").fetchall()
    suppliers = db.execute("SELECT * FROM suppliers").fetchall()
    return render_template("booking.html", products=products, suppliers=suppliers)


@app.route("/dashboard")
@login_required
def customer_dashboard():
    db = get_db()
    bookings = db.execute(
        "SELECT * FROM bookings WHERE user_id = ? ORDER BY booking_id DESC",
        (session["user_id"],),
    ).fetchall()
    return render_template("customer_dashboard.html", bookings=bookings)


@app.route("/my-bookings")
@login_required
def my_bookings():
    db = get_db()
    bookings = db.execute(
        """
        SELECT b.*, s.supplier_name, d.delivery_status
        FROM bookings b
        JOIN suppliers s ON b.supplier_id = s.supplier_id
        LEFT JOIN deliveries d ON b.booking_id = d.booking_id
        WHERE b.user_id = ?
        ORDER BY b.booking_id DESC
        """,
        (session["user_id"],),
    ).fetchall()
    return render_template("my_bookings.html", bookings=bookings)


@app.route("/admin")
@admin_required
def admin_dashboard():
    db = get_db()
    stats = {
        "customers": db.execute("SELECT COUNT(*) FROM users WHERE role='customer'").fetchone()[0],
        "materials": db.execute("SELECT COUNT(*) FROM products").fetchone()[0],
        "suppliers": db.execute("SELECT COUNT(*) FROM suppliers").fetchone()[0],
        "bookings": db.execute("SELECT COUNT(*) FROM bookings").fetchone()[0],
    }
    bookings = db.execute(
        "SELECT b.*, s.supplier_name FROM bookings b JOIN suppliers s ON b.supplier_id = s.supplier_id ORDER BY b.booking_id DESC"
    ).fetchall()
    return render_template("admin_dashboard.html", stats=stats, bookings=bookings, stages=DELIVERY_STAGES)


@app.route("/admin/booking/<int:booking_id>/status", methods=["POST"])
@admin_required
def admin_update_status(booking_id):
    new_status = request.form.get("status", "")
    if new_status not in DELIVERY_STAGES:
        abort(400)
    db = get_db()
    db.execute("UPDATE bookings SET booking_status = ? WHERE booking_id = ?", (new_status, booking_id))
    db.execute(
        "UPDATE deliveries SET delivery_status = ?, updated_at = datetime('now') WHERE booking_id = ?",
        (new_status, booking_id),
    )
    db.commit()
    flash(f"Updated booking #{booking_id} to {new_status}.", "success")
    return redirect(url_for("admin_dashboard"))


if __name__ == "__main__":
    with app.app_context():
        init_db()
    app.run(debug=False, host="0.0.0.0", port=int(os.environ.get("PORT", 5000)))
