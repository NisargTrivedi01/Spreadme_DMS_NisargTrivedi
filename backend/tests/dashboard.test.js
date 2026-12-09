import crypto from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Category } from '../src/models/Category.js';
import { DocumentModel } from '../src/models/Document.js';
import { getDashboardSummary } from '../src/services/dashboardService.js';
import { connectTestDb, disconnectTestDb } from './helpers/testDb.js';

function makeDocPayload(categoryId, index, uploadDate) {
  return {
    name: `Doc ${index}`,
    description: `Description ${index}`,
    category: categoryId,
    uploadedBy: 'Tester',
    uploadDate,
    originalName: `doc-${index}.pdf`,
    storedFilename: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}.pdf`,
    mimeType: 'application/pdf',
    extension: 'pdf',
    size: 1024 + index,
    sha256: crypto.createHash('sha256').update(`content-${index}`).digest('hex'),
  };
}

describe('Dashboard API & Calendar Month Boundaries', () => {
  const app = createApp();

  beforeAll(async () => {
    await connectTestDb('dms_test_dashboard');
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

  it('returns zero counts and empty recentDocuments when no data exists', async () => {
    const res = await request(app).get('/api/dashboard');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      totalDocuments: 0,
      uploadedThisMonth: 0,
      categoryCount: 0,
      recentDocuments: [],
    });
  });

  it('enforces exact server-time calendar month boundaries (last ms of previous month vs first ms of current month)', async () => {
    const cat = await Category.create({ name: 'Reports' });
    const now = new Date();
    const startOfCurrentMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0);

    const lastMsPrevMonth = new Date(startOfCurrentMonth.getTime() - 1);
    const firstMsThisMonth = new Date(startOfCurrentMonth.getTime());
    const lastMsThisMonth = new Date(startOfNextMonth.getTime() - 1);
    const firstMsNextMonth = new Date(startOfNextMonth.getTime());

    await DocumentModel.create([
      makeDocPayload(cat._id, 1, lastMsPrevMonth),
      makeDocPayload(cat._id, 2, firstMsThisMonth),
      makeDocPayload(cat._id, 3, lastMsThisMonth),
      makeDocPayload(cat._id, 4, firstMsNextMonth),
    ]);

    const res = await request(app).get('/api/dashboard');
    expect(res.status).toBe(200);
    expect(res.body.totalDocuments).toBe(4);
    expect(res.body.uploadedThisMonth).toBe(2);
    expect(res.body.categoryCount).toBe(1);
    expect(res.body.recentDocuments).toHaveLength(4);
    expect(res.body.recentDocuments[0].name).toBe('Doc 4');
    expect(res.body.recentDocuments[0].category).toEqual({
      _id: String(cat._id),
      name: 'Reports',
    });
  });

  it('caps recentDocuments at 5 sorted newest first and handles year-boundary reference dates', async () => {
    const catA = await Category.create({ name: 'Contracts' });
    const catB = await Category.create({ name: 'Invoices' });

    const janStart = new Date(2026, 0, 1, 0, 0, 0, 0);
    const decLastMs = new Date(janStart.getTime() - 1);

    const docs = [
      makeDocPayload(catA._id, 1, decLastMs),
      makeDocPayload(catA._id, 2, janStart),
      makeDocPayload(catB._id, 3, new Date(2026, 0, 5, 12, 0, 0, 0)),
      makeDocPayload(catB._id, 4, new Date(2026, 0, 10, 12, 0, 0, 0)),
      makeDocPayload(catA._id, 5, new Date(2026, 0, 15, 12, 0, 0, 0)),
      makeDocPayload(catB._id, 6, new Date(2026, 0, 20, 12, 0, 0, 0)),
    ];
    await DocumentModel.create(docs);

    const summary = await getDashboardSummary(new Date(2026, 0, 25));
    expect(summary.totalDocuments).toBe(6);
    expect(summary.uploadedThisMonth).toBe(5);
    expect(summary.categoryCount).toBe(2);
    expect(summary.recentDocuments.map((d) => d.name)).toEqual([
      'Doc 6',
      'Doc 5',
      'Doc 4',
      'Doc 3',
      'Doc 2',
    ]);
  });
});
