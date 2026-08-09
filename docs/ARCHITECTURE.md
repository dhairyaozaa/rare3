# Rare3 — Architecture

## 1. System overview

```
┌──────────────┐      ┌──────────────────────────┐      ┌──────────────┐
│   Browser    │ ───▶ │  Nginx (prod reverse     │ ───▶ │  FastAPI      │
│  React 19    │      │  proxy / static SPA)     │      │  (uvicorn)    │
└──────────────┘      └──────────────────────────┘      └──────┬───────┘
                                                               │
                                              ┌────────────────┼───────────────┐
                                              │                │               │
                                        ┌─────┴─────┐    ┌─────┴─────┐    ┌────┴────┐
                                        │ PostgreSQL│    │  uploads/ │    │ Stripe/ │
                                        │ (prod)    │    │ local fs  │    │ Razorpay│
                                        │ SQLite    │    │ (S3-ready)│    │ (opt)   │
                                        │ (dev)     │    │           │    └─────────┘
                                        └───────────┘    └───────────┘
```

- **SPA** served by Vite dev server in development; built to `dist/` and served by Nginx in production.
- The API is fully **RESTful** under `/api/v1`, documented with Swagger at `/docs`.
- Media is stored locally under `uploads/` in dev. `StorageBackend` abstraction makes S3 a drop-in.

## 2. Backend layout

```
backend/
├── app/
│   ├── main.py              # FastAPI app, middleware, router registration
│   ├── seed.py              # base seed: users + coupons (no demo catalog)
│   ├── core/
│   │   ├── config.py        # pydantic-settings, env-driven
│   │   ├── database.py      # engine, session factory, Base, get_db
│   │   ├── security.py      # bcrypt hashing, JWT encode/decode, RBAC deps
│   │   └── storage.py       # LocalStorage / S3Storage backends + upload helpers
│   ├── models/              # SQLAlchemy 2.0 typed models (one file per domain)
│   ├── schemas/             # Pydantic v2 request/response models
│   └── api/
│       ├── deps.py          # get_current_user, require_admin, pagination
│       ├── v1/
│       │   ├── router.py    # aggregates routers
│       │   ├── auth.py      # register/login/refresh/forgot/reset
│       │   ├── users.py     # profile, addresses
│       │   ├── catalog.py   # categories, brands, products (public)
│       │   ├── cart.py      # cart + save-for-later
│       │   ├── wishlist.py
│       │   ├── orders.py    # checkout, order lifecycle, invoices
│       │   ├── coupons.py
│       │   ├── reviews.py
│       │   ├── payments.py  # stripe/razorpay/cod intents + webhooks
│       │   ├── uploads.py   # image upload, compression
│       │   └── admin/       # dashboard, products, inventory, orders, users…
│       └── router.py
└── alembic/                 # migrations
```

### Design principles
- **Layered**: routers → deps → models. Business rules live in small service helpers.
- **Reusable deps**: pagination, filtering, auth, RBAC are shared.
- **Env-configurable**: every external integration (DB, S3, Stripe, Razorpay, SMTP) degrades gracefully when its env vars are absent.

## 3. Authentication & authorization

- **JWT access token** (15 min) in memory + **refresh token** (14 days) stored as an httpOnly cookie.
- Passwords hashed with **bcrypt** (cost 12).
- Roles: `customer`, `admin`. `require_admin` dependency gates admin routers.
- **Rate limiting** (slowapi): stricter limits on `/auth/login`, `/auth/register`, `/auth/forgot-password`.

## 4. Frontend layout

```
frontend/src/
├── main.tsx / App.tsx / index.css
├── api/            # axios client, typed endpoints, generated-style hooks
├── context/        # AuthContext, CartContext, ThemeContext, ToastContext
├── components/     # ui/ primitives, product/, layout/, feedback/
├── pages/          # storefront pages
├── admin/          # admin panel (layout + pages)
└── hooks/          # shared hooks (useDebounce, usePagination…)
```

- **Routing**: React Router (data-aware). Protected routes via `<Protected>` wrapper.
- **State**: contexts for auth/cart/theme; server state fetched with small custom hooks over axios.
- **Styling**: Tailwind CSS v4 with CSS-first theme tokens; light/dark via `prefers-color-scheme` + manual toggle; Framer Motion for transitions.
- **UX extras**: skeleton loaders, infinite scroll on shop, lazy images, toasts, breadcrumbs, zoomable gallery, SEO meta via a `<Seo>` component.

## 5. Data flows

- **Browse**: `GET /api/v1/products?q=&category=&brand=&min=&max=&sort=&page=` → paged results.
- **Cart**: guest carts are client-side (localStorage); logged-in carts sync to the server.
- **Checkout**: validate cart → create order (status `pending`) → payment intent (stripe/razorpay/cod) → mark `confirmed` → decrement inventory → create `InventoryHistory` rows.
- **Admin**: dashboard aggregates sales/revenue/orders/products/users + low-stock alerts.

## 6. Deployment

`docker-compose.yml` runs `db` (Postgres 16), `backend` (uvicorn), `frontend` (nginx serving the SPA + proxying `/api` and `/uploads`). Healthchecks + `restart: unless-stopped`. See `docker/nginx.conf`.

## 7. Security checklist

- bcrypt hashing, short-lived JWTs, httpOnly refresh cookie
- RBAC, rate limiting, CORS allow-list, secure headers (HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, CSP)
- Pydantic validation, parameterized queries, no dynamic SQL
- Uploads validated by content-type + size + extension; served with safe headers
