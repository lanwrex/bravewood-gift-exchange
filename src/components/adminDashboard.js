import { renderStatusBadge, escapeHtml } from "./staffDashboard.js";

function renderStaffOptions(sortedStaff, placeholder) {
  return [
    `<option value="">${escapeHtml(placeholder)}</option>`,
    ...sortedStaff.map(
      (s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.fullName)} (${escapeHtml(s.department)})</option>`
    ),
  ].join("");
}

export function renderAdminDashboard(store) {
  const isFullAdmin = store.auth.role === "admin";
  const staffMap = store.getStaffMap();
  const sortedStaff = [...store.staff].sort((a, b) => a.fullName.localeCompare(b.fullName));
  const total = store.matches.length;
  const receivedCount = store.matches.filter((m) => m.status === "received").length;
  const sentCount = store.matches.filter((m) => m.status === "sent").length;
  const pendingOnlyCount = store.matches.filter((m) => m.status === "pending").length;
  const unreceivedCount = total - receivedCount;
  const pct = total ? Math.round((receivedCount / total) * 100) : 0;

  const ruleEval = isFullAdmin
    ? store.getRuleEvaluation()
    : {
        satisfiedLockIds: new Set(),
        unsatisfiedLockIds: new Set(),
        lockedMatchIds: new Set(),
        violatedExclusionIds: new Set(),
        violatedMatchIds: new Set(),
        pendingChangesCount: 0,
        isInSync: true,
      };
  const totalRules = isFullAdmin ? store.lockedPairs.length + store.exclusions.length : 0;

  const searchLower = store.filters.adminSearch.trim().toLowerCase();
  const filtered = store.matches.filter((m) => {
    const g = staffMap.get(m.giverId);
    const r = staffMap.get(m.receiverId);
    if (!g || !r) return false;
    if (store.filters.adminStatus !== "all") {
      if (store.filters.adminStatus === "unreceived" && m.status === "received") return false;
      if (store.filters.adminStatus === "pending" && m.status !== "pending") return false;
      if (store.filters.adminStatus === "sent" && m.status !== "sent") return false;
      if (store.filters.adminStatus === "received" && m.status !== "received") return false;
    }
    if (searchLower) {
      const hay = `${g.fullName} ${g.department} ${r.fullName} ${r.department}`.toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });

  return `
    <section class="max-w-6xl mx-auto px-6 py-10">
      <!-- SESSION & DATABASE STATUS BAR -->
      <div class="flex flex-wrap items-center justify-between gap-3 pb-4 mb-6 border-b hairline-rule text-xs font-mono">
        <div class="flex flex-wrap items-center gap-3">
          ${
            store.storageMode === "supabase"
              ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 bg-moss-50 border border-moss-200 text-moss-700">
                  <span class="w-1.5 h-1.5 rounded-full bg-moss-600"></span>Supabase DB Connected
                </span>`
              : `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 bg-ember-50 border border-ember-200 text-ember-800">
                  <span class="w-1.5 h-1.5 rounded-full bg-ember-500"></span>Local Preview
                </span>`
          }
          <span class="text-ink-600">
            ${isFullAdmin ? "Admin" : "HR"}: <strong class="text-ink-900">${escapeHtml(store.auth.email || "")}</strong>
          </span>
          ${store.isSyncing ? `<span class="text-ember-600">Saving…</span>` : ""}
        </div>

        <div class="flex items-center gap-2">
          ${
            isFullAdmin
              ? `<button
                  data-action="open-change-password"
                  class="px-3 py-1 border border-ink-300 bg-white text-ink-700 hover:border-ink-900 transition-colors"
                >
                  Change Password
                </button>`
              : ""
          }
          <button
            data-action="admin-logout"
            class="px-3 py-1 border border-ember-300 bg-ember-50 text-ember-800 hover:bg-ember-100 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>

      <!-- HEADER & CONTROLS -->
      <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b hairline-rule">
        <div>
          <p class="font-mono text-xs uppercase tracking-eyebrow text-ember-600">
            ${isFullAdmin ? "Operations Command Console" : "HR Gift Tracking Console"}
          </p>
          <h1 class="font-display text-4xl font-semibold text-ink-900 tracking-editorial mt-1">
            ${isFullAdmin ? "Admin Dashboard" : "HR Dashboard"}
          </h1>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          ${
            isFullAdmin
              ? `
            <button
              data-action="open-upload-csv"
              class="px-4 py-2.5 bg-ember-600 text-white text-sm font-medium hover:bg-ember-700 transition-colors"
            >
              ↑ Upload Staff List (CSV)
            </button>
            <button
              data-action="open-add-staff"
              class="px-4 py-2.5 bg-ink-900 text-ink-50 text-sm font-medium hover:bg-ink-700 transition-colors"
            >
              + Add / Splice Staff
            </button>
            <button
              data-action="open-remove-staff"
              class="px-4 py-2.5 border border-ember-300 bg-white text-ember-800 text-sm font-medium hover:bg-ember-50 transition-colors"
            >
              − Remove Staff
            </button>
            <button
              data-action="toggle-lock"
              class="px-4 py-2.5 border border-ink-300 bg-white text-ink-800 text-sm font-medium hover:border-ink-900 transition-colors"
            >
              ${store.event.matchingLocked ? "🔒 Matches Locked" : "🔓 Matches Unlocked"}
            </button>
            <button
              data-action="reroll-matches"
              ${store.rerollDisabled ? "disabled" : ""}
              title="${store.rerollDisabled ? "Re-roll is disabled to preserve existing pairings" : "Generate fresh matches"}"
              class="px-4 py-2.5 border border-ink-300 bg-white text-ink-800 text-sm font-medium transition-colors ${
                store.rerollDisabled
                  ? "opacity-45 cursor-not-allowed"
                  : "hover:border-ink-900"
              }"
            >
              ${store.rerollDisabled ? "🔒 Re-roll Disabled" : "↻ Re-roll Matches"}
            </button>
          `
              : ""
          }
          <button
            data-action="nudge-all"
            class="px-4 py-2.5 border border-ember-300 bg-ember-50 text-ember-800 text-sm font-medium hover:bg-ember-100 transition-colors"
          >
            Nudge All Pending (${unreceivedCount})
          </button>
          <button
            data-action="export-csv"
            class="px-4 py-2.5 border border-ink-300 bg-white text-ink-800 text-sm font-medium hover:border-ink-900 transition-colors"
          >
            Export CSV
          </button>
        </div>
      </div>

      <!-- KPI ROW -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 py-8">
        <div class="bg-white border border-ink-200 p-6">
          <p class="font-mono text-xs uppercase tracking-eyebrow text-ink-500">Total Enrolled Staff</p>
          <p class="font-display text-4xl font-semibold text-ink-900 mt-2">${store.staff.length}</p>
        </div>
        <div class="bg-white border border-ink-200 p-6">
          <p class="font-mono text-xs uppercase tracking-eyebrow text-ink-500">Gifts Received</p>
          <p class="font-display text-4xl font-semibold text-moss-700 mt-2">
            ${receivedCount} <span class="font-mono text-sm text-ink-500">(${pct}%)</span>
          </p>
        </div>
        <div class="bg-white border border-ink-200 p-6">
          <p class="font-mono text-xs uppercase tracking-eyebrow text-ink-500">Sent / In Transit</p>
          <p class="font-display text-4xl font-semibold text-ember-600 mt-2">${sentCount}</p>
        </div>
        <div class="bg-white border border-ink-200 p-6">
          <p class="font-mono text-xs uppercase tracking-eyebrow text-ink-500">Still Pending</p>
          <p class="font-display text-4xl font-semibold text-ink-800 mt-2">${pendingOnlyCount}</p>
        </div>
      </div>

      ${
        isFullAdmin
          ? `
      <!-- ADMIN-ONLY: MATCHING RULES (LOCKED LIST & EXCLUSION LIST) -->
      <div class="pb-10 mb-8 border-b hairline-rule">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
          <div>
            <p class="font-mono text-xs uppercase tracking-eyebrow text-ink-500">Matching Constraints</p>
            <h2 class="font-display text-2xl font-semibold text-ink-900 mt-0.5">
              Locked List &amp; Exclusion List
            </h2>
          </div>

          <div class="flex flex-wrap items-center gap-2.5">
            ${
              ruleEval.pendingChangesCount > 0
                ? `
                  <span class="px-2.5 py-1.5 bg-ember-50 border border-ember-200 font-mono text-xs text-ember-800">
                    ⚠ ${ruleEval.pendingChangesCount} rule${ruleEval.pendingChangesCount > 1 ? "s" : ""} not yet active in current matches
                  </span>
                  <button
                    data-action="apply-rules-reroll"
                    ${store.rerollDisabled ? "disabled" : ""}
                    title="${store.rerollDisabled ? "Re-roll is disabled to preserve existing pairings" : "Apply rules and re-roll matches"}"
                    class="px-4 py-2 bg-ember-600 text-white text-xs font-mono uppercase tracking-wider transition-colors ${
                      store.rerollDisabled
                        ? "opacity-45 cursor-not-allowed"
                        : "hover:bg-ember-700"
                    }"
                  >
                    ${store.rerollDisabled ? "🔒 Re-roll Disabled" : "↻ Apply Rules &amp; Re-roll"}
                  </button>
                `
                : totalRules > 0
                ? `
                  <span class="px-2.5 py-1.5 bg-moss-50 border border-moss-200 font-mono text-xs text-moss-700">
                    ✓ All ${totalRules} rule${totalRules > 1 ? "s" : ""} respected in current matches
                  </span>
                `
                : ""
            }
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <!-- LOCKED LIST CARD -->
          <div class="bg-white border border-ink-200 p-6">
            <div class="flex items-start justify-between gap-3 pb-4 border-b hairline-rule">
              <div>
                <p class="font-mono text-[11px] uppercase tracking-eyebrow text-moss-700">Forced Pairings</p>
                <h3 class="font-display text-xl font-semibold text-ink-900 mt-0.5">Locked List (Must Pick)</h3>
                <p class="text-xs text-ink-500 mt-1">
                  Force a specific staff member to pick another (e.g., Lanre → Daniel).
                </p>
              </div>
              <span class="px-2.5 py-1 bg-ink-100 border border-ink-200 font-mono text-xs text-ink-700">
                ${store.lockedPairs.length}
              </span>
            </div>

            <form id="add-locked-pair-form" class="mt-4 space-y-3">
              <div class="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2">
                <select
                  name="giverId"
                  required
                  aria-label="Locked giver"
                  class="w-full px-2.5 py-2 bg-ink-50 border border-ink-300 text-xs text-ink-900 focus:outline-none focus:border-ink-900"
                >
                  ${renderStaffOptions(sortedStaff, "Select Giver...")}
                </select>
                <span class="text-center font-mono text-xs text-ink-400 select-none">→</span>
                <select
                  name="receiverId"
                  required
                  aria-label="Locked receiver"
                  class="w-full px-2.5 py-2 bg-ink-50 border border-ink-300 text-xs text-ink-900 focus:outline-none focus:border-ink-900"
                >
                  ${renderStaffOptions(sortedStaff, "Must Pick...")}
                </select>
              </div>
              <div class="flex justify-end">
                <button
                  type="submit"
                  class="px-4 py-2 bg-ink-900 text-ink-50 text-xs font-mono uppercase tracking-wider hover:bg-ink-700 transition-colors"
                >
                  + Add Locked Pairing
                </button>
              </div>
            </form>

            <div class="mt-5 pt-4 border-t hairline-rule">
              ${
                store.lockedPairs.length === 0
                  ? `<p class="font-mono text-xs text-ink-400 py-2">No locked pairings yet. Add a pair above to guarantee a specific draw.</p>`
                  : `
                    <ul class="divide-y divide-ink-100 max-h-56 overflow-y-auto pr-1">
                      ${store.lockedPairs
                        .map((lp) => {
                          const g = staffMap.get(lp.giverId);
                          const r = staffMap.get(lp.receiverId);
                          if (!g || !r) return "";
                          const satisfied = ruleEval.satisfiedLockIds.has(lp.id);
                          return `
                            <li class="py-2.5 flex items-center justify-between gap-3">
                              <div class="min-w-0">
                                <div class="text-sm font-medium text-ink-900 truncate">
                                  ${escapeHtml(g.fullName)} <span class="text-ink-400">→</span> ${escapeHtml(r.fullName)}
                                </div>
                                <div class="font-mono text-[11px] text-ink-500">
                                  ${escapeHtml(g.department)} → ${escapeHtml(r.department)}
                                </div>
                              </div>
                              <div class="flex items-center gap-2 shrink-0">
                                <span class="px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider border ${
                                  satisfied
                                    ? "bg-moss-50 text-moss-700 border-moss-200"
                                    : "bg-ember-50 text-ember-700 border-ember-200"
                                }">
                                  ${satisfied ? "Active" : "Pending Apply"}
                                </span>
                                <button
                                  type="button"
                                  data-action="remove-locked-pair"
                                  data-rule-id="${escapeHtml(lp.id)}"
                                  title="Remove locked pairing"
                                  class="px-2 py-1 font-mono text-xs text-ember-700 hover:bg-ember-50"
                                >
                                  ✕
                                </button>
                              </div>
                            </li>
                          `;
                        })
                        .join("")}
                    </ul>
                  `
              }
            </div>
          </div>

          <!-- EXCLUSION LIST CARD -->
          <div class="bg-white border border-ink-200 p-6">
            <div class="flex items-start justify-between gap-3 pb-4 border-b hairline-rule">
              <div>
                <p class="font-mono text-[11px] uppercase tracking-eyebrow text-ember-600">Forbidden Pairings</p>
                <h3 class="font-display text-xl font-semibold text-ink-900 mt-0.5">Exclusion List (Cannot Pick)</h3>
                <p class="text-xs text-ink-500 mt-1">
                  Prevent specific colleagues from being matched together during draws.
                </p>
              </div>
              <span class="px-2.5 py-1 bg-ink-100 border border-ink-200 font-mono text-xs text-ink-700">
                ${store.exclusions.length}
              </span>
            </div>

            <form id="add-exclusion-form" class="mt-4 space-y-3">
              <div class="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2">
                <select
                  name="giverId"
                  required
                  aria-label="Excluded giver"
                  class="w-full px-2.5 py-2 bg-ink-50 border border-ink-300 text-xs text-ink-900 focus:outline-none focus:border-ink-900"
                >
                  ${renderStaffOptions(sortedStaff, "Select Staff A...")}
                </select>
                <span class="text-center font-mono text-xs text-ember-600 select-none">✕</span>
                <select
                  name="receiverId"
                  required
                  aria-label="Excluded receiver"
                  class="w-full px-2.5 py-2 bg-ink-50 border border-ink-300 text-xs text-ink-900 focus:outline-none focus:border-ink-900"
                >
                  ${renderStaffOptions(sortedStaff, "Cannot Pick...")}
                </select>
              </div>
              <div class="flex flex-wrap items-center justify-between gap-3">
                <label class="inline-flex items-center gap-2 text-xs text-ink-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    name="mutual"
                    checked
                    class="accent-ink-900 w-3.5 h-3.5"
                  />
                  <span>Mutual (neither can pick the other)</span>
                </label>
                <button
                  type="submit"
                  class="px-4 py-2 bg-ember-600 text-white text-xs font-mono uppercase tracking-wider hover:bg-ember-700 transition-colors"
                >
                  + Add Exclusion
                </button>
              </div>
            </form>

            <div class="mt-5 pt-4 border-t hairline-rule">
              ${
                store.exclusions.length === 0
                  ? `<p class="font-mono text-xs text-ink-400 py-2">No exclusions yet. Add pairs who shouldn't be matched together.</p>`
                  : `
                    <ul class="divide-y divide-ink-100 max-h-56 overflow-y-auto pr-1">
                      ${store.exclusions
                        .map((ex) => {
                          const g = staffMap.get(ex.giverId);
                          const r = staffMap.get(ex.receiverId);
                          if (!g || !r) return "";
                          const violated = ruleEval.violatedExclusionIds.has(ex.id);
                          return `
                            <li class="py-2.5 flex items-center justify-between gap-3">
                              <div class="min-w-0">
                                <div class="text-sm font-medium text-ink-900 truncate">
                                  ${escapeHtml(g.fullName)}
                                  <span class="text-ember-600 font-mono text-xs mx-1">${ex.mutual ? "✕↔✕" : "✕→"}</span>
                                  ${escapeHtml(r.fullName)}
                                </div>
                                <div class="font-mono text-[11px] text-ink-500">
                                  ${ex.mutual ? "Mutual block" : "One-way block"} • ${escapeHtml(g.department)} / ${escapeHtml(r.department)}
                                </div>
                              </div>
                              <div class="flex items-center gap-2 shrink-0">
                                <span class="px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider border ${
                                  violated
                                    ? "bg-ember-50 text-ember-700 border-ember-200"
                                    : "bg-moss-50 text-moss-700 border-moss-200"
                                }">
                                  ${violated ? "⚠ Violated" : "Respected"}
                                </span>
                                <button
                                  type="button"
                                  data-action="remove-exclusion"
                                  data-rule-id="${escapeHtml(ex.id)}"
                                  title="Remove exclusion"
                                  class="px-2 py-1 font-mono text-xs text-ember-700 hover:bg-ember-50"
                                >
                                  ✕
                                </button>
                              </div>
                            </li>
                          `;
                        })
                        .join("")}
                    </ul>
                  `
              }
            </div>
          </div>
        </div>
      </div>
      `
          : ""
      }

      <!-- MASTER STATUS TABLE (+ ADMIN-ONLY AUDIT LOG SIDEBAR) -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div class="${isFullAdmin ? "lg:col-span-8" : "lg:col-span-12"}">
          <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 class="font-display text-2xl font-semibold text-ink-900">
              ${isFullAdmin ? "Master Status Table" : "Gift Delivery & Receipt Tracker"}
            </h2>
            <div class="flex items-center gap-2">
              <input
                type="search"
                id="admin-search-input"
                value="${escapeHtml(store.filters.adminSearch)}"
                placeholder="Search giver or receiver..."
                class="w-48 sm:w-56 px-3 py-1.5 bg-white border border-ink-300 text-sm focus:outline-none focus:border-ink-900"
              />
              <select
                id="admin-status-filter"
                class="px-2.5 py-1.5 bg-white border border-ink-300 text-sm focus:outline-none focus:border-ink-900"
              >
                <option value="all" ${store.filters.adminStatus === "all" ? "selected" : ""}>All (${total})</option>
                <option value="unreceived" ${store.filters.adminStatus === "unreceived" ? "selected" : ""}>Pending / Sent (${unreceivedCount})</option>
                <option value="pending" ${store.filters.adminStatus === "pending" ? "selected" : ""}>Pending Only (${pendingOnlyCount})</option>
                <option value="sent" ${store.filters.adminStatus === "sent" ? "selected" : ""}>Sent Only (${sentCount})</option>
                <option value="received" ${store.filters.adminStatus === "received" ? "selected" : ""}>Received (${receivedCount})</option>
              </select>
            </div>
          </div>

          <div class="bg-white border border-ink-200 overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b hairline-rule bg-ink-50 font-mono text-[11px] uppercase tracking-eyebrow text-ink-500">
                  <th class="py-3 px-4">Giver → Receiver</th>
                  <th class="py-3 px-4">Status</th>
                  <th class="py-3 px-4 text-right">${isFullAdmin ? "Admin Actions" : "Confirm Status"}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-ink-100 text-sm">
                ${
                  filtered.length
                    ? filtered
                        .map((m) => {
                          const g = staffMap.get(m.giverId);
                          const r = staffMap.get(m.receiverId);
                          const isLockedRule = isFullAdmin && ruleEval.lockedMatchIds.has(m.id);
                          const isExcludedViolation = isFullAdmin && ruleEval.violatedMatchIds.has(m.id);
                          return `
                            <tr class="${isExcludedViolation ? "bg-ember-50/50 hover:bg-ember-50" : "hover:bg-ink-50"}">
                              <td class="py-3.5 px-4">
                                <div class="font-medium text-ink-900 flex flex-wrap items-center gap-1.5">
                                  <span>${escapeHtml(g.fullName)} <span class="text-ink-400">→</span> ${escapeHtml(r.fullName)}</span>
                                  ${
                                    isLockedRule
                                      ? `<span class="px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider bg-moss-50 text-moss-700 border border-moss-200">🔒 Locked</span>`
                                      : ""
                                  }
                                  ${
                                    isExcludedViolation
                                      ? `<span class="px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider bg-ember-100 text-ember-800 border border-ember-300">⚠ Excluded</span>`
                                      : ""
                                  }
                                </div>
                                <div class="font-mono text-[11px] text-ink-500 mt-0.5">
                                  ${escapeHtml(g.department)} → ${escapeHtml(r.department)}
                                  ${m.lastRemindedAt ? ` • Reminded ${escapeHtml(m.lastRemindedAt)}` : ""}
                                </div>
                              </td>
                              <td class="py-3.5 px-4">${renderStatusBadge(m.status)}</td>
                              <td class="py-3.5 px-4 text-right whitespace-nowrap space-x-1">
                                ${
                                  m.status !== "received"
                                    ? `<button
                                        data-action="nudge-one"
                                        data-match-id="${escapeHtml(m.id)}"
                                        class="px-2 py-1 font-mono text-xs border border-ink-300 text-ink-700 hover:border-ink-900"
                                      >Nudge</button>`
                                    : ""
                                }
                                ${
                                  m.status === "pending"
                                    ? `<button
                                        data-action="override-status"
                                        data-match-id="${escapeHtml(m.id)}"
                                        data-status="sent"
                                        class="px-2 py-1 font-mono text-xs border border-ember-300 bg-ember-50 text-ember-800 hover:bg-ember-100"
                                      >Mark Sent</button>`
                                    : ""
                                }
                                ${
                                  m.status !== "received"
                                    ? `<button
                                        data-action="override-status"
                                        data-match-id="${escapeHtml(m.id)}"
                                        data-status="received"
                                        class="px-2 py-1 font-mono text-xs border border-moss-200 bg-moss-50 text-moss-700 hover:bg-moss-100"
                                      >Mark Received</button>`
                                    : ""
                                }
                                ${
                                  m.status !== "pending"
                                    ? `<button
                                        data-action="override-status"
                                        data-match-id="${escapeHtml(m.id)}"
                                        data-status="pending"
                                        class="px-2 py-1 font-mono text-xs border border-ink-300 text-ink-700 hover:border-ink-900"
                                      >Revert</button>`
                                    : ""
                                }
                                ${
                                  isFullAdmin
                                    ? `<button
                                        data-action="open-remove-staff"
                                        data-staff-id="${escapeHtml(g.id)}"
                                        title="Remove ${escapeHtml(g.fullName)} & stitch chain"
                                        class="px-2 py-1 font-mono text-xs border border-ember-200 text-ember-700 hover:bg-ember-50"
                                      >
                                        Remove
                                      </button>`
                                    : ""
                                }
                              </td>
                            </tr>
                          `;
                        })
                        .join("")
                    : `<tr><td colspan="3" class="py-10 px-4 text-center text-ink-500 font-mono text-xs">${
                        store.matches.length === 0
                          ? "No staff matches in the database yet."
                          : "No matches match your search filter."
                      }</td></tr>`
                }
              </tbody>
            </table>
          </div>
        </div>

        ${
          isFullAdmin
            ? `
        <!-- ADMIN-ONLY AUDIT LOG SIDEBAR -->
        <aside class="lg:col-span-4 bg-ink-100 border border-ink-200 p-6">
          <p class="font-mono text-xs uppercase tracking-eyebrow text-ink-500">Governance</p>
          <h2 class="font-display text-2xl font-semibold text-ink-900 mt-1 mb-5">Audit Log</h2>
          <ul class="space-y-4 max-h-[28rem] overflow-y-auto pr-1">
            ${store.auditLogs
              .map(
                (entry) => `
              <li class="border-l-2 border-ink-300 pl-3">
                <p class="text-sm text-ink-800">${escapeHtml(entry.action)}</p>
                <p class="font-mono text-[11px] text-ink-500 mt-0.5">${escapeHtml(entry.actor)} • ${escapeHtml(entry.timestamp)}</p>
              </li>
            `
              )
              .join("")}
          </ul>
        </aside>
        `
            : ""
        }
      </div>
    </section>
  `;
}
