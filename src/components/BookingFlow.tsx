import { useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, ClipboardList, Truck } from 'lucide-react';
import type { BookingRecord, Product, User } from '../types';
import { api, ApiError } from '../lib/api';
import {
  calculateOrderTotals,
  compareSupplierOffers,
  formatCurrencyINR,
  validateBookingInput,
} from '../lib/domain';

interface BookingFormProps {
  products: Product[];
  user: User | null;
  initialProductId?: number | null;
  initialSupplierId?: number | null;
  onRequireAuth: () => void;
  onBookingConfirmed: (booking: BookingRecord) => void;
  onCancel: () => void;
}

function getDefaultDeliveryDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 3);
  return date.toISOString().slice(0, 10);
}

export function BookingForm({
  products,
  user,
  initialProductId,
  initialSupplierId,
  onRequireAuth,
  onBookingConfirmed,
  onCancel,
}: BookingFormProps) {
  const defaultProduct =
    products.find((p) => p.product_id === initialProductId) || products[0];

  const [productId, setProductId] = useState<number>(defaultProduct?.product_id || 1);
  const selectedProduct = useMemo(
    () => products.find((p) => p.product_id === productId) || products[0],
    [products, productId]
  );

  const availableOffers = useMemo(() => {
    if (!selectedProduct) return [];
    return compareSupplierOffers(selectedProduct.offers, 'lowest');
  }, [selectedProduct]);

  const defaultOffer =
    availableOffers.find((o) => o.supplier_id === initialSupplierId && o.availability !== 'Out of Stock') ||
    availableOffers.find((o) => o.is_lowest) ||
    availableOffers.find((o) => o.availability !== 'Out of Stock') ||
    availableOffers[0];

  const [supplierId, setSupplierId] = useState<number>(defaultOffer?.supplier_id || 1);
  const activeOffer =
    availableOffers.find((o) => o.supplier_id === supplierId) || availableOffers[0];

  const [quantityInput, setQuantityInput] = useState<string>('20');
  const [customerName, setCustomerName] = useState<string>(user?.name || '');
  const [customerPhone, setCustomerPhone] = useState<string>(user?.phone || '');
  const [deliveryAddress, setDeliveryAddress] = useState<string>('');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState<string>(
    getDefaultDeliveryDate()
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const parsedQty = Number(quantityInput);
  const estimatedTotals = useMemo(() => {
    if (!activeOffer || !Number.isInteger(parsedQty) || parsedQty <= 0 || parsedQty > 100000) {
      return null;
    }
    try {
      return calculateOrderTotals(activeOffer.price, parsedQty);
    } catch {
      return null;
    }
  }, [activeOffer, parsedQty]);

  const handleProductChange = (newProductId: number) => {
    setProductId(newProductId);
    const prod = products.find((p) => p.product_id === newProductId);
    if (prod) {
      const sorted = compareSupplierOffers(prod.offers, 'lowest');
      const best = sorted.find((o) => o.availability !== 'Out of Stock') || sorted[0];
      if (best) setSupplierId(best.supplier_id);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user) {
      onRequireAuth();
      return;
    }

    const errors = validateBookingInput({
      productId,
      supplierId,
      quantity: parsedQty,
      customerName,
      customerPhone,
      deliveryAddress,
      expectedDeliveryDate,
    });

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorMsg(Object.values(errors)[0]);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const { booking } = await api.createBooking({
        productId,
        supplierId,
        quantity: parsedQty,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        deliveryAddress: deliveryAddress.trim(),
        expectedDeliveryDate,
      });
      onBookingConfirmed(booking);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      } else {
        setErrorMsg('Unable to place booking. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to price comparison
      </button>

      <div className="mt-4 border-b border-slate-200 pb-5">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Book Construction Materials
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Review your material selection, choose a supplier, and enter site delivery details.
          Final order totals are calculated and verified on the server.
        </p>
      </div>

      {!user && (
        <div className="mt-6 flex flex-col justify-between gap-4 rounded-xl border border-orange-200 bg-orange-50 p-4 sm:flex-row sm:items-center">
          <div>
            <div className="text-sm font-semibold text-slate-900">
              Sign in or register to confirm your booking
            </div>
            <div className="mt-0.5 text-xs text-slate-600">
              Your selected material and supplier will be saved while you sign in.
            </div>
          </div>
          <button
            type="button"
            onClick={onRequireAuth}
            className="rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500 whitespace-nowrap shrink-0"
          >
            Sign In / Register
          </button>
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7"
        >
          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {errorMsg}
            </div>
          )}

          <div>
            <label htmlFor="booking-material" className="block text-xs font-semibold text-slate-700">
              Construction Material
            </label>
            <select
              id="booking-material"
              value={productId}
              onChange={(e) => handleProductChange(Number(e.target.value))}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
            >
              {products.map((p) => (
                <option key={p.product_id} value={p.product_id}>
                  {p.product_name} ({p.brand} · {p.unit})
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="booking-supplier"
                className="block text-xs font-semibold text-slate-700"
              >
                Selected Supplier
              </label>
              <select
                id="booking-supplier"
                value={supplierId}
                onChange={(e) => setSupplierId(Number(e.target.value))}
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
              >
                {availableOffers.map((o) => (
                  <option
                    key={o.supplier_id}
                    value={o.supplier_id}
                    disabled={o.availability === 'Out of Stock'}
                  >
                    {o.supplier_name} — {formatCurrencyINR(o.price)} ({o.availability})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="booking-quantity"
                className="block text-xs font-semibold text-slate-700"
              >
                Quantity ({selectedProduct?.unit || 'units'})
              </label>
              <input
                id="booking-quantity"
                type="number"
                min={1}
                max={100000}
                step={1}
                value={quantityInput}
                onChange={(e) => setQuantityInput(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
              />
              {fieldErrors.quantity && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.quantity}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="booking-name" className="block text-xs font-semibold text-slate-700">
                Recipient Full Name
              </label>
              <input
                id="booking-name"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Site engineer or customer name"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
              />
              {fieldErrors.customerName && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.customerName}</p>
              )}
            </div>

            <div>
              <label htmlFor="booking-phone" className="block text-xs font-semibold text-slate-700">
                Contact Phone Number
              </label>
              <input
                id="booking-phone"
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
              />
              {fieldErrors.customerPhone && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.customerPhone}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="booking-address" className="block text-xs font-semibold text-slate-700">
              Site / Delivery Address
            </label>
            <textarea
              id="booking-address"
              rows={3}
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              placeholder="Plot / House no., street, landmark, city and PIN code"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
            />
            {fieldErrors.deliveryAddress && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.deliveryAddress}</p>
            )}
          </div>

          <div>
            <label htmlFor="booking-date" className="block text-xs font-semibold text-slate-700">
              Preferred Delivery Date
            </label>
            <input
              id="booking-date"
              type="date"
              min={todayStr}
              value={expectedDeliveryDate}
              onChange={(e) => setExpectedDeliveryDate(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
            />
            {fieldErrors.expectedDeliveryDate && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.expectedDeliveryDate}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || !activeOffer || activeOffer.availability === 'Out of Stock'}
            className="flex h-12 w-full items-center justify-center rounded-lg bg-orange-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-orange-500 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {submitting
              ? 'Confirming Booking...'
              : user
                ? 'Confirm Material Booking'
                : 'Sign In to Confirm Booking'}
          </button>
        </form>

        {/* Order Summary Sidebar */}
        <aside className="lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
              <ClipboardList className="h-5 w-5 text-orange-600" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                Booking Summary
              </h2>
            </div>

            {selectedProduct && activeOffer ? (
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Product</dt>
                  <dd className="text-right font-medium text-slate-900">
                    {selectedProduct.product_name}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Brand</dt>
                  <dd className="font-medium text-slate-900">{selectedProduct.brand}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Supplier</dt>
                  <dd className="text-right font-medium text-slate-900">
                    {activeOffer.supplier_name}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Price per {selectedProduct.unit}</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatCurrencyINR(activeOffer.price)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Quantity</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {estimatedTotals ? estimatedTotals.quantity : '—'}
                  </dd>
                </div>

                <div className="border-t border-slate-200 pt-3">
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="font-display text-base font-semibold text-slate-900">
                      Total Amount
                    </dt>
                    <dd className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                      {estimatedTotals ? formatCurrencyINR(estimatedTotals.totalAmount) : '—'}
                    </dd>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Demonstration order scheduling. No online payment card is charged on this
                    platform.
                  </p>
                </div>
              </dl>
            ) : (
              <p className="mt-4 text-sm text-slate-500">
                Select a material and supplier to preview order cost.
              </p>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}

interface BookingConfirmationProps {
  booking: BookingRecord;
  onTrackDelivery: () => void;
  onBrowseMaterials: () => void;
}

export function BookingConfirmation({
  booking,
  onTrackDelivery,
  onBrowseMaterials,
}: BookingConfirmationProps) {
  const item = booking.items[0];
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-8">
        <div className="flex items-center gap-3 text-emerald-700">
          <CheckCircle2 className="h-8 w-8 shrink-0" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide">Booking Confirmed</p>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Order {booking.booking_code} Placed
            </h1>
          </div>
        </div>

        <p className="mt-3 text-sm text-slate-600">
          Your construction material booking has been recorded. You can monitor stage-by-stage
          preparation and dispatch updates from your Delivery Tracker.
        </p>

        <dl className="mt-6 grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate-500">Unique Booking ID</dt>
            <dd className="mt-0.5 font-mono font-bold text-slate-900">{booking.booking_code}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Current Delivery Status</dt>
            <dd className="mt-0.5 font-semibold text-orange-700">{booking.delivery_status}</dd>
          </div>
          {item && (
            <>
              <div>
                <dt className="text-xs text-slate-500">Material & Brand</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {item.product_name} ({item.brand})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Quantity & Rate</dt>
                <dd className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                  {item.quantity} × {formatCurrencyINR(item.unit_price)}
                </dd>
              </div>
            </>
          )}
          <div>
            <dt className="text-xs text-slate-500">Supplier</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {booking.supplier_name} ({booking.supplier_city})
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Total Amount</dt>
            <dd className="mt-0.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {formatCurrencyINR(booking.total_amount)}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-slate-500">Delivery Address & Preferred Date</dt>
            <dd className="mt-0.5 text-slate-800">
              {booking.delivery_address} · Expected by{' '}
              <span className="font-mono font-semibold">{booking.expected_delivery_date}</span>
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onTrackDelivery}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600"
          >
            <Truck className="h-4 w-4" />
            Track Delivery Status
          </button>
          <button
            type="button"
            onClick={onBrowseMaterials}
            className="inline-flex items-center rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Browse More Materials
          </button>
        </div>
      </div>
    </main>
  );
}
