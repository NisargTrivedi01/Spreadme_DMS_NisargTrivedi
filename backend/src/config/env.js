import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..', '..', '..');

dotenv.config({ path: path.join(repoRoot, '.env'), quiet: true });

const rawUploadDir = process.env.UPLOAD_DIR || path.join('backend', 'uploads');
const uploadDir = path.isAbsolute(rawUploadDir)
  ? rawUploadDir
  : path.resolve(repoRoot, rawUploadDir);

export const env = {
  port: Number(process.env.PORT) || 3000,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/dms',
  uploadDir,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:4200',
};
