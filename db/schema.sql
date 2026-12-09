-- Bravewood Office Gift Exchange — Optimized Standalone PostgreSQL Schema
-- Note: For full Supabase setup with RLS policies and RPCs, run db/supabase_schema.sql

CREATE OR REPLACE FUNCTION public.uuid_generate_v7()
RETURNS UUID
LANGUAGE SQL
VOLATILE
SET search_path = pg_catalog
AS $$
    SELECT (
        lpad(to_hex(floor(extract(epoch FROM clock_timestamp()) * 1000)::BIGINT), 12, '0')
        || '7'
        || substr(replace(gen_random_uuid()::TEXT, '-', ''), 14, 19)
    )::UUID;
$$;

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT public.uuid_generate_v7(),
    full_name TEXT NOT NULL,
    email TEXT UNIQUE,
    department TEXT NOT NULL DEFAULT 'General',
    work_mode TEXT NOT NULL CHECK (work_mode IN ('onsite', 'remote')) DEFAULT 'onsite',
    role TEXT NOT NULL CHECK (role IN ('staff', 'admin')) DEFAULT 'staff',
    wishlist_notes TEXT NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS events (
    id UUID PRIMARY KEY DEFAULT public.uuid_generate_v7(),
    title TEXT NOT NULL,
    budget_limit NUMERIC(12, 2),
    exchange_date TIMESTAMPTZ NOT NULL,
    matching_locked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS matches (
    id UUID PRIMARY KEY DEFAULT public.uuid_generate_v7(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    giver_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('pending', 'sent', 'received')) DEFAULT 'pending',
    giver_marked_sent_at TIMESTAMPTZ,
    received_at TIMESTAMPTZ,
    last_reminded_at TIMESTAMPTZ,
    thank_you_note TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT no_self_match CHECK (giver_id <> receiver_id),
    CONSTRAINT unique_giver_per_event UNIQUE (event_id, giver_id),
    CONSTRAINT unique_receiver_per_event UNIQUE (event_id, receiver_id)
);

CREATE TABLE IF NOT EXISTS locked_pairs (
    id UUID PRIMARY KEY DEFAULT public.uuid_generate_v7(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    giver_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT locked_no_self_match CHECK (giver_id <> receiver_id),
    CONSTRAINT unique_locked_giver UNIQUE (event_id, giver_id),
    CONSTRAINT unique_locked_receiver UNIQUE (event_id, receiver_id)
);

CREATE TABLE IF NOT EXISTS exclusions (
    id UUID PRIMARY KEY DEFAULT public.uuid_generate_v7(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    giver_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mutual BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT exclusion_no_self_match CHECK (giver_id <> receiver_id),
    CONSTRAINT unique_exclusion_pair UNIQUE (event_id, giver_id, receiver_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT public.uuid_generate_v7(),
    event_id UUID REFERENCES events(id) ON DELETE CASCADE,
    admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    details JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Foreign key, composite, and partial indexes
CREATE UNIQUE INDEX IF NOT EXISTS users_lower_email_idx ON users (lower(email)) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS users_active_name_idx ON users (full_name) WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS matches_event_created_idx ON matches (event_id, created_at, id);
CREATE INDEX IF NOT EXISTS matches_giver_id_idx ON matches (giver_id);
CREATE INDEX IF NOT EXISTS matches_receiver_id_idx ON matches (receiver_id);
CREATE INDEX IF NOT EXISTS matches_event_pending_idx ON matches (event_id, id) WHERE status <> 'received';

CREATE INDEX IF NOT EXISTS locked_pairs_event_created_idx ON locked_pairs (event_id, created_at, id);
CREATE INDEX IF NOT EXISTS locked_pairs_giver_id_idx ON locked_pairs (giver_id);
CREATE INDEX IF NOT EXISTS locked_pairs_receiver_id_idx ON locked_pairs (receiver_id);

CREATE INDEX IF NOT EXISTS exclusions_event_created_idx ON exclusions (event_id, created_at, id);
CREATE INDEX IF NOT EXISTS exclusions_giver_id_idx ON exclusions (giver_id);
CREATE INDEX IF NOT EXISTS exclusions_receiver_id_idx ON exclusions (receiver_id);

CREATE INDEX IF NOT EXISTS audit_logs_event_created_desc_idx ON audit_logs (event_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS audit_logs_admin_id_idx ON audit_logs (admin_id) WHERE admin_id IS NOT NULL;
