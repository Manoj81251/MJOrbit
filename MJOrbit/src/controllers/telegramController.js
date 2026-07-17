const { pool } = require('../db');
const { parseTelegramText } = require('../services/jobParser');

async function importTelegramText(req, res) {
  const rawText = String(req.body.rawText || '').trim();
  const sourceName = String(req.body.sourceName || '').trim();
  const sourceLink = String(req.body.sourceLink || '').trim();
  const sourceId = req.body.sourceId ? Number.parseInt(req.body.sourceId, 10) : null;
  const messageId = String(req.body.messageId || '').trim();

  if (!rawText) {
    return res.status(400).json({ success: false, error: 'rawText is required' });
  }

  const parsed = parseTelegramText(rawText, sourceName, sourceLink);

  if (!parsed.project_title) {
    return res.status(400).json({ success: false, error: 'Rejected: empty title' });
  }

  if (parsed.description.length < 25) {
    return res.status(400).json({ success: false, error: 'Rejected: very short text' });
  }

  if (!parsed.contact_link && !parsed.source_link) {
    return res.status(400).json({ success: false, error: 'Rejected: missing contact or source link' });
  }

  const duplicate = await pool.query(
    `
      SELECT id
      FROM mjorbit.freelance_projects
      WHERE raw_text_hash = $1
         OR (LOWER(project_title) = LOWER($2) AND source_link = $3)
         OR ($4::int IS NOT NULL AND $5 <> '' AND telegram_source_id = $4 AND telegram_message_id = $5)
      LIMIT 1
    `,
    [parsed.raw_text_hash, parsed.project_title, parsed.source_link, sourceId, messageId]
  );

  if (duplicate.rows[0]) {
    return res.status(409).json({ success: false, error: 'Rejected duplicate Telegram project' });
  }

  const result = await pool.query(
    `
      INSERT INTO mjorbit.freelance_projects (
        project_title, description, budget, currency, skills, source_type, source_name,
        source_link, telegram_source_id, telegram_message_id, contact_link, work_mode, duration, posted_date, status, raw_text, raw_text_hash, last_synced_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,CURRENT_TIMESTAMP)
      RETURNING *
    `,
    [
      parsed.project_title,
      parsed.description,
      parsed.budget,
      parsed.currency,
      parsed.skills,
      parsed.source_type,
      parsed.source_name,
      parsed.source_link,
      sourceId,
      messageId,
      parsed.contact_link,
      parsed.work_mode,
      parsed.duration,
      parsed.posted_date,
      parsed.status,
      parsed.raw_text,
      parsed.raw_text_hash
    ]
  );

  return res.status(201).json({ success: true, data: result.rows[0] });
}

module.exports = {
  importTelegramText
};
