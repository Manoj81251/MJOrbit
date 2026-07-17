const pool = require('../config/db');
const { verifyToken } = require('../utils/auth');

function normalizeRole(role = '') {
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

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const payload = verifyToken(token);
    const result = await pool.query(
      `SELECT id, name, email, phone, role, status, bio, photo_url, created_at,
              current_role, experience, skills, preferred_location, preferred_job_type,
              linkedin_url, naukri_url, resume_url
       FROM admins
       WHERE id = $1`,
      [payload.adminId]
    );

    const admin = result.rows[0];
    const sessionRole = normalizeRole(payload?.role);

    if (!admin || admin.status !== 'active') {
      return res.status(401).json({ error: 'Session is no longer active' });
    }

    req.user = {
      ...admin,
      role: sessionRole || normalizeRole(admin.role)
    };
    next();
  } catch (_error) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const allowedRoles = roles.map((role) => normalizeRole(role));
    const currentRole = normalizeRole(req.user.role);

    if (!allowedRoles.includes(currentRole)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    next();
  };
}

module.exports = {
  requireAuth,
  requireRole,
  normalizeRole
};
