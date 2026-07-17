const pool = require('../config/db');
const { APP_NAME, DEFAULT_EMAIL_RATE_LIMIT } = require('../config/mjorbit');
const { sendRecruiterEmail } = require('../services/emailService');
const { analyzeProfileOptimizerInput, buildOptimizerReportFromRun } = require('../services/profileOptimizer.service');
const { buildOptimizerDownloads } = require('../services/profileOptimizerDownload.service');
const {
  listAiProviders,
  saveAiProviderConfig,
  testAiProviderConnection
} = require('../services/aiProviderConfig.service');
const {
  cleanupImportedCompanyJobs,
  getCollectorConfigs,
  getPortalAccessStatusLabel,
  importCompanyPortals,
  runCompanyJobCollector,
  validateImportedCompanyJob
} = require('../services/companyJobCollector');
const { fetchTelegramProjects, getTelegramImporterConfig, parseTelegramText } = require('../services/telegramImporter');
const { NOTIFICATION_TYPES, createNotification } = require('../services/notification.service');

function parseCsvText(value = '') {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .join(', ');
}

function validateEmail(email = '') {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

function validateUrl(value = '') {
  if (!value) {
    return true;
  }

  try {
    const parsed = new URL(value);
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch (_error) {
    return false;
  }
}

function normalizeStatusText(value = '') {
  return String(value || '').trim().toLowerCase();
}

function buildDateFilter({
  query = {},
  values = [],
  conditions = [],
  column = 'created_at',
  startIndex = 1
}) {
  let index = startIndex;
  const fromDate = String(query.fromDate || query.from_date || '').trim();
  const toDate = String(query.toDate || query.to_date || '').trim();

  if (fromDate) {
    values.push(fromDate);
    conditions.push(`${column} >= $${index++}`);
  }

  if (toDate) {
    values.push(`${toDate} 23:59:59.999`);
    conditions.push(`${column} <= $${index++}`);
  }

  return index;
}

async function logAdminActivity({
  activityType,
  sourceKind = 'system',
  sourceId = null,
  title,
  details = '',
  status = 'info',
  relatedEntityType = '',
  relatedEntityId = null,
  metadata = {},
  createdBy = null
}) {
  try {
    await pool.query(
      `INSERT INTO admin_activity_logs (
        activity_type, source_kind, source_id, title, details, status,
        related_entity_type, related_entity_id, metadata, created_by
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        activityType,
        sourceKind,
        sourceId,
        title,
        details,
        status,
        relatedEntityType,
        relatedEntityId,
        JSON.stringify(metadata || {}),
        createdBy
      ]
    );
  } catch (error) {
    console.error('logAdminActivity error:', error);
  }
}

function normalizeCompanyJob(row) {
  return {
    ...row,
    skills: row.skills ? row.skills.split(',').map((item) => item.trim()).filter(Boolean) : [],
    source_type: 'company'
  };
}

function isVisibleIndiaCompanyJob(row = {}) {
  if (String(row.status || '').trim().toLowerCase() !== 'active') {
    return false;
  }

  return validateImportedCompanyJob(row, {
    companyName: row.company_name || row.source_company || row.source_portal || '',
    portalUrl: row.source_url || '',
    sourceUrl: row.source_url || ''
  }).isValid;
}

function formatCompanyPortalImportSummary(data = {}) {
  return [
    `Fetched ${data.totalFetched || 0}`,
    `Valid India jobs ${data.totalIndiaJobs || 0}`,
    `Imported ${data.totalInserted || 0}`,
    `Skipped duplicates ${data.totalSkippedDuplicates || 0}`,
    `Skipped non-India ${data.totalSkippedNonIndia || 0}`,
    `Skipped invalid title ${data.totalSkippedInvalidTitle || 0}`,
    `Skipped sign-in required ${data.totalSkippedSignInRequired || 0}`,
    `Skipped location unknown ${data.totalSkippedLocationUnknown || 0}`
  ].join(' | ');
}

function normalizeFreelanceProject(row) {
  return {
    ...row,
    skills: row.skills ? row.skills.split(',').map((item) => item.trim()).filter(Boolean) : [],
    source_badge: row.source_type || (row.telegram_channel_name ? 'telegram' : 'manual'),
    display_source_name: row.source_name || row.telegram_channel_name || 'Manual',
    display_channel_name: row.telegram_channel_name || ''
  };
}

function serializeProfileOptimizerRun(row = {}) {
  const report = buildOptimizerReportFromRun(row);

  return {
    ...row,
    ats_score: report.atsScore,
    matched_skills: report.matchedSkills,
    missing_skills: report.missingSkills,
    report
  };
}

exports.getMjOrbitDashboard = async (req, res) => {
  try {
    await cleanupImportedCompanyJobs();
    const [savedJobs, applications, companyJobs, freelanceProjects, recruiterJobs] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS total FROM saved_jobs WHERE user_id = $1`, [req.user.id]),
      pool.query(`SELECT COUNT(*)::int AS total FROM job_tracking WHERE user_id = $1 AND status <> 'saved'`, [req.user.id]),
      pool.query(`SELECT * FROM company_jobs WHERE status = 'active'`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM freelance_projects WHERE status = 'published'`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM jobs WHERE admin_id = $1`, [req.user.id])
    ]);

    res.json({
      appName: APP_NAME,
      counts: {
        recruiter_jobs: recruiterJobs.rows[0]?.total || 0,
        company_jobs: companyJobs.rows.filter(isVisibleIndiaCompanyJob).length,
        freelance_projects: freelanceProjects.rows[0]?.total || 0,
        saved_jobs: savedJobs.rows[0]?.total || 0,
        my_applications: applications.rows[0]?.total || 0
      }
    });
  } catch (error) {
    console.error('getMjOrbitDashboard error:', error);
    res.status(500).json({ error: 'Failed to load MJOrbit dashboard data' });
  }
};

exports.getCompanyJobs = async (req, res) => {
  try {
    await cleanupImportedCompanyJobs();
    const values = ['active'];
    const conditions = ['status = $1'];
    let index = 2;

    ['company', 'location', 'experience', 'work_mode'].forEach((key) => {
      const value = String(req.query[key] || '').trim();
      if (!value) {
        return;
      }

      values.push(`%${value}%`);
      const column = key === 'company' ? 'company_name' : key;
      conditions.push(`${column} ILIKE $${index++}`);
    });

    if (req.query.skills) {
      values.push(`%${String(req.query.skills).trim()}%`);
      conditions.push(`skills ILIKE $${index++}`);
    }

    const result = await pool.query(
      `SELECT *
       FROM company_jobs
       WHERE ${conditions.join(' AND ')}
       ORDER BY COALESCE(posted_date, CURRENT_DATE) DESC, updated_at DESC`,
      values
    );

    res.json(result.rows.filter(isVisibleIndiaCompanyJob).map(normalizeCompanyJob));
  } catch (error) {
    console.error('getCompanyJobs error:', error);
    res.status(500).json({ error: 'Failed to load company jobs' });
  }
};

exports.getCompanyJobById = async (req, res) => {
  try {
    await cleanupImportedCompanyJobs();
    const result = await pool.query(`SELECT * FROM company_jobs WHERE id = $1 LIMIT 1`, [req.params.id]);
    if (!result.rows[0] || !isVisibleIndiaCompanyJob(result.rows[0])) {
      return res.status(404).json({ error: 'Company job not found' });
    }

    res.json(normalizeCompanyJob(result.rows[0]));
  } catch (error) {
    console.error('getCompanyJobById error:', error);
    res.status(500).json({ error: 'Failed to load company job' });
  }
};

exports.getAdminCompanyJobs = async (_req, res) => {
  try {
    await cleanupImportedCompanyJobs();
    const result = await pool.query(
      `
        SELECT *
        FROM company_jobs
        WHERE status = 'active'
        ORDER BY updated_at DESC, id DESC
      `
    );
    res.json(result.rows.filter(isVisibleIndiaCompanyJob).map(normalizeCompanyJob));
  } catch (error) {
    console.error('getAdminCompanyJobs error:', error);
    res.status(500).json({ error: 'Failed to load company jobs' });
  }
};

exports.createCompanyJob = async (req, res) => {
  try {
    const payload = {
      companyName: String(req.body.company_name || req.body.companyName || '').trim(),
      jobTitle: String(req.body.job_title || req.body.jobTitle || '').trim(),
      location: String(req.body.location || '').trim(),
      experience: String(req.body.experience || '').trim(),
      skills: parseCsvText(req.body.skills || ''),
      jobDescription: String(req.body.job_description || req.body.jobDescription || '').trim(),
      applyUrl: String(req.body.apply_url || req.body.applyUrl || '').trim(),
      sourceUrl: String(req.body.source_url || req.body.sourceUrl || '').trim(),
      portalId: req.body.portal_id ? Number.parseInt(req.body.portal_id, 10) : (req.body.portalId ? Number.parseInt(req.body.portalId, 10) : null),
      sourcePortal: String(req.body.source_portal || req.body.sourcePortal || req.body.company_name || req.body.companyName || '').trim(),
      companyLogo: String(req.body.company_logo || req.body.companyLogo || '').trim(),
      jobType: String(req.body.job_type || req.body.jobType || '').trim(),
      workMode: String(req.body.work_mode || req.body.workMode || '').trim(),
      postedDate: req.body.posted_date || req.body.postedDate || null,
      status: ['active', 'expired', 'hidden'].includes(req.body.status) ? req.body.status : 'active'
    };

    if (!payload.companyName || !payload.jobTitle || !payload.applyUrl) {
      return res.status(400).json({ error: 'Company name, job title, and apply URL are required' });
    }

    if (!validateUrl(payload.applyUrl) || !validateUrl(payload.sourceUrl) || !validateUrl(payload.companyLogo)) {
      return res.status(400).json({ error: 'Apply, source, and logo URLs must be valid http or https URLs' });
    }

    const result = await pool.query(
      `INSERT INTO company_jobs (
        company_name, job_title, location, experience, skills, job_description,
        apply_url, source_url, portal_id, source_portal, company_logo, job_type, work_mode,
        posted_date, status, last_checked_at, import_status, created_by
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,CURRENT_TIMESTAMP,'manual',$15)
      ON CONFLICT (apply_url) DO UPDATE
      SET company_name = EXCLUDED.company_name,
          job_title = EXCLUDED.job_title,
          location = EXCLUDED.location,
          experience = EXCLUDED.experience,
          skills = EXCLUDED.skills,
          job_description = EXCLUDED.job_description,
          source_url = EXCLUDED.source_url,
          portal_id = EXCLUDED.portal_id,
          source_portal = EXCLUDED.source_portal,
          company_logo = EXCLUDED.company_logo,
          job_type = EXCLUDED.job_type,
          work_mode = EXCLUDED.work_mode,
          posted_date = EXCLUDED.posted_date,
          status = EXCLUDED.status,
          last_checked_at = CURRENT_TIMESTAMP,
          import_status = EXCLUDED.import_status,
          updated_at = CURRENT_TIMESTAMP
      RETURNING *`,
      [
        payload.companyName,
        payload.jobTitle,
        payload.location,
        payload.experience,
        payload.skills,
        payload.jobDescription,
        payload.applyUrl,
        payload.sourceUrl,
        Number.isInteger(payload.portalId) ? payload.portalId : null,
        payload.sourcePortal || payload.companyName,
        payload.companyLogo,
        payload.jobType,
        payload.workMode,
        payload.postedDate,
        payload.status,
        req.user.id
      ]
    );

    res.status(201).json(normalizeCompanyJob(result.rows[0]));
  } catch (error) {
    console.error('createCompanyJob error:', error);
    res.status(500).json({ error: 'Failed to save company job' });
  }
};

exports.updateCompanyJob = async (req, res) => {
  try {
    const current = await pool.query(`SELECT * FROM company_jobs WHERE id = $1`, [req.params.id]);
    if (!current.rows[0]) {
      return res.status(404).json({ error: 'Company job not found' });
    }

    const payload = {
      companyName: String(req.body.company_name || req.body.companyName || current.rows[0].company_name || '').trim(),
      jobTitle: String(req.body.job_title || req.body.jobTitle || current.rows[0].job_title || '').trim(),
      location: String(req.body.location || current.rows[0].location || '').trim(),
      experience: String(req.body.experience || current.rows[0].experience || '').trim(),
      skills: parseCsvText(req.body.skills || current.rows[0].skills || ''),
      jobDescription: String(req.body.job_description || req.body.jobDescription || current.rows[0].job_description || '').trim(),
      applyUrl: String(req.body.apply_url || req.body.applyUrl || current.rows[0].apply_url || '').trim(),
      sourceUrl: String(req.body.source_url || req.body.sourceUrl || current.rows[0].source_url || '').trim(),
      portalId: req.body.portal_id ? Number.parseInt(req.body.portal_id, 10) : (req.body.portalId ? Number.parseInt(req.body.portalId, 10) : current.rows[0].portal_id),
      sourcePortal: String(req.body.source_portal || req.body.sourcePortal || current.rows[0].source_portal || current.rows[0].company_name || '').trim(),
      companyLogo: String(req.body.company_logo || req.body.companyLogo || current.rows[0].company_logo || '').trim(),
      jobType: String(req.body.job_type || req.body.jobType || current.rows[0].job_type || '').trim(),
      workMode: String(req.body.work_mode || req.body.workMode || current.rows[0].work_mode || '').trim(),
      postedDate: req.body.posted_date || req.body.postedDate || current.rows[0].posted_date || null,
      status: ['active', 'expired', 'hidden'].includes(req.body.status) ? req.body.status : current.rows[0].status
    };

    const result = await pool.query(
      `UPDATE company_jobs
       SET company_name = $1,
           job_title = $2,
           location = $3,
           experience = $4,
           skills = $5,
           job_description = $6,
           apply_url = $7,
           source_url = $8,
           portal_id = $9,
           source_portal = $10,
           company_logo = $11,
           job_type = $12,
           work_mode = $13,
           posted_date = $14,
           status = $15,
           last_checked_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $16
       RETURNING *`,
      [
        payload.companyName,
        payload.jobTitle,
        payload.location,
        payload.experience,
        payload.skills,
        payload.jobDescription,
        payload.applyUrl,
        payload.sourceUrl,
        Number.isInteger(payload.portalId) ? payload.portalId : null,
        payload.sourcePortal || payload.companyName,
        payload.companyLogo,
        payload.jobType,
        payload.workMode,
        payload.postedDate,
        payload.status,
        req.params.id
      ]
    );

    res.json(normalizeCompanyJob(result.rows[0]));
  } catch (error) {
    console.error('updateCompanyJob error:', error);
    res.status(500).json({ error: 'Failed to update company job' });
  }
};

exports.deleteCompanyJob = async (req, res) => {
  try {
    await pool.query(`DELETE FROM company_jobs WHERE id = $1`, [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('deleteCompanyJob error:', error);
    res.status(500).json({ error: 'Failed to delete company job' });
  }
};

exports.collectCompanyJobs = async (_req, res) => {
  try {
    const collectorResult = await runCompanyJobCollector();
    res.json(collectorResult);
  } catch (error) {
    console.error('collectCompanyJobs error:', error);
    res.status(500).json({ error: 'Failed to run company job collector' });
  }
};

exports.getCollectorConfigs = async (_req, res) => {
  res.json({ configs: getCollectorConfigs() });
};

exports.toggleSavedJob = async (req, res) => {
  try {
    const jobType = String(req.body.job_type || req.body.jobType || '').trim();
    const jobId = Number.parseInt(req.body.job_id || req.body.jobId, 10);

    if (!['recruiter', 'company', 'freelance'].includes(jobType) || !Number.isInteger(jobId)) {
      return res.status(400).json({ error: 'Valid job type and job id are required' });
    }

    const existing = await pool.query(
      `SELECT * FROM saved_jobs WHERE user_id = $1 AND job_type = $2 AND job_id = $3`,
      [req.user.id, jobType, jobId]
    );

    if (existing.rows[0]) {
      await pool.query(`DELETE FROM saved_jobs WHERE id = $1`, [existing.rows[0].id]);
      await pool.query(`DELETE FROM job_tracking WHERE user_id = $1 AND job_type = $2 AND job_id = $3 AND status = 'saved'`, [req.user.id, jobType, jobId]);
      return res.json({ saved: false });
    }

    await pool.query(
      `INSERT INTO saved_jobs (user_id, job_type, job_id) VALUES ($1, $2, $3)`,
      [req.user.id, jobType, jobId]
    );

    await pool.query(
      `INSERT INTO job_tracking (user_id, job_type, job_id, status, notes)
       VALUES ($1, $2, $3, 'saved', '')
       ON CONFLICT (user_id, job_type, job_id)
       DO UPDATE SET status = 'saved', updated_at = CURRENT_TIMESTAMP`,
      [req.user.id, jobType, jobId]
    );

    await createNotification({
      userId: req.user.id,
      roleScope: req.user.role === 'super_admin' ? 'SUPER_ADMIN' : 'ADMIN',
      actorId: req.user.id,
      title: 'Job saved',
      message: 'The opportunity was saved to your MJOrbit workspace.',
      type: NOTIFICATION_TYPES.COMPANY_JOB_SAVED,
      entityType: 'saved_job',
      entityId: jobId
    });

    res.json({ saved: true });
  } catch (error) {
    console.error('toggleSavedJob error:', error);
    res.status(500).json({ error: 'Failed to update saved job state' });
  }
};

exports.markJobTracking = async (req, res) => {
  try {
    const payload = {
      jobType: String(req.body.job_type || req.body.jobType || '').trim(),
      jobId: Number.parseInt(req.body.job_id || req.body.jobId, 10),
      status: String(req.body.status || '').trim(),
      notes: String(req.body.notes || '').trim()
    };

    if (!['recruiter', 'company', 'freelance'].includes(payload.jobType) || !Number.isInteger(payload.jobId)) {
      return res.status(400).json({ error: 'Valid job type and job id are required' });
    }

    if (!['saved', 'applied', 'interview', 'rejected', 'selected'].includes(payload.status)) {
      return res.status(400).json({ error: 'Invalid tracking status' });
    }

    const result = await pool.query(
      `INSERT INTO job_tracking (user_id, job_type, job_id, status, notes, applied_date)
       VALUES ($1, $2, $3, $4, $5, CASE WHEN $4 = 'applied' THEN CURRENT_TIMESTAMP ELSE NULL END)
       ON CONFLICT (user_id, job_type, job_id)
       DO UPDATE SET status = EXCLUDED.status,
                     notes = EXCLUDED.notes,
                     applied_date = CASE WHEN EXCLUDED.status = 'applied' THEN CURRENT_TIMESTAMP ELSE job_tracking.applied_date END,
                     updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [req.user.id, payload.jobType, payload.jobId, payload.status, payload.notes]
    );

    if (payload.status === 'applied') {
      await createNotification({
        userId: req.user.id,
        roleScope: req.user.role === 'super_admin' ? 'SUPER_ADMIN' : 'ADMIN',
        actorId: req.user.id,
        title: 'Application tracked',
        message: 'Your application status was updated successfully.',
        type: NOTIFICATION_TYPES.COMPANY_JOB_APPLIED,
        entityType: 'job_tracking',
        entityId: result.rows[0].id
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('markJobTracking error:', error);
    res.status(500).json({ error: 'Failed to update job tracking' });
  }
};

exports.getSavedJobs = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT sj.*,
              cj.company_name,
              cj.job_title,
              cj.location,
              cj.apply_url,
              fp.project_title,
              fp.contact_link
       FROM saved_jobs sj
       LEFT JOIN company_jobs cj ON sj.job_type = 'company' AND sj.job_id = cj.id
       LEFT JOIN freelance_projects fp ON sj.job_type = 'freelance' AND sj.job_id = fp.id
       WHERE sj.user_id = $1
       ORDER BY sj.created_at DESC`,
      [req.user.id]
    );

    res.json(result.rows);
  } catch (error) {
    console.error('getSavedJobs error:', error);
    res.status(500).json({ error: 'Failed to load saved jobs' });
  }
};

exports.getJobTracking = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT jt.*,
              cj.company_name,
              cj.job_title,
              fp.project_title
       FROM job_tracking jt
       LEFT JOIN company_jobs cj ON jt.job_type = 'company' AND jt.job_id = cj.id
       LEFT JOIN freelance_projects fp ON jt.job_type = 'freelance' AND jt.job_id = fp.id
       WHERE jt.user_id = $1
       ORDER BY jt.updated_at DESC, jt.created_at DESC`,
      [req.user.id]
    );

    res.json(result.rows);
  } catch (error) {
    console.error('getJobTracking error:', error);
    res.status(500).json({ error: 'Failed to load application tracking' });
  }
};

exports.getFreelanceProjects = async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM freelance_projects
       WHERE status IN ('published', 'imported')
       ORDER BY COALESCE(posted_date, CURRENT_DATE) DESC, updated_at DESC`
    );

    res.json(result.rows.map(normalizeFreelanceProject));
  } catch (error) {
    console.error('getFreelanceProjects error:', error);
    res.status(500).json({ error: 'Failed to load freelance projects' });
  }
};

exports.getFreelanceProjectById = async (req, res) => {
  try {
    const result = await pool.query(`SELECT * FROM freelance_projects WHERE id = $1 LIMIT 1`, [req.params.id]);
    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Freelance project not found' });
    }

    res.json(normalizeFreelanceProject(result.rows[0]));
  } catch (error) {
    console.error('getFreelanceProjectById error:', error);
    res.status(500).json({ error: 'Failed to load freelance project' });
  }
};

exports.getAdminFreelanceProjects = async (_req, res) => {
  try {
    const result = await pool.query(`SELECT * FROM freelance_projects ORDER BY updated_at DESC, id DESC`);
    res.json(result.rows.map(normalizeFreelanceProject));
  } catch (error) {
    console.error('getAdminFreelanceProjects error:', error);
    res.status(500).json({ error: 'Failed to load freelance projects' });
  }
};

exports.createFreelanceProject = async (req, res) => {
  try {
    const payload = {
      projectTitle: String(req.body.project_title || req.body.projectTitle || '').trim(),
      description: String(req.body.description || '').trim(),
      budget: req.body.budget ? Number.parseFloat(req.body.budget) : null,
      currency: String(req.body.currency || 'INR').trim() || 'INR',
      skills: parseCsvText(req.body.skills || ''),
      sourceType: ['telegram', 'manual', 'client'].includes(req.body.source_type) ? req.body.source_type : 'manual',
      sourceName: String(req.body.source_name || req.body.sourceName || '').trim(),
      sourceLink: String(req.body.source_link || req.body.sourceLink || '').trim(),
      telegramChannelId: req.body.telegram_channel_id ? Number.parseInt(req.body.telegram_channel_id, 10) : (req.body.telegramChannelId ? Number.parseInt(req.body.telegramChannelId, 10) : null),
      telegramChannelName: String(req.body.telegram_channel_name || req.body.telegramChannelName || req.body.source_name || req.body.sourceName || '').trim(),
      contactLink: String(req.body.contact_link || req.body.contactLink || '').trim(),
      workMode: String(req.body.work_mode || req.body.workMode || '').trim(),
      duration: String(req.body.duration || '').trim(),
      postedDate: req.body.posted_date || req.body.postedDate || null,
      status: ['imported', 'published', 'rejected', 'hidden'].includes(req.body.status) ? req.body.status : 'published',
      rawText: String(req.body.raw_text || req.body.rawText || '').trim(),
      rawTextHash: String(req.body.raw_text_hash || req.body.rawTextHash || '').trim()
    };

    if (!payload.projectTitle || !payload.description) {
      return res.status(400).json({ error: 'Project title and description are required' });
    }

    const result = await pool.query(
      `INSERT INTO freelance_projects (
        project_title, description, budget, currency, skills, source_type, source_name,
        source_link, telegram_channel_id, telegram_channel_name, contact_link, work_mode, duration,
        posted_date, status, import_status, raw_text, raw_text_hash, created_by
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'manual',$15,$16,$17)
      RETURNING *`,
      [
        payload.projectTitle,
        payload.description,
        Number.isFinite(payload.budget) ? payload.budget : null,
        payload.currency,
        payload.skills,
        payload.sourceType,
        payload.sourceName,
        payload.sourceLink,
        Number.isInteger(payload.telegramChannelId) ? payload.telegramChannelId : null,
        payload.telegramChannelName || payload.sourceName,
        payload.contactLink,
        payload.workMode,
        payload.duration,
        payload.postedDate,
        payload.status,
        payload.rawText,
        payload.rawTextHash,
        req.user.id
      ]
    );

    res.status(201).json(normalizeFreelanceProject(result.rows[0]));
  } catch (error) {
    console.error('createFreelanceProject error:', error);
    res.status(500).json({ error: 'Failed to save freelance project' });
  }
};

exports.updateFreelanceProject = async (req, res) => {
  try {
    const current = await pool.query(`SELECT * FROM freelance_projects WHERE id = $1`, [req.params.id]);
    if (!current.rows[0]) {
      return res.status(404).json({ error: 'Freelance project not found' });
    }

    const payload = {
      projectTitle: String(req.body.project_title || req.body.projectTitle || current.rows[0].project_title || '').trim(),
      description: String(req.body.description || current.rows[0].description || '').trim(),
      budget: req.body.budget ? Number.parseFloat(req.body.budget) : current.rows[0].budget,
      currency: String(req.body.currency || current.rows[0].currency || 'INR').trim() || 'INR',
      skills: parseCsvText(req.body.skills || current.rows[0].skills || ''),
      sourceType: ['telegram', 'manual', 'client'].includes(req.body.source_type) ? req.body.source_type : current.rows[0].source_type,
      sourceName: String(req.body.source_name || req.body.sourceName || current.rows[0].source_name || '').trim(),
      sourceLink: String(req.body.source_link || req.body.sourceLink || current.rows[0].source_link || '').trim(),
      telegramChannelId: req.body.telegram_channel_id ? Number.parseInt(req.body.telegram_channel_id, 10) : (req.body.telegramChannelId ? Number.parseInt(req.body.telegramChannelId, 10) : current.rows[0].telegram_channel_id),
      telegramChannelName: String(req.body.telegram_channel_name || req.body.telegramChannelName || current.rows[0].telegram_channel_name || current.rows[0].source_name || '').trim(),
      contactLink: String(req.body.contact_link || req.body.contactLink || current.rows[0].contact_link || '').trim(),
      workMode: String(req.body.work_mode || req.body.workMode || current.rows[0].work_mode || '').trim(),
      duration: String(req.body.duration || current.rows[0].duration || '').trim(),
      postedDate: req.body.posted_date || req.body.postedDate || current.rows[0].posted_date || null,
      status: ['imported', 'published', 'rejected', 'hidden'].includes(req.body.status) ? req.body.status : current.rows[0].status,
      rawText: String(req.body.raw_text || req.body.rawText || current.rows[0].raw_text || '').trim(),
      rawTextHash: String(req.body.raw_text_hash || req.body.rawTextHash || current.rows[0].raw_text_hash || '').trim()
    };

    const result = await pool.query(
      `UPDATE freelance_projects
       SET project_title = $1,
           description = $2,
           budget = $3,
           currency = $4,
           skills = $5,
           source_type = $6,
           source_name = $7,
           source_link = $8,
           telegram_channel_id = $9,
           telegram_channel_name = $10,
           contact_link = $11,
           work_mode = $12,
           duration = $13,
           posted_date = $14,
           status = $15,
           raw_text = $16,
           raw_text_hash = $17,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $18
       RETURNING *`,
      [
        payload.projectTitle,
        payload.description,
        Number.isFinite(Number(payload.budget)) ? Number(payload.budget) : null,
        payload.currency,
        payload.skills,
        payload.sourceType,
        payload.sourceName,
        payload.sourceLink,
        Number.isInteger(payload.telegramChannelId) ? payload.telegramChannelId : null,
        payload.telegramChannelName || payload.sourceName,
        payload.contactLink,
        payload.workMode,
        payload.duration,
        payload.postedDate,
        payload.status,
        payload.rawText,
        payload.rawTextHash,
        req.params.id
      ]
    );

    res.json(normalizeFreelanceProject(result.rows[0]));
  } catch (error) {
    console.error('updateFreelanceProject error:', error);
    res.status(500).json({ error: 'Failed to update freelance project' });
  }
};

exports.deleteFreelanceProject = async (req, res) => {
  try {
    await pool.query(`DELETE FROM freelance_projects WHERE id = $1`, [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('deleteFreelanceProject error:', error);
    res.status(500).json({ error: 'Failed to delete freelance project' });
  }
};

exports.submitFreelanceProposal = async (req, res) => {
  try {
    const payload = {
      projectId: Number.parseInt(req.body.project_id || req.body.projectId, 10),
      proposalText: String(req.body.proposal_text || req.body.proposalText || '').trim(),
      expectedBudget: req.body.expected_budget ? Number.parseFloat(req.body.expected_budget) : null,
      deliveryTime: String(req.body.delivery_time || req.body.deliveryTime || '').trim()
    };

    if (!Number.isInteger(payload.projectId) || !payload.proposalText) {
      return res.status(400).json({ error: 'Project id and proposal text are required' });
    }

    const result = await pool.query(
      `INSERT INTO freelance_proposals (project_id, user_id, proposal_text, expected_budget, delivery_time)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [payload.projectId, req.user.id, payload.proposalText, payload.expectedBudget, payload.deliveryTime]
    );

    await createNotification({
      userId: req.user.id,
      roleScope: req.user.role === 'super_admin' ? 'SUPER_ADMIN' : 'ADMIN',
      actorId: req.user.id,
      title: 'Proposal submitted',
      message: 'Your freelance proposal was submitted successfully.',
      type: NOTIFICATION_TYPES.FREELANCE_PROPOSAL_SUBMITTED,
      entityType: 'freelance_proposal',
      entityId: result.rows[0].id
    });

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('submitFreelanceProposal error:', error);
    res.status(500).json({ error: 'Failed to submit proposal' });
  }
};

exports.importTelegram = async (_req, res) => {
  try {
    const result = await fetchTelegramProjects();
    res.json({
      ...result,
      config: getTelegramImporterConfig()
    });
  } catch (error) {
    console.error('importTelegram error:', error);
    res.status(500).json({ error: 'Failed to import Telegram projects' });
  }
};

exports.importTelegramText = async (req, res) => {
  try {
    const rawText = String(req.body.rawText || req.body.raw_text || '').trim();
    if (!rawText) {
      return res.status(400).json({ error: 'rawText is required' });
    }

    const parsed = parseTelegramText(rawText, {
      sourceLink: req.body.sourceLink || req.body.source_link || '',
      postedDate: req.body.postedDate || req.body.posted_date || null
    });

    if (!parsed.project_title || !parsed.description || !parsed.contact_link || parsed.description.length < 25) {
      return res.status(400).json({ error: 'Telegram message did not pass quality rules' });
    }

    const duplicate = await pool.query(
      `SELECT id
       FROM freelance_projects
       WHERE raw_text_hash = $1
          OR (LOWER(project_title) = LOWER($2) AND source_link = $3)
       LIMIT 1`,
      [parsed.raw_text_hash, parsed.project_title, parsed.source_link]
    );

    if (duplicate.rows[0]) {
      await logAdminActivity({
        activityType: 'telegram_duplicate',
        sourceKind: 'telegram_channel',
        title: 'Duplicate Telegram project rejected',
        details: parsed.project_title,
        status: 'duplicate',
        relatedEntityType: 'freelance_project',
        relatedEntityId: duplicate.rows[0].id,
        metadata: {
          sourceLink: parsed.source_link
        },
        createdBy: req.user.id
      });
      return res.json({ duplicate: true, message: 'Duplicate Telegram project skipped.' });
    }

    const sourceName = String(req.body.sourceName || req.body.source_name || 'Telegram').trim();
    const channel = await pool.query(
      `SELECT * FROM telegram_channels
       WHERE LOWER(channel_name) = LOWER($1) OR LOWER(channel_link) = LOWER($1)
       LIMIT 1`,
      [sourceName]
    );

    const inserted = await pool.query(
      `INSERT INTO freelance_projects (
        project_title, description, budget, currency, skills, source_type, source_name,
        source_link, telegram_channel_id, telegram_channel_name, contact_link, work_mode, duration, posted_date,
        status, import_status, raw_text, raw_text_hash, created_by
      )
      VALUES ($1,$2,$3,$4,$5,'telegram',$6,$7,$8,$9,$10,$11,$12,'published','imported',$13,$14,$15)
      RETURNING *`,
      [
        parsed.project_title,
        parsed.description,
        parsed.budget,
        parsed.currency,
        parsed.skills,
        sourceName,
        parsed.source_link,
        channel.rows[0]?.id || null,
        sourceName,
        parsed.contact_link,
        parsed.work_mode,
        '',
        parsed.posted_date,
        rawText,
        parsed.raw_text_hash,
        req.user.id
      ]
    );

    if (channel.rows[0]) {
      await pool.query(
        `UPDATE telegram_channels
         SET last_synced_at = CURRENT_TIMESTAMP,
             total_imported = total_imported + 1,
             last_run_status = 'success',
             last_error = '',
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [channel.rows[0].id]
      );
    }

    await logAdminActivity({
      activityType: 'telegram_import',
      sourceKind: 'telegram_channel',
      title: 'Telegram project imported',
      details: parsed.project_title,
      status: 'success',
      relatedEntityType: 'freelance_project',
      relatedEntityId: inserted.rows[0].id,
      metadata: {
        sourceLink: parsed.source_link
      },
      createdBy: req.user.id
    });

    res.status(201).json(normalizeFreelanceProject(inserted.rows[0]));
  } catch (error) {
    console.error('importTelegramText error:', error);
    res.status(500).json({ error: 'Failed to import Telegram text' });
  }
};

exports.runProfileOptimizer = async (req, res) => {
  try {
    const payload = {
      resumeText: String(req.body.resume_text || req.body.resumeText || '').trim(),
      jdText: String(req.body.jd_text || req.body.jdText || '').trim(),
      linkedinText: String(req.body.linkedin_text || req.body.linkedinText || '').trim(),
      naukriText: String(req.body.naukri_text || req.body.naukriText || '').trim()
    };

    if (!payload.resumeText || !payload.jdText) {
      return res.status(400).json({ error: 'Resume text and JD text are required' });
    }

    const analysis = analyzeProfileOptimizerInput(payload);
    const result = await pool.query(
      `INSERT INTO profile_optimizer_runs (
        user_id, resume_text, jd_text, linkedin_text, naukri_text, ats_score,
        missing_skills, matched_skills, resume_suggestions, linkedin_suggestions, naukri_suggestions
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      RETURNING *`,
      [
        req.user.id,
        payload.resumeText,
        payload.jdText,
        payload.linkedinText,
        payload.naukriText,
        analysis.atsScore,
        analysis.missingSkills.join(', '),
        analysis.matchedSkills.join(', '),
        analysis.resumeSuggestions,
        analysis.linkedinSuggestions,
        analysis.naukriSuggestions
      ]
    );

    await createNotification({
      userId: req.user.id,
      roleScope: req.user.role === 'super_admin' ? 'SUPER_ADMIN' : 'ADMIN',
      actorId: req.user.id,
      title: 'Profile optimizer completed',
      message: `Your ${APP_NAME} profile analysis is ready.`,
      type: NOTIFICATION_TYPES.PROFILE_OPTIMIZER_COMPLETED,
      entityType: 'profile_optimizer',
      entityId: result.rows[0].id
    });

      res.status(201).json(serializeProfileOptimizerRun(result.rows[0]));
  } catch (error) {
    console.error('runProfileOptimizer error:', error);
    res.status(500).json({ error: 'Failed to run profile optimizer' });
  }
};

exports.getProfileOptimizerRun = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM profile_optimizer_runs
       WHERE id = $1 AND user_id = $2
       LIMIT 1`,
      [req.params.id, req.user.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Profile optimizer result not found' });
    }

      res.json(serializeProfileOptimizerRun(result.rows[0]));
  } catch (error) {
    console.error('getProfileOptimizerRun error:', error);
    res.status(500).json({ error: 'Failed to load optimizer result' });
  }
};

exports.listProfileOptimizerRuns = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, ats_score, created_at
       FROM profile_optimizer_runs
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user.id]
    );

      res.json(result.rows.map(serializeProfileOptimizerRun));
  } catch (error) {
    console.error('listProfileOptimizerRuns error:', error);
    res.status(500).json({ error: 'Failed to load optimizer runs' });
  }
};

exports.downloadProfileOptimizerResume = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM profile_optimizer_runs
       WHERE id = $1 AND user_id = $2
       LIMIT 1`,
      [req.params.id, req.user.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Profile optimizer result not found' });
    }

    const serialized = serializeProfileOptimizerRun(result.rows[0]);
    const downloads = buildOptimizerDownloads(result.rows[0], serialized.report);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${downloads.resumeFileName}"`);
    res.send(downloads.docxBuffer);
  } catch (error) {
    console.error('downloadProfileOptimizerResume error:', error);
    res.status(500).json({ error: 'Failed to download optimized resume' });
  }
};

exports.downloadProfileOptimizerMatchReport = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM profile_optimizer_runs
       WHERE id = $1 AND user_id = $2
       LIMIT 1`,
      [req.params.id, req.user.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Profile optimizer result not found' });
    }

    const serialized = serializeProfileOptimizerRun(result.rows[0]);
    const downloads = buildOptimizerDownloads(result.rows[0], serialized.report);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${downloads.reportFileName}"`);
    res.send(downloads.pdfBuffer);
  } catch (error) {
    console.error('downloadProfileOptimizerMatchReport error:', error);
    res.status(500).json({ error: 'Failed to download match report' });
  }
};

exports.createRecruiterEmail = async (req, res) => {
  try {
    const payload = {
      recruiterEmail: String(req.body.recruiter_email || req.body.recruiterEmail || '').trim(),
      userName: String(req.body.user_name || req.body.userName || req.user.name || '').trim(),
      phone: String(req.body.phone || req.user.phone || '').trim(),
      currentRole: String(req.body.current_role || req.body.currentRole || '').trim(),
      experience: String(req.body.experience || '').trim(),
      jdText: String(req.body.jd_text || req.body.jdText || '').trim(),
      resumeText: String(req.body.resume_text || req.body.resumeText || '').trim(),
      sendNow: Boolean(req.body.send_now || req.body.sendNow)
    };

    if (!validateEmail(payload.recruiterEmail)) {
      return res.status(400).json({ error: 'A valid recruiter email is required' });
    }

    const dailyLimitResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM recruiter_emails
       WHERE user_id = $1
         AND created_at::date = CURRENT_DATE
         AND status = 'sent'`,
      [req.user.id]
    );

    if (payload.sendNow && (dailyLimitResult.rows[0]?.total || 0) >= DEFAULT_EMAIL_RATE_LIMIT) {
      return res.status(429).json({ error: `Daily recruiter email limit of ${DEFAULT_EMAIL_RATE_LIMIT} reached` });
    }

    const subject = req.body.subject?.trim() || `Application for ${payload.currentRole || 'Target Role'} Role`;
    const body = req.body.body?.trim() || [
      `Hello Recruiter,`,
      ``,
      `I am ${payload.userName} and I am interested in the ${payload.currentRole || 'open'} role.`,
      `Experience: ${payload.experience || 'Please review my attached resume for details.'}`,
      `Relevant profile summary: ${payload.jdText.slice(0, 280) || 'I have reviewed the JD and aligned my profile accordingly.'}`,
      ``,
      `Contact: ${payload.phone || 'Please reach out by email.'}`,
      `Resume attached for your review.`,
      ``,
      `Regards,`,
      payload.userName || req.user.name || 'Candidate'
    ].join('\n');

    const emailResult = payload.sendNow
      ? await sendRecruiterEmail({ to: payload.recruiterEmail, subject, body })
      : { sent: false, status: 'draft', message: 'Draft generated successfully.' };

    const saved = await pool.query(
      `INSERT INTO recruiter_emails (user_id, recruiter_email, subject, body, jd_text, resume_text, status, sent_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING *`,
      [
        req.user.id,
        payload.recruiterEmail,
        subject,
        body,
        payload.jdText,
        payload.resumeText,
        emailResult.status,
        emailResult.sent ? new Date() : null
      ]
    );

    await createNotification({
      userId: req.user.id,
      roleScope: req.user.role === 'super_admin' ? 'SUPER_ADMIN' : 'ADMIN',
      actorId: req.user.id,
      title: emailResult.sent ? 'Recruiter email sent' : 'Recruiter email saved',
      message: emailResult.message,
      type: emailResult.sent ? NOTIFICATION_TYPES.RECRUITER_EMAIL_SENT : NOTIFICATION_TYPES.RECRUITER_EMAIL_FAILED,
      entityType: 'recruiter_email',
      entityId: saved.rows[0].id
    });

    res.status(201).json({
      ...saved.rows[0],
      preview: {
        subject,
        body
      },
      transport: emailResult
    });
  } catch (error) {
    console.error('createRecruiterEmail error:', error);
    res.status(500).json({ error: 'Failed to create recruiter email' });
  }
};

exports.getRecruiterEmailHistory = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM recruiter_emails
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    res.json(result.rows);
  } catch (error) {
    console.error('getRecruiterEmailHistory error:', error);
    res.status(500).json({ error: 'Failed to load recruiter email history' });
  }
};

exports.getMjOrbitAdminOverview = async (_req, res) => {
  try {
    await cleanupImportedCompanyJobs();
    const [
      users,
      recruiters,
      recruiterJobs,
      companyJobs,
      freelanceProjects,
      applications,
      proposals,
      savedJobs,
      telegramChannels,
      companyPortals,
      emailsSent,
      optimizerRuns,
      latestApplications,
      latestProposals,
      latestTelegramProjects,
      latestCompanyPortalJobs,
      failedImports,
      duplicateJobsRejected
    ] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS total FROM admins`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM admins WHERE role = 'admin'`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM jobs`, []),
      pool.query(`SELECT * FROM company_jobs WHERE status = 'active' ORDER BY COALESCE(last_checked_at, updated_at) DESC, id DESC`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM freelance_projects`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM candidates`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM freelance_proposals`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM saved_jobs`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM telegram_channels`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM company_portals`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM recruiter_emails WHERE status = 'sent'`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM profile_optimizer_runs`, []),
      pool.query(
        `SELECT c.id, c.full_name AS candidate_name, c.job_title, c.job_role, c.email, c.phone,
                c.resume_url, c.resume_preview_url, c.status, c.created_at AS applied_date
         FROM candidates c
         ORDER BY c.created_at DESC, c.id DESC
         LIMIT 6`
      ),
      pool.query(
        `SELECT fp.id, fp.status, fp.expected_budget, fp.delivery_time, fp.created_at AS submitted_date,
                a.name AS freelancer_name, a.email, p.project_title
         FROM freelance_proposals fp
         LEFT JOIN admins a ON a.id = fp.user_id
         LEFT JOIN freelance_projects p ON p.id = fp.project_id
         ORDER BY fp.created_at DESC, fp.id DESC
         LIMIT 6`
      ),
      pool.query(
        `SELECT id, project_title, source_name, telegram_channel_name, status, posted_date, updated_at
         FROM freelance_projects
         WHERE source_type = 'telegram'
         ORDER BY updated_at DESC, id DESC
         LIMIT 6`
      ),
      pool.query(
        `SELECT id, company_name, job_title, source_portal, status, posted_date, last_checked_at, location, apply_url, source_url
         FROM company_jobs
         WHERE status = 'active'
         ORDER BY COALESCE(last_checked_at, updated_at) DESC, id DESC`
      ),
      pool.query(
        `SELECT id, title, details, source_kind, created_at, metadata
         FROM admin_activity_logs
         WHERE status = 'failed'
         ORDER BY created_at DESC, id DESC
         LIMIT 6`
      ),
      pool.query(
        `SELECT id, title, details, source_kind, created_at, metadata
         FROM admin_activity_logs
         WHERE status = 'duplicate'
         ORDER BY created_at DESC, id DESC
         LIMIT 6`
      )
    ]);

    res.json({
      counts: {
        total_users: users.rows[0]?.total || 0,
        total_recruiters: recruiters.rows[0]?.total || 0,
        total_job_openings: recruiterJobs.rows[0]?.total || 0,
        total_company_career_jobs: companyJobs.rows.filter(isVisibleIndiaCompanyJob).length,
        total_freelance_projects: freelanceProjects.rows[0]?.total || 0,
        total_applications: applications.rows[0]?.total || 0,
        total_proposals: proposals.rows[0]?.total || 0,
        total_saved_jobs: savedJobs.rows[0]?.total || 0,
        total_telegram_channels: telegramChannels.rows[0]?.total || 0,
        total_company_portals: companyPortals.rows[0]?.total || 0,
        emails_sent: emailsSent.rows[0]?.total || 0,
        profile_optimizer_runs: optimizerRuns.rows[0]?.total || 0
      },
      latestApplications: latestApplications.rows,
      latestProposals: latestProposals.rows,
      latestTelegramProjects: latestTelegramProjects.rows,
      latestCompanyPortalJobs: latestCompanyPortalJobs.rows.filter(isVisibleIndiaCompanyJob).slice(0, 6),
      failedImports: failedImports.rows,
      duplicateJobsRejected: duplicateJobsRejected.rows
    });
  } catch (error) {
    console.error('getMjOrbitAdminOverview error:', error);
    res.status(500).json({ error: 'Failed to load MJOrbit admin overview' });
  }
};

exports.getCompanyPortals = async (_req, res) => {
  try {
    await cleanupImportedCompanyJobs();
    const [portals, jobs] = await Promise.all([
      pool.query(
        `
          SELECT
            cp.id,
            cp.company_name,
            cp.portal_url,
            cp.status,
            cp.fetch_frequency,
            cp.last_synced_at,
            cp.total_jobs_imported,
            cp.portal_access_status,
            cp.portal_access_message,
            cp.last_access_checked_at,
            cp.last_run_status,
            cp.last_error,
            cp.created_by,
            cp.created_at,
            cp.updated_at
          FROM company_portals cp
          ORDER BY cp.updated_at DESC, cp.id DESC
        `
      ),
      pool.query(`SELECT * FROM company_jobs WHERE status = 'active'`, [])
    ]);

    const totalsByPortal = jobs.rows
      .filter(isVisibleIndiaCompanyJob)
      .reduce((accumulator, row) => {
        const portalId = Number.parseInt(row.portal_id, 10);
        if (Number.isInteger(portalId)) {
          accumulator[portalId] = (accumulator[portalId] || 0) + 1;
        }
        return accumulator;
      }, {});

    res.json(
      portals.rows.map((row) => ({
        ...row,
        total_jobs_imported: totalsByPortal[row.id] || 0,
        portal_access_label: getPortalAccessStatusLabel(row.portal_access_status)
      }))
    );
  } catch (error) {
    console.error('getCompanyPortals error:', error);
    res.status(500).json({ error: 'Failed to load company portals' });
  }
};

exports.cleanupCompanyPortalImports = async (_req, res) => {
  try {
    const summary = await cleanupImportedCompanyJobs();
    res.json({
      success: true,
      cleaned: summary.cleaned || 0,
      message: `Cleaned ${summary.cleaned || 0} invalid imported company jobs.`
    });
  } catch (error) {
    console.error('cleanupCompanyPortalImports error:', error);
    res.status(500).json({ error: 'Failed to clean imported company jobs' });
  }
};

exports.createCompanyPortal = async (req, res) => {
  try {
    const payload = {
      companyName: String(req.body.company_name || req.body.companyName || '').trim(),
      portalUrl: String(req.body.portal_url || req.body.portalUrl || '').trim(),
      status: normalizeStatusText(req.body.status) === 'inactive' ? 'inactive' : 'active',
      fetchFrequency: String(req.body.fetch_frequency || req.body.fetchFrequency || 'Daily').trim() || 'Daily'
    };

    if (!payload.companyName || !payload.portalUrl) {
      return res.status(400).json({ error: 'Company name and career portal URL are required' });
    }

    if (!validateUrl(payload.portalUrl)) {
      return res.status(400).json({ error: 'Career portal URL must be a valid http or https URL' });
    }

    const result = await pool.query(
      `INSERT INTO company_portals (company_name, portal_url, status, fetch_frequency, created_by)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING *`,
      [payload.companyName, payload.portalUrl, payload.status, payload.fetchFrequency, req.user.id]
    );

    await logAdminActivity({
      activityType: 'company_portal_created',
      sourceKind: 'company_portal',
      sourceId: result.rows[0].id,
      title: 'Company portal added',
      details: `${payload.companyName} portal is ready for imports.`,
      status: 'success',
      relatedEntityType: 'company_portal',
      relatedEntityId: result.rows[0].id,
      createdBy: req.user.id
    });

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('createCompanyPortal error:', error);
    const duplicate = error?.code === '23505';
    res.status(duplicate ? 409 : 500).json({
      error: duplicate ? 'That portal URL already exists' : 'Failed to create company portal'
    });
  }
};

exports.updateCompanyPortal = async (req, res) => {
  try {
    const current = await pool.query(`SELECT * FROM company_portals WHERE id = $1`, [req.params.id]);
    if (!current.rows[0]) {
      return res.status(404).json({ error: 'Company portal not found' });
    }

    const payload = {
      companyName: String(req.body.company_name || req.body.companyName || current.rows[0].company_name || '').trim(),
      portalUrl: String(req.body.portal_url || req.body.portalUrl || current.rows[0].portal_url || '').trim(),
      status: normalizeStatusText(req.body.status || current.rows[0].status) === 'inactive' ? 'inactive' : 'active',
      fetchFrequency: String(req.body.fetch_frequency || req.body.fetchFrequency || current.rows[0].fetch_frequency || 'Daily').trim() || 'Daily'
    };

    if (!validateUrl(payload.portalUrl)) {
      return res.status(400).json({ error: 'Career portal URL must be a valid http or https URL' });
    }

    const result = await pool.query(
      `UPDATE company_portals
       SET company_name = $1,
           portal_url = $2,
           status = $3,
           fetch_frequency = $4,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5
       RETURNING *`,
      [payload.companyName, payload.portalUrl, payload.status, payload.fetchFrequency, req.params.id]
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error('updateCompanyPortal error:', error);
    res.status(500).json({ error: 'Failed to update company portal' });
  }
};

exports.deleteCompanyPortal = async (req, res) => {
  try {
    await pool.query(`DELETE FROM company_portals WHERE id = $1`, [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('deleteCompanyPortal error:', error);
    res.status(500).json({ error: 'Failed to delete company portal' });
  }
};

exports.runCompanyPortalImport = async (req, res) => {
  try {
    const portalId = req.params.id ? Number.parseInt(req.params.id, 10) : null;
    const collectorResult = await importCompanyPortals({
      portalId,
      createdBy: req.user.id
    });

    if (!collectorResult.portalsProcessed) {
      return res.status(404).json({ error: 'No active company portals found for import' });
    }

    for (const portalResult of collectorResult.results) {
      const portalAccessStatus = portalResult.portalAccessStatus || '';
      const activityStatus = portalAccessStatus && portalAccessStatus !== 'PUBLIC_JOBS_AVAILABLE' && portalAccessStatus !== 'NO_JOBS_FOUND'
        ? 'failed'
        : 'success';
      await logAdminActivity({
        activityType: 'company_import',
        sourceKind: 'company_portal',
        sourceId: portalResult.id,
        title: 'Company portal import executed',
        details: `${portalResult.company_name} import fetched ${portalResult.fetched} jobs, valid India jobs ${portalResult.totalIndiaJobs}, imported ${portalResult.imported}, skipped ${portalResult.duplicates} duplicates, skipped ${portalResult.skippedNonIndia} non-India jobs, skipped ${portalResult.skippedInvalidTitle} invalid-title jobs, skipped ${portalResult.skippedSignInRequired} sign-in-required jobs, skipped ${portalResult.skippedLocationUnknown} unknown locations${portalAccessStatus ? `, access status ${getPortalAccessStatusLabel(portalAccessStatus)}` : ''}.`,
        status: activityStatus,
        relatedEntityType: 'company_portal',
        relatedEntityId: portalResult.id,
        metadata: {
          fetched: portalResult.fetched,
          totalIndiaJobs: portalResult.totalIndiaJobs,
          imported: portalResult.imported,
          duplicates: portalResult.duplicates,
          skippedNonIndia: portalResult.skippedNonIndia,
          skippedInvalidTitle: portalResult.skippedInvalidTitle,
          skippedSignInRequired: portalResult.skippedSignInRequired,
          skippedLocationUnknown: portalResult.skippedLocationUnknown,
          totalJobsImported: portalResult.totalJobsImported,
          failed: portalResult.failed,
          portalAccessStatus,
          portalAccessMessage: portalResult.portalAccessMessage || ''
        },
        createdBy: req.user.id
      });
    }

    res.json({
      ...collectorResult,
      message: formatCompanyPortalImportSummary(collectorResult)
    });
  } catch (error) {
    console.error('runCompanyPortalImport error:', error);
    res.status(500).json({ error: 'Failed to run company portal import' });
  }
};

exports.getTelegramChannels = async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT *
       FROM telegram_channels
       ORDER BY updated_at DESC, id DESC`
    );
    res.json(result.rows);
  } catch (error) {
    console.error('getTelegramChannels error:', error);
    res.status(500).json({ error: 'Failed to load Telegram channels' });
  }
};

exports.createTelegramChannel = async (req, res) => {
  try {
    const payload = {
      channelName: String(req.body.channel_name || req.body.channelName || '').trim(),
      channelLink: String(req.body.channel_link || req.body.channelLink || '').trim(),
      sourceType: String(req.body.source_type || req.body.sourceType || 'telegram').trim().toLowerCase() || 'telegram',
      status: normalizeStatusText(req.body.status) === 'inactive' ? 'inactive' : 'active'
    };

    if (!payload.channelName || !payload.channelLink) {
      return res.status(400).json({ error: 'Channel name and username/link are required' });
    }

    if (!validateUrl(payload.channelLink) && !payload.channelLink.startsWith('@')) {
      return res.status(400).json({ error: 'Channel link must be a valid URL or @username' });
    }

    const allowedSourceTypes = ['telegram', 'whatsapp', 'slack', 'manual'];
    if (!allowedSourceTypes.includes(payload.sourceType)) {
      payload.sourceType = 'telegram';
    }

    const result = await pool.query(
      `INSERT INTO telegram_channels (channel_name, channel_link, source_type, status, created_by)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING *`,
      [payload.channelName, payload.channelLink, payload.sourceType, payload.status, req.user.id]
    );

    await logAdminActivity({
      activityType: 'telegram_channel_created',
      sourceKind: 'telegram_channel',
      sourceId: result.rows[0].id,
      title: 'Telegram channel added',
      details: `${payload.channelName} is ready for imports.`,
      status: 'success',
      relatedEntityType: 'telegram_channel',
      relatedEntityId: result.rows[0].id,
      createdBy: req.user.id
    });

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('createTelegramChannel error:', error);
    const duplicate = error?.code === '23505';
    res.status(duplicate ? 409 : 500).json({
      error: duplicate ? 'That channel link already exists' : 'Failed to create Telegram channel'
    });
  }
};

exports.updateTelegramChannel = async (req, res) => {
  try {
    const current = await pool.query(`SELECT * FROM telegram_channels WHERE id = $1`, [req.params.id]);
    if (!current.rows[0]) {
      return res.status(404).json({ error: 'Telegram channel not found' });
    }

    const payload = {
      channelName: String(req.body.channel_name || req.body.channelName || current.rows[0].channel_name || '').trim(),
      channelLink: String(req.body.channel_link || req.body.channelLink || current.rows[0].channel_link || '').trim(),
      sourceType: String(req.body.source_type || req.body.sourceType || current.rows[0].source_type || 'telegram').trim().toLowerCase() || 'telegram',
      status: normalizeStatusText(req.body.status || current.rows[0].status) === 'inactive' ? 'inactive' : 'active'
    };

    const allowedSourceTypes = ['telegram', 'whatsapp', 'slack', 'manual'];
    if (!allowedSourceTypes.includes(payload.sourceType)) {
      payload.sourceType = 'telegram';
    }

    const result = await pool.query(
      `UPDATE telegram_channels
       SET channel_name = $1,
           channel_link = $2,
           source_type = $3,
           status = $4,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5
       RETURNING *`,
      [payload.channelName, payload.channelLink, payload.sourceType, payload.status, req.params.id]
    );

    res.json(result.rows[0]);
  } catch (error) {
    console.error('updateTelegramChannel error:', error);
    res.status(500).json({ error: 'Failed to update Telegram channel' });
  }
};

exports.deleteTelegramChannel = async (req, res) => {
  try {
    await pool.query(`DELETE FROM telegram_channels WHERE id = $1`, [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('deleteTelegramChannel error:', error);
    res.status(500).json({ error: 'Failed to delete Telegram channel' });
  }
};

exports.runTelegramChannelImport = async (req, res) => {
  try {
    const channelId = req.params.id ? Number.parseInt(req.params.id, 10) : null;
    const values = [];
    const conditions = [`status = 'active'`];

    if (Number.isInteger(channelId)) {
      values.push(channelId);
      conditions.push(`id = $1`);
    }

    const channels = await pool.query(
      `SELECT * FROM telegram_channels WHERE ${conditions.join(' AND ')} ORDER BY id ASC`,
      values
    );

    if (!channels.rows.length) {
      return res.status(404).json({ error: 'No active Telegram channels found for import' });
    }

    const summary = [];
    for (const channel of channels.rows) {
      const importedStats = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM freelance_projects
         WHERE telegram_channel_id = $1 OR LOWER(telegram_channel_name) = LOWER($2)`,
        [channel.id, channel.channel_name]
      );

      await pool.query(
        `UPDATE telegram_channels
         SET last_synced_at = CURRENT_TIMESTAMP,
             total_imported = $2,
             last_run_status = CASE WHEN $2 > 0 THEN 'success' ELSE 'failed' END,
             last_error = CASE WHEN $2 > 0 THEN '' ELSE 'No imported Telegram projects found for this channel yet.' END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [channel.id, importedStats.rows[0]?.total || 0]
      );

      await logAdminActivity({
        activityType: 'telegram_import',
        sourceKind: 'telegram_channel',
        sourceId: channel.id,
        title: 'Telegram import executed',
        details: `${channel.channel_name} import status refreshed.`,
        status: importedStats.rows[0]?.total ? 'success' : 'failed',
        relatedEntityType: 'telegram_channel',
        relatedEntityId: channel.id,
        metadata: {
          imported: importedStats.rows[0]?.total || 0,
          duplicates: 0,
          rejected: 0
        },
        createdBy: req.user.id
      });

      summary.push({
        id: channel.id,
        channel_name: channel.channel_name,
        imported: importedStats.rows[0]?.total || 0,
        duplicates: 0,
        rejected: 0
      });
    }

    res.json({
      success: true,
      channelsProcessed: summary.length,
      results: summary,
      message: 'Telegram import run completed.'
    });
  } catch (error) {
    console.error('runTelegramChannelImport error:', error);
    res.status(500).json({ error: 'Failed to run Telegram import' });
  }
};

exports.getAiIntegrationProviders = async (_req, res) => {
  try {
    const [optimizerRuns, emailRuns] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS total FROM profile_optimizer_runs`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM recruiter_emails`, [])
    ]);

    res.json({
      providers: listAiProviders(),
      usageOverview: {
        profile_optimizer_runs: optimizerRuns.rows[0]?.total || 0,
        recruiter_email_runs: emailRuns.rows[0]?.total || 0
      }
    });
  } catch (error) {
    console.error('getAiIntegrationProviders error:', error);
    res.status(500).json({ error: 'Failed to load AI integration providers' });
  }
};

exports.saveAiIntegrationProvider = async (req, res) => {
  try {
    const saved = saveAiProviderConfig({
      providerName: req.body.provider_name || req.body.providerName,
      apiKey: req.body.api_key || req.body.apiKey,
      status: req.body.status,
      usageFor: req.body.usage_for || req.body.usageFor
    });
    res.status(201).json(saved);
  } catch (error) {
    console.error('saveAiIntegrationProvider error:', error);
    res.status(500).json({ error: 'Failed to save AI provider configuration' });
  }
};

exports.testAiIntegrationProvider = async (req, res) => {
  try {
    const result = testAiProviderConnection({
      providerName: req.body.provider_name || req.body.providerName,
      apiKey: req.body.api_key || req.body.apiKey
    });

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json(result);
  } catch (error) {
    console.error('testAiIntegrationProvider error:', error);
    res.status(500).json({ error: 'Failed to test AI provider configuration' });
  }
};

exports.getAdminApplications = async (req, res) => {
  try {
    const values = [];
    const conditions = ['1=1'];
    let index = 1;
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();
    const jobType = String(req.query.job_type || req.query.jobType || '').trim();

    if (search) {
      values.push(`%${search}%`);
      conditions.push(`(
        c.full_name ILIKE $${index}
        OR c.email ILIKE $${index}
        OR c.phone ILIKE $${index}
        OR c.job_title ILIKE $${index}
      )`);
      index += 1;
    }

    if (status) {
      values.push(status);
      conditions.push(`c.status = $${index++}`);
    }

    if (jobType) {
      values.push(`%${jobType}%`);
      conditions.push(`COALESCE(c.job_role, '') ILIKE $${index++}`);
    }

    buildDateFilter({
      query: req.query,
      values,
      conditions,
      column: 'c.created_at',
      startIndex: index
    });

    const result = await pool.query(
      `SELECT c.id, c.full_name AS candidate_name, c.job_title, c.job_role, c.email, c.phone,
              c.resume_url, c.resume_preview_url, c.status, c.created_at AS applied_date
       FROM candidates c
       WHERE ${conditions.join(' AND ')}
       ORDER BY c.created_at DESC, c.id DESC`,
      values
    );

    res.json(result.rows);
  } catch (error) {
    console.error('getAdminApplications error:', error);
    res.status(500).json({ error: 'Failed to load applications' });
  }
};

exports.updateAdminApplicationStatus = async (req, res) => {
  try {
    const nextStatus = String(req.body.status || '').trim();
    const allowedStatuses = ['New', 'Interview Process', 'Shortlisted', 'Selected', 'Rejected'];

    if (!allowedStatuses.includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid application status' });
    }

    const result = await pool.query(
      `UPDATE candidates
       SET status = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING id, full_name AS candidate_name, job_title, status, created_at AS applied_date`,
      [nextStatus, req.params.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Application not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('updateAdminApplicationStatus error:', error);
    res.status(500).json({ error: 'Failed to update application status' });
  }
};

exports.getAdminProposals = async (req, res) => {
  try {
    const values = [];
    const conditions = ['1=1'];
    let index = 1;
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();
    const source = String(req.query.source || '').trim();

    if (search) {
      values.push(`%${search}%`);
      conditions.push(`(
        a.name ILIKE $${index}
        OR a.email ILIKE $${index}
        OR p.project_title ILIKE $${index}
      )`);
      index += 1;
    }

    if (status) {
      values.push(status);
      conditions.push(`fp.status = $${index++}`);
    }

    if (source) {
      values.push(`%${source}%`);
      conditions.push(`COALESCE(p.source_name, '') ILIKE $${index++}`);
    }

    buildDateFilter({
      query: req.query,
      values,
      conditions,
      column: 'fp.created_at',
      startIndex: index
    });

    const result = await pool.query(
      `SELECT fp.id, a.name AS freelancer_name, a.email, p.project_title, fp.expected_budget,
              fp.delivery_time, fp.status, fp.created_at AS submitted_date, p.source_name
       FROM freelance_proposals fp
       LEFT JOIN admins a ON a.id = fp.user_id
       LEFT JOIN freelance_projects p ON p.id = fp.project_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY fp.created_at DESC, fp.id DESC`,
      values
    );

    res.json(result.rows);
  } catch (error) {
    console.error('getAdminProposals error:', error);
    res.status(500).json({ error: 'Failed to load proposals' });
  }
};

exports.updateAdminProposalStatus = async (req, res) => {
  try {
    const nextStatus = String(req.body.status || '').trim();
    const allowedStatuses = ['submitted', 'reviewed', 'accepted', 'rejected'];

    if (!allowedStatuses.includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid proposal status' });
    }

    const result = await pool.query(
      `UPDATE freelance_proposals
       SET status = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING id, project_id, user_id, status, created_at AS submitted_date`,
      [nextStatus, req.params.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Proposal not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('updateAdminProposalStatus error:', error);
    res.status(500).json({ error: 'Failed to update proposal status' });
  }
};

exports.getReportsSummary = async (req, res) => {
  try {
    const filters = {
      status: String(req.query.status || '').trim(),
      source: String(req.query.source || '').trim(),
      jobType: String(req.query.job_type || req.query.jobType || '').trim()
    };

    const [users, recruiters, recruiterJobs, companyJobs, freelanceProjects, applications, proposals, savedJobs, emails, optimizerRuns] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS total FROM admins`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM admins WHERE role = 'admin'`, []),
      pool.query(
        `SELECT COUNT(*)::int AS total
         FROM jobs
         WHERE ($1 = '' OR status = $1)
           AND ($2 = '' OR job_type ILIKE $2)`,
        [filters.status, filters.jobType ? `%${filters.jobType}%` : '']
      ),
      pool.query(
        `SELECT COUNT(*)::int AS total
         FROM company_jobs
         WHERE ($1 = '' OR status = $1)
           AND ($2 = '' OR source_portal ILIKE $2)
           AND ($3 = '' OR job_type ILIKE $3)`,
        [
          filters.status,
          filters.source ? `%${filters.source}%` : '',
          filters.jobType ? `%${filters.jobType}%` : ''
        ]
      ),
      pool.query(
        `SELECT COUNT(*)::int AS total
         FROM freelance_projects
         WHERE ($1 = '' OR status = $1)
           AND ($2 = '' OR COALESCE(source_name, telegram_channel_name, '') ILIKE $2)`,
        [filters.status, filters.source ? `%${filters.source}%` : '']
      ),
      pool.query(`SELECT COUNT(*)::int AS total FROM candidates`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM freelance_proposals WHERE ($1 = '' OR status = $1)`, [filters.status]),
      pool.query(`SELECT COUNT(*)::int AS total FROM saved_jobs`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM recruiter_emails`, []),
      pool.query(`SELECT COUNT(*)::int AS total FROM profile_optimizer_runs`, [])
    ]);

    res.json({
      total_users: users.rows[0]?.total || 0,
      total_recruiters: recruiters.rows[0]?.total || 0,
      recruiter_jobs: recruiterJobs.rows[0]?.total || 0,
      company_jobs: companyJobs.rows[0]?.total || 0,
      freelance_projects: freelanceProjects.rows[0]?.total || 0,
      applications: applications.rows[0]?.total || 0,
      proposals: proposals.rows[0]?.total || 0,
      saved_jobs: savedJobs.rows[0]?.total || 0,
      emails_sent: emails.rows[0]?.total || 0,
      profile_optimizer_runs: optimizerRuns.rows[0]?.total || 0
    });
  } catch (error) {
    console.error('getReportsSummary error:', error);
    res.status(500).json({ error: 'Failed to load reports summary' });
  }
};

exports.exportRecords = async (req, res) => {
  try {
    const type = String(req.query.type || '').trim();
    const filters = {
      fromDate: String(req.query.fromDate || req.query.from_date || '').trim(),
      toDate: String(req.query.toDate || req.query.to_date || '').trim(),
      status: String(req.query.status || '').trim(),
      source: String(req.query.source || '').trim(),
      jobType: String(req.query.job_type || req.query.jobType || '').trim()
    };

    if (!type) {
      return res.status(400).json({ error: 'Unsupported export type' });
    }

    let query = '';
    let values = [];
    let conditions = [];
    let index = 1;

    if (type === 'recruiter_jobs') {
      conditions = ['1=1'];
      if (filters.status) {
        values.push(filters.status);
        conditions.push(`status = $${index++}`);
      }
      if (filters.jobType) {
        values.push(`%${filters.jobType}%`);
        conditions.push(`job_type ILIKE $${index++}`);
      }
      buildDateFilter({ query: filters, values, conditions, column: 'created_at', startIndex: index });
      query = `SELECT *
               FROM jobs
               WHERE ${conditions.join(' AND ')}
               ORDER BY updated_at DESC`;
    } else if (type === 'company_jobs') {
      conditions = ['1=1'];
      if (filters.status) {
        values.push(filters.status);
        conditions.push(`status = $${index++}`);
      }
      if (filters.source) {
        values.push(`%${filters.source}%`);
        conditions.push(`source_portal ILIKE $${index++}`);
      }
      if (filters.jobType) {
        values.push(`%${filters.jobType}%`);
        conditions.push(`job_type ILIKE $${index++}`);
      }
      buildDateFilter({ query: filters, values, conditions, column: 'COALESCE(last_checked_at, created_at)', startIndex: index });
      query = `SELECT *
               FROM company_jobs
               WHERE ${conditions.join(' AND ')}
               ORDER BY updated_at DESC`;
    } else if (type === 'freelance_projects') {
      conditions = ['1=1'];
      if (filters.status) {
        values.push(filters.status);
        conditions.push(`status = $${index++}`);
      }
      if (filters.source) {
        values.push(`%${filters.source}%`);
        conditions.push(`COALESCE(source_name, telegram_channel_name, '') ILIKE $${index++}`);
      }
      buildDateFilter({ query: filters, values, conditions, column: 'created_at', startIndex: index });
      query = `SELECT *
               FROM freelance_projects
               WHERE ${conditions.join(' AND ')}
               ORDER BY updated_at DESC`;
    } else if (type === 'applications') {
      conditions = ['1=1'];
      if (filters.status) {
        values.push(filters.status);
        conditions.push(`status = $${index++}`);
      }
      buildDateFilter({ query: filters, values, conditions, column: 'created_at', startIndex: index });
      query = `SELECT *
               FROM candidates
               WHERE ${conditions.join(' AND ')}
               ORDER BY created_at DESC`;
    } else if (type === 'proposals') {
      conditions = ['1=1'];
      if (filters.status) {
        values.push(filters.status);
        conditions.push(`fp.status = $${index++}`);
      }
      buildDateFilter({ query: filters, values, conditions, column: 'fp.created_at', startIndex: index });
      query = `SELECT fp.*, a.name AS freelancer_name, a.email, p.project_title
               FROM freelance_proposals fp
               LEFT JOIN admins a ON a.id = fp.user_id
               LEFT JOIN freelance_projects p ON p.id = fp.project_id
               WHERE ${conditions.join(' AND ')}
               ORDER BY fp.created_at DESC`;
    } else if (type === 'users') {
      query = `SELECT id, name, email, phone, role, status, created_at
               FROM admins
               ORDER BY created_at DESC`;
    } else if (type === 'email_history' || type === 'recruiter_emails') {
      conditions = ['1=1'];
      buildDateFilter({ query: filters, values, conditions, column: 'created_at', startIndex: index });
      query = `SELECT *
               FROM recruiter_emails
               WHERE ${conditions.join(' AND ')}
               ORDER BY created_at DESC`;
    } else if (type === 'optimizer_history' || type === 'profile_optimizer_runs') {
      conditions = ['1=1'];
      buildDateFilter({ query: filters, values, conditions, column: 'created_at', startIndex: index });
      query = `SELECT *
               FROM profile_optimizer_runs
               WHERE ${conditions.join(' AND ')}
               ORDER BY created_at DESC`;
    } else {
      return res.status(400).json({ error: 'Unsupported export type' });
    }

    const rows = await pool.query(query, values);
    res.json({
      type,
      count: rows.rows.length,
      rows: rows.rows
    });
  } catch (error) {
    console.error('exportRecords error:', error);
    res.status(500).json({ error: 'Failed to export records' });
  }
};
