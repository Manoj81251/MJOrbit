const pool = require('../config/db');
const { APP_NAME } = require('../config/mjorbit');
const { hashPassword } = require('../utils/auth');

const DEFAULT_SUPER_ADMIN_PHONE = process.env.SUPER_ADMIN_PHONE || '9999999999';
const DEFAULT_SUPER_ADMIN_NAME = process.env.SUPER_ADMIN_NAME || 'Super Admin';
const DEFAULT_SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD?.trim() || '';
const DEFAULT_SUPER_ADMIN_EMAIL = process.env.SUPER_ADMIN_EMAIL?.trim() || '';
const DEFAULT_SUPER_ADMIN_FALLBACK_EMAIL = 'admin@mjorbit.com';
const DEFAULT_JOB_ROLES = [
  'General',
  'QA Analyst',
  'Development',
  'API Testing',
  'DevOps',
  'Data Analyst',
  'Cyber Security',
  'Other'
];

async function ensureCandidatesColumns() {
  await pool.query(`
    ALTER TABLE candidates
    ADD COLUMN IF NOT EXISTS full_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS email VARCHAR(255),
    ADD COLUMN IF NOT EXISTS phone VARCHAR(50),
    ADD COLUMN IF NOT EXISTS preferred_role VARCHAR(255) DEFAULT '',
    ADD COLUMN IF NOT EXISTS source VARCHAR(255) DEFAULT '',
    ADD COLUMN IF NOT EXISTS hybrid TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS relocate VARCHAR(255) DEFAULT '',
    ADD COLUMN IF NOT EXISTS resume_url TEXT,
    ADD COLUMN IF NOT EXISTS resume_preview_url TEXT,
    ADD COLUMN IF NOT EXISTS extra_file TEXT,
    ADD COLUMN IF NOT EXISTS job_id INTEGER,
    ADD COLUMN IF NOT EXISTS admin_id INTEGER,
    ADD COLUMN IF NOT EXISTS job_title VARCHAR(255) DEFAULT '',
    ADD COLUMN IF NOT EXISTS job_role VARCHAR(255) DEFAULT 'General',
    ADD COLUMN IF NOT EXISTS job_description TEXT,
    ADD COLUMN IF NOT EXISTS job_location VARCHAR(255) DEFAULT '',
    ADD COLUMN IF NOT EXISTS work_preference TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS contract_type VARCHAR(100) DEFAULT '',
    ADD COLUMN IF NOT EXISTS visa VARCHAR(255) DEFAULT '',
    ADD COLUMN IF NOT EXISTS linkedin_url TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS skills TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS experience VARCHAR(255) DEFAULT '',
    ADD COLUMN IF NOT EXISTS location VARCHAR(255) DEFAULT '',
    ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'New',
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  `);

  await pool.query(`
    ALTER TABLE candidates
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  `);
}

async function ensureAdminsColumns() {
  await pool.query(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE table_name = 'admins'
          AND constraint_type = 'CHECK'
          AND constraint_name = 'admins_role_check'
      ) THEN
        ALTER TABLE admins DROP CONSTRAINT admins_role_check;
      END IF;
    EXCEPTION
      WHEN undefined_object THEN NULL;
    END $$;
  `);

  await pool.query(`
    ALTER TABLE admins
    ADD CONSTRAINT admins_role_check
    CHECK (role IN ('super_admin', 'admin', 'user'))
  `).catch(() => null);

  await pool.query(`
    ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS email TEXT
  `);

  await pool.query(`
    ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS password_hash TEXT
  `);

  await pool.query(`
    ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS status TEXT
  `);

  await pool.query(`
    ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS bio TEXT
  `);

  await pool.query(`
    ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS photo_url TEXT
  `);

  await pool.query(`
    ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  `);

  await pool.query(`
    ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS experience TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS skills TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS preferred_location TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS preferred_job_type TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS linkedin_url TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS naukri_url TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS resume_url TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS "current_role" TEXT DEFAULT ''
  `);

  const legacyAdminsResult = await pool.query(`
    SELECT id, password
    FROM admins
    WHERE (password_hash IS NULL OR TRIM(password_hash) = '')
      AND password IS NOT NULL
      AND TRIM(password) <> ''
  `);

  for (const admin of legacyAdminsResult.rows) {
    await pool.query(
      `UPDATE admins
       SET password_hash = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [hashPassword(admin.password), admin.id]
    );
  }

  await pool.query(`
    UPDATE admins
    SET status = 'active'
    WHERE status IS NULL OR TRIM(status) = ''
  `);

  await pool.query(`
    UPDATE admins
    SET bio = ''
    WHERE bio IS NULL
  `);

  await pool.query(`
    UPDATE admins
    SET photo_url = ''
    WHERE photo_url IS NULL
  `);

  await pool.query(`
    UPDATE admins
    SET experience = COALESCE(experience, ''),
        skills = COALESCE(skills, ''),
        preferred_location = COALESCE(preferred_location, ''),
        preferred_job_type = COALESCE(preferred_job_type, ''),
        linkedin_url = COALESCE(linkedin_url, ''),
        naukri_url = COALESCE(naukri_url, ''),
        resume_url = COALESCE(resume_url, ''),
        "current_role" = COALESCE("current_role", '')
    WHERE experience IS NULL
       OR skills IS NULL
       OR preferred_location IS NULL
       OR preferred_job_type IS NULL
       OR linkedin_url IS NULL
       OR naukri_url IS NULL
       OR resume_url IS NULL
       OR "current_role" IS NULL
  `);
}

async function ensureMjOrbitTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS company_jobs (
      id SERIAL PRIMARY KEY,
      company_name VARCHAR(255) NOT NULL,
      job_title VARCHAR(255) NOT NULL,
      location VARCHAR(255) DEFAULT '',
      country VARCHAR(100) DEFAULT '',
      experience VARCHAR(255) DEFAULT '',
      skills TEXT DEFAULT '',
      job_description TEXT DEFAULT '',
      apply_url TEXT NOT NULL,
      source_url TEXT DEFAULT '',
      company_logo TEXT DEFAULT '',
      source_company VARCHAR(255) DEFAULT '',
      job_type VARCHAR(100) DEFAULT '',
      work_mode VARCHAR(100) DEFAULT '',
      posted_date DATE,
      status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'expired', 'hidden')),
      imported_at TIMESTAMP,
      sync_status VARCHAR(20) NOT NULL DEFAULT 'manual'
        CHECK (sync_status IN ('manual', 'imported', 'synced')),
      created_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS company_portals (
      id SERIAL PRIMARY KEY,
      company_name VARCHAR(255) NOT NULL,
      portal_url TEXT NOT NULL UNIQUE,
      status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'inactive')),
      fetch_frequency VARCHAR(100) NOT NULL DEFAULT 'Daily',
      last_synced_at TIMESTAMP,
      total_jobs_imported INTEGER NOT NULL DEFAULT 0,
      portal_access_status VARCHAR(60) NOT NULL DEFAULT '',
      portal_access_message TEXT DEFAULT '',
      last_access_checked_at TIMESTAMP,
      last_run_status VARCHAR(20) NOT NULL DEFAULT 'idle'
        CHECK (last_run_status IN ('idle', 'success', 'failed')),
      last_error TEXT DEFAULT '',
      created_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    ALTER TABLE company_portals
    ADD COLUMN IF NOT EXISTS portal_access_status VARCHAR(60) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS portal_access_message TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS last_access_checked_at TIMESTAMP
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS telegram_channels (
      id SERIAL PRIMARY KEY,
      channel_name VARCHAR(255) NOT NULL,
      channel_link TEXT NOT NULL UNIQUE,
      source_type VARCHAR(40) NOT NULL DEFAULT 'telegram'
        CHECK (source_type IN ('telegram', 'whatsapp', 'slack', 'manual')),
      status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'inactive')),
      last_synced_at TIMESTAMP,
      total_imported INTEGER NOT NULL DEFAULT 0,
      total_duplicates INTEGER NOT NULL DEFAULT 0,
      total_rejected INTEGER NOT NULL DEFAULT 0,
      last_run_status VARCHAR(20) NOT NULL DEFAULT 'idle'
        CHECK (last_run_status IN ('idle', 'success', 'failed')),
      last_error TEXT DEFAULT '',
      created_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS saved_jobs (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
      job_type VARCHAR(20) NOT NULL CHECK (job_type IN ('recruiter', 'company', 'freelance')),
      job_id INTEGER NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (user_id, job_type, job_id)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS job_tracking (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
      job_type VARCHAR(20) NOT NULL CHECK (job_type IN ('recruiter', 'company', 'freelance')),
      job_id INTEGER NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'saved'
        CHECK (status IN ('saved', 'applied', 'interview', 'rejected', 'selected')),
      notes TEXT DEFAULT '',
      applied_date TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (user_id, job_type, job_id)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS freelance_projects (
      id SERIAL PRIMARY KEY,
      project_title VARCHAR(255) NOT NULL,
      description TEXT NOT NULL,
      budget NUMERIC(12,2),
      currency VARCHAR(10) DEFAULT 'INR',
      skills TEXT DEFAULT '',
      source_type VARCHAR(20) NOT NULL DEFAULT 'manual'
        CHECK (source_type IN ('telegram', 'manual', 'client')),
      source_name VARCHAR(255) DEFAULT '',
      source_link TEXT DEFAULT '',
      contact_link TEXT DEFAULT '',
      work_mode VARCHAR(100) DEFAULT '',
      duration VARCHAR(100) DEFAULT '',
      posted_date DATE,
      status VARCHAR(20) NOT NULL DEFAULT 'published'
        CHECK (status IN ('imported', 'published', 'rejected', 'hidden')),
      raw_text TEXT DEFAULT '',
      raw_text_hash VARCHAR(128) DEFAULT '',
      created_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    ALTER TABLE freelance_projects
    ADD COLUMN IF NOT EXISTS telegram_channel_id INTEGER REFERENCES telegram_channels(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS telegram_channel_name VARCHAR(255) DEFAULT '',
    ADD COLUMN IF NOT EXISTS import_status VARCHAR(20) NOT NULL DEFAULT 'manual'
  `);

  await pool.query(`
    UPDATE freelance_projects
    SET telegram_channel_name = COALESCE(NULLIF(TRIM(telegram_channel_name), ''), source_name, 'Manual Import')
    WHERE telegram_channel_name IS NULL OR TRIM(telegram_channel_name) = ''
  `);

  await pool.query(`
    UPDATE freelance_projects
    SET import_status = 'manual'
    WHERE import_status IS NULL OR TRIM(import_status) = ''
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_activity_logs (
      id SERIAL PRIMARY KEY,
      activity_type VARCHAR(60) NOT NULL,
      source_kind VARCHAR(40) NOT NULL DEFAULT 'system',
      source_id INTEGER,
      title VARCHAR(255) NOT NULL,
      details TEXT DEFAULT '',
      status VARCHAR(20) NOT NULL DEFAULT 'info'
        CHECK (status IN ('info', 'success', 'failed', 'duplicate', 'rejected')),
      related_entity_type VARCHAR(60) DEFAULT '',
      related_entity_id INTEGER,
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    ALTER TABLE company_jobs
    ADD COLUMN IF NOT EXISTS portal_id INTEGER REFERENCES company_portals(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS source_portal VARCHAR(255) DEFAULT '',
    ADD COLUMN IF NOT EXISTS last_checked_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS import_status VARCHAR(20) NOT NULL DEFAULT 'manual',
    ADD COLUMN IF NOT EXISTS country VARCHAR(100) DEFAULT '',
    ADD COLUMN IF NOT EXISTS source_company VARCHAR(255) DEFAULT '',
    ADD COLUMN IF NOT EXISTS imported_at TIMESTAMP,
    ADD COLUMN IF NOT EXISTS sync_status VARCHAR(20) NOT NULL DEFAULT 'manual'
  `);

  await pool.query(`
    UPDATE company_jobs
    SET source_portal = COALESCE(NULLIF(TRIM(source_portal), ''), company_name, 'Manual Import')
    WHERE source_portal IS NULL OR TRIM(source_portal) = ''
  `);

  await pool.query(`
    UPDATE company_jobs
    SET import_status = 'manual'
    WHERE import_status IS NULL OR TRIM(import_status) = ''
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS freelance_proposals (
      id SERIAL PRIMARY KEY,
      project_id INTEGER NOT NULL REFERENCES freelance_projects(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
      proposal_text TEXT NOT NULL,
      expected_budget NUMERIC(12,2),
      delivery_time VARCHAR(100) DEFAULT '',
      status VARCHAR(20) NOT NULL DEFAULT 'submitted'
        CHECK (status IN ('submitted', 'reviewed', 'accepted', 'rejected')),
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS profile_optimizer_runs (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
      resume_text TEXT DEFAULT '',
      jd_text TEXT DEFAULT '',
      linkedin_text TEXT DEFAULT '',
      naukri_text TEXT DEFAULT '',
      ats_score INTEGER NOT NULL DEFAULT 0,
      missing_skills TEXT DEFAULT '',
      matched_skills TEXT DEFAULT '',
      resume_suggestions TEXT DEFAULT '',
      linkedin_suggestions TEXT DEFAULT '',
      naukri_suggestions TEXT DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS recruiter_emails (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
      recruiter_email VARCHAR(255) NOT NULL,
      subject VARCHAR(255) NOT NULL,
      body TEXT NOT NULL,
      jd_text TEXT DEFAULT '',
      resume_text TEXT DEFAULT '',
      status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'sent', 'failed')),
      sent_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_company_jobs_status ON company_jobs(status)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_company_jobs_portal_id ON company_jobs(portal_id)
  `);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_company_jobs_apply_url ON company_jobs(apply_url)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_saved_jobs_user_id ON saved_jobs(user_id)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_job_tracking_user_id ON job_tracking(user_id)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_freelance_projects_status ON freelance_projects(status)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_freelance_projects_channel_id ON freelance_projects(telegram_channel_id)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_freelance_projects_source_type ON freelance_projects(source_type)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_freelance_proposals_project_id ON freelance_proposals(project_id)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_profile_optimizer_runs_user_id ON profile_optimizer_runs(user_id)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_recruiter_emails_user_id ON recruiter_emails(user_id)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_company_portals_status ON company_portals(status)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_company_portals_last_synced ON company_portals(last_synced_at DESC)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_telegram_channels_status ON telegram_channels(status)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_telegram_channels_last_synced ON telegram_channels(last_synced_at DESC)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_created_at ON admin_activity_logs(created_at DESC)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_status ON admin_activity_logs(status)
  `);
}

async function ensureDatabaseSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255),
      phone VARCHAR(30) NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role VARCHAR(20) NOT NULL CHECK (role IN ('super_admin', 'admin')),
      status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
      bio TEXT DEFAULT '',
      photo_url TEXT DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS email VARCHAR(255)
  `);

  await ensureAdminsColumns();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS password_requests (
      id SERIAL PRIMARY KEY,
      admin_id INTEGER REFERENCES admins(id) ON DELETE CASCADE,
      phone VARCHAR(30) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'resolved')),
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      resolved_at TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS help_requests (
      id SERIAL PRIMARY KEY,
      admin_id INTEGER REFERENCES admins(id) ON DELETE CASCADE,
      request_type VARCHAR(40) NOT NULL DEFAULT 'Query',
      requester_name VARCHAR(255) NOT NULL DEFAULT '',
      contact_info VARCHAR(255) NOT NULL DEFAULT '',
      subject VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'New'
        CHECK (status IN ('New', 'In Review', 'Resolved')),
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    ALTER TABLE help_requests
    DROP CONSTRAINT IF EXISTS help_requests_status_check
  `);

  await pool.query(`
    ALTER TABLE help_requests
    ADD COLUMN IF NOT EXISTS admin_id INTEGER REFERENCES admins(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS request_type VARCHAR(40) NOT NULL DEFAULT 'Query',
    ADD COLUMN IF NOT EXISTS requester_name VARCHAR(255) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS contact_info VARCHAR(255) NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS subject VARCHAR(255) NOT NULL DEFAULT 'Support request',
    ADD COLUMN IF NOT EXISTS message TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'New',
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  `);

  await pool.query(`
    UPDATE help_requests
    SET request_type = COALESCE(NULLIF(TRIM(request_type), ''), 'Query'),
        requester_name = COALESCE(NULLIF(TRIM(requester_name), ''), 'Recruiter'),
        contact_info = COALESCE(NULLIF(TRIM(contact_info), ''), ''),
        status = CASE
          WHEN status IN ('New', 'In Review', 'Resolved') THEN status
          WHEN status = 'closed' THEN 'Resolved'
          ELSE 'New'
        END
  `);

  await pool.query(`
    ALTER TABLE help_requests
    ADD CONSTRAINT help_requests_status_check
    CHECK (status IN ('New', 'In Review', 'Resolved'))
  `).catch((error) => {
    if (error?.code !== '42710') {
      throw error;
    }
  });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS jobs (
      id SERIAL PRIMARY KEY,
      admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      application_name VARCHAR(255) NOT NULL DEFAULT '${APP_NAME}',
      company_name VARCHAR(255) NOT NULL DEFAULT '${APP_NAME}',
      logo_url TEXT,
      job_title VARCHAR(255) NOT NULL,
      job_role VARCHAR(255) NOT NULL DEFAULT 'General',
      location VARCHAR(255) DEFAULT '',
      salary VARCHAR(255) DEFAULT '',
      job_type VARCHAR(100) DEFAULT '',
      vacancies INTEGER NOT NULL DEFAULT 1,
      skills TEXT,
      experience VARCHAR(255),
      job_description TEXT,
      public_slug VARCHAR(255) UNIQUE,
      public_token VARCHAR(255),
      status VARCHAR(20) NOT NULL DEFAULT 'Active',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    ALTER TABLE jobs
    ADD COLUMN IF NOT EXISTS admin_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS company_name VARCHAR(255) NOT NULL DEFAULT '${APP_NAME}',
    ADD COLUMN IF NOT EXISTS public_slug VARCHAR(255),
    ADD COLUMN IF NOT EXISTS public_token VARCHAR(255),
    ADD COLUMN IF NOT EXISTS application_name VARCHAR(255) NOT NULL DEFAULT '${APP_NAME}',
    ADD COLUMN IF NOT EXISTS logo_url TEXT,
    ADD COLUMN IF NOT EXISTS job_role VARCHAR(255) NOT NULL DEFAULT 'General',
    ADD COLUMN IF NOT EXISTS location VARCHAR(255) DEFAULT '',
    ADD COLUMN IF NOT EXISTS salary VARCHAR(255) DEFAULT '',
    ADD COLUMN IF NOT EXISTS job_type VARCHAR(100) DEFAULT ''
  `);

  await pool.query(`
    UPDATE jobs
    SET job_role = 'General'
    WHERE job_role IS NULL OR TRIM(job_role) = ''
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS job_roles (
      id SERIAL PRIMARY KEY,
      role_name VARCHAR(255) NOT NULL UNIQUE,
      created_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS candidates (
      id SERIAL PRIMARY KEY,
      full_name VARCHAR(255),
      email VARCHAR(255),
      phone VARCHAR(50),
      preferred_role VARCHAR(255) DEFAULT '',
      source VARCHAR(255) DEFAULT '',
      hybrid TEXT DEFAULT '',
      relocate VARCHAR(255) DEFAULT '',
      resume_url TEXT,
      resume_preview_url TEXT,
      extra_file TEXT,
      job_id INTEGER,
      admin_id INTEGER,
      job_title VARCHAR(255) DEFAULT '',
      job_role VARCHAR(255) DEFAULT 'General',
      job_description TEXT,
      job_location VARCHAR(255) DEFAULT '',
      work_preference TEXT DEFAULT '',
      contract_type VARCHAR(100) DEFAULT '',
      visa VARCHAR(255) DEFAULT '',
      linkedin_url TEXT DEFAULT '',
      skills TEXT DEFAULT '',
      experience VARCHAR(255) DEFAULT '',
      location VARCHAR(255) DEFAULT '',
      status VARCHAR(50) DEFAULT 'New',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS ads (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL,
      link_url TEXT DEFAULT '',
      target_page VARCHAR(40) NOT NULL DEFAULT 'both'
        CHECK (target_page IN ('recruiter_dashboard', 'public_jobs', 'both')),
      status VARCHAR(20) NOT NULL DEFAULT 'Active'
        CHECK (status IN ('Active', 'Inactive')),
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      created_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS notifications (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES admins(id) ON DELETE CASCADE,
      role_scope VARCHAR(20) NOT NULL DEFAULT 'ADMIN'
        CHECK (role_scope IN ('SUPER_ADMIN', 'ADMIN', 'RECRUITER')),
      actor_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
      title VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      type VARCHAR(60) NOT NULL DEFAULT 'SYSTEM',
      entity_type VARCHAR(60) NOT NULL DEFAULT 'system',
      entity_id INTEGER,
      is_read BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS uploaded_files (
      id SERIAL PRIMARY KEY,
      storage_path TEXT NOT NULL UNIQUE,
      original_name TEXT NOT NULL DEFAULT '',
      mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
      content BYTEA NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    ALTER TABLE uploaded_files
    ADD COLUMN IF NOT EXISTS original_name TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
    ADD COLUMN IF NOT EXISTS content BYTEA,
    ADD COLUMN IF NOT EXISTS size_bytes INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  `);

  await pool.query(`
    ALTER TABLE notifications
    ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES admins(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS role_scope VARCHAR(20) NOT NULL DEFAULT 'ADMIN',
    ADD COLUMN IF NOT EXISTS actor_id INTEGER REFERENCES admins(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS title VARCHAR(255) NOT NULL DEFAULT 'Notification',
    ADD COLUMN IF NOT EXISTS message TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS type VARCHAR(60) NOT NULL DEFAULT 'SYSTEM',
    ADD COLUMN IF NOT EXISTS entity_type VARCHAR(60) NOT NULL DEFAULT 'system',
    ADD COLUMN IF NOT EXISTS entity_id INTEGER,
    ADD COLUMN IF NOT EXISTS is_read BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  `);

  await pool.query(`
    UPDATE notifications
    SET role_scope = 'ADMIN'
    WHERE role_scope IS NULL OR role_scope NOT IN ('SUPER_ADMIN', 'ADMIN', 'RECRUITER')
  `);

  await pool.query(`
    ALTER TABLE ads
    ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS link_url TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS target_page VARCHAR(40) NOT NULL DEFAULT 'both',
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'Active',
    ADD COLUMN IF NOT EXISTS start_date DATE,
    ADD COLUMN IF NOT EXISTS end_date DATE,
    ADD COLUMN IF NOT EXISTS created_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  `);

  await pool.query(`
    UPDATE ads
    SET target_page = 'both'
    WHERE target_page IS NULL OR target_page NOT IN ('recruiter_dashboard', 'public_jobs', 'both')
  `);

  await pool.query(`
    UPDATE ads
    SET status = 'Inactive'
    WHERE status IS NULL OR status NOT IN ('Active', 'Inactive')
  `);

  await pool.query(`
    UPDATE ads
    SET start_date = COALESCE(start_date, CURRENT_DATE),
        end_date = COALESCE(end_date, CURRENT_DATE)
    WHERE start_date IS NULL OR end_date IS NULL
  `);

  await ensureCandidatesColumns();
  await ensureMjOrbitTables();

  await pool.query(`
    UPDATE candidates
    SET job_role = 'General'
    WHERE job_role IS NULL OR TRIM(job_role) = ''
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_jobs_admin_id ON jobs(admin_id)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_jobs_public_slug ON jobs(public_slug)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_jobs_job_role ON jobs(job_role)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_candidates_job_id ON candidates(job_id)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_candidates_admin_id ON candidates(admin_id)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_password_requests_status ON password_requests(status)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_help_requests_admin_id ON help_requests(admin_id)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_help_requests_created_at ON help_requests(created_at DESC)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_job_roles_role_name ON job_roles(role_name)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_ads_status_target_dates
    ON ads(status, target_page, start_date, end_date)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_notifications_user_id
    ON notifications(user_id)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_notifications_created_at
    ON notifications(created_at DESC)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_notifications_is_read
    ON notifications(is_read)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_notifications_type
    ON notifications(type)
  `);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_uploaded_files_storage_path
    ON uploaded_files(storage_path)
  `);

  for (const roleName of DEFAULT_JOB_ROLES) {
    await pool.query(
      `INSERT INTO job_roles (role_name)
       VALUES ($1)
       ON CONFLICT (role_name) DO NOTHING`,
      [roleName]
    );
  }

  await pool.query(`
    INSERT INTO job_roles (role_name)
    SELECT DISTINCT COALESCE(NULLIF(TRIM(job_role), ''), 'General')
    FROM jobs
    WHERE COALESCE(NULLIF(TRIM(job_role), ''), 'General') <> ''
    ON CONFLICT (role_name) DO NOTHING
  `);

  if (!DEFAULT_SUPER_ADMIN_PASSWORD) {
    throw new Error(
      'SUPER_ADMIN_PASSWORD must be set in backend/.env before the super admin can be seeded.'
    );
  }

  const matchingAdminResult = await pool.query(
    `SELECT id
     FROM admins
     WHERE phone = $1
        OR ($2 <> '' AND LOWER(COALESCE(email, '')) = LOWER($2))
     ORDER BY
       CASE WHEN role = 'super_admin' THEN 0 ELSE 1 END,
       id ASC
     LIMIT 1`,
    [DEFAULT_SUPER_ADMIN_PHONE, DEFAULT_SUPER_ADMIN_EMAIL]
  );

  const superAdminResult = await pool.query(
    `SELECT id
     FROM admins
     WHERE role = 'super_admin'
     ORDER BY id ASC
     LIMIT 1`
  );

  const targetAdminId = matchingAdminResult.rows[0]?.id || superAdminResult.rows[0]?.id || null;

  if (targetAdminId) {
    await pool.query(
      `UPDATE admins
       SET name = $1,
           email = CASE
             WHEN $2 <> '' THEN $2
             ELSE COALESCE(NULLIF(email, ''), $6)
           END,
           phone = $3,
           password_hash = CASE
             WHEN password_hash IS NULL OR TRIM(password_hash) = '' THEN $4
             ELSE password_hash
           END,
           role = 'super_admin',
           status = 'active',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5`,
      [
        DEFAULT_SUPER_ADMIN_NAME,
        DEFAULT_SUPER_ADMIN_EMAIL,
        DEFAULT_SUPER_ADMIN_PHONE,
        hashPassword(DEFAULT_SUPER_ADMIN_PASSWORD),
        targetAdminId,
        DEFAULT_SUPER_ADMIN_FALLBACK_EMAIL
      ]
    );
  } else {
    await pool.query(
      `INSERT INTO admins (name, email, phone, password_hash, role, status)
       VALUES ($1, COALESCE(NULLIF($2, ''), $5), $3, $4, 'super_admin', 'active')`,
      [
        DEFAULT_SUPER_ADMIN_NAME,
        DEFAULT_SUPER_ADMIN_EMAIL,
        DEFAULT_SUPER_ADMIN_PHONE,
        hashPassword(DEFAULT_SUPER_ADMIN_PASSWORD),
        DEFAULT_SUPER_ADMIN_FALLBACK_EMAIL
      ]
    );
  }

  console.log('Super admin reconciled from environment configuration.');
}

module.exports = {
  ensureDatabaseSchema
};
