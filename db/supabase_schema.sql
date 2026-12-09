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
    full_name TEXT NOT NULL CHECK (char_length(full_name) BETWEEN 1 AND 120),
    department TEXT NOT NULL DEFAULT 'General' CHECK (char_length(department) BETWEEN 1 AND 100),
    work_mode TEXT NOT NULL CHECK (work_mode IN ('onsite', 'remote')) DEFAULT 'onsite',
    wishlist_notes TEXT NOT NULL DEFAULT '' CHECK (char_length(wishlist_notes) <= 500),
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
    thank_you_note TEXT NOT NULL DEFAULT '' CHECK (char_length(thank_you_note) <= 400),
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

-- 7. AUDIT LOGS (Append-only)
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT public.uuid_generate_v7(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    actor TEXT NOT NULL DEFAULT 'Admin' CHECK (char_length(actor) BETWEEN 1 AND 120),
    action TEXT NOT NULL CHECK (char_length(action) BETWEEN 1 AND 500),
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

-- AUDIT LOGS: Strictly Admin-only, Append-only (no UPDATE/DELETE; actor must match JWT email)
DROP POLICY IF EXISTS "Admin manage audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Admin read audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Admin insert audit_logs" ON public.audit_logs;

CREATE POLICY "Admin read audit_logs" ON public.audit_logs
    FOR SELECT TO authenticated
    USING ((SELECT private.is_admin()));

CREATE POLICY "Admin insert audit_logs" ON public.audit_logs
    FOR INSERT TO authenticated
    WITH CHECK (
        (SELECT private.is_admin())
        AND lower(actor) = lower(COALESCE((SELECT auth.jwt()) ->> 'email', ''))
    );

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
                                        public.locked_pairs, public.exclusions
    TO authenticated;
GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT SELECT ON public.admin_users TO authenticated;

-- ============================================================================
-- SCOPED STAFF SELF-SERVICE RPCs (Safe for public/anon staff view)
-- ============================================================================
DROP FUNCTION IF EXISTS public.staff_update_wishlist(UUID, TEXT, TEXT);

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
DECLARE
    v_clean_note TEXT;
BEGIN
    SET LOCAL statement_timeout = '5s';

    v_clean_note := pg_catalog.left(
        pg_catalog.btrim(
            pg_catalog.regexp_replace(COALESCE(p_thank_you_note, ''), '[[:cntrl:]]+', ' ', 'g')
        ),
        400
    );

    UPDATE public.matches
    SET status = 'received',
        received_at = pg_catalog.now(),
        thank_you_note = CASE
            WHEN v_clean_note <> '' THEN v_clean_note
            ELSE thank_you_note
        END
    WHERE id = p_match_id
      AND status <> 'received';
END;
$$;

-- ============================================================================
-- ATOMIC ADMIN RPCs (Deadlock-safe parent event lock + statement_timeout + 500-item cap)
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

    IF p_matches IS NULL OR pg_catalog.jsonb_typeof(p_matches) <> 'array' THEN
        RAISE EXCEPTION 'Invalid matches payload';
    END IF;

    IF pg_catalog.jsonb_array_length(p_matches) > 500 THEN
        RAISE EXCEPTION 'Matches payload exceeds maximum allowed size (500)';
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
        pg_catalog.left(COALESCE(m ->> 'thankYouNote', ''), 400)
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

    IF p_staff IS NULL OR pg_catalog.jsonb_typeof(p_staff) <> 'array'
       OR p_matches IS NULL OR pg_catalog.jsonb_typeof(p_matches) <> 'array' THEN
        RAISE EXCEPTION 'Invalid roster payload';
    END IF;

    IF pg_catalog.jsonb_array_length(p_staff) > 500 OR pg_catalog.jsonb_array_length(p_matches) > 500 THEN
        RAISE EXCEPTION 'Roster exceeds maximum allowed size (500)';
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
        pg_catalog.left(pg_catalog.btrim(s ->> 'fullName'), 120),
        pg_catalog.left(COALESCE(NULLIF(pg_catalog.btrim(s ->> 'department'), ''), 'General'), 100),
        CASE WHEN (s ->> 'workMode') IN ('onsite', 'remote') THEN (s ->> 'workMode') ELSE 'onsite' END,
        pg_catalog.left(COALESCE(s ->> 'wishlistNotes', ''), 500),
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

CREATE OR REPLACE FUNCTION public.admin_remove_staff(
    p_event_id UUID,
    p_staff_id UUID,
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

    IF p_matches IS NULL OR pg_catalog.jsonb_typeof(p_matches) <> 'array' THEN
        RAISE EXCEPTION 'Invalid matches payload';
    END IF;

    IF pg_catalog.jsonb_array_length(p_matches) > 500 THEN
        RAISE EXCEPTION 'Matches payload exceeds maximum allowed size (500)';
    END IF;

    PERFORM 1 FROM public.events WHERE id = p_event_id FOR UPDATE;

    DELETE FROM public.staff WHERE id = p_staff_id AND event_id = p_event_id;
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
        pg_catalog.left(COALESCE(m ->> 'thankYouNote', ''), 400)
    FROM pg_catalog.jsonb_array_elements(p_matches) AS m;
END;
$$;

-- Scoped RPCs for HR & Admin (server-derived timestamps & audit logs; hidden rules protected server-side)
CREATE OR REPLACE FUNCTION public.console_add_staff(
    p_event_id UUID,
    p_staff_id UUID,
    p_full_name TEXT,
    p_department TEXT DEFAULT 'General',
    p_work_mode TEXT DEFAULT 'onsite'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_role TEXT;
    v_name TEXT;
    v_dept TEXT;
    v_mode TEXT;
    v_actor TEXT;
    v_staff_id UUID;
    v_target_match RECORD;
    v_orig_receiver UUID;
BEGIN
    SET LOCAL statement_timeout = '10s';

    v_role := (SELECT private.console_role());
    IF v_role NOT IN ('admin', 'hr') THEN
        RAISE EXCEPTION 'Authorized Admin or HR login required';
    END IF;

    v_name := pg_catalog.left(pg_catalog.btrim(COALESCE(p_full_name, '')), 120);
    v_dept := pg_catalog.left(COALESCE(NULLIF(pg_catalog.btrim(p_department), ''), 'General'), 100);
    v_mode := CASE WHEN p_work_mode IN ('onsite', 'remote') THEN p_work_mode ELSE 'onsite' END;
    v_staff_id := COALESCE(p_staff_id, public.uuid_generate_v7());

    IF pg_catalog.char_length(v_name) < 1 THEN
        RAISE EXCEPTION 'Full name is required';
    END IF;

    PERFORM 1 FROM public.events WHERE id = p_event_id FOR UPDATE;

    IF EXISTS (
        SELECT 1 FROM public.staff
        WHERE event_id = p_event_id AND lower(full_name) = lower(v_name)
    ) THEN
        RAISE EXCEPTION 'A staff member with this name already exists on the roster';
    END IF;

    INSERT INTO public.staff (id, event_id, full_name, department, work_mode, wishlist_notes, is_active)
    VALUES (v_staff_id, p_event_id, v_name, v_dept, v_mode, '', TRUE);

    SELECT m.id, m.giver_id, m.receiver_id
    INTO v_target_match
    FROM public.matches m
    WHERE m.event_id = p_event_id
      AND NOT EXISTS (
          SELECT 1 FROM public.locked_pairs lp
          WHERE lp.event_id = p_event_id
            AND lp.giver_id = m.giver_id
            AND lp.receiver_id = m.receiver_id
      )
    ORDER BY (m.status = 'pending') DESC, m.created_at ASC
    LIMIT 1;

    IF v_target_match.id IS NOT NULL THEN
        v_orig_receiver := v_target_match.receiver_id;

        UPDATE public.matches
        SET receiver_id = v_staff_id,
            status = CASE WHEN status = 'received' THEN 'pending' ELSE status END,
            received_at = CASE WHEN status = 'received' THEN NULL ELSE received_at END
        WHERE id = v_target_match.id;

        INSERT INTO public.matches (id, event_id, giver_id, receiver_id, status)
        VALUES (public.uuid_generate_v7(), p_event_id, v_staff_id, v_orig_receiver, 'pending');
    END IF;

    v_actor := CASE
        WHEN v_role = 'hr' THEN 'HR (' || COALESCE((SELECT auth.jwt()) ->> 'email', 'hr') || ')'
        ELSE COALESCE((SELECT auth.jwt()) ->> 'email', 'Admin')
    END;

    INSERT INTO public.audit_logs (event_id, actor, action)
    VALUES (p_event_id, v_actor, 'Added & spliced staff ' || v_name || ' (' || v_dept || ') into the exchange.');
END;
$$;

CREATE OR REPLACE FUNCTION public.console_remove_staff(
    p_event_id UUID,
    p_staff_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_role TEXT;
    v_actor TEXT;
    v_member_name TEXT;
    v_staff_count INT;
    v_incoming RECORD;
    v_outgoing RECORD;
    v_swap RECORD;
    v_direct_ok BOOLEAN := FALSE;
BEGIN
    SET LOCAL statement_timeout = '10s';

    v_role := (SELECT private.console_role());
    IF v_role NOT IN ('admin', 'hr') THEN
        RAISE EXCEPTION 'Authorized Admin or HR login required';
    END IF;

    PERFORM 1 FROM public.events WHERE id = p_event_id FOR UPDATE;

    SELECT full_name INTO v_member_name
    FROM public.staff
    WHERE id = p_staff_id AND event_id = p_event_id;

    IF v_member_name IS NULL THEN
        RAISE EXCEPTION 'Staff member not found';
    END IF;

    SELECT count(*) INTO v_staff_count
    FROM public.staff
    WHERE event_id = p_event_id;

    IF v_staff_count <= 3 THEN
        RAISE EXCEPTION 'Minimum 3 participants required for non-reciprocal matching';
    END IF;

    SELECT id, giver_id, status INTO v_incoming
    FROM public.matches
    WHERE event_id = p_event_id AND receiver_id = p_staff_id
    LIMIT 1;

    SELECT id, receiver_id INTO v_outgoing
    FROM public.matches
    WHERE event_id = p_event_id AND giver_id = p_staff_id
    LIMIT 1;

    DELETE FROM public.staff WHERE id = p_staff_id AND event_id = p_event_id;

    IF v_incoming.giver_id IS NOT NULL AND v_outgoing.receiver_id IS NOT NULL THEN
        IF v_incoming.giver_id = v_outgoing.receiver_id THEN
            RAISE EXCEPTION 'Cannot stitch dropout: fewer than 3 participants would remain in this loop';
        END IF;

        v_direct_ok := NOT EXISTS (
            SELECT 1 FROM public.exclusions ex
            WHERE ex.event_id = p_event_id
              AND (
                  (ex.giver_id = v_incoming.giver_id AND ex.receiver_id = v_outgoing.receiver_id)
                  OR (ex.mutual AND ex.giver_id = v_outgoing.receiver_id AND ex.receiver_id = v_incoming.giver_id)
              )
        ) AND NOT EXISTS (
            SELECT 1 FROM public.matches m
            WHERE m.event_id = p_event_id
              AND m.giver_id = v_outgoing.receiver_id
              AND m.receiver_id = v_incoming.giver_id
        );

        IF v_direct_ok THEN
            INSERT INTO public.matches (id, event_id, giver_id, receiver_id, status)
            VALUES (public.uuid_generate_v7(), p_event_id, v_incoming.giver_id, v_outgoing.receiver_id, 'pending');
        ELSE
            SELECT m.id, m.giver_id, m.receiver_id
            INTO v_swap
            FROM public.matches m
            WHERE m.event_id = p_event_id
              AND m.giver_id <> v_incoming.giver_id
              AND m.receiver_id <> v_outgoing.receiver_id
              AND m.receiver_id <> v_incoming.giver_id
              AND m.giver_id <> v_outgoing.receiver_id
              AND NOT EXISTS (
                  SELECT 1 FROM public.locked_pairs lp
                  WHERE lp.event_id = p_event_id
                    AND lp.giver_id = m.giver_id AND lp.receiver_id = m.receiver_id
              )
              AND NOT EXISTS (
                  SELECT 1 FROM public.exclusions ex
                  WHERE ex.event_id = p_event_id
                    AND (
                        (ex.giver_id = v_incoming.giver_id AND ex.receiver_id = m.receiver_id)
                        OR (ex.mutual AND ex.giver_id = m.receiver_id AND ex.receiver_id = v_incoming.giver_id)
                        OR (ex.giver_id = m.giver_id AND ex.receiver_id = v_outgoing.receiver_id)
                        OR (ex.mutual AND ex.giver_id = v_outgoing.receiver_id AND ex.receiver_id = m.giver_id)
                    )
              )
              AND NOT EXISTS (
                  SELECT 1 FROM public.matches other
                  WHERE other.event_id = p_event_id
                    AND other.id <> m.id
                    AND (
                        (other.giver_id = m.receiver_id AND other.receiver_id = v_incoming.giver_id)
                        OR (other.giver_id = v_outgoing.receiver_id AND other.receiver_id = m.giver_id)
                    )
              )
            ORDER BY (m.status = 'pending') DESC, m.created_at ASC
            LIMIT 1;

            IF v_swap.id IS NULL THEN
                RAISE EXCEPTION 'Cannot remove this staff member without violating a matching rule; please ask Admin to re-roll.';
            END IF;

            UPDATE public.matches
            SET receiver_id = v_outgoing.receiver_id,
                status = 'pending',
                received_at = NULL
            WHERE id = v_swap.id;

            INSERT INTO public.matches (id, event_id, giver_id, receiver_id, status)
            VALUES (public.uuid_generate_v7(), p_event_id, v_incoming.giver_id, v_swap.receiver_id, 'pending');
        END IF;
    END IF;

    v_actor := CASE
        WHEN v_role = 'hr' THEN 'HR (' || COALESCE((SELECT auth.jwt()) ->> 'email', 'hr') || ')'
        ELSE COALESCE((SELECT auth.jwt()) ->> 'email', 'Admin')
    END;

    INSERT INTO public.audit_logs (event_id, actor, action)
    VALUES (p_event_id, v_actor, 'Removed ' || v_member_name || ' and stitched surrounding exchange links.');
END;
$$;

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
    v_giver_id UUID;
    v_receiver_id UUID;
    v_giver_name TEXT;
    v_receiver_name TEXT;
    v_actor TEXT;
    v_now TIMESTAMPTZ := pg_catalog.now();
    v_action TEXT;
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
        giver_marked_sent_at = CASE
            WHEN p_status = 'sent' THEN COALESCE(giver_marked_sent_at, v_now)
            WHEN p_status = 'pending' THEN NULL
            ELSE giver_marked_sent_at
        END,
        received_at = CASE
            WHEN p_status = 'received' THEN v_now
            ELSE NULL
        END
    WHERE id = p_match_id
    RETURNING event_id, giver_id, receiver_id INTO v_event_id, v_giver_id, v_receiver_id;

    IF v_event_id IS NOT NULL THEN
        SELECT full_name INTO v_giver_name FROM public.staff WHERE id = v_giver_id;
        SELECT full_name INTO v_receiver_name FROM public.staff WHERE id = v_receiver_id;

        v_actor := CASE
            WHEN v_role = 'hr' THEN 'HR (' || COALESCE((SELECT auth.jwt()) ->> 'email', 'hr') || ')'
            ELSE COALESCE((SELECT auth.jwt()) ->> 'email', 'Admin')
        END;

        v_action := CASE
            WHEN p_status = 'sent' THEN
                'Confirmed Sent on behalf of ' || COALESCE(v_giver_name, 'Giver') || ' → ' || COALESCE(v_receiver_name, 'Receiver') || '.'
            WHEN p_status = 'received' THEN
                'Confirmed Received on behalf of ' || COALESCE(v_giver_name, 'Giver') || ' → ' || COALESCE(v_receiver_name, 'Receiver') || '.'
            ELSE
                'Reverted ' || COALESCE(v_giver_name, 'Giver') || ' → ' || COALESCE(v_receiver_name, 'Receiver') || ' to Pending.'
        END;

        INSERT INTO public.audit_logs (event_id, actor, action)
        VALUES (v_event_id, v_actor, v_action);
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.console_nudge_matches(
    p_match_ids UUID[],
    p_reminded_at TIMESTAMPTZ DEFAULT NULL,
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
    v_updated_count INTEGER := 0;
    v_single_giver TEXT;
    v_action TEXT;
BEGIN
    SET LOCAL statement_timeout = '5s';

    v_role := (SELECT private.console_role());
    IF v_role NOT IN ('admin', 'hr') THEN
        RAISE EXCEPTION 'Authorized Admin or HR login required';
    END IF;

    IF p_match_ids IS NULL OR COALESCE(pg_catalog.array_length(p_match_ids, 1), 0) = 0 THEN
        RETURN;
    END IF;

    IF pg_catalog.array_length(p_match_ids, 1) > 500 THEN
        RAISE EXCEPTION 'Too many match IDs in a single nudge request (max 500)';
    END IF;

    UPDATE public.matches
    SET last_reminded_at = pg_catalog.now()
    WHERE id = ANY(p_match_ids)
      AND status <> 'received';

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count > 0 THEN
        SELECT event_id INTO v_event_id
        FROM public.matches
        WHERE id = ANY(p_match_ids)
        LIMIT 1;

        IF v_event_id IS NOT NULL THEN
            v_actor := CASE
                WHEN v_role = 'hr' THEN 'HR (' || COALESCE((SELECT auth.jwt()) ->> 'email', 'hr') || ')'
                ELSE COALESCE((SELECT auth.jwt()) ->> 'email', 'Admin')
            END;

            IF v_updated_count = 1 THEN
                SELECT s.full_name INTO v_single_giver
                FROM public.matches m
                JOIN public.staff s ON s.id = m.giver_id
                WHERE m.id = ANY(p_match_ids)
                LIMIT 1;
                v_action := 'Sent reminder nudge to ' || COALESCE(v_single_giver, 'staff member') || '.';
            ELSE
                v_action := 'Sent bulk reminder nudge to ' || v_updated_count::TEXT || ' pending givers.';
            END IF;

            INSERT INTO public.audit_logs (event_id, actor, action)
            VALUES (v_event_id, v_actor, v_action);
        END IF;
    END IF;
END;
$$;

-- Minimal explicit function grants
REVOKE ALL ON FUNCTION public.uuid_generate_v7() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.staff_mark_gift_sent(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.staff_confirm_received(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_replace_matches(UUID, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_replace_roster(UUID, JSONB, JSONB, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_remove_staff(UUID, UUID, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.console_add_staff(UUID, UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.console_remove_staff(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.console_update_match_status(UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.console_nudge_matches(UUID[], TIMESTAMPTZ, TEXT) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.uuid_generate_v7() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.staff_mark_gift_sent(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_confirm_received(UUID, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_replace_matches(UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_replace_roster(UUID, JSONB, JSONB, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_remove_staff(UUID, UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.console_add_staff(UUID, UUID, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.console_remove_staff(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.console_update_match_status(UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.console_nudge_matches(UUID[], TIMESTAMPTZ, TEXT) TO authenticated;

-- Seed default event row if none exists
INSERT INTO public.events (slug, title, budget_limit, exchange_date, location, matching_locked)
VALUES ('default', 'Bravewood Gift Exchange 2026', 'No budget cap', 'December 14, 2026', 'In the office', TRUE)
ON CONFLICT (slug) DO NOTHING;
