import { Controller, Get, Logger } from '@nestjs/common';
import { MessagePattern, Payload, RpcException } from '@nestjs/microservices';
import { AUTH_PATTERNS, DomainError, EMPLOYEE_PATTERNS, ListQueryDto } from '@apps/shared';
import { EmployeeService } from './employee.service';
import { LoginDto, Role } from '@apps/dto/user';
import { CreateEmployeeDto, UpdateEmployeeDto, UpdateProfileDto } from '@apps/dto/employee';

function rpcError(err: unknown): never {
  if (err instanceof DomainError) {
    throw new RpcException({ statusCode: err.statusCode, message: err.message });
  }
  const e = err as Error;
  throw new RpcException({ statusCode: 500, message: e?.message ?? 'Internal server error' });
}

@Controller()
export class EmployeeController {
  private readonly logger = new Logger(EmployeeController.name);

  constructor(private readonly service: EmployeeService) { }

  @MessagePattern(AUTH_PATTERNS.LOGIN)
  async login(@Payload() payload: LoginDto) {
    try {
      return await this.service.validateCredentials(payload.email, payload.password);
    } catch (err) {
      this.logger.warn(`Login failed: ${(err as Error).message}`);
      rpcError(err);
    }
  }

  @MessagePattern(EMPLOYEE_PATTERNS.LIST)
  async list(@Payload() query: ListQueryDto) {
    try {
      return await this.service.list(query ?? {});
    } catch (err) {
      rpcError(err);
    }
  }

  @MessagePattern(EMPLOYEE_PATTERNS.LOOKUP)
  async lookup(@Payload() payload: { ids: string[] }) {
    try {
      return await this.service.lookup(payload?.ids ?? []);
    } catch (err) {
      rpcError(err);
    }
  }

  @MessagePattern(EMPLOYEE_PATTERNS.GET)
  async get(@Payload() payload: { id: string }) {
    try {
      return await this.service.get(payload.id);
    } catch (err) {
      rpcError(err);
    }
  }

  @MessagePattern(EMPLOYEE_PATTERNS.CREATE)
  async create(@Payload() payload: CreateEmployeeDto & { actorRole?: Role }) {
    try {
      const { actorRole, ...dto } = payload;
      return await this.service.create(dto, actorRole);
    } catch (err) {
      rpcError(err);
    }
  }

  @MessagePattern(EMPLOYEE_PATTERNS.UPDATE)
  async update(@Payload() payload: { id: string; dto: UpdateEmployeeDto & Record<string, unknown>; actorRole?: Role }) {
    try {
      return await this.service.update(payload.id, payload.dto, payload.actorRole);
    } catch (err) {
      rpcError(err);
    }
  }

  @MessagePattern(EMPLOYEE_PATTERNS.UPDATE_PROFILE)
  async updateProfile(@Payload() payload: { id: string; dto: UpdateProfileDto & Record<string, unknown> }) {
    try {
      return await this.service.updateProfile(payload.id, payload.dto ?? {});
    } catch (err) {
      rpcError(err);
    }
  }

  @MessagePattern(EMPLOYEE_PATTERNS.DELETE)
  async remove(@Payload() payload: { id: string; actorRole?: Role }) {
    try {
      return await this.service.delete(payload.id, payload.actorRole);
    } catch (err) {
      rpcError(err);
    }
  }
}
