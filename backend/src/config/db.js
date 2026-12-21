import dns from 'dns';
import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB() {
  mongoose.set('strictQuery', true);
  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 8000,
    });
  } catch (err) {
    // Some Windows/ISP DNS resolvers reject SRV lookups used by mongodb+srv:// URIs.
    if (err?.code === 'ECONNREFUSED' && env.mongodbUri.startsWith('mongodb+srv://')) {
      console.log('[CiteDeck] SRV DNS refused by local resolver — retrying with public DNS...');
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      await mongoose.connect(env.mongodbUri, {
        serverSelectionTimeoutMS: 10000,
      });
    } else {
      throw err;
    }
  }
  console.log(`[CiteDeck] MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}
