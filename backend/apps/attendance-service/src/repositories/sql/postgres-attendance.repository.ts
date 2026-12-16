import { Inject, Injectable } from '@nestjs/common';
import { SqlAttendanceRepository } from './sql-attendance.repository';
import { SQL_EXECUTOR, SqlExecutor } from '@shared/database';

@Injectable()
export class PostgresAttendanceRepository extends SqlAttendanceRepository {
  constructor(@Inject(SQL_EXECUTOR) db: SqlExecutor) {
    super(db);
  }

  protected placeholders(count: number, startAt = 1): string {
    return Array.from({ length: count }, (_, i) => `$${startAt + i}`).join(', ');
  }

  protected toDbDateTime(date: string, endOfDay: boolean): string {
    return `${date}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`;
  }

  protected dateColumnSelect(): string {
    return "TO_CHAR(date, 'YYYY-MM-DD')";
  }
}
