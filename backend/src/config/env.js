import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const rawSecret = process.env.JWT_SECRET || '';
const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && rawSecret.length < 32) {
  throw new Error('JWT_SECRET must be set to at least 32 characters in production.');
}

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/citedeck',
  jwtSecret: rawSecret || 'citedeck-dev-only-change-before-deploy-9f8e7d6c5b4a3210',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
  maxUploadBytes: Number(process.env.MAX_UPLOAD_MB || 10) * 1024 * 1024,
  quizGraceSeconds: Number(process.env.QUIZ_GRACE_SECONDS || 5),
  privateUploadsDir: path.resolve(__dirname, '../../private_uploads'),
  sampleDocsDir: path.resolve(__dirname, '../../sample_docs'),
};

export const AUTH_COOKIE_NAME = 'citedeck_token';
