import { Provider } from '@nestjs/common';
import { DB_CLIENT, DbClientType, MONGO_DB, SQL_EXECUTOR, SqlExecutor } from '@apps/database';
import { Db } from 'mongodb';
import { IAuditRepository } from './audit-repository.interface';
import { MySqlAuditRepository } from './sql/mysql-audit.repository';
import { PostgresAuditRepository } from './sql/postgres-audit.repository';
import { MongoAuditRepository } from './mongo/mongo-audit.repository';

export const auditRepositoryProvider: Provider = {
  provide: IAuditRepository,
  inject: [DB_CLIENT, SQL_EXECUTOR, MONGO_DB],
  useFactory: (client: DbClientType, sql: SqlExecutor | null, db: Db | null): IAuditRepository => {
    switch (client) {
      case 'mysql':
        return new MySqlAuditRepository(sql as SqlExecutor);
      case 'postgres':
        return new PostgresAuditRepository(sql as SqlExecutor);
      case 'mongodb':
        return new MongoAuditRepository(db as Db);
      default:
        throw new Error(`Unsupported DB_CLIENT: ${String(client)}`);
    }
  },
};
