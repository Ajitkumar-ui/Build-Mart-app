import type { AvailabilityStatus, DeliveryStatus, SupplierOffer } from '../types';

export const DELIVERY_STAGES: readonly DeliveryStatus[] = [
  'Booking Placed',
  'Booking Confirmed',
  'Materials Prepared',
  'Out for Delivery',
  'Delivered',
] as const;

export const ALL_DELIVERY_STATUSES: readonly DeliveryStatus[] = [
  ...DELIVERY_STAGES,
  'Cancelled',
] as const;

export type SortDirection = 'lowest' | 'highest';

export interface PricedOffer extends SupplierOffer {
  is_lowest: boolean;
  savings_vs_max: number;
}

export function compareSupplierOffers(
  offers: SupplierOffer[],
  sortOrder: SortDirection = 'lowest'
): PricedOffer[] {
  if (offers.length === 0) {
    return [];
  }

  const availableOffers = offers.filter((o) => o.availability !== 'Out of Stock');
  const poolForMin = availableOffers.length > 0 ? availableOffers : offers;
  const minPrice = Math.min(...poolForMin.map((o) => o.price));
  const maxPrice = Math.max(...offers.map((o) => o.price));

  const sorted = [...offers].sort((a, b) => {
    if (a.availability === 'Out of Stock' && b.availability !== 'Out of Stock') return 1;
    if (a.availability !== 'Out of Stock' && b.availability === 'Out of Stock') return -1;
    return sortOrder === 'lowest' ? a.price - b.price : b.price - a.price;
  });

  return sorted.map((offer) => ({
    ...offer,
    is_lowest:
      offer.price === minPrice &&
      (availableOffers.length === 0 || offer.availability !== 'Out of Stock'),
    savings_vs_max: Math.max(0, Number((maxPrice - offer.price).toFixed(2))),
  }));
}

export function calculateOrderTotals(unitPrice: number, quantity: number): {
  unitPrice: number;
  quantity: number;
  subtotal: number;
  totalAmount: number;
} {
  if (!Number.isFinite(unitPrice) || unitPrice < 0) {
    throw new Error('Unit price must be a non-negative number.');
  }
  if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 100000) {
    throw new Error('Quantity must be a whole number between 1 and 100,000.');
  }
  const subtotal = Number((unitPrice * quantity).toFixed(2));
  return {
    unitPrice: Number(unitPrice.toFixed(2)),
    quantity,
    subtotal,
    totalAmount: subtotal,
  };
}

export function canCustomerCancel(status: DeliveryStatus): boolean {
  return status === 'Booking Placed' || status === 'Booking Confirmed';
}

export function canTransitionDeliveryStatus(
  current: DeliveryStatus,
  next: DeliveryStatus
): boolean {
  if (current === next) return true;
  if (current === 'Delivered' || current === 'Cancelled') return false;
  if (next === 'Cancelled') return true;
  const currentIdx = DELIVERY_STAGES.indexOf(current);
  const nextIdx = DELIVERY_STAGES.indexOf(next);
  if (currentIdx === -1 || nextIdx === -1) return false;
  return nextIdx >= currentIdx;
}

export function getDeliveryStageIndex(status: DeliveryStatus): number {
  if (status === 'Cancelled') return -1;
  return DELIVERY_STAGES.indexOf(status);
}

export function formatCurrencyINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function isValidAvailability(value: string): value is AvailabilityStatus {
  return value === 'In Stock' || value === 'Limited Stock' || value === 'Out of Stock';
}

export function isValidDeliveryStatus(value: string): value is DeliveryStatus {
  return (ALL_DELIVERY_STATUSES as readonly string[]).includes(value);
}

export function validateBookingInput(input: {
  productId?: number;
  supplierId?: number;
  quantity?: number;
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  expectedDeliveryDate?: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.productId || !Number.isInteger(input.productId) || input.productId <= 0) {
    errors.productId = 'Please select a valid construction material.';
  }
  if (!input.supplierId || !Number.isInteger(input.supplierId) || input.supplierId <= 0) {
    errors.supplierId = 'Please select a supplier.';
  }
  if (
    input.quantity === undefined ||
    !Number.isInteger(input.quantity) ||
    input.quantity <= 0 ||
    input.quantity > 100000
  ) {
    errors.quantity = 'Enter a whole-number quantity between 1 and 100,000.';
  }
  if (!input.customerName || input.customerName.trim().length < 2) {
    errors.customerName = 'Recipient full name must be at least 2 characters.';
  }
  const phoneDigits = (input.customerPhone || '').replace(/\D/g, '');
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    errors.customerPhone = 'Enter a valid 10 to 15 digit contact phone number.';
  }
  if (!input.deliveryAddress || input.deliveryAddress.trim().length < 10) {
    errors.deliveryAddress = 'Provide a complete site/delivery address (at least 10 characters).';
  }
  if (!input.expectedDeliveryDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.expectedDeliveryDate)) {
    errors.expectedDeliveryDate = 'Select a preferred delivery date.';
  }
  return errors;
}

export function validateRegistrationInput(input: {
  name?: string;
  email?: string;
  phone?: string;
  password?: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.name || input.name.trim().length < 2) {
    errors.name = 'Full name must be at least 2 characters.';
  }
  if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  const phoneDigits = (input.phone || '').replace(/\D/g, '');
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    errors.phone = 'Enter a valid 10 to 15 digit phone number.';
  }
  if (!input.password || input.password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }
  return errors;
}
