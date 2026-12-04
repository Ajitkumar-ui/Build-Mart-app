import { useCallback, useEffect, useState } from 'react';
import type { BookingRecord, Category, Product, Supplier, User } from './types';
import { api } from './lib/api';
import { Navbar, type AppView } from './components/Navbar';
import { HomePage } from './components/HomePage';
import { MaterialsCatalog } from './components/MaterialsCatalog';
import { ComparePrices } from './components/ComparePrices';
import { BookingConfirmation, BookingForm } from './components/BookingFlow';
import { AuthViews } from './components/AuthViews';
import { CustomerWorkspace } from './components/CustomerWorkspace';
import { AdminDashboard } from './components/AdminDashboard';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [user, setUser] = useState<User | null>(null);
  const [adminClaimRequired, setAdminClaimRequired] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Array<Category & { product_count: number }>>([]);
  const [suppliers, setSuppliers] = useState<Array<Supplier & { offered_products_count: number }>>(
    []
  );
  const [brands, setBrands] = useState<string[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [loadingBookings, setLoadingBookings] = useState(false);

  // Cross-view selection state
  const [searchDraft, setSearchDraft] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [compareProductId, setCompareProductId] = useState<number | null>(null);
  const [bookingDraft, setBookingDraft] = useState<{
    productId: number | null;
    supplierId: number | null;
  }>({ productId: null, supplierId: null });
  const [pendingBookingAfterAuth, setPendingBookingAfterAuth] = useState(false);
  const [latestConfirmedBooking, setLatestConfirmedBooking] = useState<BookingRecord | null>(
    null
  );

  const loadCatalog = useCallback(async () => {
    try {
      const [catRes, supRes, prodRes] = await Promise.all([
        api.getCategories(),
        api.getSuppliers(),
        api.getProducts(),
      ]);
      setCategories(catRes.categories);
      setSuppliers(supRes.suppliers);
      setProducts(prodRes.products);
      setBrands(prodRes.brands);
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const loadBookings = useCallback(async () => {
    setLoadingBookings(true);
    try {
      const res = await api.getBookings();
      setBookings(res.bookings);
    } catch {
      setBookings([]);
    } finally {
      setLoadingBookings(false);
    }
  }, []);

  useEffect(() => {
    const boot = async () => {
      const [authRes] = await Promise.all([api.getAuthStatus(), loadCatalog()]);
      setUser(authRes.user);
      setAdminClaimRequired(authRes.adminClaimRequired);
      if (authRes.user) {
        await loadBookings();
      }
    };
    void boot();
  }, [loadCatalog, loadBookings]);

  const navigate = (nextView: AppView, anchor?: string) => {
    if (nextView === 'home' && anchor) {
      setView('home');
      setTimeout(() => {
        document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleAuthSuccess = async (authenticatedUser: User) => {
    setUser(authenticatedUser);
    setAdminClaimRequired(false);
    await loadBookings();

    if (pendingBookingAfterAuth && authenticatedUser.role === 'customer') {
      setPendingBookingAfterAuth(false);
      navigate('book');
      return;
    }

    if (authenticatedUser.role === 'admin') {
      navigate('admin');
    } else {
      navigate('dashboard');
    }
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    setBookings([]);
    const status = await api.getAuthStatus().catch(() => null);
    if (status) {
      setAdminClaimRequired(status.adminClaimRequired);
    }
    navigate('home');
  };

  const handleHeroSearch = (query: string) => {
    setSearchDraft(query);
    setSelectedCategoryId(null);
    navigate('materials');
  };

  const handleCompareProduct = (productId: number) => {
    setCompareProductId(productId);
    navigate('compare');
  };

  const handleBookProduct = (productId: number, supplierId?: number) => {
    setBookingDraft({ productId, supplierId: supplierId || null });
    navigate('book');
  };

  const handleSelectCategory = (categoryId: number) => {
    setSelectedCategoryId(categoryId);
    setSearchDraft('');
    navigate('materials');
  };

  const customerTab: 'dashboard' | 'bookings' | 'track' | 'profile' =
    view === 'bookings' || view === 'track' || view === 'profile' ? view : 'dashboard';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        currentView={view}
        user={user}
        onNavigate={navigate}
        onLogout={handleLogout}
      />

      {loadingCatalog && products.length === 0 ? (
        <div className="mx-auto max-w-7xl px-4 py-20 text-center text-sm text-slate-500">
          Loading BuildCompare catalog...
        </div>
      ) : (
        <>
          {view === 'home' && (
            <HomePage
              products={products}
              categories={categories}
              suppliers={suppliers}
              onNavigate={navigate}
              onSearchSubmit={handleHeroSearch}
              onCompareProduct={handleCompareProduct}
              onBookProduct={handleBookProduct}
              onSelectCategory={handleSelectCategory}
            />
          )}

          {view === 'materials' && (
            <MaterialsCatalog
              key={`${searchDraft}-${selectedCategoryId ?? 'all'}`}
              products={products}
              categories={categories}
              brands={brands}
              initialSearch={searchDraft}
              initialCategoryId={selectedCategoryId}
              onCompareProduct={handleCompareProduct}
              onBookProduct={handleBookProduct}
            />
          )}

          {view === 'compare' && (
            <ComparePrices
              key={`compare-${compareProductId ?? 'default'}`}
              products={products}
              categories={categories}
              brands={brands}
              initialProductId={compareProductId}
              onBookOffer={(pid, sid) => handleBookProduct(pid, sid)}
            />
          )}

          {view === 'book' && (
            <BookingForm
              products={products}
              user={user}
              initialProductId={bookingDraft.productId}
              initialSupplierId={bookingDraft.supplierId}
              onRequireAuth={() => {
                setPendingBookingAfterAuth(true);
                navigate('login');
              }}
              onBookingConfirmed={async (booking) => {
                setLatestConfirmedBooking(booking);
                await loadBookings();
                navigate('confirmation');
              }}
              onCancel={() => navigate('compare')}
            />
          )}

          {view === 'confirmation' && latestConfirmedBooking && (
            <BookingConfirmation
              booking={latestConfirmedBooking}
              onTrackDelivery={() => navigate('track')}
              onBrowseMaterials={() => navigate('materials')}
            />
          )}

          {(view === 'login' || view === 'register') && (
            <AuthViews
              mode={view}
              adminClaimRequired={adminClaimRequired}
              onSuccess={handleAuthSuccess}
              onSwitchMode={(m) => navigate(m)}
            />
          )}

          {(view === 'dashboard' ||
            view === 'bookings' ||
            view === 'track' ||
            view === 'profile') &&
            (user ? (
              <CustomerWorkspace
                activeTab={customerTab}
                user={user}
                bookings={bookings}
                loadingBookings={loadingBookings}
                onTabChange={(t) => navigate(t)}
                onNavigate={navigate}
                onBookingsRefresh={loadBookings}
                onUserUpdated={(updated) => setUser(updated)}
                onLogout={handleLogout}
              />
            ) : (
              <AuthViews
                mode="login"
                adminClaimRequired={adminClaimRequired}
                onSuccess={handleAuthSuccess}
                onSwitchMode={(m) => navigate(m)}
              />
            ))}

          {view === 'admin' &&
            (user && user.role === 'admin' ? (
              <AdminDashboard
                user={user}
                products={products}
                categories={categories}
                suppliers={suppliers}
                onRefreshCatalog={loadCatalog}
                onLogout={handleLogout}
              />
            ) : (
              <AuthViews
                mode="login"
                adminClaimRequired={adminClaimRequired}
                onSuccess={handleAuthSuccess}
                onSwitchMode={(m) => navigate(m)}
              />
            ))}
        </>
      )}
    </div>
  );
}
