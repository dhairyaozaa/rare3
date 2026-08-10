import client, { sessionId } from "./client";
import type {
  Address,
  AdminReview,
  AdminUser,
  Cart,
  Category,
  Coupon,
  DashboardStats,
  HomeProducts,
  Order,
  Page,
  Product,
  Review,
  TokenOut,
  User,
} from "./types";

// ------------------------------------------------------------------ catalog
export const catalogApi = {
  categories: (includeInactive = false) =>
    client.get<Category[]>("/categories", { params: { include_inactive: includeInactive } }).then((r) => r.data),
  products: (params: Record<string, string | number | boolean | undefined>) =>
    client.get<Page<Product>>("/products", { params }).then((r) => r.data),
  home: () => client.get<HomeProducts>("/products/home").then((r) => r.data),
  detail: (slug: string) => client.get<Product>(`/products/${slug}`).then((r) => r.data),
  suggest: (q: string) => client.get<Product[]>("/products/suggest", { params: { q } }).then((r) => r.data),
};

// -------------------------------------------------------------------- auth
export const authApi = {
  login: (email: string, password: string) => client.post<TokenOut>("/auth/login", { email, password }).then((r) => r.data),
  register: (full_name: string, email: string, password: string, phone?: string) =>
    client.post<TokenOut>("/auth/register", { full_name, email, password, phone }).then((r) => r.data),
  logout: () => client.post("/auth/logout").then((r) => r.data),
  forgot: (email: string) => client.post("/auth/forgot-password", { email }).then((r) => r.data),
  reset: (token: string, new_password: string) => client.post("/auth/reset-password", { token, new_password }).then((r) => r.data),
  changePassword: (current_password: string, new_password: string) =>
    client.post("/auth/change-password", { current_password, new_password }).then((r) => r.data),
};

// ------------------------------------------------------------------- users
export const usersApi = {
  me: () => client.get<User>("/users/me").then((r) => r.data),
  updateMe: (payload: Partial<Pick<User, "full_name" | "phone" | "avatar_url">>) => client.patch<User>("/users/me", payload).then((r) => r.data),
  addresses: () => client.get<Address[]>("/users/addresses").then((r) => r.data),
  createAddress: (a: Partial<Address>) => client.post<Address>("/users/addresses", a).then((r) => r.data),
  updateAddress: (id: number, a: Partial<Address>) => client.patch<Address>(`/users/addresses/${id}`, a).then((r) => r.data),
  deleteAddress: (id: number) => client.delete(`/users/addresses/${id}`).then((r) => r.data),
  notifications: () => client.get("/users/notifications").then((r) => r.data),
};

// -------------------------------------------------------------------- cart
export const cartApi = {
  get: () => client.get<Cart>("/cart").then((r) => r.data),
  add: (product_id: number, quantity = 1, saved_for_later = false) =>
    client.post<Cart>("/cart/items", { product_id, quantity, saved_for_later }).then((r) => r.data),
  update: (product_id: number, payload: { quantity?: number; saved_for_later?: boolean }) =>
    client.patch<Cart>(`/cart/items/${product_id}`, payload).then((r) => r.data),
  remove: (product_id: number) => client.delete<Cart>(`/cart/items/${product_id}`).then((r) => r.data),
  merge: () => client.post<Cart>("/cart/merge", { session_id: sessionId() }).then((r) => r.data),
  clear: () => client.delete("/cart").then((r) => r.data),
};

// ---------------------------------------------------------------- wishlist
export const wishlistApi = {
  list: () => client.get<Product[]>("/wishlist").then((r) => r.data),
  ids: () => client.get<number[]>("/wishlist/ids").then((r) => r.data),
  add: (product_id: number) => client.post(`/wishlist/${product_id}`).then((r) => r.data),
  remove: (product_id: number) => client.delete(`/wishlist/${product_id}`).then((r) => r.data),
};

// ------------------------------------------------------------------ orders
export const ordersApi = {
  checkout: (payload: {
    address_id?: number;
    shipping_address?: Record<string, string> | null;
    coupon_code?: string | null;
    payment_method: string;
    notes?: string | null;
  }) => client.post<Order>("/orders/checkout", payload).then((r) => r.data),
  mine: (params?: Record<string, string | number>) => client.get<Page<Order>>("/orders/me", { params }).then((r) => r.data),
  detail: (order_number: string) => client.get<Order>(`/orders/${order_number}`).then((r) => r.data),
  cancel: (order_number: string) => client.post<Order>(`/orders/${order_number}/cancel`).then((r) => r.data),
  invoiceUrl: (order_number: string) => `${client.defaults.baseURL}/orders/${order_number}/invoice`,
};

// ------------------------------------------------------------------ coupons
export const couponsApi = {
  validate: (code: string, subtotal: number) =>
    client.post<{ code: string; discount: number; type: string }>("/coupons/validate", { code, subtotal }).then((r) => r.data),
};

// ------------------------------------------------------------------ reviews
export const reviewsApi = {
  forProduct: (product_id: number, page = 1) =>
    client.get<Page<Review>>(`/reviews/product/${product_id}`, { params: { page } }).then((r) => r.data),
  create: (product_id: number, payload: { rating: number; title?: string; body: string; images?: string[] }) =>
    client.post<Review>(`/reviews/product/${product_id}`, payload).then((r) => r.data),
  remove: (review_id: number) => client.delete(`/reviews/${review_id}`).then((r) => r.data),
};

// ---------------------------------------------------------------- payments
export const paymentsApi = {
  intent: (order_number: string) => client.post(`/payments/intent/${order_number}`).then((r) => r.data),
  confirm: (order_number: string, provider_ref: string) =>
    client.post("/payments/confirm", { order_number, provider_ref }).then((r) => r.data),
};

// ---------------------------------------------------------------- uploads
export const uploadsApi = {
  image: (file: File, folder = "products") => {
    const form = new FormData();
    form.append("file", file);
    // folder is a query parameter on the backend (not a multipart field), so it
    // is sent via axios params instead of appended to the FormData body.
    return client.post<{ url: string }>("/uploads/image", form, { params: { folder } }).then((r) => r.data);
  },
};

// ------------------------------------------------------------------ admin
export const adminApi = {
  dashboard: () => client.get<DashboardStats>("/admin/dashboard").then((r) => r.data),
  recentOrders: () => client.get<Order[]>("/admin/dashboard/orders").then((r) => r.data),
  chart: (days = 14) => client.get<{ date: string; revenue: number; orders: number }[]>("/admin/dashboard/chart", { params: { days } }).then((r) => r.data),
  lowStock: () => client.get<Product[]>("/admin/dashboard/low-stock").then((r) => r.data),

  products: (params?: Record<string, string | number | undefined>) =>
    client.get<Page<Product>>("/admin/products", { params }).then((r) => r.data),
  product: (id: number) => client.get<Product>(`/admin/products/${id}`).then((r) => r.data),
  createProduct: (payload: Record<string, unknown>) => client.post<Product>("/admin/products", payload).then((r) => r.data),
  updateProduct: (id: number, payload: Record<string, unknown>) => client.patch<Product>(`/admin/products/${id}`, payload).then((r) => r.data),
  deleteProduct: (id: number) => client.delete(`/admin/products/${id}`).then((r) => r.data),
  restock: (id: number, quantity: number, note?: string) =>
    client.post(`/admin/products/${id}/inventory/restock`, { quantity, note }).then((r) => r.data),
  inventoryHistory: (id: number) => client.get(`/admin/products/${id}/inventory/history`).then((r) => r.data),
  addImages: (id: number, urls: string[]) => client.post(`/admin/products/${id}/images`, { urls }).then((r) => r.data),
  deleteImage: (productId: number, imageId: number) => client.delete(`/admin/products/${productId}/images/${imageId}`).then((r) => r.data),

  orders: (params?: Record<string, string | number | undefined>) =>
    client.get<Page<Order>>("/admin/orders", { params }).then((r) => r.data),
  order: (order_number: string) => client.get<Order>(`/admin/orders/${order_number}`).then((r) => r.data),
  updateOrderStatus: (order_number: string, status: string, tracking_number?: string) =>
    client.patch<Order>(`/admin/orders/${order_number}/status`, { status, tracking_number }).then((r) => r.data),

  categories: () => client.get<Category[]>("/admin/categories").then((r) => r.data),
  createCategory: (payload: Partial<Category>) => client.post<Category>("/admin/categories", payload).then((r) => r.data),
  updateCategory: (id: number, payload: Partial<Category>) => client.patch<Category>(`/admin/categories/${id}`, payload).then((r) => r.data),
  deleteCategory: (id: number) => client.delete(`/admin/categories/${id}`).then((r) => r.data),

  coupons: () => client.get<Coupon[]>("/admin/coupons").then((r) => r.data),
  createCoupon: (payload: Partial<Coupon>) => client.post<Coupon>("/admin/coupons", payload).then((r) => r.data),
  updateCoupon: (id: number, payload: Partial<Coupon>) => client.patch<Coupon>(`/admin/coupons/${id}`, payload).then((r) => r.data),
  deleteCoupon: (id: number) => client.delete(`/admin/coupons/${id}`).then((r) => r.data),

  users: (params?: Record<string, string | number | undefined>) => client.get<Page<AdminUser>>("/admin/users", { params }).then((r) => r.data),
  toggleUser: (id: number, is_active: boolean) => client.patch(`/admin/users/${id}/status`, { is_active }).then((r) => r.data),

  reviews: (params?: Record<string, string | number | undefined>) => client.get<Page<AdminReview>>("/admin/reviews", { params }).then((r) => r.data),
  moderateReview: (id: number, is_approved: boolean) => client.patch(`/admin/reviews/${id}/moderate`, { is_approved }).then((r) => r.data),
  deleteReview: (id: number) => client.delete(`/admin/reviews/${id}`).then((r) => r.data),
};
