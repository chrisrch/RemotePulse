import { Provider } from '@nestjs/common';
import { DB_CLIENT, DbClientType, MONGO_DB, SQL_EXECUTOR, SqlExecutor } from '@shared/database';
import { Db } from 'mongodb';
import { IAttendanceRepository } from './attendance-repository.interface';
import { MongoAttendanceRepository } from './mongo/mongo-attendance.repository';
import { MySqlAttendanceRepository } from './sql/mysql-attendance.repository';
import { PostgresAttendanceRepository } from './sql/postgres-attendance.repository';

/** Dynamic DI: binds IAttendanceRepository to the driver chosen by DB_CLIENT. */
export const attendanceRepositoryProvider: Provider = {
  provide: IAttendanceRepository,
  inject: [DB_CLIENT, SQL_EXECUTOR, MONGO_DB],
  useFactory: (client: DbClientType, sql: SqlExecutor | null, db: Db | null): IAttendanceRepository => {
    switch (client) {
      case 'mysql':
        return new MySqlAttendanceRepository(sql as SqlExecutor);
      case 'postgres':
        return new PostgresAttendanceRepository(sql as SqlExecutor);
      case 'mongodb':
        return new MongoAttendanceRepository(db as Db);
      default:
        throw new Error(`Unsupported DB_CLIENT: ${String(client)}`);
    }
  },
};
