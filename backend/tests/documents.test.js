import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { jest } from '@jest/globals';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Category } from '../src/models/Category.js';
import { DocumentModel, MAX_FILE_SIZE_BYTES } from '../src/models/Document.js';
import { connectTestDb, disconnectTestDb } from './helpers/testDb.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const fixturesDir = path.join(__dirname, 'fixtures');

function binaryParser(res, callback) {
  const chunks = [];
  res.on('data', (chunk) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
}

describe('Documents API', () => {
  let tempUploadDir;
  let app;
  let catContracts;
  let catInvoices;

  beforeAll(async () => {
    await connectTestDb('dms_test_documents');
    await Category.init();
    await DocumentModel.init();
  });

  beforeEach(async () => {
    tempUploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dms-docs-test-'));
    app = createApp({ uploadDir: tempUploadDir });
    catContracts = await Category.create({ name: 'Contracts' });
    catInvoices = await Category.create({ name: 'Invoices' });
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await DocumentModel.deleteMany({});
    await Category.deleteMany({});
    if (tempUploadDir) {
      await fs.rm(tempUploadDir, { recursive: true, force: true });
    }
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('uploads valid files of all allowed formats and populates category', async () => {
    const allowedFiles = [
      'sample.pdf',
      'sample.doc',
      'sample.docx',
      'sample.xls',
      'sample.xlsx',
      'sample.png',
      'sample.jpg',
    ];

    for (const filename of allowedFiles) {
      const res = await request(app)
        .post('/api/documents')
        .field('name', `Doc ${filename}`)
        .field('categoryId', String(catContracts._id))
        .field('description', `Test upload for ${filename}`)
        .field('uploadedBy', 'Nisarg')
        .attach('file', path.join(fixturesDir, filename));

      expect(res.status).toBe(201);
      expect(res.body.item.name).toBe(`Doc ${filename}`);
      expect(res.body.item.category).toEqual({
        _id: String(catContracts._id),
        name: 'Contracts',
      });
      expect(res.body.item.originalName).toBe(filename);
      await expect(
        fs.access(path.join(tempUploadDir, res.body.item.storedFilename)),
      ).resolves.toBeUndefined();
    }
  });

  it('rejects disallowed types, fake.pdf, >10 MB files, and missing fields', async () => {
    const txtRes = await request(app)
      .post('/api/documents')
      .field('name', 'Bad Txt')
      .field('categoryId', String(catContracts._id))
      .field('uploadedBy', 'Alice')
      .attach('file', path.join(fixturesDir, 'sample.txt'));
    expect(txtRes.status).toBe(400);
    expect(txtRes.body.error.code).toBe('INVALID_FILE_TYPE');

    const fakePdfRes = await request(app)
      .post('/api/documents')
      .field('name', 'Spoofed PDF')
      .field('categoryId', String(catContracts._id))
      .field('uploadedBy', 'Alice')
      .attach('file', path.join(fixturesDir, 'fake.pdf'));
    expect(fakePdfRes.status).toBe(400);
    expect(fakePdfRes.body.error.code).toBe('INVALID_FILE_CONTENT');

    const bigBuffer = Buffer.alloc(MAX_FILE_SIZE_BYTES + 1, 0x25);
    const bigRes = await request(app)
      .post('/api/documents')
      .field('name', 'Too Big')
      .field('categoryId', String(catContracts._id))
      .field('uploadedBy', 'Alice')
      .attach('file', bigBuffer, 'huge.pdf');
    expect(bigRes.status).toBe(413);
    expect(bigRes.body.error.code).toBe('FILE_TOO_LARGE');

    const missingName = await request(app)
      .post('/api/documents')
      .field('categoryId', String(catContracts._id))
      .field('uploadedBy', 'Alice')
      .attach('file', path.join(fixturesDir, 'sample.pdf'));
    expect(missingName.status).toBe(400);
    expect(missingName.body.error.code).toBe('VALIDATION_ERROR');

    const missingFile = await request(app)
      .post('/api/documents')
      .field('name', 'No File')
      .field('categoryId', String(catContracts._id))
      .field('uploadedBy', 'Alice');
    expect(missingFile.status).toBe(400);
    expect(missingFile.body.error.code).toBe('FILE_REQUIRED');
  });

  it('rejects duplicate SHA-256 content with 409 naming existing doc, but allows same name with different content', async () => {
    const first = await request(app)
      .post('/api/documents')
      .field('name', 'Quarterly Report')
      .field('categoryId', String(catContracts._id))
      .field('uploadedBy', 'Alice')
      .attach('file', path.join(fixturesDir, 'sample.pdf'));
    expect(first.status).toBe(201);

    const dup = await request(app)
      .post('/api/documents')
      .field('name', 'Renamed Copy')
      .field('categoryId', String(catInvoices._id))
      .field('uploadedBy', 'Bob')
      .attach('file', path.join(fixturesDir, 'sample.pdf'));
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('DUPLICATE_FILE');
    expect(dup.body.error.message).toContain('Quarterly Report');

    const sameNameDifferentFile = await request(app)
      .post('/api/documents')
      .field('name', 'Quarterly Report')
      .field('categoryId', String(catInvoices._id))
      .field('uploadedBy', 'Bob')
      .attach('file', path.join(fixturesDir, 'sample.png'));
    expect(sameNameDifferentFile.status).toBe(201);
  });

  it('returns 409 and cleans up the disk file when concurrent duplicate uploads hit the unique sha256 index (E11000)', async () => {
    const first = await request(app)
      .post('/api/documents')
      .field('name', 'Original Concurrent Doc')
      .field('categoryId', String(catContracts._id))
      .field('uploadedBy', 'Alice')
      .attach('file', path.join(fixturesDir, 'sample.pdf'));
    expect(first.status).toBe(201);

    // Simulate a race where the pre-check findOne misses right before insert so MongoDB enforces E11000.
    const realFindOne = DocumentModel.findOne.bind(DocumentModel);
    let skippedFirst = false;
    jest.spyOn(DocumentModel, 'findOne').mockImplementation((query, ...rest) => {
      if (!skippedFirst && query?.sha256) {
        skippedFirst = true;
        return { lean: async () => null };
      }
      return realFindOne(query, ...rest);
    });

    const raceRes = await request(app)
      .post('/api/documents')
      .field('name', 'Concurrent Copy')
      .field('categoryId', String(catContracts._id))
      .field('uploadedBy', 'Bob')
      .attach('file', path.join(fixturesDir, 'sample.pdf'));

    expect(raceRes.status).toBe(409);
    expect(raceRes.body.error.code).toBe('DUPLICATE_FILE');
    expect(raceRes.body.error.message).toContain('Original Concurrent Doc');

    // Only the original uploaded file should remain on disk.
    const files = await fs.readdir(tempUploadDir);
    expect(files).toEqual([first.body.item.storedFilename]);
  });

  it('deletes the disk file if MongoDB save fails after writing to disk', async () => {
    jest.spyOn(DocumentModel, 'create').mockRejectedValueOnce(new Error('Simulated DB failure'));

    const res = await request(app)
      .post('/api/documents')
      .field('name', 'Should Rollback')
      .field('categoryId', String(catContracts._id))
      .field('uploadedBy', 'Alice')
      .attach('file', path.join(fixturesDir, 'sample.pdf'));

    expect(res.status).toBe(500);
    const files = await fs.readdir(tempUploadDir);
    expect(files).toEqual([]);
  });

  it('supports search, regex escaping, category filter, stable sorting, and strict pagination', async () => {
    const up1 = await request(app)
      .post('/api/documents')
      .field('name', 'Alpha Contract')
      .field('categoryId', String(catContracts._id))
      .field('description', 'Contains [special] chars (v1.0)')
      .field('uploadedBy', 'Alice')
      .attach('file', path.join(fixturesDir, 'sample.pdf'));
    const up2 = await request(app)
      .post('/api/documents')
      .field('name', 'Beta Sheet')
      .field('categoryId', String(catInvoices._id))
      .field('description', 'Monthly ledger')
      .field('uploadedBy', 'Bob')
      .attach('file', path.join(fixturesDir, 'sample.xlsx'));
    const up3 = await request(app)
      .post('/api/documents')
      .field('name', 'Gamma Image')
      .field('categoryId', String(catContracts._id))
      .field('description', 'Receipt scan')
      .field('uploadedBy', 'Carol')
      .attach('file', path.join(fixturesDir, 'sample.png'));

    // Set identical uploadDate on up1 and up2 to verify _id tie-breaker stability
    const tiedDate = new Date('2026-12-01T10:00:00.000Z');
    await DocumentModel.updateMany(
      { _id: { $in: [up1.body.item._id, up2.body.item._id] } },
      { $set: { uploadDate: tiedDate } },
    );
    await DocumentModel.updateOne(
      { _id: up3.body.item._id },
      { $set: { uploadDate: new Date('2026-12-02T10:00:00.000Z') } },
    );

    // Search by description including regex special chars
    const searchRes = await request(app).get('/api/documents').query({ search: '[special]' });
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.items).toHaveLength(1);
    expect(searchRes.body.items[0].name).toBe('Alpha Contract');
    expect(searchRes.body.items[0].category).toEqual({
      _id: String(catContracts._id),
      name: 'Contracts',
    });

    // Search by originalName (case-insensitive)
    const filenameSearch = await request(app).get('/api/documents').query({ search: 'SAMPLE.XLSX' });
    expect(filenameSearch.body.items.map((d) => d.name)).toEqual(['Beta Sheet']);

    // Filter by category
    const catFilter = await request(app)
      .get('/api/documents')
      .query({ category: String(catContracts._id) });
    expect(catFilter.body.total).toBe(2);

    // Sort asc + pagination (limit=1) is stable across tied timestamps
    const page1 = await request(app)
      .get('/api/documents')
      .query({ sort: 'asc', page: 1, limit: 1 });
    const page2 = await request(app)
      .get('/api/documents')
      .query({ sort: 'asc', page: 2, limit: 1 });
    const page3 = await request(app)
      .get('/api/documents')
      .query({ sort: 'asc', page: 3, limit: 1 });

    expect(page1.body.total).toBe(3);
    expect(page1.body.totalPages).toBe(3);
    expect(page1.body.items[0]._id).toBe(up1.body.item._id);
    expect(page2.body.items[0]._id).toBe(up2.body.item._id);
    expect(page3.body.items[0]._id).toBe(up3.body.item._id);

    // Reject limit outside 1..50 with 400 (no clamping)
    const tooHighLimit = await request(app).get('/api/documents').query({ limit: 51 });
    expect(tooHighLimit.status).toBe(400);
    expect(tooHighLimit.body.error.code).toBe('VALIDATION_ERROR');

    const zeroLimit = await request(app).get('/api/documents').query({ limit: 0 });
    expect(zeroLimit.status).toBe(400);
    expect(zeroLimit.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('retrieves details, downloads identical bytes with headers, and deletes both record and file', async () => {
    const originalBytes = await fs.readFile(path.join(fixturesDir, 'sample.pdf'));

    const uploadRes = await request(app)
      .post('/api/documents')
      .field('name', 'Signed NDA')
      .field('categoryId', String(catContracts._id))
      .field('description', 'Mutual NDA')
      .field('uploadedBy', 'Nisarg')
      .attach('file', path.join(fixturesDir, 'sample.pdf'));

    const docId = uploadRes.body.item._id;
    const storedFilename = uploadRes.body.item.storedFilename;

    const detailRes = await request(app).get(`/api/documents/${docId}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.item.name).toBe('Signed NDA');
    expect(detailRes.body.item.category).toEqual({
      _id: String(catContracts._id),
      name: 'Contracts',
    });

    const dlRes = await request(app)
      .get(`/api/documents/${docId}/download`)
      .buffer(true)
      .parse(binaryParser);
    expect(dlRes.status).toBe(200);
    expect(dlRes.headers['content-type']).toMatch(/application\/pdf/);
    expect(dlRes.headers['content-disposition']).toContain('filename="sample.pdf"');
    expect(Number(dlRes.headers['content-length'])).toBe(originalBytes.length);
    expect(Buffer.compare(dlRes.body, originalBytes)).toBe(0);

    const delRes = await request(app).delete(`/api/documents/${docId}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body).toEqual({ deleted: true, id: docId });

    // Record and file are both removed; deleting again returns 404
    const afterGet = await request(app).get(`/api/documents/${docId}`);
    expect(afterGet.status).toBe(404);
    const secondDelete = await request(app).delete(`/api/documents/${docId}`);
    expect(secondDelete.status).toBe(404);
    expect(secondDelete.body.error.code).toBe('DOCUMENT_NOT_FOUND');
    await expect(fs.access(path.join(tempUploadDir, storedFilename))).rejects.toThrow();
  });
});
