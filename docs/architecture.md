# Architecture

![Architecture diagram](../assets/architecture.svg)

## Layers

| Layer | Location | Responsibility |
| --- | --- | --- |
| Routes | `src/routes/router.js` | Declarative route table; marks public vs authenticated endpoints |
| Middleware | `src/middleware/http.js` | Bearer auth, login rate limiting, security headers, JSON body limits |
| Controllers | `src/controllers/controllers.js` | Thin HTTP adapters: parse input, call a service, shape the response |
| Services | `src/services/` | All business rules: tickets, SLA, auth, articles, dashboard, catalogue |
| Store | `src/store/inMemoryStore.js` | Data access behind a plain interface, with fictional seed data |
| Frontend (TS) | `frontend/src/` | React + strict TypeScript: pages, components, hooks, typed API client |
| Frontend (static) | `frontend/static/` | Zero-build UI served directly by the backend so the demo runs anywhere |

## Key decisions

- **Zero runtime dependencies.** The backend uses only `node:http`, `node:crypto` and friends. That keeps `docker build` and CI fast and removes supply-chain risk for a portfolio demo, at the cost of hand-rolled routing and validation (kept small and tested).
- **Services own the rules, controllers stay thin.** Role checks live in services so they cannot be bypassed by adding a new route.
- **Store interface as the database swap point.** Services never import the in-memory store directly; they receive it. A PostgreSQL repository implementing the same shape (see `db/schema.sql`) drops in without controller changes.
- **SLA computed in one pure module** (`src/services/slaService.js`) so the policy is unit-testable without HTTP.
- **Audit log on every ticket mutation** (create, assign, status, priority, comment, delete) mirrors what a real service desk needs for accountability.

## Request flow

```text
Browser ──Bearer token──▶ router ──▶ auth middleware ──▶ controller ──▶ service ──▶ store
                                                        ◀── JSON (or error envelope) ──
```

Errors always use one envelope: `{ "error": { "code", "message", "details?" } }`.
