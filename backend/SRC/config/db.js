const { Pool } = require("pg");
require("dotenv").config();

function getDatabaseUrl() {
  const rawValue = process.env.DATABASE_URL || '';
  const connectionString = rawValue.trim().replace(/^"(.*)"$/, '$1');

  if (!connectionString) {
    throw new Error('DATABASE_URL is missing.');
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(connectionString);
  } catch (_error) {
    throw new Error('DATABASE_URL must be a valid postgres connection string.');
  }

  if (!/^postgres(ql)?:$/i.test(parsedUrl.protocol)) {
    throw new Error('DATABASE_URL must start with postgres:// or postgresql://');
  }

  if (!parsedUrl.hostname || parsedUrl.hostname === 'base') {
    throw new Error(
      'DATABASE_URL hostname is invalid. Paste the full Supabase connection string, not a placeholder or partial value.'
    );
  }

  return connectionString;
}

const pool = new Pool({
  connectionString: getDatabaseUrl(),
  ssl: { rejectUnauthorized: false }
});

module.exports = pool;
