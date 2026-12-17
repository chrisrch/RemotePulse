import { SQL_EXECUTOR, SqlExecutor } from "@apps/database";
import { Inject, Injectable } from "@nestjs/common";
import { SqlEmployeeRepository } from "./sql-employee.repository";

@Injectable()
export class MySqlEmployeeRepository extends SqlEmployeeRepository {
  constructor(@Inject(SQL_EXECUTOR) db: SqlExecutor) {
    super(db);
  }

  protected placeholders(count: number, _startAt = 1): string {
    return Array.from({ length: count }, () => '?').join(', ');
  }

  protected toDbBoolean(value: boolean): unknown {
    return value ? 1 : 0;
  }
}
