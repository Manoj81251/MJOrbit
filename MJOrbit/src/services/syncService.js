const { pool } = require('../db');
const {
  buildImportedJobsFromSource,
  getJobSignature,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_LIMIT,
  getPortalAccessStatusLabel,
  validateImportedCompanyJob
} = require('./companyJobCollector');
const { companySourceMappings } = require('../config/companySourceMappings');
const {
  buildSampleTelegramMessages,
  fetchTelegramChannelMessages,
  normalizeTelegramSourceUrl
} = require('./telegramImporter');
const { parseTelegramText } = require('./jobParser');

let companySyncRunning = false;
let telegramSyncRunning = false;

function limitText(value, maxLength) {
  const normalized = String(value || '').trim();
  if (!maxLength || normalized.length <= maxLength) {
    return normalized;
  }
  return normalized.slice(0, maxLength);
}

const COMPANY_CAREER_RETENTION_DAYS = 14;
const COMPANY_CAREER_EFFECTIVE_DATE_SQL = `COALESCE(posted_date, imported_at::date, created_at::date)`;
const TELEGRAM_PROJECT_RETENTION_DAYS = 30;
const TELEGRAM_CHANNEL_SYNC_LIMIT = 40;
const DEFAULT_TELEGRAM_SOURCES = [
  {
    channelName: 'Freelanceroff',
    channelRef: 'https://t.me/Freelanceroff',
    category: 'freelance_projects'
  },
  {
    channelName: 'outsource456',
    channelRef: 'https://t.me/outsource456',
    category: 'freelance_projects'
  }
];

async function notifySuperAdminsPortalAccessRequired(source, portalAccessStatus) {
  if (!['SIGN_IN_REQUIRED', 'SIGN_UP_REQUIRED'].includes(String(portalAccessStatus || '').trim())) {
    return;
  }

  const title = `${source.company_name} portal access required`;
  const message = `${source.company_name} requires sign in or sign up before jobs can be imported.`;

  const superAdmins = await pool.query(
    `SELECT id FROM mjorbit.users WHERE role = 'super_admin' ORDER BY id ASC`
  );

  for (const admin of superAdmins.rows) {
    const existing = await pool.query(
      `
        SELECT id
        FROM mjorbit.notifications
        WHERE user_id = $1
          AND title = $2
          AND created_at::date = CURRENT_DATE
        LIMIT 1
      `,
      [admin.id, title]
    );

    if (!existing.rows[0]) {
      await pool.query(
        `
          INSERT INTO mjorbit.notifications (user_id, title, message, type)
          VALUES ($1, $2, $3, 'system')
        `,
        [admin.id, title, message]
      );
    }
  }
}

function parseImportSummary(summaryText = '') {
  const summary = {};
  String(summaryText || '')
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean)
    .forEach((part) => {
      const match = part.match(/^(.+?)\s+(\d+)$/);
      if (!match) {
        return;
      }
      const label = match[1]
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      summary[label] = Number.parseInt(match[2], 10);
    });
  return summary;
}

async function ensureDefaultCompanySources() {
  for (const source of companySourceMappings) {
    const existing = await pool.query(
      `
        SELECT id, source_url
        FROM mjorbit.company_job_sources
        WHERE LOWER(company_name) = LOWER($1)
        ORDER BY id ASC
      `,
      [source.companyName]
    );

    if (existing.rows.length) {
      const canonical = existing.rows.find((row) => String(row.source_url || '') === source.sourceUrl) || existing.rows[0];
      await pool.query(
        `
          UPDATE mjorbit.company_job_sources
          SET source_url = $2,
              portal_type = $3,
              parser_mode = $4,
              supported_countries = $5,
              status = 'active',
              updated_at = CURRENT_TIMESTAMP
          WHERE id = $1
        `,
        [
          canonical.id,
          source.sourceUrl,
          source.adapter,
          source.type,
          source.country || 'India'
        ]
      );

      const duplicateIds = existing.rows
        .map((row) => row.id)
        .filter((id) => id !== canonical.id);
      if (duplicateIds.length) {
        await pool.query(
          `
            UPDATE mjorbit.company_jobs
            SET source_id = $1,
                source_url = $2,
                source_company = $3,
                source_portal = $3,
                updated_at = CURRENT_TIMESTAMP
            WHERE source_id = ANY($4::int[])
          `,
          [canonical.id, source.sourceUrl, source.companyName, duplicateIds]
        );

        await pool.query(
          `
            UPDATE mjorbit.company_job_sources
            SET status = 'inactive',
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ANY($1::int[])
          `,
          [duplicateIds]
        );
      }
      continue;
    }

    await pool.query(
      `
        INSERT INTO mjorbit.company_job_sources (
          company_name, source_url, portal_type, parser_mode, status, supported_countries, supported_categories
        )
        VALUES ($1,$2,$3,$4,'active',$5,$6)
        ON CONFLICT (source_url)
        DO UPDATE SET company_name = EXCLUDED.company_name,
                      portal_type = EXCLUDED.portal_type,
                      parser_mode = EXCLUDED.parser_mode,
                      supported_countries = EXCLUDED.supported_countries,
                      updated_at = CURRENT_TIMESTAMP
      `,
      [
        source.companyName,
        source.sourceUrl,
        source.adapter,
        source.type,
        source.country || 'India',
        ''
      ]
    );
  }
}

async function ensureDefaultTelegramSources() {
  for (const source of DEFAULT_TELEGRAM_SOURCES) {
    await pool.query(
      `
        INSERT INTO mjorbit.telegram_sources (
          channel_name, channel_ref, status
        )
        VALUES ($1,$2,'active')
        ON CONFLICT (channel_ref)
        DO UPDATE SET channel_name = EXCLUDED.channel_name,
                      status = 'active',
                      updated_at = CURRENT_TIMESTAMP
      `,
      [source.channelName, normalizeTelegramSourceUrl(source.channelRef)]
    );
  }
}

async function archiveOldTelegramProjects() {
  const result = await pool.query(
    `
      UPDATE mjorbit.freelance_projects
      SET status = 'archived',
          updated_at = CURRENT_TIMESTAMP
      WHERE source_type = 'telegram'
        AND status = 'published'
        AND COALESCE(posted_date, created_at::date) < CURRENT_DATE - INTERVAL '${TELEGRAM_PROJECT_RETENTION_DAYS} days'
      RETURNING id
    `
  );

  return {
    archivedCount: result.rowCount || 0
  };
}

async function cleanupImportedCompanyJobs() {
  const rows = await pool.query(`
    SELECT jobs.*, sources.company_name AS source_company_name, sources.source_url AS source_source_url
    FROM mjorbit.company_jobs jobs
    LEFT JOIN mjorbit.company_job_sources sources ON sources.id = jobs.source_id
    WHERE jobs.status = 'active'
      AND jobs.source_id IS NOT NULL
  `);

  const invalidIds = [];
  for (const row of rows.rows) {
    const validation = validateImportedCompanyJob(row, {
      companyName: row.source_company_name || row.company_name,
      sourceUrl: row.source_source_url || row.source_url || ''
    });

    if (!validation.isValid) {
      invalidIds.push(row.id);
    }
  }

  if (invalidIds.length) {
    await pool.query(
      `UPDATE mjorbit.company_jobs
       SET status = 'hidden',
           is_valid_job = false,
           is_india_job = false,
           job_status = 'Inactive',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ANY($1::int[])`,
      [invalidIds]
    );
  }

  await pool.query(`
    UPDATE mjorbit.company_job_sources sources
    SET total_jobs_fetched = COALESCE(stats.total_jobs, 0),
        updated_at = CURRENT_TIMESTAMP
    FROM (
      SELECT source_id, COUNT(*)::int AS total_jobs
      FROM mjorbit.company_jobs
      WHERE status = 'active'
        AND source_id IS NOT NULL
      GROUP BY source_id
    ) stats
    WHERE sources.id = stats.source_id
  `);

  await pool.query(`
    UPDATE mjorbit.company_job_sources
    SET total_jobs_fetched = 0,
        updated_at = CURRENT_TIMESTAMP
    WHERE id NOT IN (
      SELECT DISTINCT source_id
      FROM mjorbit.company_jobs
      WHERE source_id IS NOT NULL
        AND status = 'active'
    )
  `);

  return { cleaned: invalidIds.length };
}

async function cleanupOldCompanyCareerJobs({ cleanupType = 'auto', createdBy = null } = {}) {
  const startedAt = new Date();
  const deleteResult = await pool.query(
    `
      DELETE FROM mjorbit.company_jobs
      WHERE source_type = 'company_career'
        AND ${COMPANY_CAREER_EFFECTIVE_DATE_SQL} < CURRENT_DATE - INTERVAL '${COMPANY_CAREER_RETENTION_DAYS} days'
      RETURNING id
    `
  );
  const completedAt = new Date();

  await pool.query(`
    UPDATE mjorbit.company_job_sources sources
    SET total_jobs_fetched = COALESCE(stats.total_jobs, 0),
        updated_at = CURRENT_TIMESTAMP
    FROM (
      SELECT source_id, COUNT(*)::int AS total_jobs
      FROM mjorbit.company_jobs
      WHERE status = 'active'
        AND source_id IS NOT NULL
      GROUP BY source_id
    ) stats
    WHERE sources.id = stats.source_id
  `);
  await pool.query(`
    UPDATE mjorbit.company_job_sources
    SET total_jobs_fetched = 0,
        updated_at = CURRENT_TIMESTAMP
    WHERE id NOT IN (
      SELECT DISTINCT source_id
      FROM mjorbit.company_jobs
      WHERE source_id IS NOT NULL
        AND status = 'active'
    )
  `);

  await pool.query(
    `
      INSERT INTO mjorbit.company_career_cleanup_logs (
        deleted_count, cleanup_type, started_at, completed_at, created_by
      )
      VALUES ($1, $2, $3, $4, $5)
    `,
    [deleteResult.rowCount || 0, cleanupType, startedAt, completedAt, createdBy]
  );

  return {
    success: true,
    deletedCount: deleteResult.rowCount || 0,
    cleanupType,
    message: 'Old company career jobs removed successfully.'
  };
}

async function writeSyncLog({
  syncType,
  sourceKind,
  sourceId = null,
  sourceName = '',
  status = 'success',
  message = '',
  recordsCount = 0,
  startedAt = new Date(),
  completedAt = new Date()
}) {
  await pool.query(
    `
      INSERT INTO mjorbit.sync_logs (
        sync_type, source_kind, source_id, source_name, status, message, records_count, started_at, completed_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
    `,
    [syncType, sourceKind, sourceId, sourceName, status, message, recordsCount, startedAt, completedAt]
  );
}

async function bulkInsertCompanyJobs(source, jobs) {
  if (!jobs.length) {
    return { inserted: 0, failed: 0 };
  }

  let inserted = 0;

  for (const job of jobs) {
    const duplicate = await pool.query(
      `
        SELECT id
        FROM mjorbit.company_jobs existing
        WHERE LOWER(COALESCE(existing.company_name, '')) = LOWER($1)
          AND LOWER(COALESCE(existing.job_title, '')) = LOWER($2)
          AND LOWER(COALESCE(existing.location, '')) = LOWER($3)
          AND LOWER(COALESCE(existing.apply_url, '')) = LOWER($4)
        LIMIT 1
      `,
      [
        limitText(job.company_name, 255),
        limitText(job.job_title, 255),
        limitText(job.location, 255),
        limitText(job.apply_url, 2000)
      ]
    );

    if (duplicate.rows[0]) {
      continue;
    }

    const result = await pool.query(
      `
        INSERT INTO mjorbit.company_jobs (
          company_name, job_title, location, career_category, career_sub_category, employment_type,
          experience_level, job_location, country, experience, skills, job_description,
          apply_url, source_url, company_logo, source_id, source_company, source_portal, source_type, portal_access_status,
          job_type, work_mode, job_status, posted_date, expiry_date, imported_at, last_synced_at, is_india_job, is_valid_job, status
        )
        VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,$26,$27,$28
        )
        RETURNING id
      `,
      [
        limitText(job.company_name, 255),
        limitText(job.job_title, 255),
        limitText(job.location, 255),
        limitText(job.career_category, 120),
        limitText(job.career_sub_category, 120),
        limitText(job.employment_type, 120),
        limitText(job.experience_level, 120),
        limitText(job.job_location || job.location, 255),
        limitText(job.country || 'India', 100),
        limitText(job.experience, 255),
        job.skills,
        job.job_description,
        limitText(job.apply_url, 2000),
        limitText(job.source_url, 2000),
        limitText(job.company_logo, 2000),
        source.id,
        limitText(job.source_company || source.company_name, 255),
        limitText(job.source_portal || source.company_name, 255),
        'company_career',
        limitText(job.portal_access_status || source.portal_access_status || '', 60),
        limitText(job.job_type, 100),
        limitText(job.work_mode, 100),
        limitText(job.job_status || 'Active', 50),
        job.posted_date,
        job.expiry_date || null,
        job.is_india_job !== false,
        job.is_valid_job !== false,
        limitText(job.status, 20)
      ]
    );

    inserted += result.rows.length;
  }

  return {
    inserted,
    failed: 0
  };
}

async function syncSingleCompanySource(source, startedAt = new Date()) {
  const collectorResult = await buildImportedJobsFromSource(source, {
    pageSize: DEFAULT_PAGE_SIZE,
    maxPages: MAX_PAGE_LIMIT
  });

  const existingRows = await pool.query(
    `
      SELECT company_name, job_title, location, apply_url
      FROM mjorbit.company_jobs
      WHERE source_id = $1
    `,
    [source.id]
  );

  const seenSignatures = new Set(existingRows.rows.map((row) => getJobSignature(row)));
  const jobsToInsert = [];
  let sourceFailed = collectorResult.totalFailed || 0;
  const sourcePortalJobsFound = collectorResult.totalPortalJobsFound ?? collectorResult.totalFetched ?? 0;
  const sourceJobsAfterParsing = collectorResult.totalJobsAfterParsing ?? collectorResult.totalFetched ?? 0;
  const sourceJobsAfterIndiaFilter = collectorResult.totalJobsAfterIndiaFilter ?? collectorResult.totalIndiaJobs ?? 0;
  const sourceJobsAfterValidation = collectorResult.totalJobsAfterValidation ?? collectorResult.totalIndiaJobs ?? 0;

  for (const page of collectorResult.pages) {
    const pageLabel = `page ${page.pageNumber}`;
    console.log(
      `[Company Sync] ${source.company_name} | ${source.source_url} | ${pageLabel} | portalJobsFound=${page.jobsFound} | jobsAfterParsing=${page.jobsAfterParsing ?? page.jobsFound} | jobsAfterIndiaFilter=${page.jobsAfterIndiaFilter ?? page.eligibleJobsFound ?? 0} | jobsAfterValidation=${page.jobsAfterValidation ?? page.eligibleJobsFound ?? 0} | next=${page.nextPageUrl || 'none'}${page.error ? ` | note=${page.error}` : ''}`
    );
  }

  for (const job of collectorResult.jobs) {
    const signature = getJobSignature(job);
    if (seenSignatures.has(signature)) {
      continue;
    }
    seenSignatures.add(signature);
    jobsToInsert.push(job);
  }

  const insertResult = await bulkInsertCompanyJobs(source, jobsToInsert);
  const sourceInserted = insertResult.inserted;
  const sourceFetched = collectorResult.totalFetched || 0;
  const sourceValidIndiaJobs = collectorResult.totalIndiaJobs || 0;
  const sourceSkippedDuplicates = Math.max(0, jobsToInsert.length - sourceInserted);
  const sourceSkippedNonIndia = collectorResult.totalSkippedNonIndia || 0;
  const sourceSkippedInvalidTitle = collectorResult.totalSkippedInvalidTitle || 0;
  const sourceSkippedSignInRequired = collectorResult.totalSkippedSignInRequired || 0;
  const sourceSkippedLocationUnknown = collectorResult.totalSkippedLocationUnknown || 0;
  const sourceFailedReason = collectorResult.failedReason || collectorResult.pages.find((page) => page.error && page.error !== 'Duplicate page detected')?.error || '';
  const sourceAdapter = collectorResult.sourceAdapter || source.portal_type || '';
  const sourceType = collectorResult.sourceType || source.parser_mode || '';
  const portalAccessStatus = collectorResult.portalAccessStatus || (sourceFailedReason ? 'IMPORT_FAILED' : 'PUBLIC_JOBS_AVAILABLE');
  const portalAccessLabel = collectorResult.portalAccessLabel || getPortalAccessStatusLabel(portalAccessStatus);
  const portalAccessMessage = collectorResult.portalAccessMessage
    || sourceFailedReason
    || (sourceInserted <= 0 ? 'No jobs imported yet. Check source URL or run Sync Now.' : '');
  const sourceJobsAfterDuplicateCheck = jobsToInsert.length;
  const activeIndiaJobsCountResult = await pool.query(
    `
      SELECT COUNT(*)::int AS total
      FROM mjorbit.company_jobs
      WHERE source_id = $1
        AND status = 'active'
        AND is_india_job = true
        AND is_valid_job = true
    `,
    [source.id]
  );
  const sourceActiveIndiaJobs = activeIndiaJobsCountResult.rows[0]?.total || 0;
  const status = portalAccessStatus === 'IMPORT_FAILED' ? 'failed' : 'success';

  console.log(
    `[Company Sync Summary] ${source.company_name} | ${source.source_url} | adapter=${sourceAdapter} | type=${sourceType} | portalJobsFound=${sourcePortalJobsFound} | jobsAfterParsing=${sourceJobsAfterParsing} | jobsAfterIndiaFilter=${sourceJobsAfterIndiaFilter} | jobsAfterValidation=${sourceJobsAfterValidation} | jobsAfterDuplicateCheck=${sourceJobsAfterDuplicateCheck} | jobsInserted=${sourceInserted} | activeIndiaJobs=${sourceActiveIndiaJobs} | skipped_duplicates=${sourceSkippedDuplicates} | skipped_non_india=${sourceSkippedNonIndia} | skipped_invalid_title=${sourceSkippedInvalidTitle} | skipped_sign_in_required=${sourceSkippedSignInRequired} | skipped_location_unknown=${sourceSkippedLocationUnknown} | access=${portalAccessStatus} | failed=${sourceFailed}${sourceFailedReason ? ` | reason=${sourceFailedReason}` : ''}`
  );

  await pool.query(
    `
      UPDATE mjorbit.company_job_sources
      SET last_synced_at = CURRENT_TIMESTAMP,
          total_jobs_fetched = $2,
          last_sync_status = $3,
          portal_access_status = $4,
          portal_access_message = $5,
          requires_login = $6,
          requires_signup = $7,
          supported_countries = $8,
          supported_categories = $9,
          last_successful_import = $10,
          last_failed_import = $11,
          last_import_summary = $12,
          portal_type = $13,
          parser_mode = $14,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
    `,
    [
      source.id,
      sourceActiveIndiaJobs,
      status,
      portalAccessStatus,
      portalAccessMessage,
      portalAccessStatus === 'SIGN_IN_REQUIRED',
      portalAccessStatus === 'SIGN_UP_REQUIRED',
      'India',
      Array.from(new Set(jobsToInsert.map((job) => job.career_category).filter(Boolean))).join(', '),
      portalAccessStatus === 'IMPORT_FAILED' ? source.last_successful_import || null : new Date(),
      portalAccessStatus === 'IMPORT_FAILED' ? new Date() : null,
      `Portal Jobs Found ${sourcePortalJobsFound} | Jobs After Parsing ${sourceJobsAfterParsing} | India Jobs Found ${sourceJobsAfterIndiaFilter} | Jobs After Validation ${sourceJobsAfterValidation} | Jobs After Duplicate Check ${sourceJobsAfterDuplicateCheck} | Jobs Imported ${sourceInserted} | Jobs Displayed ${sourceActiveIndiaJobs} | Duplicates Skipped ${sourceSkippedDuplicates} | Skipped non-India ${sourceSkippedNonIndia} | Skipped invalid title ${sourceSkippedInvalidTitle} | Skipped sign-in required ${sourceSkippedSignInRequired} | Skipped location unknown ${sourceSkippedLocationUnknown}`,
      sourceAdapter,
      sourceType
    ]
  );

  await notifySuperAdminsPortalAccessRequired(source, portalAccessStatus);

  await writeSyncLog({
    syncType: 'company-careers',
    sourceKind: 'company-portal',
    sourceId: source.id,
    sourceName: source.company_name,
    status,
    message: `Portal jobs found ${sourcePortalJobsFound}, jobs after parsing ${sourceJobsAfterParsing}, India jobs found ${sourceJobsAfterIndiaFilter}, jobs after validation ${sourceJobsAfterValidation}, jobs after duplicate check ${sourceJobsAfterDuplicateCheck}, jobs imported ${sourceInserted}, jobs displayed ${sourceActiveIndiaJobs}, skipped ${sourceSkippedDuplicates} duplicates, skipped ${sourceSkippedNonIndia} non-India, skipped ${sourceSkippedInvalidTitle} invalid title, skipped ${sourceSkippedSignInRequired} sign-in required, skipped ${sourceSkippedLocationUnknown} location unknown.${sourceFailedReason ? ` Failed reason: ${sourceFailedReason}.` : ''} Access: ${portalAccessLabel}.`,
    recordsCount: sourceInserted,
    startedAt,
    completedAt: new Date()
  });

  return {
    id: source.id,
    company_name: source.company_name,
    source_url: source.source_url,
    totalPortalJobsFound: sourcePortalJobsFound,
    totalJobsAfterParsing: sourceJobsAfterParsing,
    totalJobsAfterIndiaFilter: sourceJobsAfterIndiaFilter,
    totalJobsAfterValidation: sourceJobsAfterValidation,
    totalJobsAfterDuplicateCheck: sourceJobsAfterDuplicateCheck,
    totalFetched: sourceFetched,
    totalValidIndiaJobs: sourceValidIndiaJobs,
    totalInserted: sourceInserted,
    totalDisplayed: sourceActiveIndiaJobs,
    totalSkippedDuplicates: sourceSkippedDuplicates,
    totalSkippedNonIndia: sourceSkippedNonIndia,
    totalSkippedInvalidTitle: sourceSkippedInvalidTitle,
    totalSkippedSignInRequired: sourceSkippedSignInRequired,
    totalSkippedLocationUnknown: sourceSkippedLocationUnknown,
    failedReason: sourceFailedReason || portalAccessMessage,
    sourceAdapter,
    sourceType,
    portalAccessStatus,
    portalAccessLabel,
    portalAccessMessage,
    totalFailed: sourceFailed
  };
}

async function syncCompanySources() {
  if (companySyncRunning) {
    return { success: true, skipped: true, message: 'Company sync already running.' };
  }

  companySyncRunning = true;
  const startedAt = new Date();

  try {
    await ensureDefaultCompanySources();
    const cleanupSummary = await cleanupImportedCompanyJobs();
    const sourceRows = await pool.query(
      `SELECT * FROM mjorbit.company_job_sources WHERE status = 'active' ORDER BY created_at ASC`
    );

    let totalFetched = 0;
    let totalValidIndiaJobs = 0;
    let totalInserted = 0;
    let totalSkippedDuplicates = 0;
    let totalSkippedNonIndia = 0;
    let totalSkippedInvalidTitle = 0;
    let totalSkippedSignInRequired = 0;
    let totalSkippedLocationUnknown = 0;
    let totalFailed = 0;
    const sourceSummaries = [];

    for (const source of sourceRows.rows) {
      try {
        const summary = await syncSingleCompanySource(source, startedAt);
        totalFetched += summary.totalFetched;
        totalValidIndiaJobs += summary.totalValidIndiaJobs;
        totalInserted += summary.totalInserted;
        totalSkippedDuplicates += summary.totalSkippedDuplicates;
        totalSkippedNonIndia += summary.totalSkippedNonIndia;
        totalSkippedInvalidTitle += summary.totalSkippedInvalidTitle;
        totalSkippedSignInRequired += summary.totalSkippedSignInRequired;
        totalSkippedLocationUnknown += summary.totalSkippedLocationUnknown;
        totalFailed += summary.totalFailed;
        sourceSummaries.push(summary);
      } catch (sourceError) {
        totalFailed += 1;
        await pool.query(
          `
            UPDATE mjorbit.company_job_sources
            SET last_synced_at = CURRENT_TIMESTAMP,
                last_sync_status = 'failed',
                portal_access_status = 'IMPORT_FAILED',
                portal_access_message = $2,
                last_failed_import = CURRENT_TIMESTAMP,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1
          `,
          [source.id, sourceError.message]
        );

        await writeSyncLog({
          syncType: 'company-careers',
          sourceKind: 'company-portal',
          sourceId: source.id,
          sourceName: source.company_name,
          status: 'failed',
          message: sourceError.message,
          recordsCount: 0,
          startedAt,
          completedAt: new Date()
        });

        sourceSummaries.push({
          id: source.id,
          company_name: source.company_name,
          source_url: source.source_url,
          totalPortalJobsFound: 0,
          totalJobsAfterParsing: 0,
          totalJobsAfterIndiaFilter: 0,
          totalJobsAfterValidation: 0,
          totalJobsAfterDuplicateCheck: 0,
          totalFetched: 0,
          totalValidIndiaJobs: 0,
          totalInserted: 0,
          totalDisplayed: 0,
          totalSkippedDuplicates: 0,
          totalSkippedNonIndia: 0,
          totalSkippedInvalidTitle: 0,
          totalSkippedSignInRequired: 0,
          totalSkippedLocationUnknown: 0,
          failedReason: sourceError.message,
          sourceAdapter: source.portal_type || '',
          sourceType: source.parser_mode || '',
          portalAccessStatus: 'IMPORT_FAILED',
          portalAccessLabel: getPortalAccessStatusLabel('IMPORT_FAILED'),
          portalAccessMessage: sourceError.message,
          totalFailed: 1
        });
      }
    }

    return {
      success: true,
      cleanupSummary,
      totalFetched,
      totalValidIndiaJobs,
      totalInserted,
      totalSkippedDuplicates,
      totalSkippedNonIndia,
      totalSkippedInvalidTitle,
      totalSkippedSignInRequired,
      totalSkippedLocationUnknown,
      totalFailed,
      sources: sourceRows.rows.length,
      results: sourceSummaries,
      message: sourceRows.rows.length
        ? `Fetched ${totalFetched} jobs, valid India jobs ${totalValidIndiaJobs}, imported ${totalInserted}, skipped ${totalSkippedDuplicates} duplicates, skipped ${totalSkippedNonIndia} non-India, skipped ${totalSkippedInvalidTitle} invalid title, skipped ${totalSkippedSignInRequired} sign-in required, skipped ${totalSkippedLocationUnknown} location unknown.`
        : 'No active company sources configured yet.'
    };
  } catch (error) {
    await writeSyncLog({
      syncType: 'company-careers',
      sourceKind: 'company-portal',
      status: 'failed',
      message: error.message,
      startedAt,
      completedAt: new Date()
    });
    throw error;
  } finally {
    companySyncRunning = false;
  }
}

async function syncSingleTelegramSource(source, startedAt = new Date()) {
  const normalizedChannelUrl = normalizeTelegramSourceUrl(source.channel_ref);
  const useFallbackSamples = process.env.MJORBIT_TELEGRAM_SAMPLE_MODE === 'true';
  const channelMessages = useFallbackSamples
    ? buildSampleTelegramMessages(source)
    : await fetchTelegramChannelMessages({
        ...source,
        channel_ref: normalizedChannelUrl
      }, { limit: TELEGRAM_CHANNEL_SYNC_LIMIT });

  let sourceCount = 0;
  let duplicateCount = 0;
  let rejectedCount = 0;
  let latestError = '';

  for (const message of channelMessages) {
    const parsed = parseTelegramText(message.rawText, message.sourceName, normalizedChannelUrl, {
      postedAt: message.postedAt,
      originalMessageUrl: message.originalMessageUrl || message.sourceLink,
      channelName: message.channelName || source.channel_name
    });

    const duplicate = await pool.query(
      `
        SELECT id
        FROM mjorbit.freelance_projects
        WHERE (telegram_source_id = $1 AND telegram_message_id = $2)
           OR raw_text_hash = $3
        LIMIT 1
      `,
      [source.id, String(message.messageId || ''), parsed.raw_text_hash]
    );

    if (duplicate.rows[0]) {
      duplicateCount += 1;
      continue;
    }

    if (!parsed.project_title || parsed.description.length < 25 || (!parsed.contact_link && !parsed.original_message_url)) {
      rejectedCount += 1;
      latestError = 'Some Telegram posts were skipped because they did not have enough project details.';
      continue;
    }

    await pool.query(
      `
        INSERT INTO mjorbit.freelance_projects (
          project_title, description, budget, currency, skills, source_type, source_name,
          source_link, telegram_source_id, telegram_message_id, contact_link, work_mode, duration,
          posted_date, last_synced_at, status, raw_text, raw_text_hash
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,CURRENT_TIMESTAMP,$15,$16,$17)
      `,
      [
        parsed.project_title,
        parsed.description,
        parsed.budget,
        parsed.currency || 'INR',
        parsed.skills,
        'telegram',
        parsed.channel_name || parsed.source_name,
        parsed.source_link || parsed.original_message_url,
        source.id,
        String(message.messageId || ''),
        parsed.contact_link || parsed.original_message_url,
        parsed.work_mode,
        parsed.duration,
        parsed.posted_date,
        parsed.status,
        parsed.raw_text,
        parsed.raw_text_hash
      ]
    );
    sourceCount += 1;
  }

  const status = latestError && !sourceCount ? 'failed' : 'success';
  const message = status === 'failed'
    ? latestError || 'Telegram import failed.'
    : `Imported ${sourceCount} Telegram projects, skipped ${duplicateCount} duplicates, rejected ${rejectedCount} posts.`;

  await pool.query(
    `
      UPDATE mjorbit.telegram_sources
      SET channel_ref = $2,
          last_synced_at = CURRENT_TIMESTAMP,
          total_projects_fetched = $3,
          last_sync_status = $4,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
    `,
    [
      source.id,
      normalizedChannelUrl,
      sourceCount,
      status
    ]
  );

  await writeSyncLog({
    syncType: 'telegram-projects',
    sourceKind: 'telegram-channel',
    sourceId: source.id,
    sourceName: source.channel_name,
    status,
    message,
    recordsCount: sourceCount,
    startedAt,
    completedAt: new Date()
  });

  return {
    sourceId: source.id,
    channelName: source.channel_name,
    channelRef: normalizedChannelUrl,
    imported: sourceCount,
    duplicates: duplicateCount,
    rejected: rejectedCount,
    status,
    errorMessage: latestError
  };
}

async function syncTelegramSources() {
  if (telegramSyncRunning) {
    return { success: true, skipped: true, message: 'Telegram sync already running.' };
  }

  telegramSyncRunning = true;
  const startedAt = new Date();

  try {
    await ensureDefaultTelegramSources();
    const archiveSummary = await archiveOldTelegramProjects();
    const sourceRows = await pool.query(
      `SELECT * FROM mjorbit.telegram_sources WHERE status = 'active' ORDER BY created_at ASC`
    );

    let imported = 0;
    const results = [];

    for (const source of sourceRows.rows) {
      try {
        const summary = await syncSingleTelegramSource(source, startedAt);
        imported += summary.imported;
        results.push(summary);
      } catch (sourceError) {
        await pool.query(
          `
            UPDATE mjorbit.telegram_sources
            SET last_synced_at = CURRENT_TIMESTAMP,
                last_sync_status = 'failed',
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1
          `,
          [source.id]
        );

        await writeSyncLog({
          syncType: 'telegram-projects',
          sourceKind: 'telegram-channel',
          sourceId: source.id,
          sourceName: source.channel_name,
          status: 'failed',
          message: sourceError.message,
          recordsCount: 0,
          startedAt,
          completedAt: new Date()
        });

        results.push({
          sourceId: source.id,
          channelName: source.channel_name,
          channelRef: source.channel_ref,
          imported: 0,
          duplicates: 0,
          rejected: 0,
          status: 'failed',
          errorMessage: sourceError.message
        });
      }
    }

    return {
      success: true,
      imported,
       archiveSummary,
      results,
      sources: sourceRows.rows.length,
      message: sourceRows.rows.length
        ? 'Telegram sources synced into MJOrbit freelance projects.'
        : 'No active Telegram sources configured yet.'
    };
  } catch (error) {
    await writeSyncLog({
      syncType: 'telegram-projects',
      sourceKind: 'telegram-channel',
      status: 'failed',
      message: error.message,
      startedAt,
      completedAt: new Date()
    });
    throw error;
  } finally {
    telegramSyncRunning = false;
  }
}

async function getSyncLogs(limit = 20) {
  const result = await pool.query(
    `
      SELECT *
      FROM mjorbit.sync_logs
      ORDER BY started_at DESC, id DESC
      LIMIT $1
    `,
    [limit]
  );
  return result.rows;
}

module.exports = {
  COMPANY_CAREER_EFFECTIVE_DATE_SQL,
  COMPANY_CAREER_RETENTION_DAYS,
  TELEGRAM_PROJECT_RETENTION_DAYS,
  archiveOldTelegramProjects,
  cleanupOldCompanyCareerJobs,
  cleanupImportedCompanyJobs,
  ensureDefaultCompanySources,
  ensureDefaultTelegramSources,
  parseImportSummary,
  getSyncLogs,
  syncSingleCompanySource,
  syncCompanySources,
  syncSingleTelegramSource,
  syncTelegramSources
};
