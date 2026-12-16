import { Logger } from '@nestjs/common';
import { createPool, Pool, PoolOptions, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { SqlExecutor } from './sql-executor';

export interface MySqlConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

/** Raw mysql2/promise pool wrapped behind SqlExecutor. */
export class MySqlExecutor implements SqlExecutor {
  private readonly logger = new Logger(MySqlExecutor.name);
  private readonly pool: Pool;

  constructor(config: MySqlConfig) {
    const poolConfig: PoolOptions = {
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      timezone: 'Z', // store/read DATETIME as UTC
      dateStrings: false,
      // Needed for MySQL 8 caching_sha2_password over non-TLS local connections.
      // For production over untrusted networks use TLS instead.
      allowPublicKeyRetrieval: true,
    };
    this.pool = createPool(poolConfig);
    this.pool
      .query('SELECT 1')
      .then(() => this.logger.log(`MySQL pool ready (${config.host}:${config.port}/${config.database})`))
      .catch((err) => this.logger.error(`MySQL connection failed: ${err.message}`));
  }

  async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(sql, params);
    return rows as unknown as T[];
  }

  async execute(sql: string, params: unknown[] = []): Promise<{ affectedRows: number }> {
    const [result] = await this.pool.query<ResultSetHeader>(sql, params);
    return { affectedRows: result.affectedRows ?? 0 };
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
