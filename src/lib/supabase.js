import { createClient } from "@supabase/supabase-js";

const supabaseUrl = (import.meta.env?.VITE_SUPABASE_URL || "").trim();
const supabasePublicKey = (
  import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env?.VITE_SUPABASE_ANON_KEY ||
  ""
).trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabasePublicKey &&
    !supabaseUrl.includes("YOUR_PROJECT_REF") &&
    !supabasePublicKey.includes("YOUR_KEY_HERE") &&
    !supabasePublicKey.includes("YOUR_SUPABASE_ANON_KEY")
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublicKey, {
      auth: {
        persistSession: true,
        storage: typeof window !== "undefined" ? window.sessionStorage : undefined,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

/**
 * Generates an RFC 9562 time-ordered UUIDv7 for sequential B-tree index locality.
 */
export function newUuid() {
  if (typeof globalThis.crypto?.getRandomValues !== "function") {
    throw new Error("Cryptographically secure random generator is unavailable.");
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);

  const ts = BigInt(Date.now());
  bytes[0] = Number((ts >> 40n) & 0xffn);
  bytes[1] = Number((ts >> 32n) & 0xffn);
  bytes[2] = Number((ts >> 24n) & 0xffn);
  bytes[3] = Number((ts >> 16n) & 0xffn);
  bytes[4] = Number((ts >> 8n) & 0xffn);
  bytes[5] = Number(ts & 0xffn);

  // Set version 7 (0111) and RFC 4122 variant (10xx)
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function formatStamp(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-NG", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function mapEventRow(row) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    budgetLimit: row.budget_limit,
    exchangeDate: row.exchange_date,
    location: row.location,
    matchingLocked: Boolean(row.matching_locked),
  };
}

function mapStaffRow(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    department: row.department,
    workMode: row.work_mode || "onsite",
    wishlistNotes: row.wishlist_notes || "",
    isActive: row.is_active !== false,
  };
}

function mapMatchRow(row) {
  return {
    id: row.id,
    giverId: row.giver_id,
    receiverId: row.receiver_id,
    status: row.status || "pending",
    giverMarkedSentAt: formatStamp(row.giver_marked_sent_at),
    giverMarkedSentAtIso: row.giver_marked_sent_at || null,
    receivedAt: formatStamp(row.received_at),
    receivedAtIso: row.received_at || null,
    lastRemindedAt: formatStamp(row.last_reminded_at),
    lastRemindedAtIso: row.last_reminded_at || null,
    thankYouNote: row.thank_you_note || "",
  };
}

function mapLockedPairRow(row) {
  return {
    id: row.id,
    giverId: row.giver_id,
    receiverId: row.receiver_id,
  };
}

function mapExclusionRow(row) {
  return {
    id: row.id,
    giverId: row.giver_id,
    receiverId: row.receiver_id,
    mutual: Boolean(row.mutual),
  };
}

function mapAuditRow(row) {
  return {
    id: row.id,
    timestamp: formatStamp(row.created_at) || "",
    actor: row.actor || "Admin",
    action: row.action,
  };
}

// ============================================================================
// AUTHENTICATION (Server-verified via getUser() + admin_users RPC check)
// ============================================================================

/**
 * Verifies the active session against the Supabase Auth server (never trusts
 * local storage alone) and returns the verified console role ('admin' | 'hr' | null).
 */
export async function checkAdminSession() {
  if (!supabase) return { isAuthenticated: false, email: null, userId: null, role: null };
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) {
    return { isAuthenticated: false, email: null, userId: null, role: null };
  }
  const { data: role, error: rpcErr } = await supabase.rpc("get_console_role");
  if (rpcErr || (role !== "admin" && role !== "hr")) {
    return { isAuthenticated: false, email: null, userId: null, role: null };
  }
  return {
    isAuthenticated: true,
    email: data.user.email || null,
    userId: data.user.id,
    role,
  };
}

/**
 * Subscribes to Supabase Auth lifecycle events (SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED).
 * Dispatches async callbacks via queueMicrotask to avoid Supabase Auth deadlocks.
 */
export function subscribeAuthChanges(onEvent) {
  if (!supabase) return () => {};
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((event, session) => {
    queueMicrotask(() => onEvent(event, session));
  });
  return () => subscription?.unsubscribe();
}

const HR_INTERNAL_EMAIL = "hr@bravewood.ng";

export function resolveLoginIdentifier(identifier, expectedRole = null) {
  const clean = (identifier || "").trim().toLowerCase();
  if (expectedRole === "hr" && (clean === "hr" || clean === HR_INTERNAL_EMAIL)) {
    return HR_INTERNAL_EMAIL;
  }
  return clean;
}

export async function signInAdmin(identifier, password, expectedRole = null) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const cleanEmail = resolveLoginIdentifier(identifier, expectedRole);
  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });
  if (error) {
    throw new Error(error.message || "Invalid username/email or password.");
  }
  const { data: role, error: rpcErr } = await supabase.rpc("get_console_role");
  if (rpcErr || (role !== "admin" && role !== "hr")) {
    await supabase.auth.signOut();
    throw new Error("This account does not have authorized access.");
  }
  if (expectedRole && role !== expectedRole) {
    await supabase.auth.signOut();
    throw new Error(
      expectedRole === "hr"
        ? "Please sign in with the HR username on the HR login page."
        : "Please sign in with an Admin account on the Admin login page."
    );
  }
  return { email: data.user?.email || cleanEmail, userId: data.user?.id || null, role };
}

export async function signOutAdmin() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function changeAdminPassword(email, currentPassword, newPassword) {
  if (!supabase) throw new Error("Supabase is not configured.");
  // Re-authenticate with current password before changing
  const { error: verifyErr } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password: currentPassword,
  });
  if (verifyErr) {
    throw new Error("Current password is incorrect.");
  }
  const { error: updErr } = await supabase.auth.updateUser({
    password: newPassword,
  });
  if (updErr) {
    throw new Error(updErr.message || "Could not update admin password.");
  }
  // Revoke any other active Admin sessions after password rotation
  await supabase.auth.signOut({ scope: "others" }).catch(() => {});
}

// ============================================================================
// DATA FETCHING (Explicit column projections matching composite indexes)
// ============================================================================
const EVENT_COLUMNS = "id, slug, title, budget_limit, exchange_date, location, matching_locked";
const STAFF_COLUMNS = "id, full_name, department, work_mode, wishlist_notes, is_active, created_at";
const MATCH_COLUMNS =
  "id, giver_id, receiver_id, status, giver_marked_sent_at, received_at, last_reminded_at, thank_you_note, created_at";
const LOCKED_PAIR_COLUMNS = "id, giver_id, receiver_id, created_at";
const EXCLUSION_COLUMNS = "id, giver_id, receiver_id, mutual, created_at";
const AUDIT_LOG_COLUMNS = "id, actor, action, created_at";

export async function fetchPublicExchangeState() {
  if (!supabase) throw new Error("Supabase is not configured.");

  const { data: eventRow, error: evErr } = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .eq("slug", "default")
    .maybeSingle();
  if (evErr) throw evErr;
  if (!eventRow) {
    throw new Error("Default event not found. Run db/supabase_schema.sql in Supabase SQL Editor.");
  }

  const [staffRes, matchesRes] = await Promise.all([
    supabase
      .from("staff")
      .select(STAFF_COLUMNS)
      .eq("event_id", eventRow.id)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
    supabase
      .from("matches")
      .select(MATCH_COLUMNS)
      .eq("event_id", eventRow.id)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
  ]);

  if (staffRes.error) throw staffRes.error;
  if (matchesRes.error) throw matchesRes.error;

  return {
    event: mapEventRow(eventRow),
    staff: (staffRes.data || []).map(mapStaffRow),
    matches: (matchesRes.data || []).map(mapMatchRow),
  };
}

export async function fetchAdminOnlyState(eventId, auditLimit = 100) {
  if (!supabase) throw new Error("Supabase is not configured.");

  const [locksRes, exclRes, logsRes] = await Promise.all([
    supabase
      .from("locked_pairs")
      .select(LOCKED_PAIR_COLUMNS)
      .eq("event_id", eventId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
    supabase
      .from("exclusions")
      .select(EXCLUSION_COLUMNS)
      .eq("event_id", eventId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true }),
    supabase
      .from("audit_logs")
      .select(AUDIT_LOG_COLUMNS)
      .eq("event_id", eventId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(auditLimit),
  ]);

  if (locksRes.error) throw locksRes.error;
  if (exclRes.error) throw exclRes.error;
  if (logsRes.error) throw logsRes.error;

  return {
    lockedPairs: (locksRes.data || []).map(mapLockedPairRow),
    exclusions: (exclRes.data || []).map(mapExclusionRow),
    auditLogs: (logsRes.data || []).map(mapAuditRow),
  };
}

/**
 * Keyset/cursor pagination for audit logs (O(1) using audit_logs_event_created_desc_idx).
 */
export async function fetchAuditLogsPage(eventId, cursor = null, pageSize = 50) {
  if (!supabase) throw new Error("Supabase is not configured.");
  let query = supabase
    .from("audit_logs")
    .select(AUDIT_LOG_COLUMNS)
    .eq("event_id", eventId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pageSize);

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

  if (cursor?.createdAt && cursor?.id) {
    if (!ISO_RE.test(String(cursor.createdAt)) || !UUID_RE.test(String(cursor.id))) {
      throw new Error("Invalid pagination cursor.");
    }
    query = query.or(
      `created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`
    );
  }

  const { data, error } = await query;
  if (error) throw error;
  const rows = data || [];
  const last = rows[rows.length - 1];
  return {
    items: rows.map(mapAuditRow),
    nextCursor: last ? { createdAt: last.created_at, id: last.id } : null,
  };
}

// ============================================================================
// STAFF SELF-SERVICE MUTATIONS (Scoped Postgres RPCs)
// ============================================================================
export async function dbMarkGiftSent(matchId) {
  const { error } = await supabase.rpc("staff_mark_gift_sent", {
    p_match_id: matchId,
  });
  if (error) throw error;
}

export async function dbConfirmReceived(matchId, thankYouNote = "") {
  const { error } = await supabase.rpc("staff_confirm_received", {
    p_match_id: matchId,
    p_thank_you_note: thankYouNote,
  });
  if (error) throw error;
}

// ============================================================================
// ADMIN MUTATIONS (Protected by RLS + public.is_admin())
// ============================================================================
export async function dbSetMatchingLocked(eventId, matchingLocked) {
  const { error } = await supabase
    .from("events")
    .update({ matching_locked: matchingLocked })
    .eq("id", eventId);
  if (error) throw error;
}

export async function dbReplaceMatches(eventId, matches) {
  const payload = matches.map((m) => ({
    id: m.id,
    giverId: m.giverId,
    receiverId: m.receiverId,
    status: m.status || "pending",
    giverMarkedSentAtIso: m.giverMarkedSentAtIso || null,
    receivedAtIso: m.receivedAtIso || null,
    lastRemindedAtIso: m.lastRemindedAtIso || null,
    thankYouNote: m.thankYouNote || "",
  }));
  const { error } = await supabase.rpc("admin_replace_matches", {
    p_event_id: eventId,
    p_matches: payload,
  });
  if (error) throw error;
}

export async function dbReplaceRoster(eventId, staffList, matches, matchingLocked = true) {
  const staffPayload = staffList.map((s) => ({
    id: s.id,
    fullName: s.fullName,
    department: s.department,
    workMode: s.workMode || "onsite",
    wishlistNotes: s.wishlistNotes || "",
  }));
  const matchesPayload = matches.map((m) => ({
    id: m.id,
    giverId: m.giverId,
    receiverId: m.receiverId,
    status: m.status || "pending",
  }));
  const { error } = await supabase.rpc("admin_replace_roster", {
    p_event_id: eventId,
    p_staff: staffPayload,
    p_matches: matchesPayload,
    p_matching_locked: matchingLocked,
  });
  if (error) throw error;
}

export async function dbInsertStaffBatch(eventId, members) {
  const rows = members.map((s) => ({
    id: s.id,
    event_id: eventId,
    full_name: s.fullName,
    department: s.department || "General",
    work_mode: s.workMode || "onsite",
    wishlist_notes: s.wishlistNotes || "",
    is_active: true,
  }));
  const { error } = await supabase.from("staff").insert(rows);
  if (error) throw error;
}

export async function dbDeleteStaff(staffId) {
  const { error } = await supabase.from("staff").delete().eq("id", staffId);
  if (error) throw error;
}

export async function dbConsoleAddStaff(eventId, member) {
  const { error } = await supabase.rpc("console_add_staff", {
    p_event_id: eventId,
    p_staff_id: member.id,
    p_full_name: member.fullName,
    p_department: member.department || "General",
    p_work_mode: member.workMode || "onsite",
  });
  if (error) throw error;
}

export async function dbConsoleRemoveStaff(eventId, staffId) {
  const { error } = await supabase.rpc("console_remove_staff", {
    p_event_id: eventId,
    p_staff_id: staffId,
  });
  if (error) throw error;
}

export async function dbRemoveStaffAndStitch(eventId, staffId, nextMatches) {
  const payload = nextMatches.map((m) => ({
    id: m.id,
    giverId: m.giverId,
    receiverId: m.receiverId,
    status: m.status || "pending",
    giverMarkedSentAtIso: m.giverMarkedSentAtIso || null,
    receivedAtIso: m.receivedAtIso || null,
    lastRemindedAtIso: m.lastRemindedAtIso || null,
    thankYouNote: m.thankYouNote || "",
  }));
  const { error } = await supabase.rpc("admin_remove_staff", {
    p_event_id: eventId,
    p_staff_id: staffId,
    p_matches: payload,
  });
  if (error) throw error;
}

export async function dbUpdateMatchStatus(matchId, { status }) {
  const { error } = await supabase.rpc("console_update_match_status", {
    p_match_id: matchId,
    p_status: status,
  });
  if (error) throw error;
}

export async function dbNudgeMatches(matchIds) {
  if (!matchIds.length) return;
  const { error } = await supabase.rpc("console_nudge_matches", {
    p_match_ids: matchIds,
  });
  if (error) throw error;
}

export async function dbInsertLockedPair(eventId, rule) {
  const { error } = await supabase.from("locked_pairs").insert({
    id: rule.id,
    event_id: eventId,
    giver_id: rule.giverId,
    receiver_id: rule.receiverId,
  });
  if (error) throw error;
}

export async function dbDeleteLockedPair(ruleId) {
  const { error } = await supabase.from("locked_pairs").delete().eq("id", ruleId);
  if (error) throw error;
}

export async function dbInsertExclusion(eventId, rule) {
  const { error } = await supabase.from("exclusions").insert({
    id: rule.id,
    event_id: eventId,
    giver_id: rule.giverId,
    receiver_id: rule.receiverId,
    mutual: Boolean(rule.mutual),
  });
  if (error) throw error;
}

export async function dbUpdateExclusionMutual(ruleId, mutual) {
  const { error } = await supabase
    .from("exclusions")
    .update({ mutual: Boolean(mutual) })
    .eq("id", ruleId);
  if (error) throw error;
}

export async function dbDeleteExclusion(ruleId) {
  const { error } = await supabase.from("exclusions").delete().eq("id", ruleId);
  if (error) throw error;
}

export async function dbInsertAuditLog(eventId, actor, action) {
  const { error } = await supabase.from("audit_logs").insert({
    event_id: eventId,
    actor,
    action,
  });
  if (error) throw error;
}
