import { Inject, Injectable } from '@nestjs/common';
import {
  AuditListQuery,
  AuditRecord,
  PageQuery,
  Paginated,
} from '@apps/shared';
import { MONGO_DB } from '@apps/database';
import { Collection, Db, Filter, WithId } from 'mongodb';
import { IAuditRepository } from '../audit-repository.interface';
import { Role } from '@apps/dto/user';

interface AuditDoc {
  eventId: string;
  ts: Date;
  action: string;
  actorId: string | null;
  actorEmail: string | null;
  actorRole: Role | null;
  targetId: string | null;
  targetEmail: string | null;
  outcome: 'success' | 'failure';
  statusCode: number;
  durationMs: number;
  ip: string | null;
  userAgent: string | null;
  traceId: string;
  reason: string | null;
}

function toRecord(doc: WithId<AuditDoc>): AuditRecord {
  return {
    eventId: doc.eventId,
    ts: doc.ts,
    action: doc.action,
    actorId: doc.actorId ?? null,
    actorEmail: doc.actorEmail ?? null,
    actorRole: doc.actorRole ?? null,
    targetId: doc.targetId ?? null,
    targetEmail: doc.targetEmail ?? null,
    outcome: doc.outcome,
    statusCode: doc.statusCode,
    durationMs: doc.durationMs,
    ip: doc.ip ?? null,
    userAgent: doc.userAgent ?? null,
    traceId: doc.traceId,
    reason: doc.reason ?? null,
  };
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class MongoAuditRepository implements IAuditRepository {
  private readonly collection: Collection<AuditDoc>;

  constructor(@Inject(MONGO_DB) db: Db) {
    this.collection = db.collection<AuditDoc>('auditLogs');
  }

  async appendMany(records: AuditRecord[]): Promise<number> {
    if (records.length === 0) return 0;
    const docs: AuditDoc[] = records.map((r) => ({ ...r, ts: r.ts }));
    try {
      const res = await this.collection.insertMany(docs, { ordered: false });
      return res.insertedCount;
    } catch (err) {
      // Duplicate eventIds from a retried batch are expected and ignored.
      const e = err as { code?: number; insertedCount?: number; result?: { insertedCount?: number } };
      if (e.code === 11000 || e.result) return e.result?.insertedCount ?? e.insertedCount ?? 0;
      throw err;
    }
  }

  async list(query: PageQuery & Omit<AuditListQuery, 'page' | 'limit'>): Promise<Paginated<AuditRecord>> {
    const filter: Filter<AuditDoc> = {};
    if (query.actor?.trim()) filter.actorEmail = new RegExp(escapeRegex(query.actor.trim()), 'i');
    if (query.action?.trim()) filter.action = query.action.trim();
    if (query.outcome) filter.outcome = query.outcome;
    if (query.from || query.to) {
      filter.ts = {};
      if (query.from) filter.ts.$gte = new Date(`${query.from}T00:00:00.000Z`);
      if (query.to) filter.ts.$lte = new Date(`${query.to}T23:59:59.999Z`);
    }
    const [total, docs] = await Promise.all([
      this.collection.countDocuments(filter),
      this.collection
        .find(filter)
        .sort({ ts: -1, eventId: 1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .toArray(),
    ]);
    return { items: docs.map(toRecord), total, page: query.page, limit: query.limit };
  }
}
