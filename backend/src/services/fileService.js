import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { detectCfbf } from '@file-type/cfbf';
import { FileTypeParser } from 'file-type';
import { ALLOWED_EXTENSIONS, MAX_FILE_SIZE_BYTES } from '../models/Document.js';
import { AppError } from '../utils/AppError.js';

const EXPECTED_DETECTED_EXT = {
  pdf: 'pdf',
  doc: 'doc',
  docx: 'docx',
  xls: 'xls',
  xlsx: 'xlsx',
  png: 'png',
  jpg: 'jpg',
  jpeg: 'jpg',
};

export function sanitizeOriginalName(rawName) {
  if (typeof rawName !== 'string') {
    return 'document';
  }

  // Handle both Windows and POSIX separators regardless of host OS.
  const baseName = rawName.split(/[/\\]/).pop() || '';
  const cleaned = [...baseName]
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('')
    .replace(/[<>:"|?*]/g, '_')
    .trim();

  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return 'document';
  }

  return cleaned.slice(0, 255);
}

export function extractAllowedExtension(filename) {
  const ext = path.extname(filename).replace(/^\./, '').toLowerCase();
  if (!ext || !ALLOWED_EXTENSIONS.includes(ext)) {
    throw new AppError(
      400,
      'INVALID_FILE_TYPE',
      `Unsupported file extension ".${ext || 'none'}". Allowed: ${ALLOWED_EXTENSIONS.join(', ')}.`,
    );
  }
  return ext;
}

export async function detectRealFileType(buffer) {
  // Create a fresh parser per call; FileTypeParser with customDetectors is not concurrency-safe.
  const parser = new FileTypeParser({ customDetectors: [detectCfbf] });
  return parser.fromBuffer(buffer);
}

export async function validateUploadedFile(file) {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new AppError(400, 'FILE_REQUIRED', 'A document file is required.');
  }

  if (file.buffer.length === 0) {
    throw new AppError(400, 'EMPTY_FILE', 'Uploaded file cannot be empty.');
  }

  if (file.buffer.length > MAX_FILE_SIZE_BYTES) {
    throw new AppError(413, 'FILE_TOO_LARGE', 'File size exceeds the 10 MB limit.');
  }

  const originalName = sanitizeOriginalName(file.originalname);
  const extension = extractAllowedExtension(originalName);
  const detected = await detectRealFileType(file.buffer);
  const expectedExt = EXPECTED_DETECTED_EXT[extension];

  if (!detected || detected.ext !== expectedExt) {
    throw new AppError(
      400,
      'INVALID_FILE_CONTENT',
      `File content does not match the .${extension} extension.`,
    );
  }

  const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');

  return {
    originalName,
    extension,
    mimeType: detected.mime,
    size: file.buffer.length,
    sha256,
  };
}

export function resolveSafeUploadPath(uploadDir, storedFilename) {
  if (
    typeof storedFilename !== 'string' ||
    !storedFilename ||
    path.basename(storedFilename) !== storedFilename ||
    storedFilename === '.' ||
    storedFilename === '..'
  ) {
    throw new AppError(400, 'INVALID_PATH', 'Invalid stored filename.');
  }

  const rootDir = path.resolve(uploadDir);
  const targetPath = path.resolve(rootDir, storedFilename);
  if (!targetPath.startsWith(`${rootDir}${path.sep}`)) {
    throw new AppError(400, 'INVALID_PATH', 'Path traversal is not allowed.');
  }

  return targetPath;
}

export async function saveFileToDisk(buffer, extension, uploadDir) {
  const rootDir = path.resolve(uploadDir);
  await fs.mkdir(rootDir, { recursive: true });

  const storedFilename = `${crypto.randomUUID()}.${extension}`;
  const targetPath = resolveSafeUploadPath(rootDir, storedFilename);
  await fs.writeFile(targetPath, buffer);

  return storedFilename;
}

export async function deleteFileFromDisk(storedFilename, uploadDir) {
  if (!storedFilename) {
    return;
  }

  const targetPath = resolveSafeUploadPath(uploadDir, storedFilename);
  try {
    await fs.unlink(targetPath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      throw err;
    }
  }
}
