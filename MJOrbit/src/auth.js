const crypto = require('crypto');

const config = require('./config');

function signToken(user) {
  const payload = {
    userId: user.id,
    email: user.email,
    role: user.role,
    expiresAt: Date.now() + (7 * 24 * 60 * 60 * 1000)
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', config.jwtSecret)
    .update(body)
    .digest('base64url');
  return `${body}.${signature}`;
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';

  if (!token) {
    return res.status(401).json({ success: false, error: 'Authentication required' });
  }

  try {
    const [body, signature] = token.split('.');
    const expected = crypto
      .createHmac('sha256', config.jwtSecret)
      .update(body)
      .digest('base64url');

    if (!body || !signature || expected !== signature) {
      throw new Error('Invalid signature');
    }

    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload.expiresAt || payload.expiresAt < Date.now()) {
      throw new Error('Expired session');
    }

    req.auth = payload;
    return next();
  } catch (_error) {
    return res.status(401).json({ success: false, error: 'Invalid session' });
  }
}

function requireAdmin(req, res, next) {
  if (!['admin', 'super_admin'].includes(req.auth?.role)) {
    return res.status(403).json({ success: false, error: 'Admin access required' });
  }

  return next();
}

module.exports = {
  signToken,
  requireAuth,
  requireAdmin
};
