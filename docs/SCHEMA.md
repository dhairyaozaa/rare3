# Rare3 — Database Schema

SQLAlchemy 2.0 typed models. PostgreSQL in production; SQLite compatible in dev
(JSON columns, enums-as-strings, `DATETIME` with timezone defaults).

## Entities & relationships

```
users 1───* addresses
users 1───* orders
users 1───* reviews
users 1───* notifications
users 1───* password_reset_tokens
users 1───* wishlist_items  *───1 products
users 1───* cart_items      *───1 products

categories (self-referential, nested) 1───* products
brands 1───* products
products 1───* product_images
products 1───1 inventory
products 1───* inventory_history
products 1───* reviews
products 1───* wishlist_items
products 1───* cart_items

orders 1───* order_items *───1 products
orders 1───1 payments
coupons 1───* orders (nullable)

reviews *───* review_images
```

## Table reference

| Table | Key columns | Notes |
|---|---|---|
| `users` | email (unique), phone, hashed_password, role, is_active, avatar_url | roles: `customer`/`admin` |
| `addresses` | user_id, type (shipping/billing), line1/2, city, state, postal_code, country | |
| `categories` | parent_id (nullable), name, slug, description, image_url, sort_order, is_active | nested tree |
| `brands` | name, slug, description, logo_url, is_active | |
| `products` | category_id, brand_id, name, slug, sku, short_description, description, specifications (JSON), price, discount_percent, currency, stock, sku_low_stock_at, avg_rating, rating_count, is_featured, is_trending, is_bestseller, is_active, seo_title, seo_description | prices in smallest unit? No — decimal `Numeric(12,2)` |
| `product_images` | product_id, url, alt, sort_order, is_primary | |
| `inventory` | product_id (unique), quantity, reserved, low_stock_threshold, updated_at | auto-deducted at order confirm |
| `inventory_history` | product_id, delta, reason, order_id (nullable), created_at | reasons: order/restock/initial/adjustment |
| `orders` | user_id, address_id, coupon_id, order_number, status, subtotal, discount, tax, shipping, grand_total, currency, notes, tracking_number, placed_at | status enum: pending/confirmed/packed/shipped/out_for_delivery/delivered/cancelled/refunded |
| `order_items` | order_id, product_id, product_name (snapshot), unit_price, quantity, line_total | snapshot avoids FK drift |
| `payments` | order_id, method (stripe/razorpay/cod), provider_ref, status, amount, raw (JSON) | |
| `coupons` | code (unique), type (percent/fixed), value, min_order_amount, max_discount, usage_limit, used_count, starts_at, expires_at, is_active | |
| `reviews` | product_id, user_id, rating (1–5), title, body, is_approved, admin_reviewed_at | unique (product,user) |
| `review_images` | review_id, url | |
| `wishlist_items` | user_id, product_id | unique (user, product) |
| `cart_items` | user_id (nullable → guest local), product_id, quantity, saved_for_later, session_id | |
| `notifications` | user_id, type, title, body, is_read, created_at | |
| `password_reset_tokens` | user_id, token_hash, expires_at, used | |

## Enums (stored as strings)

- `OrderStatus`: pending → confirmed → packed → shipped → out_for_delivery → delivered; plus cancelled, refunded
- `PaymentMethod`: stripe, razorpay, cod
- `PaymentStatus`: pending, paid, failed, refunded
- `UserRole`: customer, admin
- `CouponType`: percent, fixed

## Indexes & constraints

- unique: users.email, products.slug, products.sku, categories.slug, brands.slug, coupons.code, reviews(product_id,user_id), wishlist(user_id,product_id)
- index: products(category_id, is_active), products(is_featured), products(is_trending), products(is_bestseller), orders(user_id, status), orders(order_number), inventory(product_id)
- FK `ondelete`: addresses/orders → user RESTRICT; order_items → order CASCADE; product_images/reviews → product CASCADE

## Stock deduction flow

1. Order placed (`pending`) — items reserved: `inventory.reserved += qty`.
2. Order `confirmed` (payment ok) — `inventory.quantity -= qty; reserved -= qty`; `InventoryHistory(delta=-qty, reason="order")`.
3. Order cancelled before confirm — reserved released; after confirm — quantity restored and history logged.
4. `quantity <= low_stock_threshold` → low-stock notification for admins + `low_stock_alerts` surfaced in dashboard.
