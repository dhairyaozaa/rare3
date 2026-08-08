// ---------------------------------------------------------------- common
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface ApiErrorDetail {
  detail?: string | Array<{ msg: string }>;
}

// ---------------------------------------------------------------- catalog
export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  parent_id: number | null;
  children: Category[];
}

export interface Brand {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  is_active: boolean;
}

export interface ProductImage {
  id: number;
  url: string;
  alt: string | null;
  sort_order: number;
  is_primary: boolean;
}

export interface Product {
  id: number;
  category_id: number | null;
  brand_id: number | null;
  name: string;
  slug: string;
  sku: string;
  short_description: string | null;
  description: string | null;
  specifications: Record<string, string> | null;
  price: number;
  discount_percent: number;
  currency: string;
  stock: number;
  low_stock_threshold: number;
  avg_rating: number;
  rating_count: number;
  is_featured: boolean;
  is_trending: boolean;
  is_bestseller: boolean;
  is_active: boolean;
  seo_title: string | null;
  seo_description: string | null;
  final_price: number;
  is_in_stock: boolean;
  primary_image: string | null;
  category_name: string | null;
  category_slug: string | null;
  brand_name: string | null;
  images: ProductImage[];
  related?: Product[];
}

export interface HomeProducts {
  featured: Product[];
  trending: Product[];
  bestsellers: Product[];
  new_arrivals: Product[];
}

// ------------------------------------------------------------------- auth
export interface User {
  id: number;
  email: string;
  phone: string | null;
  full_name: string;
  role: string;
  avatar_url: string | null;
  is_active: boolean;
}

export interface TokenOut {
  access_token: string;
  token_type: string;
  user: User;
}

// ------------------------------------------------------------------- cart
export interface CartProduct {
  id: number;
  name: string;
  slug: string;
  price: number;
  discount_percent: number;
  final_price: number;
  image: string | null;
  stock: number;
}

export interface CartLine {
  product: CartProduct;
  quantity: number;
  saved_for_later: boolean;
}

export interface Cart {
  session_id: string | null;
  lines: CartLine[];
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  grand_total: number;
  item_count: number;
}

// ------------------------------------------------------------------- orders
export interface OrderItem {
  product_id: number;
  product_name: string;
  product_sku: string;
  product_image: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface PaymentInfo {
  method: string;
  provider_ref: string | null;
  status: string;
  amount: number;
}

export interface Order {
  id: number;
  order_number: string;
  status: string;
  subtotal: number;
  discount: number;
  tax: number;
  shipping: number;
  grand_total: number;
  currency: string;
  notes: string | null;
  tracking_number: string | null;
  placed_at: string;
  item_count: number;
  items: OrderItem[];
  payment: PaymentInfo | null;
  shipping_address_snapshot: Record<string, string> | null;
  status_timeline: string[];
}

// ------------------------------------------------------------------- others
export interface Address {
  id: number;
  label: string;
  address_type: string;
  full_name: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_default: boolean;
}

export interface Coupon {
  id: number;
  code: string;
  type: "percent" | "fixed";
  value: number;
  min_order_amount: number;
  max_discount: number | null;
  usage_limit: number | null;
  used_count: number;
  starts_at: string | null;
  expires_at: string | null;
  is_active: boolean;
}

export interface Review {
  id: number;
  product_id: number;
  user_id: number;
  user_name: string;
  rating: number;
  title: string | null;
  body: string;
  is_approved: boolean;
  created_at: string;
  images: string[];
}

export interface DashboardStats {
  total_sales: number;
  total_orders: number;
  revenue: number;
  total_products: number;
  total_users: number;
  low_stock_products: number;
  pending_orders: number;
}

export interface AdminUser {
  id: number;
  email: string;
  full_name: string;
  phone: string | null;
  is_active: boolean;
  created_at: string;
  order_count: number;
  total_spend: number;
}

export interface AdminReview {
  id: number;
  product_id: number;
  user_name: string;
  rating: number;
  title: string | null;
  body: string;
  is_approved: boolean;
  created_at: string;
}

export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "packed",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "refunded",
] as const;

export const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};
