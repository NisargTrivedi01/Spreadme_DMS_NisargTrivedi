import { MongoMemoryServer } from 'mongodb-memory-server';

export default async function globalSetup() {
  const mongoServer = await MongoMemoryServer.create();
  globalThis.__DMS_MONGO_SERVER__ = mongoServer;
  process.env.DMS_TEST_MONGO_URI = mongoServer.getUri();
}
