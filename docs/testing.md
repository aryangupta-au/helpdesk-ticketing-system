# Testing

```bash
npm test        # node:test suite — real HTTP against an ephemeral port
npm run check   # syntax check for server, app and static frontend
```

## What is covered

| File | Focus |
| --- | --- |
| `tests/auth.test.js` | Sign-in for all roles, no account enumeration, hash non-exposure, registration role forcing, duplicate emails, password change, admin role management |
| `tests/tickets.test.js` | Creation defaults and SLA stamping, requester isolation, search/filter/sort/pagination, assignment rules, status transition machine, internal-note visibility, first-response stamping, admin-only delete |
| `tests/sla.test.js` | SLA policy maths (on_track / at_risk / breached / met), scrypt hashing, token signing and tamper rejection, dashboard aggregation and scoping |
| `tests/articles-and-http.test.js` | Draft vs published visibility, article search/tags, category guards, JSON 404s, security headers, static serving and path-traversal blocking, invalid JSON |

Each test file boots a fresh server with fresh seed data, so tests are independent and order-free. The suite takes roughly 15 seconds, mostly scrypt hashing of seed passwords — a deliberate cost of realistic password storage.

## Frontend typechecking

The TypeScript frontend has a strict `tsconfig.json`. Typecheck it with:

```bash
cd frontend && npm install && npm run typecheck
```

CI (`.github/workflows/ci.yml`) runs the backend tests on Node 20 and 22, the frontend typecheck, and a Docker image build on every push and pull request.
