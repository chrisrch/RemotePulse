import { Inject, Injectable } from '@nestjs/common';
import {
  AuditEventDto,
  AuditEventInput,
  AuditListQuery,
  AuditRecord,
  AuditRecordBatchResult,
  PageQuery,
  Paginated,
} from '@apps/shared';
import { IAuditRepository } from './repositories/audit-repository.interface';
import { IEmployeeRepository } from './repositories/employee-repository.interface';
import { toAuditDto } from './repositories/sql/sql-audit.repository';

const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;

@Injectable()
export class AuditService {
  constructor(
    @Inject(IAuditRepository) private readonly repo: IAuditRepository,
    @Inject(IEmployeeRepository) private readonly employees: IEmployeeRepository,
  ) { }

  /** Fills in target emails for events that carry only a target id. */
  private async resolveTargetEmails(events: AuditEventInput[]): Promise<Map<string, string>> {
    const ids = [
      ...new Set(
        events
          .filter((e) => !e.targetEmail && e.targetId && e.targetId.length >= 32)
          .map((e) => e.targetId as string),
      ),
    ];
    const map = new Map<string, string>();
    if (ids.length === 0) return map;
    try {
      const rows = await this.employees.lookup(ids);
      for (const row of rows ?? []) map.set(row.id, row.email);
    } catch {
      /* lookup is best-effort; audit ingest must not fail because of it */
    }
    return map;
  }

  /** Idempotent batch ingest from the gateway spool queue. */
  async recordBatch(events: AuditEventInput[]): Promise<AuditRecordBatchResult> {
    if (!Array.isArray(events) || events.length === 0) return { accepted: 0 };

    const targetEmails = await this.resolveTargetEmails(events);

    const records: AuditRecord[] = [];
    for (const e of events) {
      if (!e || typeof e.eventId !== 'string' || typeof e.action !== 'string') continue;
      const ts = new Date(e.ts);
      if (Number.isNaN(ts.getTime())) continue;
      records.push({
        eventId: e.eventId.slice(0, 64),
        ts,
        action: e.action.slice(0, 60),
        actorId: e.actorId ? String(e.actorId).slice(0, 64) : null,
        actorEmail: e.actorEmail ? String(e.actorEmail).slice(0, 190) : null,
        actorRole: e.actorRole ?? null,
        targetId: e.targetId ? String(e.targetId).slice(0, 64) : null,
        targetEmail: e.targetEmail
          ? String(e.targetEmail).slice(0, 190)
          : (e.targetId ? targetEmails.get(String(e.targetId)) ?? null : null),
        outcome: e.outcome === 'success' ? 'success' : 'failure',
        statusCode: Number.isFinite(e.statusCode) ? Math.trunc(e.statusCode) : 0,
        durationMs: Number.isFinite(e.durationMs) ? Math.trunc(e.durationMs) : 0,
        ip: e.ip ? String(e.ip).slice(0, 64) : null,
        userAgent: e.userAgent ? String(e.userAgent).slice(0, 500) : null,
        traceId: String(e.traceId ?? e.eventId).slice(0, 36),
        reason: e.reason ? String(e.reason).slice(0, 500) : null,
      });
    }
    const accepted = await this.repo.appendMany(records);
    return { accepted };
  }

  async list(query: AuditListQuery): Promise<Paginated<AuditEventDto>> {
    if (query.from && !DATE_RX.test(query.from)) throw new Error('from must be YYYY-MM-DD');
    if (query.to && !DATE_RX.test(query.to)) throw new Error('to must be YYYY-MM-DD');
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const pageQuery: PageQuery & Omit<AuditListQuery, 'page' | 'limit'> = {
      actor: query.actor,
      action: query.action,
      outcome: query.outcome,
      from: query.from,
      to: query.to,
      page,
      limit,
    };
    const result = await this.repo.list(pageQuery);
    return { items: result.items.map(toAuditDto), total: result.total, page, limit };
  }
}
