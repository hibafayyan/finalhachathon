import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import type { Request, Response } from 'express';
import { isMongoConnected } from '../config/db.ts';
import { env } from '../config/env.ts';
import { signToken, type AuthenticatedRequest } from '../middleware/auth.ts';
import type { UserRole } from '../models/schemas.ts';
import { SERVICE_AREAS } from '../utils/constants.ts';
import { dbStore } from '../utils/dataStore.ts';

// Hash both values with SHA-256 before timingSafeEqual so length never leaks via timing
function timingSafeMatch(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function sanitizeUser(user: {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  area?: string;
  walletBalance?: number;
}) {
  const resolvedRole: UserRole = ['customer', 'provider', 'admin'].includes(user.role)
    ? user.role
    : 'customer';
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: resolvedRole,
    phone: user.phone ?? '',
    area: user.area ?? 'Gulberg',
    walletBalance: typeof user.walletBalance === 'number' ? user.walletBalance : 0,
  };
}

export async function getBootstrapStatus(_req: Request, res: Response): Promise<void> {
  try {
    const adminCount = await dbStore.countAdmins();
    res.json({
      adminClaimed: adminCount > 0,
      inviteCodeConfigured: Boolean(env.adminInviteCode),
      databaseMode: isMongoConnected() ? 'mongodb' : 'in-memory-preview',
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unable to check server status.',
    });
  }
}

export async function bootstrapAdmin(req: Request, res: Response): Promise<void> {
  try {
    if (env.adminInviteCode) {
      res.status(403).json({
        error: 'An Admin Invite Code is configured on the server. Use Admin Signup with the invite code.',
      });
      return;
    }

    const adminCount = await dbStore.countAdmins();
    if (adminCount > 0) {
      res.status(403).json({
        error: 'First-run Admin account has already been claimed.',
      });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2 || !email.includes('@') || password.length < 6) {
      res.status(400).json({
        error: 'Provide a valid name, email address, and a password of at least 6 characters.',
      });
      return;
    }

    const existing = await dbStore.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const adminUser = await dbStore.createUser({
      name,
      email,
      passwordHash,
      role: 'admin',
      phone: '',
      area: 'Gulberg',
      walletBalance: 0,
    });

    const token = signToken({
      userId: adminUser._id,
      role: adminUser.role,
      email: adminUser.email,
      name: adminUser.name,
    });

    res.status(201).json({
      token,
      user: sanitizeUser(adminUser),
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unable to complete admin setup.',
    });
  }
}

// Ordinary signup: strictly restricted to 'customer' or 'provider'
export async function register(req: Request, res: Response): Promise<void> {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = req.body?.role as UserRole;
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const area = typeof req.body?.area === 'string' && SERVICE_AREAS.includes(req.body.area)
      ? req.body.area
      : 'Gulberg';

    if (role === 'admin') {
      res.status(400).json({
        error: 'Admin accounts cannot be created through standard signup. Use Admin Signup with a valid invite code.',
      });
      return;
    }

    if (name.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (role !== 'customer' && role !== 'provider') {
      res.status(400).json({ error: 'Role must be customer or provider.' });
      return;
    }

    const existing = await dbStore.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const startingBalance = role === 'customer' ? 15000 : 0;

    const user = await dbStore.createUser({
      name,
      email,
      passwordHash,
      role,
      phone,
      area,
      walletBalance: startingBalance,
    });

    if (role === 'customer') {
      await dbStore.createWalletTransaction({
        userId: user._id,
        type: 'credit',
        amount: startingBalance,
        balanceAfter: startingBalance,
        description: 'Welcome Simulated Sahulat Wallet Allocation',
        referenceId: 'WELCOME-SIM',
      });
    }

    const token = signToken({
      userId: user._id,
      role: user.role,
      email: user.email,
      name: user.name,
    });

    res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Registration failed.',
    });
  }
}

// Dedicated Admin Signup validated strictly against server ADMIN_INVITE_CODE
export async function adminSignup(req: Request, res: Response): Promise<void> {
  try {
    if (!env.adminInviteCode) {
      res.status(400).json({
        error: 'Admin signup is disabled because ADMIN_INVITE_CODE is not configured on the server.',
      });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const inviteCode = typeof req.body?.inviteCode === 'string' ? req.body.inviteCode.trim() : '';

    if (name.length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (!inviteCode) {
      res.status(400).json({ error: 'Admin invite code is required.' });
      return;
    }

    if (!timingSafeMatch(inviteCode, env.adminInviteCode)) {
      res.status(401).json({ error: 'Invalid admin invite code.' });
      return;
    }

    const existing = await dbStore.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const adminUser = await dbStore.createUser({
      name,
      email,
      passwordHash,
      role: 'admin',
      phone: '',
      area: 'Gulberg',
      walletBalance: 0,
    });

    const token = signToken({
      userId: adminUser._id,
      role: adminUser.role,
      email: adminUser.email,
      name: adminUser.name,
    });

    res.status(201).json({
      token,
      user: sanitizeUser(adminUser),
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Admin signup failed.',
    });
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = await dbStore.findUserByEmail(email);
    if (!user || !user.passwordHash) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (user.isActive === false) {
      res.status(401).json({ error: 'This account has been suspended by an administrator.' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken({
      userId: user._id,
      role: user.role,
      email: user.email,
      name: user.name,
    });

    res.json({
      token,
      user: sanitizeUser(user),
    });
  } catch {
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
}

// Dedicated Admin Login verifying both credentials and admin role
export async function adminLogin(req: Request, res: Response): Promise<void> {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Admin email and password are required.' });
      return;
    }

    const user = await dbStore.findUserByEmail(email);
    if (!user || !user.passwordHash) {
      res.status(401).json({ error: 'Invalid admin email or password.' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid admin email or password.' });
      return;
    }

    if (user.role !== 'admin') {
      res.status(401).json({ error: 'Access denied. This account does not have Admin privileges.' });
      return;
    }

    const token = signToken({
      userId: user._id,
      role: user.role,
      email: user.email,
      name: user.name,
    });

    res.json({
      token,
      user: sanitizeUser(user),
    });
  } catch {
    res.status(500).json({ error: 'Unable to sign in as admin right now.' });
  }
}

// Scoped demo session helper for Customer & Provider testing (never issues Admin tokens)
export async function createDemoSession(req: Request, res: Response): Promise<void> {
  try {
    if (env.nodeEnv === 'production' && isMongoConnected()) {
      res.status(403).json({ error: 'Demo quick-login is disabled in production database mode.' });
      return;
    }

    const role = req.body?.role;
    if (role !== 'customer' && role !== 'provider') {
      res.status(400).json({ error: 'Demo session is available only for customer or provider roles.' });
      return;
    }

    const demoEmail =
      role === 'customer' ? 'demo.customer@sahulat.local' : 'demo.provider@sahulat.local';

    let user = await dbStore.findUserByEmail(demoEmail);
    if (!user) {
      // Non-bcrypt sentinel value satisfies Mongoose required string validation while blocking password login
      user = await dbStore.createUser({
        name: role === 'customer' ? 'Zainab Tariq' : 'Tariq Mahmood',
        email: demoEmail,
        passwordHash: '!demo-session-only!',
        role,
        phone: role === 'customer' ? '0300-5550101' : '0321-5550192',
        area: 'Gulberg',
        walletBalance: role === 'customer' ? 15000 : 0,
        isDemo: true,
      });
    }

    if (role === 'provider') {
      const existingProfile = await dbStore.findProviderByUserId(user._id);
      if (!existingProfile) {
        await dbStore.upsertProviderProfile(user._id, {
          fullName: user.name,
          category: 'AC & HVAC',
          area: user.area || 'Gulberg',
          experienceYears: 9,
          baseRate: 2500,
          bio: 'Inverter split AC installation, gas refilling, and preventive seasonal servicing across Gulberg and Model Town.',
          avatarUrl: '/src/assets/images/sahulat_provider_portrait_1796536436301.jpg',
          verificationStatus: 'verified',
          documents: [
            {
              label: 'National ID (CNIC)',
              url: '/src/assets/images/sahulat_craft_tools_1796536436289.jpg',
              publicId: 'demo_seed_doc',
              mimeType: 'image/jpeg',
              originalName: 'cnic_verified_sample.jpg',
              uploadedAt: new Date().toISOString(),
            },
          ],
          reviewNote: 'Demo verified provider profile.',
          reviewedBy: 'System',
          reviewedAt: new Date().toISOString(),
          rating: 4.9,
          completedJobs: 0,
        });
      }
    }

    const token = signToken({
      userId: user._id,
      role: user.role,
      email: user.email,
      name: user.name,
    });

    res.json({
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unable to start demo session right now.',
    });
  }
}

export async function getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    const user = await dbStore.findUserById(req.user.userId);
    if (!user) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unable to fetch user profile.',
    });
  }
}
