import { renderStatusBadge, escapeHtml } from "./staffDashboard.js";

export function renderHrDashboard(store) {
  const staffMap = store.getStaffMap();
  const total = store.matches.length;
  const receivedCount = store.matches.filter((m) => m.status === "received").length;
  const sentCount = store.matches.filter((m) => m.status === "sent").length;
  const pendingOnlyCount = store.matches.filter((m) => m.status === "pending").length;
  const unreceivedCount = total - receivedCount;
  const pct = total ? Math.round((receivedCount / total) * 100) : 0;

  const staffQuery = (store.filters.hrStaffSearch || "").trim().toLowerCase();
  const filteredStaff = [...store.staff]
    .sort((a, b) => a.fullName.localeCompare(b.fullName))
    .filter((s) => {
      if (!staffQuery) return true;
      return `${s.fullName} ${s.department}`.toLowerCase().includes(staffQuery);
    });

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
      <!-- HR SESSION BAR -->
      <div class="flex flex-wrap items-center justify-between gap-3 pb-4 mb-6 border-b hairline-rule text-xs font-mono">
        <div class="flex flex-wrap items-center gap-3">
          ${
            store.storageMode === "supabase"
              ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 bg-moss-50 border border-moss-200 text-moss-700">
                  <span class="w-1.5 h-1.5 rounded-full bg-moss-600"></span>Live Sync
                </span>`
              : `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 bg-ember-50 border border-ember-200 text-ember-800">
                  <span class="w-1.5 h-1.5 rounded-full bg-ember-500"></span>Local Preview
                </span>`
          }
          <span class="text-ink-600">
            Signed in as: <strong class="text-ink-900">HR</strong>
          </span>
          ${store.isSyncing ? `<span class="text-ember-600">Saving…</span>` : ""}
        </div>

        <button
          data-action="admin-logout"
          class="px-3 py-1 border border-ember-300 bg-ember-50 text-ember-800 hover:bg-ember-100 transition-colors"
        >
          Sign Out
        </button>
      </div>

      <!-- HR HEADER & CONTROLS -->
      <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b hairline-rule">
        <div>
          <p class="font-mono text-xs uppercase tracking-eyebrow text-moss-700">HR Gift Tracking Portal</p>
          <h1 class="font-display text-4xl font-semibold text-ink-900 tracking-editorial mt-1">
            HR Dashboard
          </h1>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <button
            data-action="open-add-staff"
            class="px-4 py-2.5 bg-ink-900 text-ink-50 text-sm font-medium hover:bg-ink-700 transition-colors"
          >
            + Add Staff
          </button>
          <button
            data-action="open-remove-staff"
            class="px-4 py-2.5 border border-ember-300 bg-white text-ember-800 text-sm font-medium hover:bg-ember-50 transition-colors"
          >
            − Remove Staff
          </button>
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
          <p class="font-mono text-xs uppercase tracking-eyebrow text-ink-500">Total Staff</p>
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

      <!-- STAFF LIST & MANAGEMENT -->
      <div class="pb-10 mb-8 border-b hairline-rule">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <p class="font-mono text-xs uppercase tracking-eyebrow text-ink-500">Staff Roster</p>
            <h2 class="font-display text-2xl font-semibold text-ink-900 mt-0.5">
              Enrolled Staff List <span class="font-mono text-sm font-normal text-ink-500">(${store.staff.length})</span>
            </h2>
          </div>

          <div class="flex items-center gap-2">
            <input
              type="search"
              id="hr-staff-search-input"
              value="${escapeHtml(store.filters.hrStaffSearch || "")}"
              placeholder="Search staff name or dept..."
              class="w-52 sm:w-64 px-3 py-1.5 bg-white border border-ink-300 text-sm focus:outline-none focus:border-ink-900"
            />
          </div>
        </div>

        <div class="bg-white border border-ink-200 max-h-80 overflow-y-auto">
          <table class="w-full text-left border-collapse">
            <thead class="sticky top-0 z-10">
              <tr class="border-b hairline-rule bg-ink-50 font-mono text-[11px] uppercase tracking-eyebrow text-ink-500">
                <th class="py-2.5 px-4 w-12">#</th>
                <th class="py-2.5 px-4">Full Name</th>
                <th class="py-2.5 px-4">Department</th>
                <th class="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-100 text-sm">
              ${
                filteredStaff.length
                  ? filteredStaff
                      .map(
                        (s, idx) => `
                        <tr class="hover:bg-ink-50">
                          <td class="py-2.5 px-4 font-mono text-xs text-ink-400">${idx + 1}</td>
                          <td class="py-2.5 px-4 font-medium text-ink-900">${escapeHtml(s.fullName)}</td>
                          <td class="py-2.5 px-4 font-mono text-xs text-ink-600">${escapeHtml(s.department)}</td>
                          <td class="py-2.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              data-action="open-remove-staff"
                              data-staff-id="${escapeHtml(s.id)}"
                              class="px-2.5 py-1 font-mono text-xs border border-ember-200 text-ember-700 hover:bg-ember-50 transition-colors"
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      `
                      )
                      .join("")
                  : `<tr><td colspan="4" class="py-8 px-4 text-center font-mono text-xs text-ink-500">No staff match your search.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- GIFT DELIVERY & RECEIPT TRACKER -->
      <div>
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 class="font-display text-2xl font-semibold text-ink-900">Gift Delivery &amp; Receipt Tracker</h2>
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
                <th class="py-3 px-4 text-right">Confirm Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-100 text-sm">
              ${
                filtered.length
                  ? filtered
                      .map((m) => {
                        const g = staffMap.get(m.giverId);
                        const r = staffMap.get(m.receiverId);
                        return `
                          <tr class="hover:bg-ink-50">
                            <td class="py-3.5 px-4">
                              <div class="font-medium text-ink-900">
                                ${escapeHtml(g.fullName)} <span class="text-ink-400">→</span> ${escapeHtml(r.fullName)}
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
                            </td>
                          </tr>
                        `;
                      })
                      .join("")
                  : `<tr><td colspan="3" class="py-10 px-4 text-center text-ink-500 font-mono text-xs">${
                      store.matches.length === 0
                        ? "No staff matches available yet."
                        : "No matches match your search filter."
                    }</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    </section>
  `;
}
