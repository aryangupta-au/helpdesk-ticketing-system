# API guide

Full contract: [`openapi.yaml`](../openapi.yaml). Base URL locally: `http://localhost:3000`.

## Authentication

```bash
# Sign in (fictional demo account)
curl -s -X POST localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"agent@helpdesk.example","password":"AgentDemo123!"}'
# → { "user": { ... }, "token": "<bearer token>" }

TOKEN=<token from above>
curl -s localhost:3000/api/dashboard -H "Authorization: Bearer $TOKEN"
```

## Common flows

```bash
# Create a ticket
curl -s -X POST localhost:3000/api/tickets -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"title":"Monitor flickering","description":"Second monitor flickers every few seconds.","categoryId":"cat_hardware","priority":"high"}'

# Search + filter + paginate
curl -s "localhost:3000/api/tickets?search=vpn&status=open&sort=slaDue&page=1&pageSize=20" \
  -H "Authorization: Bearer $TOKEN"

# Assign and move through the workflow (staff only)
curl -s -X PATCH localhost:3000/api/tickets/tkt_seed4 -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"assigneeId":"usr_agent2","status":"in_progress"}'

# Internal note (staff only, hidden from requesters)
curl -s -X POST localhost:3000/api/tickets/tkt_seed4/comments -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"body":"Checking mailbox permissions.","internal":true}'
```

## Conventions

- Errors: `{ "error": { "code": "bad_request", "message": "..." } }` with matching HTTP status (400 validation, 401 auth, 403 permission, 404 missing, 409 conflict, 422 illegal status transition, 429 rate limited).
- Lists return `{ "data": [...], "pagination": { "page", "pageSize", "total", "totalPages" } }`.
- Tickets can be addressed by id (`tkt_...`) or human reference (`HD-1001`); articles by id or slug.
- Requesters only ever see their own tickets and published articles; internal notes and audit history are staff-only.
