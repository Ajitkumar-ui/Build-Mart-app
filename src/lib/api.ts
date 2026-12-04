import type {
  AdminStats,
  BookingRecord,
  Category,
  DeliveryStatus,
  Product,
  Supplier,
  User,
} from '../types';

let inMemoryBearerToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryBearerToken = token;
}

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(message: string, status: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'BuildCompare',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (inMemoryBearerToken && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${inMemoryBearerToken}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      data.error || `Request failed (${res.status})`,
      res.status,
      data.fieldErrors
    );
  }
  return data as T;
}

export const api = {
  getAuthStatus: () =>
    request<{
      user: User | null;
      envAdminConfigured: boolean;
      envAdminEmail: string | null;
      adminClaimRequired: boolean;
    }>('/api/auth/me'),

  register: async (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }) => {
    const res = await request<{ user: User; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },

  login: async (payload: { email: string; password: string }) => {
    const res = await request<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },

  setupAdmin: async (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }) => {
    const res = await request<{ user: User; token: string }>('/api/auth/admin-setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res;
  },

  logout: async () => {
    await request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    setAuthToken(null);
  },

  updateProfile: (payload: { name: string; phone: string }) =>
    request<{ user: User }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getCategories: () =>
    request<{ categories: Array<Category & { product_count: number }> }>('/api/categories'),

  getSuppliers: () =>
    request<{ suppliers: Array<Supplier & { offered_products_count: number }> }>('/api/suppliers'),

  getProducts: (params?: { search?: string; categoryId?: number; brand?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.categoryId) qs.set('categoryId', String(params.categoryId));
    if (params?.brand && params.brand !== 'All') qs.set('brand', params.brand);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ products: Product[]; brands: string[] }>(`/api/products${suffix}`);
  },

  getBookings: () => request<{ bookings: BookingRecord[] }>('/api/bookings'),

  createBooking: (payload: {
    productId: number;
    supplierId: number;
    quantity: number;
    customerName: string;
    customerPhone: string;
    deliveryAddress: string;
    expectedDeliveryDate: string;
  }) =>
    request<{ booking: BookingRecord }>('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelBooking: (bookingId: number) =>
    request<{ booking: BookingRecord }>(`/api/bookings/${bookingId}/cancel`, {
      method: 'PATCH',
    }),

  // Admin endpoints
  getAdminStats: () => request<{ stats: AdminStats }>('/api/admin/stats'),

  getAdminCustomers: () =>
    request<{
      customers: Array<User & { booking_count: number; total_spent: number }>;
    }>('/api/admin/customers'),

  createProduct: (payload: {
    product_name: string;
    category_id: number;
    brand: string;
    description: string;
    unit: string;
    image?: string;
    initial_supplier_id?: number;
    initial_price?: number;
    initial_availability?: string;
  }) =>
    request<{ product: Product }>('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProduct: (
    productId: number,
    payload: {
      product_name: string;
      category_id: number;
      brand: string;
      description: string;
      unit: string;
    }
  ) =>
    request<{ product: Product }>(`/api/admin/products/${productId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteProduct: (productId: number) =>
    request<{ ok: boolean }>(`/api/admin/products/${productId}`, {
      method: 'DELETE',
    }),

  createSupplier: (payload: Omit<Supplier, 'supplier_id'>) =>
    request<{ supplier: Supplier }>('/api/admin/suppliers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSupplier: (supplierId: number, payload: Omit<Supplier, 'supplier_id'>) =>
    request<{ supplier: Supplier }>(`/api/admin/suppliers/${supplierId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteSupplier: (supplierId: number) =>
    request<{ ok: boolean }>(`/api/admin/suppliers/${supplierId}`, {
      method: 'DELETE',
    }),

  upsertOffer: (payload: {
    supplier_id: number;
    product_id: number;
    price: number;
    availability: string;
  }) =>
    request<{ product: Product }>('/api/admin/offers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteOffer: (offerId: number) =>
    request<{ ok: boolean }>(`/api/admin/offers/${offerId}`, {
      method: 'DELETE',
    }),

  updateBookingStatus: (bookingId: number, status: DeliveryStatus, notes?: string) =>
    request<{ booking: BookingRecord }>(`/api/admin/bookings/${bookingId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes }),
    }),
};
