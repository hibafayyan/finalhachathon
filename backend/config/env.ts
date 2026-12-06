import crypto from 'crypto';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const backendEnvPath = path.resolve(__dirname, '../.env');
const rootEnvPath = path.resolve(process.cwd(), '.env');
const loadedEnvFiles: string[] = [];

for (const candidatePath of Array.from(new Set([backendEnvPath, rootEnvPath]))) {
  if (fs.existsSync(candidatePath)) {
    dotenv.config({ path: candidatePath, override: false });
    loadedEnvFiles.push(candidatePath);
  }
}

// Ephemeral fallback secret for local preview if JWT_SECRET is not set in environment.
// Always configure a persistent JWT_SECRET in backend/.env or production Secrets.
const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI?.trim() || '',
  jwtSecret: process.env.JWT_SECRET?.trim() || ephemeralJwtSecret,
  hasPersistentJwtSecret: Boolean(process.env.JWT_SECRET?.trim()),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '7d',
  adminInviteCode: process.env.ADMIN_INVITE_CODE?.trim() || '',
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME?.trim() || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY?.trim() || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET?.trim() || '',
  corsOrigin: process.env.CORS_ORIGIN?.trim() || '',
  appUrl: process.env.APP_URL?.trim().replace(/\/$/, '') || '',
  loadedEnvFiles,
};

export const isCloudinaryConfigured = Boolean(
  env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret
);

export function getEnvValidationReport(): {
  missingRequired: string[];
  missingOptional: string[];
  warnings: string[];
} {
  const missingRequired: string[] = [];
  const missingOptional: string[] = [];
  const warnings: string[] = [];

  if (!env.mongoUri) {
    missingRequired.push('MONGODB_URI');
    warnings.push(
      'Missing MONGODB_URI: backend will run in seeded in-memory preview mode (data resets on restart).'
    );
  }

  if (!env.hasPersistentJwtSecret) {
    missingRequired.push('JWT_SECRET');
    warnings.push(
      'Missing JWT_SECRET: using ephemeral runtime signing secret (existing JWT sessions invalidate on restart).'
    );
  }

  if (!env.adminInviteCode) {
    missingRequired.push('ADMIN_INVITE_CODE');
    warnings.push(
      'Missing ADMIN_INVITE_CODE: invite-code Admin Signup (/api/auth/admin/signup) is disabled.'
    );
  }

  if (!env.cloudinaryCloudName) missingOptional.push('CLOUDINARY_CLOUD_NAME');
  if (!env.cloudinaryApiKey) missingOptional.push('CLOUDINARY_API_KEY');
  if (!env.cloudinaryApiSecret) missingOptional.push('CLOUDINARY_API_SECRET');

  if (!isCloudinaryConfigured) {
    warnings.push(
      'Cloudinary credentials incomplete: provider document uploads will use local /api/uploads/:fileId memory fallback.'
    );
  }

  return { missingRequired, missingOptional, warnings };
}

export function logEnvStatus(): void {
  const report = getEnvValidationReport();
  const sources =
    env.loadedEnvFiles.length > 0 ? env.loadedEnvFiles.join(', ') : 'process environment / runtime Secrets only';
  console.log(`[Sahulat Env] Loaded configuration from: ${sources}`);

  if (report.warnings.length === 0) {
    console.log('[Sahulat Env] All backend environment variables (MONGODB_URI, JWT_SECRET, ADMIN_INVITE_CODE, Cloudinary) are configured.');
    return;
  }

  for (const warning of report.warnings) {
    console.warn(`[Sahulat Env] ${warning}`);
  }
}
