export const ROLE_EMPLOYEE = 'EMPLOYEE' as const;
export const ROLE_ADMIN_HRD = 'ADMIN_HRD' as const;
export const ROLE_SUPERVISOR = 'SUPERVISOR' as const;
export type Role = typeof ROLE_EMPLOYEE | typeof ROLE_ADMIN_HRD | typeof ROLE_SUPERVISOR;
export const ASSIGNABLE_ROLES: Role[] = [ROLE_EMPLOYEE, ROLE_ADMIN_HRD];

export function homePathForRole(role: Role): string {
  if (role === ROLE_ADMIN_HRD) return '/admin/employees';
  if (role === ROLE_SUPERVISOR) return '/supervisor/employees';
  return '/employee/attendance';
}

export function roleLabel(role: string): string {
  if (role === ROLE_ADMIN_HRD) return 'HRD Admin';
  if (role === ROLE_SUPERVISOR) return 'Supervisor';
  return 'Employee';
}

export function roleTone(role: string): 'violet' | 'amber' | 'sky' {
  if (role === ROLE_ADMIN_HRD) return 'violet';
  if (role === ROLE_SUPERVISOR) return 'amber';
  return 'sky';
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
}

export interface LoginResponse {
  accessToken: string;
  user: User;
}

export interface Employee {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  jobTitle: string | null;
  department: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeePayload {
  email: string;
  fullName: string;
  password?: string;
  role: Role;
  jobTitle?: string | null;
  department?: string | null;
  active?: boolean;
}

/** HRD/supervisor edit payload: name/email/job/status allowed; role and password locked. */
export interface EmployeeUpdatePayload {
  email?: string;
  fullName?: string;
  jobTitle?: string | null;
  department?: string | null;
  active?: boolean;
}

export const ATTENDANCE_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export interface Attendance {
  id: string;
  employeeId: string;
  employeeName?: string | null;
  employeeEmail?: string | null;
  date: string;
  clockInAt: string;
  updatedAt: string;
  photoPath: string;
  note: string | null;
  status: AttendanceStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export type AuditOutcome = 'success' | 'failure';

export interface AuditEvent {
  eventId: string;
  ts: string;
  action: string;
  actorId: string | null;
  actorEmail: string | null;
  actorRole: Role | null;
  targetId: string | null;
  targetEmail: string | null;
  outcome: AuditOutcome;
  statusCode: number;
  durationMs: number;
  ip: string | null;
  userAgent: string | null;
  traceId: string;
  reason: string | null;
}
