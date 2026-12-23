# Helpdesk Ticketing System

![Helpdesk Ticketing System banner](assets/banner.svg)

A company-grade IT helpdesk built as a portfolio project: role-based ticket management with SLA timers, assignment, internal notes, categories, a knowledge base and a live dashboard. The backend is a layered, zero-dependency Node.js REST API; the frontend is strict TypeScript + React sources, plus a zero-build static UI the backend serves directly so the whole thing runs with one command.

> All seed data is **fictional** and labelled as such. Demo passwords below are for local use only.

![Dashboard mockup](assets/dashboard-mockup.svg)

## Features

- **Authentication and roles** — scrypt password hashing with per-user salts, HMAC-signed bearer tokens, login rate limiting, and three roles: `admin`, `agent`, `requester`. Self-registration always creates a requester; only admins grant staff roles.
- **Ticket workflow** — create, search, filter (status, priority, category, assignee, unassigned, SLA state), sort (newest, oldest, SLA due, priority) and paginate. A status state machine (`new → open → in_progress → waiting_on_requester → resolved → closed`, with reopening) rejects illegal transitions with HTTP 422.
- **SLA timers** — resolution targets by priority (critical 4h, high 8h, medium 24h, low 72h) with `on_track` / `at_risk` / `breached` / `met` states. Priority changes recalculate the due time and are audit-logged.
- **Assignment and categories** — staff assign tickets to active agents/admins (assigning a new ticket opens it); categories carry default priorities and ticket counts; admins manage categories.
- **Conversation** — public replies plus staff-only internal notes (hidden from requesters), first-response timestamping, and a per-ticket audit history for staff.
- **Knowledge base** — draft/published articles with slugs, tags, search and category filtering; drafts are invisible to requesters.
- **Dashboard** — totals, open/unassigned counts, breakdowns by status/priority/category, SLA health, average resolution time and agent workload. Requesters see a dashboard scoped to their own tickets.
- **Hardening** — security headers (CSP, `nosniff`, frame denial), JSON body size limits, path-traversal-safe static serving, one consistent error envelope, and password hashes never leave the server.

## Architecture

![Architecture diagram](assets/architecture.svg)

```text
frontend/src (TypeScript + React) ─┐
frontend/static (zero-build UI) ───┼─▶ REST API ─▶ routes ─▶ middleware (auth, limits)
                                   │            ─▶ controllers ─▶ services ─▶ store
PostgreSQL schema (db/) ───────────┘   (swap-in target for the in-memory store)
```

| Layer | Location |
| --- | --- |
| Routes / middleware | `src/routes/`, `src/middleware/` |
| Controllers | `src/controllers/` |
| Services (business rules) | `src/services/` — tickets, SLA, auth, articles, dashboard, catalogue |
| Store (seed + data access) | `src/store/inMemoryStore.js` |
| TypeScript frontend | `frontend/src/` — pages, components, hooks, typed API client |
| Static frontend | `frontend/static/` — served by the backend at `/` |
| Database design | `db/schema.sql`, `db/migrations/`, `db/seed.sql` |
| API contract | `openapi.yaml` |
| Tests | `tests/` — `node:test`, real HTTP |
| CI / containers | `.github/workflows/ci.yml`, `Dockerfile`, `docker-compose.yml` |

More detail: [architecture](docs/architecture.md) · [SLA policy](docs/sla-policy.md) · [API guide](docs/api.md) · [deployment](docs/deployment.md) · [testing](docs/testing.md) · [database](db/README.md)

## Tech stack

- **TypeScript (strict)** + React 18 + Vite for the frontend sources (`frontend/tsconfig.json` enables `strict`, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`)
- **Node.js 20+** backend with **zero runtime dependencies** (`node:http`, `node:crypto`)
- **PostgreSQL 16** schema with enums, partial SLA indexes, full-text search and migrations
- **Docker** + Docker Compose, **GitHub Actions** CI (Node 20/22 tests, frontend typecheck, image build)
- **OpenAPI 3.0** contract in `openapi.yaml`

## Quick start

No install step — the backend has no dependencies:

```bash
npm start
# open http://localhost:3000
```

Demo accounts (fictional seed data):

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@helpdesk.example` | `AdminDemo123!` |
| Agent | `agent@helpdesk.example` | `AgentDemo123!` |
| Requester | `requester@helpdesk.example` | `RequesterDemo123!` |

Docker:

```bash
docker build -t helpdesk-ticketing-system .
docker run --rm -p 3000:3000 helpdesk-ticketing-system
# or, with PostgreSQL alongside:
docker compose up --build
```

TypeScript frontend (optional dev mode with hot reload):

```bash
cd frontend && npm install && npm run dev   # http://localhost:5173, proxies /api to :3000
```

## API summary

Full contract in [`openapi.yaml`](openapi.yaml). All endpoints except health, register and login need `Authorization: Bearer <token>`.

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | public | Health check |
| POST | `/api/auth/register` | public | Create a requester account |
| POST | `/api/auth/login` | public | Sign in (rate limited) |
| GET | `/api/auth/me` | any user | Current profile |
| POST | `/api/auth/change-password` | any user | Change own password |
| GET | `/api/tickets` | any user | List/search/filter/sort/paginate (requesters: own only) |
| POST | `/api/tickets` | any user | Create a ticket (SLA stamped) |
| GET | `/api/tickets/:id` | owner or staff | Detail + comments (+ audit history for staff) |
| PATCH | `/api/tickets/:id` | owner/staff | Update; status/priority/assignment are staff-only |
| DELETE | `/api/tickets/:id` | admin | Delete a ticket |
| POST | `/api/tickets/:id/comments` | owner or staff | Public reply or internal note |
| GET/POST/DELETE | `/api/categories[/:id]` | any / admin | Category management |
| GET/PATCH | `/api/users[/:id]` | staff / admin | Directory, role and active management |
| GET/POST/PATCH/DELETE | `/api/articles[/:id]` | any / staff / admin | Knowledge base (drafts staff-only) |
| GET | `/api/dashboard` | any user | Statistics (scoped for requesters) |

## Testing

```bash
npm test        # 39 tests: auth, tickets, SLA maths, articles, HTTP hardening
npm run check   # syntax checks
```

Tests boot the real HTTP server on an ephemeral port with fresh fictional seed data — no mocks of the transport layer. Coverage includes role isolation, the status state machine, internal-note visibility, SLA state transitions, token tamper rejection and path-traversal blocking. See [docs/testing.md](docs/testing.md).

## Honest limits

- **In-memory store.** The runnable demo keeps data in memory and resets on restart. This is a deliberate swap point: services depend only on the store interface, and `db/schema.sql` + migrations + Compose provide the PostgreSQL target. The Compose database validates the schema; the app does not yet read from it.
- **TypeScript verification.** The `frontend/src` sources pass strict `tsc --noEmit` (verified locally with TypeScript 5.6). `vite.config.ts` typechecking needs Vite installed, which CI does (`cd frontend && npm install && npm run typecheck`). The zero-build static UI is what the backend serves by default.
- **Demo auth secret.** `AUTH_SECRET` has a labelled demo default; set a long random value for any real deployment. Tokens are bearer credentials — use TLS in production.
- **Not included (future work):** email notifications, file attachments, first-response SLA enforcement, password-reset emails, and the PostgreSQL repository implementation.

## What I learned

- Modelling a ticket lifecycle as an explicit transition table makes illegal states unrepresentable through the API and gives clean 422 errors instead of silent corruption.
- SLA logic is easiest to trust as a small pure module: due-time and state calculations unit-test without HTTP, while integration tests prove the wiring.
- Role checks belong in the service layer, not the routes — a new endpoint cannot accidentally skip them.
- Writing the PostgreSQL schema alongside the in-memory store forced the data model to be honest (constraints, indexes for the actual query patterns, audit history that survives deletion).
- Zero-dependency Node is very capable for a focused API, but hand-rolled routing/validation must stay small, consistent and well tested.

## Author

**Aryan Gupta** — [github.com/aryangupta-au](https://github.com/aryangupta-au)
Master's in Networking in Cybersecurity; building software, IT support and cybersecurity portfolio projects for Australian graduate roles.

## Licence

MIT — see [LICENSE](LICENSE).
