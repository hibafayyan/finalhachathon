import crypto from 'crypto';
import { v2 as cloudinary } from 'cloudinary';
import multer from 'multer';
import { env, isCloudinaryConfigured } from '../config/env.js';

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
  });
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max per document
    files: 4,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Only JPG, PNG, WebP, or PDF documents under 5MB are allowed.'));
      return;
    }
    cb(null, true);
  },
});

// Safe in-memory document store used only when Cloudinary credentials are not set yet
const memoryUploads = new Map();

export async function uploadDocumentFile(file) {
  const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);

  if (isCloudinaryConfigured) {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'sahulat/provider-documents',
          resource_type: 'auto',
          timeout: 12000,
        },
        (error, uploadResult) => {
          if (error || !uploadResult) {
            reject(error || new Error('Cloudinary upload failed'));
            return;
          }
          resolve({ secure_url: uploadResult.secure_url, public_id: uploadResult.public_id });
        }
      );
      stream.end(file.buffer);
    });

    return {
      url: result.secure_url,
      publicId: result.public_id,
      mimeType: file.mimetype,
      originalName: safeName,
    };
  }

  const fileId = crypto.randomUUID();
  memoryUploads.set(fileId, {
    buffer: file.buffer,
    mimeType: file.mimetype,
    originalName: safeName,
    createdAt: Date.now(),
  });

  return {
    url: `/api/uploads/${fileId}`,
    publicId: fileId,
    mimeType: file.mimetype,
    originalName: safeName,
  };
}

export function serveMemoryUpload(req, res) {
  const { fileId } = req.params;
  if (!/^[0-9a-f-]{36}$/i.test(fileId)) {
    res.status(400).json({ error: 'Invalid document ID.' });
    return;
  }

  const stored = memoryUploads.get(fileId);
  if (!stored) {
    res.status(404).json({ error: 'Uploaded document not found.' });
    return;
  }

  res.setHeader('Content-Type', stored.mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `inline; filename="${stored.originalName}"`);
  res.send(stored.buffer);
}
