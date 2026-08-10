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

## ⚡ Deployment Setup

### How it works

The site is deployed to **GitHub Pages** at https://dhairyaozaa.github.io/rare3/
The backend API runs locally and is exposed via **ngrok** tunnel.

### Starting the backend

Just **double-click `start.bat`** in the project root — no manual commands needed. It will:

1. Check Python is installed
2. Create the backend virtual environment and install dependencies (first run only)
3. Create `backend\.env` and seed the database if missing
4. Start the backend API (port 8000)
5. If **ngrok** is installed, start a tunnel to the API on your account's static domain
6. The GitHub Pages site at https://dhairyaozaa.github.io/rare3/ will now work!

> **Important:** The ngrok domain in `start.bat` must match the `VITE_API_URL` in `.github/workflows/deploy.yml`

### Stopping the backend

Double-click **`stop.bat`** to stop the backend and ngrok tunnel.

### Live site

Once `start.bat` is running with ngrok active:
- **Storefront**: https://dhairyaozaa.github.io/rare3/
- **API docs**: https://quench-preteen-catalyze.ngrok-free.dev/docs
- **Admin login**: admin@rare3.com / admin123

## 🚀 Quick start

### 1. Backend (required)

```bash
cd backend
python -m venv .venv && source .venv/Scripts/activate   # Windows; or .venv/bin/activate
pip install -r requirements.txt
python -m app.seed            # creates SQLite db, tables, admin & demo users
uvicorn app.main:app --reload --port 8000
```

Or just run `start.bat` on Windows — it handles everything automatically.

### 2. Access the site

- **Live site**: https://dhairyaozaa.github.io/rare3/
- **API docs**: http://localhost:8000/docs (or via ngrok)
- **Admin**: https://dhairyaozaa.github.io/rare3/admin
- **Seeded admin**: `admin@rare3.com` / `admin123`

## 🔐 Security notes

- JWT access tokens (15 min) + refresh tokens, httpOnly refresh cookie
- bcrypt password hashing, role-based access control (`customer` / `admin`)
- Rate limiting on auth endpoints (slowapi)
- Pydantic input validation everywhere; parameterized SQL (SQLAlchemy)
- Secure headers via middleware; CORS allow-list
- Payments keys are **optional** — without keys the API gracefully serves COD only

## 📄 License

Proprietary — © Rare3. For demonstration purposes.
