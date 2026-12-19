import { AuditListQuery, AuditRecord, Paginated, PageQuery } from '@apps/shared';

export abstract class IAuditRepository {
  abstract appendMany(records: AuditRecord[]): Promise<number>;
  abstract list(query: PageQuery & Omit<AuditListQuery, 'page' | 'limit'>): Promise<Paginated<AuditRecord>>;
}
