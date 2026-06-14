const fs = require('fs');
const path = require('path');

const pool = require('../config/db');
const { getUploadPathFromUrl } = require('../utils/upload-paths');

const MIME_TYPES = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp'
};

function normalizeStoragePath(storagePath = '') {
  const cleaned = String(storagePath || '').trim().replace(/\\/g, '/').replace(/^\/+/, '');

  if (!cleaned) {
    return '';
  }

  if (cleaned.startsWith('uploads/')) {
    return `/${cleaned}`;
  }

  return `/uploads/${cleaned}`;
}

function getMimeType(filePath = '', fallbackMimeType = '') {
  if (fallbackMimeType) {
    return fallbackMimeType;
  }

  return MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

async function persistUploadedFile({
  client = pool,
  storagePath,
  absolutePath,
  originalName = '',
  mimeType = ''
}) {
  const normalizedStoragePath = normalizeStoragePath(storagePath);

  if (!normalizedStoragePath || !absolutePath || !fs.existsSync(absolutePath)) {
    return null;
  }

  const content = fs.readFileSync(absolutePath);
  const effectiveMimeType = getMimeType(originalName || absolutePath, mimeType);

  const result = await client.query(
    `INSERT INTO uploaded_files (
       storage_path,
       original_name,
       mime_type,
       content,
       size_bytes,
       updated_at
     )
     VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
     ON CONFLICT (storage_path)
     DO UPDATE
       SET original_name = EXCLUDED.original_name,
           mime_type = EXCLUDED.mime_type,
           content = EXCLUDED.content,
           size_bytes = EXCLUDED.size_bytes,
           updated_at = CURRENT_TIMESTAMP
     RETURNING storage_path, original_name, mime_type, size_bytes`,
    [
      normalizedStoragePath,
      originalName || path.basename(normalizedStoragePath),
      effectiveMimeType,
      content,
      content.length
    ]
  );

  return result.rows[0] || null;
}

async function persistUploadedFileFromUrl(storagePath, options = {}) {
  const normalizedStoragePath = normalizeStoragePath(storagePath);

  if (!normalizedStoragePath) {
    return null;
  }

  return persistUploadedFile({
    ...options,
    storagePath: normalizedStoragePath,
    absolutePath: options.absolutePath || getUploadPathFromUrl(normalizedStoragePath)
  });
}

async function getStoredFileByPath(storagePath, client = pool) {
  const normalizedStoragePath = normalizeStoragePath(storagePath);

  if (!normalizedStoragePath) {
    return null;
  }

  const result = await client.query(
    `SELECT storage_path, original_name, mime_type, content, size_bytes
     FROM uploaded_files
     WHERE storage_path = $1
     LIMIT 1`,
    [normalizedStoragePath]
  );

  return result.rows[0] || null;
}

async function hasStoredFile(storagePath, client = pool) {
  const normalizedStoragePath = normalizeStoragePath(storagePath);

  if (!normalizedStoragePath) {
    return false;
  }

  const result = await client.query(
    `SELECT 1
     FROM uploaded_files
     WHERE storage_path = $1
     LIMIT 1`,
    [normalizedStoragePath]
  );

  return Boolean(result.rows[0]);
}

async function restoreStoredFileToDisk(storagePath, client = pool) {
  const normalizedStoragePath = normalizeStoragePath(storagePath);

  if (!normalizedStoragePath) {
    return '';
  }

  const storedFile = await getStoredFileByPath(normalizedStoragePath, client);

  if (!storedFile?.content) {
    return '';
  }

  const absolutePath = getUploadPathFromUrl(normalizedStoragePath);
  fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
  fs.writeFileSync(absolutePath, storedFile.content);
  return absolutePath;
}

async function deleteStoredFile(storagePath, client = pool) {
  const normalizedStoragePath = normalizeStoragePath(storagePath);

  if (!normalizedStoragePath) {
    return;
  }

  await client.query(`DELETE FROM uploaded_files WHERE storage_path = $1`, [normalizedStoragePath]);
}

module.exports = {
  deleteStoredFile,
  getMimeType,
  getStoredFileByPath,
  hasStoredFile,
  normalizeStoragePath,
  persistUploadedFile,
  persistUploadedFileFromUrl,
  restoreStoredFileToDisk
};
