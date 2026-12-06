import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { uploadDocumentFile } from '../middleware/upload.ts';
import type { IProviderDocument } from '../models/schemas.ts';
import { SERVICE_AREAS, SERVICE_CATEGORIES } from '../utils/constants.ts';
import { dbStore } from '../utils/dataStore.ts';

export async function listVerifiedProviders(req: Request, res: Response): Promise<void> {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const area = typeof req.query.area === 'string' ? req.query.area : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;

  const providers = await dbStore.listProviders({
    verificationStatus: 'verified',
    category: category && category !== 'All' ? category : undefined,
    area: area && area !== 'All' ? area : undefined,
    search,
  });

  res.json({ providers });
}

export async function getMyProviderProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const profile = await dbStore.findProviderByUserId(req.user.userId);
  res.json({ profile });
}

export async function submitProviderApplication(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : req.user.name;
    const category = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
    const area = typeof req.body?.area === 'string' ? req.body.area.trim() : '';
    const bio = typeof req.body?.bio === 'string' ? req.body.bio.trim() : '';
    const experienceYears = Number(req.body?.experienceYears ?? 1);
    const baseRate = Number(req.body?.baseRate ?? 1500);

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Full name is required.' });
      return;
    }
    if (!SERVICE_CATEGORIES.includes(category as (typeof SERVICE_CATEGORIES)[number])) {
      res.status(400).json({ error: 'Please select a valid service category.' });
      return;
    }
    if (!SERVICE_AREAS.includes(area as (typeof SERVICE_AREAS)[number])) {
      res.status(400).json({ error: 'Please select a valid service area.' });
      return;
    }
    if (Number.isNaN(experienceYears) || experienceYears < 0 || experienceYears > 60) {
      res.status(400).json({ error: 'Experience years must be between 0 and 60.' });
      return;
    }
    if (Number.isNaN(baseRate) || baseRate < 300 || baseRate > 100000) {
      res.status(400).json({ error: 'Base rate must be between PKR 300 and PKR 100,000.' });
      return;
    }

    const existing = await dbStore.findProviderByUserId(req.user.userId);
    const files = (req.files as Express.Multer.File[] | undefined) || [];
    const uploadedDocs: IProviderDocument[] = [];

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const uploaded = await uploadDocumentFile(file);
      uploadedDocs.push({
        label: i === 0 ? 'Identity Document (CNIC)' : `Supporting Certificate ${i}`,
        url: uploaded.url,
        publicId: uploaded.publicId,
        mimeType: uploaded.mimeType,
        originalName: uploaded.originalName,
        uploadedAt: new Date().toISOString(),
      });
    }

    const combinedDocs = uploadedDocs.length > 0 ? uploadedDocs : existing?.documents || [];
    if (combinedDocs.length === 0) {
      res.status(400).json({
        error: 'Please upload at least one verification document (CNIC or Trade Certificate).',
      });
      return;
    }

    const profile = await dbStore.upsertProviderProfile(req.user.userId, {
      fullName,
      category,
      area,
      experienceYears,
      baseRate,
      bio,
      avatarUrl: existing?.avatarUrl || '',
      verificationStatus: 'pending',
      documents: combinedDocs,
      reviewNote: '',
      rating: existing?.rating ?? 4.8,
      completedJobs: existing?.completedJobs ?? 0,
    });

    res.status(200).json({
      message: 'Provider application submitted for admin verification.',
      profile,
    });
  } catch (error) {
    res.status(400).json({
      error: error instanceof Error ? error.message : 'Unable to submit provider application.',
    });
  }
}
