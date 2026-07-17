const express = require('express');

const { signToken, requireAuth, requireAdmin } = require('../auth');
const { pool, createPasswordHash } = require('../db');
const { sendRecruiterEmail } = require('../services/emailService');
const {
  COMPANY_CAREER_EFFECTIVE_DATE_SQL,
  TELEGRAM_PROJECT_RETENTION_DAYS,
  cleanupImportedCompanyJobs,
  cleanupOldCompanyCareerJobs,
  syncCompanySources,
  syncTelegramSources,
  getSyncLogs
} = require('../services/syncService');
const { commonCategories, getPortalAccessStatusLabel, validateImportedCompanyJob } = require('../services/companyJobCollector');
const {
  buildProfileAnalysisWithProvider,
  buildRecruiterEmailDraftWithProvider,
  countActiveAiProviders,
  listAiProviders,
  saveAiProviderConfig,
  testAiProviderConnection
} = require('../services/aiProviderService');
const {
  DISCOVERY_SCAN_FREQUENCY,
  SOURCE_TYPE_OPTIONS,
  expireWalkinDrives,
  formatDateOnly,
  mapWalkinRow,
  parseBoolean,
  sourceTypeLabel,
  syncWalkinImportSources
} = require('../services/walkinService');
const config = require('../config');

const router = express.Router();

function normalizeSkills(value) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .join(', ');
}

function canManageRecruiterContent(req) {
  return ['admin', 'super_admin', 'recruiter'].includes(req.auth?.role);
}

function requireRecruiterContentAccess(req, res, next) {
  if (!canManageRecruiterContent(req)) {
    return res.status(403).json({ success: false, error: 'Recruiter or admin access required.' });
  }
  return next();
}

function validateUrl(value) {
  if (!value) {
    return false;
  }

  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol);
  } catch (_error) {
    return false;
  }
}

function tokenizeText(text) {
  return [...new Set(
    String(text || '')
      .toLowerCase()
      .split(/[^a-z0-9+#.]+/)
      .map((value) => value.trim())
      .filter((value) => value.length > 2)
  )];
}

function computeMatch({ referenceSkills, referenceText, targetSkills, targetText }) {
  const sourceTokens = tokenizeText([referenceSkills, referenceText].filter(Boolean).join(' '));
  const targetTokens = tokenizeText([targetSkills, targetText].filter(Boolean).join(' '));
  const matchedSkills = targetTokens.filter((token) => sourceTokens.includes(token));
  const missingSkills = targetTokens.filter((token) => !sourceTokens.includes(token));
  const matchPercentage = targetTokens.length ? Math.round((matchedSkills.length / targetTokens.length) * 100) : 0;

  return {
    matchPercentage,
    matchedSkills: [...new Set(matchedSkills)],
    missingSkills: [...new Set(missingSkills)]
  };
}

function buildRecruiterEmailDraft({
  recruiterEmail,
  jdText,
  resumeText,
  currentRole,
  userName,
  phone,
  experience,
  profileSummary
}) {
  const subject = `Application for ${currentRole || 'Target Role'} Role`;
  const body = [
    'Hello Recruiter,',
    '',
    `I am ${userName || 'a candidate'} and I am interested in the ${currentRole || 'open'} role.`,
    `Experience: ${experience || 'Shared in attached resume.'}`,
    `Relevant JD alignment: ${jdText.slice(0, 240) || 'Please review my experience against the role details.'}`,
    profileSummary ? `Profile summary: ${profileSummary.slice(0, 220)}` : '',
    `Contact: ${phone || 'Available on request.'}`,
    '',
    'Regards,',
    userName || 'Candidate'
  ].filter(Boolean).join('\n');

  const followUpBody = [
    'Hello Recruiter,',
    '',
    `Following up on my application for the ${currentRole || 'target'} role.`,
    'I wanted to reaffirm my interest and availability for the next steps.',
    `You can reach me at ${phone || 'my shared contact details'}.`,
    '',
    'Regards,',
    userName || 'Candidate'
  ].join('\n');

  return {
    recruiterEmail,
    subject,
    body,
    followUpBody
  };
}

function previewTitle(text) {
  return String(text || '')
    .split(/[\n.]/)
    .map((value) => value.trim())
    .filter(Boolean)[0] || '';
}

function isVisibleIndiaCompanyJob(row = {}) {
  if (String(row.status || '').trim().toLowerCase() !== 'active') {
    return false;
  }

  return validateImportedCompanyJob(row, {
    companyName: row.company_name || '',
    sourceUrl: row.source_url || ''
  }).isValid;
}

function normalizeCompanyJobRow(row = {}) {
  return {
    ...row,
    portal_access_label: getPortalAccessStatusLabel(row.portal_access_status),
    skills_list: String(row.skills || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
  };
}

function buildLatestCompanyCareerWhereClause(tableAlias = '') {
  const prefix = tableAlias ? `${tableAlias}.` : '';
  return `${COMPANY_CAREER_EFFECTIVE_DATE_SQL.replaceAll('posted_date', `${prefix}posted_date`).replaceAll('imported_at', `${prefix}imported_at`).replaceAll('created_at', `${prefix}created_at`)} >= CURRENT_DATE - INTERVAL '14 days'`;
}

function buildLatestTelegramProjectsWhereClause(tableAlias = '') {
  const prefix = tableAlias ? `${tableAlias}.` : '';
  return `COALESCE(${prefix}posted_date, ${prefix}created_at::date) >= CURRENT_DATE - INTERVAL '${TELEGRAM_PROJECT_RETENTION_DAYS} days'`;
}

function slugifySearchValue(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildUserSearchProfile(user = {}) {
  return {
    preferred_job_role: String(user.preferred_job_role || user.current_role || '').trim(),
    current_role: String(user.current_role || '').trim(),
    skills: normalizeSkills(user.skills),
    experience: String(user.experience || '').trim(),
    preferred_location: String(user.preferred_location || '').trim(),
    current_location: String(user.current_location || '').trim(),
    work_mode: String(user.work_mode || user.preferred_job_type || '').trim(),
    expected_salary: String(user.expected_salary || '').trim(),
    notice_period: String(user.notice_period || '').trim()
  };
}

function isMatchingProfileComplete(profile = {}) {
  return Boolean(
    profile.preferred_job_role &&
    profile.skills &&
    profile.experience &&
    (profile.preferred_location || profile.current_location) &&
    profile.work_mode
  );
}

function buildMatchingKeyword(profile = {}) {
  const role = profile.preferred_job_role || profile.current_role || 'Target Role';
  const skills = String(profile.skills || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 6)
    .join(' ');
  return [role, skills].filter(Boolean).join(' ').trim();
}

function tokenizeProfileTerms(value) {
  return [...new Set(
    String(value || '')
      .toLowerCase()
      .split(/[^a-z0-9+#.]+/)
      .map((item) => item.trim())
      .filter(Boolean)
  )];
}

function computeSmartMatchPercentage(profile = {}, source = {}) {
  const roleMatch = profile.preferred_job_role ? 35 : 0;
  const profileSkills = tokenizeProfileTerms(profile.skills);
  const skillsMatch = Math.min(30, profileSkills.length * 6);
  const locationMatch = (profile.preferred_location || profile.current_location) ? 20 : 0;
  const experienceMatch = profile.experience ? 10 : 0;
  const workModeMatch = profile.work_mode ? 5 : 0;
  const sourceAdjustment = ['linkedin', 'indeed', 'naukri', 'foundit'].findIndex((item) => String(source.name || '').toLowerCase().includes(item));
  return Math.max(30, Math.min(99, roleMatch + skillsMatch + locationMatch + experienceMatch + workModeMatch - Math.max(0, sourceAdjustment)));
}

function buildExternalSearchUrl(template, { keyword, location }) {
  const normalizedKeyword = String(keyword || '').trim();
  const normalizedLocation = String(location || '').trim();
  const keywordValue = /naukri/i.test(String(template || ''))
    ? slugifySearchValue(normalizedKeyword)
    : encodeURIComponent(normalizedKeyword);
  const locationValue = /naukri/i.test(String(template || ''))
    ? slugifySearchValue(normalizedLocation)
    : encodeURIComponent(normalizedLocation);

  return String(template || '')
    .replaceAll('{keyword}', keywordValue)
    .replaceAll('{location}', locationValue);
}

function buildMatchingExternalJobs(profile = {}, sources = []) {
  const location = profile.preferred_location || profile.current_location || 'India';
  const keyword = buildMatchingKeyword(profile);

  return sources.map((source) => ({
    id: source.id,
    name: source.name,
    sourceName: source.name,
    source_name: source.name,
    matchPercentage: computeSmartMatchPercentage(profile, source),
    keyword,
    matching_keyword: keyword,
    location,
    country: source.country || 'India',
    notes: source.notes || '',
    base_url_template: source.base_url_template,
    redirectUrl: buildExternalSearchUrl(source.base_url_template, { keyword, location }),
    redirect_url: buildExternalSearchUrl(source.base_url_template, { keyword, location }),
    sourceType: 'external_redirect',
    source_type: 'external_redirect'
  }));
}

function normalizeWalkinDrivePayload(body = {}, current = {}) {
  return {
    job_id: body.job_id === undefined ? current.job_id ?? null : (body.job_id ? Number.parseInt(body.job_id, 10) : null),
    company_name: String(body.company_name ?? current.company_name ?? '').trim(),
    role_title: String(body.role_title ?? body.title ?? current.role_title ?? '').trim(),
    experience: String(body.experience ?? current.experience ?? '').trim(),
    eligibility: String(body.eligibility ?? current.eligibility ?? '').trim(),
    walkin_date: String(body.walkin_date ?? current.walkin_date ?? '').trim(),
    reporting_time: String(body.reporting_time ?? current.reporting_time ?? '').trim(),
    venue: String(body.venue ?? current.venue ?? '').trim(),
    city: String(body.city ?? current.city ?? '').trim(),
    contact_person: String(body.contact_person ?? current.contact_person ?? '').trim(),
    registration_required: body.registration_required === undefined
      ? parseBoolean(current.registration_required)
      : parseBoolean(body.registration_required),
    official_source_url: String(body.official_source_url ?? current.official_source_url ?? '').trim(),
    documents_required: String(body.documents_required ?? current.documents_required ?? '').trim(),
    instructions: String(body.instructions ?? current.instructions ?? '').trim(),
    source_type: String(body.source_type ?? current.source_type ?? 'recruiter').trim() || 'recruiter',
    source_name: String(body.source_name ?? current.source_name ?? '').trim(),
    status: String(body.status ?? current.status ?? 'pending').trim() || 'pending',
    is_verified: body.is_verified === undefined ? parseBoolean(current.is_verified) : parseBoolean(body.is_verified)
  };
}

function walkinWhereClause(status = '') {
  if (status === 'all') {
    return { clause: '', params: [] };
  }
  if (status === 'active') {
    return { clause: `WHERE status = 'approved'`, params: [] };
  }
  return { clause: 'WHERE status = $1', params: [status || 'pending'] };
}

function buildCompanyJobPayload(body = {}, current = {}) {
  const postedDateValue = body.posted_date ?? current.posted_date ?? null;
  const expiryDateValue = body.expiry_date ?? current.expiry_date ?? null;
  return {
    company_name: String(body.company_name ?? current.company_name ?? '').trim(),
    job_title: String(body.job_title ?? current.job_title ?? '').trim(),
    location: String(body.location ?? current.location ?? '').trim(),
    career_category: String(body.career_category ?? current.career_category ?? '').trim(),
    career_sub_category: String(body.career_sub_category ?? current.career_sub_category ?? '').trim(),
    employment_type: String(body.employment_type ?? current.employment_type ?? 'Full Time').trim(),
    experience_level: String(body.experience_level ?? current.experience_level ?? '').trim(),
    job_location: String(body.job_location ?? current.job_location ?? body.location ?? current.location ?? '').trim(),
    country: String(body.country ?? current.country ?? 'India').trim() || 'India',
    experience: String(body.experience ?? current.experience ?? '').trim(),
    skills: normalizeSkills(body.skills ?? current.skills ?? ''),
    job_description: String(body.job_description ?? current.job_description ?? '').trim(),
    apply_url: String(body.apply_url ?? current.apply_url ?? '').trim(),
    source_url: String(body.source_url ?? current.source_url ?? '').trim(),
    company_logo: String(body.company_logo ?? current.company_logo ?? '').trim(),
    source_company: String(body.source_company ?? current.source_company ?? body.company_name ?? current.company_name ?? '').trim(),
    source_portal: String(body.source_portal ?? current.source_portal ?? body.company_name ?? current.company_name ?? '').trim(),
    portal_access_status: String(body.portal_access_status ?? current.portal_access_status ?? '').trim(),
    job_type: String(body.job_type ?? current.job_type ?? 'Full Time').trim(),
    work_mode: String(body.work_mode ?? current.work_mode ?? '').trim(),
    job_status: String(body.job_status ?? current.job_status ?? 'Active').trim() || 'Active',
    posted_date: postedDateValue ? postedDateValue : null,
    expiry_date: expiryDateValue ? expiryDateValue : null,
    is_india_job: body.is_india_job === false || body.is_india_job === 'false' ? false : (body.is_india_job ?? current.is_india_job ?? true),
    is_valid_job: body.is_valid_job === false || body.is_valid_job === 'false' ? false : (body.is_valid_job ?? current.is_valid_job ?? true),
    status: String(body.status ?? current.status ?? 'active').trim() || 'active'
  };
}

async function getCompanyJobFilterOptions() {
  const result = await pool.query(`
    SELECT company_name, career_category, career_sub_category, location, experience_level, work_mode
    FROM mjorbit.company_jobs
    WHERE status = 'active'
      AND ${buildLatestCompanyCareerWhereClause()}
  `);

  const visibleRows = result.rows.filter(isVisibleIndiaCompanyJob);
  const uniqueSorted = (values) => [...new Set(values.map((item) => String(item || '').trim()).filter(Boolean))].sort((left, right) => left.localeCompare(right));

  return {
    companies: uniqueSorted(visibleRows.map((row) => row.company_name)),
    categories: uniqueSorted([...commonCategories, ...visibleRows.map((row) => row.career_category)]),
    subCategories: uniqueSorted(visibleRows.map((row) => row.career_sub_category)),
    locations: uniqueSorted(visibleRows.map((row) => row.location)),
    experienceLevels: uniqueSorted(visibleRows.map((row) => row.experience_level)),
    workModes: uniqueSorted(visibleRows.map((row) => row.work_mode))
  };
}

async function ensureCompanyJobsImported() {
  await cleanupImportedCompanyJobs();
  await cleanupOldCompanyCareerJobs({ cleanupType: 'auto' });
  const existing = await pool.query(`
    SELECT COUNT(*)::int AS total
    FROM mjorbit.company_jobs
    WHERE status = 'active'
      AND ${buildLatestCompanyCareerWhereClause()}
  `);
  if ((existing.rows[0]?.total || 0) > 0) {
    return;
  }

  await syncCompanySources();
}

async function ensureTelegramProjectsImported() {
  const existing = await pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.freelance_projects WHERE status = 'published'`);
  if ((existing.rows[0]?.total || 0) > 0) {
    return;
  }

  await syncTelegramSources();
}

router.post('/auth/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  const result = await pool.query('SELECT * FROM mjorbit.users WHERE LOWER(email) = LOWER($1) LIMIT 1', [email]);
  const user = result.rows[0];

  if (!user || createPasswordHash(password) !== user.password_hash) {
    return res.status(401).json({ success: false, error: 'Invalid email or password' });
  }

  return res.json({
    success: true,
    token: signToken(user),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone || '',
      bio: user.bio || '',
      current_role: user.current_role || '',
      preferred_job_role: user.preferred_job_role || '',
      experience: user.experience || '',
      skills: user.skills || '',
      preferred_location: user.preferred_location || '',
      current_location: user.current_location || '',
      work_mode: user.work_mode || '',
      expected_salary: user.expected_salary || '',
      notice_period: user.notice_period || '',
      preferred_job_type: user.preferred_job_type || '',
      linkedin_url: user.linkedin_url || '',
      naukri_url: user.naukri_url || '',
      resume_url: user.resume_url || '',
      avatar_url: user.avatar_url || ''
    }
  });
});

router.post('/auth/register', async (req, res) => {
  const payload = {
    name: String(req.body.name || '').trim(),
    email: String(req.body.email || '').trim().toLowerCase(),
    password: String(req.body.password || ''),
    confirmPassword: String(req.body.confirm_password || req.body.confirmPassword || ''),
    phone: String(req.body.phone || '').trim(),
    role: String(req.body.role || 'candidate').trim() || 'candidate',
    currentRole: String(req.body.current_role || req.body.currentRole || '').trim(),
    preferredJobRole: String(req.body.preferred_job_role || req.body.preferredJobRole || req.body.current_role || req.body.currentRole || '').trim(),
    experience: String(req.body.experience || '').trim(),
    skills: normalizeSkills(req.body.skills),
    preferredLocation: String(req.body.preferred_location || req.body.preferredLocation || '').trim(),
    currentLocation: String(req.body.current_location || req.body.currentLocation || '').trim(),
    workMode: String(req.body.work_mode || req.body.workMode || '').trim(),
    expectedSalary: String(req.body.expected_salary || req.body.expectedSalary || '').trim(),
    noticePeriod: String(req.body.notice_period || req.body.noticePeriod || '').trim(),
    preferredJobType: String(req.body.preferred_job_type || req.body.preferredJobType || '').trim(),
    linkedinUrl: String(req.body.linkedin_url || req.body.linkedinUrl || '').trim(),
    naukriUrl: String(req.body.naukri_url || req.body.naukriUrl || '').trim(),
    resumeUrl: String(req.body.resume_url || req.body.resumeUrl || '').trim(),
    avatarUrl: String(req.body.avatar_url || req.body.avatarUrl || '').trim(),
    bio: String(req.body.bio || '').trim()
  };

  if (!payload.name || !payload.email || !payload.phone || !payload.password || !payload.skills) {
    return res.status(400).json({ success: false, error: 'Name, email, phone, password, and skills are required.' });
  }

  if (payload.password !== payload.confirmPassword) {
    return res.status(400).json({ success: false, error: 'Password and confirm password must match.' });
  }

  const existing = await pool.query('SELECT id FROM mjorbit.users WHERE LOWER(email) = LOWER($1) LIMIT 1', [payload.email]);
  if (existing.rows[0]) {
    return res.status(409).json({ success: false, error: 'An account with this email already exists.' });
  }

  const result = await pool.query(
    `
      INSERT INTO mjorbit.users (
        name, email, password_hash, role, phone, bio, "current_role", preferred_job_role, experience, skills,
        preferred_location, current_location, work_mode, expected_salary, notice_period,
        preferred_job_type, linkedin_url, naukri_url, resume_url, avatar_url
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
      RETURNING id, name, email, role, phone, bio, "current_role", preferred_job_role, experience, skills,
                preferred_location, current_location, work_mode, expected_salary, notice_period,
                preferred_job_type, linkedin_url, naukri_url, resume_url, avatar_url
    `,
    [
      payload.name,
      payload.email,
      createPasswordHash(payload.password),
      payload.role,
      payload.phone,
      payload.bio,
      payload.currentRole,
      payload.preferredJobRole,
      payload.experience,
      payload.skills,
      payload.preferredLocation,
      payload.currentLocation,
      payload.workMode,
      payload.expectedSalary,
      payload.noticePeriod,
      payload.preferredJobType,
      payload.linkedinUrl,
      payload.naukriUrl,
      payload.resumeUrl,
      payload.avatarUrl
    ]
  );

  const user = result.rows[0];
  return res.status(201).json({
    success: true,
    token: signToken(user),
    user
  });
});

router.get('/auth/me', requireAuth, async (req, res) => {
  const result = await pool.query(
    `SELECT id, name, email, role, phone, bio, "current_role", preferred_job_role, experience, skills,
            preferred_location, current_location, work_mode, expected_salary, notice_period,
            preferred_job_type, linkedin_url, naukri_url, resume_url, avatar_url
     FROM mjorbit.users WHERE id = $1`,
    [req.auth.userId]
  );
  res.json({ success: true, user: result.rows[0] });
});

router.get('/dashboard', requireAuth, async (req, res) => {
  await ensureCompanyJobsImported();
  const [recruiterJobs, companyJobs, freelanceProjects, savedJobs, myApplications, walkinDrives] = await Promise.all([
    pool.query('SELECT COUNT(*)::int AS total FROM mjorbit.recruiter_jobs', []),
    pool.query(`SELECT * FROM mjorbit.company_jobs WHERE status = $1 AND ${buildLatestCompanyCareerWhereClause()}`, ['active']),
    pool.query('SELECT COUNT(*)::int AS total FROM mjorbit.freelance_projects WHERE status = $1', ['published']),
    pool.query('SELECT COUNT(*)::int AS total FROM mjorbit.saved_jobs WHERE user_id = $1', [req.auth.userId]),
    pool.query('SELECT COUNT(*)::int AS total FROM mjorbit.job_tracking WHERE user_id = $1 AND status <> $2', [req.auth.userId, 'saved']),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.walkin_drives WHERE status = 'approved' AND is_verified = true AND walkin_date >= CURRENT_DATE`)
  ]);

  res.json({
    success: true,
    title: config.appName,
    counts: {
      recruiterJobs: recruiterJobs.rows[0].total,
      companyJobs: companyJobs.rows.filter(isVisibleIndiaCompanyJob).length,
      freelanceProjects: freelanceProjects.rows[0].total,
      walkinDrives: walkinDrives.rows[0].total,
      savedJobs: savedJobs.rows[0].total,
      myApplications: myApplications.rows[0].total
    }
  });
});

router.post('/recruiter/walkin-drives', requireAuth, requireRecruiterContentAccess, async (req, res) => {
  const payload = normalizeWalkinDrivePayload(req.body, {
    source_type: 'recruiter',
    status: 'pending',
    source_name: req.body.source_name || 'Recruiter Submission'
  });

  if (!payload.company_name || !payload.role_title || !payload.walkin_date || !payload.city || !payload.official_source_url) {
    return res.status(400).json({ success: false, error: 'Company, role, date, city, and official source URL are required.' });
  }

  const result = await pool.query(
    `
      INSERT INTO mjorbit.walkin_drives (
        job_id, company_name, role_title, experience, eligibility, walkin_date, reporting_time, venue, city,
        contact_person, registration_required, official_source_url, documents_required, instructions,
        source_type, source_name, status, is_verified, created_by
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'pending',false,$17)
      RETURNING *
    `,
    [
      payload.job_id,
      payload.company_name,
      payload.role_title,
      payload.experience,
      payload.eligibility,
      payload.walkin_date,
      payload.reporting_time || null,
      payload.venue,
      payload.city,
      payload.contact_person,
      payload.registration_required,
      payload.official_source_url,
      payload.documents_required,
      payload.instructions,
      payload.source_type,
      payload.source_name || 'Recruiter Submission',
      req.auth.userId
    ]
  );

  res.status(201).json({ success: true, data: mapWalkinRow(result.rows[0]) });
});

router.put('/recruiter/walkin-drives/:id', requireAuth, requireRecruiterContentAccess, async (req, res) => {
  const existing = await pool.query(`SELECT * FROM mjorbit.walkin_drives WHERE id = $1 LIMIT 1`, [Number.parseInt(req.params.id, 10)]);
  const current = existing.rows[0];
  if (!current) {
    return res.status(404).json({ success: false, error: 'Walk-in drive not found.' });
  }
  if (!['pending', 'rejected'].includes(String(current.status || '').toLowerCase()) && !['admin', 'super_admin'].includes(req.auth?.role)) {
    return res.status(403).json({ success: false, error: 'Only pending or rejected walk-in drives can be edited.' });
  }
  if (!['admin', 'super_admin'].includes(req.auth?.role) && Number(current.created_by) !== Number(req.auth.userId)) {
    return res.status(403).json({ success: false, error: 'You can edit only your own walk-in drive submissions.' });
  }

  const payload = normalizeWalkinDrivePayload(req.body, current);
  const result = await pool.query(
    `
      UPDATE mjorbit.walkin_drives
      SET job_id = $1,
          company_name = $2,
          role_title = $3,
          experience = $4,
          eligibility = $5,
          walkin_date = $6,
          reporting_time = $7,
          venue = $8,
          city = $9,
          contact_person = $10,
          registration_required = $11,
          official_source_url = $12,
          documents_required = $13,
          instructions = $14,
          source_name = $15,
          status = $16,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $17
      RETURNING *
    `,
    [
      payload.job_id,
      payload.company_name,
      payload.role_title,
      payload.experience,
      payload.eligibility,
      payload.walkin_date,
      payload.reporting_time || null,
      payload.venue,
      payload.city,
      payload.contact_person,
      payload.registration_required,
      payload.official_source_url,
      payload.documents_required,
      payload.instructions,
      payload.source_name || current.source_name || 'Recruiter Submission',
      ['admin', 'super_admin'].includes(req.auth?.role) ? payload.status : 'pending',
      current.id
    ]
  );
  res.json({ success: true, data: mapWalkinRow(result.rows[0]) });
});

router.get('/recruiter-jobs', requireAuth, async (_req, res) => {
  const result = await pool.query('SELECT * FROM mjorbit.recruiter_jobs ORDER BY updated_at DESC, id DESC');
  res.json({ success: true, data: result.rows });
});

router.post('/recruiter-jobs', requireAuth, requireAdmin, async (req, res) => {
  const result = await pool.query(
    `
      INSERT INTO mjorbit.recruiter_jobs (title, company_name, location, experience, job_type, skills, description, created_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING *
    `,
    [
      String(req.body.title || '').trim(),
      String(req.body.company_name || '').trim(),
      String(req.body.location || '').trim(),
      String(req.body.experience || '').trim(),
      String(req.body.job_type || 'Full Time').trim(),
      normalizeSkills(req.body.skills),
      String(req.body.description || '').trim(),
      req.auth.userId
    ]
  );
  res.status(201).json({ success: true, data: result.rows[0] });
});

router.put('/recruiter-jobs/:id', requireAuth, requireAdmin, async (req, res) => {
  const result = await pool.query(
    `
      UPDATE mjorbit.recruiter_jobs
      SET title = $1,
          company_name = $2,
          location = $3,
          experience = $4,
          job_type = $5,
          skills = $6,
          description = $7,
          status = $8,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $9
      RETURNING *
    `,
    [
      String(req.body.title || '').trim(),
      String(req.body.company_name || '').trim(),
      String(req.body.location || '').trim(),
      String(req.body.experience || '').trim(),
      String(req.body.job_type || 'Full Time').trim(),
      normalizeSkills(req.body.skills),
      String(req.body.description || '').trim(),
      String(req.body.status || 'active').trim(),
      Number.parseInt(req.params.id, 10)
    ]
  );
  res.json({ success: true, data: result.rows[0] });
});

router.delete('/recruiter-jobs/:id', requireAuth, requireAdmin, async (req, res) => {
  await pool.query('DELETE FROM mjorbit.recruiter_jobs WHERE id = $1', [Number.parseInt(req.params.id, 10)]);
  res.json({ success: true });
});

router.get('/company-jobs', requireAuth, async (req, res) => {
  await ensureCompanyJobsImported();
  const q = `%${String(req.query.q || req.query.company || '').trim()}%`;
  const location = `%${String(req.query.location || '').trim()}%`;
  const workMode = `%${String(req.query.work_mode || '').trim()}%`;
  const category = `%${String(req.query.category || req.query.career_category || '').trim()}%`;
  const subCategory = `%${String(req.query.sub_category || req.query.career_sub_category || '').trim()}%`;
  const experience = `%${String(req.query.experience || req.query.experience_level || '').trim()}%`;
  const result = await pool.query(
    `
      SELECT *
      FROM mjorbit.company_jobs
      WHERE status = 'active'
        AND ${buildLatestCompanyCareerWhereClause()}
        AND (
          $1 = '%%'
          OR company_name ILIKE $1
          OR job_title ILIKE $1
          OR location ILIKE $1
          OR skills ILIKE $1
        )
        AND ($2 = '%%' OR location ILIKE $2)
        AND ($3 = '%%' OR work_mode ILIKE $3)
        AND ($4 = '%%' OR career_category ILIKE $4)
        AND ($5 = '%%' OR career_sub_category ILIKE $5)
        AND ($6 = '%%' OR experience ILIKE $6 OR experience_level ILIKE $6)
      ORDER BY COALESCE(posted_date, imported_at::date, created_at::date, CURRENT_DATE) DESC, updated_at DESC
    `,
    [q, location, workMode, category, subCategory, experience]
  );
  const visibleJobs = result.rows.filter(isVisibleIndiaCompanyJob).map(normalizeCompanyJobRow);
  console.log(`[Company Jobs API] scope=private | dbRows=${result.rows.length} | jobsReturnedToFrontend=${visibleJobs.length}`);
  res.json({ success: true, data: visibleJobs, summary: { dbRows: result.rows.length, jobsReturnedToFrontend: visibleJobs.length } });
});

router.get('/company-jobs/filter-options', requireAuth, async (_req, res) => {
  await ensureCompanyJobsImported();
  res.json({ success: true, data: await getCompanyJobFilterOptions() });
});

router.post('/company-jobs', requireAuth, requireAdmin, async (req, res) => {
  const payload = buildCompanyJobPayload(req.body);
  if (!validateUrl(payload.apply_url)) {
    return res.status(400).json({ success: false, error: 'Valid apply_url is required' });
  }

  const validation = validateImportedCompanyJob(payload, {
    companyName: payload.company_name,
    sourceUrl: payload.source_url
  });
  if (!validation.isValid) {
    return res.status(400).json({ success: false, error: 'Only valid public India jobs can be saved.' });
  }
  const job = buildCompanyJobPayload(validation.normalizedJob, payload);

  const result = await pool.query(
    `
      INSERT INTO mjorbit.company_jobs (
        company_name, job_title, location, career_category, career_sub_category, employment_type,
        experience_level, job_location, country, experience, skills, job_description,
        apply_url, source_url, company_logo, source_company, source_portal, source_type, portal_access_status,
        job_type, work_mode, job_status, posted_date, expiry_date, imported_at, is_india_job, is_valid_job, status
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,CURRENT_TIMESTAMP,$26,$27,$28)
      RETURNING *
    `,
    [
      job.company_name,
      job.job_title,
      job.location,
      job.career_category,
      job.career_sub_category,
      job.employment_type,
      job.experience_level,
      job.job_location,
      job.country,
      job.experience,
      job.skills,
      job.job_description,
      job.apply_url,
      job.source_url,
      job.company_logo,
      job.source_company,
      job.source_portal,
      'admin_manual',
      job.portal_access_status,
      job.job_type,
      job.work_mode,
      job.job_status,
      job.posted_date,
      job.expiry_date,
      job.is_india_job,
      job.is_valid_job,
      job.status
    ]
  );
  res.status(201).json({ success: true, data: normalizeCompanyJobRow(result.rows[0]) });
});

router.put('/company-jobs/:id', requireAuth, requireAdmin, async (req, res) => {
  const current = await pool.query(`SELECT * FROM mjorbit.company_jobs WHERE id = $1 LIMIT 1`, [Number.parseInt(req.params.id, 10)]);
  if (!current.rows[0]) {
    return res.status(404).json({ success: false, error: 'Company job not found' });
  }
  const payload = buildCompanyJobPayload(req.body, current.rows[0]);
  const validation = validateImportedCompanyJob(payload, {
    companyName: payload.company_name,
    sourceUrl: payload.source_url
  });
  if (!validation.isValid) {
    return res.status(400).json({ success: false, error: 'Only valid public India jobs can be saved.' });
  }
  const job = buildCompanyJobPayload(validation.normalizedJob, payload);
  const result = await pool.query(
    `
      UPDATE mjorbit.company_jobs
      SET company_name = $1,
          job_title = $2,
          location = $3,
          career_category = $4,
          career_sub_category = $5,
          employment_type = $6,
          experience_level = $7,
          job_location = $8,
          country = $9,
          experience = $10,
          skills = $11,
          job_description = $12,
          apply_url = $13,
          source_url = $14,
          company_logo = $15,
          source_company = $16,
          source_portal = $17,
          source_type = $18,
          portal_access_status = $19,
          job_type = $20,
          work_mode = $21,
          job_status = $22,
          posted_date = $23,
          expiry_date = $24,
          is_india_job = $25,
          is_valid_job = $26,
          status = $27,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $28
      RETURNING *
    `,
    [
      job.company_name,
      job.job_title,
      job.location,
      job.career_category,
      job.career_sub_category,
      job.employment_type,
      job.experience_level,
      job.job_location,
      job.country,
      job.experience,
      job.skills,
      job.job_description,
      job.apply_url,
      job.source_url,
      job.company_logo,
      job.source_company,
      job.source_portal,
      current.rows[0].source_type || 'admin_manual',
      job.portal_access_status,
      job.job_type,
      job.work_mode,
      job.job_status,
      job.posted_date,
      job.expiry_date,
      job.is_india_job,
      job.is_valid_job,
      job.status,
      Number.parseInt(req.params.id, 10)
    ]
  );
  res.json({ success: true, data: normalizeCompanyJobRow(result.rows[0]) });
});

router.delete('/company-jobs/:id', requireAuth, requireAdmin, async (req, res) => {
  await pool.query('DELETE FROM mjorbit.company_jobs WHERE id = $1', [Number.parseInt(req.params.id, 10)]);
  res.json({ success: true });
});

router.delete('/admin/company-careers/cleanup-old-jobs', requireAuth, requireAdmin, async (req, res) => {
  const result = await cleanupOldCompanyCareerJobs({
    cleanupType: 'manual',
    createdBy: req.auth?.userId || null
  });
  res.json({
    success: true,
    message: result.message,
    data: {
      deletedCount: result.deletedCount,
      cleanupType: result.cleanupType
    }
  });
});

router.get('/freelance-projects', requireAuth, async (req, res) => {
  await ensureTelegramProjectsImported();
  const q = `%${String(req.query.q || '').trim()}%`;
  const sourceType = `%${String(req.query.source_type || '').trim()}%`;
  const result = await pool.query(
    `
      SELECT *
      FROM mjorbit.freelance_projects
      WHERE status = 'published'
        AND ${buildLatestTelegramProjectsWhereClause()}
        AND (
        $1 = '%%'
        OR project_title ILIKE $1
        OR description ILIKE $1
        OR skills ILIKE $1
      )
        AND ($2 = '%%' OR source_type ILIKE $2)
      ORDER BY COALESCE(posted_date, CURRENT_DATE) DESC, updated_at DESC
    `,
    [q, sourceType]
  );
  
  // Add computed fields for frontend display
  const projects = result.rows.map((project) => ({
    ...project,
    display_source_name: project.source_name || (project.source_type === 'telegram' ? 'Telegram' : 'Manual'),
    display_channel_name: project.source_name || '',
    source_badge: project.source_type === 'telegram' ? 'Telegram' : project.source_name || 'Manual',
    source_channel: project.source_name || '',
    original_message_url: project.original_message_url || project.source_link || ''
  }));
  
  res.json({ success: true, data: projects });
});

router.post('/freelance-projects', requireAuth, requireAdmin, async (req, res) => {
  const result = await pool.query(
    `
      INSERT INTO mjorbit.freelance_projects (
        project_title, description, budget, currency, skills, source_type,
        source_name, source_link, contact_link, work_mode, duration, posted_date, status
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
      RETURNING *
    `,
    [
      String(req.body.project_title || '').trim(),
      String(req.body.description || '').trim(),
      req.body.budget ? Number.parseFloat(req.body.budget) : null,
      String(req.body.currency || 'INR').trim(),
      normalizeSkills(req.body.skills),
      String(req.body.source_type || 'manual').trim(),
      String(req.body.source_name || '').trim(),
      String(req.body.source_link || '').trim(),
      String(req.body.contact_link || '').trim(),
      String(req.body.work_mode || '').trim(),
      String(req.body.duration || '').trim(),
      req.body.posted_date || null,
      String(req.body.status || 'published').trim()
    ]
  );
  res.status(201).json({ success: true, data: result.rows[0] });
});

router.put('/freelance-projects/:id', requireAuth, requireAdmin, async (req, res) => {
  const result = await pool.query(
    `
      UPDATE mjorbit.freelance_projects
      SET project_title = $1,
          description = $2,
          budget = $3,
          currency = $4,
          skills = $5,
          source_type = $6,
          source_name = $7,
          source_link = $8,
          contact_link = $9,
          work_mode = $10,
          duration = $11,
          posted_date = $12,
          status = $13,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $14
      RETURNING *
    `,
    [
      String(req.body.project_title || '').trim(),
      String(req.body.description || '').trim(),
      req.body.budget ? Number.parseFloat(req.body.budget) : null,
      String(req.body.currency || 'INR').trim(),
      normalizeSkills(req.body.skills),
      String(req.body.source_type || 'manual').trim(),
      String(req.body.source_name || '').trim(),
      String(req.body.source_link || '').trim(),
      String(req.body.contact_link || '').trim(),
      String(req.body.work_mode || '').trim(),
      String(req.body.duration || '').trim(),
      req.body.posted_date || null,
      String(req.body.status || 'published').trim(),
      Number.parseInt(req.params.id, 10)
    ]
  );
  res.json({ success: true, data: result.rows[0] });
});

router.delete('/freelance-projects/:id', requireAuth, requireAdmin, async (req, res) => {
  await pool.query('DELETE FROM mjorbit.freelance_projects WHERE id = $1', [Number.parseInt(req.params.id, 10)]);
  res.json({ success: true });
});

router.post('/saved-jobs/toggle', requireAuth, async (req, res) => {
  const userId = req.auth.userId;
  const jobType = String(req.body.job_type || '').trim();
  const jobId = Number.parseInt(req.body.job_id, 10);

  const existing = await pool.query(
    'SELECT id FROM mjorbit.saved_jobs WHERE user_id = $1 AND job_type = $2 AND job_id = $3',
    [userId, jobType, jobId]
  );

  if (existing.rows[0]) {
    await pool.query('DELETE FROM mjorbit.saved_jobs WHERE id = $1', [existing.rows[0].id]);
    return res.json({ success: true, saved: false });
  }

  await pool.query(
    'INSERT INTO mjorbit.saved_jobs (user_id, job_type, job_id) VALUES ($1, $2, $3)',
    [userId, jobType, jobId]
  );
  res.json({ success: true, saved: true });
});

router.get('/saved-jobs', requireAuth, async (req, res) => {
  const result = await pool.query('SELECT * FROM mjorbit.saved_jobs WHERE user_id = $1 ORDER BY created_at DESC', [req.auth.userId]);
  res.json({ success: true, data: result.rows });
});

router.post('/job-tracking/mark-applied', requireAuth, async (req, res) => {
  const userId = req.auth.userId;
  const jobType = String(req.body.job_type || '').trim();
  const jobId = Number.parseInt(req.body.job_id, 10);

  const result = await pool.query(
    `
      INSERT INTO mjorbit.job_tracking (user_id, job_type, job_id, status, applied_date)
      VALUES ($1,$2,$3,'applied',CURRENT_TIMESTAMP)
      ON CONFLICT (user_id, job_type, job_id)
      DO UPDATE SET status = 'applied', applied_date = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `,
    [userId, jobType, jobId]
  );

  res.json({ success: true, data: result.rows[0] });
});

router.get('/my-applications', requireAuth, async (req, res) => {
  const result = await pool.query('SELECT * FROM mjorbit.job_tracking WHERE user_id = $1 ORDER BY updated_at DESC, created_at DESC', [req.auth.userId]);
  res.json({ success: true, data: result.rows });
});

router.post('/freelance-proposals', requireAuth, async (req, res) => {
  const result = await pool.query(
    `
      INSERT INTO mjorbit.freelance_proposals (project_id, user_id, proposal_text, expected_budget, delivery_time)
      VALUES ($1,$2,$3,$4,$5)
      RETURNING *
    `,
    [
      Number.parseInt(req.body.project_id, 10),
      req.auth.userId,
      String(req.body.proposal_text || '').trim(),
      req.body.expected_budget ? Number.parseFloat(req.body.expected_budget) : null,
      String(req.body.delivery_time || '').trim()
    ]
  );
  res.status(201).json({ success: true, data: result.rows[0] });
});

router.post('/profile-optimizer/run', requireAuth, async (req, res) => {
  const resumeText = String(req.body.resume_text || '').trim();
  const jdText = String(req.body.jd_text || '').trim();
  const linkedinText = String(req.body.linkedin_text || '').trim();
  const naukriText = String(req.body.naukri_text || '').trim();

  const analysis = await buildProfileAnalysisWithProvider({ resumeText, jdText, linkedinText, naukriText });
  const result = await pool.query(
    `
      INSERT INTO mjorbit.profile_optimizer_runs (
        user_id, resume_text, jd_text, linkedin_text, naukri_text, ats_score,
        matched_skills, missing_skills, resume_suggestions, linkedin_suggestions, naukri_suggestions
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      RETURNING *
    `,
    [
      req.auth.userId,
      resumeText,
      jdText,
      linkedinText,
      naukriText,
      analysis.atsScore,
      analysis.matchedSkills.join(', '),
      analysis.missingSkills.join(', '),
      analysis.resumeSuggestions,
      analysis.linkedinSuggestions,
      analysis.naukriSuggestions
    ]
  );
  res.status(201).json({ success: true, data: result.rows[0] });
});

router.get('/profile-optimizer', requireAuth, async (req, res) => {
  const result = await pool.query(
    'SELECT * FROM mjorbit.profile_optimizer_runs WHERE user_id = $1 ORDER BY created_at DESC',
    [req.auth.userId]
  );
  res.json({ success: true, data: result.rows });
});

router.post('/recruiter-email/generate', requireAuth, async (req, res) => {
  const draft = await buildRecruiterEmailDraftWithProvider({
    recruiterEmail: String(req.body.recruiter_email || '').trim(),
    jdText: String(req.body.jd_text || '').trim(),
    resumeText: String(req.body.resume_text || '').trim(),
    currentRole: String(req.body.current_role || '').trim(),
    userName: String(req.body.user_name || '').trim(),
    phone: String(req.body.phone || '').trim(),
    experience: String(req.body.experience || '').trim(),
    profileSummary: String(req.body.profile_summary || '').trim()
  });

  const delivery = await sendRecruiterEmail({ recruiterEmail: draft.recruiterEmail, subject: draft.subject, body: draft.body });
  const result = await pool.query(
    `
      INSERT INTO mjorbit.recruiter_emails (user_id, recruiter_email, subject, body, jd_text, resume_text, status, sent_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING *
    `,
    [
      req.auth.userId,
      draft.recruiterEmail,
      draft.subject,
      draft.body,
      String(req.body.jd_text || '').trim(),
      String(req.body.resume_text || '').trim(),
      delivery.status,
      delivery.sentAt
    ]
  );

  res.status(201).json({
    success: true,
    data: result.rows[0],
    preview: { subject: draft.subject, body: draft.body },
    transport: delivery,
    ai: {
      provider: draft.ai_provider,
      used_fallback: draft.used_fallback
    }
  });
});

router.get('/recruiter-email/history', requireAuth, async (req, res) => {
  const result = await pool.query(
    'SELECT * FROM mjorbit.recruiter_emails WHERE user_id = $1 ORDER BY created_at DESC',
    [req.auth.userId]
  );
  res.json({ success: true, data: result.rows });
});

router.get('/notifications', requireAuth, async (req, res) => {
  const result = await pool.query('SELECT * FROM mjorbit.notifications WHERE user_id = $1 ORDER BY created_at DESC', [req.auth.userId]);
  res.json({ success: true, data: result.rows });
});

router.get('/help-center', requireAuth, async (req, res) => {
  const result = await pool.query('SELECT * FROM mjorbit.help_requests WHERE user_id = $1 ORDER BY created_at DESC', [req.auth.userId]);
  res.json({ success: true, data: result.rows });
});

router.post('/help-center', requireAuth, async (req, res) => {
  const result = await pool.query(
    'INSERT INTO mjorbit.help_requests (user_id, subject, message) VALUES ($1, $2, $3) RETURNING *',
    [req.auth.userId, String(req.body.subject || '').trim(), String(req.body.message || '').trim()]
  );
  res.status(201).json({ success: true, data: result.rows[0] });
});

router.get('/profile', requireAuth, async (req, res) => {
  const result = await pool.query(
    `SELECT id, name, email, role, phone, bio, "current_role", preferred_job_role, experience, skills,
            preferred_location, current_location, work_mode, expected_salary, notice_period,
            preferred_job_type, linkedin_url, naukri_url, resume_url, avatar_url
     FROM mjorbit.users WHERE id = $1`,
    [req.auth.userId]
  );
  res.json({ success: true, data: result.rows[0] });
});

router.put('/profile', requireAuth, async (req, res) => {
  const result = await pool.query(
    `
      UPDATE mjorbit.users
      SET name = $1,
          phone = $2,
          bio = $3,
          "current_role" = $4,
          preferred_job_role = $5,
          experience = $6,
          skills = $7,
          preferred_location = $8,
          current_location = $9,
          work_mode = $10,
          expected_salary = $11,
          notice_period = $12,
          preferred_job_type = $13,
          linkedin_url = $14,
          naukri_url = $15,
          resume_url = $16,
          avatar_url = $17,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $18
      RETURNING id, name, email, role, phone, bio, "current_role", preferred_job_role, experience, skills,
                preferred_location, current_location, work_mode, expected_salary, notice_period,
                preferred_job_type, linkedin_url, naukri_url, resume_url, avatar_url
    `,
    [
      String(req.body.name || '').trim(),
      String(req.body.phone || '').trim(),
      String(req.body.bio || '').trim(),
      String(req.body.current_role || req.body.currentRole || '').trim(),
      String(req.body.preferred_job_role || req.body.preferredJobRole || req.body.current_role || req.body.currentRole || '').trim(),
      String(req.body.experience || '').trim(),
      normalizeSkills(req.body.skills),
      String(req.body.preferred_location || req.body.preferredLocation || '').trim(),
      String(req.body.current_location || req.body.currentLocation || '').trim(),
      String(req.body.work_mode || req.body.workMode || '').trim(),
      String(req.body.expected_salary || req.body.expectedSalary || '').trim(),
      String(req.body.notice_period || req.body.noticePeriod || '').trim(),
      String(req.body.preferred_job_type || req.body.preferredJobType || '').trim(),
      String(req.body.linkedin_url || req.body.linkedinUrl || '').trim(),
      String(req.body.naukri_url || req.body.naukriUrl || '').trim(),
      String(req.body.resume_url || req.body.resumeUrl || '').trim(),
      String(req.body.avatar_url || req.body.avatarUrl || '').trim(),
      req.auth.userId
    ]
  );
  res.json({ success: true, data: result.rows[0] });
});

router.get('/external-sources', requireAuth, async (req, res) => {
  const result = await pool.query(
    ['admin', 'super_admin'].includes(req.auth?.role)
      ? `SELECT * FROM mjorbit.external_sources ORDER BY is_active DESC, name ASC`
      : `SELECT * FROM mjorbit.external_sources WHERE is_active = true ORDER BY name ASC`
  );
  res.json({ success: true, data: result.rows });
});

router.get('/user/matching-external-jobs', requireAuth, async (req, res) => {
  const [userResult, sourceResult] = await Promise.all([
    pool.query(
      `SELECT id, name, email, role, phone, bio, "current_role", preferred_job_role, experience, skills,
              preferred_location, current_location, work_mode, expected_salary, notice_period,
              preferred_job_type, linkedin_url, naukri_url, resume_url, avatar_url
       FROM mjorbit.users
       WHERE id = $1
       LIMIT 1`,
      [req.auth.userId]
    ),
    pool.query(`SELECT * FROM mjorbit.external_sources WHERE is_active = true ORDER BY name ASC`)
  ]);

  const profile = buildUserSearchProfile(userResult.rows[0] || {});
  const profileComplete = isMatchingProfileComplete(profile);

  res.json({
    success: true,
    data: buildMatchingExternalJobs(profile, sourceResult.rows),
    profile_complete: profileComplete,
    message: profileComplete ? '' : 'Complete your job profile to see better matching jobs.',
    keyword: buildMatchingKeyword(profile),
    location: profile.preferred_location || profile.current_location || 'India',
    profile
  });
});

router.get('/user/smart-job-match', requireAuth, async (req, res) => {
  const [userResult, sourceResult] = await Promise.all([
    pool.query(
      `SELECT id, name, email, role, phone, bio, "current_role", preferred_job_role, experience, skills,
              preferred_location, current_location, work_mode, expected_salary, notice_period,
              preferred_job_type, linkedin_url, naukri_url, resume_url, avatar_url
       FROM mjorbit.users
       WHERE id = $1
       LIMIT 1`,
      [req.auth.userId]
    ),
    pool.query(`SELECT * FROM mjorbit.external_sources WHERE is_active = true ORDER BY name ASC`)
  ]);

  const profile = buildUserSearchProfile(userResult.rows[0] || {});
  const profileComplete = isMatchingProfileComplete(profile);

  res.json({
    success: true,
    data: buildMatchingExternalJobs(profile, sourceResult.rows).map((item) => ({
      sourceName: item.sourceName,
      matchPercentage: item.matchPercentage,
      keyword: item.keyword,
      location: item.location,
      redirectUrl: item.redirectUrl,
      sourceType: 'external_redirect'
    })),
    profile_complete: profileComplete,
    message: profileComplete ? '' : 'Complete your job profile to get accurate job matches.',
    keyword: buildMatchingKeyword(profile),
    location: profile.preferred_location || profile.current_location || 'India',
    profile
  });
});

router.get('/user/walkin-drives', requireAuth, async (req, res) => {
  const profileResult = await pool.query(
    `SELECT preferred_location, current_location, experience FROM mjorbit.users WHERE id = $1 LIMIT 1`,
    [req.auth.userId]
  );
  const profile = profileResult.rows[0] || {};
  const filter = String(req.query.filter || 'all').trim().toLowerCase();
  const rows = await pool.query(
    `
      SELECT *
      FROM mjorbit.walkin_drives
      WHERE status = 'approved'
        AND is_verified = true
        AND walkin_date >= CURRENT_DATE
      ORDER BY walkin_date ASC, COALESCE(reporting_time, '00:00') ASC, updated_at DESC
    `
  );

  const today = formatDateOnly(new Date());
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = formatDateOnly(tomorrowDate);
  const oneWeek = new Date();
  oneWeek.setDate(oneWeek.getDate() + 7);
  const nextWeek = formatDateOnly(oneWeek);
  const nearLocation = String(profile.preferred_location || profile.current_location || '').trim().toLowerCase();
  const experience = String(profile.experience || '').toLowerCase();

  const data = rows.rows
    .map(mapWalkinRow)
    .filter((row) => {
      if (filter === 'today') return String(row.walkin_date).slice(0, 10) === today;
      if (filter === 'tomorrow') return String(row.walkin_date).slice(0, 10) === tomorrow;
      if (filter === 'this-week') return String(row.walkin_date).slice(0, 10) <= nextWeek;
      if (filter === 'near-me') return !nearLocation || String(row.city || '').toLowerCase().includes(nearLocation);
      if (filter === 'freshers') return /fresher|0|entry/i.test(`${row.experience} ${row.eligibility}`);
      if (filter === 'experienced') return !/fresher|0|entry/i.test(`${row.experience} ${row.eligibility}`) || /[1-9]/.test(experience);
      return true;
    });

  res.json({ success: true, data });
});

router.get('/user/walkin-drives/:id', requireAuth, async (req, res) => {
  const result = await pool.query(
    `SELECT * FROM mjorbit.walkin_drives WHERE id = $1 AND status = 'approved' AND is_verified = true AND walkin_date >= CURRENT_DATE LIMIT 1`,
    [Number.parseInt(req.params.id, 10)]
  );
  res.json({ success: true, data: result.rows[0] ? mapWalkinRow(result.rows[0]) : null });
});

router.get('/public/summary', async (_req, res) => {
  await ensureCompanyJobsImported();
  await ensureTelegramProjectsImported();

  const [recruiterJobs, companyJobs, freelanceProjects] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.recruiter_jobs WHERE status = 'active'`),
    pool.query(`SELECT * FROM mjorbit.company_jobs WHERE status = 'active' AND ${buildLatestCompanyCareerWhereClause()}`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.freelance_projects WHERE status = 'published'`)
  ]);

  res.json({
    success: true,
    data: {
      recruiterJobs: recruiterJobs.rows[0].total,
      companyJobs: companyJobs.rows.filter(isVisibleIndiaCompanyJob).length,
      freelanceProjects: freelanceProjects.rows[0].total
    }
  });
});

router.get('/public/walkin-drives/teaser', async (_req, res) => {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS total FROM mjorbit.walkin_drives WHERE status = 'approved' AND is_verified = true AND walkin_date >= CURRENT_DATE`
  );
  res.json({
    success: true,
    data: {
      totalApproved: result.rows[0]?.total || 0,
      title: 'Walk-in Drives',
      message: 'Login to view latest walk-in drives.',
      buttonLabel: 'Login'
    }
  });
});

router.get('/public/smart-job-match', async (_req, res) => {
  res.json({
    success: true,
    data: {
      title: 'Login required to view Smart Job Match.',
      message: 'Save your profile once and view matching jobs from external sources.',
      buttonLabel: 'Login to Continue'
    }
  });
});

router.get('/public/recruiter-jobs', async (req, res) => {
  const q = `%${String(req.query.q || '').trim()}%`;
  const location = `%${String(req.query.location || '').trim()}%`;
  const experience = `%${String(req.query.experience || '').trim()}%`;
  const jobType = `%${String(req.query.job_type || '').trim()}%`;
  const skills = `%${String(req.query.skills || '').trim()}%`;

  const result = await pool.query(
    `
      SELECT *
      FROM mjorbit.recruiter_jobs
      WHERE status = 'active'
        AND ($1 = '%%' OR title ILIKE $1 OR company_name ILIKE $1 OR description ILIKE $1)
        AND ($2 = '%%' OR location ILIKE $2)
        AND ($3 = '%%' OR experience ILIKE $3)
        AND ($4 = '%%' OR job_type ILIKE $4)
        AND ($5 = '%%' OR skills ILIKE $5)
      ORDER BY updated_at DESC, id DESC
    `,
    [q, location, experience, jobType, skills]
  );

  res.json({ success: true, data: result.rows });
});

router.get('/public/recruiter-jobs/:id', async (req, res) => {
  const result = await pool.query(
    `SELECT * FROM mjorbit.recruiter_jobs WHERE id = $1 AND status = 'active' LIMIT 1`,
    [Number.parseInt(req.params.id, 10)]
  );
  res.json({ success: true, data: result.rows[0] || null });
});

router.post('/public/recruiter-jobs/:id/apply', async (req, res) => {
  const recruiterJobId = Number.parseInt(req.params.id, 10);
  const existingJob = await pool.query(`SELECT id FROM mjorbit.recruiter_jobs WHERE id = $1 AND status = 'active'`, [recruiterJobId]);
  if (!existingJob.rows[0]) {
    return res.status(404).json({ success: false, error: 'Recruiter job not found' });
  }

  const result = await pool.query(
    `
      INSERT INTO mjorbit.applications (
        recruiter_job_id, candidate_session_id, full_name, email, phone, current_location,
        experience, skills, resume_text, resume_file, cover_note, status
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'New')
      RETURNING *
    `,
    [
      recruiterJobId,
      String(req.body.candidate_session_id || '').trim() || null,
      String(req.body.full_name || '').trim(),
      String(req.body.email || '').trim(),
      String(req.body.phone || '').trim(),
      String(req.body.current_location || '').trim(),
      String(req.body.experience || '').trim(),
      normalizeSkills(req.body.skills),
      String(req.body.resume_text || '').trim(),
      String(req.body.resume_file || '').trim(),
      String(req.body.cover_note || '').trim()
    ]
  );

  res.status(201).json({
    success: true,
    message: 'Application submitted successfully. Our recruiter will connect with you later.',
    data: result.rows[0]
  });
});

router.get('/public/company-jobs', async (req, res) => {
  await ensureCompanyJobsImported();
  const q = `%${String(req.query.q || req.query.company || '').trim()}%`;
  const location = `%${String(req.query.location || '').trim()}%`;
  const workMode = `%${String(req.query.work_mode || '').trim()}%`;
  const category = `%${String(req.query.category || req.query.career_category || '').trim()}%`;
  const subCategory = `%${String(req.query.sub_category || req.query.career_sub_category || '').trim()}%`;
  const experience = `%${String(req.query.experience || req.query.experience_level || '').trim()}%`;
  const candidateSessionId = String(req.query.candidate_session_id || '').trim();

  const jobsResult = await pool.query(
    `
      SELECT *
      FROM mjorbit.company_jobs
      WHERE status = 'active'
        AND ${buildLatestCompanyCareerWhereClause()}
        AND ($1 = '%%' OR company_name ILIKE $1 OR job_title ILIKE $1 OR location ILIKE $1 OR skills ILIKE $1)
        AND ($2 = '%%' OR location ILIKE $2)
        AND ($3 = '%%' OR work_mode ILIKE $3)
        AND ($4 = '%%' OR career_category ILIKE $4)
        AND ($5 = '%%' OR career_sub_category ILIKE $5)
        AND ($6 = '%%' OR experience ILIKE $6 OR experience_level ILIKE $6)
      ORDER BY COALESCE(posted_date, imported_at::date, created_at::date, CURRENT_DATE) DESC, updated_at DESC
    `,
    [q, location, workMode, category, subCategory, experience]
  );

  let profile = null;
  let jobs = jobsResult.rows.filter(isVisibleIndiaCompanyJob).map(normalizeCompanyJobRow);
  if (candidateSessionId) {
    const profileResult = await pool.query(
      `
        SELECT *
        FROM mjorbit.candidate_career_profiles
        WHERE candidate_session_id = $1
        ORDER BY updated_at DESC, created_at DESC
        LIMIT 1
      `,
      [candidateSessionId]
    );
    profile = profileResult.rows[0] || null;
  }

  if (profile) {
    jobs = jobs
      .map((job) => ({
        ...job,
        ...computeMatch({
          referenceSkills: profile.skills,
          referenceText: profile.resume_text,
          targetSkills: job.skills,
          targetText: job.job_description
        })
      }))
      .sort((left, right) => right.matchPercentage - left.matchPercentage);
  }

  console.log(`[Company Jobs API] scope=public | dbRows=${jobsResult.rows.length} | jobsReturnedToFrontend=${jobs.length}`);
  res.json({ success: true, data: jobs, profile, summary: { dbRows: jobsResult.rows.length, jobsReturnedToFrontend: jobs.length } });
});

router.get('/public/company-jobs/filter-options', async (_req, res) => {
  await ensureCompanyJobsImported();
  res.json({ success: true, data: await getCompanyJobFilterOptions() });
});

router.get('/public/company-jobs/:id', async (req, res) => {
  await ensureCompanyJobsImported();
  const result = await pool.query(
    `SELECT * FROM mjorbit.company_jobs WHERE id = $1 AND status = 'active' AND ${buildLatestCompanyCareerWhereClause()} LIMIT 1`,
    [Number.parseInt(req.params.id, 10)]
  );
  res.json({ success: true, data: result.rows[0] && isVisibleIndiaCompanyJob(result.rows[0]) ? normalizeCompanyJobRow(result.rows[0]) : null });
});

router.post('/public/company-career-profile', async (req, res) => {
  const candidateSessionId = String(req.body.candidate_session_id || '').trim();
  if (!candidateSessionId) {
    return res.status(400).json({ success: false, error: 'candidate_session_id is required' });
  }

  const existing = await pool.query(
    `
      SELECT id
      FROM mjorbit.candidate_career_profiles
      WHERE candidate_session_id = $1
      ORDER BY updated_at DESC, created_at DESC
      LIMIT 1
    `,
    [candidateSessionId]
  );

  let result;
  if (existing.rows[0]) {
    result = await pool.query(
      `
        UPDATE mjorbit.candidate_career_profiles
        SET name = $1,
            email = $2,
            phone = $3,
            "current_role" = $4,
            experience = $5,
            skills = $6,
            preferred_location = $7,
            work_mode = $8,
            resume_text = $9,
            resume_file = $10,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $11
        RETURNING *
      `,
      [
        String(req.body.name || '').trim(),
        String(req.body.email || '').trim(),
        String(req.body.phone || '').trim(),
        String(req.body.current_role || '').trim(),
        String(req.body.experience || '').trim(),
        normalizeSkills(req.body.skills),
        String(req.body.preferred_location || '').trim(),
        String(req.body.work_mode || '').trim(),
        String(req.body.resume_text || '').trim(),
        String(req.body.resume_file || '').trim(),
        existing.rows[0].id
      ]
    );
  } else {
    result = await pool.query(
      `
        INSERT INTO mjorbit.candidate_career_profiles (
          candidate_session_id, name, email, phone, "current_role",
          experience, skills, preferred_location, work_mode, resume_text, resume_file
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        RETURNING *
      `,
      [
        candidateSessionId,
        String(req.body.name || '').trim(),
        String(req.body.email || '').trim(),
        String(req.body.phone || '').trim(),
        String(req.body.current_role || '').trim(),
        String(req.body.experience || '').trim(),
        normalizeSkills(req.body.skills),
        String(req.body.preferred_location || '').trim(),
        String(req.body.work_mode || '').trim(),
        String(req.body.resume_text || '').trim(),
        String(req.body.resume_file || '').trim()
      ]
    );
  }

  res.json({ success: true, data: result.rows[0] });
});

router.get('/public/company-career-profile/:sessionId', async (req, res) => {
  const result = await pool.query(
    `
      SELECT *
      FROM mjorbit.candidate_career_profiles
      WHERE candidate_session_id = $1
      ORDER BY updated_at DESC, created_at DESC
      LIMIT 1
    `,
    [String(req.params.sessionId || '').trim()]
  );
  res.json({ success: true, data: result.rows[0] || null });
});

router.get('/public/freelance-projects', async (req, res) => {
  await ensureTelegramProjectsImported();
  const q = `%${String(req.query.q || '').trim()}%`;
  const sourceType = `%${String(req.query.source_type || '').trim()}%`;
  const candidateSessionId = String(req.query.candidate_session_id || '').trim();

  const projectsResult = await pool.query(
    `
      SELECT *
      FROM mjorbit.freelance_projects
      WHERE status = 'published'
        AND ${buildLatestTelegramProjectsWhereClause()}
        AND ($1 = '%%' OR project_title ILIKE $1 OR description ILIKE $1 OR skills ILIKE $1)
        AND ($2 = '%%' OR source_type ILIKE $2)
      ORDER BY COALESCE(posted_date, CURRENT_DATE) DESC, updated_at DESC
    `,
    [q, sourceType]
  );

  let profile = null;
  let projects = projectsResult.rows.map((project) => ({
    ...project,
    display_source_name: project.source_name || (project.source_type === 'telegram' ? 'Telegram' : 'Manual'),
    display_channel_name: project.source_name || '',
    source_badge: project.source_type === 'telegram' ? 'Telegram' : project.source_name || 'Manual',
    source_channel: project.source_name || '',
    original_message_url: project.original_message_url || project.source_link || ''
  }));
  
  if (candidateSessionId) {
    const profileResult = await pool.query(
      `
        SELECT *
        FROM mjorbit.freelancer_profiles
        WHERE candidate_session_id = $1
        ORDER BY updated_at DESC, created_at DESC
        LIMIT 1
      `,
      [candidateSessionId]
    );
    profile = profileResult.rows[0] || null;
  }

  if (profile) {
    projects = projects
      .map((project) => ({
        ...project,
        ...computeMatch({
          referenceSkills: profile.skills,
          referenceText: profile.resume_text,
          targetSkills: project.skills,
          targetText: project.description
        })
      }))
      .sort((left, right) => right.matchPercentage - left.matchPercentage);
  }

  res.json({ success: true, data: projects, profile });
});

router.get('/public/freelance-projects/:id', async (req, res) => {
  await ensureTelegramProjectsImported();
  const result = await pool.query(
    `SELECT * FROM mjorbit.freelance_projects WHERE id = $1 AND status = 'published' AND ${buildLatestTelegramProjectsWhereClause()} LIMIT 1`,
    [Number.parseInt(req.params.id, 10)]
  );
  res.json({ success: true, data: result.rows[0] || null });
});

router.post('/public/freelancer-profile', async (req, res) => {
  const candidateSessionId = String(req.body.candidate_session_id || '').trim();
  if (!candidateSessionId) {
    return res.status(400).json({ success: false, error: 'candidate_session_id is required' });
  }

  const existing = await pool.query(
    `
      SELECT id
      FROM mjorbit.freelancer_profiles
      WHERE candidate_session_id = $1
      ORDER BY updated_at DESC, created_at DESC
      LIMIT 1
    `,
    [candidateSessionId]
  );

  let result;
  if (existing.rows[0]) {
    result = await pool.query(
      `
        UPDATE mjorbit.freelancer_profiles
        SET name = $1,
            email = $2,
            phone = $3,
            skills = $4,
            experience = $5,
            expected_budget = $6,
            portfolio_link = $7,
            work_mode = $8,
            resume_text = $9,
            resume_file = $10,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $11
        RETURNING *
      `,
      [
        String(req.body.name || '').trim(),
        String(req.body.email || '').trim(),
        String(req.body.phone || '').trim(),
        normalizeSkills(req.body.skills),
        String(req.body.experience || '').trim(),
        String(req.body.expected_budget || '').trim(),
        String(req.body.portfolio_link || '').trim(),
        String(req.body.work_mode || '').trim(),
        String(req.body.resume_text || '').trim(),
        String(req.body.resume_file || '').trim(),
        existing.rows[0].id
      ]
    );
  } else {
    result = await pool.query(
      `
        INSERT INTO mjorbit.freelancer_profiles (
          candidate_session_id, name, email, phone, skills, experience,
          expected_budget, portfolio_link, work_mode, resume_text, resume_file
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        RETURNING *
      `,
      [
        candidateSessionId,
        String(req.body.name || '').trim(),
        String(req.body.email || '').trim(),
        String(req.body.phone || '').trim(),
        normalizeSkills(req.body.skills),
        String(req.body.experience || '').trim(),
        String(req.body.expected_budget || '').trim(),
        String(req.body.portfolio_link || '').trim(),
        String(req.body.work_mode || '').trim(),
        String(req.body.resume_text || '').trim(),
        String(req.body.resume_file || '').trim()
      ]
    );
  }

  res.json({ success: true, data: result.rows[0] });
});

router.get('/public/freelancer-profile/:sessionId', async (req, res) => {
  const result = await pool.query(
    `
      SELECT *
      FROM mjorbit.freelancer_profiles
      WHERE candidate_session_id = $1
      ORDER BY updated_at DESC, created_at DESC
      LIMIT 1
    `,
    [String(req.params.sessionId || '').trim()]
  );
  res.json({ success: true, data: result.rows[0] || null });
});

router.post('/public/freelance-projects/:id/proposals', async (req, res) => {
  const projectId = Number.parseInt(req.params.id, 10);
  const existingProject = await pool.query(`SELECT id FROM mjorbit.freelance_projects WHERE id = $1 AND status = 'published'`, [projectId]);
  if (!existingProject.rows[0]) {
    return res.status(404).json({ success: false, error: 'Freelance project not found' });
  }

  const result = await pool.query(
    `
      INSERT INTO mjorbit.freelance_proposals (
        project_id, candidate_session_id, name, email, phone, proposal_text,
        expected_budget, delivery_time, status
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'submitted')
      RETURNING *
    `,
    [
      projectId,
      String(req.body.candidate_session_id || '').trim() || null,
      String(req.body.name || '').trim(),
      String(req.body.email || '').trim(),
      String(req.body.phone || '').trim(),
      String(req.body.proposal_text || '').trim(),
      req.body.expected_budget ? Number.parseFloat(req.body.expected_budget) : null,
      String(req.body.delivery_time || '').trim()
    ]
  );

  res.status(201).json({ success: true, data: result.rows[0] });
});

router.post('/public/profile-optimizer/run', async (req, res) => {
  const resumeText = String(req.body.resume_text || '').trim();
  const jdText = String(req.body.jd_text || '').trim();
  const linkedinText = String(req.body.linkedin_text || '').trim();
  const naukriText = String(req.body.naukri_text || '').trim();
  const analysis = await buildProfileAnalysisWithProvider({ resumeText, jdText, linkedinText, naukriText });

  const result = await pool.query(
    `
      INSERT INTO mjorbit.profile_optimizer_runs (
        candidate_session_id, resume_text, jd_text, linkedin_text, naukri_text, ats_score,
        matched_skills, missing_skills, resume_suggestions, linkedin_suggestions, naukri_suggestions
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      RETURNING *
    `,
    [
      String(req.body.candidate_session_id || '').trim() || null,
      resumeText,
      jdText,
      linkedinText,
      naukriText,
      analysis.atsScore,
      analysis.matchedSkills.join(', '),
      analysis.missingSkills.join(', '),
      analysis.resumeSuggestions,
      analysis.linkedinSuggestions,
      analysis.naukriSuggestions
    ]
  );

  res.status(201).json({
    success: true,
    data: {
      ...result.rows[0],
      linkedin_headline: `Open to ${jdText ? previewTitle(jdText) : 'Target Role'} opportunities`,
      linkedin_about: analysis.linkedinSuggestions,
      linkedin_skills: analysis.matchedSkills.slice(0, 8).join(', '),
      naukri_profile_title: `${previewTitle(jdText) || 'Target Role'} Candidate`,
      naukri_key_skills: analysis.matchedSkills.slice(0, 10).join(', '),
      naukri_summary: analysis.naukriSuggestions
    }
  });
});

router.post('/public/email-assistant/generate', async (req, res) => {
  const draft = await buildRecruiterEmailDraftWithProvider({
    recruiterEmail: String(req.body.recruiter_email || '').trim(),
    jdText: String(req.body.jd_text || '').trim(),
    resumeText: String(req.body.resume_text || '').trim(),
    currentRole: String(req.body.current_role || '').trim(),
    userName: String(req.body.user_name || req.body.candidate_name || '').trim(),
    phone: String(req.body.phone || '').trim(),
    experience: String(req.body.experience || '').trim(),
    profileSummary: String(req.body.profile_summary || '').trim()
  });

  const delivery = req.body.send_email
    ? await sendRecruiterEmail({ recruiterEmail: draft.recruiterEmail, subject: draft.subject, body: draft.body })
    : {
        status: 'draft',
        sentAt: null,
        message: 'Draft generated successfully.'
      };

  const result = await pool.query(
    `
      INSERT INTO mjorbit.recruiter_emails (
        candidate_session_id, recruiter_email, subject, body, follow_up_body,
        jd_text, resume_text, status, sent_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING *
    `,
    [
      String(req.body.candidate_session_id || '').trim() || null,
      draft.recruiterEmail,
      draft.subject,
      draft.body,
      draft.followUpBody,
      String(req.body.jd_text || '').trim(),
      String(req.body.resume_text || '').trim(),
      delivery.status,
      delivery.sentAt
    ]
  );

  res.status(201).json({
    success: true,
    data: result.rows[0],
    preview: {
      subject: draft.subject,
      body: draft.body,
      follow_up_email: draft.followUpBody
    },
    transport: delivery,
    ai: {
      provider: draft.ai_provider,
      used_fallback: draft.used_fallback
    }
  });
});

router.post('/admin/external-sources', requireAuth, requireAdmin, async (req, res) => {
  const payload = {
    name: String(req.body.name || '').trim(),
    base_url_template: String(req.body.base_url_template || req.body.baseUrlTemplate || '').trim(),
    country: String(req.body.country || 'India').trim() || 'India',
    is_active: req.body.is_active === undefined ? true : [true, 'true', '1', 1, 'on', 'active'].includes(req.body.is_active),
    notes: String(req.body.notes || '').trim()
  };

  if (!payload.name || !payload.base_url_template) {
    return res.status(400).json({ success: false, error: 'Source name and base search URL are required.' });
  }

  const result = await pool.query(
    `
      INSERT INTO mjorbit.external_sources (name, base_url_template, country, is_active, notes)
      VALUES ($1,$2,$3,$4,$5)
      RETURNING *
    `,
    [payload.name, payload.base_url_template, payload.country, payload.is_active, payload.notes]
  );
  res.status(201).json({ success: true, data: result.rows[0] });
});

router.put('/admin/external-sources/:id', requireAuth, requireAdmin, async (req, res) => {
  const payload = {
    name: String(req.body.name || '').trim(),
    base_url_template: String(req.body.base_url_template || req.body.baseUrlTemplate || '').trim(),
    country: String(req.body.country || 'India').trim() || 'India',
    is_active: [true, 'true', '1', 1, 'on', 'active'].includes(req.body.is_active),
    notes: String(req.body.notes || '').trim()
  };

  if (!payload.name || !payload.base_url_template) {
    return res.status(400).json({ success: false, error: 'Source name and base search URL are required.' });
  }

  const result = await pool.query(
    `
      UPDATE mjorbit.external_sources
      SET name = $1,
          base_url_template = $2,
          country = $3,
          is_active = $4,
          notes = $5,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $6
      RETURNING *
    `,
    [payload.name, payload.base_url_template, payload.country, payload.is_active, payload.notes, Number.parseInt(req.params.id, 10)]
  );
  res.json({ success: true, data: result.rows[0] || null });
});

router.delete('/admin/external-sources/:id', requireAuth, requireAdmin, async (req, res) => {
  await pool.query('DELETE FROM mjorbit.external_sources WHERE id = $1', [Number.parseInt(req.params.id, 10)]);
  res.json({ success: true });
});

router.get('/admin/walkin-drives', requireAuth, requireAdmin, async (req, res) => {
  const status = String(req.query.status || 'pending').trim().toLowerCase();
  const { clause, params } = walkinWhereClause(status);
  const result = await pool.query(
    `
      SELECT drives.*, users.name AS created_by_name, approver.name AS approved_by_name
      FROM mjorbit.walkin_drives AS drives
      LEFT JOIN mjorbit.users AS users ON users.id = drives.created_by
      LEFT JOIN mjorbit.users AS approver ON approver.id = drives.approved_by
      ${clause}
      ORDER BY drives.walkin_date ASC, drives.updated_at DESC, drives.id DESC
    `,
    params
  );
  res.json({ success: true, data: result.rows.map(mapWalkinRow) });
});

router.post('/admin/walkin-drives', requireAuth, requireAdmin, async (req, res) => {
  const payload = normalizeWalkinDrivePayload(req.body, {
    source_type: 'admin',
    source_name: 'MJOrbit Admin',
    status: 'approved',
    is_verified: true
  });

  if (!payload.company_name || !payload.role_title || !payload.walkin_date || !payload.city || !payload.official_source_url) {
    return res.status(400).json({ success: false, error: 'Company, role, date, city, and official source URL are required.' });
  }

  const result = await pool.query(
    `
      INSERT INTO mjorbit.walkin_drives (
        job_id, company_name, role_title, experience, eligibility, walkin_date, reporting_time, venue, city,
        contact_person, registration_required, official_source_url, documents_required, instructions,
        source_type, source_name, status, is_verified, created_by, approved_by
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'admin',$15,'approved',$16,$17,$17)
      RETURNING *
    `,
    [
      payload.job_id,
      payload.company_name,
      payload.role_title,
      payload.experience,
      payload.eligibility,
      payload.walkin_date,
      payload.reporting_time || null,
      payload.venue,
      payload.city,
      payload.contact_person,
      payload.registration_required,
      payload.official_source_url,
      payload.documents_required,
      payload.instructions,
      payload.source_name || 'MJOrbit Admin',
      payload.is_verified,
      req.auth.userId
    ]
  );

  res.status(201).json({ success: true, data: result.rows[0] ? mapWalkinRow(result.rows[0]) : null });
});

router.put('/admin/walkin-drives/:id/approve', requireAuth, requireAdmin, async (req, res) => {
  const result = await pool.query(
    `
      UPDATE mjorbit.walkin_drives
      SET status = 'approved',
          approved_by = $1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *
    `,
    [req.auth.userId, Number.parseInt(req.params.id, 10)]
  );
  res.json({ success: true, data: result.rows[0] ? mapWalkinRow(result.rows[0]) : null });
});

router.put('/admin/walkin-drives/:id/reject', requireAuth, requireAdmin, async (req, res) => {
  const result = await pool.query(
    `
      UPDATE mjorbit.walkin_drives
      SET status = 'rejected',
          approved_by = $1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *
    `,
    [req.auth.userId, Number.parseInt(req.params.id, 10)]
  );
  res.json({ success: true, data: result.rows[0] ? mapWalkinRow(result.rows[0]) : null });
});

router.put('/admin/walkin-drives/:id', requireAuth, requireAdmin, async (req, res) => {
  const existing = await pool.query(`SELECT * FROM mjorbit.walkin_drives WHERE id = $1 LIMIT 1`, [Number.parseInt(req.params.id, 10)]);
  const current = existing.rows[0];
  if (!current) {
    return res.status(404).json({ success: false, error: 'Walk-in drive not found.' });
  }
  const payload = normalizeWalkinDrivePayload(req.body, current);
  const result = await pool.query(
    `
      UPDATE mjorbit.walkin_drives
      SET job_id = $1,
          company_name = $2,
          role_title = $3,
          experience = $4,
          eligibility = $5,
          walkin_date = $6,
          reporting_time = $7,
          venue = $8,
          city = $9,
          contact_person = $10,
          registration_required = $11,
          official_source_url = $12,
          documents_required = $13,
          instructions = $14,
          source_type = $15,
          source_name = $16,
          status = $17,
          is_verified = $18,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $19
      RETURNING *
    `,
    [
      payload.job_id,
      payload.company_name,
      payload.role_title,
      payload.experience,
      payload.eligibility,
      payload.walkin_date,
      payload.reporting_time || null,
      payload.venue,
      payload.city,
      payload.contact_person,
      payload.registration_required,
      payload.official_source_url,
      payload.documents_required,
      payload.instructions,
      payload.source_type,
      payload.source_name,
      payload.status,
      payload.is_verified,
      current.id
    ]
  );
  res.json({ success: true, data: result.rows[0] ? mapWalkinRow(result.rows[0]) : null });
});

router.delete('/admin/walkin-drives/:id', requireAuth, requireAdmin, async (req, res) => {
  await pool.query('DELETE FROM mjorbit.walkin_drives WHERE id = $1', [Number.parseInt(req.params.id, 10)]);
  res.json({ success: true });
});

router.get('/admin/walkin-import-sources', requireAuth, requireAdmin, async (_req, res) => {
  const result = await pool.query('SELECT * FROM mjorbit.walkin_import_sources ORDER BY updated_at DESC, created_at DESC');
  res.json({
    success: true,
    sourceTypes: SOURCE_TYPE_OPTIONS,
    scanFrequency: DISCOVERY_SCAN_FREQUENCY,
    data: result.rows.map((row) => ({
      ...row,
      source_type_label: sourceTypeLabel(row.source_type),
      status_label: row.is_active ? 'Active' : 'Inactive'
    }))
  });
});

router.post('/admin/walkin-import-sources', requireAuth, requireAdmin, async (req, res) => {
  const result = await pool.query(
    `
      INSERT INTO mjorbit.walkin_import_sources (
        source_name, company_name, source_url, country, source_type, scan_frequency, is_active, notes
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING *
    `,
    [
      String(req.body.source_name || '').trim(),
      String(req.body.company_name || req.body.source_name || '').trim(),
      String(req.body.source_url || '').trim(),
      String(req.body.country || 'India').trim() || 'India',
      String(req.body.source_type || 'event_page').trim(),
      String(req.body.scan_frequency || DISCOVERY_SCAN_FREQUENCY).trim() || DISCOVERY_SCAN_FREQUENCY,
      parseBoolean(req.body.is_active ?? true),
      String(req.body.notes || '').trim()
    ]
  );
  res.status(201).json({ success: true, data: result.rows[0] });
});

router.put('/admin/walkin-import-sources/:id', requireAuth, requireAdmin, async (req, res) => {
  const result = await pool.query(
    `
      UPDATE mjorbit.walkin_import_sources
      SET source_name = $1,
          company_name = $2,
          source_url = $3,
          country = $4,
          source_type = $5,
          scan_frequency = $6,
          is_active = $7,
          notes = $8,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $9
      RETURNING *
    `,
    [
      String(req.body.source_name || '').trim(),
      String(req.body.company_name || req.body.source_name || '').trim(),
      String(req.body.source_url || '').trim(),
      String(req.body.country || 'India').trim() || 'India',
      String(req.body.source_type || 'event_page').trim(),
      String(req.body.scan_frequency || DISCOVERY_SCAN_FREQUENCY).trim() || DISCOVERY_SCAN_FREQUENCY,
      parseBoolean(req.body.is_active),
      String(req.body.notes || '').trim(),
      Number.parseInt(req.params.id, 10)
    ]
  );
  res.json({ success: true, data: result.rows[0] || null });
});

router.post('/admin/walkin-import-sources/sync', requireAuth, requireAdmin, async (_req, res) => {
  const result = await syncWalkinImportSources();
  const expiry = await expireWalkinDrives();
  res.json({ success: true, ...result, expiry });
});

router.delete('/admin/walkin-import-sources/:id', requireAuth, requireAdmin, async (req, res) => {
  await pool.query('DELETE FROM mjorbit.walkin_import_sources WHERE id = $1', [Number.parseInt(req.params.id, 10)]);
  res.json({ success: true });
});

router.get('/admin/users', requireAuth, requireAdmin, async (_req, res) => {
  const result = await pool.query('SELECT id, name, email, role, phone, created_at FROM mjorbit.users ORDER BY created_at DESC');
  res.json({ success: true, data: result.rows });
});

router.get('/admin/ai-providers', requireAuth, requireAdmin, async (_req, res) => {
  const data = await listAiProviders();
  res.json({ success: true, data });
});

router.post('/admin/ai-providers', requireAuth, requireAdmin, async (req, res) => {
  const data = await saveAiProviderConfig({
    providerName: req.body.provider_name,
    apiKey: req.body.api_key,
    status: req.body.status,
    usageFor: req.body.usage_for
  });
  res.status(201).json({ success: true, data });
});

router.put('/admin/ai-providers/:id', requireAuth, requireAdmin, async (req, res) => {
  const existing = await pool.query(
    `SELECT provider_name FROM mjorbit.ai_provider_configs WHERE id = $1 LIMIT 1`,
    [Number.parseInt(req.params.id, 10)]
  );

  if (!existing.rows[0]) {
    return res.status(404).json({ success: false, error: 'AI provider not found.' });
  }

  const data = await saveAiProviderConfig({
    providerName: req.body.provider_name || existing.rows[0].provider_name,
    apiKey: req.body.api_key,
    status: req.body.status,
    usageFor: req.body.usage_for
  });
  res.json({ success: true, data });
});

router.post('/admin/ai-providers/test', requireAuth, requireAdmin, async (req, res) => {
  const result = await testAiProviderConnection({
    providerName: req.body.provider_name,
    apiKey: req.body.api_key
  });

  if (!result.success) {
    return res.status(400).json({ success: false, error: result.message });
  }

  res.json(result);
});

router.get('/admin/dashboard-stats', requireAuth, requireAdmin, async (_req, res) => {
  await Promise.all([ensureCompanyJobsImported(), ensureTelegramProjectsImported()]);
  const [
    totalUsers,
    totalJobOpenings,
    totalCompanyCareerJobs,
    totalFreelanceProjects,
    totalApplications,
    totalProposals,
    totalSavedJobs,
    totalTelegramChannels,
    totalCompanyPortals,
    totalExternalSources,
    totalActiveExternalSources,
    totalWalkinDrives,
    totalPendingWalkins,
    totalWalkinImportSources,
    totalCompanies,
    totalIndiaCompanyJobs,
    totalImportedCompanyJobs,
    loginRequiredPortals,
    emailsSent,
    profileOptimizerRuns,
    activeAiProviders,
    failedImports,
    latestApplications,
    latestProposals,
    latestImportedTelegramProjects,
    latestCompanyPortalJobs
  ] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.users`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.recruiter_jobs`),
    pool.query(`SELECT * FROM mjorbit.company_jobs WHERE status = 'active' AND ${buildLatestCompanyCareerWhereClause()}`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.freelance_projects WHERE status = 'published'`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.applications`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.freelance_proposals`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.saved_jobs`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.telegram_sources`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.company_job_sources`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.external_sources`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.external_sources WHERE is_active = true`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.walkin_drives`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.walkin_drives WHERE status = 'pending'`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.walkin_import_sources`),
    pool.query(`SELECT COUNT(DISTINCT company_name)::int AS total FROM mjorbit.company_jobs WHERE status = 'active' AND ${buildLatestCompanyCareerWhereClause()}`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.company_jobs WHERE status = 'active' AND is_india_job = true AND is_valid_job = true AND ${buildLatestCompanyCareerWhereClause()}`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.company_jobs WHERE source_id IS NOT NULL AND status = 'active' AND ${buildLatestCompanyCareerWhereClause()}`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.company_job_sources WHERE portal_access_status IN ('SIGN_IN_REQUIRED', 'SIGN_UP_REQUIRED')`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.recruiter_emails`),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.profile_optimizer_runs`),
    Promise.resolve({ rows: [{ total: await countActiveAiProviders() }] }),
    pool.query(`SELECT COUNT(*)::int AS total FROM mjorbit.sync_logs WHERE status = 'failed'`),
    pool.query(`
      SELECT applications.*, recruiter_jobs.title AS recruiter_job_title
      FROM mjorbit.applications AS applications
      LEFT JOIN mjorbit.recruiter_jobs AS recruiter_jobs ON recruiter_jobs.id = applications.recruiter_job_id
      ORDER BY applications.created_at DESC
      LIMIT 6
    `),
    pool.query(`
      SELECT proposals.*, projects.project_title
      FROM mjorbit.freelance_proposals AS proposals
      LEFT JOIN mjorbit.freelance_projects AS projects ON projects.id = proposals.project_id
      ORDER BY proposals.created_at DESC
      LIMIT 6
    `),
    pool.query(`
      SELECT *
      FROM mjorbit.freelance_projects
      WHERE telegram_source_id IS NOT NULL
      ORDER BY COALESCE(last_synced_at, updated_at) DESC, id DESC
      LIMIT 6
    `),
    pool.query(`
      SELECT *
      FROM mjorbit.company_jobs
      WHERE source_id IS NOT NULL
        AND status = 'active'
        AND ${buildLatestCompanyCareerWhereClause()}
      ORDER BY COALESCE(last_synced_at, updated_at) DESC, id DESC
    `)
  ]);

  res.json({
    success: true,
    data: {
      counts: {
        totalUsers: totalUsers.rows[0].total,
        totalJobOpenings: totalJobOpenings.rows[0].total,
        totalCompanyCareerJobs: totalCompanyCareerJobs.rows.filter(isVisibleIndiaCompanyJob).length,
        totalFreelanceProjects: totalFreelanceProjects.rows[0].total,
        totalApplications: totalApplications.rows[0].total,
        totalProposals: totalProposals.rows[0].total,
        totalSavedJobs: totalSavedJobs.rows[0].total,
        totalTelegramChannels: totalTelegramChannels.rows[0].total,
        totalCompanyPortals: totalCompanyPortals.rows[0].total,
        totalExternalSources: totalExternalSources.rows[0].total,
        totalActiveExternalSources: totalActiveExternalSources.rows[0].total,
        totalWalkinDrives: totalWalkinDrives.rows[0].total,
        totalPendingWalkins: totalPendingWalkins.rows[0].total,
        totalWalkinImportSources: totalWalkinImportSources.rows[0].total,
        totalCompanies: totalCompanies.rows[0].total,
        totalIndiaJobs: totalIndiaCompanyJobs.rows[0].total,
        totalActiveJobs: totalCompanyCareerJobs.rows.filter(isVisibleIndiaCompanyJob).length,
        totalImportedJobs: totalImportedCompanyJobs.rows[0].total,
        loginRequiredPortals: loginRequiredPortals.rows[0].total,
        emailsSent: emailsSent.rows[0].total,
        profileOptimizerRuns: profileOptimizerRuns.rows[0].total,
        activeAiProviders: activeAiProviders.rows[0].total,
        failedImports: failedImports.rows[0].total
      },
      recent: {
        latestApplications: latestApplications.rows,
        latestProposals: latestProposals.rows,
        latestImportedTelegramProjects: latestImportedTelegramProjects.rows,
        latestCompanyPortalJobs: latestCompanyPortalJobs.rows.filter(isVisibleIndiaCompanyJob).slice(0, 6)
      }
    }
  });
});

router.get('/admin/sync-logs', requireAuth, requireAdmin, async (req, res) => {
  const limit = Math.min(Number.parseInt(req.query.limit, 10) || 20, 100);
  const data = await getSyncLogs(limit);
  res.json({ success: true, data });
});

router.get('/admin/applications', requireAuth, requireAdmin, async (_req, res) => {
  const result = await pool.query(
    `
      SELECT applications.*, recruiter_jobs.title AS recruiter_job_title, recruiter_jobs.company_name
      FROM mjorbit.applications AS applications
      LEFT JOIN mjorbit.recruiter_jobs AS recruiter_jobs ON recruiter_jobs.id = applications.recruiter_job_id
      ORDER BY applications.created_at DESC
    `
  );
  res.json({ success: true, data: result.rows });
});

router.patch('/admin/applications/:id/status', requireAuth, requireAdmin, async (req, res) => {
  const result = await pool.query(
    `
      UPDATE mjorbit.applications
      SET status = $1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *
    `,
    [String(req.body.status || 'New').trim(), Number.parseInt(req.params.id, 10)]
  );
  res.json({ success: true, data: result.rows[0] || null });
});

router.get('/admin/freelance-proposals', requireAuth, requireAdmin, async (_req, res) => {
  const result = await pool.query(
    `
      SELECT proposals.*, projects.project_title
      FROM mjorbit.freelance_proposals AS proposals
      LEFT JOIN mjorbit.freelance_projects AS projects ON projects.id = proposals.project_id
      ORDER BY proposals.created_at DESC
    `
  );
  res.json({ success: true, data: result.rows });
});

router.patch('/admin/freelance-proposals/:id/status', requireAuth, requireAdmin, async (req, res) => {
  const result = await pool.query(
    `
      UPDATE mjorbit.freelance_proposals
      SET status = $1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *
    `,
    [String(req.body.status || 'submitted').trim(), Number.parseInt(req.params.id, 10)]
  );
  res.json({ success: true, data: result.rows[0] || null });
});

router.get('/admin/candidate-career-profiles', requireAuth, requireAdmin, async (_req, res) => {
  const result = await pool.query('SELECT * FROM mjorbit.candidate_career_profiles ORDER BY updated_at DESC, created_at DESC');
  res.json({ success: true, data: result.rows });
});

router.get('/admin/freelancer-profiles', requireAuth, requireAdmin, async (_req, res) => {
  const result = await pool.query('SELECT * FROM mjorbit.freelancer_profiles ORDER BY updated_at DESC, created_at DESC');
  res.json({ success: true, data: result.rows });
});

module.exports = router;
