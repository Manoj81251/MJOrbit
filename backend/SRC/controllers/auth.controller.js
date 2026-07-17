const pool = require('../config/db');
const { NOTIFICATION_TYPES, createNotification } = require('../services/notification.service');
const { generatePassword, hashPassword, signToken, verifyPassword } = require('../utils/auth');
const { normalizeRole } = require('../middleware/auth');

function sanitizeAdmin(admin) {
  if (!admin) {
    return null;
  }

  return {
    id: admin.id,
    name: admin.name,
    email: admin.email || '',
    phone: admin.phone,
    role: normalizeRole(admin.role),
    status: admin.status,
    bio: admin.bio || '',
    photo_url: admin.photo_url || '',
    current_role: admin.current_role || '',
    experience: admin.experience || '',
    skills: admin.skills || '',
    preferred_location: admin.preferred_location || '',
    preferred_job_type: admin.preferred_job_type || '',
    linkedin_url: admin.linkedin_url || '',
    naukri_url: admin.naukri_url || '',
    resume_url: admin.resume_url || '',
    created_at: admin.created_at
  };
}

async function verifyAdminCredentials(admin, password) {
  if (!admin || admin.status !== 'active') {
    return false;
  }

  if (verifyPassword(password, admin.password_hash)) {
    return true;
  }

  const legacyPassword = String(admin.password || '');

  if (!legacyPassword || legacyPassword !== password) {
    return false;
  }

  const nextHash = hashPassword(password);
  await pool.query(
    `UPDATE admins
     SET password_hash = $1,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $2`,
    [nextHash, admin.id]
  );
  admin.password_hash = nextHash;
  return true;
}

exports.adminLogin = async (req, res) => {
  try {
    const phone = req.body.phone?.trim() || '';
    const email = req.body.email?.trim() || '';
    const password = req.body.password;
    const loginValue = phone || email;

    if (!loginValue || !password) {
      return res.status(400).json({
        success: false,
        message: 'Phone/email and password are required',
        error: 'Phone/email and password are required'
      });
    }

    const result = await pool.query(
      `SELECT *
       FROM admins
       WHERE phone = $1
          OR LOWER(COALESCE(email, '')) = LOWER($2)
       ORDER BY id ASC
       LIMIT 1`,
      [loginValue, loginValue]
    );
    const admin = result.rows[0];

    const isValidLogin = await verifyAdminCredentials(admin, password);

    if (!isValidLogin) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
        error: 'Invalid credentials'
      });
    }

    const token = signToken({
      adminId: admin.id,
      role: admin.role,
      phone: admin.phone
    });

    res.json({
      success: true,
      token,
      user: sanitizeAdmin(admin),
      admin: sanitizeAdmin(admin)
    });
  } catch (error) {
    console.error('adminLogin error:', error);
    res.status(500).json({
      success: false,
      message: 'Unable to login right now',
      error: 'Unable to login right now'
    });
  }
};

exports.logout = async (_req, res) => {
  res.json({ success: true });
};

exports.getSession = async (req, res) => {
  res.json({ admin: sanitizeAdmin(req.user), user: sanitizeAdmin(req.user) });
};

exports.register = async (req, res) => {
  try {
    const payload = {
      name: String(req.body.name || req.body.full_name || '').trim(),
      email: String(req.body.email || '').trim().toLowerCase(),
      phone: String(req.body.phone || '').trim(),
      password: String(req.body.password || ''),
      confirmPassword: String(req.body.confirm_password || req.body.confirmPassword || ''),
      role: normalizeRole(req.body.role || 'user'),
      skills: String(req.body.skills || '').trim(),
      experience: String(req.body.experience || '').trim(),
      preferredLocation: String(req.body.preferred_location || req.body.preferredLocation || '').trim(),
      preferredJobType: String(req.body.preferred_job_type || req.body.preferredJobType || '').trim(),
      linkedinUrl: String(req.body.linkedin_url || req.body.linkedinUrl || '').trim(),
      naukriUrl: String(req.body.naukri_url || req.body.naukriUrl || '').trim(),
      currentRole: String(req.body.current_role || req.body.currentRole || '').trim()
    };

    if (!payload.name || !payload.email || !payload.phone || !payload.password || !payload.confirmPassword || !payload.skills) {
      return res.status(400).json({ error: 'Full name, email, phone, password, confirm password, and skills are required' });
    }

    if (payload.password !== payload.confirmPassword) {
      return res.status(400).json({ error: 'Password and confirm password must match' });
    }

    if (payload.role !== 'user') {
      return res.status(403).json({ error: 'Public registration is available only for candidate/user accounts' });
    }

    const duplicate = await pool.query(
      `SELECT id
       FROM admins
       WHERE LOWER(COALESCE(email, '')) = LOWER($1)
          OR phone = $2
       LIMIT 1`,
      [payload.email, payload.phone]
    );

    if (duplicate.rows[0]) {
      return res.status(409).json({ error: 'An account with that email or phone already exists' });
    }

    const resumeUrl = req.file?.filename ? `/uploads/${req.file.filename}` : '';

    const result = await pool.query(
      `INSERT INTO admins (
        name, email, phone, password_hash, role, status, skills, experience, preferred_location,
        preferred_job_type, linkedin_url, naukri_url, resume_url, current_role
      )
      VALUES ($1,$2,$3,$4,'user','active',$5,$6,$7,$8,$9,$10,$11,$12)
      RETURNING *`,
      [
        payload.name,
        payload.email,
        payload.phone,
        hashPassword(payload.password),
        payload.skills,
        payload.experience,
        payload.preferredLocation,
        payload.preferredJobType,
        payload.linkedinUrl,
        payload.naukriUrl,
        resumeUrl,
        payload.currentRole
      ]
    );

    res.status(201).json({ success: true, admin: sanitizeAdmin(result.rows[0]) });
  } catch (error) {
    console.error('register error:', error);
    res.status(500).json({ error: 'Unable to create account right now' });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword) {
      return res.status(400).json({ error: 'Old password and new password are required' });
    }

    const result = await pool.query(`SELECT * FROM admins WHERE id = $1`, [req.user.id]);
    const admin = result.rows[0];

    if (!admin || !verifyPassword(oldPassword, admin.password_hash)) {
      return res.status(400).json({ error: 'Old password is incorrect' });
    }

    await pool.query(
      `UPDATE admins
       SET password_hash = $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [hashPassword(newPassword), req.user.id]
    );

    res.json({ success: true });
  } catch (error) {
    console.error('changePassword error:', error);
    res.status(500).json({ error: 'Unable to change password' });
  }
};

exports.requestPassword = async (req, res) => {
  try {
    const { phone } = req.body;

    if (!phone) {
      return res.status(400).json({ error: 'Phone number is required' });
    }

    const adminResult = await pool.query(
      `SELECT id, phone, status FROM admins WHERE phone = $1 AND role = 'admin'`,
      [phone.trim()]
    );

    const admin = adminResult.rows[0];

    if (!admin || admin.status !== 'active') {
      return res.status(404).json({ error: 'Active admin account not found for that phone number' });
    }

    const existingRequest = await pool.query(
      `SELECT id FROM password_requests
       WHERE admin_id = $1 AND status = 'pending'
       ORDER BY created_at DESC
       LIMIT 1`,
      [admin.id]
    );

    if (existingRequest.rows[0]) {
      return res.json({ success: true, message: 'Password request already pending' });
    }

    await pool.query(
      `INSERT INTO password_requests (admin_id, phone, status)
       VALUES ($1, $2, 'pending')`,
      [admin.id, admin.phone]
    );

    await createNotification({
      userId: admin.id,
      roleScope: 'ADMIN',
      title: 'Password request submitted',
      message: `A password reset request was submitted for ${admin.phone}.`,
      type: NOTIFICATION_TYPES.PASSWORD_REQUEST_CREATED,
      entityType: 'password_request'
    });

    res.json({ success: true, message: 'Password request sent to super admin' });
  } catch (error) {
    console.error('requestPassword error:', error);
    res.status(500).json({ error: 'Unable to submit password request' });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const nextEmail = req.body.email?.trim() || req.user.email || '';
    const nextPhone = req.body.phone?.trim() || req.user.phone || '';

    if (!req.body.name?.trim() && !req.user.name) {
      return res.status(400).json({ error: 'Full name is required' });
    }

    const duplicate = await pool.query(
      `SELECT id
       FROM admins
       WHERE id <> $1
         AND (
           LOWER(COALESCE(email, '')) = LOWER($2)
           OR phone = $3
         )
       LIMIT 1`,
      [req.user.id, nextEmail, nextPhone]
    );

    if (duplicate.rows[0]) {
      return res.status(409).json({ error: 'Another account already uses that email or phone' });
    }

    const result = await pool.query(
      `UPDATE admins
       SET name = $1,
           bio = $2,
           photo_url = $3,
           email = $4,
           phone = $5,
           skills = $6,
           experience = $7,
           preferred_location = $8,
           preferred_job_type = $9,
           linkedin_url = $10,
           naukri_url = $11,
           current_role = $12,
           resume_url = $13,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $14
       RETURNING *`,
      [
        req.body.name?.trim() || req.user.name,
        req.body.bio?.trim() || '',
        req.body.photoUrl?.trim() || req.body.photo_url?.trim() || '',
        nextEmail,
        nextPhone,
        req.body.skills?.trim() || req.user.skills || '',
        req.body.experience?.trim() || req.user.experience || '',
        req.body.preferredLocation?.trim() || req.body.preferred_location?.trim() || req.user.preferred_location || '',
        req.body.preferredJobType?.trim() || req.body.preferred_job_type?.trim() || req.user.preferred_job_type || '',
        req.body.linkedinUrl?.trim() || req.body.linkedin_url?.trim() || req.user.linkedin_url || '',
        req.body.naukriUrl?.trim() || req.body.naukri_url?.trim() || req.user.naukri_url || '',
        req.body.currentRole?.trim() || req.body.current_role?.trim() || req.user.current_role || '',
        req.file?.filename ? `/uploads/${req.file.filename}` : (req.body.resumeUrl?.trim() || req.body.resume_url?.trim() || req.user.resume_url || ''),
        req.user.id
      ]
    );

    res.json({ admin: sanitizeAdmin(result.rows[0]), user: sanitizeAdmin(result.rows[0]) });
  } catch (error) {
    console.error('updateProfile error:', error);
    res.status(500).json({ error: 'Unable to update profile' });
  }
};

exports.resetAdminPassword = async (adminId) => {
  const nextPassword = generatePassword();
  const result = await pool.query(
    `UPDATE admins
     SET password_hash = $1,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $2
     RETURNING id, name, phone, role, status, bio, photo_url, created_at`,
    [hashPassword(nextPassword), adminId]
  );

  return {
    password: nextPassword,
    admin: sanitizeAdmin(result.rows[0])
  };
};

exports.sanitizeAdmin = sanitizeAdmin;
