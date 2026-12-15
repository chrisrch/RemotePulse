import { DynamicModule, Module, Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPool as createMysqlPool, Pool as MysqlPool } from 'mysql2/promise';
import { Pool as PgPool } from 'pg';
import { MongoClient } from 'mongodb';
import { DbClient } from './db-client.type';
import { ATTENDANCE_REPOSITORY, EMPLOYEE_REPOSITORY, MONGO_CLIENT, MYSQL_POOL, PG_POOL } from './repository.tokens';
import { IEmployeeRepository } from './interfaces/employee.repository';
import { IAttendanceRepository } from './interfaces/attendance.repository';
import { MysqlEmployeeRepo } from './adapters/mysql/mysql-employee.repository';
import { MysqlAttendanceRepo } from './adapters/mysql/mysql-attendance.repository';
import { PostgresEmployeeRepo } from './adapters/postgres/postgres-employee.repository';
import { PostgresAttendanceRepo } from './adapters/postgres/postgres-attendance.repository';
import { MongoEmployeeRepo } from './adapters/mongodb/mongo-employee.repository';
import { MongoAttendanceRepo } from './adapters/mongodb/mongo-attendance.repository';

const resolveClient = (value: string | undefined): DbClient => {
  const client = (value ?? 'mysql').toLowerCase();
  if (client === 'mysql' || client === 'postgres' || client === 'mongodb') return client;
  throw new Error(`Unsupported DB_CLIENT "${value}". Expected mysql | postgres | mongodb`);
};

const clientProviders: Provider[] = [
  {
    provide: MYSQL_POOL,
    inject: [ConfigService],
    useFactory: (config: ConfigService) =>
      createMysqlPool({
        host: config.get<string>('MYSQL_HOST', '127.0.0.1'),
        port: config.get<number>('MYSQL_PORT', 3306),
        user: config.get<string>('MYSQL_USER', 'absensi'),
        password: config.get<string>('MYSQL_PASSWORD', 'absensi_secret'),
        database: config.get<string>('MYSQL_DATABASE', 'absensi'),
      }),
  },
  {
    provide: PG_POOL,
    inject: [ConfigService],
    useFactory: (config: ConfigService) =>
      new PgPool({
        host: config.get<string>('POSTGRES_HOST', '127.0.0.1'),
        port: config.get<number>('POSTGRES_PORT', 5432),
        user: config.get<string>('POSTGRES_USER', 'absensi'),
        password: config.get<string>('POSTGRES_PASSWORD', 'absensi_secret'),
        database: config.get<string>('POSTGRES_DATABASE', 'absensi'),
      }),
  },
  {
    provide: MONGO_CLIENT,
    inject: [ConfigService],
    useFactory: (config: ConfigService) =>
      new MongoClient(config.get<string>('MONGO_URI', 'mongodb://127.0.0.1:27017/absensi')),
  },
];

const adapterProviders: Provider[] = [
  MysqlEmployeeRepo,
  MysqlAttendanceRepo,
  PostgresEmployeeRepo,
  PostgresAttendanceRepo,
  MongoEmployeeRepo,
  MongoAttendanceRepo,
  {
    provide: EMPLOYEE_REPOSITORY,
    inject: [ConfigService, MysqlEmployeeRepo, PostgresEmployeeRepo, MongoEmployeeRepo],
    useFactory: (
      config: ConfigService,
      mysql: MysqlEmployeeRepo,
      postgres: PostgresEmployeeRepo,
      mongo: MongoEmployeeRepo,
    ): IEmployeeRepository => {
      const client = resolveClient(config.get<string>('DB_CLIENT') ?? process.env.DB_CLIENT);
      return client === 'mysql' ? mysql : client === 'postgres' ? postgres : mongo;
    },
  },
  {
    provide: ATTENDANCE_REPOSITORY,
    inject: [ConfigService, MysqlAttendanceRepo, PostgresAttendanceRepo, MongoAttendanceRepo],
    useFactory: (
      config: ConfigService,
      mysql: MysqlAttendanceRepo,
      postgres: PostgresAttendanceRepo,
      mongo: MongoAttendanceRepo,
    ): IAttendanceRepository => {
      const client = resolveClient(config.get<string>('DB_CLIENT') ?? process.env.DB_CLIENT);
      return client === 'mysql' ? mysql : client === 'postgres' ? postgres : mongo;
    },
  },
];

@Module({})
export class DatabaseModule {
  /**
   * Registers raw-driver pools and binds EMPLOYEE_REPOSITORY /
   * ATTENDANCE_REPOSITORY to the adapter matching DB_CLIENT.
   */
  static register(): DynamicModule {
    return {
      module: DatabaseModule,
      global: true,
      providers: [...clientProviders, ...adapterProviders],
      exports: [EMPLOYEE_REPOSITORY, ATTENDANCE_REPOSITORY],
    };
  }
}
