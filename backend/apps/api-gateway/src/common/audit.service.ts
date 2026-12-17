import { Inject, Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from "@nestjs/common";
import { ClientProxy } from "@nestjs/microservices";
import { EMPLOYEE_CLIENT } from "../clients/clients.tokens";
import { ConfigService } from "@nestjs/config";
import { dirname, join } from "path";
import { randomUUID } from "crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "fs";
import { firstValueFrom, timeout } from "rxjs";
import { AuditEventInput, AuditRecordBatchResult } from "@apps/domain/audit.entities";
import { AUDIT_PATTERNS } from "@apps/shared";

const FLUSH_INTERVAL_MS = 500;
const BATCH_SIZE = 50;
const RPC_TIMEOUT_MS = 4000;

/**
 * Durable capture: every audit event is first appended as a JSON line to a
 * local spool file, then queued and flushed in batches to employee-service.
 * Only after the DB acknowledges a batch are those eventIds removed from the
 * spool. On startup any spooled events left from a crash are replayed.
 */
@Injectable()
export class AuditService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(AuditService.name);
  private readonly spoolPath: string;
  private readonly queue = new Map<string, AuditEventInput>();
  private flushing = false;
  private timer: NodeJS.Timeout | null = null;
  private backoffUntil = 0;

  constructor(
    @Inject(EMPLOYEE_CLIENT) private readonly employees: ClientProxy,
    config: ConfigService,
  ) {
    const configured = config.get<string>('AUDIT_SPOOL_FILE', 'audit/audit-spool.jsonl');
    this.spoolPath = join(process.cwd(), configured);
  }

  onApplicationBootstrap(): void {
    this.replaySpool();
    this.timer = setInterval(() => void this.flush(), FLUSH_INTERVAL_MS);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /** Record an event. Never throws: audit failure must not break the request. */
  enqueue(input: Omit<AuditEventInput, 'eventId' | 'ts'> & { ts?: string; eventId?: string }): void {
    try {
      const event: AuditEventInput = {
        ...input,
        eventId: input.eventId ?? randomUUID(),
        ts: input.ts ?? new Date().toISOString(),
      };
      this.appendToSpool(event);
      this.queue.set(event.eventId, event);
    } catch (err) {
      this.logger.error(`Failed to record audit event: ${(err as Error).message}`);
    }
  }

  private appendToSpool(event: AuditEventInput): void {
    mkdirSync(dirname(this.spoolPath), { recursive: true });
    appendFileSync(this.spoolPath, `${JSON.stringify(event)}\n`, 'utf8');
  }

  private replaySpool(): void {
    if (!existsSync(this.spoolPath)) return;
    try {
      const lines = readFileSync(this.spoolPath, 'utf8').split('\n').filter(Boolean);
      let replayed = 0;
      for (const line of lines) {
        try {
          const event = JSON.parse(line) as AuditEventInput;
          if (event?.eventId && !this.queue.has(event.eventId)) {
            this.queue.set(event.eventId, event);
            replayed++;
          }
        } catch {
          // ignore malformed line
        }
      }
      if (replayed > 0) this.logger.log(`Replaying ${replayed} spooled audit event(s)`);
    } catch (err) {
      this.logger.warn(`Could not read audit spool: ${(err as Error).message}`);
    }
  }

  private dropFromSpool(acknowledgedIds: Set<string>): void {
    if (acknowledgedIds.size === 0 || !existsSync(this.spoolPath)) return;
    try {
      const lines = readFileSync(this.spoolPath, 'utf8').split('\n').filter(Boolean);
      const kept = lines.filter((line) => {
        try {
          const event = JSON.parse(line) as AuditEventInput;
          return !acknowledgedIds.has(event.eventId);
        } catch {
          return false;
        }
      });
      const tmp = `${this.spoolPath}.tmp`;
      writeFileSync(tmp, kept.length ? `${kept.join('\n')}\n` : '', 'utf8');
      renameSync(tmp, this.spoolPath);
    } catch (err) {
      this.logger.warn(`Could not compact audit spool: ${(err as Error).message}`);
    }
  }

  /** Flush queued events to employee-service. Safe to call concurrently. */
  async flush(): Promise<void> {
    if (this.flushing || this.queue.size === 0) return;
    if (Date.now() < this.backoffUntil) return;
    this.flushing = true;
    try {
      const batch: AuditEventInput[] = [];
      for (const event of this.queue.values()) {
        batch.push(event);
        if (batch.length >= BATCH_SIZE) break;
      }
      const res = await firstValueFrom(
        this.employees
          .send<AuditRecordBatchResult, { events: AuditEventInput[] }>(AUDIT_PATTERNS.RECORD_BATCH, {
            events: batch,
          })
          .pipe(timeout(RPC_TIMEOUT_MS)),
      );
      void res;
      const acked = new Set(batch.map((e) => e.eventId));
      for (const id of acked) this.queue.delete(id);
      this.dropFromSpool(acked);
    } catch (err) {
      this.backoffUntil = Date.now() + 2000;
      this.logger.warn(`Audit flush failed (kept in spool): ${(err as Error).message}`);
    } finally {
      this.flushing = false;
    }
  }
}
