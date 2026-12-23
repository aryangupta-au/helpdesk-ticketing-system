-- Helpdesk Ticketing System — PostgreSQL schema (production data layer design).
-- The runnable demo uses an in-memory store behind the same service interface;
-- this schema is the swap-in target. Requires PostgreSQL 14+.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TYPE user_role AS ENUM ('admin', 'agent', 'requester');
CREATE TYPE ticket_priority AS ENUM ('critical', 'high', 'medium', 'low');
CREATE TYPE ticket_status AS ENUM ('new', 'open', 'in_progress', 'waiting_on_requester', 'resolved', 'closed');
CREATE TYPE article_status AS ENUM ('draft', 'published');

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  email         CITEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,               -- scrypt$salt$hash, never plaintext
  role          user_role NOT NULL DEFAULT 'requester',
  department    TEXT NOT NULL DEFAULT 'General',
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE categories (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name             TEXT UNIQUE NOT NULL,
  description      TEXT NOT NULL DEFAULT '',
  default_priority ticket_priority NOT NULL DEFAULT 'medium',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE SEQUENCE ticket_reference_seq START 1001;

CREATE TABLE tickets (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference         TEXT UNIQUE NOT NULL DEFAULT ('HD-' || nextval('ticket_reference_seq')),
  title             TEXT NOT NULL CHECK (char_length(title) BETWEEN 5 AND 140),
  description       TEXT NOT NULL CHECK (char_length(description) BETWEEN 10 AND 5000),
  status            ticket_status NOT NULL DEFAULT 'new',
  priority          ticket_priority NOT NULL DEFAULT 'medium',
  category_id       UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  requester_id      UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assignee_id       UUID REFERENCES users(id) ON DELETE SET NULL,
  sla_due_at        TIMESTAMPTZ NOT NULL,
  first_response_at TIMESTAMPTZ,
  resolved_at       TIMESTAMPTZ,
  closed_at         TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT resolved_after_created CHECK (resolved_at IS NULL OR resolved_at >= created_at),
  CONSTRAINT closed_after_resolved CHECK (closed_at IS NULL OR resolved_at IS NULL OR closed_at >= resolved_at)
);

CREATE TABLE ticket_comments (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id  UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_id  UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  body       TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 5000),
  internal   BOOLEAN NOT NULL DEFAULT FALSE,  -- staff-only notes
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE knowledge_articles (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        TEXT UNIQUE NOT NULL,
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  status      article_status NOT NULL DEFAULT 'draft',
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  tags        TEXT[] NOT NULL DEFAULT '{}',
  author_id   UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id  UUID NOT NULL,                   -- no FK: history survives ticket deletion
  actor_id   UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  action     TEXT NOT NULL,
  detail     TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes matching the API's filter/sort patterns.
CREATE INDEX idx_tickets_status        ON tickets (status);
CREATE INDEX idx_tickets_priority      ON tickets (priority);
CREATE INDEX idx_tickets_assignee_open ON tickets (assignee_id) WHERE status IN ('new','open','in_progress','waiting_on_requester');
CREATE INDEX idx_tickets_requester     ON tickets (requester_id, created_at DESC);
CREATE INDEX idx_tickets_sla_due       ON tickets (sla_due_at) WHERE status IN ('new','open','in_progress','waiting_on_requester');
CREATE INDEX idx_tickets_category      ON tickets (category_id);
CREATE INDEX idx_comments_ticket       ON ticket_comments (ticket_id, created_at);
CREATE INDEX idx_articles_status       ON knowledge_articles (status, updated_at DESC);
CREATE INDEX idx_articles_tags         ON knowledge_articles USING GIN (tags);
CREATE INDEX idx_audit_ticket          ON audit_log (ticket_id, created_at);
CREATE INDEX idx_tickets_search        ON tickets USING GIN (to_tsvector('english', title || ' ' || description));
