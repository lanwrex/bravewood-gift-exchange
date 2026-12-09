function renderJingleBellSvg() {
  return `
    <svg viewBox="0 0 96 96" class="w-16 h-16 sm:w-20 sm:h-20 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id="xmas-bell-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f6da8b" />
          <stop offset="50%" stop-color="#d9a536" />
          <stop offset="100%" stop-color="#9e6d19" />
        </linearGradient>
        <linearGradient id="xmas-bell-gold-light" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fae5a5" />
          <stop offset="55%" stop-color="#e2b44c" />
          <stop offset="100%" stop-color="#b57f22" />
        </linearGradient>
      </defs>

      <!-- Twinkling festive stars -->
      <path class="xmas-sparkle" d="M14 20 L16 14 L18 20 L24 22 L18 24 L16 30 L14 24 L8 22 Z" fill="#d4a33a" />
      <path class="xmas-sparkle xmas-sparkle-delay" d="M81 18 L82.5 13.5 L84 18 L88.5 19.5 L84 21 L82.5 25.5 L81 21 L76.5 19.5 Z" fill="#c45530" />

      <!-- Sound-wave chime arcs -->
      <g class="jingle-wave" stroke="#d4a33a" stroke-width="2" stroke-linecap="round" fill="none">
        <path d="M15 44 C10 50, 10 58, 15 64" />
        <path d="M9 48 C6 52, 6 56, 9 60" stroke-opacity="0.65" />
        <path d="M81 44 C86 50, 86 58, 81 64" />
        <path d="M87 48 C90 52, 90 56, 87 60" stroke-opacity="0.65" />
      </g>

      <!-- Swinging bell assembly -->
      <g class="jingle-bell-group">
        <!-- Left Bell -->
        <g class="jingle-bell-left">
          <path
            d="M36 28 C25 32, 22 46, 20 58 L16 64 C15 66, 17 68, 20 68 L48 68 C51 68, 52 66, 51 64 L47 58 C46 46, 44 33, 36 28 Z"
            fill="url(#xmas-bell-gold)"
            stroke="#3d3a32"
            stroke-width="2"
            stroke-linejoin="round"
          />
          <path d="M26 40 C24 46, 23 52, 22 57" stroke="#fdfcf9" stroke-width="2.2" stroke-linecap="round" stroke-opacity="0.65" fill="none" />
          <ellipse cx="34" cy="68" rx="14" ry="3.2" fill="#8f6215" stroke="#3d3a32" stroke-width="1.6" />
          <circle class="jingle-clapper" cx="34" cy="72" r="4.2" fill="#f2cf78" stroke="#3d3a32" stroke-width="1.6" />
        </g>

        <!-- Right Bell -->
        <g class="jingle-bell-right">
          <path
            d="M60 28 C52 33, 50 46, 49 58 L45 64 C44 66, 45 68, 48 68 L76 68 C79 68, 81 66, 80 64 L76 58 C74 46, 71 32, 60 28 Z"
            fill="url(#xmas-bell-gold-light)"
            stroke="#3d3a32"
            stroke-width="2"
            stroke-linejoin="round"
          />
          <path d="M68 40 C70 46, 71 52, 72 57" stroke="#fdfcf9" stroke-width="2.2" stroke-linecap="round" stroke-opacity="0.7" fill="none" />
          <ellipse cx="62" cy="68" rx="14" ry="3.2" fill="#8f6215" stroke="#3d3a32" stroke-width="1.6" />
          <circle class="jingle-clapper" cx="62" cy="72" r="4.2" fill="#f6da8b" stroke="#3d3a32" stroke-width="1.6" />
        </g>

        <!-- Evergreen Holly Leaves -->
        <path d="M48 24 C39 14, 27 16, 22 25 C31 28, 40 28, 48 25 Z" fill="#4c663e" stroke="#23301c" stroke-width="1.6" stroke-linejoin="round" />
        <path d="M48 24 C57 14, 69 16, 74 25 C65 28, 56 28, 48 25 Z" fill="#3a4f2f" stroke="#23301c" stroke-width="1.6" stroke-linejoin="round" />

        <!-- Festive Crimson Bow -->
        <path d="M48 24 C42 15, 31 19, 34 27 C37 32, 44 29, 48 26 Z" fill="#c45530" stroke="#5e2715" stroke-width="1.6" />
        <path d="M48 24 C54 15, 65 19, 62 27 C59 32, 52 29, 48 26 Z" fill="#d96240" stroke="#5e2715" stroke-width="1.6" />
        <path d="M45 27 L40 39 L45 36 L47 28 Z" fill="#9e4122" />
        <path d="M51 27 L56 39 L51 36 L49 28 Z" fill="#c45530" />

        <!-- Holly Berries Center -->
        <circle cx="48" cy="24.5" r="3.6" fill="#d96240" stroke="#5e2715" stroke-width="1.4" />
        <circle cx="44" cy="26.5" r="2.6" fill="#c45530" stroke="#5e2715" stroke-width="1.2" />
        <circle cx="52" cy="26.5" r="2.6" fill="#c45530" stroke="#5e2715" stroke-width="1.2" />
      </g>
    </svg>
  `;
}

function renderSnowflakes() {
  const flakes = [
    { left: "2%", size: "24px", dur: "10s", delay: "-1s", drift: "32px", sway: "18px", swayDur: "3.1s", op: "0.9", cls: "xmas-flake-frost", char: "❄" },
    { left: "6%", size: "18px", dur: "13s", delay: "-7s", drift: "-24px", sway: "14px", swayDur: "3.8s", op: "0.85", cls: "xmas-flake-gold", char: "✦" },
    { left: "10%", size: "28px", dur: "11.5s", delay: "-3s", drift: "40px", sway: "22px", swayDur: "2.9s", op: "0.92", cls: "xmas-flake-ice", char: "❅" },
    { left: "15%", size: "20px", dur: "14s", delay: "-9s", drift: "-28px", sway: "16px", swayDur: "3.5s", op: "0.85", cls: "xmas-flake-crimson", char: "✶" },
    { left: "19%", size: "26px", dur: "9.8s", delay: "-4.5s", drift: "26px", sway: "20px", swayDur: "3.0s", op: "0.9", cls: "xmas-flake-frost", char: "❆" },
    { left: "24%", size: "22px", dur: "12.2s", delay: "-11s", drift: "-30px", sway: "15px", swayDur: "3.4s", op: "0.88", cls: "xmas-flake-pine", char: "❄" },
    { left: "28%", size: "19px", dur: "10.6s", delay: "-2s", drift: "34px", sway: "21px", swayDur: "2.7s", op: "0.9", cls: "xmas-flake-gold", char: "★" },
    { left: "33%", size: "29px", dur: "12.8s", delay: "-6.5s", drift: "-22px", sway: "18px", swayDur: "3.6s", op: "0.92", cls: "xmas-flake-ice", char: "❄" },
    { left: "38%", size: "21px", dur: "9.4s", delay: "-8s", drift: "28px", sway: "16px", swayDur: "2.8s", op: "0.85", cls: "xmas-flake-frost", char: "❅" },
    { left: "43%", size: "25px", dur: "13.4s", delay: "-0.8s", drift: "-36px", sway: "24px", swayDur: "3.9s", op: "0.9", cls: "xmas-flake-crimson", char: "❄" },
    { left: "47%", size: "18px", dur: "11s", delay: "-5.2s", drift: "22px", sway: "14px", swayDur: "3.2s", op: "0.85", cls: "xmas-flake-gold", char: "✦" },
    { left: "52%", size: "27px", dur: "10.2s", delay: "-9.5s", drift: "-26px", sway: "19px", swayDur: "2.9s", op: "0.92", cls: "xmas-flake-frost", char: "❆" },
    { left: "56%", size: "22px", dur: "12.6s", delay: "-3.4s", drift: "38px", sway: "17px", swayDur: "3.3s", op: "0.88", cls: "xmas-flake-ice", char: "❄" },
    { left: "61%", size: "20px", dur: "14.2s", delay: "-12s", drift: "-32px", sway: "20px", swayDur: "4.0s", op: "0.85", cls: "xmas-flake-pine", char: "❅" },
    { left: "66%", size: "28px", dur: "9.6s", delay: "-1.8s", drift: "24px", sway: "15px", swayDur: "2.6s", op: "0.92", cls: "xmas-flake-frost", char: "❄" },
    { left: "70%", size: "19px", dur: "11.8s", delay: "-7.4s", drift: "-28px", sway: "22px", swayDur: "3.7s", op: "0.88", cls: "xmas-flake-gold", char: "✶" },
    { left: "75%", size: "26px", dur: "10.8s", delay: "-4.1s", drift: "30px", sway: "18px", swayDur: "3.0s", op: "0.9", cls: "xmas-flake-ice", char: "❆" },
    { left: "79%", size: "21px", dur: "13.1s", delay: "-10.2s", drift: "-20px", sway: "16px", swayDur: "3.5s", op: "0.86", cls: "xmas-flake-crimson", char: "❄" },
    { left: "84%", size: "29px", dur: "10.4s", delay: "-2.7s", drift: "36px", sway: "21px", swayDur: "2.8s", op: "0.92", cls: "xmas-flake-frost", char: "❅" },
    { left: "88%", size: "18px", dur: "12.4s", delay: "-8.6s", drift: "-26px", sway: "14px", swayDur: "3.6s", op: "0.85", cls: "xmas-flake-gold", char: "✦" },
    { left: "92%", size: "25px", dur: "9.9s", delay: "-5.8s", drift: "20px", sway: "19px", swayDur: "3.1s", op: "0.9", cls: "xmas-flake-ice", char: "❄" },
    { left: "96%", size: "22px", dur: "13.6s", delay: "-11.4s", drift: "-34px", sway: "16px", swayDur: "3.8s", op: "0.88", cls: "xmas-flake-pine", char: "❆" },
  ];

  return `
    <div class="xmas-snow-overlay" aria-hidden="true">
      ${flakes
        .map(
          (f) => `
        <span
          class="xmas-flake-wrap"
          style="left:${f.left};animation-duration:${f.dur};animation-delay:${f.delay};--drift:${f.drift};--flake-opacity:${f.op};"
        >
          <span
            class="xmas-flake-glyph ${f.cls}"
            style="font-size:${f.size};--sway:${f.sway};animation-duration:${f.swayDur};"
          >${f.char}</span>
        </span>
      `
        )
        .join("")}
    </div>
  `;
}

const OPEN_BOARD_PAGE_SIZE = 15;

function buildPageList(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("...");
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push("...");
  pages.push(total);
  return pages;
}

export function renderStaffDashboard(store) {
  const staffMap = store.getStaffMap();
  const me = store.currentUserId ? staffMap.get(store.currentUserId) || null : null;
  const givingMatch = me ? store.matches.find((m) => m.giverId === me.id) : null;
  const receivingMatch = me ? store.matches.find((m) => m.receiverId === me.id) : null;

  const recipient = givingMatch ? staffMap.get(givingMatch.receiverId) : null;
  const giver = receivingMatch ? staffMap.get(receivingMatch.giverId) : null;

  const total = store.matches.length;
  const receivedCount = store.matches.filter((m) => m.status === "received").length;
  const sentCount = store.matches.filter((m) => m.status === "sent").length;
  const pendingCount = store.matches.filter((m) => m.status === "pending").length;
  const pct = total ? Math.round((receivedCount / total) * 100) : 0;

  const departments = store.getDepartments();
  const searchLower = store.filters.staffSearch.trim().toLowerCase();

  const matchingStaffChips = searchLower
    ? store.staff
        .filter((s) => `${s.fullName} ${s.department}`.toLowerCase().includes(searchLower))
        .sort((a, b) => a.fullName.localeCompare(b.fullName))
        .slice(0, 12)
    : [];

  const filteredMatches = store.matches.filter((m) => {
    const g = staffMap.get(m.giverId);
    const r = staffMap.get(m.receiverId);
    if (!g || !r) return false;

    if (store.filters.staffStatus !== "all" && m.status !== store.filters.staffStatus) {
      return false;
    }
    if (
      store.filters.staffDept !== "all" &&
      g.department !== store.filters.staffDept &&
      r.department !== store.filters.staffDept
    ) {
      return false;
    }
    if (searchLower) {
      const hay = `${g.fullName} ${g.department} ${r.fullName} ${r.department}`.toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });

  const totalFiltered = filteredMatches.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / OPEN_BOARD_PAGE_SIZE));
  const currentPage = Math.min(Math.max(1, Number(store.filters.staffPage) || 1), totalPages);
  const startIdx = (currentPage - 1) * OPEN_BOARD_PAGE_SIZE;
  const paginatedMatches = filteredMatches.slice(startIdx, startIdx + OPEN_BOARD_PAGE_SIZE);
  const showingFrom = totalFiltered === 0 ? 0 : startIdx + 1;
  const showingTo = Math.min(startIdx + OPEN_BOARD_PAGE_SIZE, totalFiltered);
  const pageButtons = buildPageList(currentPage, totalPages);

  const thankYouNotes = store.matches
    .filter((m) => m.status === "received" && m.thankYouNote)
    .map((m) => ({
      giver: staffMap.get(m.giverId),
      receiver: staffMap.get(m.receiverId),
      note: m.thankYouNote,
      receivedAt: m.receivedAt,
    }));

  return `
    <!-- TRANSLUCENT CHRISTMAS OFFICE BACKGROUND -->
    <div class="xmas-office-bg" aria-hidden="true"></div>
    <div class="xmas-office-veil" aria-hidden="true"></div>

    <!-- FULL-DASHBOARD FALLING CHRISTMAS SNOW & FESTIVE FLAKES -->
    ${renderSnowflakes()}

    <div class="relative z-10">
    <!-- FESTIVE CHRISTMAS GARLAND TRIM -->
    <div class="xmas-garland-bar" aria-hidden="true"></div>

    <!-- FULL-WIDTH EDITORIAL CHRISTMAS HERO -->
    <section class="xmas-hero-surface relative pt-10 pb-12 border-b hairline-rule overflow-x-clip">
      <div class="max-w-6xl mx-auto px-6 relative z-10">
        <div class="bg-white/92 backdrop-blur-md border border-ink-200 xmas-pine-rule p-7 sm:p-10 shadow-sm">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div class="flex-1 min-w-0">
              <div class="inline-flex items-center gap-2 px-3 py-1 bg-moss-50 border border-moss-200 mb-4">
                <span class="mini-bell-swing text-sm" aria-hidden="true">🔔</span>
                <p class="font-mono text-[11px] uppercase tracking-eyebrow text-moss-700">
                  Christmas Gift Exchange • ${escapeHtml(store.event.exchangeDate)}
                </p>
              </div>

              <h1 class="font-display text-4xl sm:text-5xl lg:text-[3.25rem] font-semibold text-ink-900 leading-tightish tracking-editorial mb-4">
                One festive circle. Every colleague gifted this Christmas.
              </h1>
              <p class="text-ink-700 text-base sm:text-lg max-w-3xl mb-7">
                Season's greetings at Bravewood! Everyone gives one gift and receives one gift with zero two-way loops.
                There is <span class="font-semibold text-ink-900">no budget cap</span>, and gifts will be exchanged
                in the office on <span class="font-mono font-semibold text-ink-900">${escapeHtml(store.event.exchangeDate)}</span>.
              </p>

              <div class="flex flex-wrap items-center gap-3">
                <a
                  href="#open-directory"
                  class="px-5 py-2.5 bg-moss-700 text-white text-sm font-medium hover:bg-moss-900 transition-colors"
                >
                  🎄 Search All Pairings ↓
                </a>
              </div>
            </div>

            <div class="flex md:flex-col items-center justify-center shrink-0 md:pl-6 md:border-l hairline-rule">
              <button
                type="button"
                id="xmas-jingle-bell"
                data-action="ring-jingle-bell"
                title="Click to toggle Christmas Jingle Bells music"
                aria-label="Toggle Jingle Bells music"
                class="jingle-bell-trigger focus:outline-none p-2"
              >
                ${renderJingleBellSvg()}
              </button>
              <span
                id="jingle-music-label"
                class="font-mono text-[10px] uppercase tracking-eyebrow text-ink-600 mt-1"
              >
                ${store.musicMuted ? "🔇 Music Off" : "♪ Jingle Bells"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 1. FULL-BLEED OPEN EXCHANGE DIRECTORY WITH SEARCH (AHEAD OF PERSONAL SESSION) -->
    <section id="open-directory" class="bg-ink-100/86 backdrop-blur-md border-b hairline-rule py-14">
      <div class="max-w-6xl mx-auto px-6">
        <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div class="min-w-0">
            <p class="font-mono text-xs uppercase tracking-eyebrow text-ember-600">Open Exchange Board</p>
            <h2 class="font-display text-3xl font-semibold text-ink-900 tracking-editorial mt-1">
              All Staff Pairings &amp; Status
            </h2>
            <p class="text-sm text-ink-600 mt-1">
              Search for your name below and click it to open your Personal Exchange session.
            </p>
          </div>

          <!-- Search & Filters (single horizontal row on tablet/desktop) -->
          <div class="flex flex-nowrap items-center gap-2 shrink-0 overflow-x-auto pb-1 sm:pb-0">
            <input
              type="search"
              id="staff-search-input"
              value="${escapeHtml(store.filters.staffSearch)}"
              placeholder="Search your name or department..."
              class="w-44 sm:w-56 px-3 py-2 bg-white border border-ink-300 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none focus:border-ink-900 shrink-0"
            />
            <select
              id="staff-status-filter"
              aria-label="Filter by status"
              class="px-2.5 py-2 bg-white border border-ink-300 text-sm text-ink-800 focus:outline-none focus:border-ink-900 shrink-0"
            >
              <option value="all" ${store.filters.staffStatus === "all" ? "selected" : ""}>Status</option>
              <option value="pending" ${store.filters.staffStatus === "pending" ? "selected" : ""}>Pending</option>
              <option value="sent" ${store.filters.staffStatus === "sent" ? "selected" : ""}>Sent</option>
              <option value="received" ${store.filters.staffStatus === "received" ? "selected" : ""}>Received</option>
            </select>
            <select
              id="staff-dept-filter"
              aria-label="Filter by department"
              class="max-w-[11.5rem] px-2.5 py-2 bg-white border border-ink-300 text-sm text-ink-800 focus:outline-none focus:border-ink-900 shrink-0"
            >
              <option value="all" ${store.filters.staffDept === "all" ? "selected" : ""}>All Departments</option>
              ${departments
                .map(
                  (d) =>
                    `<option value="${escapeHtml(d)}" ${store.filters.staffDept === d ? "selected" : ""}>${escapeHtml(d)}</option>`
                )
                .join("")}
            </select>
          </div>
        </div>

        ${
          matchingStaffChips.length > 0
            ? `
          <div class="mb-5 bg-white/95 border border-ink-200 px-4 py-3 flex flex-wrap items-center gap-2 shadow-sm">
            <span class="font-mono text-[11px] uppercase tracking-eyebrow text-ink-500 mr-1">
              Click your name:
            </span>
            ${matchingStaffChips
              .map(
                (s) => `
              <button
                type="button"
                data-action="select-staff-dossier"
                data-staff-id="${s.id}"
                class="px-3 py-1.5 text-xs font-mono border transition-colors ${
                  me?.id === s.id
                    ? "bg-moss-700 text-white border-moss-700"
                    : "bg-ink-50 text-ink-900 border-ink-300 hover:bg-moss-50 hover:border-moss-600"
                }"
              >
                ${escapeHtml(s.fullName)} <span class="opacity-70">• ${escapeHtml(s.department)}</span> →
              </button>
            `
              )
              .join("")}
          </div>
        `
            : ""
        }

        <div class="bg-white/95 backdrop-blur-md border border-ink-200 overflow-x-auto shadow-sm">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b hairline-rule bg-ink-50 font-mono text-[11px] uppercase tracking-eyebrow text-ink-500">
                <th class="py-3.5 px-5">Giver (Click Name)</th>
                <th class="py-3.5 px-5">Matched To (Receiver)</th>
                <th class="py-3.5 px-5">Department</th>
                <th class="py-3.5 px-5">Status</th>
                <th class="py-3.5 px-5 text-right">Updated</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-100 text-sm">
              ${
                paginatedMatches.length
                  ? paginatedMatches
                      .map((m) => {
                        const g = staffMap.get(m.giverId);
                        const r = staffMap.get(m.receiverId);
                        const isMine = Boolean(me && (m.giverId === me.id || m.receiverId === me.id));
                        return `
                          <tr class="${isMine ? "bg-ember-50/60" : "hover:bg-ink-50"} transition-colors">
                            <td class="py-4 px-5 font-medium text-ink-900">
                              <button
                                type="button"
                                data-action="select-staff-dossier"
                                data-staff-id="${g.id}"
                                class="text-left font-medium text-ink-900 hover:text-ember-700 hover:underline focus:outline-none"
                              >
                                ${escapeHtml(g.fullName)}
                              </button>
                              ${me && m.giverId === me.id ? `<span class="ml-1.5 font-mono text-[10px] uppercase px-1.5 py-0.5 bg-ink-900 text-ink-50">Selected</span>` : ""}
                            </td>
                            <td class="py-4 px-5 text-ink-800">
                              <span class="text-ink-400 mr-2">→</span>
                              <button
                                type="button"
                                data-action="select-staff-dossier"
                                data-staff-id="${r.id}"
                                class="text-left font-medium text-ink-800 hover:text-ember-700 hover:underline focus:outline-none"
                              >
                                ${escapeHtml(r.fullName)}
                              </button>
                              ${me && m.receiverId === me.id ? `<span class="ml-1.5 font-mono text-[10px] uppercase px-1.5 py-0.5 bg-ember-600 text-white">Selected</span>` : ""}
                            </td>
                            <td class="py-4 px-5 font-mono text-xs text-ink-500">${escapeHtml(r.department)}</td>
                            <td class="py-4 px-5">${renderStatusBadge(m.status)}</td>
                            <td class="py-4 px-5 font-mono text-xs text-ink-500 text-right">
                              ${m.receivedAt || m.giverMarkedSentAt || "—"}
                            </td>
                          </tr>
                        `;
                      })
                      .join("")
                  : `<tr><td colspan="5" class="py-10 text-center text-ink-500 font-mono text-xs">${
                      store.matches.length === 0
                        ? "No matches uploaded yet. Pairings will appear here once the Admin uploads the staff roster."
                        : "No matches found for your search criteria."
                    }</td></tr>`
              }
            </tbody>
          </table>
        </div>

        ${
          totalFiltered > 0
            ? `
          <div class="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 bg-white/95 backdrop-blur-md border border-ink-200 px-4 py-3 shadow-sm">
            <p class="font-mono text-xs text-ink-600">
              Showing <strong class="text-ink-900">${showingFrom}–${showingTo}</strong> of
              <strong class="text-ink-900">${totalFiltered}</strong> pairing${totalFiltered === 1 ? "" : "s"}
              • Page <strong class="text-ink-900">${currentPage}</strong> of <strong class="text-ink-900">${totalPages}</strong>
            </p>

            ${
              totalPages > 1
                ? `
              <div class="flex flex-wrap items-center gap-1.5" role="navigation" aria-label="Open Exchange Board pagination">
                <button
                  type="button"
                  data-action="staff-page"
                  data-page="${currentPage - 1}"
                  ${currentPage <= 1 ? "disabled" : ""}
                  class="px-3 py-1.5 font-mono text-xs border border-ink-300 bg-white text-ink-800 hover:border-ink-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  ← Prev
                </button>
                ${pageButtons
                  .map((p) =>
                    p === "..."
                      ? `<span class="px-2 py-1 font-mono text-xs text-ink-400">…</span>`
                      : `<button
                          type="button"
                          data-action="staff-page"
                          data-page="${p}"
                          aria-current="${p === currentPage ? "page" : "false"}"
                          class="min-w-[2rem] px-2.5 py-1.5 font-mono text-xs border transition-colors ${
                            p === currentPage
                              ? "bg-ink-900 text-ink-50 border-ink-900"
                              : "bg-white text-ink-800 border-ink-300 hover:border-ink-900"
                          }"
                        >${p}</button>`
                  )
                  .join("")}
                <button
                  type="button"
                  data-action="staff-page"
                  data-page="${currentPage + 1}"
                  ${currentPage >= totalPages ? "disabled" : ""}
                  class="px-3 py-1.5 font-mono text-xs border border-ink-300 bg-white text-ink-800 hover:border-ink-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Next →
                </button>
              </div>
            `
                : ""
            }
          </div>
        `
            : ""
        }
      </div>
    </section>

    <!-- 2. PERSONAL EXCHANGE SESSION (POPULATED WHEN A STAFF MEMBER CLICKS THEIR NAME ABOVE) -->
    <section id="personal-dossier" class="max-w-6xl mx-auto px-6 py-14 scroll-mt-20">
      ${
        me
          ? `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 bg-white/92 backdrop-blur-md border border-ink-200 px-6 py-4 shadow-sm">
          <div>
            <p class="font-mono text-xs uppercase tracking-eyebrow text-moss-700">Personal Exchange Session</p>
            <h2 class="font-display text-3xl font-semibold text-ink-900 tracking-editorial mt-1">
              ${escapeHtml(me.fullName)}'s Exchange
            </h2>
          </div>
          <div class="flex items-center gap-3">
            <span class="font-mono text-xs text-ink-600">
              ${escapeHtml(me.department)} • Office Exchange
            </span>
            <button
              type="button"
              data-action="clear-staff-dossier"
              class="px-3 py-1.5 font-mono text-xs border border-ink-300 bg-white text-ink-700 hover:border-ink-900 transition-colors"
            >
              Change Name
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <!-- WHO I'M GIFTING (7 COLS) -->
          <div class="lg:col-span-7 bg-white/94 backdrop-blur-md border border-ink-200 p-7 shadow-sm flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between mb-4">
                <span class="font-mono text-xs uppercase tracking-eyebrow text-ember-600">You Are Gifting</span>
                ${renderStatusBadge(givingMatch?.status || "pending")}
              </div>

              ${
                recipient
                  ? `
                <h3 class="font-display text-3xl font-semibold text-ink-900 tracking-editorial">
                  ${escapeHtml(recipient.fullName)}
                </h3>
                <p class="font-mono text-xs text-ink-600 mt-1 mb-6">
                  ${escapeHtml(recipient.department)} • Exchanging in the office on ${escapeHtml(store.event.exchangeDate)}
                </p>
              `
                  : `<p class="text-ink-600 text-sm mb-4">No recipient assigned yet.</p>`
              }
            </div>

            <div class="pt-4 border-t hairline-rule flex flex-wrap items-center justify-between gap-3">
              ${
                !givingMatch
                  ? `<span class="font-mono text-xs text-ink-500">Matches will appear here once the Admin uploads the staff roster.</span>`
                  : givingMatch.status === "received"
                  ? `<span class="font-mono text-xs text-moss-700">✓ Confirmed received by ${escapeHtml(recipient?.fullName)} (${givingMatch.receivedAt})</span>`
                  : givingMatch.status === "sent"
                  ? `<span class="font-mono text-xs text-ember-700">Marked as sent on ${givingMatch.giverMarkedSentAt} — awaiting confirmation</span>`
                  : `<button
                      data-action="mark-sent"
                      data-match-id="${givingMatch.id}"
                      class="px-5 py-2.5 bg-ember-600 text-white text-sm font-medium hover:bg-ember-700 transition-colors"
                    >
                      Mark Gift as Sent / Dropped Off
                    </button>`
              }
            </div>
          </div>

          <!-- WHO IS GIFTING ME (5 COLS) -->
          <div class="lg:col-span-5 bg-white/90 backdrop-blur-md border border-ink-200 p-7 shadow-sm flex flex-col justify-between">
            <div>
              <div class="flex items-center justify-between mb-4">
                <span class="font-mono text-xs uppercase tracking-eyebrow text-ink-600">Gifting You</span>
                ${renderStatusBadge(receivingMatch?.status || "pending")}
              </div>

              ${
                giver
                  ? `
                <h3 class="font-display text-2xl font-semibold text-ink-900 tracking-editorial">
                  ${escapeHtml(giver.fullName)}
                </h3>
                <p class="font-mono text-xs text-ink-500 mt-1 mb-6">
                  ${escapeHtml(giver.department)} • Open Exchange
                </p>
                <p class="text-sm text-ink-700 mb-6">
                  ${
                    receivingMatch.status === "received"
                      ? `You confirmed receipt on <span class="font-mono text-ink-900">${receivingMatch.receivedAt}</span>.`
                      : receivingMatch.status === "sent"
                      ? `${escapeHtml(giver.fullName)} marked your gift as sent on <span class="font-mono text-ink-900">${receivingMatch.giverMarkedSentAt}</span>. Confirm once it's in your hands.`
                      : `Once you receive your gift from ${escapeHtml(giver.fullName)}, confirm below so the office board updates.`
                  }
                </p>
              `
                  : `<p class="text-ink-500 text-sm">No giver assigned yet.</p>`
              }
            </div>

            <div class="pt-4 border-t hairline-rule">
              ${
                !receivingMatch
                  ? `<span class="font-mono text-xs text-ink-500">Awaiting match assignment.</span>`
                  : receivingMatch.status === "received"
                  ? `<span class="font-mono text-xs font-semibold text-moss-700">✓ Gift Received</span>`
                  : `<button
                      data-action="open-confirm-received"
                      data-match-id="${receivingMatch.id}"
                      class="w-full px-5 py-2.5 bg-moss-600 text-white text-sm font-medium hover:bg-moss-700 transition-colors"
                    >
                      Confirm Gift Received ✓
                    </button>`
              }
            </div>
          </div>
        </div>
      `
          : `
        <div class="bg-white/92 backdrop-blur-md border border-ink-200 p-8 sm:p-10 text-center shadow-sm">
          <p class="font-mono text-xs uppercase tracking-eyebrow text-moss-700">Personal Exchange Session</p>
          <h2 class="font-display text-3xl font-semibold text-ink-900 tracking-editorial mt-1">
            Select your name to view your exchange
          </h2>
          <p class="text-sm text-ink-600 max-w-lg mx-auto mt-2 mb-6">
            Search for your name in the Open Exchange Board above and click it to see who you are gifting, who is gifting you, and confirm your gift exchange.
          </p>
          <button
            type="button"
            data-action="focus-staff-search"
            class="px-5 py-2.5 bg-ink-900 text-ink-50 text-sm font-medium hover:bg-ink-700 transition-colors"
          >
            ↑ Search for My Name
          </button>
        </div>
      `
      }
    </section>

    <!-- STAGGERED THANK-YOU WALL -->
    ${
      thankYouNotes.length
        ? `
      <section class="max-w-6xl mx-auto px-6 py-14">
        <div class="inline-block bg-white/92 backdrop-blur-md border border-ink-200 px-6 py-4 mb-8 shadow-sm">
          <p class="font-mono text-xs uppercase tracking-eyebrow text-moss-700">🎄 Festive Highlights</p>
          <h2 class="font-display text-3xl font-semibold text-ink-900 tracking-editorial mt-1">
            Christmas Reveal &amp; Thank-You Wall
          </h2>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          ${thankYouNotes
            .map(
              (item, idx) => `
            <article class="bg-white/94 backdrop-blur-md border border-ink-200 p-6 shadow-sm ${idx % 2 === 1 ? "md:translate-y-4" : ""}">
              <p class="font-display italic text-lg text-ink-900 leading-relaxed mb-4">
                “${escapeHtml(item.note)}”
              </p>
              <div class="flex items-center justify-between font-mono text-xs text-ink-500 pt-3 border-t hairline-rule">
                <span>${escapeHtml(item.receiver?.fullName)} → ${escapeHtml(item.giver?.fullName)}</span>
                <span>${item.receivedAt}</span>
              </div>
            </article>
          `
            )
            .join("")}
        </div>
      </section>
    `
        : ""
    }
    </div>
  `;
}

export function renderStatusBadge(status) {
  if (status === "received") {
    return `<span class="inline-flex items-center gap-1.5 font-mono text-xs px-2.5 py-1 bg-moss-100 text-moss-700 font-medium">
      <span class="w-1.5 h-1.5 rounded-full bg-moss-600"></span>Received ✓
    </span>`;
  }
  if (status === "sent") {
    return `<span class="inline-flex items-center gap-1.5 font-mono text-xs px-2.5 py-1 bg-ember-100 text-ember-800 font-medium">
      <span class="w-1.5 h-1.5 rounded-full bg-ember-500"></span>Sent
    </span>`;
  }
  return `<span class="inline-flex items-center gap-1.5 font-mono text-xs px-2.5 py-1 bg-ink-100 text-ink-700 font-medium">
    <span class="w-1.5 h-1.5 rounded-full bg-ink-400"></span>Pending
  </span>`;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
