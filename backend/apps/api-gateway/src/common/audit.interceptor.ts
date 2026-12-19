import { JwtPayload } from "@apps/shared";
import { CallHandler, ExecutionContext, HttpException, Injectable, NestInterceptor } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { catchError, Observable, tap, throwError } from "rxjs";
import { AUDIT_KEY, AuditOptions } from "./audit.decorator";
import { Role } from "@apps/dto/user";
import { AuditService } from "./audit.service";

interface AuditedRequest {
  user?: JwtPayload;
  body?: Record<string, unknown>;
  params?: Record<string, string>;
  headers?: Record<string, string | string[] | undefined>;
  ip?: string;
  method?: string;
  originalUrl?: string;
}

/** Normalise an email-ish value from a response body. */
function readEmail(value: unknown): string | null {
  return typeof value === 'string' && value.includes('@') ? value.trim().toLowerCase().slice(0, 190) : null;
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) { }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const meta = this.reflector.get<(AuditOptions & { action: string }) | undefined>(AUDIT_KEY, context.getHandler());
    if (!meta) return next.handle();

    const req = context.switchToHttp().getRequest<AuditedRequest>();
    const startedAt = Date.now();
    const incomingTraceId = this.headerString(req, 'x-request-id');
    const traceId =
      incomingTraceId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(incomingTraceId)
        ? incomingTraceId
        : crypto.randomUUID();

    const base = {
      action: meta.action,
      ip: req.ip ?? null,
      userAgent: this.headerString(req, 'user-agent')?.slice(0, 500) ?? null,
      traceId: traceId.slice(0, 36),
    };

    return next.handle().pipe(
      tap((result) => {
        const body = (result ?? {}) as Record<string, unknown>;
        this.record(base, req, meta, {
          outcome: 'success',
          statusCode: context.switchToHttp().getResponse<{ statusCode?: number }>().statusCode ?? 200,
          durationMs: Date.now() - startedAt,
          result: body,
        });
      }),
      catchError((err: unknown) => {
        const statusCode = err instanceof HttpException ? err.getStatus() : 500;
        const reason = this.errorMessage(err);
        this.record(base, req, meta, {
          outcome: 'failure',
          statusCode,
          durationMs: Date.now() - startedAt,
          reason,
        });
        return throwError(() => err);
      }),
    );
  }

  private record(
    base: { action: string; ip: string | null; userAgent: string | null; traceId: string },
    req: AuditedRequest,
    meta: AuditOptions,
    outcome: { outcome: 'success' | 'failure'; statusCode: number; durationMs: number; reason?: string; result?: Record<string, unknown> },
  ): void {
    const user = req.user;
    let actorId: string | null = user?.sub ?? null;
    let actorEmail: string | null = user?.email ?? null;
    let actorRole: Role | null = user?.role ?? null;

    if (meta.actorEmailFromBody && !actorEmail) {
      actorEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 190) : null;
    }
    if (meta.actorFromResultField) {
      const actor = outcome.result?.[meta.actorFromResultField] as
        | { id?: string; email?: string; role?: Role }
        | undefined;
      if (actor) {
        actorId = actor.id ?? actorId;
        actorEmail = actor.email ?? actorEmail;
        actorRole = actor.role ?? actorRole;
      }
    }

    let targetId: string | null = null;
    if (meta.targetFromResult && typeof outcome.result?.[meta.targetFromResult] === 'string') {
      targetId = outcome.result[meta.targetFromResult] as string;
    } else if (meta.targetParam && req.params?.[meta.targetParam]) {
      targetId = String(req.params[meta.targetParam]);
    }
    if (meta.actorFromResultField && outcome.result && typeof outcome.result.user === 'object') {
      const userObj = outcome.result.user as { id?: string } | null;
      if (userObj?.id) targetId = userObj.id;
    }

    // Best-effort target email straight from the response body. Events whose
    // response has no email (e.g. employee.delete) get it resolved by the
    // audit service when the batch is flushed.
    const result = (outcome.result ?? {}) as Record<string, unknown>;
    let targetEmail: string | null =
      readEmail(result.email) ??
      readEmail(result.employeeEmail) ??
      readEmail(result.targetEmail) ??
      (meta.actorFromResultField && typeof result.user === 'object' && result.user
        ? readEmail((result.user as { email?: unknown }).email)
        : null);

    if (targetId && targetId === actorId) {
      targetEmail = targetEmail ?? actorEmail;
    }

    this.audit.enqueue({
      ...base,
      actorId,
      actorEmail,
      actorRole,
      targetId,
      targetEmail,
      outcome: outcome.outcome,
      statusCode: outcome.statusCode,
      durationMs: outcome.durationMs,
      reason: outcome.reason ? outcome.reason.slice(0, 500) : null,
    });
  }

  private headerString(req: AuditedRequest, name: string): string | undefined {
    const value = req.headers?.[name];
    return Array.isArray(value) ? value[0] : value;
  }

  private errorMessage(err: unknown): string {
    if (err instanceof HttpException) {
      const response = err.getResponse();
      if (typeof response === 'string') return response;
      if (response && typeof response === 'object' && 'message' in response) {
        const message = (response as { message?: unknown }).message;
        return Array.isArray(message) ? message.join('; ') : String(message ?? err.message);
      }
      return err.message;
    }
    return err instanceof Error ? err.message : 'Unknown error';
  }
}
