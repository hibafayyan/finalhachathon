import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import type { BookingStatus, UserRole, VerificationStatus } from '../models/schemas.ts';
import { BOOKING_STATUSES } from '../utils/constants.ts';
import { dbStore } from '../utils/dataStore.ts';

export async function getAdminAnalytics(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const [bookings, providers, receipts, users, reviews] = await Promise.all([
    dbStore.listBookings(),
    dbStore.listProviders(),
    dbStore.listAllReceipts(),
    dbStore.listUsers(),
    dbStore.listReviews(),
  ]);

  const byStatus: Record<string, number> = {};
  for (const st of BOOKING_STATUSES) byStatus[st] = 0;

  const byCategory: Record<string, number> = {};
  const byArea: Record<string, number> = {};

  for (const b of bookings) {
    byStatus[b.status] = (byStatus[b.status] || 0) + 1;
    byCategory[b.category] = (byCategory[b.category] || 0) + 1;
    byArea[b.area] = (byArea[b.area] || 0) + 1;
  }

  const simulatedRevenue = receipts.reduce((sum, r) => sum + r.amount, 0);
  const pendingProviders = providers.filter((p) => p.verificationStatus === 'pending').length;
  const verifiedProviders = providers.filter((p) => p.verificationStatus === 'verified').length;
  const averageRating =
    reviews.length > 0
      ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10
      : 0;

  res.json({
    totals: {
      totalBookings: bookings.length,
      activeBookings: bookings.filter((b) =>
        ['Requested', 'Accepted', 'On the way', 'In Progress'].includes(b.status)
      ).length,
      completedBookings: byStatus['Completed'] || 0,
      totalUsers: users.length,
      totalCustomers: users.filter((u) => u.role === 'customer').length,
      totalProviders: users.filter((u) => u.role === 'provider').length,
      totalAdmins: users.filter((u) => u.role === 'admin').length,
      verifiedProviders,
      pendingProviders,
      totalReviews: reviews.length,
      averageRating,
      simulatedRevenue,
      totalReceipts: receipts.length,
    },
    latestBookings: bookings.slice(0, 5),
    byStatus: Object.entries(byStatus).map(([label, count]) => ({ label, count })),
    byCategory: Object.entries(byCategory)
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count),
    byArea: Object.entries(byArea)
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count),
  });
}

export async function getAdminUsers(req: AuthenticatedRequest, res: Response): Promise<void> {
  const roleParam = typeof req.query.role === 'string' ? req.query.role : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const validRoles: UserRole[] = ['customer', 'provider', 'admin'];
  const role =
    roleParam && validRoles.includes(roleParam as UserRole) ? (roleParam as UserRole) : undefined;

  const [users, bookings] = await Promise.all([
    dbStore.listUsers({ role, search }),
    dbStore.listBookings(),
  ]);

  const sanitized = users.map((u) => {
    const bookingCount = bookings.filter(
      (b) => b.customerId === u._id || b.providerId === u._id
    ).length;
    return {
      id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      phone: u.phone || '',
      area: u.area || 'Gulberg',
      walletBalance: u.walletBalance ?? 0,
      isActive: u.isActive !== false,
      isDemo: Boolean(u.isDemo),
      bookingCount,
      createdAt: u.createdAt,
    };
  });

  res.json({ users: sanitized });
}

export async function toggleAdminUserStatus(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const targetUser = await dbStore.findUserById(req.params.id);
  if (!targetUser) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }

  if (targetUser.role === 'admin' || targetUser._id === req.user.userId) {
    res.status(400).json({ error: 'Administrator accounts cannot be suspended from this panel.' });
    return;
  }

  const nextActive = Boolean(req.body?.isActive);
  const updated = await dbStore.updateUserActiveStatus(targetUser._id, nextActive);
  if (!updated) {
    res.status(404).json({ error: 'Unable to update user status.' });
    return;
  }

  res.json({
    user: {
      id: updated._id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
      phone: updated.phone || '',
      area: updated.area || 'Gulberg',
      walletBalance: updated.walletBalance ?? 0,
      isActive: updated.isActive !== false,
      createdAt: updated.createdAt,
    },
  });
}

export async function getAdminProviders(req: AuthenticatedRequest, res: Response): Promise<void> {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;

  const validStatuses: VerificationStatus[] = ['unsubmitted', 'pending', 'verified', 'rejected'];
  const verificationStatus =
    status && validStatuses.includes(status as VerificationStatus)
      ? (status as VerificationStatus)
      : undefined;

  const providers = await dbStore.listProviders({ verificationStatus, search });
  res.json({ providers });
}

export async function reviewProviderApplication(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const decision = req.body?.decision;
  const reviewNote = typeof req.body?.reviewNote === 'string' ? req.body.reviewNote.trim() : '';

  if (decision !== 'verified' && decision !== 'rejected') {
    res.status(400).json({ error: 'Decision must be "verified" or "rejected".' });
    return;
  }

  const existing = await dbStore.findProviderById(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Provider application not found.' });
    return;
  }

  const updated = await dbStore.reviewProviderProfile(
    req.params.id,
    decision,
    reviewNote || (decision === 'verified' ? 'Application approved by Admin.' : 'Documents need revision.'),
    req.user.name
  );

  if (!updated) {
    res.status(404).json({ error: 'Unable to update provider application.' });
    return;
  }

  await dbStore.createNotification({
    userId: updated.userId,
    role: 'provider',
    type: 'provider_review',
    title:
      decision === 'verified'
        ? 'Provider Verification Approved'
        : 'Provider Application Needs Attention',
    message:
      decision === 'verified'
        ? 'Your Sahulat provider profile now has a Verified Badge and can accept bookings.'
        : `Your verification was rejected: ${updated.reviewNote}`,
  });

  res.json({ provider: updated });
}

export async function getAdminBookings(req: AuthenticatedRequest, res: Response): Promise<void> {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const area = typeof req.query.area === 'string' ? req.query.area : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;

  const validStatus =
    status && BOOKING_STATUSES.includes(status as BookingStatus)
      ? (status as BookingStatus)
      : undefined;

  const rawBookings = await dbStore.listBookings({
    status: validStatus,
    category: category && category !== 'All' ? category : undefined,
    area: area && area !== 'All' ? area : undefined,
    search,
  });

  const uniqueCustomerIds = Array.from(new Set(rawBookings.map((b) => b.customerId).filter(Boolean)));
  const userEntries = await Promise.all(
    uniqueCustomerIds.map(async (id) => [id, await dbStore.findUserById(id)] as const)
  );
  const userMap = new Map(userEntries);

  const bookings = rawBookings.map((b) => {
    const customer = userMap.get(b.customerId);
    return {
      ...b,
      customerPhone: customer?.phone || '',
      customerEmail: customer?.email || '',
    };
  });

  res.json({ bookings });
}

export async function getAdminReviews(_req: AuthenticatedRequest, res: Response): Promise<void> {
  const reviews = await dbStore.listReviews();
  res.json({ reviews });
}

export async function deleteAdminReview(req: AuthenticatedRequest, res: Response): Promise<void> {
  const removed = await dbStore.deleteReview(req.params.id);
  if (!removed) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  res.json({ removed });
}
