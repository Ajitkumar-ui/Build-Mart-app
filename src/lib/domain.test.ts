import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateOrderTotals,
  canCustomerCancel,
  canTransitionDeliveryStatus,
  compareSupplierOffers,
  formatCurrencyINR,
  getDeliveryStageIndex,
  validateBookingInput,
  validateRegistrationInput,
} from './domain';
import type { SupplierOffer } from '../types';

const sampleOffers: SupplierOffer[] = [
  {
    id: 1,
    supplier_id: 1,
    product_id: 1,
    supplier_name: 'Sri Sai BuildMart',
    supplier_city: 'Bengaluru',
    supplier_phone: '9845011111',
    supplier_email: 'sales@srisai.example',
    supplier_address: '12 Peenya Industrial Area',
    price: 380,
    availability: 'In Stock',
  },
  {
    id: 2,
    supplier_id: 2,
    product_id: 1,
    supplier_name: 'Deccan Depot',
    supplier_city: 'Bengaluru',
    supplier_phone: '9845022222',
    supplier_email: 'orders@deccan.example',
    supplier_address: '44 Mysore Road',
    price: 390,
    availability: 'In Stock',
  },
  {
    id: 3,
    supplier_id: 3,
    product_id: 1,
    supplier_name: 'Metro Traders',
    supplier_city: 'Bengaluru',
    supplier_phone: '9845033333',
    supplier_email: 'metro@traders.example',
    supplier_address: '89 Whitefield Main Rd',
    price: 375,
    availability: 'In Stock',
  },
  {
    id: 4,
    supplier_id: 4,
    product_id: 1,
    supplier_name: 'OutStock Yard',
    supplier_city: 'Bengaluru',
    supplier_phone: '9845044444',
    supplier_email: 'out@yard.example',
    supplier_address: '100 Outer Ring Rd',
    price: 350,
    availability: 'Out of Stock',
  },
];

test('compareSupplierOffers highlights lowest available in-stock price and pushes out-of-stock last', () => {
  const sorted = compareSupplierOffers(sampleOffers, 'lowest');
  assert.equal(sorted[0].supplier_name, 'Metro Traders');
  assert.equal(sorted[0].price, 375);
  assert.equal(sorted[0].is_lowest, true);
  assert.equal(sorted[0].savings_vs_max, 15);
  assert.equal(sorted[3].supplier_name, 'OutStock Yard');
  assert.equal(sorted[3].is_lowest, false);
});

test('compareSupplierOffers supports highest price sorting while keeping out-of-stock last', () => {
  const sorted = compareSupplierOffers(sampleOffers, 'highest');
  assert.equal(sorted[0].supplier_name, 'Deccan Depot');
  assert.equal(sorted[0].price, 390);
  assert.equal(sorted[2].supplier_name, 'Metro Traders');
  assert.equal(sorted[2].is_lowest, true);
  assert.equal(sorted[3].availability, 'Out of Stock');
});

test('calculateOrderTotals computes prompt example accurately (20 bags * 380 = 7600)', () => {
  const result = calculateOrderTotals(380, 20);
  assert.equal(result.subtotal, 7600);
  assert.equal(result.totalAmount, 7600);
  assert.equal(formatCurrencyINR(result.totalAmount), '₹7,600');
});

test('calculateOrderTotals rejects invalid quantities and negative prices', () => {
  assert.throws(() => calculateOrderTotals(380, 0));
  assert.throws(() => calculateOrderTotals(380, 2.5));
  assert.throws(() => calculateOrderTotals(-10, 5));
});

test('delivery status transitions and customer cancellation rules enforce workflow', () => {
  assert.equal(canCustomerCancel('Booking Placed'), true);
  assert.equal(canCustomerCancel('Booking Confirmed'), true);
  assert.equal(canCustomerCancel('Out for Delivery'), false);
  assert.equal(canCustomerCancel('Delivered'), false);

  assert.equal(canTransitionDeliveryStatus('Booking Placed', 'Booking Confirmed'), true);
  assert.equal(canTransitionDeliveryStatus('Out for Delivery', 'Delivered'), true);
  assert.equal(canTransitionDeliveryStatus('Delivered', 'Out for Delivery'), false);
  assert.equal(canTransitionDeliveryStatus('Cancelled', 'Booking Confirmed'), false);

  assert.equal(getDeliveryStageIndex('Booking Placed'), 0);
  assert.equal(getDeliveryStageIndex('Delivered'), 4);
  assert.equal(getDeliveryStageIndex('Cancelled'), -1);
});

test('validation catches missing booking and registration fields cleanly', () => {
  const bookingErrors = validateBookingInput({
    productId: 1,
    supplierId: 2,
    quantity: 0,
    customerName: 'A',
    customerPhone: '123',
    deliveryAddress: 'Short',
    expectedDeliveryDate: '',
  });
  assert.ok(bookingErrors.quantity);
  assert.ok(bookingErrors.customerName);
  assert.ok(bookingErrors.customerPhone);
  assert.ok(bookingErrors.deliveryAddress);
  assert.ok(bookingErrors.expectedDeliveryDate);

  const validBookingErrors = validateBookingInput({
    productId: 1,
    supplierId: 2,
    quantity: 20,
    customerName: 'Ramesh Kumar',
    customerPhone: '+91 9876543210',
    deliveryAddress: 'Plot 42, Indiranagar Stage 2, Bengaluru',
    expectedDeliveryDate: '2026-12-10',
  });
  assert.deepEqual(validBookingErrors, {});

  const regErrors = validateRegistrationInput({
    name: 'Kiran',
    email: 'invalid-email',
    phone: '9988776655',
    password: '123',
  });
  assert.ok(regErrors.email);
  assert.ok(regErrors.password);
  assert.equal(regErrors.name, undefined);
  assert.equal(regErrors.phone, undefined);
});
