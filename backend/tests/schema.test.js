import crypto from 'node:crypto';
import { Category } from '../src/models/Category.js';
import { DocumentModel, MAX_FILE_SIZE_BYTES } from '../src/models/Document.js';
import { DEFAULT_CATEGORIES, seedDefaultCategories } from '../src/services/categoryService.js';
import { connectTestDb, disconnectTestDb } from './helpers/testDb.js';

describe('Database Schemas and Category Seeding', () => {
  beforeAll(async () => {
    await connectTestDb('dms_test_schema');
    await Category.init();
    await DocumentModel.init();
  });

  afterEach(async () => {
    await DocumentModel.deleteMany({});
    await Category.deleteMany({});
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('seeds the 5 default categories idempotently without modifying updatedAt on existing rows', async () => {
    await seedDefaultCategories();
    const firstRun = await Category.find().sort({ name: 1 }).lean();
    expect(firstRun.map((c) => c.name)).toEqual([...DEFAULT_CATEGORIES].sort());
    expect(firstRun).toHaveLength(5);

    await new Promise((resolve) => setTimeout(resolve, 25));
    await seedDefaultCategories();

    const secondRun = await Category.find().sort({ name: 1 }).lean();
    expect(secondRun).toHaveLength(5);
    expect(secondRun.map((c) => String(c._id))).toEqual(firstRun.map((c) => String(c._id)));
    expect(secondRun.map((c) => c.updatedAt.getTime())).toEqual(
      firstRun.map((c) => c.updatedAt.getTime()),
    );
  });

  it('does not crash when two servers run seedDefaultCategories() concurrently', async () => {
    await Promise.all([seedDefaultCategories(), seedDefaultCategories()]);

    const categories = await Category.find().sort({ name: 1 }).lean();
    expect(categories.map((c) => c.name)).toEqual([...DEFAULT_CATEGORIES].sort());
    expect(categories).toHaveLength(5);
  });

  it('enforces case-insensitive unique category names via normalizedName index', async () => {
    await Category.create({ name: 'Contracts' });

    await expect(Category.create({ name: '  contracts  ' })).rejects.toMatchObject({
      code: 11000,
    });
  });

  it('requires Category name and enforces length', async () => {
    await expect(Category.create({ name: '   ' })).rejects.toThrow();
    await expect(Category.create({ name: 'a'.repeat(61) })).rejects.toThrow();
  });

  it('enforces Document required fields, allowed extensions, size limit, and unique sha256', async () => {
    const category = await Category.create({ name: 'Reports' });
    const shaA = crypto.createHash('sha256').update('file-a').digest('hex');
    const shaB = crypto.createHash('sha256').update('file-b').digest('hex');

    await expect(DocumentModel.create({ name: 'Missing fields' })).rejects.toThrow();

    await expect(
      DocumentModel.create({
        name: 'Bad Ext',
        category: category._id,
        uploadedBy: 'Alice',
        originalName: 'bad.exe',
        storedFilename: 'uuid-1.exe',
        mimeType: 'application/octet-stream',
        extension: 'exe',
        size: 100,
        sha256: shaA,
      }),
    ).rejects.toThrow();

    await expect(
      DocumentModel.create({
        name: 'Too Big',
        category: category._id,
        uploadedBy: 'Alice',
        originalName: 'big.pdf',
        storedFilename: 'uuid-2.pdf',
        mimeType: 'application/pdf',
        extension: 'pdf',
        size: MAX_FILE_SIZE_BYTES + 1,
        sha256: shaA,
      }),
    ).rejects.toThrow();

    const doc1 = await DocumentModel.create({
      name: 'Annual Report',
      category: category._id,
      uploadedBy: 'Alice',
      originalName: 'annual.pdf',
      storedFilename: 'uuid-a.pdf',
      mimeType: 'application/pdf',
      extension: 'pdf',
      size: 1024,
      sha256: shaA,
    });
    expect(doc1.name).toBe('Annual Report');

    // Duplicate sha256 rejected by unique index
    await expect(
      DocumentModel.create({
        name: 'Different Name Same Content',
        category: category._id,
        uploadedBy: 'Bob',
        originalName: 'copy.pdf',
        storedFilename: 'uuid-a-copy.pdf',
        mimeType: 'application/pdf',
        extension: 'pdf',
        size: 1024,
        sha256: shaA,
      }),
    ).rejects.toMatchObject({ code: 11000 });

    // Same name with different content (different sha256) is allowed
    const doc2 = await DocumentModel.create({
      name: 'Annual Report',
      category: category._id,
      uploadedBy: 'Bob',
      originalName: 'annual-v2.pdf',
      storedFilename: 'uuid-b.pdf',
      mimeType: 'application/pdf',
      extension: 'pdf',
      size: 2048,
      sha256: shaB,
    });
    expect(doc2.name).toBe('Annual Report');
  });
});
