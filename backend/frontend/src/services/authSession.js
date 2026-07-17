const SESSION_KEY = 'profiletrackhub_auth_session';

export function normalizeRole(role = '') {
  const normalized = String(role || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');

  if (normalized === 'superadmin' || normalized === 'super_admin') {
    return 'super_admin';
  }

  if (normalized === 'recruiter' || normalized === 'admin') {
    return 'admin';
  }

  return normalized;
}

function normalizeAdmin(admin) {
  if (!admin) {
    return null;
  }

  return {
    ...admin,
    role: normalizeRole(admin.role)
  };
}

function normalizeSession(session) {
  if (!session) {
    return null;
  }

  return {
    ...session,
    user: normalizeAdmin(session.user),
    admin: normalizeAdmin(session.admin)
  };
}

export function getSession() {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? normalizeSession(JSON.parse(raw)) : null;
  } catch (_error) {
    return null;
  }
}

export function saveSession(session) {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(normalizeSession(session)));
  window.dispatchEvent(new Event('profiletrackhub-session-updated'));
}

export function clearSession() {
  window.localStorage.removeItem(SESSION_KEY);
  window.dispatchEvent(new Event('profiletrackhub-session-updated'));
}

export function getToken() {
  return getSession()?.token || '';
}

export function getCurrentAdmin() {
  return normalizeAdmin(getSession()?.admin) || normalizeAdmin(getSession()?.user) || null;
}

export function isAuthenticated() {
  return Boolean(getToken());
}

export function getDashboardRoute(target) {
  const role = normalizeRole(typeof target === 'string' ? target : target?.role);

  if (role === 'super_admin') {
    return '/admin/dashboard';
  }

  if (role === 'admin') {
    return '/dashboard';
  }

  return '/user/dashboard';
}
