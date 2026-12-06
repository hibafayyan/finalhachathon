import mongoose from 'mongoose';
import { env } from './env.js';

let mongoConnected = false;
let listenersAttached = false;
let inFlightConnectPromise = null;
let lastFailedConnectAt = 0;

function attachConnectionListeners() {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('connected', () => {
    mongoConnected = true;
  });

  mongoose.connection.on('reconnected', () => {
    mongoConnected = true;
    console.log('MongoDB connection re-established.');
  });

  mongoose.connection.on('disconnected', () => {
    mongoConnected = false;
    console.warn('MongoDB connection disconnected.');
  });

  mongoose.connection.on('error', (err) => {
    mongoConnected = mongoose.connection.readyState === 1;
    console.error('MongoDB connection error:', err instanceof Error ? err.message : err);
  });
}

export async function connectDatabase() {
  if (!env.mongoUri) {
    mongoConnected = false;
    return 'memory';
  }

  if (mongoose.connection.readyState === 1) {
    mongoConnected = true;
    return 'mongodb';
  }

  if (inFlightConnectPromise) {
    return inFlightConnectPromise;
  }

  if (lastFailedConnectAt && Date.now() - lastFailedConnectAt < 15000) {
    return 'memory';
  }

  attachConnectionListeners();

  inFlightConnectPromise = (async () => {
    try {
      await mongoose.connect(env.mongoUri, {
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 5000,
        socketTimeoutMS: 10000,
        maxPoolSize: 10,
      });
      mongoConnected = mongoose.connection.readyState === 1;
      lastFailedConnectAt = 0;
      return mongoConnected ? 'mongodb' : 'memory';
    } catch (error) {
      console.error(
        'MongoDB connection failed, falling back to in-memory store:',
        error instanceof Error ? error.message : error
      );
      mongoConnected = false;
      lastFailedConnectAt = Date.now();
      return 'memory';
    } finally {
      inFlightConnectPromise = null;
    }
  })();

  return inFlightConnectPromise;
}

export function isMongoConnected() {
  return mongoConnected && mongoose.connection.readyState === 1;
}

export async function checkDatabaseHealth() {
  if (!env.mongoUri) {
    return {
      mode: 'in-memory-preview',
      connected: true,
      readyState: mongoose.connection.readyState,
      latencyMs: 0,
    };
  }

  if (!isMongoConnected() || !mongoose.connection.db) {
    return {
      mode: 'in-memory-preview',
      connected: false,
      readyState: mongoose.connection.readyState,
      latencyMs: null,
      error: 'MongoDB is configured but not currently connected.',
    };
  }

  const startedAt = Date.now();
  try {
    await Promise.race([
      mongoose.connection.db.admin().ping(),
      new Promise((_, reject) => {
        setTimeout(() => reject(new Error('MongoDB ping timed out after 4000ms.')), 4000);
      }),
    ]);
    return {
      mode: 'mongodb',
      connected: true,
      readyState: mongoose.connection.readyState,
      latencyMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      mode: 'mongodb',
      connected: false,
      readyState: mongoose.connection.readyState,
      latencyMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : 'MongoDB health check failed.',
    };
  }
}
