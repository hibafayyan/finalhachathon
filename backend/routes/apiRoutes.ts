import { Router, type NextFunction, type Request, type Response } from 'express';
import { checkDatabaseHealth } from '../config/db.ts';
import {
  deleteAdminReview,
  getAdminAnalytics,
  getAdminBookings,
  getAdminProviders,
  getAdminReviews,
  getAdminUsers,
  reviewProviderApplication,
  toggleAdminUserStatus,
} from '../controllers/adminController.ts';
import {
  adminLogin,
  adminSignup,
  bootstrapAdmin,
  createDemoSession,
  getBootstrapStatus,
  getMe,
  login,
  register,
} from '../controllers/authController.ts';
import {
  createBooking,
  getBookingById,
  listAvailableJobsForProvider,
  listMyBookings,
  submitBookingReview,
  updateBookingStatus,
  verifyBookingQr,
} from '../controllers/bookingController.ts';
import {
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '../controllers/notificationController.ts';
import {
  getMyProviderProfile,
  listVerifiedProviders,
  submitProviderApplication,
} from '../controllers/providerController.ts';
import {
  getWallet,
  payBookingWithWallet,
  topUpSimulatedWallet,
} from '../controllers/walletController.ts';
import { authenticate, authorize } from '../middleware/auth.ts';
import { serveMemoryUpload, uploadMiddleware } from '../middleware/upload.ts';
import { SERVICE_AREAS, SERVICE_CATEGORIES } from '../utils/constants.ts';

function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export const apiRouter = Router();

// Public metadata & health (includes live DB ping)
apiRouter.get(
  '/health',
  asyncHandler(async (_req, res) => {
    const database = await checkDatabaseHealth();
    const healthy = database.mode === 'in-memory-preview' || database.connected;
    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      service: 'sahulat-api',
      timestamp: new Date().toISOString(),
      database,
    });
  })
);

apiRouter.get('/meta', (_req, res) => {
  res.json({ categories: SERVICE_CATEGORIES, areas: SERVICE_AREAS });
});

// Safe upload preview endpoint when using local memory storage fallback
apiRouter.get('/uploads/:fileId', serveMemoryUpload);

// Auth routes
apiRouter.get('/auth/bootstrap-status', asyncHandler(getBootstrapStatus));
apiRouter.post('/auth/bootstrap-admin', asyncHandler(bootstrapAdmin));
apiRouter.post('/auth/register', asyncHandler(register));
apiRouter.post('/auth/login', asyncHandler(login));
apiRouter.post('/auth/admin/signup', asyncHandler(adminSignup));
apiRouter.post('/auth/admin/login', asyncHandler(adminLogin));
apiRouter.post('/auth/demo-session', asyncHandler(createDemoSession));
apiRouter.get('/auth/me', authenticate, asyncHandler(getMe));

// Provider routes
apiRouter.get('/providers', asyncHandler(listVerifiedProviders));
apiRouter.get('/providers/me', authenticate, authorize('provider'), asyncHandler(getMyProviderProfile));
apiRouter.post(
  '/providers/apply',
  authenticate,
  authorize('provider'),
  uploadMiddleware.array('documents', 4),
  asyncHandler(submitProviderApplication)
);

// Booking lifecycle & QR verification routes
apiRouter.get('/bookings', authenticate, asyncHandler(listMyBookings));
apiRouter.get(
  '/bookings/available',
  authenticate,
  authorize('provider'),
  asyncHandler(listAvailableJobsForProvider)
);
apiRouter.post(
  '/bookings/verify-qr',
  authenticate,
  authorize('provider', 'admin'),
  asyncHandler(verifyBookingQr)
);
apiRouter.get('/bookings/:id', authenticate, asyncHandler(getBookingById));
apiRouter.post('/bookings', authenticate, authorize('customer'), asyncHandler(createBooking));
apiRouter.patch('/bookings/:id/status', authenticate, asyncHandler(updateBookingStatus));
apiRouter.post('/bookings/:id/review', authenticate, authorize('customer'), asyncHandler(submitBookingReview));

// Smart Polling Notifications routes
apiRouter.get('/notifications', authenticate, asyncHandler(getNotifications));
apiRouter.patch('/notifications/read-all', authenticate, asyncHandler(markAllNotificationsAsRead));
apiRouter.patch('/notifications/:id/read', authenticate, asyncHandler(markNotificationAsRead));

// Simulated Sahulat Wallet routes
apiRouter.get('/wallet', authenticate, asyncHandler(getWallet));
apiRouter.post('/wallet/topup', authenticate, authorize('customer'), asyncHandler(topUpSimulatedWallet));
apiRouter.post('/wallet/pay', authenticate, authorize('customer'), asyncHandler(payBookingWithWallet));

// Admin protected routes
apiRouter.get('/admin/analytics', authenticate, authorize('admin'), asyncHandler(getAdminAnalytics));
apiRouter.get('/admin/users', authenticate, authorize('admin'), asyncHandler(getAdminUsers));
apiRouter.patch('/admin/users/:id/status', authenticate, authorize('admin'), asyncHandler(toggleAdminUserStatus));
apiRouter.get('/admin/providers', authenticate, authorize('admin'), asyncHandler(getAdminProviders));
apiRouter.patch(
  '/admin/providers/:id/review',
  authenticate,
  authorize('admin'),
  asyncHandler(reviewProviderApplication)
);
apiRouter.get('/admin/bookings', authenticate, authorize('admin'), asyncHandler(getAdminBookings));
apiRouter.get('/admin/reviews', authenticate, authorize('admin'), asyncHandler(getAdminReviews));
apiRouter.delete('/admin/reviews/:id', authenticate, authorize('admin'), asyncHandler(deleteAdminReview));

apiRouter.use((_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});
