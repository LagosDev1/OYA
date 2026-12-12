# Oya 🛵

**Whatever you need, we go bring am.**
Food delivery for towns and remote areas the big apps don't serve — one platform, four apps:

| App | URL (dev) | Who | What they do |
|---|---|---|---|
| **Customer** | `http://localhost:3000` | Customers | Browse kitchens, view dishes in 3D, see live stock, order, pay cash/online, track live, rate |
| **Kitchen** | `/vendor` | Vendors | Live order board with sound alerts, accept/reject, update menu, **prices and portions left**, open/close |
| **Rider** | `/rider` | Riders | Go online, get job alerts, accept, pick up, deliver, record cash |
| **Admin** | `/admin` | Oya team | Stats, all orders, cancel/reassign, approve/suspend kitchens |

In production each app gets its own subdomain from one deployment (`vendor.oya.ng`, `rider.oya.ng`, `admin.oya.ng`) via `apps/web/src/proxy.ts`.

## Run it locally

Needs **Node 22** (20.9+ works). Nothing else — no Docker, no database install.

```bash
npm install
npm run dev
```

- Web: http://localhost:3000 · API: http://localhost:4000
- The API uses an embedded Postgres (PGlite) in dev and seeds 5 demo kitchens, 3 riders and an admin.
- Login is phone + OTP. In dev the code is always **123456** and the login screens have one-tap demo accounts.

Try it: open the customer app and the kitchen app side by side, place an order, and watch it move in real time.

## Architecture (built for heavy traffic)

```
          CDN / edge (Vercel, Cloudflare)
                    │
     Next.js 16 web ─┤  customer · vendor · rider · admin (static shell + client data)
                    │
            Load balancer (nginx / ALB, sticky for websockets)
          ┌─────────┼─────────┐
       API #1    API #2    API #N      Fastify 5 + Socket.IO (stateless, scale horizontally)
          └────┬────┴────┬────┘
            Redis          PostgreSQL (+ read replicas, PgBouncer)
   cache · rate limits ·   orders, menus, users
   Socket.IO fan-out
```

**Why these choices**

- **Fastify** — one of the fastest Node.js HTTP frameworks; schema-validated with **Zod**.
- **PostgreSQL + Drizzle ORM** — typed SQL, real transactions, versioned migrations in `apps/api/drizzle`.
- **No overselling, ever.** Stock is reserved with a conditional `UPDATE … WHERE quantity >= wanted` inside the order transaction. Two customers can't buy the last plate.
- **No lost or double status updates.** Every status change is `UPDATE … WHERE status = <expected>`; riders claim jobs with `WHERE rider_id IS NULL`, so the first rider wins and the rest are told immediately.
- **One shared state machine** (`packages/shared`) defines which role can move an order to which status — used by both API and UI. It already has `service_type` so logistics and laundry slot in later.
- **Redis** (optional in dev) — read-through cache for kitchen lists and menus, shared rate limits, and the Socket.IO adapter so events reach clients on every API replica.
- **CDN-friendly reads** — public endpoints send `s-maxage` + `stale-while-revalidate`, so a CDN absorbs most browsing traffic.
- **Background sweeper** auto-cancels orders a kitchen ignores (default 5 min) and restores the stock. Safe to run on every replica.
- **Security** — OTP codes hashed and rate limited, JWT sessions, role-based access on every route, Paystack webhook signature check, only gateway references stored (no card data).
- **Low bandwidth** — 3D food is generated in code (no model files), Three.js loads only on pages that use it, and each 3D view only renders while on screen.

**Frontend:** Next.js 16 (App Router), React 19, Tailwind CSS 4, Motion (animations), Lenis (smooth scroll), React Three Fiber + Drei (3D), Zustand (cart and sessions), Socket.IO client.

## Project layout

```
apps/
  api/        Fastify API, Socket.IO, Drizzle schema + migrations, seed data
  web/        Next.js app: customer, /vendor, /rider, /admin
packages/
  shared/     Order state machine, Zod schemas, types shared by api + web
docker-compose.yml   Postgres + Redis + 2 API replicas behind nginx + web
```

## Production-like stack

```bash
docker compose up --build
```

## Configuration

`apps/api/.env.example` and `apps/web/.env.example` list every setting. Key ones:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres. Empty = embedded PGlite (dev only) |
| `REDIS_URL` | Enables shared cache, rate limits and multi-instance realtime |
| `JWT_SECRET` | Required in production |
| `PAYSTACK_SECRET_KEY` | Real online payments. Empty = simulated |
| `NEXT_PUBLIC_API_URL` | Where the web app finds the API |

## Changing the database

Edit `apps/api/src/db/schema.ts`, then `npm run db:generate`. Migrations run automatically when the API starts.

## Roadmap

- SMS delivery for OTP (Termii / Africa's Talking) — hook is in `routes/auth.ts`
- Push notifications (FCM) with SMS fallback
- Offline queue for rider status updates
- Vendor photo uploads (S3/R2 + image CDN)
- Promo codes (table exists), saved addresses, delivery zones
- Phase 2 Logistics and Phase 3 Laundry on the same order engine
