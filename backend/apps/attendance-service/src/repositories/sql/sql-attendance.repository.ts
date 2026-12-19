import { IAttendanceRepository } from '../attendance-repository.interface';
import { AttendanceInput, AttendanceListQuery, AttendanceRecord, AttendanceUpdateInput } from '@apps/dto/attendance';
import { PageQuery, Paginated, SqlExecutor } from '@apps/shared';

export interface AttendanceRow {
  id: string;
  employee_id: string;
  date: string | Date;
  clock_in_at: Date | string;
  updated_at: Date | string;
  photo_path: string;
  note: string | null;
  status: string | null;
  reviewed_by: string | null;
  reviewed_at: Date | string | null;
  review_note: string | null;
  created_at: Date | string;
}

export function mapAttendanceRow(row: AttendanceRow): AttendanceRecord {
  const dateValue = row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date).slice(0, 10);
  return {
    id: String(row.id),
    employeeId: String(row.employee_id),
    date: dateValue,
    clockInAt: row.clock_in_at instanceof Date ? row.clock_in_at : new Date(row.clock_in_at),
    updatedAt: row.updated_at instanceof Date ? row.updated_at : new Date(row.updated_at ?? row.created_at),
    photoPath: row.photo_path,
    note: row.note,
    status: (row.status as AttendanceRecord['status']) ?? 'PENDING',
    reviewedBy: row.reviewed_by ?? null,
    reviewedAt: row.reviewed_at ? (row.reviewed_at instanceof Date ? row.reviewed_at : new Date(row.reviewed_at)) : null,
    reviewNote: row.review_note ?? null,
    createdAt: row.created_at instanceof Date ? row.created_at : new Date(row.created_at),
  };
}

/**
 * Raw-SQL attendance repository shared by MySQL and PostgreSQL.
 * Subclasses only differ in placeholder syntax and date-range parameter types.
 */
export abstract class SqlAttendanceRepository implements IAttendanceRepository {
  protected constructor(protected readonly db: SqlExecutor) { }

  protected abstract placeholders(count: number, startAt?: number): string;
  /** MySQL needs 'YYYY-MM-DD 23:59:59' for DATETIME comparison; Postgres accepts ISO strings/dates. */
  protected abstract toDbDateTime(date: string, endOfDay: boolean): string;
  /** Driver-specific expression to return the DATE column as a plain 'YYYY-MM-DD' string. */
  protected abstract dateColumnSelect(): string;

  private selectColumns(): string {
    return `id, employee_id, ${this.dateColumnSelect()} AS date, clock_in_at, updated_at, photo_path, note, status, reviewed_by, reviewed_at, review_note, created_at`;
  }

  private buildFilters(filters: AttendanceListQuery, startIndex: number): { where: string; params: unknown[] } {
    const clauses: string[] = [];
    const params: unknown[] = [];

    if (filters.employeeId) {
      params.push(filters.employeeId);
      clauses.push(`employee_id = ${this.placeholders(1, startIndex + params.length - 1)}`);
    }
    if (filters.employeeIds && filters.employeeIds.length > 0) {
      const placeholders = filters.employeeIds.map((id) => {
        params.push(id);
        return this.placeholders(1, startIndex + params.length - 1);
      });
      clauses.push(`employee_id IN (${placeholders.join(', ')})`);
    }
    if (filters.from) {
      params.push(this.toDbDateTime(filters.from, false));
      clauses.push(`clock_in_at >= ${this.placeholders(1, startIndex + params.length - 1)}`);
    }
    if (filters.to) {
      params.push(this.toDbDateTime(filters.to, true));
      clauses.push(`clock_in_at <= ${this.placeholders(1, startIndex + params.length - 1)}`);
    }
    if (filters.status) {
      params.push(filters.status);
      clauses.push(`status = ${this.placeholders(1, startIndex + params.length - 1)}`);
    }
    return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
  }

  async create(input: AttendanceInput): Promise<AttendanceRecord> {
    await this.db.execute(
      `INSERT INTO attendances (id, employee_id, date, clock_in_at, updated_at, photo_path, note, status, reviewed_by, reviewed_at, review_note, created_at)
       VALUES (${this.placeholders(12)})`,
      [
        input.id,
        input.employeeId,
        input.date,
        input.clockInAt,
        input.updatedAt,
        input.photoPath,
        input.note,
        input.status,
        input.reviewedBy,
        input.reviewedAt,
        input.reviewNote,
        input.createdAt,
      ],
    );
    return { ...input };
  }

  async findById(id: string): Promise<AttendanceRecord | null> {
    const rows = await this.db.query<AttendanceRow>(
      `SELECT ${this.selectColumns()} FROM attendances WHERE id = ${this.placeholders(1)}`,
      [id],
    );
    return rows[0] ? mapAttendanceRow(rows[0]) : null;
  }

  async findByEmployeeAndDate(employeeId: string, date: string): Promise<AttendanceRecord | null> {
    const rows = await this.db.query<AttendanceRow>(
      `SELECT ${this.selectColumns()} FROM attendances
       WHERE employee_id = ${this.placeholders(1)} AND date = ${this.placeholders(1, 2)}
       LIMIT 1`,
      [employeeId, date],
    );
    return rows[0] ? mapAttendanceRow(rows[0]) : null;
  }

  async update(id: string, patch: AttendanceUpdateInput): Promise<AttendanceRecord | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const sets: string[] = [];
    const params: unknown[] = [];
    if (patch.note !== undefined) {
      params.push(patch.note);
      sets.push(`note = ${this.placeholders(1, params.length)}`);
    }
    if (patch.photoPath !== undefined) {
      params.push(patch.photoPath);
      sets.push(`photo_path = ${this.placeholders(1, params.length)}`);
    }
    if (patch.status !== undefined) {
      params.push(patch.status);
      sets.push(`status = ${this.placeholders(1, params.length)}`);
    }
    if (patch.reviewedBy !== undefined) {
      params.push(patch.reviewedBy);
      sets.push(`reviewed_by = ${this.placeholders(1, params.length)}`);
    }
    if (patch.reviewedAt !== undefined) {
      params.push(patch.reviewedAt);
      sets.push(`reviewed_at = ${this.placeholders(1, params.length)}`);
    }
    if (patch.reviewNote !== undefined) {
      params.push(patch.reviewNote);
      sets.push(`review_note = ${this.placeholders(1, params.length)}`);
    }
    params.push(patch.updatedAt);
    sets.push(`updated_at = ${this.placeholders(1, params.length)}`);

    params.push(id);
    await this.db.execute(
      `UPDATE attendances SET ${sets.join(', ')} WHERE id = ${this.placeholders(1, params.length)}`,
      params,
    );
    return this.findById(id);
  }

  async listByEmployee(employeeId: string, query: PageQuery): Promise<Paginated<AttendanceRecord>> {
    return this.listAll({ employeeId }, query);
  }

  async listAll(filters: AttendanceListQuery, query: PageQuery): Promise<Paginated<AttendanceRecord>> {
    const { where, params } = this.buildFilters(filters, 1);
    const countRows = await this.db.query<{ total: number | string }>(
      `SELECT COUNT(*) AS total FROM attendances ${where}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);

    const pLimit = this.placeholders(1, params.length + 1);
    const pOffset = this.placeholders(1, params.length + 2);
    const rows = await this.db.query<AttendanceRow>(
      `SELECT ${this.selectColumns()} FROM attendances ${where} ORDER BY clock_in_at DESC, id ASC LIMIT ${pLimit} OFFSET ${pOffset}`,
      [...params, query.limit, (query.page - 1) * query.limit],
    );
    return { items: rows.map(mapAttendanceRow), total, page: query.page, limit: query.limit };
  }
}
