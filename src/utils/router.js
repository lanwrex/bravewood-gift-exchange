/**
 * Lightweight History API Router with Role-Specific Protected Route Guards
 * Routes:
 *   /             -> Public Staff Open Exchange Dashboard
 *   /hr/login     -> HR Sign-In (redirects to /hr if already signed in as HR)
 *   /hr           -> Protected HR Dashboard (HR role only; redirects to /hr/login)
 *   /admin/login  -> Admin Sign-In (alias: /login; redirects to /admin if signed in as Admin)
 *   /admin        -> Protected Admin Dashboard (Admin role only; redirects to /admin/login)
 */

export const ROUTES = {
  STAFF: "/",
  HR_LOGIN: "/hr/login",
  HR: "/hr",
  ADMIN_LOGIN: "/admin/login",
  ADMIN: "/admin",
};

export function sanitizeRedirect(raw, fallback = ROUTES.ADMIN) {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback;
  if (trimmed === ROUTES.ADMIN_LOGIN || trimmed === "/login" || trimmed === ROUTES.HR_LOGIN) {
    return fallback;
  }
  return trimmed;
}

export function parseRoute(pathname = "/", search = "") {
  const cleanPath = (pathname || "/").replace(/\/+$/, "") || "/";
  const params = new URLSearchParams(search || "");
  const redirectParam = params.get("redirect");

  if (cleanPath === "/hr/login") {
    return {
      route: "hr-login",
      path: ROUTES.HR_LOGIN,
      redirectTo: sanitizeRedirect(redirectParam, ROUTES.HR),
      requiredRole: null,
    };
  }

  if (cleanPath === "/hr" || cleanPath.startsWith("/hr/")) {
    return {
      route: "hr",
      path: ROUTES.HR,
      redirectTo: null,
      requiredRole: "hr",
    };
  }

  if (cleanPath === "/admin/login" || cleanPath === "/login") {
    return {
      route: "admin-login",
      path: ROUTES.ADMIN_LOGIN,
      redirectTo: sanitizeRedirect(redirectParam, ROUTES.ADMIN),
      requiredRole: null,
    };
  }

  if (cleanPath === "/admin" || cleanPath.startsWith("/admin/")) {
    return {
      route: "admin",
      path: ROUTES.ADMIN,
      redirectTo: null,
      requiredRole: "admin",
    };
  }

  return {
    route: "staff",
    path: ROUTES.STAFF,
    redirectTo: null,
    requiredRole: null,
  };
}

/**
 * Pure route guard resolver enforcing separate HR (/hr) and Admin (/admin) portals.
 */
export function resolveGuardedRoute(pathname, search, isAuthenticated, role = null) {
  const parsed = parseRoute(pathname, search);

  if (parsed.requiredRole === "hr") {
    if (!isAuthenticated || role !== "hr") {
      return {
        route: "hr-login",
        path: ROUTES.HR_LOGIN,
        redirectTo: ROUTES.HR,
        redirectedFrom: ROUTES.HR,
        replace: true,
      };
    }
    return {
      route: "hr",
      path: ROUTES.HR,
      redirectTo: null,
      redirectedFrom: null,
      replace: false,
    };
  }

  if (parsed.requiredRole === "admin") {
    if (!isAuthenticated || role !== "admin") {
      return {
        route: "admin-login",
        path: ROUTES.ADMIN_LOGIN,
        redirectTo: ROUTES.ADMIN,
        redirectedFrom: ROUTES.ADMIN,
        replace: true,
      };
    }
    return {
      route: "admin",
      path: ROUTES.ADMIN,
      redirectTo: null,
      redirectedFrom: null,
      replace: false,
    };
  }

  if (parsed.route === "hr-login" && isAuthenticated && role === "hr") {
    return {
      route: "hr",
      path: ROUTES.HR,
      redirectTo: null,
      redirectedFrom: null,
      replace: true,
    };
  }

  if (parsed.route === "admin-login" && isAuthenticated && role === "admin") {
    return {
      route: "admin",
      path: ROUTES.ADMIN,
      redirectTo: null,
      redirectedFrom: null,
      replace: true,
    };
  }

  return {
    route: parsed.route,
    path: parsed.path,
    redirectTo: parsed.redirectTo,
    redirectedFrom: null,
    replace: false,
  };
}

export function getBrowserLocation() {
  if (typeof window === "undefined" || !window.location) {
    return { pathname: ROUTES.STAFF, search: "" };
  }
  return {
    pathname: window.location.pathname || ROUTES.STAFF,
    search: window.location.search || "",
  };
}

export function syncBrowserUrl(targetPath, replace = false) {
  if (typeof window === "undefined" || !window.history) return;
  const current = `${window.location.pathname}${window.location.search}`;
  if (current === targetPath) return;
  if (replace) {
    window.history.replaceState({}, "", targetPath);
  } else {
    window.history.pushState({}, "", targetPath);
  }
}
