const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const STORE_DIR = path.join(__dirname, '..', '..', '.data');
const STORE_FILE = path.join(STORE_DIR, 'mjorbit-ai-providers.json');

function ensureStore() {
  if (!fs.existsSync(STORE_DIR)) {
    fs.mkdirSync(STORE_DIR, { recursive: true });
  }

  if (!fs.existsSync(STORE_FILE)) {
    fs.writeFileSync(STORE_FILE, JSON.stringify({ providers: [] }, null, 2), 'utf8');
  }
}

function readStore() {
  ensureStore();
  try {
    const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
    return Array.isArray(parsed.providers) ? parsed : { providers: [] };
  } catch (_error) {
    return { providers: [] };
  }
}

function writeStore(data) {
  ensureStore();
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function encryptionKey() {
  return crypto.createHash('sha256').update(String(process.env.JWT_SECRET || process.env.SECRET_KEY || 'profiletrackhub-dev-secret')).digest();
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

  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(ivHex, 'hex'));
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
  if (value === 'groq') return 'Groq';
  if (value === 'gemini') return 'Gemini';
  if (value === 'openai') return 'OpenAI';
  return providerName;
}

function toPublicProvider(record = {}) {
  const decrypted = decryptApiKey(record.encrypted_api_key);
  return {
    id: record.id,
    provider_name: providerLabel(record.provider_name),
    provider_key: String(record.provider_name || '').toLowerCase(),
    status: record.status || 'inactive',
    usage_for: normalizeUsageFor(record.usage_for),
    masked_key: maskApiKey(decrypted),
    updated_at: record.updated_at
  };
}

function listAiProviders() {
  return readStore().providers.map(toPublicProvider);
}

function saveAiProviderConfig({ providerName, apiKey, status, usageFor }) {
  const store = readStore();
  const normalizedProvider = String(providerName || '').trim().toLowerCase();
  const existing = store.providers.find((item) => String(item.provider_name || '').toLowerCase() === normalizedProvider);
  const nextRecord = {
    id: existing?.id || `${normalizedProvider}-${Date.now()}`,
    provider_name: normalizedProvider,
    encrypted_api_key: String(apiKey || '').trim() ? encryptApiKey(apiKey) : (existing?.encrypted_api_key || ''),
    status: String(status || 'active').trim().toLowerCase() === 'inactive' ? 'inactive' : 'active',
    usage_for: normalizeUsageFor(usageFor),
    updated_at: new Date().toISOString()
  };

  const otherProviders = store.providers.filter((item) => item.id !== nextRecord.id);
  otherProviders.push(nextRecord);
  writeStore({ providers: otherProviders });
  return toPublicProvider(nextRecord);
}

function testAiProviderConnection({ providerName, apiKey }) {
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
    message: `${providerLabel(normalizedProvider)} key validation passed.`
  };
}

module.exports = {
  listAiProviders,
  saveAiProviderConfig,
  testAiProviderConnection
};
