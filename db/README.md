# Database

The runnable demo keeps data in memory (`src/store/inMemoryStore.js`) so it works with zero setup. This folder holds the production PostgreSQL design that the in-memory store mirrors.

## Applying the schema

```bash
createdb helpdesk
psql -d helpdesk -c 'CREATE EXTENSION IF NOT EXISTS citext; CREATE EXTENSION IF NOT EXISTS pgcrypto;'
psql -d helpdesk -f db/schema.sql
psql -d helpdesk -f db/seed.sql   # fictional sample data; replace placeholder password hashes first
```

Or use Docker Compose, which starts PostgreSQL 16 alongside the app:

```bash
docker compose up --build
```

## Design notes

- Enum types for roles, priorities, statuses and article states keep invalid values out at the database level, matching the API validation.
- `tickets.sla_due_at` is stored (not computed on read) so breach queries are simple indexed range scans; partial indexes cover open tickets only.
- `audit_log.ticket_id` deliberately has no foreign key so history survives ticket deletion.
- A GIN full-text index supports the ticket search endpoint; a GIN array index supports knowledge-base tag filtering.
- Migrations are numbered and append-only (`db/migrations/`). `001_initial_schema.sql` points at `schema.sql`; later changes get their own files.
