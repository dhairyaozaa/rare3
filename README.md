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

### Architecture

- **Frontend**: Deployed to **GitHub Pages** at https://dhairyaozaa.github.io/rare3/
- **Backend**: Deployed to **Render** (free hosting) at a permanent URL
- **Database**: SQLite (stored on Render's disk)

### Deploy the Backend to Render

1. **Create a Render account** at https://render.com
2. **Connect your GitHub repository**
3. **Create a new Web Service**:
   - Select your repository
   - Set **Runtime** to Python
   - Set **Build Command**: `pip install -r backend/requirements.txt`
   - Set **Start Command**: `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Set **Environment Variables**:
     - `ENVIRONMENT` = `production`
     - `SECRET_KEY` = (generate a strong random key)
     - `DATABASE_URL` = `sqlite:///./rare3.db`
4. **Deploy** and note your service URL (e.g., `https://rare3-api.onrender.com`)

### Update the Frontend to Connect to Your Backend

1. Open `.github/workflows/deploy.yml`
2. Update `VITE_API_URL` with your Render URL:
   ```yaml
   VITE_API_URL: https://your-service-name.onrender.com/api/v1
   ```
3. Commit and push to trigger a new deployment

### Local Development

Double-click **`start.bat`** to run both frontend and backend locally:
- Frontend: http://localhost:5173
- Backend: http://localhost:8000
- API docs: http://localhost:8000/docs

Double-click **`stop.bat`** to stop all servers.

## 🚀 Quick start

### 1. Local Development

Just run `start.bat` on Windows — it handles everything automatically:

```bash
# Or manually:
cd backend
python -m venv .venv && source .venv/Scripts/activate
pip install -r requirements.txt
python -m app.seed
uvicorn app.main:app --reload --port 8000
```

### 2. Access the site

- **Live site**: https://dhairyaozaa.github.io/rare3/
- **Local frontend**: http://localhost:5173
- **Local API docs**: http://localhost:8000/docs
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
