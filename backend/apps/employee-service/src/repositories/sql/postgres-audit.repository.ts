import { Inject, Injectable } from '@nestjs/common';
import { SQL_EXECUTOR, SqlExecutor } from '@apps/database';
import { SqlAuditRepository } from './sql-audit.repository';

@Injectable()
export class PostgresAuditRepository extends SqlAuditRepository {
  constructor(@Inject(SQL_EXECUTOR) db: SqlExecutor) {
    super(db);
  }

  protected placeholders(count: number, startAt = 1): string {
    return Array.from({ length: count }, (_, i) => `$${startAt + i}`).join(', ');
  }

  protected insertIgnoreSql(table: string, columns: string, valuesSql: string): string {
    return `INSERT INTO ${table} (${columns}) VALUES ${valuesSql} ON CONFLICT (event_id) DO NOTHING`;
  }
}
