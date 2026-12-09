import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { uploadSingleFile } from '../src/middleware/uploadMiddleware.js';
import { MAX_FILE_SIZE_BYTES } from '../src/models/Document.js';
import {
  deleteFileFromDisk,
  detectRealFileType,
  resolveSafeUploadPath,
  sanitizeOriginalName,
  saveFileToDisk,
  validateUploadedFile,
} from '../src/services/fileService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const fixturesDir = path.join(__dirname, 'fixtures');

async function readFixture(name) {
  return fs.readFile(path.join(fixturesDir, name));
}

describe('File Validation, Magic-Byte Detection, and Storage', () => {
  let tempUploadDir;

  beforeEach(async () => {
    tempUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dms-upload-test-'));
  });

  afterEach(async () => {
    if (tempUploadDir) {
      await fs.rm(tempUploadDir, { recursive: true, force: true });
    }
  });

  it('detects and validates all allowed real file fixtures accurately', async () => {
    const cases = [
      { file: 'sample.pdf', ext: 'pdf', expectedDetected: 'pdf', mime: 'application/pdf' },
      { file: 'sample.doc', ext: 'doc', expectedDetected: 'doc', mime: 'application/msword' },
      {
        file: 'sample.docx',
        ext: 'docx',
        expectedDetected: 'docx',
        mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      },
      { file: 'sample.xls', ext: 'xls', expectedDetected: 'xls', mime: 'application/vnd.ms-excel' },
      {
        file: 'sample.xlsx',
        ext: 'xlsx',
        expectedDetected: 'xlsx',
        mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
      { file: 'sample.png', ext: 'png', expectedDetected: 'png', mime: 'image/png' },
      { file: 'sample.jpg', ext: 'jpg', expectedDetected: 'jpg', mime: 'image/jpeg' },
    ];

    for (const item of cases) {
      const buffer = await readFixture(item.file);
      const detected = await detectRealFileType(buffer);
      expect(detected?.ext).toBe(item.expectedDetected);
      expect(detected?.mime).toBe(item.mime);

      const validated = await validateUploadedFile({
        originalname: item.file,
        buffer,
      });
      expect(validated.extension).toBe(item.ext);
      expect(validated.mimeType).toBe(item.mime);
      expect(validated.size).toBe(buffer.length);
      expect(validated.sha256).toMatch(/^[a-f0-9]{64}$/);
    }

    // .jpeg extension shares JPEG content signature
    const jpgBuffer = await readFixture('sample.jpg');
    const jpegValidated = await validateUploadedFile({
      originalname: 'photo.jpeg',
      buffer: jpgBuffer,
    });
    expect(jpegValidated.extension).toBe('jpeg');
    expect(jpegValidated.mimeType).toBe('image/jpeg');
  });

  it('rejects disallowed extensions, spoofed text-as-pdf, and mismatched real formats', async () => {
    const txtBuf = await readFixture('sample.txt');
    await expect(
      validateUploadedFile({ originalname: 'sample.txt', buffer: txtBuf }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'INVALID_FILE_TYPE' });

    const fakePdfBuf = await readFixture('fake.pdf');
    await expect(
      validateUploadedFile({ originalname: 'fake.pdf', buffer: fakePdfBuf }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'INVALID_FILE_CONTENT' });

    const pngBuf = await readFixture('sample.png');
    await expect(
      validateUploadedFile({ originalname: 'image-as-pdf.pdf', buffer: pngBuf }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'INVALID_FILE_CONTENT' });

    // Confirm .doc and .xls are distinguished by content
    const xlsBuf = await readFixture('sample.xls');
    await expect(
      validateUploadedFile({ originalname: 'sheet-as-word.doc', buffer: xlsBuf }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'INVALID_FILE_CONTENT' });
  });

  it('rejects missing, empty, or oversized (>10 MB) files', async () => {
    await expect(validateUploadedFile(null)).rejects.toMatchObject({
      statusCode: 400,
      code: 'FILE_REQUIRED',
    });

    await expect(
      validateUploadedFile({ originalname: 'empty.pdf', buffer: Buffer.alloc(0) }),
    ).rejects.toMatchObject({
      statusCode: 400,
      code: 'EMPTY_FILE',
    });

    const overLimit = Buffer.alloc(MAX_FILE_SIZE_BYTES + 1, 0x41);
    await expect(
      validateUploadedFile({ originalname: 'huge.pdf', buffer: overLimit }),
    ).rejects.toMatchObject({
      statusCode: 413,
      code: 'FILE_TOO_LARGE',
    });
  });

  it('sanitizes path-traversal original filenames inside validateUploadedFile and blocks path traversal in resolveSafeUploadPath', async () => {
    expect(sanitizeOriginalName('../../secret/report?.pdf')).toBe('report_.pdf');
    expect(sanitizeOriginalName('C:\\fakepath\\invoice 2026.xlsx')).toBe('invoice 2026.xlsx');

    const pdfBuf = await readFixture('sample.pdf');
    const validated = await validateUploadedFile({
      originalname: '../../../etc/passwd/../../real.pdf',
      buffer: pdfBuf,
    });
    expect(validated.originalName).toBe('real.pdf');

    expect(() => resolveSafeUploadPath(tempUploadDir, '../outside.pdf')).toThrow();
    expect(() => resolveSafeUploadPath(tempUploadDir, 'sub/file.pdf')).toThrow();
  });

  it('saves files with UUID names and deletes them cleanly', async () => {
    const pdfBuf = await readFixture('sample.pdf');
    const storedFilename = await saveFileToDisk(pdfBuf, 'pdf', tempUploadDir);

    expect(storedFilename).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/,
    );

    const savedBytes = await fs.readFile(path.join(tempUploadDir, storedFilename));
    expect(savedBytes.equals(pdfBuf)).toBe(true);

    await deleteFileFromDisk(storedFilename, tempUploadDir);
    await expect(fs.access(path.join(tempUploadDir, storedFilename))).rejects.toThrow();

    // Deleting an already-removed file does not throw
    await expect(deleteFileFromDisk(storedFilename, tempUploadDir)).resolves.toBeUndefined();
  });

  it('does not serve files saved in backend/uploads statically via /uploads/<name>', async () => {
    const pdfBuf = await readFixture('sample.pdf');
    const storedFilename = await saveFileToDisk(pdfBuf, 'pdf', env.uploadDir);
    const app = createApp();

    try {
      const res = await request(app).get(`/uploads/${storedFilename}`);
      expect(res.status).toBe(404);
      expect(res.body).toEqual({
        error: {
          code: 'NOT_FOUND',
          message: `Route not found: GET /uploads/${storedFilename}`,
        },
      });
    } finally {
      await deleteFileFromDisk(storedFilename, env.uploadDir);
    }
  });

  it('uploadSingleFile middleware rejects uploads > 10 MB with 413 FILE_TOO_LARGE', async () => {
    const testApp = express();
    testApp.post('/test-upload', uploadSingleFile, (req, res) => {
      res.status(200).json({ size: req.file?.size || 0 });
    });
    testApp.use(errorHandler);

    const tooBig = Buffer.alloc(MAX_FILE_SIZE_BYTES + 1, 0x25);
    const res = await request(testApp)
      .post('/test-upload')
      .attach('file', tooBig, 'oversized.pdf');

    expect(res.status).toBe(413);
    expect(res.body).toEqual({
      error: {
        code: 'FILE_TOO_LARGE',
        message: 'File size exceeds the 10 MB limit.',
      },
    });
  });
});
