# Database

## Layout

- **Migrations** — managed by Alembic in `backend/alembic/` (`alembic upgrade head`).
  The initial schema migration is `backend/alembic/versions/66a27bcd9e68_initial_schema.py`.
- **Schema reference** — see [`docs/SCHEMA.md`](../docs/SCHEMA.md) for the full entity model, enums, indexes and the stock-deduction flow.
- **Seeding** — `cd backend && python -m app.seed` creates tables (dev) and loads:
  - 63 demo products across 8 categories with generated SVG imagery
  - brands (TerraLine, Verde, Rare3 B2B)
  - users: `admin@rare3.com / admin123`, `demo@rare3.com / customer123`
  - coupons: `WELCOME10`, `GREEN25`, `BULK500`
  - sample approved reviews (ratings power the star displays)

## Engines

| Environment | URL | Notes |
|---|---|---|
| Local dev | `sqlite:///./rare3.db` | zero-setup, tables auto-created on startup |
| Production | `postgresql+psycopg2://rare3:rare3@db:5432/rare3` | managed by docker-compose; schema via `alembic upgrade head` |

Set `DATABASE_URL` in `backend/.env` (or root `.env` for Docker).
