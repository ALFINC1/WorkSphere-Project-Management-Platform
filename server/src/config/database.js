import mongoose from 'mongoose';
import pino from 'pino';

const logger = pino();

export const connectDatabase = async (uri) => {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  logger.info('MongoDB connected');
};
