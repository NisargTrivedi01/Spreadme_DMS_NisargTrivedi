import { createApp } from './app.js';
import { connectDb } from './config/db.js';
import { env } from './config/env.js';
import { seedDefaultCategories } from './services/categoryService.js';

async function startServer() {
  await connectDb(env.mongodbUri);
  await seedDefaultCategories();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`DMS backend listening on http://localhost:${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start backend server:', err);
  process.exit(1);
});
