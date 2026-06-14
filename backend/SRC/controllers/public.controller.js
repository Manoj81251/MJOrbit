const fs = require('fs');
const path = require('path');

const pool = require('../config/db');
const { NOTIFICATION_TYPES, createNotification } = require('../services/notification.service');
const { ensureCandidateResumePreview, generateResumePreview } = require('../services/resumePreview.service');
const {
  deleteStoredFile,
  persistUploadedFileFromUrl
} = require('../services/uploadedFile.service');
const { getUploadPathFromUrl } = require('../utils/upload-paths');

const validAdPages = new Set(['recruiter_dashboard', 'public_jobs']);

async function cleanupUploadedApplicationFiles(files = {}, previewUrl = '') {
  const resumeFileName = files?.resume?.[0]?.filename;
  const extraFileName = files?.extra_file?.[0]?.filename;

  for (const fileName of [resumeFileName, extraFileName]) {
    if (!fileName) {
      continue;
    }

    const uploadPath = getUploadPathFromUrl(`/uploads/${fileName}`);
    if (fs.existsSync(uploadPath)) {
      fs.unlinkSync(uploadPath);
    }

    await deleteStoredFile(`/uploads/${fileName}`);
  }

  if (previewUrl) {
    const previewPath = getUploadPathFromUrl(previewUrl);
    if (fs.existsSync(previewPath)) {
      fs.unlinkSync(previewPath);
    }

    await deleteStoredFile(previewUrl);
  }
}

async function findExistingCandidate(client, { adminId, jobId, email, phone }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedPhone = String(phone || '').replace(/\D+/g, '');

  if (!normalizedEmail && !normalizedPhone) {
    return null;
  }

  const result = await client.query(
    `SELECT *
     FROM candidates
     WHERE admin_id = $1
       AND job_id = $2
       AND (
         ($3 <> '' AND LOWER(TRIM(COALESCE(email, ''))) = $3)
         OR ($4 <> '' AND REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g') = $4)
       )
     ORDER BY created_at ASC, id ASC
     LIMIT 1`,
    [adminId, jobId, normalizedEmail, normalizedPhone]
  );

  return result.rows[0] || null;
}

async function insertPublicApplication({ job, body, files }) {
  const {
    full_name,
    email,
    phone,
    skills,
    experience,
    location,
    preferred_role,
    source,
    hybrid,
    relocate,
    contract_type,
    job_title,
    job_role,
    linkedin_url,
    visa,
    job_description
  } = body;
  const workPreferenceValue = hybrid || '';
  const legacyHybridValue = /(^|,\s*)Hybrid(\s*,|$)/i.test(workPreferenceValue);
  const legacyRelocateValue = /(^|,\s*)Local(\s*,|$)/i.test(workPreferenceValue);

  if (!full_name || !email || !phone || !linkedin_url) {
    return { status: 400, body: { error: 'Required fields missing' } };
  }

  if (!job || job.status !== 'Active') {
    return { status: 404, body: { error: 'Job not found' } };
  }

  const resume = files?.resume?.[0]?.filename
    ? `/uploads/${files.resume[0].filename}`
    : null;
  const extraFile = files?.extra_file?.[0]?.filename
    ? `/uploads/${files.extra_file[0].filename}`
    : null;

  if (!resume) {
    return { status: 400, body: { error: 'Resume is required' } };
  }

  const client = await pool.connect();
  let resumePreviewUrl = '';

  try {
    await client.query('BEGIN');
    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
      `candidate_apply:${job.admin_id}:${job.id}:${String(email || '').trim().toLowerCase()}:${String(phone || '').replace(/\D+/g, '')}`
    ]);

    const duplicateCandidate = await findExistingCandidate(client, {
      adminId: job.admin_id,
      jobId: job.id,
      email,
      phone
    });

    if (duplicateCandidate) {
      await client.query('ROLLBACK');
      await cleanupUploadedApplicationFiles(files);

      const existingCandidate = await ensureCandidateResumePreview(duplicateCandidate);
      return {
        status: 409,
        body: {
          success: true,
          duplicate: true,
          message: 'You have already applied for this job.',
          data: existingCandidate
        }
      };
    }

    resumePreviewUrl = await generateResumePreview(resume);

    await persistUploadedFileFromUrl(resume, {
      client,
      originalName: files?.resume?.[0]?.originalname || path.basename(resume),
      mimeType: files?.resume?.[0]?.mimetype || ''
    });

    if (extraFile) {
      await persistUploadedFileFromUrl(extraFile, {
        client,
        originalName: files?.extra_file?.[0]?.originalname || path.basename(extraFile),
        mimeType: files?.extra_file?.[0]?.mimetype || ''
      });
    }

    if (resumePreviewUrl && resumePreviewUrl !== resume) {
      await persistUploadedFileFromUrl(resumePreviewUrl, {
        client,
        originalName: path.basename(resumePreviewUrl),
        mimeType: 'application/pdf'
      });
    }

    const result = await client.query(
      `INSERT INTO candidates (
        full_name,
        email,
        phone,
        skills,
        experience,
        location,
        preferred_role,
        source,
        hybrid,
        relocate,
        resume_url,
        resume_preview_url,
        extra_file,
        job_id,
        admin_id,
        job_title,
        job_role,
        linkedin_url,
        job_description,
        job_location,
        work_preference,
        contract_type,
        visa,
        status,
        created_at,
        updated_at
      )
      VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
      )
      RETURNING *`,
      [
        full_name,
        email,
        phone,
        skills || '',
        experience || null,
        location || '',
        preferred_role || job.job_title,
        source || 'Public Job Link',
        legacyHybridValue,
        relocate === 'true' ? true : legacyRelocateValue,
        resume,
        resumePreviewUrl,
        extraFile,
        job.id,
        job.admin_id,
        job_title || job.job_title,
        job_role || job.job_role || 'General',
        linkedin_url || '',
        job_description || job.job_description || '',
        job.location || '',
        workPreferenceValue,
        contract_type || '',
        visa || '',
        'New'
      ]
    );

    await client.query('COMMIT');
    const candidateWithPreview = await ensureCandidateResumePreview(result.rows[0]);

    await Promise.all([
      createNotification({
        userId: job.admin_id,
        roleScope: 'ADMIN',
        title: 'New candidate application',
        message: `${full_name} applied for ${job.job_title}.`,
        type: NOTIFICATION_TYPES.APPLICATION_CREATED,
        entityType: 'candidate',
        entityId: result.rows[0].id
      }),
      createNotification({
        userId: job.admin_id,
        roleScope: 'ADMIN',
        title: 'Resume uploaded',
        message: `${full_name} uploaded a resume for ${job.job_title}.`,
        type: NOTIFICATION_TYPES.RESUME_UPLOADED,
        entityType: 'candidate',
        entityId: result.rows[0].id
      })
    ]);

    return {
      status: 201,
      body: {
        success: true,
        message: 'Application submitted successfully',
        data: candidateWithPreview
      }
    };
  } catch (error) {
    await client.query('ROLLBACK');
    await cleanupUploadedApplicationFiles(files, resumePreviewUrl);
    throw error;
  } finally {
    client.release();
  }
}

exports.getActiveAds = async (req, res) => {
  try {
    const requestedPage = validAdPages.has(req.query.page) ? req.query.page : 'public_jobs';
    const result = await pool.query(
      `SELECT id, title, description, image_url, link_url, target_page, status, start_date, end_date
       FROM ads
       WHERE status = 'Active'
         AND CURRENT_DATE BETWEEN start_date AND end_date
         AND target_page IN ($1, 'both')
       ORDER BY start_date DESC, id DESC`,
      [requestedPage]
    );

    res.json(result.rows);
  } catch (error) {
    console.error('getActiveAds error:', error);
    res.status(500).json({ error: 'Failed to load ads' });
  }
};

exports.getPublicJobs = async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT jobs.id, jobs.admin_id, jobs.application_name, jobs.company_name, jobs.logo_url, jobs.job_title,
              COALESCE(NULLIF(TRIM(jobs.job_role), ''), 'General') AS job_role,
              jr.id AS role_id,
              jobs.location, jobs.salary, jobs.job_type, jobs.vacancies,
              jobs.skills, jobs.experience, jobs.job_description, jobs.public_slug, jobs.status, jobs.created_at, jobs.updated_at
       FROM jobs
       LEFT JOIN job_roles jr
         ON LOWER(COALESCE(NULLIF(TRIM(jobs.job_role), ''), 'General')) = LOWER(jr.role_name)
       WHERE jobs.status = 'Active'
       ORDER BY jobs.updated_at DESC, jobs.id DESC`
    );

    res.json(result.rows);
  } catch (error) {
    console.error('getPublicJobs error:', error);
    res.status(500).json({ error: 'Failed to load jobs' });
  }
};

exports.getPublicJobRoles = async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         jr.role_name,
         COUNT(j.id)::int AS job_count
       FROM job_roles jr
       LEFT JOIN jobs j
         ON LOWER(COALESCE(NULLIF(TRIM(j.job_role), ''), 'General')) = LOWER(jr.role_name)
        AND j.status = 'Active'
       GROUP BY jr.role_name
       HAVING COUNT(j.id) > 0
       ORDER BY job_count DESC, jr.role_name ASC`
    );

    res.json(result.rows);
  } catch (error) {
    console.error('getPublicJobRoles error:', error);
    res.status(500).json({ error: 'Failed to load public job roles' });
  }
};

exports.getPublicJobsByRole = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT jobs.id, jobs.admin_id, jobs.application_name, jobs.company_name, jobs.logo_url, jobs.job_title,
              COALESCE(NULLIF(TRIM(jobs.job_role), ''), 'General') AS job_role,
              jr.id AS role_id,
              jobs.location, jobs.salary, jobs.job_type, jobs.vacancies,
              jobs.skills, jobs.experience, jobs.job_description, jobs.public_slug, jobs.status, jobs.created_at, jobs.updated_at
       FROM jobs
       LEFT JOIN job_roles jr
         ON LOWER(COALESCE(NULLIF(TRIM(jobs.job_role), ''), 'General')) = LOWER(jr.role_name)
       WHERE jobs.status = 'Active'
         AND LOWER(COALESCE(NULLIF(TRIM(jobs.job_role), ''), 'General')) = LOWER($1)
       ORDER BY jobs.updated_at DESC, jobs.id DESC`,
      [decodeURIComponent(req.params.roleName)]
    );

    res.json(result.rows);
  } catch (error) {
    console.error('getPublicJobsByRole error:', error);
    res.status(500).json({ error: 'Failed to load jobs for selected role' });
  }
};

exports.getPublicJobById = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT jobs.id, jobs.admin_id, jobs.application_name, jobs.company_name, jobs.logo_url, jobs.job_title,
              COALESCE(NULLIF(TRIM(jobs.job_role), ''), 'General') AS job_role,
              jr.id AS role_id,
              jobs.location, jobs.salary, jobs.job_type, jobs.vacancies,
              jobs.skills, jobs.experience, jobs.job_description, jobs.public_slug, jobs.status, jobs.created_at, jobs.updated_at
       FROM jobs
       LEFT JOIN job_roles jr
         ON LOWER(COALESCE(NULLIF(TRIM(jobs.job_role), ''), 'General')) = LOWER(jr.role_name)
       WHERE jobs.id = $1 AND jobs.status = 'Active'`,
      [req.params.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Job not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('getPublicJobById error:', error);
    res.status(500).json({ error: 'Failed to load job' });
  }
};

exports.getPublicJobBySlug = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT jobs.id, jobs.admin_id, jobs.application_name, jobs.company_name, jobs.logo_url, jobs.job_title,
              COALESCE(NULLIF(TRIM(jobs.job_role), ''), 'General') AS job_role,
              jr.id AS role_id,
              jobs.location, jobs.salary, jobs.job_type, jobs.vacancies,
              jobs.skills, jobs.experience, jobs.job_description, jobs.public_slug, jobs.status, jobs.created_at, jobs.updated_at
       FROM jobs
       LEFT JOIN job_roles jr
         ON LOWER(COALESCE(NULLIF(TRIM(jobs.job_role), ''), 'General')) = LOWER(jr.role_name)
       WHERE jobs.public_slug = $1 AND jobs.status = 'Active'`,
      [req.params.slug]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Job not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('getPublicJobBySlug error:', error);
    res.status(500).json({ error: 'Failed to load public job' });
  }
};

exports.applyToPublicJob = async (req, res) => {
  try {
    const jobResult = await pool.query(
      `SELECT id, admin_id, job_title,
              COALESCE(NULLIF(TRIM(job_role), ''), 'General') AS job_role,
              location, job_description, status
       FROM jobs
       WHERE public_slug = $1`,
      [req.params.slug]
    );

    const job = jobResult.rows[0];
    const response = await insertPublicApplication({
      job,
      body: req.body,
      files: req.files
    });

    res.status(response.status).json(response.body);
  } catch (error) {
    console.error('applyToPublicJob error:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
};

exports.applyToPublicJobById = async (req, res) => {
  try {
    const jobResult = await pool.query(
      `SELECT id, admin_id, job_title,
              COALESCE(NULLIF(TRIM(job_role), ''), 'General') AS job_role,
              location, job_description, status
       FROM jobs
       WHERE id = $1`,
      [req.params.id]
    );

    const response = await insertPublicApplication({
      job: jobResult.rows[0],
      body: req.body,
      files: req.files
    });

    res.status(response.status).json(response.body);
  } catch (error) {
    console.error('applyToPublicJobById error:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
};
