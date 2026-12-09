import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDb, disconnectDb } from '../../src/config/db.js';

let fallbackServer = null;

export async function connectTestDb(dbName) {
  let baseUri = process.env.DMS_TEST_MONGO_URI;
  if (!baseUri) {
    fallbackServer = await MongoMemoryServer.create();
    baseUri = fallbackServer.getUri();
  }

  const url = new URL(baseUri);
  url.pathname = `/${dbName}`;
  await connectDb(url.toString());
  return url.toString();
}

export async function disconnectTestDb() {
  await disconnectDb();
  if (fallbackServer) {
    await fallbackServer.stop();
    fallbackServer = null;
  }
}
