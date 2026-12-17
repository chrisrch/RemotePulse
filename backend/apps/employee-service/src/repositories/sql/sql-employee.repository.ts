import {
  ConflictError,
  EmployeeInput,
  EmployeePatch,
  EmployeeRecord,
  Paginated,
  PageQuery,
  SqlExecutor,
  isUniqueViolation,
} from '@apps/shared';
import { IEmployeeRepository } from '../employee-repository.interface';
import { Role } from '@apps/dto/user';
import { EmployeeDto, EmployeeLookupDto } from '@apps/dto/employee';

interface EmployeeRow {
  id: string;
  email: string;
  full_name: string;
  password_hash: string;
  role: Role;
  job_title: string | null;
  department: string | null;
  active: number | boolean;
  created_at: Date | string;
  updated_at: Date | string;
}

const toDate = (v: Date | string): Date => (v instanceof Date ? v : new Date(v));

export function mapEmployeeRow(row: EmployeeRow): EmployeeRecord {
  return {
    id: String(row.id),
    email: row.email,
    fullName: row.full_name,
    passwordHash: row.password_hash,
    role: row.role,
    jobTitle: row.job_title,
    department: row.department,
    active: Boolean(row.active),
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

export function toEmployeeDto(record: EmployeeRecord): EmployeeDto {
  const { passwordHash: _omit, createdAt, updatedAt, ...rest } = record;
  return {
    ...rest,
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  };
}

export abstract class SqlEmployeeRepository implements IEmployeeRepository {
  protected constructor(protected readonly db: SqlExecutor) { }

  protected abstract placeholders(count: number, startAt?: number): string;
  protected abstract toDbBoolean(value: boolean): unknown;

  private normalize(row: EmployeeRow): EmployeeRecord {
    return mapEmployeeRow(row);
  }

  async list(query: PageQuery): Promise<Paginated<EmployeeRecord>> {
    const offset = (query.page - 1) * query.limit;
    const params: unknown[] = [];
    let where = '';
    if (query.search?.trim()) {
      const tokens = Array.from({ length: 4 }, () => `%${query.search!.trim().toLowerCase()}%`);
      const ph = tokens.map((token, i) => {
        params.push(token);
        return this.placeholders(1, params.length);
      });
      where = `WHERE LOWER(email) LIKE ${ph[0]} OR LOWER(full_name) LIKE ${ph[1]} OR LOWER(COALESCE(job_title, '')) LIKE ${ph[2]} OR LOWER(COALESCE(department, '')) LIKE ${ph[3]}`;
    }

    const countRows = await this.db.query<{ total: number | string }>(
      `SELECT COUNT(*) AS total FROM employees ${where}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);

    const pLimit = this.placeholders(1, params.length + 1);
    const pOffset = this.placeholders(1, params.length + 2);
    const rows = await this.db.query<EmployeeRow>(
      `SELECT * FROM employees ${where} ORDER BY created_at DESC, id ASC LIMIT ${pLimit} OFFSET ${pOffset}`,
      [...params, query.limit, offset],
    );

    return { items: rows.map((r) => this.normalize(r)), total, page: query.page, limit: query.limit };
  }

  async findById(id: string): Promise<EmployeeRecord | null> {
    const rows = await this.db.query<EmployeeRow>(
      `SELECT * FROM employees WHERE id = ${this.placeholders(1)}`,
      [id],
    );
    return rows[0] ? this.normalize(rows[0]) : null;
  }

  async findByEmail(email: string): Promise<EmployeeRecord | null> {
    const rows = await this.db.query<EmployeeRow>(
      `SELECT * FROM employees WHERE LOWER(email) = ${this.placeholders(1)}`,
      [email.toLowerCase()],
    );
    return rows[0] ? this.normalize(rows[0]) : null;
  }

  async lookup(ids: string[]): Promise<EmployeeLookupDto[]> {
    const unique = [...new Set(ids)].filter(Boolean);
    if (unique.length === 0) return [];
    const inClause = unique.map((_, i) => this.placeholders(1, i + 1)).join(', ');
    const rows = await this.db.query<Pick<EmployeeRow, 'id' | 'full_name' | 'email'>>(
      `SELECT id, full_name, email FROM employees WHERE id IN (${inClause})`,
      unique,
    );
    return rows.map((r) => ({ id: String(r.id), fullName: r.full_name, email: r.email }));
  }

  async create(input: EmployeeInput): Promise<EmployeeRecord> {
    try {
      await this.db.execute(
        `INSERT INTO employees (id, email, full_name, password_hash, role, job_title, department, active, created_at, updated_at)
         VALUES (${this.placeholders(10)})`,
        [
          input.id,
          input.email.toLowerCase(),
          input.fullName,
          input.passwordHash,
          input.role,
          input.jobTitle,
          input.department,
          this.toDbBoolean(input.active),
          input.createdAt,
          input.updatedAt,
        ],
      );
    } catch (err) {
      if (isUniqueViolation(err)) throw new ConflictError('Email already registered');
      throw err;
    }
    return { ...input, email: input.email.toLowerCase() };
  }

  async update(id: string, patch: EmployeePatch): Promise<EmployeeRecord | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const columnMap: Record<keyof EmployeePatch, string> = {
      email: 'email',
      fullName: 'full_name',
      passwordHash: 'password_hash',
      role: 'role',
      jobTitle: 'job_title',
      department: 'department',
      active: 'active',
      updatedAt: 'updated_at',
    };

    const sets: string[] = [];
    const params: unknown[] = [];
    for (const key of Object.keys(patch) as (keyof EmployeePatch)[]) {
      const value = patch[key];
      if (value === undefined) continue;
      params.push(
        key === 'active' ? this.toDbBoolean(value as boolean) : key === 'email' ? String(value).toLowerCase() : value,
      );
      sets.push(`${columnMap[key]} = ${this.placeholders(1, params.length)}`);
    }
    if (sets.length === 0) return existing;

    params.push(id);
    try {
      await this.db.execute(
        `UPDATE employees SET ${sets.join(', ')} WHERE id = ${this.placeholders(1, params.length)}`,
        params,
      );
    } catch (err) {
      if (isUniqueViolation(err)) throw new ConflictError('Email already registered');
      throw err;
    }
    return this.findById(id);
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db.execute(
      `DELETE FROM employees WHERE id = ${this.placeholders(1)}`,
      [id],
    );
    return result.affectedRows > 0;
  }
}
