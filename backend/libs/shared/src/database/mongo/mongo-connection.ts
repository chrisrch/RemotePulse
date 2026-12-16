import { Logger } from '@nestjs/common';
import { Db, MongoClient } from 'mongodb';

export interface MongoConfig {
  uri: string;
  database: string;
}

/** Owns the native MongoDB client + Db handle. */
export class MongoConnection {
  private readonly logger = new Logger(MongoConnection.name);
  private readonly client: MongoClient;
  readonly db: Db;

  constructor(config: MongoConfig) {
    this.client = new MongoClient(config.uri, { maxPoolSize: 10 });
    this.db = this.client.db(config.database);
    this.client
      .connect()
      .then(() => this.logger.log(`MongoDB connected (${config.database})`))
      .catch((err) => this.logger.error(`MongoDB connection failed: ${err.message}`));
  }

  async close(): Promise<void> {
    await this.client.close();
  }
}

export function mongoDuplicateKey(err: unknown): boolean {
  return (err as { code?: number } | undefined)?.code === 11000;
}
