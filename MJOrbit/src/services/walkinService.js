const { pool } = require('../db');

const {
  DISCOVERY_SCAN_FREQUENCY,
  SOURCE_TYPE_OPTIONS,
  discoverWalkinsFromSource,
  normalizeText,
  parseBoolean,
  sourceTypeLabel
} = require('./walkinAutoDiscoveryService');

let walkinImportRunning = false;
let walkinExpireRunning = false;

function buildWalkinTimestamp(dateValue, timeValue = '') {
  if (!dateValue) {
    return null;
  }
  const time = normalizeText(timeValue) || '00:00';
  const isoValue = `${String(dateValue).slice(0, 10)}T${time.length === 5 ? `${time}:00` : time}`;
  const parsed = new Date(isoValue);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDateOnly(date = new Date()) {
  return new Date(date.getTime() - (date.getTimezoneOffset() * 60000)).toISOString().slice(0, 10);
}

function stripTags(value) {
  return normalizeText(String(value || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

async function writeWalkinSyncLog({
  syncType,
  sourceKind = 'walkin',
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

function mapWalkinRow(row = {}) {
  return {
    ...row,
    registration_required: Boolean(row.registration_required),
    is_verified: Boolean(row.is_verified)
  };
}

async function expireWalkinDrives() {
  if (walkinExpireRunning) {
    return { success: true, skipped: true, message: 'Walk-in expiry already running.' };
  }

  walkinExpireRunning = true;
  const startedAt = new Date();
  try {
    const result = await pool.query(
      `
        UPDATE mjorbit.walkin_drives
        SET status = 'expired',
            expired_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE status <> 'expired'
          AND (
            walkin_date < CURRENT_DATE
            OR (
              walkin_date = CURRENT_DATE
              AND COALESCE(reporting_time, '00:00')::time < CURRENT_TIME
            )
          )
        RETURNING id
      `
    );

    await writeWalkinSyncLog({
      syncType: 'walkin-expiry',
      sourceKind: 'walkin-drive',
      status: 'success',
      message: `Expired ${result.rowCount || 0} walk-in drives.`,
      recordsCount: result.rowCount || 0,
      startedAt,
      completedAt: new Date()
    });

    return {
      success: true,
      expired: result.rowCount || 0,
      message: `Expired ${result.rowCount || 0} walk-in drives.`
    };
  } catch (error) {
    await writeWalkinSyncLog({
      syncType: 'walkin-expiry',
      sourceKind: 'walkin-drive',
      status: 'failed',
      message: error.message,
      startedAt,
      completedAt: new Date()
    });
    throw error;
  } finally {
    walkinExpireRunning = false;
  }
}


async function syncWalkinImportSources() {
  if (walkinImportRunning) {
    return { success: true, skipped: true, message: 'Walk-in import already running.' };
  }

  walkinImportRunning = true;
  const startedAt = new Date();
  try {
    const sourcesResult = await pool.query(
      `SELECT * FROM mjorbit.walkin_import_sources WHERE is_active = true ORDER BY updated_at DESC, created_at DESC`
    );

    let imported = 0;
    let failures = 0;
    const sourceSummaries = [];
    for (const source of sourcesResult.rows) {
      try {
        const result = await discoverWalkinsFromSource(source);
        imported += result.imported || 0;
        sourceSummaries.push({
          sourceId: source.id,
          sourceName: source.source_name,
          status: result.skipped ? 'skipped' : 'success',
          message: result.message,
          imported: result.imported || 0
        });
        await writeWalkinSyncLog({
          syncType: 'walkin-auto-discovery',
          sourceKind: 'walkin-auto-discovery-source',
          sourceId: source.id,
          sourceName: source.source_name,
          status: result.skipped ? 'success' : 'success',
          message: result.message,
          recordsCount: result.imported || 0,
          startedAt,
          completedAt: new Date()
        });
      } catch (error) {
        failures += 1;
        sourceSummaries.push({
          sourceId: source.id,
          sourceName: source.source_name,
          status: 'failed',
          message: error.message,
          imported: 0
        });
        await writeWalkinSyncLog({
          syncType: 'walkin-auto-discovery',
          sourceKind: 'walkin-auto-discovery-source',
          sourceId: source.id,
          sourceName: source.source_name,
          status: 'failed',
          message: error.message,
          recordsCount: 0,
          startedAt,
          completedAt: new Date()
        });
      }
    }

    return {
      success: true,
      imported,
      failures,
      sources: sourcesResult.rows.length,
      results: sourceSummaries,
      message: sourcesResult.rows.length
        ? `Processed ${sourcesResult.rows.length} walk-in auto discovery sources.${failures ? ` ${failures} source${failures === 1 ? '' : 's'} failed.` : ''}`
        : 'No active walk-in auto discovery sources configured yet.'
    };
  } catch (error) {
    await writeWalkinSyncLog({
      syncType: 'walkin-auto-discovery',
      sourceKind: 'walkin-auto-discovery-source',
      status: 'failed',
      message: error.message,
      startedAt,
      completedAt: new Date()
    });
    throw error;
  } finally {
    walkinImportRunning = false;
  }
}

module.exports = {
  DISCOVERY_SCAN_FREQUENCY,
  SOURCE_TYPE_OPTIONS,
  buildWalkinTimestamp,
  expireWalkinDrives,
  formatDateOnly,
  mapWalkinRow,
  parseBoolean,
  sourceTypeLabel,
  syncWalkinImportSources
};
