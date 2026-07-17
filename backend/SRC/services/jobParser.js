const crypto = require('crypto');

function extractFirstMatch(text, expressions = []) {
  for (const expression of expressions) {
    const match = text.match(expression);
    if (match?.[1]) {
      return match[1].trim();
    }
  }

  return '';
}

function parseBudget(rawText = '') {
  const match = rawText.match(/(?:budget|pay|rate)\s*[:\-]?\s*(?:rs\.?|inr|\$)?\s*([\d,]+(?:\.\d{1,2})?)/i);

  if (!match?.[1]) {
    return { budget: null, currency: 'INR' };
  }

  const numeric = Number.parseFloat(match[1].replace(/,/g, ''));
  return {
    budget: Number.isFinite(numeric) ? numeric : null,
    currency: /\$/i.test(rawText) ? 'USD' : 'INR'
  };
}

function parseSkills(rawText = '') {
  const skillBlock = extractFirstMatch(rawText, [
    /skills?\s*[:\-]\s*([^\n]+)/i,
    /tech stack\s*[:\-]\s*([^\n]+)/i
  ]);

  return skillBlock
    .split(/[|,]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .join(', ');
}

function parseTelegramProject(rawText = '', meta = {}) {
  const compactText = String(rawText || '').trim();
  const { budget, currency } = parseBudget(compactText);
  const projectTitle = extractFirstMatch(compactText, [
    /title\s*[:\-]\s*([^\n]+)/i,
    /project\s*[:\-]\s*([^\n]+)/i,
    /^([^\n]{10,120})/
  ]);
  const contactLink = extractFirstMatch(compactText, [
    /(https?:\/\/[^\s]+)/i,
    /(@[A-Za-z0-9_]+)/i
  ]);

  return {
    project_title: projectTitle,
    budget,
    currency,
    skills: parseSkills(compactText),
    contact_link: contactLink,
    source_link: meta.sourceLink || contactLink,
    description: compactText,
    work_mode: /onsite/i.test(compactText) ? 'Onsite' : 'Remote',
    posted_date: meta.postedDate || new Date().toISOString().slice(0, 10),
    raw_text_hash: crypto.createHash('sha256').update(compactText).digest('hex')
  };
}

module.exports = {
  parseTelegramProject
};
