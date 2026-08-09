# Database

## Layout

- **Migrations** — managed by Alembic in `backend/alembic/` (`alembic upgrade head`).
  The initial schema migration is `backend/alembic/versions/66a27bcd9e68_initial_schema.py`.
- **Schema reference** — see [`docs/SCHEMA.md`](../docs/SCHEMA.md) for the full entity model, enums, indexes and the stock-deduction flow.
- **Seeding** — `cd backend && python -m app.seed` creates tables (dev) and loads:
  - users: `admin@rare3.com / admin123`, `demo@rare3.com / customer123`
  - coupons: `WELCOME10`, `GREEN25`, `BULK500`
  - an admin notification
  - The catalog (products, categories, brands) starts **empty** — it is built by the admin from the admin panel (categories, products, image uploads).

## Engines

| Environment | URL | Notes |
|---|---|---|
| Local dev | `sqlite:///./rare3.db` | zero-setup, tables auto-created on startup |
| Production | `postgresql+psycopg2://rare3:rare3@db:5432/rare3` | managed by docker-compose; schema via `alembic upgrade head` |

Set `DATABASE_URL` in `backend/.env` (or root `.env` for Docker).
