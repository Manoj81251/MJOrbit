const express = require('express');

const { importTelegramText } = require('../controllers/telegramController');
const { requireAuth, requireAdmin } = require('../auth');
const { pool } = require('../db');
const {
  ensureDefaultTelegramSources,
  syncSingleTelegramSource,
  syncTelegramSources
} = require('../services/syncService');

const router = express.Router();

router.post('/admin/freelance/import-telegram-text', requireAuth, requireAdmin, importTelegramText);

router.get('/admin/telegram-sources', requireAuth, requireAdmin, async (_req, res) => {
  await ensureDefaultTelegramSources();
  const result = await pool.query(
    `SELECT * FROM mjorbit.telegram_sources ORDER BY updated_at DESC, created_at DESC`
  );
  res.json({ success: true, data: result.rows });
});

router.post('/admin/telegram-sources', requireAuth, requireAdmin, async (req, res) => {
  const result = await pool.query(
    `
      INSERT INTO mjorbit.telegram_sources (channel_name, channel_ref, status)
      VALUES ($1,$2,$3)
      ON CONFLICT (channel_ref)
      DO UPDATE SET channel_name = EXCLUDED.channel_name,
                    status = EXCLUDED.status,
                    updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `,
    [
      String(req.body.channel_name || '').trim(),
      String(req.body.channel_ref || '').trim(),
      String(req.body.status || 'active').trim()
    ]
  );
  res.status(201).json({ success: true, data: result.rows[0] });
});

router.put('/admin/telegram-sources/:id', requireAuth, requireAdmin, async (req, res) => {
  const result = await pool.query(
    `
      UPDATE mjorbit.telegram_sources
      SET channel_name = $1,
          channel_ref = $2,
          status = $3,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $4
      RETURNING *
    `,
    [
      String(req.body.channel_name || '').trim(),
      String(req.body.channel_ref || '').trim(),
      String(req.body.status || 'active').trim(),
      Number.parseInt(req.params.id, 10)
    ]
  );
  res.json({ success: true, data: result.rows[0] || null });
});

router.post('/admin/telegram-sources/:id/sync', requireAuth, requireAdmin, async (req, res) => {
  await ensureDefaultTelegramSources();
  const sourceId = Number.parseInt(req.params.id, 10);
  const result = await pool.query(`SELECT * FROM mjorbit.telegram_sources WHERE id = $1 LIMIT 1`, [sourceId]);
  const source = result.rows[0];

  if (!source) {
    return res.status(404).json({ success: false, error: 'Telegram channel not found.' });
  }

  const summary = await syncSingleTelegramSource(source);
  res.json({
    success: true,
    message: summary.status === 'failed'
      ? summary.errorMessage || 'Telegram channel sync failed.'
      : `Imported ${summary.imported} projects from ${summary.channelName}.`,
    data: summary
  });
});

router.post('/admin/telegram-sources/sync', requireAuth, requireAdmin, async (_req, res) => {
  const result = await syncTelegramSources();
  res.json(result);
});

router.delete('/admin/telegram-sources/:id', requireAuth, requireAdmin, async (req, res) => {
  await pool.query('DELETE FROM mjorbit.telegram_sources WHERE id = $1', [Number.parseInt(req.params.id, 10)]);
  res.json({ success: true });
});

module.exports = router;
