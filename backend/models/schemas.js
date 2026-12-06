import mongoose, { Schema } from 'mongoose';

// Mongoose Schemas (used when MONGODB_URI is configured)
const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer', 'provider', 'admin'], required: true },
    phone: { type: String, default: '' },
    area: { type: String, default: 'Gulberg' },
    walletBalance: { type: Number, default: 15000, min: 0 },
    isDemo: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const ProviderProfileSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, required: true, trim: true },
    category: { type: String, required: true },
    area: { type: String, required: true },
    experienceYears: { type: Number, default: 1, min: 0 },
    baseRate: { type: Number, default: 1500, min: 100 },
    bio: { type: String, default: '' },
    avatarUrl: { type: String, default: '' },
    verificationStatus: {
      type: String,
      enum: ['unsubmitted', 'pending', 'verified', 'rejected'],
      default: 'pending',
    },
    documents: [
      {
        label: String,
        url: String,
        publicId: String,
        mimeType: String,
        originalName: String,
        uploadedAt: String,
      },
    ],
    reviewNote: { type: String, default: '' },
    reviewedBy: { type: String },
    reviewedAt: { type: String },
    rating: { type: Number, default: 4.8 },
    completedJobs: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const StatusHistoryEntrySchema = new Schema(
  {
    status: {
      type: String,
      enum: ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled'],
      required: true,
    },
    updatedBy: { type: String, required: true },
    updatedByName: { type: String, required: true },
    updatedByRole: { type: String, enum: ['customer', 'provider', 'admin'], required: true },
    note: { type: String, default: '' },
    timestamp: { type: String, required: true },
  },
  { _id: false }
);

const BookingSchema = new Schema(
  {
    trackingNumber: { type: String, required: true, unique: true, index: true },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    providerId: { type: String, index: true },
    providerName: { type: String },
    category: { type: String, required: true, index: true },
    area: { type: String, required: true, index: true },
    address: { type: String, required: true },
    scheduledFor: { type: String, required: true },
    description: { type: String, required: true },
    estimatedAmount: { type: Number, required: true, min: 100 },
    status: {
      type: String,
      enum: ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled'],
      default: 'Requested',
      index: true,
    },
    paymentStatus: { type: String, enum: ['Unpaid', 'Paid'], default: 'Unpaid' },
    paymentReceiptId: { type: String },
    statusHistory: { type: [StatusHistoryEntrySchema], required: true },
  },
  { timestamps: true }
);

const NotificationSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    role: { type: String, enum: ['customer', 'provider', 'admin'], required: true },
    type: { type: String, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    relatedBookingId: { type: String },
    trackingNumber: { type: String },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

const PaymentReceiptSchema = new Schema(
  {
    receiptNumber: { type: String, required: true, unique: true },
    bookingId: { type: String, required: true, index: true },
    trackingNumber: { type: String, required: true },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    providerId: { type: String },
    providerName: { type: String, required: true },
    category: { type: String, required: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'PKR' },
    method: { type: String, default: 'Sahulat Simulated Wallet' },
    idempotencyKey: { type: String, required: true },
    status: { type: String, default: 'Succeeded' },
    simulated: { type: Boolean, default: true },
  },
  { timestamps: true }
);
PaymentReceiptSchema.index({ customerId: 1, idempotencyKey: 1 }, { unique: true });

const WalletTransactionSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    type: { type: String, enum: ['credit', 'debit'], required: true },
    amount: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    description: { type: String, required: true },
    referenceId: { type: String, required: true },
    idempotencyKey: { type: String },
  },
  { timestamps: true }
);

const ReviewSchema = new Schema(
  {
    bookingId: { type: String, required: true, unique: true, index: true },
    trackingNumber: { type: String, required: true, index: true },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    providerId: { type: String, index: true },
    providerName: { type: String },
    category: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const ProviderProfileModel =
  mongoose.models.ProviderProfile || mongoose.model('ProviderProfile', ProviderProfileSchema);
export const BookingModel = mongoose.models.Booking || mongoose.model('Booking', BookingSchema);
export const NotificationModel =
  mongoose.models.Notification || mongoose.model('Notification', NotificationSchema);
export const PaymentReceiptModel =
  mongoose.models.PaymentReceipt || mongoose.model('PaymentReceipt', PaymentReceiptSchema);
export const WalletTransactionModel =
  mongoose.models.WalletTransaction || mongoose.model('WalletTransaction', WalletTransactionSchema);
export const ReviewModel = mongoose.models.Review || mongoose.model('Review', ReviewSchema);
