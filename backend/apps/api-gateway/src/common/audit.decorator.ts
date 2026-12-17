import { SetMetadata } from '@nestjs/common';

export const AUDIT_KEY = 'audit';

export interface AuditOptions {
  /** Name of the field in the response body holding the created/target resource id. */
  targetFromResult?: string;
  /** Name of a route param holding the target id (e.g. "id"). */
  targetParam?: string;
  /** For unauthenticated actions (login): take actor email from this body field. */
  actorEmailFromBody?: boolean;
  /** For login success: take actor id/role from this response body field. */
  actorFromResultField?: string;
}

/** Marks a route for audit capture by the global AuditInterceptor. */
export const Audit = (action: string, options: AuditOptions = {}) =>
  SetMetadata(AUDIT_KEY, { action, ...options });
