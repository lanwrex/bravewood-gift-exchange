import { escapeHtml } from "./staffDashboard.js";

export function renderPortalLogin(store, portal = "admin") {
  const isHr = portal === "hr";
  const title = isHr ? "HR Sign In" : "Admin Sign In";
  const fieldLabel = isHr ? "Username" : "Email";
  const inputType = isHr ? "text" : "email";
  const placeholder = isHr ? "HR" : "admin@bravewood.ng";
  const btnClass = isHr
    ? "bg-moss-700 text-white hover:bg-moss-900"
    : "bg-ink-900 text-ink-50 hover:bg-ink-700";

  return `
    <section class="max-w-sm mx-auto px-6 py-20">
      <div class="bg-white border border-ink-200 p-8 shadow-sm">
        <h1 class="font-display text-3xl font-semibold text-ink-900 tracking-editorial mb-6">
          ${title}
        </h1>

        ${
          store.auth.error
            ? `
          <div class="mb-5 p-3 bg-ember-50 border border-ember-300 text-xs font-mono text-ember-800">
            ${escapeHtml(store.auth.error)}
          </div>
        `
            : ""
        }

        <form id="admin-login-form" data-portal="${escapeHtml(portal)}" class="space-y-4">
          <div>
            <label
              for="admin-login-email"
              class="block font-mono text-xs uppercase tracking-eyebrow text-ink-600 mb-1.5"
            >
              ${fieldLabel}
            </label>
            <input
              id="admin-login-email"
              name="email"
              type="${inputType}"
              required
              autocomplete="username"
              placeholder="${placeholder}"
              class="w-full px-3.5 py-2.5 bg-ink-50 border border-ink-300 text-sm text-ink-900 focus:outline-none focus:border-ink-900"
            />
          </div>

          <div>
            <label
              for="admin-login-password"
              class="block font-mono text-xs uppercase tracking-eyebrow text-ink-600 mb-1.5"
            >
              Password
            </label>
            <input
              id="admin-login-password"
              name="password"
              type="password"
              required
              autocomplete="current-password"
              placeholder="••••••••"
              class="w-full px-3.5 py-2.5 bg-ink-50 border border-ink-300 text-sm text-ink-900 focus:outline-none focus:border-ink-900"
            />
          </div>

          <button
            type="submit"
            ${store.auth.busy ? "disabled" : ""}
            class="w-full py-2.5 px-5 ${btnClass} text-sm font-medium transition-colors disabled:opacity-50"
          >
            ${store.auth.busy ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div class="mt-6 pt-4 border-t hairline-rule text-center">
          <a
            href="/"
            data-action="navigate"
            data-path="/"
            class="font-mono text-xs text-ink-500 hover:text-ink-900"
          >
            ← Back to Exchange
          </a>
        </div>
      </div>
    </section>
  `;
}

export function renderAdminLogin(store) {
  return renderPortalLogin(store, "admin");
}
