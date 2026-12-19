import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { join } from 'path';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { RolesGuard } from './auth/roles.guard';
import { HealthController } from './health.controller';
import { AuthController } from './auth/auth.controller';
import { ProfileController } from './auth/profile.controller';
import { EmployeesController } from './employees/employees.controller';
import { AttendanceController, FilesController } from './attendance/attendance.controller';
import { AuditInterceptor } from './common/audit.interceptor';
import { AuditService } from './common/audit.service';
import { GatewayClientsModule } from './clients/clients.module';
import { AuditController } from './audit/audit.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [join(process.cwd(), '../.env'), join(process.cwd(), '.env')],
    }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET', 'change-me-in-production'),
        signOptions: { expiresIn: config.get<string>('JWT_EXPIRES_IN', '8h') as never },
      }),
    }),
    GatewayClientsModule,
  ],
  controllers: [HealthController, AuthController, ProfileController, EmployeesController, AttendanceController, FilesController, AuditController],
  providers: [
    AuditService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AppModule { }
