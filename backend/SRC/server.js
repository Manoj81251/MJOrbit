const express = require('express');

const app = require('./app');
const { APP_NAME } = require('./config/mjorbit');
const { ensureDatabaseSchema } = require('./models/job.model');
const { getStoredFileByPath } = require('./services/uploadedFile.service');
const { getUploadRoot } = require('./utils/upload-paths');

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0';
let schemaReady;

app.use('/uploads', express.static(getUploadRoot()));
app.get(/^\/uploads\/(.+)$/, async (req, res, next) => {
  try {
    const storedFile = await getStoredFileByPath(req.path);

    if (!storedFile?.content) {
      return next();
    }

    res.setHeader('Content-Type', storedFile.mime_type || 'application/octet-stream');
    res.setHeader('Content-Length', storedFile.size_bytes || storedFile.content.length || 0);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(storedFile.content);
  } catch (error) {
    console.error('Stored upload fallback error:', error);
    next(error);
  }
});

app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    service: `${APP_NAME} Backend`,
    status: 'running'
  });
});

function ensureSchemaReady() {
  if (!schemaReady) {
    const databaseUrl = process.env.DATABASE_URL;

    if (!databaseUrl || databaseUrl.includes('<SUPABASE_POSTGRES_CONNECTION_STRING>')) {
      throw new Error('DATABASE_URL must be set to the Supabase PostgreSQL connection string.');
    }

    schemaReady = ensureDatabaseSchema().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }

  return schemaReady;
}

function shouldInitializeSchemaForRequest() {
  if (!process.env.VERCEL) {
    return true;
  }

  return process.env.RUN_SCHEMA_ON_STARTUP !== 'false';
}

async function startServer() {
  try {
    console.log('Connecting to database...');
    await ensureSchemaReady();
    console.log('DB Connected');
    console.log('schema ready');
    app.listen(PORT, HOST, () => {
      console.log(`Server running on http://${HOST}:${PORT}`);
      console.log(`Local access: http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Server startup failed:', error);
    process.exit(1);
  }
}

async function vercelHandler(req, res) {
  try {
    if (shouldInitializeSchemaForRequest()) {
      await ensureSchemaReady().catch((error) => {
        console.error('Schema initialization failed on Vercel:', error);
      });
    }

    return app(req, res);
  } catch (error) {
    console.error('Server startup failed:', error);
    res.statusCode = 500;
    res.end('Server startup failed');
  }
}

if (require.main === module) {
  startServer();
} else {
  module.exports = vercelHandler;
}
