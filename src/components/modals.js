import { escapeHtml } from "./staffDashboard.js";

export function renderModal(store, csvPreviewRows = []) {
  if (!store.modal) return "";

  if (store.modal === "confirm-received") {
    const me = store.getStaffMap().get(store.currentUserId);
    const receivingMatch = store.matches.find((m) => m.receiverId === me?.id);
    const giver = receivingMatch ? store.getStaffMap().get(receivingMatch.giverId) : null;
    return wrapModal(
      "Confirm Gift Received",
      `
      <form id="confirm-received-form" data-match-id="${escapeHtml(receivingMatch?.id || "")}" class="space-y-4">
        <p class="text-sm text-ink-700">
          Confirming you received your gift from <strong class="text-ink-900">${escapeHtml(giver?.fullName || "your match")}</strong>.
          Optionally leave a quick thank-you note for the office wall:
        </p>
        <textarea
          name="thankYouNote"
          rows="3"
          maxlength="400"
          placeholder="Thank you so much! Love the gift..."
          class="w-full px-3 py-2 bg-white border border-ink-300 text-sm focus:outline-none focus:border-ink-900"
        ></textarea>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" data-action="close-modal" class="px-4 py-2 text-sm text-ink-600 hover:text-ink-900">Cancel</button>
          <button type="submit" id="confirm-received-submit" class="px-5 py-2 bg-moss-600 text-white text-sm font-medium hover:bg-moss-700 disabled:opacity-50">Confirm Received ✓</button>
        </div>
      </form>
      `
    );
  }

  if (store.modal === "add-staff") {
    return wrapModal(
      "Add Staff Member",
      `
      <form id="add-staff-form" class="space-y-4">
        <p class="text-xs text-ink-600 bg-ink-50 p-3 border border-ink-200">
          Adding a colleague safely splices them into the exchange chain without reshuffling everyone else.
        </p>
        <div>
          <label class="block font-mono text-xs uppercase tracking-eyebrow text-ink-600 mb-1">Full Name *</label>
          <input required maxlength="120" name="fullName" type="text" placeholder="e.g., Kemi Adeola" class="w-full px-3 py-2 bg-white border border-ink-300 text-sm" />
        </div>
        <div>
          <label class="block font-mono text-xs uppercase tracking-eyebrow text-ink-600 mb-1">Department *</label>
          <input required maxlength="100" name="department" type="text" placeholder="e.g., Design" class="w-full px-3 py-2 bg-white border border-ink-300 text-sm" />
        </div>
        <div>
          <label class="block font-mono text-xs uppercase tracking-eyebrow text-ink-600 mb-1">Work Mode</label>
          <select name="workMode" class="w-full px-3 py-2 bg-white border border-ink-300 text-sm">
            <option value="onsite">On-site (Oregun HQ)</option>
            <option value="remote">Remote</option>
          </select>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" data-action="close-modal" class="px-4 py-2 text-sm text-ink-600">Cancel</button>
          <button type="submit" class="px-5 py-2 bg-ink-900 text-ink-50 text-sm font-medium hover:bg-ink-700">Add Staff</button>
        </div>
      </form>
      `
    );
  }

  if (store.modal === "remove-staff") {
    const sortedStaff = [...store.staff].sort((a, b) => a.fullName.localeCompare(b.fullName));
    const selectedId = store.pendingRemoveStaffId || "";
    const selectedMember = selectedId ? store.getStaffMap().get(selectedId) : null;
    const incoming = selectedId ? store.matches.find((m) => m.receiverId === selectedId) : null;
    const outgoing = selectedId ? store.matches.find((m) => m.giverId === selectedId) : null;
    const prevGiver = incoming ? store.getStaffMap().get(incoming.giverId) : null;
    const nextReceiver = outgoing ? store.getStaffMap().get(outgoing.receiverId) : null;

    return wrapModal(
      "Remove Staff Member",
      `
      <form id="remove-staff-form" class="space-y-4">
        <p class="text-xs text-ink-600 bg-ember-50 p-3 border border-ember-200">
          Removing a staff member deletes them from the exchange and safely stitches their giver directly to their receiver without reshuffling everyone else.
        </p>

        <div>
          <label for="remove-staff-select" class="block font-mono text-xs uppercase tracking-eyebrow text-ink-600 mb-1.5">
            Staff Member to Remove *
          </label>
          <select
            id="remove-staff-select"
            name="staffId"
            required
            class="w-full px-3 py-2 bg-white border border-ink-300 text-sm text-ink-900 focus:outline-none focus:border-ink-900"
          >
            <option value="">Select staff member...</option>
            ${sortedStaff
              .map(
                (s) =>
                  `<option value="${escapeHtml(s.id)}" ${s.id === selectedId ? "selected" : ""}>${escapeHtml(s.fullName)} (${escapeHtml(s.department)})</option>`
              )
              .join("")}
          </select>
        </div>

        ${
          selectedMember && prevGiver && nextReceiver
            ? `
          <div class="p-3 bg-ink-50 border border-ink-200 font-mono text-xs text-ink-700 space-y-1">
            <div class="text-[11px] uppercase tracking-eyebrow text-ink-500">Chain Stitch Preview</div>
            <div>
              <strong>${escapeHtml(prevGiver.fullName)}</strong> → <span class="line-through text-ember-700">${escapeHtml(selectedMember.fullName)}</span> → <strong>${escapeHtml(nextReceiver.fullName)}</strong>
            </div>
            <div class="text-moss-700">
              Becomes: <strong>${escapeHtml(prevGiver.fullName)} → ${escapeHtml(nextReceiver.fullName)}</strong>
            </div>
          </div>
        `
            : ""
        }

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" data-action="close-modal" class="px-4 py-2 text-sm text-ink-600 hover:text-ink-900">Cancel</button>
          <button
            type="submit"
            ${store.isSyncing ? "disabled" : ""}
            class="px-5 py-2 bg-ember-600 text-white text-sm font-medium hover:bg-ember-700 disabled:opacity-50"
          >
            ${store.isSyncing ? "Removing..." : "Remove Staff"}
          </button>
        </div>
      </form>
      `
    );
  }

  if (store.modal === "upload-csv") {
    return wrapModal(
      "Upload Staff List (Name & Department)",
      `
      <div class="space-y-4">
        <div class="flex items-center justify-between bg-ink-50 border border-ink-200 p-3 text-xs text-ink-600">
          <span>Format: <code class="font-mono text-ink-900">Staff Name, Department</code></span>
          <button type="button" data-action="download-sample-csv" class="font-mono text-ember-600 underline hover:text-ember-800">
            Download Sample CSV
          </button>
        </div>

        <label class="block border-2 border-dashed border-ink-300 hover:border-ink-900 p-5 text-center cursor-pointer transition-colors">
          <input type="file" id="csv-file-input" accept=".csv,.txt" class="hidden" />
          <p class="text-sm font-medium text-ink-900">Click to choose a .CSV or .TXT file</p>
          <p class="font-mono text-xs text-ink-500 mt-1">Header row is automatically detected & skipped</p>
        </label>

        <div>
          <label class="block font-mono text-xs uppercase tracking-eyebrow text-ink-600 mb-1">Or Quick-Paste Staff List</label>
          <textarea
            id="csv-paste-input"
            rows="4"
            placeholder="Lanre Balogun, Operations&#10;Vincent Adeyemi, Product&#10;Dare Ogunleye, Engineering"
            class="w-full px-3 py-2 bg-white border border-ink-300 font-mono text-xs focus:outline-none focus:border-ink-900"
          ></textarea>
        </div>

        <div id="csv-preview-box">
          ${renderCsvPreview(csvPreviewRows)}
        </div>

        <div class="flex flex-wrap justify-end gap-2 pt-2 border-t hairline-rule">
          <button type="button" data-action="close-modal" class="px-4 py-2 text-sm text-ink-600">Cancel</button>
          <button type="button" data-action="import-csv-append" class="px-4 py-2 border border-ink-900 text-ink-900 text-sm font-medium hover:bg-ink-100">
            Append to Roster
          </button>
          <button
            type="button"
            data-action="import-csv-replace"
            ${store.rerollDisabled ? "disabled" : ""}
            title="${store.rerollDisabled ? "Disabled while existing pairings are locked" : "Replace entire roster and regenerate matches"}"
            class="px-4 py-2 bg-ember-600 text-white text-sm font-medium transition-colors ${
              store.rerollDisabled ? "opacity-45 cursor-not-allowed" : "hover:bg-ember-700"
            }"
          >
            ${store.rerollDisabled ? "🔒 Replace Disabled" : "Replace Roster & Generate Matches"}
          </button>
        </div>
      </div>
      `,
      "max-w-xl"
    );
  }

  if (store.modal === "change-password") {
    return wrapModal(
      "Change Admin Password",
      `
      <form id="change-password-form" class="space-y-4">
        <p class="text-xs text-ink-600 bg-ink-50 p-3 border border-ink-200">
          Signed in as <strong class="font-mono text-ink-900">${escapeHtml(store.auth.email || "Admin")}</strong>.
          ${
            store.storageMode === "supabase"
              ? "Updating your password updates your Supabase Auth credentials immediately."
              : "Updating your password updates the local preview admin credentials."
          }
        </p>
        <div>
          <label class="block font-mono text-xs uppercase tracking-eyebrow text-ink-600 mb-1">Current Password *</label>
          <input
            required
            name="currentPassword"
            type="password"
            autocomplete="current-password"
            class="w-full px-3 py-2 bg-white border border-ink-300 text-sm focus:outline-none focus:border-ink-900"
          />
        </div>
        <div>
          <label class="block font-mono text-xs uppercase tracking-eyebrow text-ink-600 mb-1">New Password (10+ chars, upper, lower, number &amp; symbol) *</label>
          <input
            required
            minlength="10"
            maxlength="128"
            name="newPassword"
            type="password"
            autocomplete="new-password"
            class="w-full px-3 py-2 bg-white border border-ink-300 text-sm focus:outline-none focus:border-ink-900"
          />
        </div>
        <div>
          <label class="block font-mono text-xs uppercase tracking-eyebrow text-ink-600 mb-1">Confirm New Password *</label>
          <input
            required
            minlength="10"
            maxlength="128"
            name="confirmPassword"
            type="password"
            autocomplete="new-password"
            class="w-full px-3 py-2 bg-white border border-ink-300 text-sm focus:outline-none focus:border-ink-900"
          />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" data-action="close-modal" class="px-4 py-2 text-sm text-ink-600">Cancel</button>
          <button
            type="submit"
            ${store.auth.busy ? "disabled" : ""}
            class="px-5 py-2 bg-ink-900 text-ink-50 text-sm font-medium hover:bg-ink-700 disabled:opacity-50"
          >
            ${store.auth.busy ? "Updating..." : "Update Password"}
          </button>
        </div>
      </form>
      `
    );
  }

  return "";
}

export function renderCsvPreview(rows) {
  if (!rows || rows.length === 0) {
    return `<p class="font-mono text-xs text-ink-400">Preview will appear here once you upload or paste staff rows.</p>`;
  }
  return `
    <div class="border border-ink-200 max-h-40 overflow-y-auto">
      <div class="bg-ink-100 px-3 py-1.5 font-mono text-[11px] text-ink-700 flex justify-between">
        <span>Preview (${rows.length} unique staff detected)</span>
        <span>Name • Department</span>
      </div>
      <ul class="divide-y divide-ink-100 text-xs">
        ${rows
          .map(
            (r) => `
          <li class="px-3 py-1.5 flex justify-between">
            <span class="font-medium text-ink-900">${escapeHtml(r.fullName)}</span>
            <span class="font-mono text-ink-500">${escapeHtml(r.department)}</span>
          </li>
        `
          )
          .join("")}
      </ul>
    </div>
  `;
}

function wrapModal(title, bodyHtml, widthClass = "max-w-md") {
  return `
    <div class="fixed inset-0 z-50 bg-ink-900/60 flex items-center justify-center p-4" data-action="backdrop-close">
      <div class="bg-white border border-ink-300 w-full ${widthClass} p-6 shadow-xl" role="dialog" aria-modal="true">
        <div class="flex items-center justify-between pb-3 mb-4 border-b hairline-rule">
          <h3 class="font-display text-xl font-semibold text-ink-900">${escapeHtml(title)}</h3>
          <button type="button" data-action="close-modal" aria-label="Close modal" class="px-2 py-1 text-ink-500 hover:text-ink-900 hover:bg-ink-100 font-mono text-sm">✕</button>
        </div>
        ${bodyHtml}
      </div>
    </div>
  `;
}
