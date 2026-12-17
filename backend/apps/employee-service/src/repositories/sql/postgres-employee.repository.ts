import { Inject, Injectable } from "@nestjs/common";
import { SqlEmployeeRepository } from "./sql-employee.repository";
import { SQL_EXECUTOR, SqlExecutor } from "@apps/database";

@Injectable()
export class PostgresEmployeeRepository extends SqlEmployeeRepository {
  constructor(@Inject(SQL_EXECUTOR) db: SqlExecutor) {
    super(db);
  }

  protected placeholders(count: number, startAt = 1): string {
    return Array.from({ length: count }, (_, i) => `$${startAt + i}`).join(', ');
  }

  protected toDbBoolean(value: boolean): unknown {
    return value;
  }
}
