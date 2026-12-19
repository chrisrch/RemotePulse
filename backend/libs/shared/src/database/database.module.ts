import { Logger, Module, OnApplicationShutdown, Global, Inject, DynamicModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MySqlExecutor } from './sql/mysql-executor';
import { PostgresExecutor } from './sql/postgres-executor';
import { SqlExecutor } from './sql/sql-executor';
import { MongoConnection } from './mongo/mongo-connection';
import { DB_CLIENT, DB_CLIENT_TYPES, DbClientType, MONGO_CLIENT, MONGO_DB, SQL_EXECUTOR } from './repository.tokens';

interface SqlConnParams {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

function parseSqlUri(uri: string, defaultPort: number): SqlConnParams {
  const url = new URL(uri);
  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : defaultPort,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ''),
  };
}

export function resolveDbClient(raw: string | undefined): DbClientType {
  const value = (raw ?? 'mysql').toLowerCase().trim();
  if (value === 'postgresql' || value === 'postgres' || value === 'pg') return 'postgres';
  if (value === 'mysql' || value === 'mariadb') return 'mysql';
  if (value === 'mongodb' || value === 'mongo') return 'mongodb';
  if ((DB_CLIENT_TYPES as string[]).includes(value)) return value as DbClientType;
  throw new Error(`Unsupported DB_CLIENT="${raw}". Use one of: ${DB_CLIENT_TYPES.join(', ')}`);
}

function resolveSqlParams(config: ConfigService, client: 'mysql' | 'postgres'): SqlConnParams {
  const defaultPort = client === 'mysql' ? 3306 : 5432;
  const uri = config.get<string>('DB_URI');
  if (uri) return parseSqlUri(uri, defaultPort);

  // Client-specific variables win over the shared DB_* ones, so flipping
  // DB_CLIENT alone is enough (MYSQL_PORT / POSTGRES_PORT are both set).
  const pick = (key: string, fallbackKey: string, fallback: string): string =>
    config.get<string>(key) ?? config.get<string>(fallbackKey) ?? fallback;
  const prefix = client === 'mysql' ? 'MYSQL' : 'POSTGRES';

  return {
    host: pick(`${prefix}_HOST`, 'DB_HOST', 'localhost'),
    port: Number(pick(`${prefix}_PORT`, 'DB_PORT', String(defaultPort))),
    user: pick(`${prefix}_USER`, 'DB_USER', client === 'mysql' ? 'root' : 'postgres'),
    password: pick(`${prefix}_PASSWORD`, 'DB_PASSWORD', ''),
    database: pick(`${prefix}_DATABASE`, 'DB_NAME', 'absensi'),
  };
}

/**
 * Global database module. Chooses ONE driver based on DB_CLIENT env:
 *   - mysql    -> SQL_EXECUTOR = MySqlExecutor (mysql2/promise)
 *   - postgres -> SQL_EXECUTOR = PostgresExecutor (pg)
 *   - mongodb  -> MONGO_DB = native mongodb Db
 * Only the providers relevant to the selected client are created, so the
 * process never connects to a database it does not use.
 */
@Global()
@Module({})
export class DatabaseModule implements OnApplicationShutdown {
  private readonly logger = new Logger(DatabaseModule.name);

  constructor(
    @Inject(DB_CLIENT) private readonly client: DbClientType,
    @Inject(SQL_EXECUTOR) private readonly sql: SqlExecutor | null,
    @Inject(MONGO_CLIENT) private readonly mongo: MongoConnection | null,
  ) { }

  static forRoot(): DynamicModule {
    return {
      module: DatabaseModule,
      imports: [ConfigModule],
      providers: [
        {
          provide: DB_CLIENT,
          inject: [ConfigService],
          useFactory: (config: ConfigService) => resolveDbClient(config.get<string>('DB_CLIENT')),
        },
        {
          provide: SQL_EXECUTOR,
          inject: [ConfigService, DB_CLIENT],
          useFactory: (config: ConfigService, client: DbClientType): SqlExecutor | null => {
            if (client === 'mysql') return new MySqlExecutor(resolveSqlParams(config, 'mysql'));
            if (client === 'postgres') return new PostgresExecutor(resolveSqlParams(config, 'postgres'));
            return null;
          },
        },
        {
          provide: MONGO_CLIENT,
          inject: [ConfigService, DB_CLIENT],
          useFactory: async (config: ConfigService, client: DbClientType): Promise<MongoConnection | null> => {
            if (client !== 'mongodb') return null;
            const uri = config.get<string>('MONGO_URI') ?? config.get<string>('DB_URI') ?? 'mongodb://localhost:27017';
            const database = config.get<string>('MONGO_DATABASE') ?? config.get<string>('DB_NAME', 'absensi');
            const connection = new MongoConnection({ uri, database });
            await connection.connect();
            return connection;
          },
        },
        {
          provide: MONGO_DB,
          inject: [MONGO_CLIENT],
          useFactory: (mongo: MongoConnection | null) => mongo?.db ?? null,
        },
      ],
      exports: [DB_CLIENT, SQL_EXECUTOR, MONGO_CLIENT, MONGO_DB],
    };
  }

  async onApplicationShutdown(): Promise<void> {
    this.logger.log(`Closing ${this.client} connection...`);
    await this.sql?.close();
    await this.mongo?.close();
  }
}
