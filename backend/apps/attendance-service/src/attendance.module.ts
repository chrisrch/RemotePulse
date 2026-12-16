import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientProxyFactory, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { DatabaseModule } from '@shared/database';
import { AttendanceController } from './attendance.controller';
import { AttendanceService, EMPLOYEE_CLIENT } from './attendance.service';
import { attendanceRepositoryProvider } from './repositories/attendance-repository.factory';
import { IAttendanceRepository } from './repositories/attendance-repository.interface';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [join(__dirname, '../../../.env'), join(__dirname, '../../.env'), '.env'],
    }),
    DatabaseModule.forRoot(),
  ],
  controllers: [AttendanceController],
  providers: [
    AttendanceService,
    attendanceRepositoryProvider,
    {
      // TCP client used to enrich attendance records with employee names/emails
      provide: EMPLOYEE_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        ClientProxyFactory.create({
          transport: Transport.TCP,
          options: {
            host: config.get<string>('EMPLOYEE_HOST', '127.0.0.1'),
            port: Number(config.get<string>('EMPLOYEE_TCP_PORT', '4001')),
          },
        }),
    },
  ],
  exports: [IAttendanceRepository],
})
export class AttendanceModule { }
