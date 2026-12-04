import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  LogOut,
  Package,
  Scale,
  Search,
  Truck,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import type { BookingRecord, User } from '../types';
import { api, ApiError } from '../lib/api';
import {
  canCustomerCancel,
  DELIVERY_STAGES,
  formatCurrencyINR,
  getDeliveryStageIndex,
} from '../lib/domain';
import type { AppView } from './Navbar';

interface CustomerWorkspaceProps {
  activeTab: 'dashboard' | 'bookings' | 'track' | 'profile';
  user: User;
  bookings: BookingRecord[];
  loadingBookings: boolean;
  onTabChange: (tab: 'dashboard' | 'bookings' | 'track' | 'profile') => void;
  onNavigate: (view: AppView) => void;
  onBookingsRefresh: () => Promise<void>;
  onUserUpdated: (user: User) => void;
  onLogout: () => void;
}

export function CustomerWorkspace({
  activeTab,
  user,
  bookings,
  loadingBookings,
  onTabChange,
  onNavigate,
  onBookingsRefresh,
  onUserUpdated,
  onLogout,
}: CustomerWorkspaceProps) {
  const [selectedBookingId, setSelectedBookingId] = useState<number | null>(
    bookings[0]?.booking_id || null
  );
  const [bookingSearch, setBookingSearch] = useState('');
  const [confirmCancelId, setConfirmCancelId] = useState<number | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);

  const [profileName, setProfileName] = useState(user.name);
  const [profilePhone, setProfilePhone] = useState(user.phone);
  const [savingProfile, setSavingProfile] = useState(false);

  const pendingCount = bookings.filter(
    (b) => b.delivery_status !== 'Delivered' && b.delivery_status !== 'Cancelled'
  ).length;
  const deliveredCount = bookings.filter((b) => b.delivery_status === 'Delivered').length;

  const filteredBookings = bookings.filter((b) => {
    const q = bookingSearch.trim().toLowerCase();
    if (!q) return true;
    const itemNames = b.items.map((i) => i.product_name).join(' ');
    return `${b.booking_code} ${b.supplier_name} ${itemNames} ${b.delivery_status}`
      .toLowerCase()
      .includes(q);
  });

  const trackedBooking =
    bookings.find((b) => b.booking_id === selectedBookingId) || bookings[0] || null;

  const handleCancelBooking = async (bookingId: number) => {
    setActionErr(null);
    setActionMsg(null);
    setCancellingId(bookingId);
    try {
      await api.cancelBooking(bookingId);
      setConfirmCancelId(null);
      setActionMsg('Booking cancelled successfully.');
      await onBookingsRefresh();
    } catch (err) {
      setActionErr(err instanceof ApiError ? err.message : 'Unable to cancel booking.');
    } finally {
      setCancellingId(null);
    }
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setActionErr(null);
    setActionMsg(null);
    setSavingProfile(true);
    try {
      const { user: updated } = await api.updateProfile({
        name: profileName,
        phone: profilePhone,
      });
      onUserUpdated(updated);
      setActionMsg('Profile details updated.');
    } catch (err) {
      setActionErr(err instanceof ApiError ? err.message : 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const tabs: Array<{ id: 'dashboard' | 'bookings' | 'track' | 'profile'; label: string }> = [
    { id: 'dashboard', label: 'Overview' },
    { id: 'bookings', label: `My Bookings (${bookings.length})` },
    { id: 'track', label: 'Track Delivery' },
    { id: 'profile', label: 'My Profile' },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header & Quick Actions */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-center">
        <div>
          <p className="text-xs font-medium text-slate-500">Customer Workspace</p>
          <h1 className="mt-0.5 font-display text-2xl font-bold text-slate-900">
            Welcome, {user.name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('materials')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <Package className="h-3.5 w-3.5 text-orange-600" />
            Browse Materials
          </button>
          <button
            type="button"
            onClick={() => onNavigate('compare')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-600 whitespace-nowrap"
          >
            <Scale className="h-3.5 w-3.5" />
            Compare Prices
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="mt-6 flex flex-wrap gap-1 border-b border-slate-200 pb-3" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => {
              setActionErr(null);
              setActionMsg(null);
              onTabChange(tab.id);
            }}
            className={`rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {actionMsg && (
        <div
          role="status"
          className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          {actionMsg}
        </div>
      )}
      {actionErr && (
        <div
          role="alert"
          className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {actionErr}
        </div>
      )}

      {/* OVERVIEW TAB */}
      {activeTab === 'dashboard' && (
        <div className="mt-6 space-y-8">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">Total Bookings</div>
              <div className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
                {bookings.length}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">Pending & In-Transit</div>
              <div className="mt-2 font-mono text-3xl font-bold text-orange-600 tabular-nums">
                {pendingCount}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">Delivered Orders</div>
              <div className="mt-2 font-mono text-3xl font-bold text-emerald-700 tabular-nums">
                {deliveredCount}
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Recent Booking History
                </h2>
                <button
                  type="button"
                  onClick={() => onTabChange('bookings')}
                  className="text-xs font-semibold text-orange-600 hover:text-orange-700"
                >
                  View All
                </button>
              </div>

              {loadingBookings ? (
                <div className="py-8 text-sm text-slate-500">Loading your bookings...</div>
              ) : bookings.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm text-slate-600">
                    You have not placed any material bookings yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('compare')}
                    className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-600"
                  >
                    Compare & Book Materials
                  </button>
                </div>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {bookings.slice(0, 4).map((b) => {
                    const item = b.items[0];
                    return (
                      <div
                        key={b.booking_id}
                        className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-900">
                              {b.booking_code}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="text-xs font-medium text-orange-700">
                              {b.delivery_status}
                            </span>
                          </div>
                          <div className="mt-0.5 text-sm font-medium text-slate-900">
                            {item ? `${item.product_name} (${item.quantity})` : 'Material Order'}
                          </div>
                          <div className="text-xs text-slate-500">
                            {b.supplier_name} · Expected {b.expected_delivery_date}
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                            {formatCurrencyINR(b.total_amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedBookingId(b.booking_id);
                              onTabChange('track');
                            }}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                          >
                            Track
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <aside className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
                <UserIcon className="h-4 w-4 text-orange-600" />
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Account Profile
                </h2>
              </div>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Name</dt>
                  <dd className="font-medium text-slate-900">{user.name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Email</dt>
                  <dd className="font-medium text-slate-900">{user.email}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Phone</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">
                    {user.phone}
                  </dd>
                </div>
              </dl>
              <button
                type="button"
                onClick={() => onTabChange('profile')}
                className="mt-5 w-full rounded-lg border border-slate-300 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Edit Profile
              </button>
            </aside>
          </div>
        </div>
      )}

      {/* MY BOOKINGS TAB */}
      {activeTab === 'bookings' && (
        <section className="mt-6 rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
            <h2 className="font-display text-base font-semibold text-slate-900">
              All Material Bookings
            </h2>
            <div className="relative w-full sm:w-72">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                aria-label="Search bookings"
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
                placeholder="Search ID, material, supplier..."
                className="h-9 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-xs text-slate-900 focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          {filteredBookings.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-600">
              No bookings match your search.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Booking ID</th>
                    <th className="px-4 py-3 font-semibold">Material</th>
                    <th className="px-4 py-3 font-semibold">Supplier</th>
                    <th className="px-4 py-3 text-right font-semibold">Qty</th>
                    <th className="px-4 py-3 text-right font-semibold">Total</th>
                    <th className="px-4 py-3 font-semibold">Delivery Date</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBookings.map((b) => {
                    const item = b.items[0];
                    const cancellable = canCustomerCancel(b.delivery_status);
                    return (
                      <tr key={b.booking_id} className="hover:bg-slate-50">
                        <td className="px-4 py-3.5 font-mono text-xs font-bold text-slate-900">
                          {b.booking_code}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-900">
                            {item?.product_name || 'Material'}
                          </div>
                          <div className="text-xs text-slate-500">{item?.brand}</div>
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">{b.supplier_name}</td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                          {item?.quantity || 0}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {formatCurrencyINR(b.total_amount)}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                          {b.expected_delivery_date}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`text-xs font-semibold ${
                              b.delivery_status === 'Delivered'
                                ? 'text-emerald-700'
                                : b.delivery_status === 'Cancelled'
                                  ? 'text-red-700'
                                  : 'text-orange-700'
                            }`}
                          >
                            {b.delivery_status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedBookingId(b.booking_id);
                                onTabChange('track');
                              }}
                              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                            >
                              Track
                            </button>
                            {cancellable &&
                              (confirmCancelId === b.booking_id ? (
                                <button
                                  type="button"
                                  disabled={cancellingId === b.booking_id}
                                  onClick={() => handleCancelBooking(b.booking_id)}
                                  className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                                >
                                  Confirm Cancel
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelId(b.booking_id)}
                                  className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                                >
                                  Cancel
                                </button>
                              ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TRACK DELIVERY TAB */}
      {activeTab === 'track' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <aside className="rounded-xl border border-slate-200 bg-white lg:col-span-4">
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Select Order to Track
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {bookings.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  No bookings available to track.
                </div>
              ) : (
                bookings.map((b) => {
                  const selected = trackedBooking?.booking_id === b.booking_id;
                  return (
                    <button
                      key={b.booking_id}
                      type="button"
                      onClick={() => setSelectedBookingId(b.booking_id)}
                      className={`w-full px-4 py-3 text-left transition-colors ${
                        selected ? 'bg-orange-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900">
                          {b.booking_code}
                        </span>
                        <span className="text-xs font-semibold text-orange-700">
                          {b.delivery_status}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-xs text-slate-600">
                        {b.items[0]?.product_name} · {b.supplier_name}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8">
            {!trackedBooking ? (
              <div className="py-10 text-center text-sm text-slate-500">
                Place a material booking to track its delivery progress here.
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
                  <div>
                    <div className="text-xs font-medium text-slate-500">
                      Status-Based Delivery Tracker (Demonstration Mode)
                    </div>
                    <h2 className="mt-1 font-display text-xl font-bold text-slate-900">
                      Booking {trackedBooking.booking_code}
                    </h2>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Current Stage</div>
                    <div
                      className={`mt-0.5 text-sm font-bold ${
                        trackedBooking.delivery_status === 'Delivered'
                          ? 'text-emerald-700'
                          : trackedBooking.delivery_status === 'Cancelled'
                            ? 'text-red-700'
                            : 'text-orange-700'
                      }`}
                    >
                      {trackedBooking.delivery_status}
                    </div>
                  </div>
                </div>

                {/* 5-Stage Progress Stepper */}
                {trackedBooking.delivery_status === 'Cancelled' ? (
                  <div className="mt-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                    <XCircle className="h-5 w-5 shrink-0 text-red-600" />
                    <div>
                      <div className="font-semibold">This booking was cancelled.</div>
                      <div className="mt-0.5 text-xs text-red-700">
                        {trackedBooking.delivery_notes}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-8">
                    <ol className="grid gap-4 sm:grid-cols-5">
                      {DELIVERY_STAGES.map((stage, idx) => {
                        const activeIdx = getDeliveryStageIndex(trackedBooking.delivery_status);
                        const completed = idx <= activeIdx;
                        const current = idx === activeIdx;
                        return (
                          <li
                            key={stage}
                            className={`rounded-xl border p-3.5 ${
                              current
                                ? 'border-orange-500 bg-orange-50/70'
                                : completed
                                  ? 'border-emerald-200 bg-emerald-50/50'
                                  : 'border-slate-200 bg-slate-50/50'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-xs font-semibold text-slate-500">
                                0{idx + 1}
                              </span>
                              {completed ? (
                                <CheckCircle2
                                  className={`h-4 w-4 ${
                                    current ? 'text-orange-600' : 'text-emerald-600'
                                  }`}
                                />
                              ) : (
                                <Truck className="h-4 w-4 text-slate-300" />
                              )}
                            </div>
                            <div className="mt-2 text-xs font-semibold text-slate-900">
                              {stage}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                )}

                {/* Order & Dispatch Details */}
                <dl className="mt-8 grid gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-5 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-slate-500">Material & Quantity</dt>
                    <dd className="mt-0.5 font-medium text-slate-900">
                      {trackedBooking.items[0]?.product_name} (
                      <span className="font-mono tabular-nums">
                        {trackedBooking.items[0]?.quantity} × {trackedBooking.items[0]?.unit}
                      </span>
                      )
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Supplier Yard</dt>
                    <dd className="mt-0.5 font-medium text-slate-900">
                      {trackedBooking.supplier_name} · {trackedBooking.supplier_phone}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Booking Date & Expected Delivery</dt>
                    <dd className="mt-0.5 font-mono text-xs text-slate-800 tabular-nums">
                      Booked {trackedBooking.booking_date.slice(0, 10)} · Target{' '}
                      {trackedBooking.expected_delivery_date}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Order Total</dt>
                    <dd className="mt-0.5 font-mono font-bold text-slate-900 tabular-nums">
                      {formatCurrencyINR(trackedBooking.total_amount)}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-slate-500">Delivery Address</dt>
                    <dd className="mt-0.5 text-slate-800">{trackedBooking.delivery_address}</dd>
                  </div>
                  {trackedBooking.delivery_notes && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-slate-500">Latest Dispatch Update</dt>
                      <dd className="mt-0.5 text-slate-800">
                        {trackedBooking.delivery_notes}{' '}
                        <span className="font-mono text-xs text-slate-500">
                          ({trackedBooking.delivery_updated_at})
                        </span>
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            )}
          </section>
        </div>
      )}

      {/* PROFILE TAB */}
      {activeTab === 'profile' && (
        <section className="mt-6 max-w-xl rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
            <ClipboardList className="h-5 w-5 text-orange-600" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Manage Profile Information
            </h2>
          </div>

          <form onSubmit={handleProfileSave} className="mt-5 space-y-4">
            <div>
              <label htmlFor="prof-email" className="block text-xs font-semibold text-slate-700">
                Email Address (Account ID)
              </label>
              <input
                id="prof-email"
                type="email"
                disabled
                value={user.email}
                className="mt-1 h-11 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 text-sm text-slate-500"
              />
            </div>

            <div>
              <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-700">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prof-phone" className="block text-xs font-semibold text-slate-700">
                Contact Phone Number
              </label>
              <input
                id="prof-phone"
                type="tel"
                required
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:bg-slate-300"
            >
              {savingProfile ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </form>
        </section>
      )}
    </main>
  );
}
