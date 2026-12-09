import express from 'express';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { disconnectDb } from '../src/config/db.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { AppError } from '../src/utils/AppError.js';
import { connectTestDb, disconnectTestDb } from './helpers/testDb.js';

describe('Health & Error Handler API', () => {
  const app = createApp();

  beforeAll(async () => {
    await connectTestDb('dms_test_health');
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('GET /api/health returns 200 when MongoDB is connected', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      db: 'connected',
    });
  });

  it('unknown routes return unified 404 error format', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found: GET /api/does-not-exist',
      },
    });
  });

  it('malformed JSON returns unified 400 error format', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{bad-json');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        code: 'INVALID_JSON',
        message: 'Request body contains invalid JSON.',
      },
    });
  });

  it('thrown AppError (400 and 409) produces unified error format through errorHandler', async () => {
    const testApp = express();
    testApp.get('/err-400', () => {
      throw new AppError(400, 'VALIDATION_ERROR', 'Name is required.');
    });
    testApp.get('/err-409', async () => {
      throw new AppError(409, 'DUPLICATE_FILE', 'Duplicate file exists: sample.pdf.');
    });
    testApp.use(errorHandler);

    const res400 = await request(testApp).get('/err-400');
    expect(res400.status).toBe(400);
    expect(res400.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Name is required.',
      },
    });

    const res409 = await request(testApp).get('/err-409');
    expect(res409.status).toBe(409);
    expect(res409.body).toEqual({
      error: {
        code: 'DUPLICATE_FILE',
        message: 'Duplicate file exists: sample.pdf.',
      },
    });
  });

  it('GET /api/health returns 503 when MongoDB is disconnected', async () => {
    await disconnectDb();

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      status: 'degraded',
      db: 'disconnected',
    });
  });
});
