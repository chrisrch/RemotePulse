import { Body, Controller, HttpCode, HttpStatus, Inject, Post } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ClientProxy } from "@nestjs/microservices";

import { IsEmail, IsString, MinLength } from "class-validator";
import { Public } from "./decorators";
import { AuthUserDto, LoginResultDto } from "@apps/dto/user";
import { AUTH_PATTERNS, JwtPayload } from "@apps/shared";
import { callRpc } from "../common/rpc";
import { EMPLOYEE_CLIENT } from "../clients/clients.tokens";
import { Audit } from "../common/audit.decorator";

export class LoginBody {
  @IsEmail({}, { message: 'Email must be a valid email address' })
  email!: string;

  @IsString()
  @MinLength(1, { message: 'Password is required' })
  password!: string;
}

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(EMPLOYEE_CLIENT) private readonly employees: ClientProxy,
    private readonly jwt: JwtService,
  ) { }

  @Audit('auth.login', { actorEmailFromBody: true, actorFromResultField: 'user' })
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() body: LoginBody): Promise<LoginResultDto> {
    const user = await callRpc<AuthUserDto>(this.employees, AUTH_PATTERNS.LOGIN, {
      email: body.email,
      password: body.password,
    });
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    };
    const accessToken = await this.jwt.signAsync(payload);
    return { accessToken, user };
  }
}
