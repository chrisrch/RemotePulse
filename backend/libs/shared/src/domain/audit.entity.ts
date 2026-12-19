import { Role } from "@apps/dto/user";

export const AUDIT_ACTIONS = [
  'auth.login',
  'employee.create',
  'employee.update',
  'employee.delete',
  'attendance.clockIn',
  'attendance.update',
  'attendance.review',
  'profile.update',
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export type AuditOutcome = 'success' | 'failure';

/** Wire format (JSON over TCP/spool). */
export interface AuditEventInput {
  eventId: string;
  ts: string; // ISO timestamp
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

/** Storage record used by repositories (Date timestamp). */
export interface AuditRecord extends Omit<AuditEventInput, 'ts'> {
  ts: Date;
}

export type AuditEventDto = AuditEventInput;

export interface AuditListQuery {
  actor?: string; // substring match on actorEmail
  action?: string; // exact action
  outcome?: AuditOutcome;
  from?: string; // YYYY-MM-DD (UTC, inclusive)
  to?: string; // YYYY-MM-DD (UTC, inclusive)
  page?: number;
  limit?: number;
}

export interface AuditRecordBatchResult {
  accepted: number;
}
