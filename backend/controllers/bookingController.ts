import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import type { BookingStatus } from '../models/schemas.ts';
import {
  ALLOWED_STATUS_TRANSITIONS,
  BOOKING_STATUSES,
  SERVICE_AREAS,
  SERVICE_CATEGORIES,
} from '../utils/constants.ts';
import { dbStore } from '../utils/dataStore.ts';

async function attachCustomerContacts<T extends { customerId: string }>(
  items: T[]
): Promise<Array<T & { customerPhone?: string; customerEmail?: string }>> {
  const uniqueCustomerIds = Array.from(new Set(items.map((item) => item.customerId).filter(Boolean)));
  const userEntries = await Promise.all(
    uniqueCustomerIds.map(async (id) => [id, await dbStore.findUserById(id)] as const)
  );
  const userMap = new Map(userEntries);
  return items.map((item) => {
    const customer = userMap.get(item.customerId);
    return {
      ...item,
      customerPhone: customer?.phone || '',
      customerEmail: customer?.email || '',
    };
  });
}

function extractTrackingNumberFromQrInput(rawInput: string): string | null {
  const trimmed = rawInput.trim().toUpperCase();
  if (!trimmed || trimmed.length > 120) return null;

  const prefixedMatch = trimmed.match(/^SAHULAT:BOOKING:(SH-\d{4}-\d{4,})$/);
  if (prefixedMatch) return prefixedMatch[1];

  const directMatch = trimmed.match(/^(SH-\d{4}-\d{4,})$/);
  if (directMatch) return directMatch[1];

  return null;
}

export async function createBooking(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const category = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
    const area = typeof req.body?.area === 'string' ? req.body.area.trim() : '';
    const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
    const scheduledFor = typeof req.body?.scheduledFor === 'string' ? req.body.scheduledFor.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const estimatedAmount = Number(req.body?.estimatedAmount ?? 1500);
    const preferredProviderUserId =
      typeof req.body?.preferredProviderUserId === 'string'
        ? req.body.preferredProviderUserId.trim()
        : '';

    if (!SERVICE_CATEGORIES.includes(category as (typeof SERVICE_CATEGORIES)[number])) {
      res.status(400).json({ error: 'Please select a valid service category.' });
      return;
    }
    if (!SERVICE_AREAS.includes(area as (typeof SERVICE_AREAS)[number])) {
      res.status(400).json({ error: 'Please select a valid service area.' });
      return;
    }
    if (address.length < 5) {
      res.status(400).json({ error: 'Please provide a complete service address.' });
      return;
    }
    if (!scheduledFor) {
      res.status(400).json({ error: 'Please choose a preferred date and time.' });
      return;
    }
    if (description.length < 8) {
      res.status(400).json({ error: 'Please describe the issue (at least 8 characters).' });
      return;
    }
    if (Number.isNaN(estimatedAmount) || estimatedAmount < 300 || estimatedAmount > 100000) {
      res.status(400).json({ error: 'Estimated amount must be between PKR 300 and PKR 100,000.' });
      return;
    }

    let assignedProviderId: string | undefined;
    let assignedProviderName: string | undefined;

    if (preferredProviderUserId) {
      const providerProfile = await dbStore.findProviderByUserId(preferredProviderUserId);
      if (!providerProfile || providerProfile.verificationStatus !== 'verified') {
        res.status(400).json({ error: 'Selected provider is not verified.' });
        return;
      }
      assignedProviderId = providerProfile.userId;
      assignedProviderName = providerProfile.fullName;
    }

    const trackingNumber = await dbStore.nextTrackingNumber();
    const now = new Date().toISOString();

    const booking = await dbStore.createBooking({
      trackingNumber,
      customerId: req.user.userId,
      customerName: req.user.name,
      providerId: assignedProviderId,
      providerName: assignedProviderName,
      category,
      area,
      address,
      scheduledFor,
      description,
      estimatedAmount,
      status: 'Requested',
      paymentStatus: 'Unpaid',
      statusHistory: [
        {
          status: 'Requested',
          updatedBy: req.user.userId,
          updatedByName: req.user.name,
          updatedByRole: req.user.role,
          note: assignedProviderName
            ? `Booking created and directed to ${assignedProviderName}.`
            : 'Booking created and broadcast to verified providers.',
          timestamp: now,
        },
      ],
    });

    // Notify verified providers in matching category (or the chosen preferred provider)
    const verifiedProviders = await dbStore.listProviders({
      verificationStatus: 'verified',
      category,
    });
    const notifyTargets = assignedProviderId
      ? verifiedProviders.filter((p) => p.userId === assignedProviderId)
      : verifiedProviders;

    for (const provider of notifyTargets) {
      await dbStore.createNotification({
        userId: provider.userId,
        role: 'provider',
        type: 'job_alert',
        title: `New Job Alert: ${trackingNumber}`,
        message: `${category} request in ${area} (Est. PKR ${estimatedAmount.toLocaleString()}).`,
        relatedBookingId: booking._id,
        trackingNumber,
      });
    }

    res.status(201).json({ booking });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unable to create booking.',
    });
  }
}

export async function listMyBookings(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const since = typeof req.query.since === 'string' ? req.query.since : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;

  const validStatus =
    status && BOOKING_STATUSES.includes(status as BookingStatus)
      ? (status as BookingStatus)
      : undefined;

  const filter: Parameters<typeof dbStore.listBookings>[0] = {
    status: validStatus,
    since,
    search,
  };

  if (req.user.role === 'customer') {
    filter.customerId = req.user.userId;
  } else if (req.user.role === 'provider') {
    filter.providerId = req.user.userId;
  }

  const rawBookings = await dbStore.listBookings(filter);
  const bookings = await attachCustomerContacts(rawBookings);
  res.json({
    bookings,
    serverTime: new Date().toISOString(),
  });
}

export async function listAvailableJobsForProvider(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const providerProfile = await dbStore.findProviderByUserId(req.user.userId);
  if (!providerProfile || providerProfile.verificationStatus !== 'verified') {
    res.status(403).json({
      error: 'Only verified providers can poll and view available job alerts.',
    });
    return;
  }

  const since = typeof req.query.since === 'string' ? req.query.since : undefined;
  const openJobs = await dbStore.listBookings({
    onlyOpenJobs: true,
    since,
  });

  // Also include jobs directly requested for this provider that are still in Requested state
  const directJobs = (await dbStore.listBookings({
    providerId: req.user.userId,
    status: 'Requested',
    since,
  })).filter((b) => b.providerId === req.user?.userId);

  const combinedMap = new Map(openJobs.map((j) => [j._id, j]));
  for (const dj of directJobs) combinedMap.set(dj._id, dj);

  const jobs = Array.from(combinedMap.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  res.json({
    jobs,
    providerCategory: providerProfile.category,
    providerArea: providerProfile.area,
    serverTime: new Date().toISOString(),
  });
}

export async function getBookingById(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const booking = await dbStore.findBookingById(req.params.id);
  if (!booking) {
    res.status(404).json({ error: 'Booking not found.' });
    return;
  }

  const isOwner = booking.customerId === req.user.userId;
  const isAssignedProvider = booking.providerId === req.user.userId;
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isAssignedProvider && !isAdmin) {
    res.status(403).json({ error: 'You do not have permission to view this booking.' });
    return;
  }

  const [enriched] = await attachCustomerContacts([booking]);
  const review = await dbStore.findReviewByBookingId(booking._id);
  res.json({ booking: enriched, review });
}

export async function verifyBookingQr(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  if (req.user.role !== 'provider' && req.user.role !== 'admin') {
    res.status(403).json({
      error: 'Only authorized Providers and Admins can verify booking QR codes.',
    });
    return;
  }

  const rawQr =
    typeof req.body?.qrData === 'string'
      ? req.body.qrData
      : typeof req.body?.trackingNumber === 'string'
        ? req.body.trackingNumber
        : '';

  if (!rawQr.trim()) {
    res.status(400).json({ error: 'Please scan a QR code or enter a tracking number.' });
    return;
  }

  const trackingNumber = extractTrackingNumberFromQrInput(rawQr);
  if (!trackingNumber) {
    res.status(400).json({
      error: 'Invalid QR code or tracking number. Expected a valid Sahulat SH-2026 booking QR code.',
    });
    return;
  }

  const booking = await dbStore.findBookingByTrackingNumber(trackingNumber);
  if (!booking) {
    res.status(404).json({
      error: `No booking found for tracking number ${trackingNumber}.`,
    });
    return;
  }

  // Providers can strictly verify only bookings assigned to them; Admins can verify all bookings
  if (req.user.role === 'provider' && booking.providerId !== req.user.userId) {
    res.status(403).json({
      error: 'Access denied. This booking is not assigned to your provider account.',
    });
    return;
  }

  const [customer, providerProfile] = await Promise.all([
    dbStore.findUserById(booking.customerId),
    booking.providerId ? dbStore.findProviderByUserId(booking.providerId) : Promise.resolve(null),
  ]);

  const [enrichedBooking] = await attachCustomerContacts([booking]);

  res.json({
    verified: true,
    verifiedAt: new Date().toISOString(),
    verifiedByRole: req.user.role,
    booking: enrichedBooking,
    customer: {
      name: customer?.name || booking.customerName,
      phone: customer?.phone || '',
      email: customer?.email || '',
    },
    provider: booking.providerId
      ? {
          id: booking.providerId,
          name: providerProfile?.fullName || booking.providerName || 'Assigned Provider',
          category: providerProfile?.category || booking.category,
          verificationStatus: providerProfile?.verificationStatus || 'verified',
        }
      : null,
  });
}

export async function submitBookingReview(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const booking = await dbStore.findBookingById(req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }

    if (booking.customerId !== req.user.userId) {
      res.status(403).json({ error: 'You can only review your own bookings.' });
      return;
    }

    if (booking.status !== 'Completed') {
      res.status(400).json({ error: 'Only completed bookings can be reviewed.' });
      return;
    }

    const existing = await dbStore.findReviewByBookingId(booking._id);
    if (existing) {
      res.status(409).json({ error: 'A review has already been submitted for this booking.' });
      return;
    }

    const rating = Number(req.body?.rating);
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be a whole number between 1 and 5.' });
      return;
    }
    if (comment.length < 4 || comment.length > 500) {
      res.status(400).json({ error: 'Review comment must be between 4 and 500 characters.' });
      return;
    }

    const review = await dbStore.createReview({
      bookingId: booking._id,
      trackingNumber: booking.trackingNumber,
      customerId: req.user.userId,
      customerName: req.user.name,
      providerId: booking.providerId,
      providerName: booking.providerName,
      category: booking.category,
      rating,
      comment,
    });

    if (booking.providerId) {
      await dbStore.createNotification({
        userId: booking.providerId,
        role: 'provider',
        type: 'booking_status',
        title: `New ${rating}-Star Review (${booking.trackingNumber})`,
        message: `${req.user.name} left feedback: "${comment.slice(0, 90)}"`,
        relatedBookingId: booking._id,
        trackingNumber: booking.trackingNumber,
      });
    }

    res.status(201).json({ review });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unable to submit review.',
    });
  }
}

export async function updateBookingStatus(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const nextStatus = req.body?.status as BookingStatus;
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 250) : '';

    if (!BOOKING_STATUSES.includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid booking status value.' });
      return;
    }

    const booking = await dbStore.findBookingById(req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }

    const allowedFromCurrent = ALLOWED_STATUS_TRANSITIONS[booking.status] || [];
    const rule = allowedFromCurrent.find((t) => t.to === nextStatus);

    if (!rule) {
      res.status(400).json({
        error: `Cannot transition booking from "${booking.status}" to "${nextStatus}".`,
      });
      return;
    }

    if (!rule.roles.includes(req.user.role)) {
      res.status(403).json({
        error: `Your role (${req.user.role}) is not authorized to move this booking to "${nextStatus}".`,
      });
      return;
    }

    let assignProvider: { providerId: string; providerName: string } | undefined;

    if (req.user.role === 'customer') {
      if (booking.customerId !== req.user.userId) {
        res.status(403).json({ error: 'You can only update your own bookings.' });
        return;
      }
    } else if (req.user.role === 'provider') {
      const providerProfile = await dbStore.findProviderByUserId(req.user.userId);
      if (!providerProfile || providerProfile.verificationStatus !== 'verified') {
        res.status(403).json({
          error: 'Only verified providers can accept or update service bookings.',
        });
        return;
      }

      if (nextStatus === 'Accepted') {
        if (booking.providerId && booking.providerId !== req.user.userId) {
          res.status(409).json({ error: 'This booking has already been assigned to another provider.' });
          return;
        }
        assignProvider = {
          providerId: req.user.userId,
          providerName: providerProfile.fullName,
        };
      } else if (booking.providerId !== req.user.userId) {
        res.status(403).json({ error: 'You can only update bookings assigned to you.' });
        return;
      }
    }

    const updated = await dbStore.appendBookingStatus(
      booking._id,
      nextStatus,
      {
        status: nextStatus,
        updatedBy: req.user.userId,
        updatedByName: req.user.name,
        updatedByRole: req.user.role,
        note: note || `Status updated to ${nextStatus}.`,
        timestamp: new Date().toISOString(),
      },
      assignProvider
    );

    if (!updated) {
      res.status(404).json({ error: 'Booking could not be updated.' });
      return;
    }

    // Create persistent notification for the counterparty
    if (req.user.role !== 'customer') {
      await dbStore.createNotification({
        userId: updated.customerId,
        role: 'customer',
        type: 'booking_status',
        title: `${updated.trackingNumber}: ${nextStatus}`,
        message: `${req.user.name} updated your ${updated.category} booking to "${nextStatus}".`,
        relatedBookingId: updated._id,
        trackingNumber: updated.trackingNumber,
      });
    } else if (updated.providerId) {
      await dbStore.createNotification({
        userId: updated.providerId,
        role: 'provider',
        type: 'booking_status',
        title: `${updated.trackingNumber}: ${nextStatus}`,
        message: `${req.user.name} updated booking status to "${nextStatus}".`,
        relatedBookingId: updated._id,
        trackingNumber: updated.trackingNumber,
      });
    }

    res.json({ booking: updated });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unable to update booking status.',
    });
  }
}
