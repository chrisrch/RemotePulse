import { Logger } from '@nestjs/common';
import { Pool, PoolConfig } from 'pg';
import { SqlExecutor } from './sql-executor';

export interface PostgresConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

/** Raw pg Pool wrapped behind SqlExecutor. */
export class PostgresExecutor implements SqlExecutor {
  private readonly logger = new Logger(PostgresExecutor.name);
  private readonly pool: Pool;

  constructor(config: PostgresConfig) {
    const poolConfig: PoolConfig = {
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      max: 10,
      idleTimeoutMillis: 30_000,
    };
    this.pool = new Pool(poolConfig);
    this.pool.on('error', (err) => this.logger.error(`Postgres pool error: ${err.message}`));
    this.pool
      .query('SELECT 1')
      .then(() => this.logger.log(`PostgreSQL pool ready (${config.host}:${config.port}/${config.database})`))
      .catch((err) => this.logger.error(`PostgreSQL connection failed: ${err.message}`));
  }

  async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    const result = await this.pool.query(sql, params);
    return result.rows as T[];
  }

  async execute(sql: string, params: unknown[] = []): Promise<{ affectedRows: number }> {
    const result = await this.pool.query(sql, params);
    return { affectedRows: result.rowCount ?? 0 };
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
