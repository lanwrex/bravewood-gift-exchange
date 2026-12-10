import {
  generateMatches,
  spliceLateJoiner,
  removeAndStitchDropout,
  evaluateMatchingRules,
} from "../utils/matching.js";
import {
  isSupabaseConfigured,
  newUuid,
  formatStamp,
  checkAdminSession,
  subscribeAuthChanges,
  signInAdmin,
  signOutAdmin,
  changeAdminPassword,
  fetchPublicExchangeState,
  fetchAdminOnlyState,
  dbMarkGiftSent,
  dbConfirmReceived,
  dbSetMatchingLocked,
  dbReplaceMatches,
  dbReplaceRoster,
  dbInsertStaffBatch,
  dbConsoleAddStaff,
  dbConsoleRemoveStaff,
  dbUpdateMatchStatus,
  dbNudgeMatches,
  dbInsertLockedPair,
  dbDeleteLockedPair,
  dbInsertExclusion,
  dbUpdateExclusionMutual,
  dbDeleteExclusion,
  dbInsertAuditLog,
} from "../lib/supabase.js";
import {
  ROUTES,
  parseRoute,
  resolveGuardedRoute,
  getBrowserLocation,
  syncBrowserUrl,
} from "../utils/router.js";

const LOCAL_STATE_KEY = "bravewood_gift_exchange_state_v2";
const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_COOLDOWN_MS = 30_000;

function validateStrongPassword(password) {
  if (!password || password.length < 10) {
    return "Password must be at least 10 characters long.";
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return "Password must include uppercase, lowercase, a number, and a symbol.";
  }
  return null;
}

const SAFE_USER_ERROR_PATTERNS = [
  /already exists/i,
  /minimum 3 participants/i,
  /violating a matching rule/i,
  /full name is required/i,
  /staff member not found/i,
  /maximum allowed size/i,
  /current password is incorrect/i,
  /cannot stitch dropout/i,
];

function toSafeErrorMessage(err, fallback = "Operation failed. Please try again.") {
  if (import.meta.env?.DEV) {
    console.error("[Bravewood Exchange Error]", err);
  }
  const msg = typeof err?.message === "string" ? err.message.trim() : "";
  if (msg && SAFE_USER_ERROR_PATTERNS.some((re) => re.test(msg))) {
    return msg;
  }
  return fallback;
}

const INITIAL_STAFF = [
  { id: "s1", fullName: "Lanre Balogun", department: "Operations", workMode: "onsite", wishlistNotes: "Pour-over coffee beans, leather notebook, or a clean desk mat. No mugs please." },
  { id: "s2", fullName: "Vincent Adeyemi", department: "Product", workMode: "onsite", wishlistNotes: "Scented candles (woody/amber), USB-C tech pouch, or minimalist desk lamp." },
  { id: "s3", fullName: "Dare Ogunleye", department: "Engineering", workMode: "remote", wishlistNotes: "Mechanical keycap set, wireless charging stand, or dark chocolate assortment." },
  { id: "s4", fullName: "Amaka Okafor", department: "People & HR", workMode: "onsite", wishlistNotes: "Aromatherapy diffuser, hardcover fiction, or herbal tea sampler." },
  { id: "s5", fullName: "Tunde Bakare", department: "Finance", workMode: "onsite", wishlistNotes: "Insulated stainless tumbler, pocket organizer, or classic board game." },
  { id: "s6", fullName: "Zainab Musa", department: "Marketing", workMode: "remote", wishlistNotes: "Polaroid film pack, ceramic planter, or specialty matcha kit." },
  { id: "s7", fullName: "Chidi Eze", department: "Engineering", workMode: "onsite", wishlistNotes: "Laptop stand, noise-isolating earbuds case, or spiced ground coffee." },
  { id: "s8", fullName: "Bimpe Adebayo", department: "Legal", workMode: "remote", wishlistNotes: "Fountain pen ink set, silk sleep mask, or gourmet olive oil." },
];

const INITIAL_MATCHES = [
  { id: "m-1", giverId: "s1", receiverId: "s2", status: "pending", giverMarkedSentAt: null, giverMarkedSentAtIso: null, receivedAt: null, receivedAtIso: null, lastRemindedAt: null, lastRemindedAtIso: null, thankYouNote: "" },
  { id: "m-2", giverId: "s2", receiverId: "s3", status: "received", giverMarkedSentAt: "Dec 8, 2:15 PM", giverMarkedSentAtIso: null, receivedAt: "Dec 9, 9:40 AM", receivedAtIso: null, lastRemindedAt: null, lastRemindedAtIso: null, thankYouNote: "Vincent nailed it—the wireless stand is already on my desk!" },
  { id: "m-3", giverId: "s3", receiverId: "s4", status: "sent", giverMarkedSentAt: "Dec 9, 8:20 AM", giverMarkedSentAtIso: null, receivedAt: null, receivedAtIso: null, lastRemindedAt: null, lastRemindedAtIso: null, thankYouNote: "" },
  { id: "m-4", giverId: "s4", receiverId: "s5", status: "received", giverMarkedSentAt: "Dec 7, 4:05 PM", giverMarkedSentAtIso: null, receivedAt: "Dec 8, 11:12 AM", receivedAtIso: null, lastRemindedAt: null, lastRemindedAtIso: null, thankYouNote: "Best insulated tumbler I've ever owned. Thank you Amaka!" },
  { id: "m-5", giverId: "s5", receiverId: "s6", status: "pending", giverMarkedSentAt: null, giverMarkedSentAtIso: null, receivedAt: null, receivedAtIso: null, lastRemindedAt: "Dec 8, 5:00 PM", lastRemindedAtIso: null, thankYouNote: "" },
  { id: "m-6", giverId: "s6", receiverId: "s7", status: "received", giverMarkedSentAt: "Dec 8, 1:10 PM", giverMarkedSentAtIso: null, receivedAt: "Dec 8, 4:45 PM", receivedAtIso: null, lastRemindedAt: null, lastRemindedAtIso: null, thankYouNote: "Spiced coffee beans smell incredible. Appreciate you Zainab!" },
  { id: "m-7", giverId: "s7", receiverId: "s8", status: "pending", giverMarkedSentAt: null, giverMarkedSentAtIso: null, receivedAt: null, receivedAtIso: null, lastRemindedAt: null, lastRemindedAtIso: null, thankYouNote: "" },
  { id: "m-8", giverId: "s8", receiverId: "s1", status: "pending", giverMarkedSentAt: null, giverMarkedSentAtIso: null, receivedAt: null, receivedAtIso: null, lastRemindedAt: null, lastRemindedAtIso: null, thankYouNote: "" },
];

function nowStamp() {
  return formatStamp(new Date());
}

function safeStorageGet(storage, key) {
  try {
    return storage?.getItem(key) || null;
  } catch {
    return null;
  }
}

function safeStorageSet(storage, key, val) {
  try {
    storage?.setItem(key, val);
  } catch {
    // Ignore storage quota or SSR/Node environment
  }
}

export const store = {
  storageMode: isSupabaseConfigured ? "supabase" : "local", // 'supabase' | 'local'
  isLoading: isSupabaseConfigured,
  isSyncing: false,
  loadError: null,
  rerollDisabled: true, // Preserves existing pairings until further notice

  view: "staff", // 'staff' | 'admin' (kept in sync with route)
  route: "staff", // 'staff' | 'login' | 'admin'
  redirectAfterLogin: ROUTES.ADMIN,
  authRedirectNotice: null,
  currentUserId: "",

  auth: {
    isAuthenticated: false,
    email: null,
    userId: null,
    role: null, // 'admin' | 'hr' | null
    error: null,
    busy: false,
    checking: false,
    failedAttempts: 0,
    lockedUntil: 0,
  },
  _authUnsubscribe: null,

  event: {
    id: "local-default",
    slug: "default",
    title: "Bravewood Gift Exchange 2026",
    budgetLimit: "No budget cap",
    exchangeDate: "December 14, 2026",
    location: "In the office",
    matchingLocked: true,
  },
  staff: [...INITIAL_STAFF],
  matches: [...INITIAL_MATCHES],
  lockedPairs: [], // { id, giverId, receiverId }
  exclusions: [], // { id, giverId, receiverId, mutual }
  filters: {
    staffSearch: "",
    staffStatus: "all",
    staffDept: "all",
    staffPage: 1,
    adminSearch: "",
    adminStatus: "all",
    hrStaffSearch: "",
  },
  auditLogs: [
    { id: "log-1", timestamp: "Dec 7, 10:00 AM", actor: "Admin", action: "Published & locked initial 8-staff circular matches." },
    { id: "log-2", timestamp: "Dec 8, 5:00 PM", actor: "Admin", action: "Sent reminder to Tunde Bakare (Pending match)." },
  ],
  toast: null,
  musicMuted: false,
  currentSongTitle: "Jingle Bells",
  modal: null, // null | 'confirm-received' | 'upload-csv' | 'add-staff' | 'remove-staff' | 'change-password'
  pendingRemoveStaffId: "",

  listeners: new Set(),

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  },

  notify() {
    this.listeners.forEach((fn) => fn(this));
  },

  persistLocalState() {
    if (this.storageMode !== "local") return;
    const payload = {
      event: this.event,
      staff: this.staff,
      matches: this.matches,
      lockedPairs: this.lockedPairs,
      exclusions: this.exclusions,
      auditLogs: this.auditLogs,
    };
    safeStorageSet(globalThis.localStorage, LOCAL_STATE_KEY, JSON.stringify(payload));
  },

  hydrateLocalState() {
    const raw = safeStorageGet(globalThis.localStorage, LOCAL_STATE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.event) this.event = parsed.event;
        if (Array.isArray(parsed.staff)) this.staff = parsed.staff;
        if (Array.isArray(parsed.matches)) this.matches = parsed.matches;
        if (Array.isArray(parsed.lockedPairs)) this.lockedPairs = parsed.lockedPairs;
        if (Array.isArray(parsed.exclusions)) this.exclusions = parsed.exclusions;
        if (Array.isArray(parsed.auditLogs)) this.auditLogs = parsed.auditLogs;
        if (this.currentUserId && !this.staff.some((s) => s.id === this.currentUserId)) {
          this.currentUserId = "";
        }
      } catch {
        // Ignore malformed localStorage
      }
    }
  },

  applyRouteResolution(pathname, search = "", { pushHistory = false, replaceHistory = false } = {}) {
    const resolved = resolveGuardedRoute(
      pathname,
      search,
      this.auth.isAuthenticated,
      this.auth.role
    );
    this.route = resolved.route;
    this.view = resolved.route === "staff" ? "staff" : resolved.route;

    if (resolved.redirectTo) {
      this.redirectAfterLogin = resolved.redirectTo;
    }
    this.authRedirectNotice = null;

    if (resolved.replace || replaceHistory) {
      syncBrowserUrl(resolved.path, true);
    } else if (pushHistory) {
      syncBrowserUrl(resolved.path, false);
    }

    this.notify();
    return resolved;
  },

  async navigate(targetPath, { replace = false } = {}) {
    const [rawPathname, rawSearch = ""] = String(targetPath || ROUTES.STAFF).split("?");
    const search = rawSearch ? `?${rawSearch}` : "";
    const parsed = parseRoute(rawPathname, search);

    this.auth.error = null;

    // For protected routes (/admin or /hr) in Supabase mode, re-verify JWT with Auth server (getUser)
    if (parsed.requiredRole && this.storageMode === "supabase") {
      this.auth.checking = true;
      this.route = parsed.route;
      this.view = parsed.route;
      this.notify();

      try {
        const session = await checkAdminSession();
        const wasFullAdmin = this.auth.isAuthenticated && this.auth.role === "admin";
        this.auth.isAuthenticated = session.isAuthenticated;
        this.auth.email = session.email;
        this.auth.userId = session.userId;
        this.auth.role = session.role;

        if (session.isAuthenticated && session.role === "admin" && !wasFullAdmin && this.event.id) {
          const adminState = await fetchAdminOnlyState(this.event.id);
          this.lockedPairs = adminState.lockedPairs;
          this.exclusions = adminState.exclusions;
          this.auditLogs = adminState.auditLogs;
        } else if (!session.isAuthenticated || session.role !== "admin") {
          this.lockedPairs = [];
          this.exclusions = [];
          this.auditLogs = [];
        }
      } catch {
        this.auth.isAuthenticated = false;
        this.auth.email = null;
        this.auth.userId = null;
        this.auth.role = null;
      } finally {
        this.auth.checking = false;
      }
    }

    return this.applyRouteResolution(rawPathname, search, {
      pushHistory: !replace,
      replaceHistory: replace,
    });
  },

  async handlePopState() {
    const { pathname, search } = getBrowserLocation();
    await this.navigate(`${pathname}${search}`, { replace: true });
  },

  async init() {
    const { pathname, search } = getBrowserLocation();

    if (this.storageMode === "local") {
      this.hydrateLocalState();
      this.isLoading = false;
      this.applyRouteResolution(pathname, search, { replaceHistory: true });
      return;
    }

    this.isLoading = true;
    this.loadError = null;
    this.notify();

    // Listen for live auth changes (e.g., sign-out in another tab or expired token)
    if (!this._authUnsubscribe) {
      this._authUnsubscribe = subscribeAuthChanges(async (event, session) => {
        if (event === "SIGNED_OUT" || !session) {
          const wasAdmin = this.auth.isAuthenticated;
          this.auth.isAuthenticated = false;
          this.auth.email = null;
          this.auth.userId = null;
          this.auth.role = null;
          this.lockedPairs = [];
          this.exclusions = [];
          this.auditLogs = [];
          if (this.route === "admin" || this.route === "hr") {
            const target = this.route === "hr" ? ROUTES.HR : ROUTES.ADMIN;
            this.applyRouteResolution(target, "", { replaceHistory: true });
            if (wasAdmin) {
              this.setToast("Your session ended. Please sign in again.");
            }
          } else {
            this.notify();
          }
        }
      });
    }

    try {
      const [publicState, session] = await Promise.all([
        fetchPublicExchangeState(),
        checkAdminSession(),
      ]);

      this.event = publicState.event;
      this.staff = publicState.staff;
      this.matches = publicState.matches;
      if (this.currentUserId && !this.staff.some((s) => s.id === this.currentUserId)) {
        this.currentUserId = "";
      }

      this.auth.isAuthenticated = session.isAuthenticated;
      this.auth.email = session.email;
      this.auth.userId = session.userId;
      this.auth.role = session.role;

      if (session.isAuthenticated && session.role === "admin" && this.event.id) {
        const adminState = await fetchAdminOnlyState(this.event.id);
        this.lockedPairs = adminState.lockedPairs;
        this.exclusions = adminState.exclusions;
        this.auditLogs = adminState.auditLogs;
      } else {
        this.lockedPairs = [];
        this.exclusions = [];
        this.auditLogs = [];
      }
    } catch (err) {
      this.loadError = toSafeErrorMessage(err, "Could not connect to the database. Please try again shortly.");
    } finally {
      this.isLoading = false;
      this.applyRouteResolution(pathname, search, { replaceHistory: true });
    }
  },

  async refreshFromSupabase() {
    if (this.storageMode !== "supabase") return;
    try {
      const publicState = await fetchPublicExchangeState();
      this.event = publicState.event;
      this.staff = publicState.staff;
      this.matches = publicState.matches;
      if (this.currentUserId && !this.staff.some((s) => s.id === this.currentUserId)) {
        this.currentUserId = "";
      }
      if (this.auth.isAuthenticated && this.auth.role === "admin" && this.event.id) {
        const adminState = await fetchAdminOnlyState(this.event.id);
        this.lockedPairs = adminState.lockedPairs;
        this.exclusions = adminState.exclusions;
        this.auditLogs = adminState.auditLogs;
      }
      this.notify();
    } catch (err) {
      this.setToast(toSafeErrorMessage(err, "Could not refresh latest exchange data."));
    }
  },

  setToast(message) {
    this.toast = message;
    this.notify();
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.toast = null;
      this.notify();
    }, 3800);
  },

  isFullAdmin() {
    return this.auth.isAuthenticated && this.auth.role === "admin";
  },

  isHrOrAdmin() {
    return this.auth.isAuthenticated && (this.auth.role === "admin" || this.auth.role === "hr");
  },

  requireAdmin() {
    if (!this.isFullAdmin()) {
      this.setToast("Full Admin access required for this action.");
      return false;
    }
    return true;
  },

  requireConsoleAccess() {
    if (!this.isHrOrAdmin()) {
      this.setToast("Admin or HR sign-in required for this action.");
      return false;
    }
    return true;
  },

  async log(action, actor = null) {
    const actorName = actor || this.auth.email || "Admin";
    if (this.isFullAdmin()) {
      this.auditLogs.unshift({
        id: newUuid(),
        timestamp: nowStamp(),
        actor: actorName,
        action,
      });
    }
    if (this.storageMode === "supabase" && this.isFullAdmin() && this.event.id) {
      try {
        await dbInsertAuditLog(this.event.id, actorName, action);
      } catch {
        // Non-blocking audit log error
      }
    } else if (this.storageMode === "local") {
      this.persistLocalState();
    }
  },

  // ==========================================================================
  // ADMIN AUTH ACTIONS
  // ==========================================================================
  async loginAdmin(email, password, expectedRole = "admin") {
    const cleanEmail = (email || "").trim().toLowerCase();
    if (!cleanEmail || !password) {
      this.auth.error = "Please enter both credentials.";
      this.notify();
      return false;
    }

    // OWASP A07: Client-side progressive brute-force cooldown (complements Supabase Auth server rate limits)
    const now = Date.now();
    if (this.auth.lockedUntil && now < this.auth.lockedUntil) {
      const secs = Math.ceil((this.auth.lockedUntil - now) / 1000);
      this.auth.error = `Too many failed attempts. Please wait ${secs}s and try again.`;
      this.notify();
      return false;
    }

    if (this.storageMode !== "supabase") {
      this.auth.error = "Supabase authentication is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.";
      this.notify();
      return false;
    }

    this.auth.busy = true;
    this.auth.error = null;
    this.notify();

    try {
      const result = await signInAdmin(cleanEmail, password, expectedRole);
      this.auth.isAuthenticated = true;
      this.auth.email = result.email;
      this.auth.userId = result.userId;
      this.auth.role = result.role;
      this.auth.error = null;
      this.auth.failedAttempts = 0;
      this.auth.lockedUntil = 0;

      const publicState = await fetchPublicExchangeState();
      this.event = publicState.event;
      this.staff = publicState.staff;
      this.matches = publicState.matches;

      // Only full Admin fetches locked pairings, exclusions, and audit logs
      if (result.role === "admin" && this.event.id) {
        const adminState = await fetchAdminOnlyState(this.event.id);
        this.lockedPairs = adminState.lockedPairs;
        this.exclusions = adminState.exclusions;
        this.auditLogs = adminState.auditLogs;
      } else {
        this.lockedPairs = [];
        this.exclusions = [];
        this.auditLogs = [];
      }

      this.auth.busy = false;
      const dest = result.role === "hr" ? ROUTES.HR : ROUTES.ADMIN;
      this.applyRouteResolution(dest, "", { replaceHistory: true });
      this.setToast(`Signed in as ${result.role === "hr" ? "HR" : result.email}.`);
      return true;
    } catch {
      this.auth.failedAttempts += 1;
      if (this.auth.failedAttempts >= LOGIN_MAX_ATTEMPTS) {
        this.auth.lockedUntil = Date.now() + LOGIN_COOLDOWN_MS;
        this.auth.failedAttempts = 0;
        this.auth.error = "Too many failed attempts. Please wait 30 seconds and try again.";
      } else {
        // Generic error prevents account/role enumeration (OWASP A07)
        this.auth.error = "Invalid credentials or unauthorized account.";
      }
      this.auth.busy = false;
      this.notify();
      return false;
    }
  },

  async logoutAdmin() {
    const prevRole = this.auth.role;
    if (this.storageMode === "supabase") {
      await signOutAdmin();
      this.lockedPairs = [];
      this.exclusions = [];
      this.auditLogs = [];
    }
    this.auth.isAuthenticated = false;
    this.auth.email = null;
    this.auth.userId = null;
    this.auth.role = null;
    this.auth.error = null;
    if (this.modal === "change-password") {
      this.modal = null;
    }
    const loginDest = prevRole === "hr" ? ROUTES.HR_LOGIN : ROUTES.ADMIN_LOGIN;
    this.applyRouteResolution(loginDest, "", { replaceHistory: true });
    this.setToast(prevRole === "hr" ? "Signed out of HR Portal." : "Signed out of Admin Console.");
  },

  async updateAdminPassword(currentPassword, newPassword, confirmPassword) {
    if (!this.requireAdmin()) return false;
    if (!currentPassword || !newPassword) {
      this.setToast("Please fill in your current and new password.");
      return false;
    }
    const strengthErr = validateStrongPassword(newPassword);
    if (strengthErr) {
      this.setToast(strengthErr);
      return false;
    }
    if (newPassword !== confirmPassword) {
      this.setToast("New password and confirmation do not match.");
      return false;
    }
    if (currentPassword === newPassword) {
      this.setToast("New password must differ from your current password.");
      return false;
    }

    if (this.storageMode !== "supabase") {
      this.setToast("Connect Supabase to update admin credentials.");
      return false;
    }

    this.auth.busy = true;
    this.notify();

    try {
      await changeAdminPassword(this.auth.email, currentPassword, newPassword);
      await this.log("Updated admin login password.");
      this.auth.busy = false;
      this.closeModal();
      this.setToast("Admin password updated securely.");
      return true;
    } catch (err) {
      this.auth.busy = false;
      this.setToast(toSafeErrorMessage(err, "Failed to update password."));
      return false;
    }
  },

  // ==========================================================================
  // GETTERS & VIEW STATE
  // ==========================================================================
  getStaffMap() {
    return new Map(this.staff.map((s) => [s.id, s]));
  },

  getDepartments() {
    return [...new Set(this.staff.map((s) => s.department))].sort();
  },

  getMatchingOptions() {
    return {
      lockedPairs: this.lockedPairs,
      exclusions: this.exclusions,
    };
  },

  getRuleEvaluation() {
    return evaluateMatchingRules(this.matches, this.lockedPairs, this.exclusions);
  },

  setView(view) {
    if (view === "hr") return this.navigate(ROUTES.HR);
    return this.navigate(view === "admin" ? ROUTES.ADMIN : ROUTES.STAFF);
  },

  setCurrentUser(userId) {
    this.currentUserId = userId || "";
    this.notify();
  },

  updateFilter(key, value) {
    this.filters[key] = value;
    if (key === "staffSearch" || key === "staffStatus" || key === "staffDept") {
      this.filters.staffPage = 1;
    }
    this.notify();
  },

  setStaffPage(page) {
    const next = Math.max(1, Number(page) || 1);
    this.filters.staffPage = next;
    this.notify();
  },

  openModal(name, payload = null) {
    const adminOnlyModals = ["upload-csv", "change-password"];
    const consoleModals = ["add-staff", "remove-staff"];
    if (adminOnlyModals.includes(name) && !this.requireAdmin()) return;
    if (consoleModals.includes(name) && !this.requireConsoleAccess()) return;
    if (name === "remove-staff") {
      this.pendingRemoveStaffId = typeof payload === "string" ? payload : "";
    }
    this.modal = name;
    this.notify();
  },

  closeModal() {
    this.modal = null;
    this.pendingRemoveStaffId = "";
    this.notify();
  },

  // ==========================================================================
  // STAFF SELF-SERVICE ACTIONS
  // ==========================================================================
  async markAsSent(matchId) {
    const m = this.matches.find((x) => x.id === matchId);
    if (!m || m.status === "received") return;

    const nowIso = new Date().toISOString();
    if (this.storageMode === "supabase") {
      try {
        this.isSyncing = true;
        await dbMarkGiftSent(matchId);
      } catch (err) {
        this.isSyncing = false;
        this.setToast(toSafeErrorMessage(err, "Could not update gift status. Please try again."));
        return;
      } finally {
        this.isSyncing = false;
      }
    }

    m.status = "sent";
    m.giverMarkedSentAt = formatStamp(nowIso);
    m.giverMarkedSentAtIso = nowIso;
    this.persistLocalState();
    this.setToast("Marked as Sent / Dropped Off. Recipient notified.");
  },

  async confirmReceived(matchId, thankYouNote = "") {
    const m = this.matches.find((x) => x.id === matchId);
    if (!m) {
      this.closeModal();
      this.setToast("Could not find this match. Please refresh and try again.");
      return;
    }

    const cleanNote = (thankYouNote || "").trim();
    const nowIso = new Date().toISOString();
    if (this.storageMode === "supabase") {
      try {
        this.isSyncing = true;
        await dbConfirmReceived(matchId, cleanNote);
      } catch (err) {
        this.isSyncing = false;
        this.setToast(toSafeErrorMessage(err, "Could not confirm receipt. Please try again."));
        return;
      } finally {
        this.isSyncing = false;
      }
    }

    m.status = "received";
    m.receivedAt = formatStamp(nowIso);
    m.receivedAtIso = nowIso;
    if (cleanNote) {
      m.thankYouNote = cleanNote;
    }
    this.persistLocalState();
    this.modal = null;
    this.setToast("Gift receipt confirmed! Status updated to Received.");
  },

  // ==========================================================================
  // ADMIN ACTIONS: LOCKED LIST & EXCLUSION LIST
  // ==========================================================================
  async addLockedPair(giverId, receiverId) {
    if (!this.requireAdmin()) return;
    if (!giverId || !receiverId) {
      this.setToast("Please select both a giver and a receiver.");
      return;
    }
    if (giverId === receiverId) {
      this.setToast("A staff member cannot be locked to pick themselves.");
      return;
    }

    const staffMap = this.getStaffMap();
    const giver = staffMap.get(giverId);
    const receiver = staffMap.get(receiverId);
    if (!giver || !receiver) {
      this.setToast("Selected staff member not found.");
      return;
    }

    const duplicate = this.lockedPairs.find(
      (lp) => lp.giverId === giverId && lp.receiverId === receiverId
    );
    if (duplicate) {
      this.setToast(`${giver.fullName} → ${receiver.fullName} is already in the locked list.`);
      return;
    }

    const existingGiverLock = this.lockedPairs.find((lp) => lp.giverId === giverId);
    if (existingGiverLock) {
      const other = staffMap.get(existingGiverLock.receiverId)?.fullName || "another colleague";
      this.setToast(`${giver.fullName} is already locked to pick ${other}. Remove that rule first.`);
      return;
    }

    const existingReceiverLock = this.lockedPairs.find((lp) => lp.receiverId === receiverId);
    if (existingReceiverLock) {
      const other = staffMap.get(existingReceiverLock.giverId)?.fullName || "another colleague";
      this.setToast(`${receiver.fullName} is already locked to be picked by ${other}. Remove that rule first.`);
      return;
    }

    const reciprocalLock = this.lockedPairs.find(
      (lp) => lp.giverId === receiverId && lp.receiverId === giverId
    );
    if (reciprocalLock) {
      this.setToast(
        `Cannot lock ${giver.fullName} → ${receiver.fullName}: reciprocal pair (${receiver.fullName} → ${giver.fullName}) is already locked.`
      );
      return;
    }

    const conflictingExclusion = this.exclusions.find(
      (ex) =>
        (ex.giverId === giverId && ex.receiverId === receiverId) ||
        (ex.mutual && ex.giverId === receiverId && ex.receiverId === giverId)
    );
    if (conflictingExclusion) {
      this.setToast(
        `Conflict: ${giver.fullName} → ${receiver.fullName} is blocked by your Exclusion List. Remove the exclusion first.`
      );
      return;
    }

    const newRule = {
      id: newUuid(),
      giverId,
      receiverId,
    };
    const nextLocked = [...this.lockedPairs, newRule];

    try {
      generateMatches(this.staff, { lockedPairs: nextLocked, exclusions: this.exclusions });
    } catch (err) {
      this.setToast(`Cannot add lock: ${err.message}`);
      return;
    }

    if (this.storageMode === "supabase") {
      try {
        this.isSyncing = true;
        this.notify();
        await dbInsertLockedPair(this.event.id, newRule);
      } catch (err) {
        this.isSyncing = false;
        this.setToast(toSafeErrorMessage(err, "Could not save changes. Please try again."));
        return;
      } finally {
        this.isSyncing = false;
      }
    }

    this.lockedPairs = nextLocked;
    await this.log(`Added locked pairing: ${giver.fullName} → ${receiver.fullName}.`);
    this.persistLocalState();
    this.setToast(`Locked pairing added: ${giver.fullName} → ${receiver.fullName}.`);
  },

  async removeLockedPair(ruleId) {
    if (!this.requireAdmin()) return;
    const rule = this.lockedPairs.find((lp) => lp.id === ruleId);
    if (!rule) return;

    if (this.storageMode === "supabase") {
      try {
        this.isSyncing = true;
        this.notify();
        await dbDeleteLockedPair(ruleId);
      } catch (err) {
        this.isSyncing = false;
        this.setToast(toSafeErrorMessage(err, "Could not save changes. Please try again."));
        return;
      } finally {
        this.isSyncing = false;
      }
    }

    const staffMap = this.getStaffMap();
    const giver = staffMap.get(rule.giverId)?.fullName || "Unknown";
    const receiver = staffMap.get(rule.receiverId)?.fullName || "Unknown";
    this.lockedPairs = this.lockedPairs.filter((lp) => lp.id !== ruleId);
    await this.log(`Removed locked pairing: ${giver} → ${receiver}.`);
    this.persistLocalState();
    this.setToast(`Removed locked pairing: ${giver} → ${receiver}.`);
  },

  async addExclusion(giverId, receiverId, mutual = true) {
    if (!this.requireAdmin()) return;
    if (!giverId || !receiverId) {
      this.setToast("Please select both staff members for the exclusion.");
      return;
    }
    if (giverId === receiverId) {
      this.setToast("Select two different staff members (self-matching is already prevented).");
      return;
    }

    const staffMap = this.getStaffMap();
    const giver = staffMap.get(giverId);
    const receiver = staffMap.get(receiverId);
    if (!giver || !receiver) {
      this.setToast("Selected staff member not found.");
      return;
    }

    const forwardLock = this.lockedPairs.find(
      (lp) => lp.giverId === giverId && lp.receiverId === receiverId
    );
    if (forwardLock) {
      this.setToast(
        `Conflict: ${giver.fullName} → ${receiver.fullName} is in your Locked List. Remove the lock first.`
      );
      return;
    }
    if (mutual) {
      const reverseLock = this.lockedPairs.find(
        (lp) => lp.giverId === receiverId && lp.receiverId === giverId
      );
      if (reverseLock) {
        this.setToast(
          `Conflict: ${receiver.fullName} → ${giver.fullName} is in your Locked List. Use one-way exclusion or remove the lock first.`
        );
        return;
      }
    }

    const existingSamePair = this.exclusions.find(
      (ex) =>
        (ex.giverId === giverId && ex.receiverId === receiverId) ||
        (ex.giverId === receiverId && ex.receiverId === giverId)
    );

    if (existingSamePair) {
      if (existingSamePair.mutual) {
        this.setToast(`${giver.fullName} & ${receiver.fullName} are already mutually excluded.`);
        return;
      }
      if (!mutual && existingSamePair.giverId === giverId && existingSamePair.receiverId === receiverId) {
        this.setToast(`${giver.fullName} ✕→ ${receiver.fullName} is already in the exclusion list.`);
        return;
      }
      const upgraded = this.exclusions.map((ex) =>
        ex.id === existingSamePair.id ? { ...ex, mutual: true } : ex
      );
      try {
        generateMatches(this.staff, { lockedPairs: this.lockedPairs, exclusions: upgraded });
      } catch (err) {
        this.setToast(`Cannot add exclusion: ${err.message}`);
        return;
      }

      if (this.storageMode === "supabase") {
        try {
          this.isSyncing = true;
          this.notify();
          await dbUpdateExclusionMutual(existingSamePair.id, true);
        } catch (err) {
          this.isSyncing = false;
          this.setToast(toSafeErrorMessage(err, "Could not save changes. Please try again."));
          return;
        } finally {
          this.isSyncing = false;
        }
      }

      this.exclusions = upgraded;
      await this.log(`Upgraded exclusion to mutual: ${giver.fullName} ✕↔✕ ${receiver.fullName}.`);
      this.persistLocalState();
      this.setToast(`Upgraded exclusion to mutual: ${giver.fullName} & ${receiver.fullName}.`);
      return;
    }

    const newRule = {
      id: newUuid(),
      giverId,
      receiverId,
      mutual: Boolean(mutual),
    };
    const nextExclusions = [...this.exclusions, newRule];

    try {
      generateMatches(this.staff, { lockedPairs: this.lockedPairs, exclusions: nextExclusions });
    } catch (err) {
      this.setToast(`Cannot add exclusion: ${err.message}`);
      return;
    }

    if (this.storageMode === "supabase") {
      try {
        this.isSyncing = true;
        this.notify();
        await dbInsertExclusion(this.event.id, newRule);
      } catch (err) {
        this.isSyncing = false;
        this.setToast(toSafeErrorMessage(err, "Could not save changes. Please try again."));
        return;
      } finally {
        this.isSyncing = false;
      }
    }

    this.exclusions = nextExclusions;
    const label = mutual
      ? `${giver.fullName} ✕↔✕ ${receiver.fullName} (mutual)`
      : `${giver.fullName} ✕→ ${receiver.fullName} (one-way)`;
    await this.log(`Added exclusion: ${label}.`);
    this.persistLocalState();
    this.setToast(`Exclusion added: ${label}.`);
  },

  async removeExclusion(ruleId) {
    if (!this.requireAdmin()) return;
    const rule = this.exclusions.find((ex) => ex.id === ruleId);
    if (!rule) return;

    if (this.storageMode === "supabase") {
      try {
        this.isSyncing = true;
        this.notify();
        await dbDeleteExclusion(ruleId);
      } catch (err) {
        this.isSyncing = false;
        this.setToast(toSafeErrorMessage(err, "Could not save changes. Please try again."));
        return;
      } finally {
        this.isSyncing = false;
      }
    }

    const staffMap = this.getStaffMap();
    const giver = staffMap.get(rule.giverId)?.fullName || "Unknown";
    const receiver = staffMap.get(rule.receiverId)?.fullName || "Unknown";
    this.exclusions = this.exclusions.filter((ex) => ex.id !== ruleId);
    await this.log(`Removed exclusion: ${giver} ${rule.mutual ? "✕↔✕" : "✕→"} ${receiver}.`);
    this.persistLocalState();
    this.setToast(`Removed exclusion between ${giver} and ${receiver}.`);
  },

  // ==========================================================================
  // ADMIN ACTIONS: LOCK, RE-ROLL, OVERRIDE, NUDGE, STAFF & CSV IMPORT
  // ==========================================================================
  async toggleLock() {
    if (!this.requireAdmin()) return;
    const nextLocked = !this.event.matchingLocked;

    if (this.storageMode === "supabase") {
      try {
        this.isSyncing = true;
        this.notify();
        await dbSetMatchingLocked(this.event.id, nextLocked);
      } catch (err) {
        this.isSyncing = false;
        this.setToast(toSafeErrorMessage(err, "Could not save changes. Please try again."));
        return;
      } finally {
        this.isSyncing = false;
      }
    }

    this.event.matchingLocked = nextLocked;
    await this.log(
      nextLocked ? "Locked matches to prevent accidental reshuffle." : "Unlocked matches for re-rolling."
    );
    this.persistLocalState();
    this.setToast(nextLocked ? "Matches locked." : "Matches unlocked.");
  },

  async applyRulesAndReroll() {
    if (!this.requireAdmin()) return;
    if (this.rerollDisabled) {
      this.setToast("Re-roll is currently disabled to preserve existing pairings.");
      return;
    }
    let nextMatches;
    try {
      nextMatches = generateMatches(this.staff, this.getMatchingOptions());
    } catch (err) {
      this.setToast(err.message);
      return;
    }

    if (this.storageMode === "supabase") {
      try {
        this.isSyncing = true;
        this.notify();
        await dbReplaceMatches(this.event.id, nextMatches);
      } catch (err) {
        this.isSyncing = false;
        this.setToast(toSafeErrorMessage(err, "Could not save changes. Please try again."));
        return;
      } finally {
        this.isSyncing = false;
      }
    }

    this.matches = nextMatches;
    await this.log(
      `Applied ${this.lockedPairs.length} lock(s) & ${this.exclusions.length} exclusion(s) and regenerated matches for ${this.staff.length} staff.`
    );
    this.persistLocalState();
    this.setToast(
      `Matches updated with ${this.lockedPairs.length} locked pair(s) and ${this.exclusions.length} exclusion(s).`
    );
  },

  async rerollMatches() {
    if (!this.requireAdmin()) return;
    if (this.rerollDisabled) {
      this.setToast("Re-roll is currently disabled to preserve existing pairings.");
      return;
    }

    let nextMatches;
    try {
      nextMatches = generateMatches(this.staff, this.getMatchingOptions());
    } catch (err) {
      this.setToast(err.message);
      return;
    }

    if (this.storageMode === "supabase") {
      try {
        this.isSyncing = true;
        this.notify();
        await dbReplaceMatches(this.event.id, nextMatches);
      } catch (err) {
        this.isSyncing = false;
        this.setToast(toSafeErrorMessage(err, "Could not save changes. Please try again."));
        return;
      } finally {
        this.isSyncing = false;
      }
    }

    this.matches = nextMatches;
    const ruleNote =
      this.lockedPairs.length || this.exclusions.length
        ? ` (${this.lockedPairs.length} locked, ${this.exclusions.length} excluded)`
        : "";
    await this.log(`Generated fresh non-reciprocal matches for ${this.staff.length} staff${ruleNote}.`);
    this.persistLocalState();
    this.setToast(`Generated new non-reciprocal matches for ${this.staff.length} staff${ruleNote}.`);
  },

  async adminOverrideStatus(matchId, targetStatus = null) {
    if (!this.requireConsoleAccess()) return;
    const m = this.matches.find((x) => x.id === matchId);
    if (!m) return;
    const staffMap = this.getStaffMap();
    const giver = staffMap.get(m.giverId)?.fullName || "Giver";
    const receiver = staffMap.get(m.receiverId)?.fullName || "Receiver";

    const nextStatus = targetStatus || (m.status === "received" ? "pending" : "received");
    const nowIso = new Date().toISOString();

    let nextSentIso = m.giverMarkedSentAtIso || null;
    let nextReceivedIso = m.receivedAtIso || null;

    if (nextStatus === "sent") {
      nextSentIso = nextSentIso || nowIso;
      nextReceivedIso = null;
    } else if (nextStatus === "received") {
      nextReceivedIso = nowIso;
    } else {
      nextSentIso = null;
      nextReceivedIso = null;
    }

    const actionMessage =
      nextStatus === "sent"
        ? `Confirmed Sent on behalf of ${giver} → ${receiver}.`
        : nextStatus === "received"
        ? `Confirmed Received on behalf of ${giver} → ${receiver}.`
        : `Reverted ${giver} → ${receiver} to Pending.`;

    if (this.storageMode === "supabase") {
      try {
        this.isSyncing = true;
        this.notify();
        await dbUpdateMatchStatus(matchId, { status: nextStatus });
      } catch (err) {
        this.isSyncing = false;
        this.setToast(toSafeErrorMessage(err, "Could not save changes. Please try again."));
        return;
      } finally {
        this.isSyncing = false;
      }
    }

    m.status = nextStatus;
    m.giverMarkedSentAtIso = nextSentIso;
    m.giverMarkedSentAt = nextSentIso ? formatStamp(nextSentIso) : null;
    m.receivedAtIso = nextReceivedIso;
    m.receivedAt = nextReceivedIso ? formatStamp(nextReceivedIso) : null;

    if (this.isFullAdmin()) {
      this.auditLogs.unshift({
        id: newUuid(),
        timestamp: nowStamp(),
        actor: this.auth.email || "Admin",
        action: actionMessage,
      });
    }
    this.persistLocalState();
    this.setToast(actionMessage);
  },

  async nudgeMatch(matchId) {
    if (!this.requireConsoleAccess()) return;
    const m = this.matches.find((x) => x.id === matchId);
    if (!m || m.status === "received") return;
    const giver = this.getStaffMap().get(m.giverId)?.fullName;
    const nowIso = new Date().toISOString();
    const actionMessage = `Sent reminder nudge to ${giver}.`;

    if (this.storageMode === "supabase") {
      try {
        this.isSyncing = true;
        this.notify();
        await dbNudgeMatches([matchId]);
      } catch (err) {
        this.isSyncing = false;
        this.setToast(toSafeErrorMessage(err, "Could not save changes. Please try again."));
        return;
      } finally {
        this.isSyncing = false;
      }
    }

    m.lastRemindedAt = formatStamp(nowIso);
    m.lastRemindedAtIso = nowIso;
    if (this.isFullAdmin()) {
      this.auditLogs.unshift({
        id: newUuid(),
        timestamp: nowStamp(),
        actor: this.auth.email || "Admin",
        action: actionMessage,
      });
    }
    this.persistLocalState();
    this.setToast(`Reminder sent to ${giver}.`);
  },

  async nudgeAllPending() {
    if (!this.requireConsoleAccess()) return;
    const pending = this.matches.filter((m) => m.status !== "received");
    if (pending.length === 0) {
      this.setToast("All gifts have already been received!");
      return;
    }
    const nowIso = new Date().toISOString();
    const actionMessage = `Sent bulk reminder nudge to ${pending.length} pending givers.`;

    if (this.storageMode === "supabase") {
      try {
        this.isSyncing = true;
        this.notify();
        await dbNudgeMatches(pending.map((m) => m.id));
      } catch (err) {
        this.isSyncing = false;
        this.setToast(toSafeErrorMessage(err, "Could not save changes. Please try again."));
        return;
      } finally {
        this.isSyncing = false;
      }
    }

    const stamp = formatStamp(nowIso);
    pending.forEach((m) => {
      m.lastRemindedAt = stamp;
      m.lastRemindedAtIso = nowIso;
    });
    if (this.isFullAdmin()) {
      this.auditLogs.unshift({
        id: newUuid(),
        timestamp: nowStamp(),
        actor: this.auth.email || "Admin",
        action: actionMessage,
      });
    }
    this.persistLocalState();
    this.setToast(`Nudged ${pending.length} pending givers.`);
  },

  async addSingleStaff({ fullName, department, workMode = "onsite", wishlistNotes = "" }) {
    if (!this.requireConsoleAccess()) return;
    const cleanName = String(fullName || "")
      .replace(/[\u0000-\u001F\u007F]/g, " ")
      .trim()
      .slice(0, 120);
    if (!cleanName) {
      this.setToast("Full name is required.");
      return;
    }
    if (this.staff.some((s) => s.fullName.toLowerCase() === cleanName.toLowerCase())) {
      this.setToast(`${cleanName} is already on the staff roster.`);
      return;
    }

    const cleanDept =
      String(department || "")
        .replace(/[\u0000-\u001F\u007F]/g, " ")
        .trim()
        .slice(0, 100) || "General";

    const newMember = {
      id: newUuid(),
      fullName: cleanName,
      department: cleanDept,
      workMode: workMode === "remote" ? "remote" : "onsite",
      wishlistNotes: String(wishlistNotes || "")
        .replace(/[\u0000-\u001F\u007F]/g, " ")
        .trim()
        .slice(0, 500),
    };

    if (this.storageMode === "supabase") {
      try {
        this.isSyncing = true;
        await dbConsoleAddStaff(this.event.id, newMember);
        await this.refreshFromSupabase();
      } catch (err) {
        this.isSyncing = false;
        this.setToast(toSafeErrorMessage(err, "Could not save changes. Please try again."));
        return;
      } finally {
        this.isSyncing = false;
      }
      this.closeModal();
      this.setToast(`${newMember.fullName} added to the exchange.`);
      return;
    }

    const nextStaff = [...this.staff, newMember];
    let nextMatches = this.matches.map((m) => ({ ...m }));
    let actionSummary = `Added ${newMember.fullName} (${newMember.department}).`;

    if (this.event.matchingLocked && nextMatches.length >= 3) {
      try {
        nextMatches = spliceLateJoiner(nextMatches, newMember.id, this.getMatchingOptions());
        actionSummary = `Spliced late joiner ${newMember.fullName} (${newMember.department}) into locked chain.`;
      } catch (err) {
        this.setToast(err.message);
        return;
      }
    } else if (nextStaff.length >= 3) {
      try {
        nextMatches = generateMatches(nextStaff, this.getMatchingOptions());
        actionSummary = `Added ${newMember.fullName} (${newMember.department}) and regenerated matches.`;
      } catch (err) {
        this.setToast(err.message);
        return;
      }
    }

    this.staff = nextStaff;
    this.matches = nextMatches;
    await this.log(actionSummary);
    this.persistLocalState();
    this.closeModal();
    this.setToast(`${newMember.fullName} added to the exchange.`);
  },

  async removeStaff(staffId) {
    if (!this.requireConsoleAccess()) return;
    if (this.staff.length <= 3) {
      this.setToast("Minimum 3 participants required for non-reciprocal matching.");
      return;
    }
    const member = this.staff.find((s) => s.id === staffId);
    if (!member) return;

    if (this.storageMode === "supabase") {
      try {
        this.isSyncing = true;
        await dbConsoleRemoveStaff(this.event.id, staffId);
        await this.refreshFromSupabase();
      } catch (err) {
        this.isSyncing = false;
        this.setToast(toSafeErrorMessage(err, "Could not save changes. Please try again."));
        return;
      } finally {
        this.isSyncing = false;
      }
      if (this.currentUserId === staffId) {
        this.currentUserId = "";
      }
      this.closeModal();
      this.setToast(`Removed ${member.fullName} and stitched the chain.`);
      return;
    }

    const remainingLocks = this.lockedPairs.filter(
      (lp) => lp.giverId !== staffId && lp.receiverId !== staffId
    );
    const remainingExclusions = this.exclusions.filter(
      (ex) => ex.giverId !== staffId && ex.receiverId !== staffId
    );

    let nextMatches;
    try {
      nextMatches = removeAndStitchDropout(
        this.matches.map((m) => ({ ...m })),
        staffId,
        { lockedPairs: remainingLocks, exclusions: remainingExclusions }
      );
    } catch (err) {
      this.setToast(err.message);
      return;
    }

    this.matches = nextMatches;
    this.staff = this.staff.filter((s) => s.id !== staffId);
    this.lockedPairs = remainingLocks;
    this.exclusions = remainingExclusions;
    if (this.currentUserId === staffId) {
      this.currentUserId = "";
    }
    await this.log(`Removed ${member.fullName} and stitched surrounding exchange links.`);
    this.persistLocalState();
    this.closeModal();
    this.setToast(`Removed ${member.fullName} and stitched the chain.`);
  },

  async importStaffList(parsedRows, mode = "replace") {
    if (!this.requireAdmin()) return;
    if (!parsedRows || parsedRows.length === 0) {
      this.setToast("No valid staff rows found.");
      return;
    }

    if (mode === "replace") {
      if (this.rerollDisabled) {
        this.setToast("Roster replace & re-roll is currently disabled to preserve existing pairings.");
        return;
      }
      if (parsedRows.length < 3) {
        this.setToast("Upload at least 3 staff members to generate valid matches.");
        return;
      }
      const nextStaff = parsedRows.map((row) => ({
        id: newUuid(),
        fullName: row.fullName,
        department: row.department,
        workMode: "onsite",
        wishlistNotes: "",
      }));
      const nextMatches = generateMatches(nextStaff, { lockedPairs: [], exclusions: [] });

      if (this.storageMode === "supabase") {
        try {
          this.isSyncing = true;
          this.notify();
          await dbReplaceRoster(this.event.id, nextStaff, nextMatches, true);
        } catch (err) {
          this.isSyncing = false;
          this.setToast(toSafeErrorMessage(err, "Could not save changes. Please try again."));
          return;
        } finally {
          this.isSyncing = false;
        }
      }

      this.staff = nextStaff;
      this.lockedPairs = [];
      this.exclusions = [];
      this.currentUserId = "";
      this.matches = nextMatches;
      this.event.matchingLocked = true;
      await this.log(
        `Replaced roster via CSV (${this.staff.length} staff), cleared previous rules, and generated circular matches.`
      );
      this.persistLocalState();
      this.setToast(`Imported ${this.staff.length} staff to database and generated fresh matches.`);
    } else {
      const existingNames = new Set(this.staff.map((s) => s.fullName.toLowerCase()));
      const fresh = parsedRows.filter((r) => !existingNames.has(r.fullName.toLowerCase()));
      if (fresh.length === 0) {
        this.setToast("All uploaded staff names already exist in the roster.");
        return;
      }

      const newMembers = fresh.map((row) => ({
        id: newUuid(),
        fullName: row.fullName,
        department: row.department,
        workMode: "onsite",
        wishlistNotes: "",
      }));

      const nextStaff = [...this.staff, ...newMembers];
      let nextMatches = this.matches.map((m) => ({ ...m }));

      try {
        if (this.event.matchingLocked && nextMatches.length >= 3) {
          for (const member of newMembers) {
            nextMatches = spliceLateJoiner(nextMatches, member.id, this.getMatchingOptions());
          }
        } else if (nextStaff.length >= 3) {
          nextMatches = generateMatches(nextStaff, this.getMatchingOptions());
        }
      } catch (err) {
        this.setToast(err.message);
        return;
      }

      if (this.storageMode === "supabase") {
        try {
          this.isSyncing = true;
          this.notify();
          await dbInsertStaffBatch(this.event.id, newMembers);
          if (nextMatches.length > 0) {
            await dbReplaceMatches(this.event.id, nextMatches);
          }
        } catch (err) {
          this.isSyncing = false;
          this.setToast(toSafeErrorMessage(err, "Could not save changes. Please try again."));
          return;
        } finally {
          this.isSyncing = false;
        }
      }

      this.staff = nextStaff;
      this.matches = nextMatches;
      await this.log(
        `Appended ${newMembers.length} staff via CSV import (${this.event.matchingLocked ? "spliced into chain" : "regenerated"}).`
      );
      this.persistLocalState();
      this.setToast(`Appended ${newMembers.length} new staff to the database.`);
    }

    this.closeModal();
  },
};
