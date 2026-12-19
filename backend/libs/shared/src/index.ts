import { Role, ROLE_ADMIN_HRD, ROLE_EMPLOYEE, ROLE_SUPERVISOR } from './dto/user';

export * from './database';
export * from './domain/employee.entity';
export * from './domain/attendance.entity';
export * from './domain/audit.entity'
export * from './domain/error'
export * from './dto/attendance'

export interface JwtPayload {
  sub: string;
  email: string;
  fullName: string;
  role: Role;
  iat?: number;
  exp?: number;
}

export const ASSIGNABLE_ROLES: Role[] = [ROLE_EMPLOYEE, ROLE_ADMIN_HRD, ROLE_SUPERVISOR];

export const AUTH_PATTERNS = {
  LOGIN: { cmd: 'auth.login' },
} as const;

export const EMPLOYEE_PATTERNS = {
  LIST: { cmd: 'employee.list' },
  LOOKUP: { cmd: 'employee.lookup' },
  GET: { cmd: 'employee.get' },
  CREATE: { cmd: 'employee.create' },
  UPDATE: { cmd: 'employee.update' },
  UPDATE_PROFILE: { cmd: 'employee.updateProfile' },
  DELETE: { cmd: 'employee.delete' },
} as const;

export const ATTENDANCE_PATTERNS = {
  CREATE: { cmd: 'attendance.create' },
  UPDATE: { cmd: 'attendance.update' },
  REVIEW: { cmd: 'attendance.review' },
  MY_HISTORY: { cmd: 'attendance.myHistory' },
  LIST_ALL: { cmd: 'attendance.listAll' },
  GET: { cmd: 'attendance.get' },
} as const;

export const AUDIT_PATTERNS = {
  RECORD_BATCH: { cmd: 'audit.recordBatch' },
  LIST: { cmd: 'audit.list' },
} as const;

export interface ListQueryDto {
  search?: string;
  page?: number;
  limit?: number;
}

export interface PageQuery extends ListQueryDto {
  page: number;
  limit: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}
