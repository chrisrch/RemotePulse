/**
 * Thin abstraction over a raw SQL driver. Repositories use ONLY this interface,
 * so the same repository code never touches a concrete driver instance directly.
 */
export interface SqlExecutor {
  /** Run a SELECT-like statement and return rows. */
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Run an INSERT/UPDATE/DELETE statement and return affected row count. */
  execute(sql: string, params?: unknown[]): Promise<{ affectedRows: number }>;
  close(): Promise<void>;
}

/** Driver-agnostic "unique constraint violated" check. */
export function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; errno?: number; message?: string } | undefined;
  if (!e) return false;
  return (
    e.code === 'ER_DUP_ENTRY' || // mysql2
    e.errno === 1062 || // mysql
    e.code === '23505' || // postgres
    /duplicate key|unique constraint/i.test(e.message ?? '')
  );
}
