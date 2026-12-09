import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { disconnectDb } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { Category } from '../src/models/Category.js';
import { DocumentModel } from '../src/models/Document.js';
import { seedDefaultCategories } from '../src/services/categoryService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const fixturePdfPath = path.resolve(__dirname, '..', 'tests', 'fixtures', 'sample.pdf');

async function connectSmokeDatabase() {
  try {
    await mongoose.connect(env.mongodbUri, { serverSelectionTimeoutMS: 2500 });
    console.log(`Smoke DB: real MongoDB (${env.mongodbUri})`);
    return { mongoServer: null };
  } catch (err) {
    console.log(
      `Smoke DB: could not reach ${env.mongodbUri} (${err.message}); falling back to temporary mongodb-memory-server.`,
    );
    const mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await mongoose.connect(uri);
    console.log(`Smoke DB: temporary mongodb-memory-server (${uri})`);
    return { mongoServer };
  }
}

async function runSmoke() {
  const { mongoServer } = await connectSmokeDatabase();
  await Category.init();
  await DocumentModel.init();
  await seedDefaultCategories();

  const app = createApp();
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, () => resolve(srv));
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;
  let uploadedId = null;
  let storedFilename = null;

  try {
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200, 'Expected /api/health to return 200');
    const healthBody = await healthRes.json();
    assert.equal(healthBody.status, 'ok');
    console.log('1. Health OK:', JSON.stringify(healthBody));

    const catRes = await fetch(`${baseUrl}/categories`);
    assert.equal(catRes.status, 200);
    const catBody = await catRes.json();
    const contracts = catBody.items.find((c) => c.name === 'Contracts') || catBody.items[0];
    assert.ok(contracts, 'Expected at least one seeded category');
    console.log(`2. Category selected: ${contracts.name} (${contracts._id})`);

    const originalBytes = await fs.readFile(fixturePdfPath);
    const formData = new FormData();
    formData.append('name', 'Smoke Test Document');
    formData.append('categoryId', contracts._id);
    formData.append('uploadedBy', 'smoke-test');
    formData.append('description', 'Automated smoke flow check');
    formData.append('file', new Blob([originalBytes], { type: 'application/pdf' }), 'sample.pdf');

    const uploadRes = await fetch(`${baseUrl}/documents`, {
      method: 'POST',
      body: formData,
    });
    assert.equal(uploadRes.status, 201, 'Expected POST /api/documents to return 201');
    const uploadBody = await uploadRes.json();
    uploadedId = uploadBody.item._id;
    storedFilename = uploadBody.item.storedFilename;
    console.log(`3. Uploaded document: ${uploadedId} -> ${storedFilename}`);

    const listRes = await fetch(`${baseUrl}/documents?search=Smoke%20Test`);
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.ok(
      listBody.items.some((item) => item._id === uploadedId),
      'Uploaded document must appear in search results',
    );
    console.log(`4. Listed & searched documents: found ${listBody.total} matching record(s)`);

    const dlRes = await fetch(`${baseUrl}/documents/${uploadedId}/download`);
    assert.equal(dlRes.status, 200);
    const downloadedBytes = Buffer.from(await dlRes.arrayBuffer());
    assert.equal(
      Buffer.compare(downloadedBytes, originalBytes),
      0,
      'Downloaded bytes must match original sample.pdf byte-for-byte',
    );
    console.log(`5. Downloaded & verified bytes: ${downloadedBytes.length} bytes identical`);

    const delRes = await fetch(`${baseUrl}/documents/${uploadedId}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);
    const delBody = await delRes.json();
    assert.equal(delBody.deleted, true);
    uploadedId = null;

    const afterGetRes = await fetch(`${baseUrl}/documents/${delBody.id}`);
    assert.equal(afterGetRes.status, 404, 'Deleted document must return 404');

    const storedPath = path.join(env.uploadDir, storedFilename);
    await assert.rejects(fs.access(storedPath), 'Stored file must be removed from disk');
    storedFilename = null;
    console.log('6. Deleted document & verified DB 404 + disk cleanup');

    console.log('SMOKE TEST PASSED');
  } finally {
    if (uploadedId) {
      await fetch(`${baseUrl}/documents/${uploadedId}`, { method: 'DELETE' }).catch(() => {});
    }
    if (storedFilename) {
      await fs.unlink(path.join(env.uploadDir, storedFilename)).catch(() => {});
    }
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await disconnectDb();
    if (mongoServer) {
      await mongoServer.stop();
    }
  }
}

runSmoke().catch((err) => {
  console.error('SMOKE TEST FAILED:', err);
  process.exit(1);
});
