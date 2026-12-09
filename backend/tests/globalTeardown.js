export default async function globalTeardown() {
  if (globalThis.__DMS_MONGO_SERVER__) {
    await globalThis.__DMS_MONGO_SERVER__.stop();
  }
}
