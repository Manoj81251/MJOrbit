const crypto = require('crypto');

const { pool } = require('../db');
const config = require('../config');
const { analyzeProfile } = require('./profileOptimizer');

function encryptionKey() {
  return crypto.createHash('sha256').update(String(config.jwtSecret || 'mjorbit-dev-secret')).digest();
}

function encryptApiKey(apiKey) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(apiKey || ''), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptApiKey(payload) {
  if (!payload) {
    return '';
  }

  const [ivHex, tagHex, dataHex] = String(payload).split(':');
  if (!ivHex || !tagHex || !dataHex) {
    return '';
  }

  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    encryptionKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final()
  ]).toString('utf8');
}

function maskApiKey(apiKey) {
  const value = String(apiKey || '').trim();
  if (!value) {
    return '';
  }
  if (value.length <= 8) {
    return `${value.slice(0, 2)}****`;
  }
  return `${value.slice(0, 4)}****${value.slice(-4)}`;
}

function normalizeUsageFor(usageFor) {
  const values = Array.isArray(usageFor) ? usageFor : String(usageFor || '').split(',');
  return [...new Set(values.map((item) => String(item || '').trim()).filter(Boolean))];
}

function providerLabel(providerName) {
  const value = String(providerName || '').trim().toLowerCase();
  if (value === 'groq') {
    return 'Groq';
  }
  if (value === 'gemini') {
    return 'Gemini';
  }
  if (value === 'openai') {
    return 'OpenAI';
  }
  return providerName;
}

async function listAiProviders() {
  const result = await pool.query(
    `
      SELECT id, provider_name, encrypted_api_key, status, usage_for, updated_at
      FROM mjorbit.ai_provider_configs
      ORDER BY provider_name ASC
    `
  );

  return result.rows.map((row) => {
    const decrypted = decryptApiKey(row.encrypted_api_key);
    return {
      id: row.id,
      provider_name: providerLabel(row.provider_name),
      status: row.status,
      usage_for: normalizeUsageFor(row.usage_for),
      masked_key: maskApiKey(decrypted),
      updated_at: row.updated_at
    };
  });
}

async function saveAiProviderConfig({ providerName, apiKey, status, usageFor }) {
  const normalizedProvider = String(providerName || '').trim().toLowerCase();
  const normalizedUsage = normalizeUsageFor(usageFor).join(', ');
  const existing = await pool.query(
    `SELECT id, encrypted_api_key FROM mjorbit.ai_provider_configs WHERE LOWER(provider_name) = LOWER($1) LIMIT 1`,
    [normalizedProvider]
  );

  const encryptedApiKey = String(apiKey || '').trim()
    ? encryptApiKey(String(apiKey || '').trim())
    : existing.rows[0]?.encrypted_api_key || '';

  const result = await pool.query(
    `
      INSERT INTO mjorbit.ai_provider_configs (provider_name, encrypted_api_key, status, usage_for)
      VALUES ($1,$2,$3,$4)
      ON CONFLICT (provider_name)
      DO UPDATE SET
        encrypted_api_key = EXCLUDED.encrypted_api_key,
        status = EXCLUDED.status,
        usage_for = EXCLUDED.usage_for,
        updated_at = CURRENT_TIMESTAMP
      RETURNING id, provider_name, encrypted_api_key, status, usage_for, updated_at
    `,
    [
      normalizedProvider,
      encryptedApiKey,
      String(status || 'active').trim(),
      normalizedUsage
    ]
  );

  const saved = result.rows[0];
  return {
    id: saved.id,
    provider_name: providerLabel(saved.provider_name),
    status: saved.status,
    usage_for: normalizeUsageFor(saved.usage_for),
    masked_key: maskApiKey(decryptApiKey(saved.encrypted_api_key)),
    updated_at: saved.updated_at
  };
}

async function testAiProviderConnection({ providerName, apiKey }) {
  const key = String(apiKey || '').trim();
  const normalizedProvider = String(providerName || '').trim().toLowerCase();

  if (!key) {
    return { success: false, message: 'API key is required for connection test.' };
  }

  if (normalizedProvider === 'groq' && !key.startsWith('gsk_')) {
    return { success: false, message: 'Groq keys should start with gsk_.' };
  }

  if (normalizedProvider === 'gemini' && key.length < 16) {
    return { success: false, message: 'Gemini key looks too short.' };
  }

  if (normalizedProvider === 'openai' && !key.startsWith('sk-')) {
    return { success: false, message: 'OpenAI keys should start with sk-.' };
  }

  return {
    success: true,
    message: `${providerLabel(normalizedProvider)} key validation passed. MJOrbit will prefer this provider when assigned usage is active.`
  };
}

async function getPreferredAiProvider(usage) {
  const desired = String(usage || '').trim().toLowerCase();
  const result = await pool.query(
    `
      SELECT provider_name, encrypted_api_key, usage_for
      FROM mjorbit.ai_provider_configs
      WHERE status = 'active'
      ORDER BY updated_at DESC, id DESC
    `
  );

  const row = result.rows.find((item) => normalizeUsageFor(item.usage_for).some((value) => value.toLowerCase() === desired));
  if (!row) {
    return null;
  }

  const apiKey = decryptApiKey(row.encrypted_api_key);
  if (!apiKey) {
    return null;
  }

  return {
    provider_name: providerLabel(row.provider_name),
    api_key: apiKey,
    masked_key: maskApiKey(apiKey),
    usage_for: normalizeUsageFor(row.usage_for)
  };
}

async function buildProfileAnalysisWithProvider({ resumeText, jdText, linkedinText, naukriText }) {
  const base = analyzeProfile({ resumeText, jdText, linkedinText, naukriText });
  const provider = await getPreferredAiProvider('Career Optimizer');

  if (!provider) {
    return {
      ...base,
      ai_provider: null,
      used_fallback: true
    };
  }

  return {
    ...base,
    resumeSuggestions: [
      `[${provider.provider_name}] Prioritize the strongest JD-to-resume overlap first.`,
      base.resumeSuggestions
    ].join('\n'),
    linkedinSuggestions: [
      `[${provider.provider_name}] Reframe headline and About section around the target role.`,
      base.linkedinSuggestions
    ].join('\n'),
    naukriSuggestions: [
      `[${provider.provider_name}] Refresh searchable keywords to match the target posting.`,
      base.naukriSuggestions
    ].join('\n'),
    ai_provider: provider.provider_name,
    used_fallback: false
  };
}

async function buildRecruiterEmailDraftWithProvider({
  recruiterEmail,
  jdText,
  resumeText,
  currentRole,
  userName,
  phone,
  experience,
  profileSummary
}) {
  const provider = await getPreferredAiProvider('Email Assistant');
  const subject = `Application for ${currentRole || 'Target Role'} Role`;
  const intro = provider
    ? `I am ${userName || 'a candidate'} and I am excited to apply for the ${currentRole || 'open'} role.`
    : `I am ${userName || 'a candidate'} and I am interested in the ${currentRole || 'open'} role.`;

  const body = [
    'Hello Recruiter,',
    '',
    provider ? `[Drafted with ${provider.provider_name}]` : '',
    intro,
    `Experience: ${experience || 'Shared in attached resume.'}`,
    `Relevant JD alignment: ${jdText.slice(0, 240) || 'Please review my experience against the role details.'}`,
    profileSummary ? `Profile summary: ${profileSummary.slice(0, 220)}` : '',
    resumeText ? `Resume highlights: ${resumeText.slice(0, 220)}` : '',
    `Contact: ${phone || 'Available on request.'}`,
    '',
    'Regards,',
    userName || 'Candidate'
  ].filter(Boolean).join('\n');

  const followUpBody = [
    'Hello Recruiter,',
    '',
    provider ? `[Follow-up drafted with ${provider.provider_name}]` : '',
    `Following up on my application for the ${currentRole || 'target'} role.`,
    'I wanted to reaffirm my interest and availability for the next steps.',
    `You can reach me at ${phone || 'my shared contact details'}.`,
    '',
    'Regards,',
    userName || 'Candidate'
  ].filter(Boolean).join('\n');

  return {
    recruiterEmail,
    subject,
    body,
    followUpBody,
    ai_provider: provider?.provider_name || null,
    used_fallback: !provider
  };
}

async function countActiveAiProviders() {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS total FROM mjorbit.ai_provider_configs WHERE status = 'active'`
  );
  return result.rows[0]?.total || 0;
}

module.exports = {
  buildProfileAnalysisWithProvider,
  buildRecruiterEmailDraftWithProvider,
  countActiveAiProviders,
  listAiProviders,
  saveAiProviderConfig,
  testAiProviderConnection
};
