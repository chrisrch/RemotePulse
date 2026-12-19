import { Inject, Injectable } from '@nestjs/common';
import { SQL_EXECUTOR, SqlExecutor } from '@apps/database';
import { SqlAuditRepository } from './sql-audit.repository';

@Injectable()
export class MySqlAuditRepository extends SqlAuditRepository {
  constructor(@Inject(SQL_EXECUTOR) db: SqlExecutor) {
    super(db);
  }

  protected placeholders(count: number, _startAt = 1): string {
    return Array.from({ length: count }, () => '?').join(', ');
  }

  protected insertIgnoreSql(table: string, columns: string, valuesSql: string): string {
    return `INSERT IGNORE INTO ${table} (${columns}) VALUES ${valuesSql}`;
  }
}
