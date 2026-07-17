const { parseTelegramProject } = require('./jobParser');

function getTelegramImporterConfig() {
  return {
    tokenConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    channels: String(process.env.TELEGRAM_CHANNELS || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)
  };
}

async function fetchTelegramProjects() {
  return {
    imported: [],
    duplicates: 0,
    rejected: 0,
    message: 'Telegram bot collection is scaffolded. Use manual import or connect a bot with channel access.'
  };
}

function parseTelegramText(rawText, meta = {}) {
  return parseTelegramProject(rawText, meta);
}

module.exports = {
  fetchTelegramProjects,
  getTelegramImporterConfig,
  parseTelegramText
};
