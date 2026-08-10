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

## ⚡ How It Works

- **Frontend** → deployed to **GitHub Pages** at https://dhairyaozaa.github.io/rare3/
- **Backend** → runs **only on your laptop**, exposed to the internet via a
  **Cloudflare Tunnel** (free, no account needed)
- **Database** → SQLite, stored on your laptop

The frontend talks to the backend at a public `https://*.trycloudflare.com` URL.
That URL is baked into the frontend at build time through `VITE_API_URL`, and
`start.bat` keeps `.github/workflows/deploy.yml` in sync automatically.

## 🚀 Quick Start

### Step 1 — Start the backend + tunnel

Double-click **`start.bat`**. It will:

1. Create the Python venv and install backend dependencies (first run)
2. Start the API on `http://127.0.0.1:8000` — bound to your laptop **only**
3. Download `cloudflared` (first run only) and open a Cloudflare Tunnel
4. Detect the new public URL and **auto-update `.github/workflows/deploy.yml`**
5. Ask whether you want to commit & push that URL to GitHub right away

### Step 2 — Deploy the URL to GitHub Pages

The tunnel URL changes every restart, so after each `start.bat` run the
frontend must be rebuilt with the new URL. Answer **`y`** when `start.bat`
asks, or do it yourself:

```bash
git add .github/workflows/deploy.yml
git commit -m "Update API URL"
git push
```

GitHub Actions rebuilds and deploys the site (2–3 minutes).

> 💡 **Skip the rebuild?** While the tunnel URL is unchanged you never need to
> redeploy. After a restart you can also point the **already-deployed** site at
> the new backend in seconds — open the browser console on the deployed site
> and run:
>
> ```js
> localStorage.setItem("rare3_api_base", "https://xxxx.trycloudflare.com/api/v1")
> ```
>
> then refresh the page. The override auto-expires after a week; clear it any
> time with `localStorage.removeItem("rare3_api_base")` to revert to the
> baked-in URL.

### Step 3 — Use the site

- **Store**: https://dhairyaozaa.github.io/rare3/
- **Admin**: https://dhairyaozaa.github.io/rare3/admin
- **Login**: `admin@rare3.com` / `admin123`

> ⚠️ Keep the `start.bat` window **and** the tunnel window open while using
> the site — the backend lives on your laptop. When you're done, double-click
> **`stop.bat`**.

## 🛠 Local Development

For frontend-only work you don't need the tunnel at all — the Vite dev server
proxies `/api` and `/uploads` to the local backend:

```bash
# Terminal 1 — backend
cd backend
python -m venv .venv && source .venv/Scripts/activate
pip install -r requirements.txt
python -m app.seed
uvicorn app.main:app --reload --port 8000

# Terminal 2 — frontend
cd frontend
npm install
npm run dev        # http://localhost:5173
```

## 🧰 Troubleshooting

| Symptom | Fix |
|---|---|
| Site loads but API calls fail | The tunnel URL changed → redeploy (Step 2) or set the `rare3_api_base` override above |
| CORS errors in the browser console | The backend isn't running, or it's an old process — re-run `start.bat`. Tunnel origins are allow-listed via `CORS_ORIGIN_REGEX` in `backend/app/core/config.py` |
| `npm ci` fails in GitHub Actions | `frontend/package-lock.json` must be committed (lockfile install) |
| Logged out after a tunnel URL change | The httpOnly refresh cookie is scoped to the old `*.trycloudflare.com` host — just log in again |
| Backend won't start | Check the "Rare3 Backend" window. `.env` must stay `ENVIRONMENT=development` (production mode refuses the default secret key) |

## 🔒 Want one permanent URL?

Quick tunnels (`*.trycloudflare.com`) change on every restart. With a free
[Cloudflare account](https://dash.cloudflare.com) and a domain you can run a
**named tunnel** that keeps the same URL forever — set `VITE_API_URL` once and
never redeploy again:

```bash
cloudflared tunnel login
cloudflared tunnel create rare3
cloudflared tunnel route dns rare3 rare3.example.com
cloudflared tunnel run rare3   # defaults to http://localhost:8000
```

See https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/
for details.

## 🔐 Security notes

- JWT access tokens (15 min) + refresh tokens, httpOnly refresh cookie
- bcrypt password hashing, role-based access control (`customer` / `admin`)
- Rate limiting on auth endpoints (slowapi)
- Pydantic input validation everywhere; parameterized SQL (SQLAlchemy)
- Secure headers via middleware; CORS allow-list
- Payments keys are **optional** — without keys the API gracefully serves COD only

## 📄 License

Proprietary — © Rare3. For demonstration purposes.
