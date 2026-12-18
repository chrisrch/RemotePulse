import { CreateEmployeeDto, EmployeeDto, UpdateEmployeeDto } from "@apps/dto/employee";
import { Role, ROLE_ADMIN_HRD, ROLE_SUPERVISOR } from "@apps/dto/user";
import { ASSIGNABLE_ROLES, EMPLOYEE_PATTERNS, JwtPayload, ListQueryDto, Paginated } from "@apps/shared";
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Param, Patch, Post, Query } from "@nestjs/common";
import { Type } from "class-transformer";
import { IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from "class-validator";
import { Roles } from "../auth/decorators";
import { CurrentUser } from "../auth/current-user.decorator";
import { EMPLOYEE_CLIENT } from "../clients/clients.tokens";
import { ClientProxy } from "@nestjs/microservices";
import { callRpc } from "../common/rpc";

export class ListEmployeesQuery implements ListQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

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

export class CreateEmployeeBody implements CreateEmployeeDto {
  @IsEmail({}, { message: 'Email must be a valid email address' })
  email!: string;

  @IsString()
  @MinLength(1, { message: 'Full name is required' })
  @MaxLength(120)
  fullName!: string;

  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters' })
  @MaxLength(72)
  password!: string;

  @IsIn(ASSIGNABLE_ROLES, { message: `role must be one of: ${ASSIGNABLE_ROLES.join(', ')}` })
  role!: Role;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  jobTitle?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  department?: string | null;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateEmployeeBody implements UpdateEmployeeDto {
  @IsOptional()
  @IsEmail({}, { message: 'Email must be a valid email address' })
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(1, { message: 'Full name cannot be empty' })
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters' })
  @MaxLength(72)
  password?: string;

  @IsOptional()
  @IsIn(ASSIGNABLE_ROLES, { message: `role must be one of: ${ASSIGNABLE_ROLES.join(', ')}` })
  role?: Role;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  jobTitle?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  department?: string | null;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

@Controller('employees')
@Roles(ROLE_ADMIN_HRD, ROLE_SUPERVISOR)
export class EmployeesController {
  constructor(@Inject(EMPLOYEE_CLIENT) private readonly employees: ClientProxy) { }

  @Get()
  list(@Query() query: ListEmployeesQuery): Promise<Paginated<EmployeeDto>> {
    return callRpc(this.employees, EMPLOYEE_PATTERNS.LIST, {
      search: query.search,
      page: query.page ?? 1,
      limit: query.limit ?? 10,
    });
  }

  @Get(':id')
  get(@Param('id') id: string): Promise<EmployeeDto> {
    return callRpc(this.employees, EMPLOYEE_PATTERNS.GET, { id });
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@CurrentUser() user: JwtPayload, @Body() body: CreateEmployeeBody): Promise<EmployeeDto> {
    return callRpc(this.employees, EMPLOYEE_PATTERNS.CREATE, { ...body, actorRole: user.role });
  }

  @Patch(':id')
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: UpdateEmployeeBody,
  ): Promise<EmployeeDto> {
    return callRpc(this.employees, EMPLOYEE_PATTERNS.UPDATE, { id, dto: body, actorRole: user.role });
  }

  @Delete(':id')
  remove(@CurrentUser() user: JwtPayload, @Param('id') id: string): Promise<{ deleted: true }> {
    return callRpc(this.employees, EMPLOYEE_PATTERNS.DELETE, { id, actorRole: user.role });
  }
}
