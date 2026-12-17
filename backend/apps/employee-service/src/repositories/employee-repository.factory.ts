import { Provider } from "@nestjs/common";
import { IEmployeeRepository } from "./employee-repository.interface";
import { DB_CLIENT, DbClientType, MONGO_DB, SQL_EXECUTOR, SqlExecutor } from "@apps/database";
import { Db } from "mongodb";
import { MySqlEmployeeRepository } from "./sql/mysql-employee.repository";
import { PostgresEmployeeRepository } from "./sql/postgres-employee.repository";
import { MongoEmployeeRepository } from "./mongo/mongo-employee.repository";

export const employeeRepositoryProvider: Provider = {
  provide: IEmployeeRepository,
  inject: [DB_CLIENT, SQL_EXECUTOR, MONGO_DB],
  useFactory: (client: DbClientType, sql: SqlExecutor | null, db: Db | null): IEmployeeRepository => {
    switch (client) {
      case 'mysql':
        return new MySqlEmployeeRepository(sql as SqlExecutor);
      case 'postgres':
        return new PostgresEmployeeRepository(sql as SqlExecutor);
      case 'mongodb':
        return new MongoEmployeeRepository(db as Db);
      default:
        throw new Error(`Unsupported DB_CLIENT: ${String(client)}`);
    }
  },
};
