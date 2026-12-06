import crypto from 'crypto';
import mongoose from 'mongoose';
import { isMongoConnected } from '../config/db.ts';
import {
  BookingModel,
  NotificationModel,
  PaymentReceiptModel,
  ProviderProfileModel,
  ReviewModel,
  UserModel,
  WalletTransactionModel,
  type BookingStatus,
  type IBooking,
  type INotification,
  type IPaymentReceipt,
  type IProviderProfile,
  type IReview,
  type IStatusHistoryEntry,
  type IUser,
  type IWalletTransaction,
  type UserRole,
  type VerificationStatus,
} from '../models/schemas.ts';
import { formatReceiptNumber, formatTrackingNumber } from './constants.ts';

interface MemoryDatabase {
  users: IUser[];
  providers: IProviderProfile[];
  bookings: IBooking[];
  notifications: INotification[];
  receipts: IPaymentReceipt[];
  transactions: IWalletTransaction[];
  reviews: IReview[];
  bookingSeq: number;
  receiptSeq: number;
}

function nowIso(offsetMinutes = 0): string {
  return new Date(Date.now() + offsetMinutes * 60_000).toISOString();
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function createSeededMemoryDb(): MemoryDatabase {
  const demoCustomerId = 'usr_demo_customer';
  const demoProvider1Id = 'usr_demo_provider_1';
  const provider2Id = 'usr_provider_2';
  const provider3Id = 'usr_provider_3';
  const pendingProviderId = 'usr_provider_pending';

  const users: IUser[] = [
    {
      _id: demoCustomerId,
      name: 'Zainab Tariq',
      email: 'demo.customer@sahulat.local',
      passwordHash: '', // Demo session login only; standard signup sets bcrypt hash
      role: 'customer',
      phone: '0300-5550101',
      area: 'Gulberg',
      walletBalance: 18500,
      isDemo: true,
      createdAt: nowIso(-2880),
    },
    {
      _id: demoProvider1Id,
      name: 'Tariq Mahmood',
      email: 'demo.provider@sahulat.local',
      passwordHash: '',
      role: 'provider',
      phone: '0321-5550192',
      area: 'Gulberg',
      walletBalance: 6400,
      isDemo: true,
      createdAt: nowIso(-4320),
    },
    {
      _id: provider2Id,
      name: 'Usman Raza',
      email: 'usman.electrical@sahulat.local',
      passwordHash: '',
      role: 'provider',
      phone: '0333-5550148',
      area: 'DHA',
      walletBalance: 9200,
      isDemo: true,
      createdAt: nowIso(-4100),
    },
    {
      _id: provider3Id,
      name: 'Bilal Ahmed',
      email: 'bilal.plumbing@sahulat.local',
      passwordHash: '',
      role: 'provider',
      phone: '0345-5550174',
      area: 'Model Town',
      walletBalance: 4800,
      isDemo: true,
      createdAt: nowIso(-3900),
    },
    {
      _id: pendingProviderId,
      name: 'Ayesha Siddiqui',
      email: 'ayesha.appliances@sahulat.local',
      passwordHash: '',
      role: 'provider',
      phone: '0312-5550188',
      area: 'Johar Town',
      walletBalance: 0,
      isDemo: true,
      createdAt: nowIso(-600),
    },
  ];

  const providers: IProviderProfile[] = [
    {
      _id: 'prv_1',
      userId: demoProvider1Id,
      fullName: 'Tariq Mahmood',
      category: 'AC & HVAC',
      area: 'Gulberg',
      experienceYears: 9,
      baseRate: 2500,
      bio: 'Inverter split AC installation, gas refilling, and preventive seasonal servicing across Gulberg and Model Town.',
      avatarUrl: '/src/assets/images/sahulat_provider_portrait_1796536436301.jpg',
      verificationStatus: 'verified',
      documents: [
        {
          label: 'National ID (CNIC)',
          url: '/src/assets/images/sahulat_craft_tools_1796536436289.jpg',
          publicId: 'seed_doc_1',
          mimeType: 'image/jpeg',
          originalName: 'cnic_verified_sample.jpg',
          uploadedAt: nowIso(-4200),
        },
      ],
      reviewNote: 'Trade certification and identity verified.',
      reviewedBy: 'System Seed',
      reviewedAt: nowIso(-4100),
      rating: 4.9,
      completedJobs: 42,
      createdAt: nowIso(-4300),
      updatedAt: nowIso(-4100),
    },
    {
      _id: 'prv_2',
      userId: provider2Id,
      fullName: 'Usman Raza',
      category: 'Electrical',
      area: 'DHA',
      experienceYears: 7,
      baseRate: 1800,
      bio: 'Licensed residential electrician for distribution boards, UPS/inverter wiring, and short-circuit diagnostics.',
      verificationStatus: 'verified',
      documents: [
        {
          label: 'Electrician License',
          url: '/src/assets/images/sahulat_craft_tools_1796536436289.jpg',
          publicId: 'seed_doc_2',
          mimeType: 'image/jpeg',
          originalName: 'electrician_license_sample.jpg',
          uploadedAt: nowIso(-4000),
        },
      ],
      reviewNote: 'Verified electrical diploma.',
      reviewedBy: 'System Seed',
      reviewedAt: nowIso(-3950),
      rating: 4.8,
      completedJobs: 31,
      createdAt: nowIso(-4100),
      updatedAt: nowIso(-3950),
    },
    {
      _id: 'prv_3',
      userId: provider3Id,
      fullName: 'Bilal Ahmed',
      category: 'Plumbing',
      area: 'Model Town',
      experienceYears: 11,
      baseRate: 1600,
      bio: 'Leak detection, PPR piping, water pump repairs, and sanitary fixture replacements with warranty.',
      verificationStatus: 'verified',
      documents: [
        {
          label: 'National ID (CNIC)',
          url: '/src/assets/images/sahulat_craft_tools_1796536436289.jpg',
          publicId: 'seed_doc_3',
          mimeType: 'image/jpeg',
          originalName: 'cnic_plumbing_sample.jpg',
          uploadedAt: nowIso(-3800),
        },
      ],
      reviewNote: 'Identity and background check cleared.',
      reviewedBy: 'System Seed',
      reviewedAt: nowIso(-3750),
      rating: 4.9,
      completedJobs: 58,
      createdAt: nowIso(-3900),
      updatedAt: nowIso(-3750),
    },
    {
      _id: 'prv_pending',
      userId: pendingProviderId,
      fullName: 'Ayesha Siddiqui',
      category: 'Appliance Repair',
      area: 'Johar Town',
      experienceYears: 5,
      baseRate: 2000,
      bio: 'Automatic washing machine PCB repair, microwave diagnostics, and refrigerator compressor testing.',
      verificationStatus: 'pending',
      documents: [
        {
          label: 'National ID & Trade Certificate',
          url: '/src/assets/images/sahulat_craft_tools_1796536436289.jpg',
          publicId: 'seed_doc_pending',
          mimeType: 'image/jpeg',
          originalName: 'appliance_certificate_sample.jpg',
          uploadedAt: nowIso(-580),
        },
      ],
      reviewNote: '',
      rating: 4.7,
      completedJobs: 0,
      createdAt: nowIso(-600),
      updatedAt: nowIso(-580),
    },
  ];

  const bookings: IBooking[] = [
    {
      _id: 'bkg_1',
      trackingNumber: 'SH-2026-0001',
      customerId: demoCustomerId,
      customerName: 'Zainab Tariq',
      providerId: demoProvider1Id,
      providerName: 'Tariq Mahmood',
      category: 'AC & HVAC',
      area: 'Gulberg',
      address: 'House 18-B, Main Boulevard, Gulberg III',
      scheduledFor: nowIso(-1440),
      description: '1.5 Ton Inverter AC indoor coil deep cleaning and drainage flush.',
      estimatedAmount: 2500,
      status: 'Completed',
      paymentStatus: 'Paid',
      paymentReceiptId: 'rcp_1',
      statusHistory: [
        {
          status: 'Requested',
          updatedBy: demoCustomerId,
          updatedByName: 'Zainab Tariq',
          updatedByRole: 'customer',
          note: 'Booking submitted for Gulberg III.',
          timestamp: nowIso(-1600),
        },
        {
          status: 'Accepted',
          updatedBy: demoProvider1Id,
          updatedByName: 'Tariq Mahmood',
          updatedByRole: 'provider',
          note: 'Job accepted by Tariq Mahmood.',
          timestamp: nowIso(-1550),
        },
        {
          status: 'On the way',
          updatedBy: demoProvider1Id,
          updatedByName: 'Tariq Mahmood',
          updatedByRole: 'provider',
          note: 'Technician en route with service kit.',
          timestamp: nowIso(-1500),
        },
        {
          status: 'In Progress',
          updatedBy: demoProvider1Id,
          updatedByName: 'Tariq Mahmood',
          updatedByRole: 'provider',
          note: 'Coil cleaning and pressure check underway.',
          timestamp: nowIso(-1470),
        },
        {
          status: 'Completed',
          updatedBy: demoProvider1Id,
          updatedByName: 'Tariq Mahmood',
          updatedByRole: 'provider',
          note: 'Completed and cooling temperature verified at 9°C.',
          timestamp: nowIso(-1420),
        },
      ],
      createdAt: nowIso(-1600),
      updatedAt: nowIso(-1420),
    },
    {
      _id: 'bkg_2',
      trackingNumber: 'SH-2026-0002',
      customerId: demoCustomerId,
      customerName: 'Zainab Tariq',
      providerId: demoProvider1Id,
      providerName: 'Tariq Mahmood',
      category: 'Electrical',
      area: 'Gulberg',
      address: 'Apartment 402, Liberty Residences, Gulberg II',
      scheduledFor: nowIso(120),
      description: 'UPS changeover breaker tripping when kitchen appliances turn on.',
      estimatedAmount: 1800,
      status: 'Accepted',
      paymentStatus: 'Unpaid',
      statusHistory: [
        {
          status: 'Requested',
          updatedBy: demoCustomerId,
          updatedByName: 'Zainab Tariq',
          updatedByRole: 'customer',
          note: 'Requested urgent electrical inspection.',
          timestamp: nowIso(-180),
        },
        {
          status: 'Accepted',
          updatedBy: demoProvider1Id,
          updatedByName: 'Tariq Mahmood',
          updatedByRole: 'provider',
          note: 'Scheduled for afternoon visit.',
          timestamp: nowIso(-110),
        },
      ],
      createdAt: nowIso(-180),
      updatedAt: nowIso(-110),
    },
    {
      _id: 'bkg_3',
      trackingNumber: 'SH-2026-0003',
      customerId: demoCustomerId,
      customerName: 'Zainab Tariq',
      category: 'Plumbing',
      area: 'DHA',
      address: 'Street 14, Sector Y, DHA Phase 3',
      scheduledFor: nowIso(240),
      description: 'Kitchen sink P-trap leaking underneath cabinet.',
      estimatedAmount: 1600,
      status: 'Requested',
      paymentStatus: 'Unpaid',
      statusHistory: [
        {
          status: 'Requested',
          updatedBy: demoCustomerId,
          updatedByName: 'Zainab Tariq',
          updatedByRole: 'customer',
          note: 'Open job request waiting for verified provider.',
          timestamp: nowIso(-45),
        },
      ],
      createdAt: nowIso(-45),
      updatedAt: nowIso(-45),
    },
  ];

  const receipts: IPaymentReceipt[] = [
    {
      _id: 'rcp_1',
      receiptNumber: 'RCP-2026-0001',
      bookingId: 'bkg_1',
      trackingNumber: 'SH-2026-0001',
      customerId: demoCustomerId,
      customerName: 'Zainab Tariq',
      providerId: demoProvider1Id,
      providerName: 'Tariq Mahmood',
      category: 'AC & HVAC',
      amount: 2500,
      currency: 'PKR',
      method: 'Sahulat Simulated Wallet',
      idempotencyKey: 'seed-payment-sh-2026-0001',
      status: 'Succeeded',
      simulated: true,
      createdAt: nowIso(-1410),
    },
  ];

  const transactions: IWalletTransaction[] = [
    {
      _id: 'txn_1',
      userId: demoCustomerId,
      type: 'credit',
      amount: 21000,
      balanceAfter: 21000,
      description: 'Initial Simulated Sahulat Wallet Allocation',
      referenceId: 'SEED-INIT',
      createdAt: nowIso(-2880),
    },
    {
      _id: 'txn_2',
      userId: demoCustomerId,
      type: 'debit',
      amount: 2500,
      balanceAfter: 18500,
      description: 'Simulated booking payment for SH-2026-0001',
      referenceId: 'RCP-2026-0001',
      idempotencyKey: 'seed-payment-sh-2026-0001',
      createdAt: nowIso(-1410),
    },
    {
      _id: 'txn_3',
      userId: demoProvider1Id,
      type: 'credit',
      amount: 2500,
      balanceAfter: 6400,
      description: 'Simulated service payout for SH-2026-0001',
      referenceId: 'RCP-2026-0001',
      createdAt: nowIso(-1410),
    },
  ];

  const notifications: INotification[] = [
    {
      _id: 'ntf_1',
      userId: demoCustomerId,
      role: 'customer',
      type: 'booking_status',
      title: 'Booking SH-2026-0002 Accepted',
      message: 'Tariq Mahmood accepted your Electrical inspection request in Gulberg.',
      relatedBookingId: 'bkg_2',
      trackingNumber: 'SH-2026-0002',
      isRead: false,
      createdAt: nowIso(-110),
    },
    {
      _id: 'ntf_2',
      userId: demoProvider1Id,
      role: 'provider',
      type: 'job_alert',
      title: 'New Job Request: SH-2026-0003',
      message: 'Plumbing job posted in DHA (Estimated PKR 1,600).',
      relatedBookingId: 'bkg_3',
      trackingNumber: 'SH-2026-0003',
      isRead: false,
      createdAt: nowIso(-45),
    },
  ];

  const reviews: IReview[] = [
    {
      _id: 'rev_1',
      bookingId: 'bkg_1',
      trackingNumber: 'SH-2026-0001',
      customerId: demoCustomerId,
      customerName: 'Zainab Tariq',
      providerId: demoProvider1Id,
      providerName: 'Tariq Mahmood',
      category: 'AC & HVAC',
      rating: 5,
      comment: 'Punctual arrival, thorough coil cleaning, and cooling restored immediately.',
      createdAt: nowIso(-1400),
      updatedAt: nowIso(-1400),
    },
  ];

  return {
    users,
    providers,
    bookings,
    notifications,
    receipts,
    transactions,
    reviews,
    bookingSeq: 3,
    receiptSeq: 1,
  };
}

const memoryDb: MemoryDatabase = createSeededMemoryDb();

function docToObject<T>(doc: unknown): T {
  if (!doc) return doc as T;
  const obj = typeof (doc as { toObject?: () => Record<string, unknown> }).toObject === 'function'
    ? (doc as { toObject: () => Record<string, unknown> }).toObject()
    : (doc as Record<string, unknown>);
  return {
    ...obj,
    _id: String(obj._id),
  } as T;
}

export const dbStore = {
  // ---- USERS ----
  async findUserByEmail(email: string): Promise<IUser | null> {
    const normalized = email.trim().toLowerCase();
    if (isMongoConnected()) {
      const doc = await UserModel.findOne({ email: normalized });
      return doc ? docToObject<IUser>(doc) : null;
    }
    const found = memoryDb.users.find((u) => u.email.toLowerCase() === normalized);
    return found ? clone(found) : null;
  },

  async findUserById(userId: string): Promise<IUser | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(userId)) return null;
      const doc = await UserModel.findById(userId);
      return doc ? docToObject<IUser>(doc) : null;
    }
    const found = memoryDb.users.find((u) => u._id === userId);
    return found ? clone(found) : null;
  },

  async countAdmins(): Promise<number> {
    if (isMongoConnected()) {
      return UserModel.countDocuments({ role: 'admin' });
    }
    return memoryDb.users.filter((u) => u.role === 'admin').length;
  },

  async createUser(input: Omit<IUser, '_id' | 'createdAt'>): Promise<IUser> {
    if (isMongoConnected()) {
      const created = await UserModel.create(input);
      return docToObject<IUser>(created);
    }
    const exists = memoryDb.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase());
    if (exists) {
      throw new Error('An account with this email already exists.');
    }
    const user: IUser = {
      ...input,
      _id: `usr_${crypto.randomUUID().slice(0, 8)}`,
      createdAt: nowIso(),
    };
    memoryDb.users.push(user);
    return clone(user);
  },

  async updateUserWalletBalance(userId: string, newBalance: number): Promise<IUser | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(userId)) return null;
      const doc = await UserModel.findByIdAndUpdate(
        userId,
        { $set: { walletBalance: newBalance } },
        { new: true }
      );
      return doc ? docToObject<IUser>(doc) : null;
    }
    const idx = memoryDb.users.findIndex((u) => u._id === userId);
    if (idx === -1) return null;
    memoryDb.users[idx].walletBalance = newBalance;
    return clone(memoryDb.users[idx]);
  },

  async listUsers(filters?: { role?: UserRole; search?: string }): Promise<IUser[]> {
    let users: IUser[];
    if (isMongoConnected()) {
      const query: Record<string, unknown> = {};
      if (filters?.role) query.role = filters.role;
      const docs = await UserModel.find(query).sort({ createdAt: -1 });
      users = docs.map((d) => docToObject<IUser>(d));
    } else {
      users = clone(memoryDb.users).filter((u) => {
        if (filters?.role && u.role !== filters.role) return false;
        return true;
      });
      users.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      users = users.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.area.toLowerCase().includes(q) ||
          u.phone.toLowerCase().includes(q)
      );
    }
    return users;
  },

  async updateUserActiveStatus(userId: string, isActive: boolean): Promise<IUser | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(userId)) return null;
      const doc = await UserModel.findByIdAndUpdate(
        userId,
        { $set: { isActive } },
        { new: true }
      );
      return doc ? docToObject<IUser>(doc) : null;
    }
    const idx = memoryDb.users.findIndex((u) => u._id === userId);
    if (idx === -1) return null;
    memoryDb.users[idx].isActive = isActive;
    return clone(memoryDb.users[idx]);
  },

  // ---- PROVIDER PROFILES ----
  async listProviders(filters?: {
    verificationStatus?: VerificationStatus;
    category?: string;
    area?: string;
    search?: string;
  }): Promise<IProviderProfile[]> {
    let items: IProviderProfile[];
    if (isMongoConnected()) {
      const query: Record<string, unknown> = {};
      if (filters?.verificationStatus) query.verificationStatus = filters.verificationStatus;
      if (filters?.category) query.category = filters.category;
      if (filters?.area) query.area = filters.area;
      const docs = await ProviderProfileModel.find(query).sort({ updatedAt: -1 });
      items = docs.map((d) => docToObject<IProviderProfile>(d));
    } else {
      items = clone(memoryDb.providers).filter((p) => {
        if (filters?.verificationStatus && p.verificationStatus !== filters.verificationStatus) return false;
        if (filters?.category && p.category !== filters.category) return false;
        if (filters?.area && p.area !== filters.area) return false;
        return true;
      });
      items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }

    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      items = items.filter(
        (p) =>
          p.fullName.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.area.toLowerCase().includes(q) ||
          p.bio.toLowerCase().includes(q)
      );
    }
    return items;
  },

  async findProviderByUserId(userId: string): Promise<IProviderProfile | null> {
    if (isMongoConnected()) {
      const doc = await ProviderProfileModel.findOne({ userId });
      return doc ? docToObject<IProviderProfile>(doc) : null;
    }
    const found = memoryDb.providers.find((p) => p.userId === userId);
    return found ? clone(found) : null;
  },

  async findProviderById(id: string): Promise<IProviderProfile | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await ProviderProfileModel.findById(id);
      return doc ? docToObject<IProviderProfile>(doc) : null;
    }
    const found = memoryDb.providers.find((p) => p._id === id);
    return found ? clone(found) : null;
  },

  async upsertProviderProfile(
    userId: string,
    payload: Omit<IProviderProfile, '_id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<IProviderProfile> {
    if (isMongoConnected()) {
      const doc = await ProviderProfileModel.findOneAndUpdate(
        { userId },
        { $set: { ...payload, userId } },
        { upsert: true, new: true }
      );
      return docToObject<IProviderProfile>(doc);
    }
    const idx = memoryDb.providers.findIndex((p) => p.userId === userId);
    const ts = nowIso();
    if (idx === -1) {
      const created: IProviderProfile = {
        ...payload,
        _id: `prv_${crypto.randomUUID().slice(0, 8)}`,
        userId,
        createdAt: ts,
        updatedAt: ts,
      };
      memoryDb.providers.push(created);
      return clone(created);
    }
    memoryDb.providers[idx] = {
      ...memoryDb.providers[idx],
      ...payload,
      updatedAt: ts,
    };
    return clone(memoryDb.providers[idx]);
  },

  async reviewProviderProfile(
    providerId: string,
    status: 'verified' | 'rejected',
    reviewNote: string,
    reviewedBy: string
  ): Promise<IProviderProfile | null> {
    const ts = nowIso();
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(providerId)) return null;
      const doc = await ProviderProfileModel.findByIdAndUpdate(
        providerId,
        {
          $set: {
            verificationStatus: status,
            reviewNote,
            reviewedBy,
            reviewedAt: ts,
          },
        },
        { new: true }
      );
      return doc ? docToObject<IProviderProfile>(doc) : null;
    }
    const idx = memoryDb.providers.findIndex((p) => p._id === providerId);
    if (idx === -1) return null;
    memoryDb.providers[idx] = {
      ...memoryDb.providers[idx],
      verificationStatus: status,
      reviewNote,
      reviewedBy,
      reviewedAt: ts,
      updatedAt: ts,
    };
    return clone(memoryDb.providers[idx]);
  },

  // ---- BOOKINGS ----
  async nextTrackingNumber(): Promise<string> {
    if (isMongoConnected()) {
      const latest = await BookingModel.findOne()
        .sort({ trackingNumber: -1 })
        .select('trackingNumber')
        .lean<{ trackingNumber?: string }>();
      let nextSeq = (await BookingModel.countDocuments()) + 1;
      if (latest?.trackingNumber) {
        const match = latest.trackingNumber.match(/-(\d+)$/);
        if (match) {
          nextSeq = Math.max(nextSeq, Number(match[1]) + 1);
        }
      }
      return formatTrackingNumber(nextSeq);
    }
    memoryDb.bookingSeq += 1;
    return formatTrackingNumber(memoryDb.bookingSeq);
  },

  async createBooking(
    input: Omit<IBooking, '_id' | 'createdAt' | 'updatedAt'>
  ): Promise<IBooking> {
    if (isMongoConnected()) {
      const created = await BookingModel.create(input);
      return docToObject<IBooking>(created);
    }
    const ts = nowIso();
    const booking: IBooking = {
      ...input,
      _id: `bkg_${crypto.randomUUID().slice(0, 8)}`,
      createdAt: ts,
      updatedAt: ts,
    };
    memoryDb.bookings.unshift(booking);
    return clone(booking);
  },

  async findBookingById(bookingId: string): Promise<IBooking | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(bookingId)) return null;
      const doc = await BookingModel.findById(bookingId);
      return doc ? docToObject<IBooking>(doc) : null;
    }
    const found = memoryDb.bookings.find((b) => b._id === bookingId);
    return found ? clone(found) : null;
  },

  async findBookingByTrackingNumber(trackingNumber: string): Promise<IBooking | null> {
    const normalized = trackingNumber.trim().toUpperCase();
    if (isMongoConnected()) {
      const doc = await BookingModel.findOne({ trackingNumber: normalized });
      return doc ? docToObject<IBooking>(doc) : null;
    }
    const found = memoryDb.bookings.find(
      (b) => b.trackingNumber.toUpperCase() === normalized
    );
    return found ? clone(found) : null;
  },

  async listBookings(filters?: {
    customerId?: string;
    providerId?: string;
    status?: BookingStatus;
    category?: string;
    area?: string;
    since?: string;
    search?: string;
    onlyOpenJobs?: boolean;
  }): Promise<IBooking[]> {
    let items: IBooking[];
    if (isMongoConnected()) {
      const query: Record<string, unknown> = {};
      if (filters?.customerId) query.customerId = filters.customerId;
      if (filters?.providerId) query.providerId = filters.providerId;
      if (filters?.status) query.status = filters.status;
      if (filters?.category) query.category = filters.category;
      if (filters?.area) query.area = filters.area;
      if (filters?.onlyOpenJobs) {
        query.status = 'Requested';
        query.$or = [{ providerId: { $exists: false } }, { providerId: null }, { providerId: '' }];
      }
      if (filters?.since) {
        query.updatedAt = { $gt: new Date(filters.since) };
      }
      const docs = await BookingModel.find(query).sort({ createdAt: -1 });
      items = docs.map((d) => docToObject<IBooking>(d));
    } else {
      items = clone(memoryDb.bookings).filter((b) => {
        if (filters?.customerId && b.customerId !== filters.customerId) return false;
        if (filters?.providerId && b.providerId !== filters.providerId) return false;
        if (filters?.status && b.status !== filters.status) return false;
        if (filters?.category && b.category !== filters.category) return false;
        if (filters?.area && b.area !== filters.area) return false;
        if (filters?.onlyOpenJobs && (b.status !== 'Requested' || b.providerId)) return false;
        if (filters?.since && b.updatedAt <= filters.since) return false;
        return true;
      });
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      items = items.filter(
        (b) =>
          b.trackingNumber.toLowerCase().includes(q) ||
          b.customerName.toLowerCase().includes(q) ||
          (b.providerName || '').toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q) ||
          b.area.toLowerCase().includes(q) ||
          b.description.toLowerCase().includes(q)
      );
    }
    return items;
  },

  async appendBookingStatus(
    bookingId: string,
    nextStatus: BookingStatus,
    entry: IStatusHistoryEntry,
    assignProvider?: { providerId: string; providerName: string }
  ): Promise<IBooking | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(bookingId)) return null;
      const update: Record<string, unknown> = {
        $set: {
          status: nextStatus,
          ...(assignProvider ? assignProvider : {}),
        },
        $push: { statusHistory: entry },
      };
      const doc = await BookingModel.findByIdAndUpdate(bookingId, update, { new: true });
      if (nextStatus === 'Completed' && doc?.providerId) {
        await ProviderProfileModel.findOneAndUpdate(
          { userId: doc.providerId },
          { $inc: { completedJobs: 1 } }
        );
      }
      return doc ? docToObject<IBooking>(doc) : null;
    }

    const idx = memoryDb.bookings.findIndex((b) => b._id === bookingId);
    if (idx === -1) return null;
    const current = memoryDb.bookings[idx];
    const updated: IBooking = {
      ...current,
      status: nextStatus,
      providerId: assignProvider ? assignProvider.providerId : current.providerId,
      providerName: assignProvider ? assignProvider.providerName : current.providerName,
      // Append-only status history: never edit or remove previous entries
      statusHistory: [...current.statusHistory, entry],
      updatedAt: nowIso(),
    };
    memoryDb.bookings[idx] = updated;

    if (nextStatus === 'Completed' && updated.providerId) {
      const prvIdx = memoryDb.providers.findIndex((p) => p.userId === updated.providerId);
      if (prvIdx !== -1) {
        memoryDb.providers[prvIdx].completedJobs += 1;
      }
    }
    return clone(updated);
  },

  async markBookingPaid(bookingId: string, paymentReceiptId: string): Promise<IBooking | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(bookingId)) return null;
      const doc = await BookingModel.findByIdAndUpdate(
        bookingId,
        { $set: { paymentStatus: 'Paid', paymentReceiptId } },
        { new: true }
      );
      return doc ? docToObject<IBooking>(doc) : null;
    }
    const idx = memoryDb.bookings.findIndex((b) => b._id === bookingId);
    if (idx === -1) return null;
    memoryDb.bookings[idx] = {
      ...memoryDb.bookings[idx],
      paymentStatus: 'Paid',
      paymentReceiptId,
      updatedAt: nowIso(),
    };
    return clone(memoryDb.bookings[idx]);
  },

  // ---- NOTIFICATIONS ----
  async createNotification(
    input: Omit<INotification, '_id' | 'isRead' | 'createdAt'>
  ): Promise<INotification> {
    if (isMongoConnected()) {
      const doc = await NotificationModel.create({ ...input, isRead: false });
      return docToObject<INotification>(doc);
    }
    const item: INotification = {
      ...input,
      _id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
      isRead: false,
      createdAt: nowIso(),
    };
    memoryDb.notifications.unshift(item);
    return clone(item);
  },

  async listNotifications(
    userId: string,
    since?: string
  ): Promise<{ notifications: INotification[]; unreadCount: number }> {
    if (isMongoConnected()) {
      const query: Record<string, unknown> = { userId };
      if (since) query.createdAt = { $gt: new Date(since) };
      const [docs, unreadCount] = await Promise.all([
        NotificationModel.find(query).sort({ createdAt: -1 }).limit(50),
        NotificationModel.countDocuments({ userId, isRead: false }),
      ]);
      return {
        notifications: docs.map((d) => docToObject<INotification>(d)),
        unreadCount,
      };
    }

    const userNotes = memoryDb.notifications.filter((n) => n.userId === userId);
    const unreadCount = userNotes.filter((n) => !n.isRead).length;
    const filtered = since ? userNotes.filter((n) => n.createdAt > since) : userNotes;
    return {
      notifications: clone(filtered).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50),
      unreadCount,
    };
  },

  async markNotificationRead(userId: string, notificationId: string): Promise<INotification | null> {
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(notificationId)) return null;
      const doc = await NotificationModel.findOneAndUpdate(
        { _id: notificationId, userId },
        { $set: { isRead: true } },
        { new: true }
      );
      return doc ? docToObject<INotification>(doc) : null;
    }
    const idx = memoryDb.notifications.findIndex(
      (n) => n._id === notificationId && n.userId === userId
    );
    if (idx === -1) return null;
    memoryDb.notifications[idx].isRead = true;
    return clone(memoryDb.notifications[idx]);
  },

  async markAllNotificationsRead(userId: string): Promise<void> {
    if (isMongoConnected()) {
      await NotificationModel.updateMany({ userId, isRead: false }, { $set: { isRead: true } });
      return;
    }
    for (const note of memoryDb.notifications) {
      if (note.userId === userId) note.isRead = true;
    }
  },

  // ---- WALLET & PAYMENT RECEIPTS ----
  async findReceiptByIdempotencyKey(
    customerId: string,
    idempotencyKey: string
  ): Promise<IPaymentReceipt | null> {
    if (isMongoConnected()) {
      const doc = await PaymentReceiptModel.findOne({ customerId, idempotencyKey });
      return doc ? docToObject<IPaymentReceipt>(doc) : null;
    }
    const found = memoryDb.receipts.find(
      (r) => r.customerId === customerId && r.idempotencyKey === idempotencyKey
    );
    return found ? clone(found) : null;
  },

  async nextReceiptNumber(): Promise<string> {
    if (isMongoConnected()) {
      const latest = await PaymentReceiptModel.findOne()
        .sort({ receiptNumber: -1 })
        .select('receiptNumber')
        .lean<{ receiptNumber?: string }>();
      let nextSeq = (await PaymentReceiptModel.countDocuments()) + 1;
      if (latest?.receiptNumber) {
        const match = latest.receiptNumber.match(/-(\d+)$/);
        if (match) {
          nextSeq = Math.max(nextSeq, Number(match[1]) + 1);
        }
      }
      return formatReceiptNumber(nextSeq);
    }
    memoryDb.receiptSeq += 1;
    return formatReceiptNumber(memoryDb.receiptSeq);
  },

  async createPaymentReceipt(
    input: Omit<IPaymentReceipt, '_id' | 'createdAt'>
  ): Promise<IPaymentReceipt> {
    if (isMongoConnected()) {
      const doc = await PaymentReceiptModel.create(input);
      return docToObject<IPaymentReceipt>(doc);
    }
    const receipt: IPaymentReceipt = {
      ...input,
      _id: `rcp_${crypto.randomUUID().slice(0, 8)}`,
      createdAt: nowIso(),
    };
    memoryDb.receipts.unshift(receipt);
    return clone(receipt);
  },

  async createWalletTransaction(
    input: Omit<IWalletTransaction, '_id' | 'createdAt'>
  ): Promise<IWalletTransaction> {
    if (isMongoConnected()) {
      const doc = await WalletTransactionModel.create(input);
      return docToObject<IWalletTransaction>(doc);
    }
    const txn: IWalletTransaction = {
      ...input,
      _id: `txn_${crypto.randomUUID().slice(0, 8)}`,
      createdAt: nowIso(),
    };
    memoryDb.transactions.unshift(txn);
    return clone(txn);
  },

  async getWalletOverview(userId: string, role: UserRole): Promise<{
    balance: number;
    transactions: IWalletTransaction[];
    receipts: IPaymentReceipt[];
  }> {
    const user = await this.findUserById(userId);
    const balance = user?.walletBalance ?? 0;

    if (isMongoConnected()) {
      const receiptFilter =
        role === 'provider'
          ? { providerId: userId }
          : role === 'admin'
            ? {}
            : { customerId: userId };
      const [txnDocs, rcpDocs] = await Promise.all([
        WalletTransactionModel.find({ userId }).sort({ createdAt: -1 }).limit(30),
        PaymentReceiptModel.find(receiptFilter).sort({ createdAt: -1 }).limit(30),
      ]);
      return {
        balance,
        transactions: txnDocs.map((d) => docToObject<IWalletTransaction>(d)),
        receipts: rcpDocs.map((d) => docToObject<IPaymentReceipt>(d)),
      };
    }

    const transactions = clone(
      memoryDb.transactions.filter((t) => t.userId === userId)
    ).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const receipts = clone(
      memoryDb.receipts.filter((r) => {
        if (role === 'admin') return true;
        if (role === 'provider') return r.providerId === userId;
        return r.customerId === userId;
      })
    ).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return { balance, transactions, receipts };
  },

  async listAllReceipts(): Promise<IPaymentReceipt[]> {
    if (isMongoConnected()) {
      const docs = await PaymentReceiptModel.find().sort({ createdAt: -1 });
      return docs.map((d) => docToObject<IPaymentReceipt>(d));
    }
    return clone(memoryDb.receipts);
  },

  // ---- REVIEWS ----
  async findReviewByBookingId(bookingId: string): Promise<IReview | null> {
    if (isMongoConnected()) {
      const doc = await ReviewModel.findOne({ bookingId });
      return doc ? docToObject<IReview>(doc) : null;
    }
    const found = memoryDb.reviews.find((r) => r.bookingId === bookingId);
    return found ? clone(found) : null;
  },

  async listReviews(filters?: { providerId?: string; customerId?: string }): Promise<IReview[]> {
    if (isMongoConnected()) {
      const query: Record<string, unknown> = {};
      if (filters?.providerId) query.providerId = filters.providerId;
      if (filters?.customerId) query.customerId = filters.customerId;
      const docs = await ReviewModel.find(query).sort({ createdAt: -1 });
      return docs.map((d) => docToObject<IReview>(d));
    }
    return clone(memoryDb.reviews)
      .filter((r) => {
        if (filters?.providerId && r.providerId !== filters.providerId) return false;
        if (filters?.customerId && r.customerId !== filters.customerId) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async createReview(
    input: Omit<IReview, '_id' | 'createdAt' | 'updatedAt'>
  ): Promise<IReview> {
    let created: IReview;
    if (isMongoConnected()) {
      const doc = await ReviewModel.create(input);
      created = docToObject<IReview>(doc);
    } else {
      const ts = nowIso();
      created = {
        ...input,
        _id: `rev_${crypto.randomUUID().slice(0, 8)}`,
        createdAt: ts,
        updatedAt: ts,
      };
      memoryDb.reviews.unshift(created);
    }

    if (created.providerId) {
      await this.recalculateProviderRating(created.providerId);
    }
    return created;
  },

  async deleteReview(reviewId: string): Promise<IReview | null> {
    let removed: IReview | null = null;
    if (isMongoConnected()) {
      if (!mongoose.isValidObjectId(reviewId)) return null;
      const doc = await ReviewModel.findByIdAndDelete(reviewId);
      removed = doc ? docToObject<IReview>(doc) : null;
    } else {
      const idx = memoryDb.reviews.findIndex((r) => r._id === reviewId);
      if (idx !== -1) {
        removed = memoryDb.reviews.splice(idx, 1)[0];
      }
    }
    if (removed?.providerId) {
      await this.recalculateProviderRating(removed.providerId);
    }
    return removed ? clone(removed) : null;
  },

  async recalculateProviderRating(providerUserId: string): Promise<void> {
    const providerReviews = await this.listReviews({ providerId: providerUserId });
    const avg =
      providerReviews.length > 0
        ? Math.round(
            (providerReviews.reduce((sum, r) => sum + r.rating, 0) / providerReviews.length) * 10
          ) / 10
        : 4.8;

    if (isMongoConnected()) {
      await ProviderProfileModel.findOneAndUpdate(
        { userId: providerUserId },
        { $set: { rating: avg } }
      );
      return;
    }
    const prvIdx = memoryDb.providers.findIndex((p) => p.userId === providerUserId);
    if (prvIdx !== -1) {
      memoryDb.providers[prvIdx].rating = avg;
    }
  },
};
