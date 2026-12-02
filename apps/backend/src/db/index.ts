import mongoose from 'mongoose';
import { loadBackendEnv } from '../utils/load-env.js';

loadBackendEnv();

export type DatabaseErrorCode = 'DB_NOT_CONFIGURED' | 'DB_CONNECTION_FAILED';

export class DatabaseConnectionError extends Error {
  public readonly status = 503;
  public readonly statusCode = 503;
  public readonly code: DatabaseErrorCode;

  constructor(message: string, code: DatabaseErrorCode) {
    super(message);
    this.name = 'DatabaseConnectionError';
    this.code = code;
  }
}

interface MongooseConnectionCache {
  promise: Promise<typeof mongoose> | null;
  listenersRegistered: boolean;
}

declare global {
  // Shared across hot-reloads and serverless invocations in the same Node process
  var __roosterlyMongooseCache: MongooseConnectionCache | undefined;
}

function getConnectionCache(): MongooseConnectionCache {
  if (!globalThis.__roosterlyMongooseCache) {
    globalThis.__roosterlyMongooseCache = {
      promise: null,
      listenersRegistered: false,
    };
  }
  return globalThis.__roosterlyMongooseCache;
}

function registerConnectionListeners(cache: MongooseConnectionCache): void {
  if (cache.listenersRegistered) return;
  cache.listenersRegistered = true;

  mongoose.connection.on('error', (err) => {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('❌ MongoDB connection error:', sanitizeErrorMessage(msg));
  });

  mongoose.connection.on('disconnected', () => {
    if (mongoose.connection.readyState === 0) {
      console.warn('⚠️ MongoDB disconnected');
    }
  });
}

function sanitizeErrorMessage(message: string): string {
  // Never leak credentials if a driver error echoes a connection string
  return message.replace(/mongodb(?:\+srv)?:\/\/\S+/gi, 'mongodb://<redacted>');
}

/**
 * Defensive sanitizer for MongoDB connection URIs:
 * Strips accidental wrapping quotes and encodes literal % characters in user passwords
 * that are not followed by two hex digits to prevent MongoDB driver "URI malformed" errors.
 */
function sanitizeMongoUri(uri: string): string {
  try {
    let trimmed = uri.trim();
    if (
      (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'"))
    ) {
      trimmed = trimmed.slice(1, -1).trim();
    }

    const atIndex = trimmed.lastIndexOf('@');
    const schemeIndex = trimmed.indexOf('://');
    if (atIndex !== -1 && schemeIndex !== -1) {
      const auth = trimmed.slice(schemeIndex + 3, atIndex);
      const colonIndex = auth.indexOf(':');
      if (colonIndex !== -1) {
        const username = auth.slice(0, colonIndex);
        let password = auth.slice(colonIndex + 1);
        // Replace % not followed by two hex digits with %25
        password = password.replace(/%(?![0-9a-fA-F]{2})/g, '%25');
        const rest = trimmed.slice(atIndex);
        return `${trimmed.slice(0, schemeIndex + 3)}${username}:${password}${rest}`;
      }
    }
    return trimmed;
  } catch {
    return uri.trim();
  }
}

function getReadyState(): number {
  return mongoose.connection.readyState;
}

const connectDB = async (): Promise<void> => {
  if (getReadyState() === mongoose.STATES.connected) {
    return;
  }

  const cache = getConnectionCache();
  registerConnectionListeners(cache);

  if (!cache.promise) {
    const rawUri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!rawUri || !rawUri.trim()) {
      console.error('❌ MONGO_URI (or MONGODB_URI) is not defined in environment variables');
      throw new DatabaseConnectionError(
        'Database is not configured: MONGO_URI (or MONGODB_URI) environment variable is missing.',
        'DB_NOT_CONFIGURED'
      );
    }

    const mongoUri = sanitizeMongoUri(rawUri);
    mongoose.set('bufferCommands', false);

    let attempt!: Promise<typeof mongoose>;
    attempt = (async () => {
      try {
        if (getReadyState() === mongoose.STATES.connecting) {
          await mongoose.connection.asPromise();
          if (getReadyState() === mongoose.STATES.connected) {
            return mongoose;
          }
        }

        if (getReadyState() === mongoose.STATES.disconnecting) {
          await mongoose.disconnect().catch(() => {});
        }

        const conn = await mongoose.connect(mongoUri, {
          serverSelectionTimeoutMS: 5000,
          connectTimeoutMS: 5000,
          socketTimeoutMS: 45000,
          maxPoolSize: 10,
          bufferCommands: false,
        });

        console.log(`✅ MongoDB connected: ${conn.connection.host}`);
        return conn;
      } catch (error) {
        const rawMessage = error instanceof Error ? error.message : String(error);
        const safeMessage = sanitizeErrorMessage(rawMessage);
        console.error('❌ MongoDB connection failed:', safeMessage);
        throw new DatabaseConnectionError(
          `Database connection failed: ${safeMessage}`,
          'DB_CONNECTION_FAILED'
        );
      } finally {
        if (cache.promise === attempt) {
          cache.promise = null;
        }
      }
    })();

    cache.promise = attempt;
  }

  await cache.promise;

  if (getReadyState() !== mongoose.STATES.connected) {
    throw new DatabaseConnectionError(
      'Database connection could not be established.',
      'DB_CONNECTION_FAILED'
    );
  }
};

export default connectDB;
