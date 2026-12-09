import "./styles/main.css";
import { store } from "./state/store.js";
import { renderStaffDashboard, escapeHtml } from "./components/staffDashboard.js";
import { renderAdminDashboard } from "./components/adminDashboard.js";
import { renderHrDashboard } from "./components/hrDashboard.js";
import { renderPortalLogin } from "./components/adminLogin.js";
import { renderModal, renderCsvPreview } from "./components/modals.js";
import { parseStaffCSV, exportMatchesToCSV, downloadTextFile } from "./utils/csv.js";
import { jinglePlayer } from "./utils/jinglePlayer.js";

let pendingCsvRows = [];

function render() {
  const app = document.getElementById("app");
  const activeElementId = document.activeElement?.id;
  const cursorPos = document.activeElement?.selectionStart;

  app.innerHTML = `
    <div class="min-h-screen flex flex-col">
      <!-- TOP NAVIGATION -->
      <header class="sticky top-0 z-30 bg-ink-50/85 backdrop-blur-md border-b hairline-rule">
        <div class="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <a href="/" data-action="navigate" data-path="/" class="flex items-center gap-3">
            <img
              src="/images/bravewood-logo.png"
              alt="Bravewood"
              class="h-8 sm:h-9 w-auto object-contain"
            />
            <span class="hidden sm:inline font-mono text-[11px] uppercase tracking-eyebrow text-ink-500 border-l hairline-rule pl-3">
              Gift Exchange
            </span>
          </a>

          <div class="flex items-center gap-3">
            <!-- Separate Staff, HR, and Admin Route Switcher -->
            <nav aria-label="Primary navigation" class="inline-flex border border-ink-300 bg-white p-0.5">
              <a
                href="/"
                data-action="navigate"
                data-path="/"
                class="px-3 py-1 font-mono text-xs ${store.route === "staff" ? "bg-ink-900 text-ink-50" : "text-ink-600 hover:text-ink-900"}"
              >
                Staff
              </a>
              <a
                href="/hr"
                data-action="navigate"
                data-path="/hr"
                class="px-3 py-1 font-mono text-xs ${store.route === "hr" || store.route === "hr-login" ? "bg-moss-700 text-white" : "text-ink-600 hover:text-ink-900"}"
              >
                ${store.auth.isAuthenticated && store.auth.role === "hr" ? "HR" : "🔒 HR"}
              </a>
              <a
                href="/admin"
                data-action="navigate"
                data-path="/admin"
                class="px-3 py-1 font-mono text-xs ${store.route === "admin" || store.route === "admin-login" ? "bg-ink-900 text-ink-50" : "text-ink-600 hover:text-ink-900"}"
              >
                ${store.auth.isAuthenticated && store.auth.role === "admin" ? "Admin" : "🔒 Admin"}
              </a>
            </nav>
          </div>
        </div>
      </header>

      <!-- MAIN VIEW (Route-Guarded) -->
      <main class="flex-1">
        ${
          store.isLoading || store.auth.checking
            ? `<section class="max-w-xl mx-auto px-6 py-24 text-center">
                <p class="font-mono text-xs uppercase tracking-eyebrow text-ink-500">${
                  store.auth.checking ? "Verifying Access" : "Connecting"
                }</p>
                <p class="font-display text-2xl text-ink-900 mt-2">${
                  store.auth.checking ? "Verifying admin session…" : "Loading Bravewood Gift Exchange…"
                }</p>
              </section>`
            : store.loadError
            ? `<section class="max-w-xl mx-auto px-6 py-20">
                <div class="bg-white border border-ember-300 p-8">
                  <p class="font-mono text-xs uppercase tracking-eyebrow text-ember-600">Database Connection Error</p>
                  <h2 class="font-display text-2xl font-semibold text-ink-900 mt-1">Could not reach Supabase</h2>
                  <p class="font-mono text-xs text-ink-700 mt-3 bg-ember-50 p-3 border border-ember-200">${escapeHtml(store.loadError)}</p>
                  <button data-action="retry-init" class="mt-5 px-4 py-2 bg-ink-900 text-ink-50 text-xs font-mono uppercase tracking-wider">Retry Connection</button>
                </div>
              </section>`
            : store.route === "staff"
            ? renderStaffDashboard(store)
            : store.route === "hr" && store.auth.isAuthenticated && store.auth.role === "hr"
            ? renderHrDashboard(store)
            : store.route === "hr-login" || store.route === "hr"
            ? renderPortalLogin(store, "hr")
            : store.route === "admin" && store.auth.isAuthenticated && store.auth.role === "admin"
            ? renderAdminDashboard(store)
            : renderPortalLogin(store, "admin")
        }
      </main>

      <!-- FOOTER -->
      <footer class="relative z-10 bg-ink-50/85 backdrop-blur-sm border-t hairline-rule py-6 px-6 text-center font-mono text-xs text-ink-500">
        🎄 Bravewood Gift Exchange • Open Exchange Mode • Merry Christmas!
      </footer>

      <!-- MODAL -->
      ${renderModal(store, pendingCsvRows)}

      <!-- TOAST -->
      ${
        store.toast
          ? `
        <div class="fixed bottom-5 right-5 z-50 bg-ink-900 text-ink-50 px-5 py-3 border border-ink-700 shadow-lg font-mono text-xs">
          ${escapeHtml(store.toast)}
        </div>
      `
          : ""
      }
    </div>
  `;

  bindEvents();

  // Restore focus for search inputs
  if (
    activeElementId &&
    (activeElementId === "staff-search-input" ||
      activeElementId === "admin-search-input" ||
      activeElementId === "hr-staff-search-input")
  ) {
    const el = document.getElementById(activeElementId);
    if (el) {
      el.focus();
      if (typeof cursorPos === "number") el.setSelectionRange(cursorPos, cursorPos);
    }
  }
}

function bindEvents() {
  document.getElementById("staff-search-input")?.addEventListener("input", (e) => {
    store.updateFilter("staffSearch", e.target.value);
  });
  document.getElementById("staff-status-filter")?.addEventListener("change", (e) => {
    store.updateFilter("staffStatus", e.target.value);
  });
  document.getElementById("staff-dept-filter")?.addEventListener("change", (e) => {
    store.updateFilter("staffDept", e.target.value);
  });

  document.getElementById("admin-search-input")?.addEventListener("input", (e) => {
    store.updateFilter("adminSearch", e.target.value);
  });
  document.getElementById("admin-status-filter")?.addEventListener("change", (e) => {
    store.updateFilter("adminStatus", e.target.value);
  });
  document.getElementById("hr-staff-search-input")?.addEventListener("input", (e) => {
    store.updateFilter("hrStaffSearch", e.target.value);
  });

  // Forms
  document.getElementById("confirm-received-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Confirming...";
    }
    const fd = new FormData(form);
    await store.confirmReceived(form.dataset.matchId, String(fd.get("thankYouNote") || ""));
  });

  document.getElementById("add-staff-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Adding...";
    }
    await store.addSingleStaff({
      fullName: fd.get("fullName"),
      department: fd.get("department"),
      workMode: fd.get("workMode"),
    });
  });

  document.getElementById("remove-staff-select")?.addEventListener("change", (e) => {
    store.pendingRemoveStaffId = e.target.value;
    store.notify();
  });

  document.getElementById("remove-staff-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const staffId = String(fd.get("staffId") || "");
    if (!staffId) return;
    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Removing...";
    }
    await store.removeStaff(staffId);
  });

  document.getElementById("admin-login-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const portal = e.target.dataset.portal || "admin";
    store.loginAdmin(fd.get("email"), fd.get("password"), portal);
  });

  document.getElementById("change-password-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    store.updateAdminPassword(
      fd.get("currentPassword"),
      fd.get("newPassword"),
      fd.get("confirmPassword")
    );
  });

  document.getElementById("add-locked-pair-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    store.addLockedPair(fd.get("giverId"), fd.get("receiverId"));
  });

  document.getElementById("add-exclusion-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    store.addExclusion(fd.get("giverId"), fd.get("receiverId"), fd.get("mutual") === "on");
  });

  // CSV file & paste (with 512 KB upload size cap)
  document.getElementById("csv-file-input")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      store.setToast("CSV file is too large (maximum 512 KB).");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      const textarea = document.getElementById("csv-paste-input");
      if (textarea) textarea.value = text;
      pendingCsvRows = parseStaffCSV(text);
      const box = document.getElementById("csv-preview-box");
      if (box) box.innerHTML = renderCsvPreview(pendingCsvRows);
    };
    reader.readAsText(file);
  });

  document.getElementById("csv-paste-input")?.addEventListener("input", (e) => {
    pendingCsvRows = parseStaffCSV(e.target.value);
    const box = document.getElementById("csv-preview-box");
    if (box) box.innerHTML = renderCsvPreview(pendingCsvRows);
  });
}

// Global click delegation
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const action = btn.dataset.action;

  switch (action) {
    case "navigate":
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      store.navigate(btn.dataset.path);
      break;
    case "switch-view":
      store.setView(btn.dataset.view);
      break;
    case "ring-jingle-bell": {
      const state = jinglePlayer.toggleMute();
      store.musicMuted = state.muted;
      if (!state.muted) {
        btn.classList.add("is-ringing");
        clearTimeout(btn._ringTimer);
        btn._ringTimer = setTimeout(() => btn.classList.remove("is-ringing"), 1400);
      }
      store.notify();
      break;
    }
    case "select-staff-dossier": {
      const staffId = btn.dataset.staffId;
      if (!staffId) break;
      store.setCurrentUser(staffId);
      requestAnimationFrame(() => {
        document.getElementById("personal-dossier")?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
      break;
    }
    case "clear-staff-dossier":
      store.setCurrentUser("");
      break;
    case "focus-staff-search": {
      const board = document.getElementById("open-directory");
      board?.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => {
        document.getElementById("staff-search-input")?.focus();
      }, 250);
      break;
    }
    case "retry-init":
      store.init();
      break;
    case "open-change-password":
      store.openModal("change-password");
      break;
    case "admin-logout":
      store.logoutAdmin();
      break;
    case "open-confirm-received":
      store.openModal("confirm-received");
      break;
    case "open-upload-csv":
      pendingCsvRows = [];
      store.openModal("upload-csv");
      break;
    case "open-add-staff":
      store.openModal("add-staff");
      break;
    case "open-remove-staff":
      store.openModal("remove-staff", btn.dataset.staffId || "");
      break;
    case "close-modal":
      store.closeModal();
      break;
    case "backdrop-close":
      if (e.target === btn) {
        store.closeModal();
      }
      break;
    case "mark-sent":
      btn.disabled = true;
      btn.textContent = "Updating...";
      store.markAsSent(btn.dataset.matchId);
      break;
    case "toggle-lock":
      store.toggleLock();
      break;
    case "reroll-matches":
      store.rerollMatches();
      break;
    case "apply-rules-reroll":
      store.applyRulesAndReroll();
      break;
    case "remove-locked-pair":
      store.removeLockedPair(btn.dataset.ruleId);
      break;
    case "remove-exclusion":
      store.removeExclusion(btn.dataset.ruleId);
      break;
    case "nudge-one":
      store.nudgeMatch(btn.dataset.matchId);
      break;
    case "nudge-all":
      store.nudgeAllPending();
      break;
    case "staff-page": {
      const targetPage = Number(btn.dataset.page);
      if (!Number.isFinite(targetPage) || targetPage < 1) break;
      store.setStaffPage(targetPage);
      requestAnimationFrame(() => {
        document.getElementById("open-directory")?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
      break;
    }
    case "override-status":
      store.adminOverrideStatus(btn.dataset.matchId, btn.dataset.status || null);
      break;
    case "remove-staff":
      store.removeStaff(btn.dataset.staffId);
      break;
    case "export-csv": {
      if (!store.requireConsoleAccess()) break;
      const csv = exportMatchesToCSV(store.matches, store.getStaffMap());
      downloadTextFile("bravewood_gift_exchange_report.csv", csv);
      store.setToast("Exported master status CSV.");
      break;
    }
    case "download-sample-csv": {
      const sample = [
        "Staff Name,Department",
        "Lanre Balogun,Operations",
        "Vincent Adeyemi,Product",
        "Dare Ogunleye,Engineering",
        "Amaka Okafor,People & HR",
        "Tunde Bakare,Finance",
        "Zainab Musa,Marketing",
      ].join("\n");
      downloadTextFile("bravewood_staff_template.csv", sample);
      break;
    }
    case "import-csv-replace":
      store.importStaffList(pendingCsvRows, "replace");
      break;
    case "import-csv-append":
      store.importStaffList(pendingCsvRows, "append");
      break;
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && store.modal) {
    store.closeModal();
  }
});

window.addEventListener("popstate", () => {
  store.handlePopState();
});

jinglePlayer.subscribe((musicState) => {
  store.musicMuted = musicState.muted;
  store.currentSongTitle = musicState.songTitle;
  const label = document.getElementById("jingle-music-label");
  if (label) {
    label.textContent = musicState.muted ? "🔇 Music Off" : `♪ ${musicState.songTitle}`;
  }
});

jinglePlayer.subscribe((musicState) => {
  store.musicMuted = musicState.muted;
  store.currentSongTitle = musicState.songTitle;
  const label = document.getElementById("jingle-music-label");
  if (label) {
    label.textContent = musicState.muted ? "🔇 Music Off" : `♪ ${musicState.songTitle}`;
  }
});

store.subscribe((s) => {
  render();
  if (s.route === "staff" && !s.musicMuted) {
    jinglePlayer.start();
  } else if (s.route !== "staff") {
    jinglePlayer.pause();
  }
});
render();
store.init();
jinglePlayer.initAutoplay();
