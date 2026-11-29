import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL || '',
  sqlitePath: process.env.SQLITE_PATH || path.join(backendRoot, 'data', 'smart_bus.db'),
  jwtSecret: process.env.JWT_SECRET || 'dev-smart-bus-jwt-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  deviceApiKey: process.env.DEVICE_API_KEY || 'esp8266-bus-device-secret-key-2026',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:3000').split(',').map((s) => s.trim()).filter(Boolean),
  appTimezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
  serveFrontend: process.env.SERVE_FRONTEND === 'true'
};
