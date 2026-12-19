import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload, RpcException } from '@nestjs/microservices';
import { AttendanceService } from './attendance.service';
import { ATTENDANCE_PATTERNS, AttendanceListQuery, CreateAttendanceDto, DomainError, ReviewAttendanceDto, UpdateAttendanceDto } from '@apps/shared';

function rpcError(err: unknown): never {
  if (err instanceof DomainError) {
    throw new RpcException({ statusCode: err.statusCode, message: err.message });
  }
  const e = err as Error;
  throw new RpcException({ statusCode: 500, message: e?.message ?? 'Internal server error' });
}

@Controller()
export class AttendanceController {
  private readonly logger = new Logger(AttendanceController.name);

  constructor(private readonly service: AttendanceService) { }

  @MessagePattern(ATTENDANCE_PATTERNS.CREATE)
  async create(@Payload() dto: CreateAttendanceDto) {
    try {
      return await this.service.create(dto);
    } catch (err) {
      rpcError(err);
    }
  }

  @MessagePattern(ATTENDANCE_PATTERNS.UPDATE)
  async update(
    @Payload() payload: { id: string; employeeId: string; note?: string | null; photoPath?: string },
  ) {
    try {
      const { id, employeeId, ...dto } = payload;
      return await this.service.update(employeeId, id, dto as UpdateAttendanceDto);
    } catch (err) {
      rpcError(err);
    }
  }

  @MessagePattern(ATTENDANCE_PATTERNS.REVIEW)
  async review(@Payload() payload: { id: string; status: 'APPROVED' | 'REJECTED'; reviewNote?: string | null; reviewerId: string }) {
    try {
      const { id, reviewerId, ...dto } = payload;
      return await this.service.review(id, dto as ReviewAttendanceDto, reviewerId);
    } catch (err) {
      rpcError(err);
    }
  }

  @MessagePattern(ATTENDANCE_PATTERNS.MY_HISTORY)
  async myHistory(
    @Payload() payload: { employeeId: string; page?: number; limit?: number; from?: string; to?: string },
  ) {
    try {
      const { employeeId, ...query } = payload;
      return await this.service.myHistory(employeeId, query);
    } catch (err) {
      rpcError(err);
    }
  }

  @MessagePattern(ATTENDANCE_PATTERNS.LIST_ALL)
  async listAll(@Payload() payload: { filters: AttendanceListQuery; page?: number; limit?: number }) {
    try {
      const { filters, ...query } = payload;
      return await this.service.listAll(filters ?? {}, query);
    } catch (err) {
      rpcError(err);
    }
  }

  @MessagePattern(ATTENDANCE_PATTERNS.GET)
  async get(@Payload() payload: { id: string }) {
    try {
      return await this.service.get(payload.id);
    } catch (err) {
      rpcError(err);
    }
  }
}
