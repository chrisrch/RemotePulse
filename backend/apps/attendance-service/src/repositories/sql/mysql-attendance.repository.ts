import { Inject, Injectable } from '@nestjs/common';
import { SqlAttendanceRepository } from './sql-attendance.repository';
import { SQL_EXECUTOR, SqlExecutor } from '@apps/database';

@Injectable()
export class MySqlAttendanceRepository extends SqlAttendanceRepository {
  constructor(@Inject(SQL_EXECUTOR) db: SqlExecutor) {
    super(db);
  }

  protected placeholders(count: number, _startAt = 1): string {
    return Array.from({ length: count }, () => '?').join(', ');
  }

  protected toDbDateTime(date: string, endOfDay: boolean): string {
    return `${date} ${endOfDay ? '23:59:59' : '00:00:00'}`;
  }

  protected dateColumnSelect(): string {
    return 'DATE_FORMAT(date, "%Y-%m-%d")';
  }
}
