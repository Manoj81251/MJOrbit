const https = require('https');

function getTelegramImporterConfig() {
  return {
    tokenConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    channels: String(process.env.TELEGRAM_CHANNELS || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)
  };
}

function decodeHtml(text = '') {
  return String(text || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function stripHtml(text = '') {
  return decodeHtml(
    String(text || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\r/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function escapeRegExp(text = '') {
  return String(text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeTelegramSourceUrl(channelRef = '') {
  const raw = String(channelRef || '').trim();
  if (!raw) {
    return '';
  }

  if (/^https?:\/\//i.test(raw)) {
    return raw.replace(/\/+$/, '');
  }

  const username = raw.replace(/^@/, '').replace(/^t\.me\//i, '').replace(/^s\//i, '').replace(/\/+$/, '');
  return username ? `https://t.me/${username}` : '';
}

function extractTelegramUsername(channelRef = '', channelName = '') {
  const normalizedUrl = normalizeTelegramSourceUrl(channelRef);
  if (normalizedUrl) {
    const match = normalizedUrl.match(/t\.me\/(?:s\/)?([^/?#]+)/i);
    if (match?.[1]) {
      return match[1];
    }
  }

  return String(channelName || '')
    .trim()
    .replace(/^@/, '')
    .replace(/[^A-Za-z0-9_]/g, '');
}

function requestText(url) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      }
    }, (response) => {
      const chunks = [];

      if ([301, 302, 303, 307, 308].includes(response.statusCode) && response.headers.location) {
        response.resume();
        const redirectedUrl = new URL(response.headers.location, url).toString();
        resolve(requestText(redirectedUrl));
        return;
      }

      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        if ((response.statusCode || 500) >= 400) {
          reject(new Error(`Failed to load ${url} (${response.statusCode})`));
          return;
        }
        resolve(body);
      });
    });

    request.on('error', reject);
    request.setTimeout(15000, () => {
      request.destroy(new Error(`Request timeout for ${url}`));
    });
  });
}

function buildTelegramMessageUrl(source, messageId) {
  const username = extractTelegramUsername(source.channel_ref, source.channel_name);
  if (!username || !messageId) {
    return '';
  }
  return `https://t.me/${username}/${messageId}`;
}

function parseTelegramMessagesFromHtml(html, source) {
  const blocks = String(html || '').match(/<div class="tgme_widget_message_wrap[^"]*"[\s\S]*?<\/article>\s*<\/div>/gi) || [];
  const messages = [];
  const dedupe = new Set();

  for (const block of blocks) {
    const postMatch = block.match(/data-post="([^"\/]+)\/(\d+)"/i);
    if (!postMatch?.[2]) {
      continue;
    }

    const username = postMatch[1];
    const messageId = postMatch[2];
    const key = `${username}:${messageId}`;
    if (dedupe.has(key)) {
      continue;
    }
    dedupe.add(key);

    const timeMatch = block.match(/<time[^>]*datetime="([^"]+)"/i);
    const dateLinkMatch = block.match(/<a[^>]*class="tgme_widget_message_date"[^>]*href="([^"]+)"/i);
    const textMatch = block.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/i)
      || block.match(/<div class="tgme_widget_message_caption[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const rawText = stripHtml(textMatch?.[1] || '');
    const sourceLink = dateLinkMatch?.[1] || buildTelegramMessageUrl(source, messageId);

    if (!rawText) {
      continue;
    }

    messages.push({
      messageId,
      rawText,
      sourceName: source.channel_name || username,
      sourceLink,
      postedAt: timeMatch?.[1] || '',
      channelName: source.channel_name || username,
      originalMessageUrl: sourceLink
    });
  }

  return messages;
}

async function fetchTelegramChannelMessages(source, options = {}) {
  const username = extractTelegramUsername(source.channel_ref, source.channel_name);
  if (!username) {
    throw new Error('Telegram channel username could not be resolved.');
  }

  const pageUrl = `https://t.me/s/${username}`;
  const html = await requestText(pageUrl);
  const messages = parseTelegramMessagesFromHtml(html, source);
  const limit = Number(options.limit) > 0 ? Number(options.limit) : 40;

  return messages
    .sort((left, right) => {
      const leftTime = new Date(left.postedAt || 0).getTime();
      const rightTime = new Date(right.postedAt || 0).getTime();
      return rightTime - leftTime;
    })
    .slice(0, limit);
}

function buildSampleTelegramMessages(source) {
  const normalizedUrl = normalizeTelegramSourceUrl(source.channel_ref);
  const username = extractTelegramUsername(source.channel_ref, source.channel_name);

  return [
    {
      messageId: `${source.id || username || 'channel'}-lead`,
      rawText: `${source.channel_name} Project Lead\nBudget: 45000 INR\nSkills: React, Node.js, PostgreSQL\nRemote project with direct client coordination.\nContact: @${username || 'channellead'}`,
      sourceName: source.channel_name,
      sourceLink: normalizedUrl,
      postedAt: new Date().toISOString(),
      channelName: source.channel_name,
      originalMessageUrl: normalizedUrl
    },
    {
      messageId: `${source.id || username || 'channel'}-mobile-revamp`,
      rawText: `${source.channel_name} Mobile App Revamp\nBudget: 1200 USD\nSkills: Flutter, Firebase, UI polish\nNeed freelancer for 6-week delivery.\nApply: ${normalizedUrl}`,
      sourceName: source.channel_name,
      sourceLink: normalizedUrl,
      postedAt: new Date().toISOString(),
      channelName: source.channel_name,
      originalMessageUrl: normalizedUrl
    }
  ];
}

module.exports = {
  extractTelegramUsername,
  fetchTelegramChannelMessages,
  getTelegramImporterConfig,
  buildSampleTelegramMessages,
  normalizeTelegramSourceUrl,
  stripHtml
};
