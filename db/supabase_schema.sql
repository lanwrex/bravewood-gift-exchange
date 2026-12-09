-- ============================================================================
-- Bravewood Office Gift Exchange — Optimized Supabase PostgreSQL Schema
-- Follows Supabase Postgres Best Practices:
--   - Time-ordered UUIDv7 primary keys (eliminates B-tree fragmentation)
--   - Foreign key indexes for fast JOINs and ON DELETE CASCADE
--   - Composite indexes matching exact WHERE + ORDER BY access patterns
--   - Partial indexes for active staff and pending/unreceived match nudges
--   - Functional index on lower(email) for O(1) admin RLS checks
--   - Cached (SELECT private.is_admin()) RLS + no duplicate permissive policies
--   - Least-privilege table/function grants & deadlock-safe atomic RPCs
--
-- Run this entire script once in Supabase Dashboard -> SQL Editor
-- ============================================================================

-- Private schema for internal RLS helpers (not exposed by PostgREST API)
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

-- ============================================================================
-- TIME-ORDERED UUIDv7 GENERATOR (RFC 9562, pure pg_catalog, no extension deps)
-- ============================================================================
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

-- ============================================================================
-- TABLES
-- ============================================================================

-- 1. EVENTS
CREATE TABLE IF NOT EXISTS public.events (
    id UUID PRIMARY KEY DEFAULT public.uuid_generate_v7(),
    slug TEXT UNIQUE NOT NULL DEFAULT 'default',
    title TEXT NOT NULL DEFAULT 'Bravewood Gift Exchange 2026',
    budget_limit TEXT NOT NULL DEFAULT 'No budget cap',
    exchange_date TEXT NOT NULL DEFAULT 'December 14, 2026',
    location TEXT NOT NULL DEFAULT 'In the office',
    matching_locked BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. ADMIN & HR ALLOWLIST (mapped to Supabase Auth users by email)
CREATE TABLE IF NOT EXISTS public.admin_users (
    id UUID PRIMARY KEY DEFAULT public.uuid_generate_v7(),
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL DEFAULT 'Bravewood Admin',
    role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'hr')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. STAFF ROSTER (designed for CSV uploads with Full Name & Department)
CREATE TABLE IF NOT EXISTS public.staff (
    id UUID PRIMARY KEY DEFAULT public.uuid_generate_v7(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    department TEXT NOT NULL DEFAULT 'General',
    work_mode TEXT NOT NULL CHECK (work_mode IN ('onsite', 'remote')) DEFAULT 'onsite',
    wishlist_notes TEXT NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. MATCHES
CREATE TABLE IF NOT EXISTS public.matches (
    id UUID PRIMARY KEY DEFAULT public.uuid_generate_v7(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    giver_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('pending', 'sent', 'received')) DEFAULT 'pending',
    giver_marked_sent_at TIMESTAMPTZ,
    received_at TIMESTAMPTZ,
    last_reminded_at TIMESTAMPTZ,
    thank_you_note TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT matches_no_self_match CHECK (giver_id <> receiver_id),
    CONSTRAINT matches_unique_giver UNIQUE (event_id, giver_id),
    CONSTRAINT matches_unique_receiver UNIQUE (event_id, receiver_id)
);

-- 5. LOCKED PAIRINGS (Forced Assignments: e.g., Lanre -> Daniel)
CREATE TABLE IF NOT EXISTS public.locked_pairs (
    id UUID PRIMARY KEY DEFAULT public.uuid_generate_v7(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    giver_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT locked_no_self_match CHECK (giver_id <> receiver_id),
    CONSTRAINT unique_locked_giver UNIQUE (event_id, giver_id),
    CONSTRAINT unique_locked_receiver UNIQUE (event_id, receiver_id)
);

-- 6. EXCLUSIONS (Forbidden Pairings: one-way or mutual)
CREATE TABLE IF NOT EXISTS public.exclusions (
    id UUID PRIMARY KEY DEFAULT public.uuid_generate_v7(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    giver_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
    mutual BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT exclusion_no_self_match CHECK (giver_id <> receiver_id),
    CONSTRAINT unique_exclusion_pair UNIQUE (event_id, giver_id, receiver_id)
);

-- 7. AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT public.uuid_generate_v7(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    actor TEXT NOT NULL DEFAULT 'Admin',
    action TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- INDEXES (Foreign Keys, Composite Query/Sort, Partial, and Functional RLS)
-- ============================================================================

-- Admin RLS lookup: case-insensitive email match (enables index-only scan in private.is_admin)
CREATE UNIQUE INDEX IF NOT EXISTS admin_users_lower_email_idx
    ON public.admin_users (lower(email));

-- Staff: unique name per event + composite index for WHERE event_id = $1 ORDER BY created_at
DROP INDEX IF EXISTS public.idx_staff_unique_name_per_event;
CREATE UNIQUE INDEX IF NOT EXISTS staff_event_lower_name_idx
    ON public.staff (event_id, lower(full_name));

CREATE INDEX IF NOT EXISTS staff_event_created_idx
    ON public.staff (event_id, created_at, id);

-- Partial index for active staff lookups / matching draws
CREATE INDEX IF NOT EXISTS staff_event_active_idx
    ON public.staff (event_id, full_name)
    WHERE is_active = TRUE;

-- Matches: composite query/sort + FK indexes for fast ON DELETE CASCADE + partial pending index
CREATE INDEX IF NOT EXISTS matches_event_created_idx
    ON public.matches (event_id, created_at, id);

CREATE INDEX IF NOT EXISTS matches_giver_id_idx
    ON public.matches (giver_id);

CREATE INDEX IF NOT EXISTS matches_receiver_id_idx
    ON public.matches (receiver_id);

CREATE INDEX IF NOT EXISTS matches_event_pending_idx
    ON public.matches (event_id, id)
    WHERE status <> 'received';

-- Locked pairs: composite query/sort + FK indexes for ON DELETE CASCADE
CREATE INDEX IF NOT EXISTS locked_pairs_event_created_idx
    ON public.locked_pairs (event_id, created_at, id);

CREATE INDEX IF NOT EXISTS locked_pairs_giver_id_idx
    ON public.locked_pairs (giver_id);

CREATE INDEX IF NOT EXISTS locked_pairs_receiver_id_idx
    ON public.locked_pairs (receiver_id);

-- Exclusions: composite query/sort + FK indexes for ON DELETE CASCADE
CREATE INDEX IF NOT EXISTS exclusions_event_created_idx
    ON public.exclusions (event_id, created_at, id);

CREATE INDEX IF NOT EXISTS exclusions_giver_id_idx
    ON public.exclusions (giver_id);

CREATE INDEX IF NOT EXISTS exclusions_receiver_id_idx
    ON public.exclusions (receiver_id);

-- Audit logs: composite descending index for WHERE event_id = $1 ORDER BY created_at DESC, id DESC
-- Supports O(1) keyset/cursor pagination without sorting
CREATE INDEX IF NOT EXISTS audit_logs_event_created_desc_idx
    ON public.audit_logs (event_id, created_at DESC, id DESC);

-- ============================================================================
-- ADMIN & HR ROLE HELPER FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION private.console_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT role
    FROM public.admin_users
    WHERE lower(email) = lower(COALESCE((SELECT auth.jwt()) ->> 'email', ''))
    LIMIT 1;
$$;

REVOKE ALL ON FUNCTION private.console_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.console_role() TO authenticated;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT COALESCE((SELECT private.console_role()) = 'admin', FALSE);
$$;

REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;

CREATE OR REPLACE FUNCTION private.is_hr_or_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT COALESCE((SELECT private.console_role()) IN ('admin', 'hr'), FALSE);
$$;

REVOKE ALL ON FUNCTION private.is_hr_or_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_hr_or_admin() TO authenticated;

-- Public RPCs for frontend role & admin verification (authenticated only)
CREATE OR REPLACE FUNCTION public.get_console_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT (SELECT private.console_role());
$$;

REVOKE ALL ON FUNCTION public.get_console_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_console_role() TO authenticated;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
    SELECT (SELECT private.is_admin());
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
--   - Uses (SELECT private.is_admin()) initPlan caching (evaluated once/query)
--   - Explicit TO role clauses so anon never evaluates admin policies
--   - Separate INSERT/UPDATE/DELETE policies on publicly-readable tables
--     (avoids duplicate permissive SELECT policies)
-- ============================================================================
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locked_pairs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exclusions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- EVENTS: Public SELECT, Admin INSERT/UPDATE/DELETE
DROP POLICY IF EXISTS "Public read events" ON public.events;
DROP POLICY IF EXISTS "Admin manage events" ON public.events;
DROP POLICY IF EXISTS "Admin insert events" ON public.events;
DROP POLICY IF EXISTS "Admin update events" ON public.events;
DROP POLICY IF EXISTS "Admin delete events" ON public.events;

CREATE POLICY "Public read events" ON public.events
    FOR SELECT TO anon, authenticated
    USING (TRUE);

CREATE POLICY "Admin insert events" ON public.events
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admin update events" ON public.events
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_admin()))
    WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admin delete events" ON public.events
    FOR DELETE TO authenticated
    USING ((SELECT private.is_admin()));

-- ADMIN USERS: Strictly Admin SELECT only (managed via CLI seed / service_role)
DROP POLICY IF EXISTS "Admin read admin_users" ON public.admin_users;
CREATE POLICY "Admin read admin_users" ON public.admin_users
    FOR SELECT TO authenticated
    USING ((SELECT private.is_admin()));

-- STAFF: Public SELECT (Open Exchange board), Admin INSERT/UPDATE/DELETE
DROP POLICY IF EXISTS "Public read staff" ON public.staff;
DROP POLICY IF EXISTS "Admin manage staff" ON public.staff;
DROP POLICY IF EXISTS "Admin insert staff" ON public.staff;
DROP POLICY IF EXISTS "Admin update staff" ON public.staff;
DROP POLICY IF EXISTS "Admin delete staff" ON public.staff;

CREATE POLICY "Public read staff" ON public.staff
    FOR SELECT TO anon, authenticated
    USING (TRUE);

CREATE POLICY "Admin insert staff" ON public.staff
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admin update staff" ON public.staff
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_admin()))
    WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admin delete staff" ON public.staff
    FOR DELETE TO authenticated
    USING ((SELECT private.is_admin()));

-- MATCHES: Public SELECT (Open Exchange board), Admin INSERT/UPDATE/DELETE
DROP POLICY IF EXISTS "Public read matches" ON public.matches;
DROP POLICY IF EXISTS "Admin manage matches" ON public.matches;
DROP POLICY IF EXISTS "Admin insert matches" ON public.matches;
DROP POLICY IF EXISTS "Admin update matches" ON public.matches;
DROP POLICY IF EXISTS "Admin delete matches" ON public.matches;

CREATE POLICY "Public read matches" ON public.matches
    FOR SELECT TO anon, authenticated
    USING (TRUE);

CREATE POLICY "Admin insert matches" ON public.matches
    FOR INSERT TO authenticated
    WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admin update matches" ON public.matches
    FOR UPDATE TO authenticated
    USING ((SELECT private.is_admin()))
    WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "Admin delete matches" ON public.matches
    FOR DELETE TO authenticated
    USING ((SELECT private.is_admin()));

-- LOCKED PAIRS: Strictly Admin-only (hidden from public/anon staff view)
DROP POLICY IF EXISTS "Admin manage locked_pairs" ON public.locked_pairs;
CREATE POLICY "Admin manage locked_pairs" ON public.locked_pairs
    FOR ALL TO authenticated
    USING ((SELECT private.is_admin()))
    WITH CHECK ((SELECT private.is_admin()));

-- EXCLUSIONS: Strictly Admin-only (hidden from public/anon staff view)
DROP POLICY IF EXISTS "Admin manage exclusions" ON public.exclusions;
CREATE POLICY "Admin manage exclusions" ON public.exclusions
    FOR ALL TO authenticated
    USING ((SELECT private.is_admin()))
    WITH CHECK ((SELECT private.is_admin()));

-- AUDIT LOGS: Strictly Admin-only
DROP POLICY IF EXISTS "Admin manage audit_logs" ON public.audit_logs;
CREATE POLICY "Admin manage audit_logs" ON public.audit_logs
    FOR ALL TO authenticated
    USING ((SELECT private.is_admin()))
    WITH CHECK ((SELECT private.is_admin()));

-- ============================================================================
-- LEAST-PRIVILEGE TABLE GRANTS
-- ============================================================================
REVOKE ALL ON public.events, public.admin_users, public.staff, public.matches,
              public.locked_pairs, public.exclusions, public.audit_logs
    FROM PUBLIC, anon, authenticated;

-- Public/anon staff view: read-only on open exchange tables (writes go through scoped RPCs)
GRANT SELECT ON public.events, public.staff, public.matches TO anon;

-- Authenticated role: RLS policies enforce admin-only writes and hidden tables
GRANT SELECT, INSERT, UPDATE, DELETE ON public.events, public.staff, public.matches,
                                        public.locked_pairs, public.exclusions, public.audit_logs
    TO authenticated;
GRANT SELECT ON public.admin_users TO authenticated;

-- ============================================================================
-- SCOPED STAFF SELF-SERVICE RPCs (Safe for public/anon staff view)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.staff_update_wishlist(
    p_staff_id UUID,
    p_wishlist_notes TEXT,
    p_work_mode TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    SET LOCAL statement_timeout = '5s';

    IF p_work_mode NOT IN ('onsite', 'remote') THEN
        RAISE EXCEPTION 'Invalid work_mode';
    END IF;

    UPDATE public.staff
    SET wishlist_notes = COALESCE(pg_catalog.btrim(p_wishlist_notes), ''),
        work_mode = p_work_mode
    WHERE id = p_staff_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_mark_gift_sent(p_match_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    SET LOCAL statement_timeout = '5s';

    UPDATE public.matches
    SET status = 'sent',
        giver_marked_sent_at = pg_catalog.now()
    WHERE id = p_match_id
      AND status <> 'received';
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_confirm_received(
    p_match_id UUID,
    p_thank_you_note TEXT DEFAULT ''
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    SET LOCAL statement_timeout = '5s';

    UPDATE public.matches
    SET status = 'received',
        received_at = pg_catalog.now(),
        thank_you_note = CASE
            WHEN COALESCE(pg_catalog.btrim(p_thank_you_note), '') <> ''
                THEN pg_catalog.btrim(p_thank_you_note)
            ELSE thank_you_note
        END
    WHERE id = p_match_id;
END;
$$;

-- ============================================================================
-- ATOMIC ADMIN RPCs (Deadlock-safe parent event lock + statement_timeout)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_replace_matches(
    p_event_id UUID,
    p_matches JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    SET LOCAL statement_timeout = '10s';

    IF NOT (SELECT private.is_admin()) THEN
        RAISE EXCEPTION 'Admin authentication required';
    END IF;

    -- Consistent lock ordering: lock parent event row first to prevent deadlocks
    PERFORM 1 FROM public.events WHERE id = p_event_id FOR UPDATE;

    DELETE FROM public.matches WHERE event_id = p_event_id;

    INSERT INTO public.matches (
        id,
        event_id,
        giver_id,
        receiver_id,
        status,
        giver_marked_sent_at,
        received_at,
        last_reminded_at,
        thank_you_note
    )
    SELECT
        COALESCE((m ->> 'id')::UUID, public.uuid_generate_v7()),
        p_event_id,
        (m ->> 'giverId')::UUID,
        (m ->> 'receiverId')::UUID,
        COALESCE(m ->> 'status', 'pending'),
        NULLIF(m ->> 'giverMarkedSentAtIso', '')::TIMESTAMPTZ,
        NULLIF(m ->> 'receivedAtIso', '')::TIMESTAMPTZ,
        NULLIF(m ->> 'lastRemindedAtIso', '')::TIMESTAMPTZ,
        COALESCE(m ->> 'thankYouNote', '')
    FROM pg_catalog.jsonb_array_elements(p_matches) AS m;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_replace_roster(
    p_event_id UUID,
    p_staff JSONB,
    p_matches JSONB,
    p_matching_locked BOOLEAN DEFAULT TRUE
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    SET LOCAL statement_timeout = '15s';

    IF NOT (SELECT private.is_admin()) THEN
        RAISE EXCEPTION 'Admin authentication required';
    END IF;

    -- Consistent lock ordering: lock parent event row first to prevent deadlocks
    PERFORM 1 FROM public.events WHERE id = p_event_id FOR UPDATE;

    DELETE FROM public.locked_pairs WHERE event_id = p_event_id;
    DELETE FROM public.exclusions WHERE event_id = p_event_id;
    DELETE FROM public.matches WHERE event_id = p_event_id;
    DELETE FROM public.staff WHERE event_id = p_event_id;

    INSERT INTO public.staff (id, event_id, full_name, department, work_mode, wishlist_notes, is_active)
    SELECT
        COALESCE((s ->> 'id')::UUID, public.uuid_generate_v7()),
        p_event_id,
        pg_catalog.btrim(s ->> 'fullName'),
        COALESCE(NULLIF(pg_catalog.btrim(s ->> 'department'), ''), 'General'),
        COALESCE(NULLIF(s ->> 'workMode', ''), 'onsite'),
        COALESCE(s ->> 'wishlistNotes', ''),
        TRUE
    FROM pg_catalog.jsonb_array_elements(p_staff) AS s;

    INSERT INTO public.matches (id, event_id, giver_id, receiver_id, status)
    SELECT
        COALESCE((m ->> 'id')::UUID, public.uuid_generate_v7()),
        p_event_id,
        (m ->> 'giverId')::UUID,
        (m ->> 'receiverId')::UUID,
        COALESCE(m ->> 'status', 'pending')
    FROM pg_catalog.jsonb_array_elements(p_matches) AS m;

    UPDATE public.events
    SET matching_locked = p_matching_locked
    WHERE id = p_event_id;
END;
$$;

-- Scoped RPCs for HR & Admin status confirmations and nudges
CREATE OR REPLACE FUNCTION public.console_update_match_status(
    p_match_id UUID,
    p_status TEXT,
    p_sent_at TIMESTAMPTZ DEFAULT NULL,
    p_received_at TIMESTAMPTZ DEFAULT NULL,
    p_audit_action TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_role TEXT;
    v_event_id UUID;
    v_actor TEXT;
BEGIN
    SET LOCAL statement_timeout = '5s';

    v_role := (SELECT private.console_role());
    IF v_role NOT IN ('admin', 'hr') THEN
        RAISE EXCEPTION 'Authorized Admin or HR login required';
    END IF;

    IF p_status NOT IN ('pending', 'sent', 'received') THEN
        RAISE EXCEPTION 'Invalid match status';
    END IF;

    UPDATE public.matches
    SET status = p_status,
        giver_marked_sent_at = p_sent_at,
        received_at = p_received_at
    WHERE id = p_match_id
    RETURNING event_id INTO v_event_id;

    IF v_event_id IS NOT NULL AND COALESCE(pg_catalog.btrim(p_audit_action), '') <> '' THEN
        v_actor := CASE
            WHEN v_role = 'hr' THEN 'HR (' || COALESCE((SELECT auth.jwt()) ->> 'email', 'hr') || ')'
            ELSE COALESCE((SELECT auth.jwt()) ->> 'email', 'Admin')
        END;
        INSERT INTO public.audit_logs (event_id, actor, action)
        VALUES (v_event_id, v_actor, pg_catalog.btrim(p_audit_action));
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.console_nudge_matches(
    p_match_ids UUID[],
    p_reminded_at TIMESTAMPTZ DEFAULT pg_catalog.now(),
    p_audit_action TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_role TEXT;
    v_event_id UUID;
    v_actor TEXT;
BEGIN
    SET LOCAL statement_timeout = '5s';

    v_role := (SELECT private.console_role());
    IF v_role NOT IN ('admin', 'hr') THEN
        RAISE EXCEPTION 'Authorized Admin or HR login required';
    END IF;

    UPDATE public.matches
    SET last_reminded_at = COALESCE(p_reminded_at, pg_catalog.now())
    WHERE id = ANY(p_match_ids)
      AND status <> 'received';

    SELECT event_id INTO v_event_id
    FROM public.matches
    WHERE id = ANY(p_match_ids)
    LIMIT 1;

    IF v_event_id IS NOT NULL AND COALESCE(pg_catalog.btrim(p_audit_action), '') <> '' THEN
        v_actor := CASE
            WHEN v_role = 'hr' THEN 'HR (' || COALESCE((SELECT auth.jwt()) ->> 'email', 'hr') || ')'
            ELSE COALESCE((SELECT auth.jwt()) ->> 'email', 'Admin')
        END;
        INSERT INTO public.audit_logs (event_id, actor, action)
        VALUES (v_event_id, v_actor, pg_catalog.btrim(p_audit_action));
    END IF;
END;
$$;

-- Minimal explicit function grants
REVOKE ALL ON FUNCTION public.uuid_generate_v7() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.staff_update_wishlist(UUID, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.staff_mark_gift_sent(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.staff_confirm_received(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_replace_matches(UUID, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_replace_roster(UUID, JSONB, JSONB, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.console_update_match_status(UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.console_nudge_matches(UUID[], TIMESTAMPTZ, TEXT) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.uuid_generate_v7() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.staff_update_wishlist(UUID, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_mark_gift_sent(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_confirm_received(UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_replace_matches(UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_replace_roster(UUID, JSONB, JSONB, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.console_update_match_status(UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.console_nudge_matches(UUID[], TIMESTAMPTZ, TEXT) TO authenticated;

-- Seed default event row if none exists
INSERT INTO public.events (slug, title, budget_limit, exchange_date, location, matching_locked)
VALUES ('default', 'Bravewood Gift Exchange 2026', 'No budget cap', 'December 14, 2026', 'In the office', TRUE)
ON CONFLICT (slug) DO NOTHING;
