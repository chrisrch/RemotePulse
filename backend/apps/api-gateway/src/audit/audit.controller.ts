import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { AUDIT_ACTIONS, AUDIT_PATTERNS, AuditEventDto, AuditListQuery, AuditOutcome, Paginated } from '@apps/shared';
import { Roles } from '../auth/decorators';
import { EMPLOYEE_CLIENT } from '../clients/clients.tokens';
import { callRpc } from '../common/rpc';
import { ROLE_SUPERVISOR } from '@apps/dto/user';

export class AuditQueryDto implements AuditListQuery {
  @IsOptional()
  @IsString()
  @MaxLength(190)
  actor?: string;

  @IsOptional()
  @IsIn(AUDIT_ACTIONS, { message: `action must be one of: ${AUDIT_ACTIONS.join(', ')}` })
  action?: string;

  @IsOptional()
  @IsIn(['success', 'failure'])
  outcome?: AuditOutcome;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'from must be YYYY-MM-DD' })
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'to must be YYYY-MM-DD' })
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

@Controller('audit')
@Roles(ROLE_SUPERVISOR)
export class AuditController {
  constructor(@Inject(EMPLOYEE_CLIENT) private readonly employees: ClientProxy) { }

  @Get()
  list(@Query() query: AuditQueryDto): Promise<Paginated<AuditEventDto>> {
    return callRpc(this.employees, AUDIT_PATTERNS.LIST, {
      actor: query.actor,
      action: query.action,
      outcome: query.outcome,
      from: query.from,
      to: query.to,
      page: query.page ?? 1,
      limit: query.limit ?? 10,
    });
  }
}
