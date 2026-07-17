const { Pool } = require('pg');
const crypto = require('crypto');

const config = require('./config');

if (!config.databaseUrl) {
  throw new Error('DATABASE_URL is required for MJOrbit.');
}

const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: config.databaseUrl.includes('localhost') ? false : { rejectUnauthorized: false }
});

function createPasswordHash(password) {
  return crypto
    .createHash('sha256')
    .update(String(password || ''))
    .digest('hex');
}

async function bootstrapDatabase() {
  await pool.query('CREATE SCHEMA IF NOT EXISTS mjorbit');
  await pool.query('SET search_path TO mjorbit, public');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role VARCHAR(30) NOT NULL DEFAULT 'super_admin',
      phone VARCHAR(50) DEFAULT '',
      bio TEXT DEFAULT '',
      "current_role" VARCHAR(255) DEFAULT '',
      preferred_job_role VARCHAR(255) DEFAULT '',
      experience VARCHAR(255) DEFAULT '',
      skills TEXT DEFAULT '',
      preferred_location VARCHAR(255) DEFAULT '',
      current_location VARCHAR(255) DEFAULT '',
      work_mode VARCHAR(120) DEFAULT '',
      expected_salary VARCHAR(120) DEFAULT '',
      notice_period VARCHAR(120) DEFAULT '',
      preferred_job_type VARCHAR(255) DEFAULT '',
      linkedin_url TEXT DEFAULT '',
      naukri_url TEXT DEFAULT '',
      resume_url TEXT DEFAULT '',
      avatar_url TEXT DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.recruiter_jobs (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      company_name VARCHAR(255) NOT NULL,
      location VARCHAR(255) DEFAULT '',
      experience VARCHAR(255) DEFAULT '',
      job_type VARCHAR(100) DEFAULT 'Full Time',
      skills TEXT DEFAULT '',
      description TEXT DEFAULT '',
      status VARCHAR(30) NOT NULL DEFAULT 'active',
      created_by INTEGER REFERENCES mjorbit.users(id) ON DELETE SET NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.applications (
      id SERIAL PRIMARY KEY,
      recruiter_job_id INTEGER REFERENCES mjorbit.recruiter_jobs(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES mjorbit.users(id) ON DELETE CASCADE,
      candidate_session_id VARCHAR(120),
      full_name VARCHAR(255) DEFAULT '',
      email VARCHAR(255) DEFAULT '',
      phone VARCHAR(50) DEFAULT '',
      current_location VARCHAR(255) DEFAULT '',
      experience VARCHAR(255) DEFAULT '',
      skills TEXT DEFAULT '',
      resume_text TEXT DEFAULT '',
      resume_file TEXT DEFAULT '',
      cover_note TEXT DEFAULT '',
      status VARCHAR(30) NOT NULL DEFAULT 'New',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.company_jobs (
      id SERIAL PRIMARY KEY,
      company_name VARCHAR(255) NOT NULL,
      job_title VARCHAR(255) NOT NULL,
      location VARCHAR(255) DEFAULT '',
      career_category VARCHAR(120) DEFAULT '',
      career_sub_category VARCHAR(120) DEFAULT '',
      employment_type VARCHAR(120) DEFAULT '',
      experience_level VARCHAR(120) DEFAULT '',
      job_location VARCHAR(255) DEFAULT '',
      country VARCHAR(100) NOT NULL DEFAULT 'India',
      experience VARCHAR(255) DEFAULT '',
      skills TEXT DEFAULT '',
      job_description TEXT DEFAULT '',
      apply_url TEXT NOT NULL,
      source_url TEXT DEFAULT '',
      company_logo TEXT DEFAULT '',
      source_id INTEGER,
      source_company VARCHAR(255) DEFAULT '',
      source_portal VARCHAR(255) DEFAULT '',
      source_type VARCHAR(60) NOT NULL DEFAULT 'company_career',
      portal_access_status VARCHAR(60) DEFAULT '',
      job_type VARCHAR(100) DEFAULT '',
      work_mode VARCHAR(100) DEFAULT '',
      job_status VARCHAR(50) NOT NULL DEFAULT 'Active',
      posted_date DATE,
      expiry_date DATE,
      imported_at TIMESTAMP,
      last_synced_at TIMESTAMP,
      is_india_job BOOLEAN NOT NULL DEFAULT true,
      is_valid_job BOOLEAN NOT NULL DEFAULT true,
      status VARCHAR(20) NOT NULL DEFAULT 'active',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await pool.query(`DROP INDEX IF EXISTS mjorbit.idx_mjorbit_company_jobs_apply_url`);
  await pool.query(`DROP INDEX IF EXISTS mjorbit.idx_mjorbit_company_jobs_dedupe`);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_mjorbit_company_jobs_apply_url
    ON mjorbit.company_jobs(apply_url)
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_mjorbit_company_jobs_dedupe_lookup
    ON mjorbit.company_jobs(company_name, job_title, location, apply_url)
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.company_job_sources (
      id SERIAL PRIMARY KEY,
      company_name VARCHAR(255) NOT NULL,
      source_url TEXT NOT NULL UNIQUE,
      portal_type VARCHAR(120) NOT NULL DEFAULT 'Company Careers Portal',
      parser_mode VARCHAR(50) NOT NULL DEFAULT 'career_page',
      status VARCHAR(20) NOT NULL DEFAULT 'active',
      last_synced_at TIMESTAMP,
      total_jobs_fetched INTEGER NOT NULL DEFAULT 0,
      last_sync_status VARCHAR(20) NOT NULL DEFAULT 'idle',
      portal_access_status VARCHAR(60) NOT NULL DEFAULT '',
      portal_access_message TEXT DEFAULT '',
      requires_login BOOLEAN NOT NULL DEFAULT false,
      requires_signup BOOLEAN NOT NULL DEFAULT false,
      supported_countries TEXT DEFAULT 'India',
      supported_categories TEXT DEFAULT '',
      last_successful_import TIMESTAMP,
      last_failed_import TIMESTAMP,
      last_import_summary TEXT DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.external_sources (
      id SERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL UNIQUE,
      base_url_template TEXT NOT NULL,
      country VARCHAR(100) NOT NULL DEFAULT 'India',
      is_active BOOLEAN NOT NULL DEFAULT true,
      notes TEXT DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.company_career_cleanup_logs (
      id SERIAL PRIMARY KEY,
      deleted_count INTEGER NOT NULL DEFAULT 0,
      cleanup_type VARCHAR(20) NOT NULL DEFAULT 'auto',
      started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      completed_at TIMESTAMP,
      created_by INTEGER REFERENCES mjorbit.users(id) ON DELETE SET NULL
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.walkin_drives (
      id SERIAL PRIMARY KEY,
      job_id INTEGER REFERENCES mjorbit.recruiter_jobs(id) ON DELETE SET NULL,
      company_name VARCHAR(255) NOT NULL,
      role_title VARCHAR(255) NOT NULL,
      experience VARCHAR(255) DEFAULT '',
      eligibility TEXT DEFAULT '',
      walkin_date DATE NOT NULL,
      reporting_time VARCHAR(80) DEFAULT '',
      venue TEXT DEFAULT '',
      city VARCHAR(255) DEFAULT '',
      contact_person VARCHAR(255) DEFAULT '',
      registration_required BOOLEAN NOT NULL DEFAULT false,
      official_source_url TEXT DEFAULT '',
      documents_required TEXT DEFAULT '',
      instructions TEXT DEFAULT '',
      source_type VARCHAR(40) NOT NULL DEFAULT 'recruiter',
      source_name VARCHAR(255) DEFAULT '',
      status VARCHAR(30) NOT NULL DEFAULT 'pending',
      is_verified BOOLEAN NOT NULL DEFAULT false,
      created_by INTEGER REFERENCES mjorbit.users(id) ON DELETE SET NULL,
      approved_by INTEGER REFERENCES mjorbit.users(id) ON DELETE SET NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      expired_at TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.walkin_import_sources (
      id SERIAL PRIMARY KEY,
      source_name VARCHAR(255) NOT NULL,
      company_name VARCHAR(255) DEFAULT '',
      source_url TEXT NOT NULL,
      source_type VARCHAR(80) NOT NULL DEFAULT 'event_page',
      country VARCHAR(100) NOT NULL DEFAULT 'India',
      scan_frequency VARCHAR(80) NOT NULL DEFAULT '6 hours',
      is_active BOOLEAN NOT NULL DEFAULT true,
      last_scan_status VARCHAR(30) NOT NULL DEFAULT 'idle',
      last_scan_at TIMESTAMP,
      last_imported_at TIMESTAMP,
      notes TEXT DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.freelance_projects (
      id SERIAL PRIMARY KEY,
      project_title VARCHAR(255) NOT NULL,
      description TEXT NOT NULL,
      budget NUMERIC(12,2),
      currency VARCHAR(10) DEFAULT 'INR',
      skills TEXT DEFAULT '',
      source_type VARCHAR(20) DEFAULT 'manual',
      source_name VARCHAR(255) DEFAULT '',
      source_link TEXT DEFAULT '',
      telegram_source_id INTEGER,
      telegram_message_id TEXT DEFAULT '',
      original_message_url TEXT DEFAULT '',
      contact_link TEXT DEFAULT '',
      work_mode VARCHAR(100) DEFAULT '',
      duration VARCHAR(100) DEFAULT '',
      posted_date DATE,
      last_synced_at TIMESTAMP,
      status VARCHAR(20) NOT NULL DEFAULT 'published',
      raw_text TEXT DEFAULT '',
      raw_text_hash VARCHAR(128) DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_mjorbit_freelance_projects_raw_hash
    ON mjorbit.freelance_projects(raw_text_hash)
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.telegram_sources (
      id SERIAL PRIMARY KEY,
      channel_name VARCHAR(255) NOT NULL,
      channel_ref TEXT NOT NULL UNIQUE,
      status VARCHAR(20) NOT NULL DEFAULT 'active',
      is_active BOOLEAN NOT NULL DEFAULT true,
      source_type VARCHAR(20) NOT NULL DEFAULT 'telegram',
      category VARCHAR(60) NOT NULL DEFAULT 'freelance_projects',
      last_synced_at TIMESTAMP,
      total_projects_fetched INTEGER NOT NULL DEFAULT 0,
      last_sync_status VARCHAR(20) NOT NULL DEFAULT 'idle',
      last_error_message TEXT DEFAULT '',
      last_successful_sync TIMESTAMP,
      last_failed_sync TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.sync_logs (
      id SERIAL PRIMARY KEY,
      sync_type VARCHAR(40) NOT NULL,
      source_kind VARCHAR(40) NOT NULL,
      source_id INTEGER,
      source_name VARCHAR(255) DEFAULT '',
      status VARCHAR(20) NOT NULL DEFAULT 'success',
      message TEXT DEFAULT '',
      records_count INTEGER NOT NULL DEFAULT 0,
      started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      completed_at TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.saved_jobs (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES mjorbit.users(id) ON DELETE CASCADE,
      candidate_session_id VARCHAR(120),
      job_type VARCHAR(20) NOT NULL,
      job_id INTEGER NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, job_type, job_id)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.job_tracking (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES mjorbit.users(id) ON DELETE CASCADE,
      candidate_session_id VARCHAR(120),
      job_type VARCHAR(20) NOT NULL,
      job_id INTEGER NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'saved',
      notes TEXT DEFAULT '',
      applied_date TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, job_type, job_id)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.freelance_proposals (
      id SERIAL PRIMARY KEY,
      project_id INTEGER REFERENCES mjorbit.freelance_projects(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES mjorbit.users(id) ON DELETE CASCADE,
      candidate_session_id VARCHAR(120),
      name VARCHAR(255) DEFAULT '',
      email VARCHAR(255) DEFAULT '',
      phone VARCHAR(50) DEFAULT '',
      proposal_text TEXT NOT NULL,
      expected_budget NUMERIC(12,2),
      delivery_time VARCHAR(100) DEFAULT '',
      status VARCHAR(20) NOT NULL DEFAULT 'submitted',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.profile_optimizer_runs (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES mjorbit.users(id) ON DELETE CASCADE,
      candidate_session_id VARCHAR(120),
      resume_text TEXT DEFAULT '',
      jd_text TEXT DEFAULT '',
      linkedin_text TEXT DEFAULT '',
      naukri_text TEXT DEFAULT '',
      ats_score INTEGER NOT NULL DEFAULT 0,
      matched_skills TEXT DEFAULT '',
      missing_skills TEXT DEFAULT '',
      resume_suggestions TEXT DEFAULT '',
      linkedin_suggestions TEXT DEFAULT '',
      naukri_suggestions TEXT DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.recruiter_emails (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES mjorbit.users(id) ON DELETE CASCADE,
      candidate_session_id VARCHAR(120),
      recruiter_email VARCHAR(255) NOT NULL,
      subject VARCHAR(255) NOT NULL,
      body TEXT NOT NULL,
      follow_up_body TEXT DEFAULT '',
      jd_text TEXT DEFAULT '',
      resume_text TEXT DEFAULT '',
      status VARCHAR(20) NOT NULL DEFAULT 'draft',
      sent_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.notifications (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES mjorbit.users(id) ON DELETE CASCADE,
      title VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      type VARCHAR(50) NOT NULL DEFAULT 'system',
      is_read BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.help_requests (
      id SERIAL PRIMARY KEY,
      user_id INTEGER REFERENCES mjorbit.users(id) ON DELETE CASCADE,
      subject VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'New',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.candidate_career_profiles (
      id SERIAL PRIMARY KEY,
      candidate_session_id VARCHAR(120),
      user_id INTEGER REFERENCES mjorbit.users(id) ON DELETE CASCADE,
      name VARCHAR(255) DEFAULT '',
      email VARCHAR(255) DEFAULT '',
      phone VARCHAR(50) DEFAULT '',
      "current_role" VARCHAR(255) DEFAULT '',
      experience VARCHAR(255) DEFAULT '',
      skills TEXT DEFAULT '',
      preferred_location VARCHAR(255) DEFAULT '',
      work_mode VARCHAR(100) DEFAULT '',
      resume_text TEXT DEFAULT '',
      resume_file TEXT DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.ai_provider_configs (
      id SERIAL PRIMARY KEY,
      provider_name VARCHAR(50) NOT NULL UNIQUE,
      encrypted_api_key TEXT NOT NULL DEFAULT '',
      status VARCHAR(20) NOT NULL DEFAULT 'inactive',
      usage_for TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mjorbit.freelancer_profiles (
      id SERIAL PRIMARY KEY,
      candidate_session_id VARCHAR(120),
      user_id INTEGER REFERENCES mjorbit.users(id) ON DELETE CASCADE,
      name VARCHAR(255) DEFAULT '',
      email VARCHAR(255) DEFAULT '',
      phone VARCHAR(50) DEFAULT '',
      skills TEXT DEFAULT '',
      experience VARCHAR(255) DEFAULT '',
      expected_budget VARCHAR(120) DEFAULT '',
      portfolio_link TEXT DEFAULT '',
      work_mode VARCHAR(100) DEFAULT '',
      resume_text TEXT DEFAULT '',
      resume_file TEXT DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_mjorbit_candidate_profiles_session
    ON mjorbit.candidate_career_profiles(candidate_session_id)
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_mjorbit_freelancer_profiles_session
    ON mjorbit.freelancer_profiles(candidate_session_id)
  `);

  await pool.query(`ALTER TABLE mjorbit.recruiter_jobs ADD COLUMN IF NOT EXISTS job_type VARCHAR(100) DEFAULT 'Full Time'`);
  await pool.query(`ALTER TABLE mjorbit.users ADD COLUMN IF NOT EXISTS "current_role" VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.users ADD COLUMN IF NOT EXISTS preferred_job_role VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.users ADD COLUMN IF NOT EXISTS experience VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.users ADD COLUMN IF NOT EXISTS skills TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.users ADD COLUMN IF NOT EXISTS preferred_location VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.users ADD COLUMN IF NOT EXISTS current_location VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.users ADD COLUMN IF NOT EXISTS work_mode VARCHAR(120) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.users ADD COLUMN IF NOT EXISTS expected_salary VARCHAR(120) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.users ADD COLUMN IF NOT EXISTS notice_period VARCHAR(120) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.users ADD COLUMN IF NOT EXISTS preferred_job_type VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.users ADD COLUMN IF NOT EXISTS linkedin_url TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.users ADD COLUMN IF NOT EXISTS naukri_url TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.users ADD COLUMN IF NOT EXISTS resume_url TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.users ADD COLUMN IF NOT EXISTS avatar_url TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.applications ADD COLUMN IF NOT EXISTS candidate_session_id VARCHAR(120)`);
  await pool.query(`ALTER TABLE mjorbit.applications ADD COLUMN IF NOT EXISTS current_location VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.applications ADD COLUMN IF NOT EXISTS experience VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.applications ADD COLUMN IF NOT EXISTS skills TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.applications ADD COLUMN IF NOT EXISTS resume_file TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.applications ADD COLUMN IF NOT EXISTS cover_note TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.candidate_career_profiles ADD COLUMN IF NOT EXISTS "current_role" VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.saved_jobs ADD COLUMN IF NOT EXISTS candidate_session_id VARCHAR(120)`);
  await pool.query(`ALTER TABLE mjorbit.job_tracking ADD COLUMN IF NOT EXISTS candidate_session_id VARCHAR(120)`);
  await pool.query(`ALTER TABLE mjorbit.freelance_proposals ADD COLUMN IF NOT EXISTS candidate_session_id VARCHAR(120)`);
  await pool.query(`ALTER TABLE mjorbit.freelance_proposals ADD COLUMN IF NOT EXISTS name VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.freelance_proposals ADD COLUMN IF NOT EXISTS email VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.freelance_proposals ADD COLUMN IF NOT EXISTS phone VARCHAR(50) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.profile_optimizer_runs ADD COLUMN IF NOT EXISTS candidate_session_id VARCHAR(120)`);
  await pool.query(`ALTER TABLE mjorbit.recruiter_emails ADD COLUMN IF NOT EXISTS candidate_session_id VARCHAR(120)`);
  await pool.query(`ALTER TABLE mjorbit.recruiter_emails ADD COLUMN IF NOT EXISTS follow_up_body TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.company_job_sources ADD COLUMN IF NOT EXISTS total_jobs_fetched INTEGER NOT NULL DEFAULT 0`);
  await pool.query(`ALTER TABLE mjorbit.company_job_sources ADD COLUMN IF NOT EXISTS last_sync_status VARCHAR(20) NOT NULL DEFAULT 'idle'`);
  await pool.query(`ALTER TABLE mjorbit.company_job_sources ADD COLUMN IF NOT EXISTS portal_access_status VARCHAR(60) NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.company_job_sources ADD COLUMN IF NOT EXISTS portal_access_message TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS source_id INTEGER`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS last_synced_at TIMESTAMP`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS career_category VARCHAR(120) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS career_sub_category VARCHAR(120) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS employment_type VARCHAR(120) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS experience_level VARCHAR(120) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS job_location VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS country VARCHAR(100) NOT NULL DEFAULT 'India'`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS source_company VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS source_portal VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS source_type VARCHAR(60) NOT NULL DEFAULT 'company_career'`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS portal_access_status VARCHAR(60) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS job_status VARCHAR(50) NOT NULL DEFAULT 'Active'`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS expiry_date DATE`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS imported_at TIMESTAMP`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS is_india_job BOOLEAN NOT NULL DEFAULT true`);
  await pool.query(`ALTER TABLE mjorbit.company_jobs ADD COLUMN IF NOT EXISTS is_valid_job BOOLEAN NOT NULL DEFAULT true`);
  await pool.query(`ALTER TABLE mjorbit.company_job_sources ADD COLUMN IF NOT EXISTS portal_type VARCHAR(120) NOT NULL DEFAULT 'Company Careers Portal'`);
  await pool.query(`ALTER TABLE mjorbit.company_job_sources ADD COLUMN IF NOT EXISTS requires_login BOOLEAN NOT NULL DEFAULT false`);
  await pool.query(`ALTER TABLE mjorbit.company_job_sources ADD COLUMN IF NOT EXISTS requires_signup BOOLEAN NOT NULL DEFAULT false`);
  await pool.query(`ALTER TABLE mjorbit.company_job_sources ADD COLUMN IF NOT EXISTS supported_countries TEXT DEFAULT 'India'`);
  await pool.query(`ALTER TABLE mjorbit.company_job_sources ADD COLUMN IF NOT EXISTS supported_categories TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.company_job_sources ADD COLUMN IF NOT EXISTS last_successful_import TIMESTAMP`);
  await pool.query(`ALTER TABLE mjorbit.company_job_sources ADD COLUMN IF NOT EXISTS last_failed_import TIMESTAMP`);
  await pool.query(`ALTER TABLE mjorbit.company_job_sources ADD COLUMN IF NOT EXISTS last_import_summary TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.telegram_sources ADD COLUMN IF NOT EXISTS total_projects_fetched INTEGER NOT NULL DEFAULT 0`);
  await pool.query(`ALTER TABLE mjorbit.telegram_sources ADD COLUMN IF NOT EXISTS last_sync_status VARCHAR(20) NOT NULL DEFAULT 'idle'`);
  await pool.query(`ALTER TABLE mjorbit.telegram_sources ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true`);
  await pool.query(`ALTER TABLE mjorbit.telegram_sources ADD COLUMN IF NOT EXISTS source_type VARCHAR(20) NOT NULL DEFAULT 'telegram'`);
  await pool.query(`ALTER TABLE mjorbit.telegram_sources ADD COLUMN IF NOT EXISTS category VARCHAR(60) NOT NULL DEFAULT 'freelance_projects'`);
  await pool.query(`ALTER TABLE mjorbit.telegram_sources ADD COLUMN IF NOT EXISTS last_error_message TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.telegram_sources ADD COLUMN IF NOT EXISTS last_successful_sync TIMESTAMP`);
  await pool.query(`ALTER TABLE mjorbit.telegram_sources ADD COLUMN IF NOT EXISTS last_failed_sync TIMESTAMP`);
  await pool.query(`ALTER TABLE mjorbit.freelance_projects ADD COLUMN IF NOT EXISTS telegram_source_id INTEGER`);
  await pool.query(`ALTER TABLE mjorbit.freelance_projects ADD COLUMN IF NOT EXISTS telegram_message_id TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.freelance_projects ADD COLUMN IF NOT EXISTS original_message_url TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.freelance_projects ADD COLUMN IF NOT EXISTS last_synced_at TIMESTAMP`);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_mjorbit_freelance_projects_message_dedupe
    ON mjorbit.freelance_projects(telegram_source_id, telegram_message_id)
    WHERE telegram_source_id IS NOT NULL AND telegram_message_id <> ''
  `);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_mjorbit_freelance_projects_original_message_url
    ON mjorbit.freelance_projects(original_message_url)
    WHERE original_message_url <> ''
  `);
  await pool.query(`ALTER TABLE mjorbit.sync_logs ADD COLUMN IF NOT EXISTS source_kind VARCHAR(40) NOT NULL DEFAULT 'system'`);
  await pool.query(`ALTER TABLE mjorbit.sync_logs ADD COLUMN IF NOT EXISTS source_id INTEGER`);
  await pool.query(`ALTER TABLE mjorbit.sync_logs ADD COLUMN IF NOT EXISTS source_name VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.sync_logs ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'success'`);
  await pool.query(`ALTER TABLE mjorbit.sync_logs ADD COLUMN IF NOT EXISTS message TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.sync_logs ADD COLUMN IF NOT EXISTS records_count INTEGER NOT NULL DEFAULT 0`);
  await pool.query(`ALTER TABLE mjorbit.sync_logs ADD COLUMN IF NOT EXISTS started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`);
  await pool.query(`ALTER TABLE mjorbit.sync_logs ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP`);
  await pool.query(`ALTER TABLE mjorbit.ai_provider_configs ADD COLUMN IF NOT EXISTS encrypted_api_key TEXT NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.ai_provider_configs ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'inactive'`);
  await pool.query(`ALTER TABLE mjorbit.ai_provider_configs ADD COLUMN IF NOT EXISTS usage_for TEXT NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS job_id INTEGER`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS company_name VARCHAR(255) NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS role_title VARCHAR(255) NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS experience VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS eligibility TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS walkin_date DATE`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS reporting_time VARCHAR(80) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS venue TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS city VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS contact_person VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS registration_required BOOLEAN NOT NULL DEFAULT false`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS official_source_url TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS documents_required TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS instructions TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS source_type VARCHAR(40) NOT NULL DEFAULT 'recruiter'`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS source_name VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'pending'`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT false`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS created_by INTEGER`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS approved_by INTEGER`);
  await pool.query(`ALTER TABLE mjorbit.walkin_drives ADD COLUMN IF NOT EXISTS expired_at TIMESTAMP`);
  await pool.query(`ALTER TABLE mjorbit.walkin_import_sources ADD COLUMN IF NOT EXISTS source_name VARCHAR(255) NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.walkin_import_sources ADD COLUMN IF NOT EXISTS company_name VARCHAR(255) DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.walkin_import_sources ADD COLUMN IF NOT EXISTS source_url TEXT NOT NULL DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.walkin_import_sources ADD COLUMN IF NOT EXISTS source_type VARCHAR(80) NOT NULL DEFAULT 'event_page'`);
  await pool.query(`ALTER TABLE mjorbit.walkin_import_sources ADD COLUMN IF NOT EXISTS country VARCHAR(100) NOT NULL DEFAULT 'India'`);
  await pool.query(`ALTER TABLE mjorbit.walkin_import_sources ADD COLUMN IF NOT EXISTS scan_frequency VARCHAR(80) NOT NULL DEFAULT '6 hours'`);
  await pool.query(`ALTER TABLE mjorbit.walkin_import_sources ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true`);
  await pool.query(`ALTER TABLE mjorbit.walkin_import_sources ADD COLUMN IF NOT EXISTS last_scan_status VARCHAR(30) NOT NULL DEFAULT 'idle'`);
  await pool.query(`ALTER TABLE mjorbit.walkin_import_sources ADD COLUMN IF NOT EXISTS last_scan_at TIMESTAMP`);
  await pool.query(`ALTER TABLE mjorbit.walkin_import_sources ADD COLUMN IF NOT EXISTS last_imported_at TIMESTAMP`);
  await pool.query(`ALTER TABLE mjorbit.walkin_import_sources ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT ''`);
  await pool.query(`ALTER TABLE mjorbit.company_career_cleanup_logs ADD COLUMN IF NOT EXISTS deleted_count INTEGER NOT NULL DEFAULT 0`);
  await pool.query(`ALTER TABLE mjorbit.company_career_cleanup_logs ADD COLUMN IF NOT EXISTS cleanup_type VARCHAR(20) NOT NULL DEFAULT 'auto'`);
  await pool.query(`ALTER TABLE mjorbit.company_career_cleanup_logs ADD COLUMN IF NOT EXISTS started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`);
  await pool.query(`ALTER TABLE mjorbit.company_career_cleanup_logs ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP`);
  await pool.query(`ALTER TABLE mjorbit.company_career_cleanup_logs ADD COLUMN IF NOT EXISTS created_by INTEGER`);
  await pool.query(`
    UPDATE mjorbit.company_jobs
    SET imported_at = COALESCE(imported_at, last_synced_at, created_at)
    WHERE imported_at IS NULL
  `);
  await pool.query(`
    UPDATE mjorbit.company_jobs
    SET source_type = CASE
      WHEN source_id IS NOT NULL THEN 'company_career'
      ELSE 'admin_manual'
    END
  `);
  await pool.query(`
    UPDATE mjorbit.walkin_import_sources
    SET company_name = COALESCE(NULLIF(company_name, ''), source_name),
        country = COALESCE(NULLIF(country, ''), 'India'),
        scan_frequency = COALESCE(NULLIF(scan_frequency, ''), '6 hours'),
        last_scan_status = COALESCE(NULLIF(last_scan_status, ''), 'idle')
  `);
  await pool.query(`
    UPDATE mjorbit.telegram_sources
    SET status = COALESCE(NULLIF(status, ''), 'active')
  `);

  const passwordHash = createPasswordHash(config.superAdmin.password);
  await pool.query(
    `
      INSERT INTO mjorbit.users (name, email, password_hash, role)
      VALUES ($1, $2, $3, 'super_admin')
      ON CONFLICT (email) DO NOTHING
    `,
    [config.superAdmin.name, config.superAdmin.email, passwordHash]
  );

  await pool.query(
    `
      INSERT INTO mjorbit.external_sources (name, base_url_template, country, is_active, notes)
      VALUES
        ('LinkedIn Jobs', 'https://www.linkedin.com/jobs/search/?keywords={keyword}&location={location}', 'India', true, 'Redirect-only matching template.'),
        ('Indeed Jobs', 'https://in.indeed.com/jobs?q={keyword}&l={location}', 'India', true, 'Redirect-only matching template.'),
        ('Naukri Jobs', 'https://www.naukri.com/{keyword}-jobs-in-{location}', 'India', true, 'Redirect-only matching template.'),
        ('Foundit Jobs', 'https://www.foundit.in/srp/results?query={keyword}&locations={location}', 'India', true, 'Redirect-only matching template.')
      ON CONFLICT (name) DO UPDATE
      SET base_url_template = EXCLUDED.base_url_template,
          country = EXCLUDED.country,
          notes = EXCLUDED.notes,
          updated_at = CURRENT_TIMESTAMP
    `
  );

  await pool.query(
    `
      INSERT INTO mjorbit.walkin_import_sources (
        source_name, company_name, source_url, country, source_type, scan_frequency, is_active, notes
      )
      SELECT seed.source_name, seed.company_name, seed.source_url, seed.country, seed.source_type, seed.scan_frequency, seed.is_active, seed.notes
      FROM (
        VALUES
          ('HCLTech Careers India', 'HCLTech', 'https://careers.hcltech.com/go/India/9553955/', 'India', 'company_career', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for HCLTech India careers.'),
          ('HCLTech Campus Hiring', 'HCLTech', 'https://www.hcltech.com/careers/campus-hiring', 'India', 'campus_hiring', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for HCLTech campus hiring.'),
          ('HCLTech New Vistas India', 'HCLTech', 'https://www.hcltech.com/careers/careers-in-new-vistas-india', 'India', 'event_page', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for HCLTech New Vistas India.'),
          ('TCS Careers India', 'TCS', 'https://www.tcs.com/careers/india', 'India', 'company_career', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for TCS India careers.'),
          ('Wipro Careers India', 'Wipro', 'https://careers.wipro.com/', 'India', 'company_career', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for Wipro India careers.'),
          ('Infosys Careers India', 'Infosys', 'https://www.infosys.com/careers/', 'India', 'company_career', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for Infosys India careers.'),
          ('Cognizant Careers India', 'Cognizant', 'https://careers.cognizant.com/in/en', 'India', 'company_career', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for Cognizant India careers.'),
          ('Tech Mahindra Careers', 'Tech Mahindra', 'https://www.techmahindra.com/en-in/careers/', 'India', 'company_career', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for Tech Mahindra careers.'),
          ('Capgemini India Careers', 'Capgemini', 'https://www.capgemini.com/in-en/careers/', 'India', 'company_career', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for Capgemini India careers.'),
          ('Accenture India Careers', 'Accenture', 'https://www.accenture.com/in-en/careers', 'India', 'company_career', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for Accenture India careers.'),
          ('IBM India Careers', 'IBM', 'https://www.ibm.com/in-en/careers', 'India', 'company_career', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for IBM India careers.'),
          ('Genpact Careers', 'Genpact', 'https://www.genpact.com/careers', 'India', 'company_career', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for Genpact careers.'),
          ('NCS Job Fair / Employment Events', null, 'https://www.ncs.gov.in/', 'India', 'govt_employment', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for National Career Service employment events.'),
          ('Maharashtra MahaSwayam Job Fair', null, 'https://www.mahaswayam.gov.in/', 'India', 'govt_employment', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for MahaSwayam job fairs.'),
          ('Telangana TASK Events', null, 'https://task.telangana.gov.in/', 'India', 'skill_development', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for Telangana TASK events.'),
          ('Andhra Pradesh Skill Development Corporation', null, 'https://www.apssdc.in/', 'India', 'skill_development', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for AP Skill Development events.'),
          ('Karnataka Skill Development', null, 'https://www.kaushalkar.com/', 'India', 'skill_development', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for Karnataka skill development events.'),
          ('Tamil Nadu Skill Development Corporation', null, 'https://www.tnskill.tn.gov.in/', 'India', 'skill_development', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for Tamil Nadu skill development events.'),
          ('Kerala Knowledge Economy Mission', null, 'https://knowledgemission.kerala.gov.in/', 'India', 'skill_development', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for Kerala knowledge mission events.'),
          ('Alva''s Pragati Job Fair', null, 'http://alvaspragati.com/', 'India', 'job_fair', '6 hours', true, 'Default MJOrbit walk-in auto discovery source for Alva''s Pragati job fair events.')
      ) AS seed(source_name, company_name, source_url, country, source_type, scan_frequency, is_active, notes)
      WHERE NOT EXISTS (
        SELECT 1
        FROM mjorbit.walkin_import_sources existing
        WHERE LOWER(existing.source_url) = LOWER(seed.source_url)
      )
    `
  );

  await pool.query(
    `
      INSERT INTO mjorbit.telegram_sources (
        channel_name, channel_ref, status
      )
      VALUES
        ('Freelanceroff', 'https://t.me/Freelanceroff', 'active'),
        ('outsource456', 'https://t.me/outsource456', 'active')
      ON CONFLICT (channel_ref) DO UPDATE
      SET channel_name = EXCLUDED.channel_name,
          status = 'active',
          updated_at = CURRENT_TIMESTAMP
    `
  );
}

module.exports = {
  pool,
  bootstrapDatabase,
  createPasswordHash
};
