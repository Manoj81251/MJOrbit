const express = require('express');

const { requireAuth, requireAdmin } = require('../auth');
const { pool } = require('../db');
const {
  buildImportedJobsFromSource,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_LIMIT,
  getCompanyCollectorConfigs,
  getJobSignature,
  getPortalAccessStatusLabel,
  validateImportedCompanyJob
} = require('../services/companyJobCollector');
const {
  cleanupImportedCompanyJobs,
  ensureDefaultCompanySources,
  parseImportSummary,
  syncCompanySources,
  syncSingleCompanySource
} = require('../services/syncService');

const router = express.Router();

function inferDiagnosticReason(summary = {}) {
  const portalJobsFound = Number(summary.portal_jobs_found || 0);
  const jobsAfterParsing = Number(summary.jobs_after_parsing || 0);
  const jobsAfterIndiaFilter = Number(summary.india_jobs_found || 0);
  const jobsAfterValidation = Number(summary.jobs_after_validation || 0);
  const jobsAfterDuplicateCheck = Number(summary.jobs_after_duplicate_check || 0);
  const jobsImported = Number(summary.jobs_imported || 0);
  const jobsDisplayed = Number(summary.jobs_displayed || summary.jobs_returned_to_frontend || 0);
  const failedReason = String(summary.failed_reason || '').trim();

  if (failedReason) {
    return failedReason;
  }
  if (portalJobsFound <= 0) {
    return 'No job cards found from portal.';
  }
  if (jobsAfterParsing <= 0) {
    return 'Parser issue after fetch.';
  }
  if (jobsAfterIndiaFilter <= 0) {
    return 'Location filter issue.';
  }
  if (jobsAfterValidation <= 0) {
    return 'Validation failure.';
  }
  if (jobsAfterDuplicateCheck <= 0 || (jobsImported <= 0 && jobsDisplayed > 0)) {
    return 'Duplicate issue.';
  }
  if (jobsImported <= 0 && jobsAfterDuplicateCheck > 0) {
    return 'Database issue.';
  }
  return '';
}

function buildSourceDiagnosticsRow(row, displayedCount) {
  const importDebug = parseImportSummary(row.last_import_summary);
  const summary = {
    company: row.company_name,
    portal_url: row.source_url,
    jobs_found: importDebug.portal_jobs_found || 0,
    jobs_parsed: importDebug.jobs_after_parsing || 0,
    jobs_after_india_filter: importDebug.india_jobs_found || 0,
    jobs_after_validation: importDebug.jobs_after_validation || 0,
    jobs_saved: importDebug.jobs_imported || 0,
    jobs_displayed: displayedCount || 0,
    jobs_after_duplicate_check: importDebug.jobs_after_duplicate_check || 0,
    duplicates_skipped: importDebug.duplicates_skipped || 0,
    skipped_non_india: importDebug.skipped_non_india || 0,
    skipped_invalid_title: importDebug.skipped_invalid_title || 0,
    skipped_sign_in_required: importDebug.skipped_sign_in_required || 0,
    skipped_location_unknown: importDebug.skipped_location_unknown || 0,
    last_error: String(row.portal_access_message || '').trim(),
    portal_access_status: row.portal_access_status || '',
    last_synced_at: row.last_synced_at || null
  };

  return {
    id: row.id,
    ...summary,
    reason: inferDiagnosticReason({
      portal_jobs_found: summary.jobs_found,
      jobs_after_parsing: summary.jobs_parsed,
      india_jobs_found: summary.jobs_after_india_filter,
      jobs_after_validation: summary.jobs_after_validation,
      jobs_after_duplicate_check: summary.jobs_after_duplicate_check,
      jobs_imported: summary.jobs_saved,
      jobs_displayed: summary.jobs_displayed,
      failed_reason: summary.last_error
    })
  };
}

router.post('/admin/company-jobs/collect', requireAuth, requireAdmin, async (_req, res) => {
  const result = await syncCompanySources();
  res.json(result);
});

router.get('/admin/company-jobs/collector-configs', requireAuth, requireAdmin, (_req, res) => {
  res.json({ success: true, configs: getCompanyCollectorConfigs() });
});

router.get('/admin/company-sources', requireAuth, requireAdmin, async (_req, res) => {
  await ensureDefaultCompanySources();
  await cleanupImportedCompanyJobs();
  const [sources, jobs] = await Promise.all([
    pool.query(`SELECT * FROM mjorbit.company_job_sources ORDER BY updated_at DESC, created_at DESC`),
    pool.query(`SELECT * FROM mjorbit.company_jobs WHERE status = 'active' AND source_id IS NOT NULL`)
  ]);

  const totalsBySource = jobs.rows.reduce((accumulator, row) => {
    const sourceId = Number.parseInt(row.source_id, 10);
    if (!Number.isInteger(sourceId)) {
      return accumulator;
    }

    const validation = validateImportedCompanyJob(row, {
      companyName: row.company_name || '',
      sourceUrl: row.source_url || ''
    });

    if (validation.isValid) {
      accumulator[sourceId] = (accumulator[sourceId] || 0) + 1;
    }

    return accumulator;
  }, {});

  res.json({
    success: true,
    data: sources.rows.map((row) => ({
      ...row,
      total_jobs_fetched: totalsBySource[row.id] || 0,
      portal_access_label: getPortalAccessStatusLabel(row.portal_access_status),
      error_message: row.portal_access_message || '',
      import_debug: {
        ...parseImportSummary(row.last_import_summary),
        jobs_returned_to_frontend: totalsBySource[row.id] || 0,
        failed_reason: row.portal_access_message || '',
        no_jobs_message: (totalsBySource[row.id] || 0) > 0 ? '' : 'No jobs imported yet. Check source URL or run Sync Now.'
      }
    }))
  });
});

router.get('/admin/company-sources/diagnostics', requireAuth, requireAdmin, async (_req, res) => {
  await ensureDefaultCompanySources();
  await cleanupImportedCompanyJobs();
  const [sources, jobs] = await Promise.all([
    pool.query(`SELECT * FROM mjorbit.company_job_sources ORDER BY updated_at DESC, created_at DESC`),
    pool.query(`SELECT * FROM mjorbit.company_jobs WHERE status = 'active' AND source_id IS NOT NULL`)
  ]);

  const displayedBySource = jobs.rows.reduce((accumulator, row) => {
    const sourceId = Number.parseInt(row.source_id, 10);
    if (!Number.isInteger(sourceId)) {
      return accumulator;
    }

    const validation = validateImportedCompanyJob(row, {
      companyName: row.company_name || '',
      sourceUrl: row.source_url || ''
    });
    if (validation.isValid) {
      accumulator[sourceId] = (accumulator[sourceId] || 0) + 1;
    }
    return accumulator;
  }, {});

  res.json({
    success: true,
    data: sources.rows.map((row) => buildSourceDiagnosticsRow(row, displayedBySource[row.id] || 0))
  });
});

router.post('/admin/company-sources/:id/test-import', requireAuth, requireAdmin, async (req, res) => {
  await ensureDefaultCompanySources();
  const sourceId = Number.parseInt(req.params.id, 10);
  const sourceResult = await pool.query(`SELECT * FROM mjorbit.company_job_sources WHERE id = $1 LIMIT 1`, [sourceId]);
  const source = sourceResult.rows[0];

  if (!source) {
    return res.status(404).json({ success: false, error: 'Company source not found.' });
  }

  const [firstPageResult, fullResult, existingJobsResult, displayedCountResult] = await Promise.all([
    buildImportedJobsFromSource(source, { pageSize: DEFAULT_PAGE_SIZE, maxPages: 1 }),
    buildImportedJobsFromSource(source, { pageSize: DEFAULT_PAGE_SIZE, maxPages: MAX_PAGE_LIMIT }),
    pool.query(
      `
        SELECT company_name, job_title, location, apply_url
        FROM mjorbit.company_jobs
        WHERE source_id = $1
      `,
      [sourceId]
    ),
    pool.query(
      `
        SELECT COUNT(*)::int AS total
        FROM mjorbit.company_jobs
        WHERE source_id = $1
          AND status = 'active'
          AND is_india_job = true
          AND is_valid_job = true
      `,
      [sourceId]
    )
  ]);

  const seenExisting = new Set(existingJobsResult.rows.map((row) => getJobSignature(row)));
  const jobsAfterDuplicateCheck = fullResult.jobs.filter((job) => !seenExisting.has(getJobSignature(job))).length;
  const jobsDisplayed = displayedCountResult.rows[0]?.total || 0;
  const firstPageSummary = {
    jobs_found: firstPageResult.totalPortalJobsFound || 0,
    jobs_parsed: firstPageResult.totalJobsAfterParsing || 0,
    jobs_after_india_filter: firstPageResult.totalJobsAfterIndiaFilter || 0,
    jobs_after_validation: firstPageResult.totalJobsAfterValidation || 0,
    skipped_non_india: firstPageResult.totalSkippedNonIndia || 0,
    skipped_invalid_title: firstPageResult.totalSkippedInvalidTitle || 0,
    skipped_sign_in_required: firstPageResult.totalSkippedSignInRequired || 0,
    skipped_location_unknown: firstPageResult.totalSkippedLocationUnknown || 0,
    last_error: firstPageResult.failedReason || '',
    pages: firstPageResult.pages
  };
  const allPagesSummary = {
    jobs_found: fullResult.totalPortalJobsFound || 0,
    jobs_parsed: fullResult.totalJobsAfterParsing || 0,
    jobs_after_india_filter: fullResult.totalJobsAfterIndiaFilter || 0,
    jobs_after_validation: fullResult.totalJobsAfterValidation || 0,
    jobs_after_duplicate_check: jobsAfterDuplicateCheck,
    jobs_saved: jobsAfterDuplicateCheck,
    jobs_displayed: jobsDisplayed,
    skipped_non_india: fullResult.totalSkippedNonIndia || 0,
    skipped_invalid_title: fullResult.totalSkippedInvalidTitle || 0,
    skipped_sign_in_required: fullResult.totalSkippedSignInRequired || 0,
    skipped_location_unknown: fullResult.totalSkippedLocationUnknown || 0,
    total_failed: fullResult.totalFailed || 0,
    last_error: fullResult.failedReason || '',
    portal_access_status: fullResult.portalAccessStatus || '',
    source_adapter: fullResult.sourceAdapter || source.portal_type || '',
    source_type: fullResult.sourceType || source.parser_mode || '',
    pages: fullResult.pages
  };
  const reason = inferDiagnosticReason({
    portal_jobs_found: allPagesSummary.jobs_found,
    jobs_after_parsing: allPagesSummary.jobs_parsed,
    india_jobs_found: allPagesSummary.jobs_after_india_filter,
    jobs_after_validation: allPagesSummary.jobs_after_validation,
    jobs_after_duplicate_check: allPagesSummary.jobs_after_duplicate_check,
    jobs_imported: allPagesSummary.jobs_saved,
    jobs_displayed: allPagesSummary.jobs_displayed,
    failed_reason: allPagesSummary.last_error
  });

  console.log(
    `[Company Import Diagnostic] ${source.company_name} | firstPageFound=${firstPageSummary.jobs_found} | allPagesFound=${allPagesSummary.jobs_found} | parsed=${allPagesSummary.jobs_parsed} | india=${allPagesSummary.jobs_after_india_filter} | validated=${allPagesSummary.jobs_after_validation} | duplicateCheck=${allPagesSummary.jobs_after_duplicate_check} | displayed=${allPagesSummary.jobs_displayed}${reason ? ` | reason=${reason}` : ''}`
  );

  res.json({
    success: true,
    data: {
      source: {
        id: source.id,
        company_name: source.company_name,
        source_url: source.source_url
      },
      first_page: firstPageSummary,
      all_pages: allPagesSummary,
      reason,
      extracted_jobs_preview: fullResult.jobs.slice(0, 10).map((job) => ({
        company_name: job.company_name,
        job_title: job.job_title,
        career_category: job.career_category,
        career_sub_category: job.career_sub_category,
        location: job.location,
        experience_level: job.experience_level,
        work_mode: job.work_mode,
        apply_url: job.apply_url
      }))
    }
  });
});

router.post('/admin/company-sources/:id/sync', requireAuth, requireAdmin, async (req, res) => {
  await ensureDefaultCompanySources();
  const sourceId = Number.parseInt(req.params.id, 10);
  const sourceResult = await pool.query(`SELECT * FROM mjorbit.company_job_sources WHERE id = $1 LIMIT 1`, [sourceId]);
  const source = sourceResult.rows[0];

  if (!source) {
    return res.status(404).json({ success: false, error: 'Company source not found.' });
  }

  const summary = await syncSingleCompanySource(source);
  res.json({
    success: true,
    message: summary.totalInserted > 0
      ? `Imported ${summary.totalInserted} jobs for ${summary.company_name}.`
      : summary.portalAccessMessage || 'No jobs imported yet. Check source URL or run Sync Now.',
    data: summary
  });
});

router.post('/admin/company-sources', requireAuth, requireAdmin, async (req, res) => {
  const result = await pool.query(
    `
      INSERT INTO mjorbit.company_job_sources (
        company_name, source_url, portal_type, parser_mode, status, supported_countries, supported_categories
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7)
      ON CONFLICT (source_url)
      DO UPDATE SET company_name = EXCLUDED.company_name,
                    portal_type = EXCLUDED.portal_type,
                    parser_mode = EXCLUDED.parser_mode,
                    status = EXCLUDED.status,
                    supported_countries = EXCLUDED.supported_countries,
                    supported_categories = EXCLUDED.supported_categories,
                    updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `,
    [
      String(req.body.company_name || '').trim(),
      String(req.body.source_url || '').trim(),
      String(req.body.portal_type || 'custom_html').trim(),
      String(req.body.parser_mode || 'paginated_jobs_page').trim(),
      String(req.body.status || 'active').trim(),
      String(req.body.supported_countries || 'India').trim(),
      String(req.body.supported_categories || '').trim()
    ]
  );

  res.status(201).json({ success: true, data: result.rows[0] });
});

router.put('/admin/company-sources/:id', requireAuth, requireAdmin, async (req, res) => {
  const result = await pool.query(
    `
      UPDATE mjorbit.company_job_sources
      SET company_name = $1,
          source_url = $2,
          portal_type = $3,
          parser_mode = $4,
          status = $5,
          supported_countries = $6,
          supported_categories = $7,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $8
      RETURNING *
    `,
    [
      String(req.body.company_name || '').trim(),
      String(req.body.source_url || '').trim(),
      String(req.body.portal_type || 'custom_html').trim(),
      String(req.body.parser_mode || 'paginated_jobs_page').trim(),
      String(req.body.status || 'active').trim(),
      String(req.body.supported_countries || 'India').trim(),
      String(req.body.supported_categories || '').trim(),
      Number.parseInt(req.params.id, 10)
    ]
  );

  res.json({ success: true, data: result.rows[0] || null });
});

router.post('/admin/company-sources/sync', requireAuth, requireAdmin, async (_req, res) => {
  const result = await syncCompanySources();
  res.json(result);
});

router.post('/admin/company-sources/cleanup', requireAuth, requireAdmin, async (_req, res) => {
  const result = await cleanupImportedCompanyJobs();
  res.json({ success: true, cleaned: result.cleaned || 0, message: `Cleaned ${result.cleaned || 0} invalid imported company jobs.` });
});

router.delete('/admin/company-sources/:id', requireAuth, requireAdmin, async (req, res) => {
  await pool.query('DELETE FROM mjorbit.company_job_sources WHERE id = $1', [Number.parseInt(req.params.id, 10)]);
  res.json({ success: true });
});

module.exports = router;
