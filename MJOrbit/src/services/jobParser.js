const crypto = require('crypto');

function normalizeWhitespace(value = '') {
  return String(value || '')
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function uniqueList(items = []) {
  return [...new Set(items.map((item) => String(item || '').trim()).filter(Boolean))];
}

function parseBudget(text = '') {
  const normalized = String(text || '');
  const budgetMatch = normalized.match(/(?:budget|pay|rate|fixed budget|cost)\s*[:\-]?\s*(?:rs\.?|inr|usd|\$|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i)
    || normalized.match(/(?:rs\.?|inr|usd|\$|₹)\s*([\d,]+(?:\.\d{1,2})?)/i);

  if (!budgetMatch?.[1]) {
    return { amount: null, currency: '' };
  }

  let currency = 'INR';
  if (/\bUSD\b|\$/i.test(normalized)) {
    currency = 'USD';
  } else if (/EUR|€/i.test(normalized)) {
    currency = 'EUR';
  } else if (/GBP|£/i.test(normalized)) {
    currency = 'GBP';
  }

  return {
    amount: Number.parseFloat(budgetMatch[1].replace(/,/g, '')),
    currency
  };
}

function parseSkills(text = '') {
  const explicitMatch = String(text || '').match(/skills?\s*[:\-]\s*([^\n]+)/i);
  if (explicitMatch?.[1]) {
    return uniqueList(explicitMatch[1].split(/[,/|]+/)).join(', ');
  }

  const keywords = [
    'react', 'node', 'node.js', 'next.js', 'angular', 'vue', 'javascript', 'typescript', 'java', 'spring',
    'python', 'django', 'flask', 'php', 'laravel', 'mysql', 'postgresql', 'mongodb', 'firebase', 'aws',
    'azure', 'gcp', 'flutter', 'android', 'ios', 'swift', 'kotlin', 'figma', 'ui', 'ux', 'seo', 'wordpress',
    'shopify', 'devops', 'docker', 'kubernetes', 'graphql', 'rest api', 'api', 'salesforce'
  ];

  const normalized = String(text || '').toLowerCase();
  return uniqueList(keywords.filter((keyword) => normalized.includes(keyword))).join(', ');
}

function inferProjectTitle(text = '', sourceName = '') {
  const lines = String(text || '')
    .split('\n')
    .map((line) => normalizeWhitespace(line))
    .filter(Boolean);

  const firstMeaningful = lines.find((line) => {
    const lowered = line.toLowerCase();
    return !/^(budget|skills|contact|apply|rate|duration|posted|channel)\b/.test(lowered);
  }) || lines[0] || '';

  const cleaned = firstMeaningful
    .replace(new RegExp(`^${String(sourceName || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*`, 'i'), '')
    .replace(/^(urgent|hiring|project|freelance)\s*[:\-]?\s*/i, '')
    .trim();

  return cleaned.slice(0, 255);
}

function parseTelegramText(rawText, sourceName = '', sourceLink = '', metadata = {}) {
  const text = normalizeWhitespace(rawText);
  const directLinkMatch = text.match(/https?:\/\/\S+/i);
  const contactMatch = text.match(/(@[A-Za-z0-9_]+)/);
  const budget = parseBudget(text);
  const parsedDate = metadata.postedAt ? new Date(metadata.postedAt) : null;
  const postedDate = parsedDate && !Number.isNaN(parsedDate.getTime())
    ? parsedDate.toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  const originalMessageUrl = String(metadata.originalMessageUrl || sourceLink || directLinkMatch?.[0] || '').trim();
  const resolvedContactLink = String(contactMatch?.[0] || directLinkMatch?.[0] || originalMessageUrl).trim();
  const channelName = String(metadata.channelName || sourceName || 'Telegram').trim();

  return {
    project_title: inferProjectTitle(text, channelName),
    description: text,
    budget: budget.amount,
    currency: budget.currency || (/USD|\$/i.test(text) ? 'USD' : 'INR'),
    skills: parseSkills(text),
    source_type: 'telegram',
    source_name: channelName,
    channel_name: channelName,
    source_link: String(sourceLink || originalMessageUrl).trim(),
    original_message_url: originalMessageUrl,
    contact_link: resolvedContactLink,
    work_mode: /onsite/i.test(text) ? 'Onsite' : (/hybrid/i.test(text) ? 'Hybrid' : 'Remote'),
    duration: (text.match(/(?:duration|timeline)\s*[:\-]\s*([^\n]+)/i)?.[1] || '').trim(),
    posted_date: postedDate,
    status: 'published',
    raw_text: text,
    raw_text_hash: crypto.createHash('sha256').update(text).digest('hex')
  };
}

module.exports = {
  parseTelegramText
};
