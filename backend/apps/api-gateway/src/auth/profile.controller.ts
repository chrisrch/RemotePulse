import { EmployeeDto, UpdateProfileDto } from "@apps/dto/employee";
import { AuthUserDto, LoginResultDto } from "@apps/dto/user";
import { EMPLOYEE_PATTERNS, JwtPayload } from "@apps/shared";
import { Body, Controller, Get, Inject, Patch } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ClientProxy } from "@nestjs/microservices";
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from "class-validator";
import { EMPLOYEE_CLIENT } from "../clients/clients.tokens";
import { Audit } from "../common/audit.decorator";
import { callRpc } from "../common/rpc";
import { CurrentUser } from "./current-user.decorator";

export class UpdateProfileBody implements UpdateProfileDto {
  @IsOptional()
  @IsEmail({}, { message: 'Email must be a valid email address' })
  @MaxLength(191)
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(1, { message: 'Full name cannot be empty' })
  @MaxLength(120)
  fullName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(72)
  currentPassword?: string;

  @IsOptional()
  @IsString()
  @MinLength(6, { message: 'New password must be at least 6 characters' })
  @MaxLength(72)
  newPassword?: string;
}

/** Owner-only profile update. Employees are password-only; supervisor/HRD may edit name+email. */
@Controller('profile')
export class ProfileController {
  constructor(
    @Inject(EMPLOYEE_CLIENT) private readonly employees: ClientProxy,
    private readonly jwt: JwtService,
  ) { }

  @Get()
  me(@CurrentUser() user: JwtPayload): Promise<EmployeeDto> {
    return callRpc<EmployeeDto>(this.employees, EMPLOYEE_PATTERNS.GET, { id: user.sub });
  }

  @Patch()
  @Audit('profile.update', { actorFromResultField: 'user' })
  async update(@CurrentUser() user: JwtPayload, @Body() body: UpdateProfileBody): Promise<LoginResultDto> {
    const updated = await callRpc<EmployeeDto>(this.employees, EMPLOYEE_PATTERNS.UPDATE_PROFILE, {
      id: user.sub,
      dto: body,
    });
    const authUser: AuthUserDto = {
      id: updated.id,
      email: updated.email,
      fullName: updated.fullName,
      role: updated.role,
    };
    const payload: JwtPayload = {
      sub: authUser.id,
      email: authUser.email,
      fullName: authUser.fullName,
      role: authUser.role,
    };
    const accessToken = await this.jwt.signAsync(payload);
    return { accessToken, user: authUser };
  }
}
