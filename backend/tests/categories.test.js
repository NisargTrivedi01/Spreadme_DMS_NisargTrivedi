import crypto from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Category } from '../src/models/Category.js';
import { DocumentModel } from '../src/models/Document.js';
import { seedDefaultCategories } from '../src/services/categoryService.js';
import { connectTestDb, disconnectTestDb } from './helpers/testDb.js';

describe('Categories API', () => {
  const app = createApp();

  beforeAll(async () => {
    await connectTestDb('dms_test_categories');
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

  it('lists seeded categories sorted alphabetically', async () => {
    await seedDefaultCategories();

    const res = await request(app).get('/api/categories');

    expect(res.status).toBe(200);
    expect(res.body.items.map((c) => c.name)).toEqual([
      'Contracts',
      'HR',
      'Invoices',
      'Other',
      'Reports',
    ]);
  });

  it('creates, updates, and deletes an unused category', async () => {
    const createRes = await request(app).post('/api/categories').send({ name: '  Legal  ' });
    expect(createRes.status).toBe(201);
    expect(createRes.body.item.name).toBe('Legal');
    const id = createRes.body.item._id;

    const updateRes = await request(app).put(`/api/categories/${id}`).send({ name: 'Compliance' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.item.name).toBe('Compliance');

    const deleteRes = await request(app).delete(`/api/categories/${id}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({ deleted: true, id });
  });

  it('rejects duplicate category names case-insensitively with 409', async () => {
    await request(app).post('/api/categories').send({ name: 'Finance' });

    const dupCreate = await request(app).post('/api/categories').send({ name: '  finance ' });
    expect(dupCreate.status).toBe(409);
    expect(dupCreate.body.error.code).toBe('DUPLICATE_CATEGORY');

    const other = await request(app).post('/api/categories').send({ name: 'Tax' });
    const dupUpdate = await request(app)
      .put(`/api/categories/${other.body.item._id}`)
      .send({ name: 'FINANCE' });
    expect(dupUpdate.status).toBe(409);
    expect(dupUpdate.body.error.code).toBe('DUPLICATE_CATEGORY');
  });

  it('blocks deleting a category that still has documents with 409', async () => {
    const catRes = await request(app).post('/api/categories').send({ name: 'Policies' });
    const categoryId = catRes.body.item._id;

    await DocumentModel.create({
      name: 'Handbook',
      category: categoryId,
      uploadedBy: 'Admin',
      originalName: 'handbook.pdf',
      storedFilename: '00000000-0000-4000-8000-000000000001.pdf',
      mimeType: 'application/pdf',
      extension: 'pdf',
      size: 512,
      sha256: crypto.createHash('sha256').update('handbook').digest('hex'),
    });

    const delRes = await request(app).delete(`/api/categories/${categoryId}`);
    expect(delRes.status).toBe(409);
    expect(delRes.body.error.code).toBe('CATEGORY_IN_USE');
    expect(delRes.body.error.message).toMatch(/Policies/);
  });

  it('validates category payload and IDs with 400 and 404', async () => {
    const badCreate = await request(app).post('/api/categories').send({ name: '   ' });
    expect(badCreate.status).toBe(400);
    expect(badCreate.body.error.code).toBe('VALIDATION_ERROR');

    const badId = await request(app).put('/api/categories/not-an-id').send({ name: 'Valid' });
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('INVALID_ID');

    const missingId = '64b6f8f8f8f8f8f8f8f8f8f8';
    const notFound = await request(app).delete(`/api/categories/${missingId}`);
    expect(notFound.status).toBe(404);
    expect(notFound.body.error.code).toBe('CATEGORY_NOT_FOUND');
  });
});
