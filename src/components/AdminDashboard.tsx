import { useEffect, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Building2,
  LogOut,
  Package,
  Plus,
  Search,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import type {
  AdminStats,
  BookingRecord,
  Category,
  DeliveryStatus,
  Product,
  Supplier,
  User,
} from '../types';
import { api, ApiError } from '../lib/api';
import { ALL_DELIVERY_STATUSES, formatCurrencyINR } from '../lib/domain';

type AdminTab = 'overview' | 'materials' | 'suppliers' | 'bookings' | 'customers';

interface AdminDashboardProps {
  user: User;
  products: Product[];
  categories: Array<Category & { product_count: number }>;
  suppliers: Array<Supplier & { offered_products_count: number }>;
  onRefreshCatalog: () => Promise<void>;
  onLogout: () => void;
}

export function AdminDashboard({
  user,
  products,
  categories,
  suppliers,
  onRefreshCatalog,
  onLogout,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [customers, setCustomers] = useState<
    Array<User & { booking_count: number; total_spent: number }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Material form state
  const [matName, setMatName] = useState('');
  const [matCategoryId, setMatCategoryId] = useState<number>(categories[0]?.category_id || 1);
  const [matBrand, setMatBrand] = useState('');
  const [matUnit, setMatUnit] = useState('50 kg bag');
  const [matDesc, setMatDesc] = useState('');
  const [matSupplierId, setMatSupplierId] = useState<number>(suppliers[0]?.supplier_id || 1);
  const [matPrice, setMatPrice] = useState('400');

  // Supplier form state
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supAddress, setSupAddress] = useState('');
  const [supCity, setSupCity] = useState('Bengaluru');

  // Price offer update form state
  const [offerProductId, setOfferProductId] = useState<number>(products[0]?.product_id || 1);
  const [offerSupplierId, setOfferSupplierId] = useState<number>(
    suppliers[0]?.supplier_id || 1
  );
  const [offerPrice, setOfferPrice] = useState('375');
  const [offerAvail, setOfferAvail] = useState<'In Stock' | 'Limited Stock' | 'Out of Stock'>(
    'In Stock'
  );

  // Booking filter & inline status draft
  const [bookingFilter, setBookingFilter] = useState('');
  const [statusNotes, setStatusNotes] = useState<Record<number, string>>({});

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [statsRes, bookingsRes, customersRes] = await Promise.all([
        api.getAdminStats(),
        api.getBookings(),
        api.getAdminCustomers(),
      ]);
      setStats(statsRes.stats);
      setBookings(bookingsRes.bookings);
      setCustomers(customersRes.customers);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Failed to load admin metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdminData();
  }, []);

  const handleAddMaterial = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setErrorMsg(null);
    try {
      await api.createProduct({
        product_name: matName,
        category_id: matCategoryId,
        brand: matBrand,
        unit: matUnit,
        description: matDesc,
        initial_supplier_id: matSupplierId,
        initial_price: Number(matPrice),
        initial_availability: 'In Stock',
      });
      setMatName('');
      setMatBrand('');
      setMatDesc('');
      setNotice('New construction material added to catalog.');
      await Promise.all([onRefreshCatalog(), loadAdminData()]);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Could not add material.');
    }
  };

  const handleDeleteMaterial = async (productId: number) => {
    setNotice(null);
    setErrorMsg(null);
    try {
      await api.deleteProduct(productId);
      setNotice('Material removed from catalog.');
      await Promise.all([onRefreshCatalog(), loadAdminData()]);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Could not delete material.');
    }
  };

  const handleAddSupplier = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setErrorMsg(null);
    try {
      await api.createSupplier({
        supplier_name: supName,
        phone: supPhone,
        email: supEmail,
        address: supAddress,
        city: supCity,
      });
      setSupName('');
      setSupPhone('');
      setSupEmail('');
      setSupAddress('');
      setNotice('New supplier registered.');
      await Promise.all([onRefreshCatalog(), loadAdminData()]);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Could not register supplier.');
    }
  };

  const handleUpsertOffer = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setErrorMsg(null);
    try {
      await api.upsertOffer({
        product_id: offerProductId,
        supplier_id: offerSupplierId,
        price: Number(offerPrice),
        availability: offerAvail,
      });
      setNotice('Supplier sample price and stock availability updated.');
      await onRefreshCatalog();
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Could not update supplier price.');
    }
  };

  const handleStatusChange = async (bookingId: number, status: DeliveryStatus) => {
    setNotice(null);
    setErrorMsg(null);
    try {
      await api.updateBookingStatus(bookingId, status, statusNotes[bookingId] || '');
      setNotice(`Booking delivery status updated to "${status}".`);
      await loadAdminData();
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to update booking status.');
    }
  };

  const filteredBookings = bookings.filter((b) => {
    const q = bookingFilter.trim().toLowerCase();
    if (!q) return true;
    const itemsText = b.items.map((i) => i.product_name).join(' ');
    return `${b.booking_code} ${b.customer_name} ${b.supplier_name} ${itemsText} ${b.delivery_status}`
      .toLowerCase()
      .includes(q);
  });

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof BarChart3 }> = [
    { id: 'overview', label: 'Dashboard Overview', icon: BarChart3 },
    { id: 'materials', label: 'Manage Materials', icon: Package },
    { id: 'suppliers', label: 'Suppliers & Pricing', icon: Building2 },
    { id: 'bookings', label: 'Bookings & Delivery', icon: Truck },
    { id: 'customers', label: 'Registered Customers', icon: Users },
  ];

  const maxStatusCount = Math.max(
    1,
    ...(stats?.bookings_by_status.map((s) => s.count) || [1])
  );
  const maxCatCount = Math.max(
    1,
    ...(stats?.materials_by_category.map((c) => c.count) || [1])
  );

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-orange-600">
            Administrator Console
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-bold text-slate-900">
            Operations & Catalog Management
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">Signed in as {user.email}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 sm:self-auto"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>

      {/* Navigation Strip */}
      <div className="mt-5 flex flex-wrap gap-1.5 border-b border-slate-200 pb-3" role="tablist">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => {
              setNotice(null);
              setErrorMsg(null);
              setTab(item.id);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
              tab === item.id
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          role="status"
          className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          {notice}
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {errorMsg}
        </div>
      )}

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="mt-6 space-y-8">
          {loading || !stats ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
              Loading administrator statistics...
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
                {[
                  { label: 'Total Customers', value: stats.total_customers },
                  { label: 'Total Materials', value: stats.total_materials },
                  { label: 'Total Suppliers', value: stats.total_suppliers },
                  { label: 'Total Bookings', value: stats.total_bookings },
                  { label: 'Pending Bookings', value: stats.pending_bookings },
                  { label: 'Delivered Orders', value: stats.delivered_orders },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div className="text-xs text-slate-500">{kpi.label}</div>
                    <div className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                      {kpi.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* Clean Data Charts */}
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-xl border border-slate-200 bg-white p-6">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      Bookings by Delivery Status
                    </h2>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      Value: {formatCurrencyINR(stats.total_booking_value)}
                    </span>
                  </div>
                  <div className="mt-5 space-y-3.5">
                    {stats.bookings_by_status.length === 0 ? (
                      <p className="text-sm text-slate-500">No booking records yet.</p>
                    ) : (
                      stats.bookings_by_status.map((row) => {
                        const pct = Math.round((row.count / maxStatusCount) * 100);
                        return (
                          <div key={row.status}>
                            <div className="flex justify-between text-xs">
                              <span className="font-medium text-slate-700">{row.status}</span>
                              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                {row.count}
                              </span>
                            </div>
                            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${
                                  row.status === 'Delivered'
                                    ? 'bg-emerald-600'
                                    : row.status === 'Cancelled'
                                      ? 'bg-red-500'
                                      : 'bg-orange-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>

                <section className="rounded-xl border border-slate-200 bg-white p-6">
                  <div className="border-b border-slate-100 pb-3">
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      Catalog Distribution by Category
                    </h2>
                  </div>
                  <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {stats.materials_by_category.map((cat) => {
                      const pct = Math.round((cat.count / maxCatCount) * 100);
                      return (
                        <div key={cat.category_name}>
                          <div className="flex justify-between text-xs">
                            <span className="truncate text-slate-700">{cat.category_name}</span>
                            <span className="ml-2 font-mono font-semibold text-slate-900 tabular-nums">
                              {cat.count}
                            </span>
                          </div>
                          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-slate-800"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      )}

      {/* MANAGE MATERIALS TAB */}
      {tab === 'materials' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddMaterial}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Plus className="h-4 w-4 text-orange-600" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                Add Construction Material
              </h2>
            </div>

            <div>
              <label htmlFor="adm-mat-name" className="block text-xs font-semibold text-slate-700">
                Material Name
              </label>
              <input
                id="adm-mat-name"
                type="text"
                required
                value={matName}
                onChange={(e) => setMatName(e.target.value)}
                placeholder="e.g. Birla Shakti PPC Cement"
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="adm-mat-cat" className="block text-xs font-semibold text-slate-700">
                  Category
                </label>
                <select
                  id="adm-mat-cat"
                  value={matCategoryId}
                  onChange={(e) => setMatCategoryId(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-2.5 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.category_id} value={c.category_id}>
                      {c.category_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="adm-mat-brand"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Brand
                </label>
                <input
                  id="adm-mat-brand"
                  type="text"
                  required
                  value={matBrand}
                  onChange={(e) => setMatBrand(e.target.value)}
                  placeholder="Birla"
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="adm-mat-unit" className="block text-xs font-semibold text-slate-700">
                  Measurement Unit
                </label>
                <input
                  id="adm-mat-unit"
                  type="text"
                  required
                  value={matUnit}
                  onChange={(e) => setMatUnit(e.target.value)}
                  placeholder="50 kg bag"
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="adm-mat-price"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Initial Sample Price (₹)
                </label>
                <input
                  id="adm-mat-price"
                  type="number"
                  min={1}
                  required
                  value={matPrice}
                  onChange={(e) => setMatPrice(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="adm-mat-sup" className="block text-xs font-semibold text-slate-700">
                Initial Supplier
              </label>
              <select
                id="adm-mat-sup"
                value={matSupplierId}
                onChange={(e) => setMatSupplierId(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
              >
                {suppliers.map((s) => (
                  <option key={s.supplier_id} value={s.supplier_id}>
                    {s.supplier_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="adm-mat-desc" className="block text-xs font-semibold text-slate-700">
                Description
              </label>
              <textarea
                id="adm-mat-desc"
                rows={2}
                value={matDesc}
                onChange={(e) => setMatDesc(e.target.value)}
                placeholder="Technical grade and application summary..."
                className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm"
              />
            </div>

            <button
              type="submit"
              className="h-10 w-full rounded-lg bg-slate-900 text-sm font-semibold text-white hover:bg-orange-600"
            >
              Add Material
            </button>
          </form>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-8">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Existing Materials ({products.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Material</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Brand</th>
                    <th className="px-4 py-3 text-right font-semibold">Lowest Sample</th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p.product_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {p.product_name}
                        <div className="text-xs font-normal text-slate-500">Unit: {p.unit}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{p.category_name}</td>
                      <td className="px-4 py-3 text-xs text-slate-700">{p.brand}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {p.lowest_price !== null ? formatCurrencyINR(p.lowest_price) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          aria-label={`Delete ${p.product_name}`}
                          onClick={() => handleDeleteMaterial(p.product_id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* SUPPLIERS & PRICING TAB */}
      {tab === 'suppliers' && (
        <div className="mt-6 space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Update Supplier Pricing */}
            <form
              onSubmit={handleUpsertOffer}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-6"
            >
              <h2 className="font-display text-base font-semibold text-slate-900">
                Update Supplier Price & Availability
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="offer-prod"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Material
                  </label>
                  <select
                    id="offer-prod"
                    value={offerProductId}
                    onChange={(e) => setOfferProductId(Number(e.target.value))}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  >
                    {products.map((p) => (
                      <option key={p.product_id} value={p.product_id}>
                        {p.product_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="offer-sup"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Supplier
                  </label>
                  <select
                    id="offer-sup"
                    value={offerSupplierId}
                    onChange={(e) => setOfferSupplierId(Number(e.target.value))}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  >
                    {suppliers.map((s) => (
                      <option key={s.supplier_id} value={s.supplier_id}>
                        {s.supplier_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="offer-price"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Sample Price (₹)
                  </label>
                  <input
                    id="offer-price"
                    type="number"
                    min={1}
                    required
                    value={offerPrice}
                    onChange={(e) => setOfferPrice(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="offer-avail"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Availability
                  </label>
                  <select
                    id="offer-avail"
                    value={offerAvail}
                    onChange={(e) =>
                      setOfferAvail(
                        e.target.value as 'In Stock' | 'Limited Stock' | 'Out of Stock'
                      )
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  >
                    <option value="In Stock">In Stock</option>
                    <option value="Limited Stock">Limited Stock</option>
                    <option value="Out of Stock">Out of Stock</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="h-10 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-500"
              >
                Save Supplier Price
              </button>
            </form>

            {/* Register New Supplier */}
            <form
              onSubmit={handleAddSupplier}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-6"
            >
              <h2 className="font-display text-base font-semibold text-slate-900">
                Register New Supplier
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="sup-name" className="block text-xs font-semibold text-slate-700">
                    Supplier Name
                  </label>
                  <input
                    id="sup-name"
                    type="text"
                    required
                    value={supName}
                    onChange={(e) => setSupName(e.target.value)}
                    placeholder="e.g. Bharath Infra Yard"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="sup-city" className="block text-xs font-semibold text-slate-700">
                    City
                  </label>
                  <input
                    id="sup-city"
                    type="text"
                    required
                    value={supCity}
                    onChange={(e) => setSupCity(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="sup-phone" className="block text-xs font-semibold text-slate-700">
                    Phone
                  </label>
                  <input
                    id="sup-phone"
                    type="tel"
                    required
                    value={supPhone}
                    onChange={(e) => setSupPhone(e.target.value)}
                    placeholder="+91 98450 00000"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="sup-email" className="block text-xs font-semibold text-slate-700">
                    Email
                  </label>
                  <input
                    id="sup-email"
                    type="email"
                    required
                    value={supEmail}
                    onChange={(e) => setSupEmail(e.target.value)}
                    placeholder="desk@supplier.demo"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="sup-addr" className="block text-xs font-semibold text-slate-700">
                    Shop / Yard Address
                  </label>
                  <input
                    id="sup-addr"
                    type="text"
                    required
                    value={supAddress}
                    onChange={(e) => setSupAddress(e.target.value)}
                    placeholder="Plot number, industrial estate, landmark"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="h-10 rounded-lg bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-orange-600"
              >
                Add Supplier
              </button>
            </form>
          </div>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Registered Suppliers ({suppliers.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Supplier</th>
                    <th className="px-4 py-3 font-semibold">City</th>
                    <th className="px-4 py-3 font-semibold">Contact</th>
                    <th className="px-4 py-3 font-semibold">Address</th>
                    <th className="px-4 py-3 text-right font-semibold">Listed Materials</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {suppliers.map((s) => (
                    <tr key={s.supplier_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {s.supplier_name}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{s.city}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">
                        {s.phone}
                        <div className="font-sans text-slate-500">{s.email}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{s.address}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        {s.offered_products_count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* BOOKINGS & DELIVERY STATUS TAB */}
      {tab === 'bookings' && (
        <section className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
            <h2 className="font-display text-base font-semibold text-slate-900">
              All Customer Bookings & Delivery Status
            </h2>
            <div className="relative w-full sm:w-72">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                aria-label="Filter all bookings"
                value={bookingFilter}
                onChange={(e) => setBookingFilter(e.target.value)}
                placeholder="Search ID, customer, status..."
                className="h-9 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Booking ID</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Material & Supplier</th>
                  <th className="px-4 py-3 text-right font-semibold">Total</th>
                  <th className="px-4 py-3 font-semibold">Dispatch Note</th>
                  <th className="px-4 py-3 font-semibold">Delivery Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBookings.map((b) => (
                  <tr key={b.booking_id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900">
                      {b.booking_code}
                      <div className="font-normal text-slate-500">
                        Due {b.expected_delivery_date}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{b.customer_name}</div>
                      <div className="font-mono text-xs text-slate-500">{b.customer_phone}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {b.items[0]?.product_name} ({b.items[0]?.quantity})
                      </div>
                      <div className="text-xs text-slate-500">{b.supplier_name}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatCurrencyINR(b.total_amount)}
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        aria-label={`Dispatch note for ${b.booking_code}`}
                        value={statusNotes[b.booking_id] ?? ''}
                        onChange={(e) =>
                          setStatusNotes((prev) => ({
                            ...prev,
                            [b.booking_id]: e.target.value,
                          }))
                        }
                        placeholder="Optional dispatch note..."
                        className="h-8 w-44 rounded-lg border border-slate-300 px-2.5 text-xs"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Delivery status for ${b.booking_code}`}
                        value={b.delivery_status}
                        onChange={(e) =>
                          handleStatusChange(b.booking_id, e.target.value as DeliveryStatus)
                        }
                        className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-900"
                      >
                        {ALL_DELIVERY_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* REGISTERED CUSTOMERS TAB */}
      {tab === 'customers' && (
        <section className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Registered Customers ({customers.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Phone</th>
                  <th className="px-4 py-3 text-right font-semibold">Bookings</th>
                  <th className="px-4 py-3 text-right font-semibold">Total Order Value</th>
                  <th className="px-4 py-3 font-semibold">Registered</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr key={c.user_id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">{c.name}</td>
                    <td className="px-4 py-3 text-slate-600">{c.email}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{c.phone}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {c.booking_count}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatCurrencyINR(c.total_spent)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      {c.created_at.slice(0, 10)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
