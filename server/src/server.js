import http from 'http';
import mongoose from 'mongoose';
import pino from 'pino';
import { env } from './config/env.js';
import { connectDatabase } from './config/database.js';
import { createApp } from './app.js';
import { createSocketServer } from './config/socket.js';

const logger = pino();
const start = async () => {
  await connectDatabase(env.mongoUri);
  const app = createApp();
  const httpServer = http.createServer(app);
  createSocketServer(httpServer, env.clientUrl);
  httpServer.listen(env.port, () => logger.info(`WorkSphere server listening on port ${env.port}`));
};

start().catch((error) => {
  logger.error(error);
  process.exit(1);
});

process.on('SIGTERM', async () => {
  await mongoose.disconnect();
  process.exit(0);
});
