export type UserRole = 'customer' | 'admin';

export type DeliveryStatus =
  | 'Booking Placed'
  | 'Booking Confirmed'
  | 'Materials Prepared'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type AvailabilityStatus = 'In Stock' | 'Limited Stock' | 'Out of Stock';

export interface User {
  user_id: number;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  created_at: string;
}

export interface Category {
  category_id: number;
  category_name: string;
  description: string;
}

export interface Supplier {
  supplier_id: number;
  supplier_name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
}

export interface SupplierOffer {
  id: number;
  supplier_id: number;
  product_id: number;
  supplier_name: string;
  supplier_city: string;
  supplier_phone: string;
  supplier_email: string;
  supplier_address: string;
  price: number;
  availability: AvailabilityStatus;
  is_lowest?: boolean;
  savings_vs_max?: number;
}

export interface Product {
  product_id: number;
  product_name: string;
  category_id: number;
  category_name: string;
  brand: string;
  description: string;
  image: string;
  unit: string;
  lowest_price: number | null;
  highest_price: number | null;
  supplier_count: number;
  offers: SupplierOffer[];
}

export interface BookingItem {
  item_id: number;
  booking_id: number;
  product_id: number;
  product_name: string;
  brand: string;
  unit: string;
  image: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface BookingRecord {
  booking_id: number;
  booking_code: string;
  user_id: number;
  supplier_id: number;
  supplier_name: string;
  supplier_city: string;
  supplier_phone: string;
  customer_name: string;
  customer_email?: string;
  customer_phone: string;
  booking_date: string;
  total_amount: number;
  delivery_address: string;
  expected_delivery_date: string;
  booking_status: DeliveryStatus;
  delivery_status: DeliveryStatus;
  delivery_notes: string;
  delivery_updated_at: string;
  items: BookingItem[];
}

export interface AdminStats {
  total_customers: number;
  total_materials: number;
  total_suppliers: number;
  total_bookings: number;
  pending_bookings: number;
  delivered_orders: number;
  cancelled_orders: number;
  total_booking_value: number;
  bookings_by_status: Array<{ status: string; count: number }>;
  materials_by_category: Array<{ category_name: string; count: number }>;
}
