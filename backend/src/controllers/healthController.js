import { getDbStatus } from '../config/db.js';

export function getHealth(_req, res) {
  const db = getDbStatus();
  const isHealthy = db === 'connected';
  const statusCode = isHealthy ? 200 : 503;

  res.status(statusCode).json({
    status: isHealthy ? 'ok' : 'degraded',
    db,
  });
}
