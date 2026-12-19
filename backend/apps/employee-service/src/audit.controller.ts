import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload, RpcException } from '@nestjs/microservices';
import {
  AUDIT_PATTERNS,
  AuditEventInput,
  AuditListQuery,
  DomainError,
} from '@apps/shared';
import { AuditService } from './audit.service';

function rpcError(err: unknown): never {
  if (err instanceof DomainError) {
    throw new RpcException({ statusCode: err.statusCode, message: err.message });
  }
  const e = err as Error;
  throw new RpcException({ statusCode: 500, message: e?.message ?? 'Internal server error' });
}

@Controller()
export class AuditController {
  private readonly logger = new Logger(AuditController.name);

  constructor(private readonly service: AuditService) { }

  @MessagePattern(AUDIT_PATTERNS.RECORD_BATCH)
  async recordBatch(@Payload() payload: { events: AuditEventInput[] }) {
    try {
      return await this.service.recordBatch(payload?.events ?? []);
    } catch (err) {
      this.logger.warn(`Audit batch rejected: ${(err as Error).message}`);
      rpcError(err);
    }
  }

  @MessagePattern(AUDIT_PATTERNS.LIST)
  async list(@Payload() query: AuditListQuery) {
    try {
      return await this.service.list(query ?? {});
    } catch (err) {
      rpcError(err);
    }
  }
}
