# Rare3 🌿

**Rare by design. Renewable by nature.**

Rare3 is a modern, production-grade e-commerce platform for premium compostable tableware —
plates, bowls, containers, clamshells, trays, and drinkware made from **100% sugarcane bagasse**.

> ℹ️ **Design provenance:** The product domain and category structure of this store are *inspired by*
> the supplied "Ananta Catalogue" (an eco-friendly disposable tableware catalogue). All brand identity,
> product names, descriptions, pricing, copy, and UI are **original creations for Rare3** and do not
> reproduce the catalogue.

---

## 🧱 Tech Stack

| Layer     | Technology |
|-----------|------------|
| Frontend  | React 19 · TypeScript · Vite · Tailwind CSS · Framer Motion · React Router · Axios |
| Backend   | Python FastAPI · SQLAlchemy 2 · Pydantic v2 · Alembic · JWT (PyJWT) · bcrypt |
| Database  | PostgreSQL (production / Docker) · SQLite (zero-setup local dev) |
| Payments  | Stripe · Razorpay · Cash on Delivery |
| Storage   | Local uploads in dev · S3-ready (pluggable `StorageBackend`) |
| Deploy    | Docker · Docker Compose · Nginx reverse proxy |

## 👤 User types

1. **Guest** — browse, search, filter, sort, real-time suggestions
2. **Customer** — cart, checkout, payments, orders, wishlist, reviews, invoices
3. **Administrator** — dashboard, products, inventory, orders, coupons, categories, users, reviews

## 📁 Project layout

```
rare3/
├── frontend/          React 19 + TS + Vite storefront & admin panel
├── backend/           FastAPI REST API
│   ├── app/
│   │   ├── core/      config, security, database
│   │   ├── models/    SQLAlchemy ORM models
│   │   ├── schemas/   Pydantic schemas (request/response)
│   │   ├── api/       routers (public, customer, admin)
│   │   └── seed.py    base seed (users + coupons; no demo catalog)
│   └── alembic/       migrations
├── database/          SQL migrations, seed SQL, schema documentation
├── uploads/           local media storage (products/)
├── docker/            Dockerfiles, nginx config
└── docs/              architecture & schema docs
```

## ⚡ One-click launch (Windows)

Just **double-click `start.bat`** in the project root — no manual commands needed. It will:

1. Check Python + Node are installed
2. Create the backend virtual environment and install dependencies (first run only)
3. Create `backend\.env` and seed the database if missing
4. Start the backend API (port 8000) and the storefront (port 5173) in their own windows
5. If **ngrok** is installed, start a tunnel to the **API** (port 8000) on your account's static domain — this brings the deployed GitHub Pages store back online — plus a best-effort tunnel to the storefront; it prints the URLs
6. Open your browser at http://localhost:5173

> The API tunnel URL is what the GitHub Pages build calls (`VITE_API_URL` in `.github/workflows/deploy.yml`) — keep them in sync in `start.bat`'s `NGROK_API_DOMAIN` if you ever change it.
> If ngrok isn't installed, the launcher warns but the local servers still work normally.
> This ngrok account routes every tunnel to its one static domain, and the free plan holds only one tunnel at a time — so the storefront share tunnel usually can't run while the API tunnel is up. That's fine: the deployed storefront is already public at https://dhairyaozaa.github.io/rare3/ (it just needs the API tunnel running). Closing the "Rare3 ngrok" windows stops the tunnels.

To stop everything, either press **`S` + Enter** in the launcher window, or double-click **`stop.bat`** — which works even if the launcher window is already closed. Closing the two server windows also stops them.

## 🚀 Quick start (local dev)

### 1. Backend

```bash
cd backend
python -m venv .venv && source .venv/Scripts/activate   # Windows; or .venv/bin/activate
pip install -r requirements.txt
python -m app.seed            # creates SQLite db, tables, admin & demo users (no demo catalog - built via the admin panel)
uvicorn app.main:app --reload --port 8000
```

- API docs (Swagger): http://localhost:8000/docs
- Seeded admin: `admin@rare3.com` / `admin123` — change in production!

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

- Storefront: http://localhost:5173
- Admin: http://localhost:5173/admin (sign in with the seeded admin)

### 3. Production (Docker)

```bash
cp .env.example .env          # fill secrets
docker compose up --build -d
```

Nginx serves the frontend build and proxies `/api` + `/uploads` to the API.

## 🔐 Security notes

- JWT access tokens (15 min) + refresh tokens, httpOnly refresh cookie
- bcrypt password hashing, role-based access control (`customer` / `admin`)
- Rate limiting on auth endpoints (slowapi)
- Pydantic input validation everywhere; parameterized SQL (SQLAlchemy)
- Secure headers via middleware; CORS allow-list
- Payments keys are **optional** — without keys the API gracefully serves COD only

## 📄 License

Proprietary — © Rare3. For demonstration purposes.
