import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';

interface EmbeddedMongoInstance {
  getUri: (dbName?: string) => string;
  stop: () => Promise<boolean>;
}

let embeddedServer: EmbeddedMongoInstance | null = null;
let connectionPromise: Promise<typeof mongoose> | null = null;

export type DatabaseMode = 'external' | 'embedded';
let activeMode: DatabaseMode = 'external';

export function getDatabaseMode(): DatabaseMode {
  return activeMode;
}

export async function connectDatabase(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }
  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = (async () => {
    mongoose.set('strictQuery', true);
    const configuredUri = process.env.MONGODB_URI?.trim();

    if (configuredUri) {
      activeMode = 'external';
      await mongoose.connect(configuredUri, {
        serverSelectionTimeoutMS: 8000,
      });
      console.log('MongoDB connected using configured MONGODB_URI.');
      return mongoose;
    }

    // In local preview when MONGODB_URI is unset, launch a real local MongoDB
    // instance with persistent WiredTiger disk storage inside ./data/mongodb.
    activeMode = 'embedded';
    const dataDir = path.resolve(process.cwd(), 'data', 'mongodb');
    const binaryDir = path.resolve(process.cwd(), '.mongodb-binaries');
    fs.mkdirSync(dataDir, { recursive: true });
    fs.mkdirSync(binaryDir, { recursive: true });

    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const startInstance = async (engine: 'wiredTiger' | 'ephemeralForTest') => {
      return MongoMemoryServer.create({
        instance:
          engine === 'wiredTiger'
            ? { dbPath: dataDir, storageEngine: 'wiredTiger', dbName: 'student_task_manager' }
            : { dbName: 'student_task_manager' },
        binary: {
          downloadDir: binaryDir,
        },
      });
    };

    try {
      embeddedServer = await startInstance('wiredTiger');
    } catch {
      // Fallback cleanly if an interrupted shutdown left an unrecoverable lock file.
      const lockFile = path.join(dataDir, 'mongod.lock');
      if (fs.existsSync(lockFile)) {
        fs.rmSync(lockFile, { force: true });
      }
      embeddedServer = await startInstance('wiredTiger');
    }

    const uri = embeddedServer.getUri('student_task_manager');
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log('MongoDB connected using local embedded MongoDB instance.');
    return mongoose;
  })();

  try {
    return await connectionPromise;
  } catch (err) {
    connectionPromise = null;
    throw err;
  }
}

export async function disconnectDatabase(): Promise<void> {
  connectionPromise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (embeddedServer) {
    await embeddedServer.stop();
    embeddedServer = null;
  }
}
