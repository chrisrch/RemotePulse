import { Logger, OnModuleDestroy } from '@nestjs/common';
import { Db, MongoClient } from 'mongodb';

export interface MongoConfig {
  uri: string;
  database: string;
}

/**
 * Owns the native MongoDB client + Db handle.
 * `connect()` is awaited by the DatabaseModule factory so the application does
 * not start serving requests before MongoDB is actually reachable.
 */
export class MongoConnection implements OnModuleDestroy {
  private readonly logger = new Logger(MongoConnection.name);
  private readonly client: MongoClient;
  readonly db: Db;

  constructor(config: MongoConfig) {
    this.client = new MongoClient(config.uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5_000,
    });
    this.db = this.client.db(config.database);
  }

  async connect(): Promise<void> {
    try {
      await this.client.connect();
      await this.client.db(this.db.databaseName).command({ ping: 1 });
      this.logger.log(`MongoDB connected (${this.db.databaseName})`);
    } catch (err) {
      this.logger.error(
        `MongoDB connection failed (${this.db.databaseName}): ${(err as Error).message}. ` +
          'Check MONGO_URI / DB_URI credentials and authSource.',
      );
      throw err;
    }
  }

  async close(): Promise<void> {
    await this.client.close();
  }

  async onModuleDestroy(): Promise<void> {
    await this.close();
  }
}

export function mongoDuplicateKey(err: unknown): boolean {
  return (err as { code?: number } | undefined)?.code === 11000;
}
