# Deployment

## Option 1 — plain Node (simplest)

```bash
npm start            # http://localhost:3000, zero dependencies to install
```

## Option 2 — Docker

```bash
docker build -t helpdesk-ticketing-system .
docker run --rm -p 3000:3000 -e AUTH_SECRET="$(openssl rand -hex 32)" helpdesk-ticketing-system
```

The image runs as the non-root `node` user and includes a `/api/health` healthcheck.

## Option 3 — Docker Compose (app + PostgreSQL)

```bash
AUTH_SECRET="$(openssl rand -hex 32)" docker compose up --build
```

Compose starts PostgreSQL 16 and applies `db/schema.sql` on first boot. Note the honest limit: the app currently runs on its in-memory store, so the database container is there to validate the schema and for the planned repository swap — ticket data still resets when the app restarts.

## Production checklist (before real users)

- Set a long random `AUTH_SECRET`; the default is a labelled demo value.
- Terminate TLS in front of the app (reverse proxy or platform) — tokens are bearer credentials.
- Swap the in-memory store for the PostgreSQL repository and run migrations.
- Replace demo seed accounts; never ship the fictional passwords.
- Add email notifications, backups and log aggregation.
