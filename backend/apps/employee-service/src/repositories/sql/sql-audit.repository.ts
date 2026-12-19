import { AuditListQuery, AuditRecord, AuditEventDto, PageQuery, Paginated } from '@apps/shared';
import { SqlExecutor } from '@apps/database';
import { IAuditRepository } from '../audit-repository.interface';
import { Role } from '@apps/dto/user';

interface AuditRow {
  event_id: string;
  ts: Date | string;
  action: string;
  actor_id: string | null;
  actor_email: string | null;
  actor_role: string | null;
  target_id: string | null;
  target_email: string | null;
  outcome: string;
  status_code: number | string;
  duration_ms: number | string;
  ip: string | null;
  user_agent: string | null;
  trace_id: string;
  reason: string | null;
}

export function mapAuditRow(row: AuditRow): AuditRecord {
  return {
    eventId: String(row.event_id),
    ts: row.ts instanceof Date ? row.ts : new Date(row.ts),
    action: row.action,
    actorId: row.actor_id,
    actorEmail: row.actor_email,
    actorRole: (row.actor_role as Role | null) ?? null,
    targetId: row.target_id,
    targetEmail: row.target_email ?? null,
    outcome: row.outcome === 'success' ? 'success' : 'failure',
    statusCode: Number(row.status_code),
    durationMs: Number(row.duration_ms),
    ip: row.ip,
    userAgent: row.user_agent,
    traceId: String(row.trace_id),
    reason: row.reason,
  };
}

export function toAuditDto(record: AuditRecord): AuditEventDto {
  return {
    eventId: record.eventId,
    ts: record.ts.toISOString(),
    action: record.action,
    actorId: record.actorId,
    actorEmail: record.actorEmail,
    actorRole: record.actorRole,
    targetId: record.targetId,
    targetEmail: record.targetEmail,
    outcome: record.outcome,
    statusCode: record.statusCode,
    durationMs: record.durationMs,
    ip: record.ip,
    userAgent: record.userAgent,
    traceId: record.traceId,
    reason: record.reason,
  };
}

const COLUMNS =
  'event_id, ts, action, actor_id, actor_email, actor_role, target_id, target_email, outcome, status_code, duration_ms, ip, user_agent, trace_id, reason';

/**
 * Raw-SQL audit repository shared by MySQL and PostgreSQL.
 * Subclasses supply placeholder syntax and duplicate-key-ignoring insert syntax.
 */
export abstract class SqlAuditRepository implements IAuditRepository {
  protected constructor(protected readonly db: SqlExecutor) { }

  /** "$1,$2" for postgres, "?,?" for mysql */
  protected abstract placeholders(count: number, startAt?: number): string;
  /** Full dialect-specific bulk insert that ignores rows with an existing event_id. */
  protected abstract insertIgnoreSql(table: string, columns: string, valuesSql: string): string;

  async appendMany(records: AuditRecord[]): Promise<number> {
    if (records.length === 0) return 0;
    const params: unknown[] = [];
    const tuples: string[] = [];
    records.forEach((_, i) => {
      tuples.push(`(${this.placeholders(15, i * 15 + 1)})`);
    });
    const valuesSql = tuples.join(', ');
    for (const r of records) {
      params.push(
        r.eventId,
        r.ts,
        r.action,
        r.actorId,
        r.actorEmail,
        r.actorRole,
        r.targetId,
        r.targetEmail,
        r.outcome,
        r.statusCode,
        r.durationMs,
        r.ip,
        r.userAgent,
        r.traceId,
        r.reason,
      );
    }
    const result = await this.db.execute(
      this.insertIgnoreSql('audit_logs', COLUMNS, valuesSql),
      params,
    );
    return result.affectedRows;
  }

  async list(query: PageQuery & Omit<AuditListQuery, 'page' | 'limit'>): Promise<Paginated<AuditRecord>> {
    const clauses: string[] = [];
    const params: unknown[] = [];
    const add = (value: unknown, clause: (ph: string) => string) => {
      params.push(value);
      clauses.push(clause(this.placeholders(1, params.length)));
    };

    if (query.actor?.trim()) add(`%${query.actor.trim().toLowerCase()}%`, (ph) => `LOWER(actor_email) LIKE ${ph}`);
    if (query.action?.trim()) add(query.action.trim(), (ph) => `action = ${ph}`);
    if (query.outcome) add(query.outcome, (ph) => `outcome = ${ph}`);
    if (query.from) add(new Date(`${query.from}T00:00:00.000Z`), (ph) => `ts >= ${ph}`);
    if (query.to) add(new Date(`${query.to}T23:59:59.999Z`), (ph) => `ts <= ${ph}`);

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const countRows = await this.db.query<{ total: number | string }>(
      `SELECT COUNT(*) AS total FROM audit_logs ${where}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);

    const pLimit = this.placeholders(1, params.length + 1);
    const pOffset = this.placeholders(1, params.length + 2);
    const rows = await this.db.query<AuditRow>(
      `SELECT ${COLUMNS} FROM audit_logs ${where} ORDER BY ts DESC, event_id ASC LIMIT ${pLimit} OFFSET ${pOffset}`,
      [...params, query.limit, (query.page - 1) * query.limit],
    );
    return { items: rows.map(mapAuditRow), total, page: query.page, limit: query.limit };
  }
}
