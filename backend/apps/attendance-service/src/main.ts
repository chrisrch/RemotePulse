import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AttendanceModule } from './attendance.module';
import { Logger } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AttendanceModule);
  const config = app.get(ConfigService);
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.TCP,
    options: {
      host: config.get<string>('ATTENDANCE_HOST', '0.0.0.0'),
      port: Number(config.get<string>('ATTENDANCE_TCP_PORT', '4002')),
    },
  });
  await app.startAllMicroservices();
  await app.init();
  Logger.log(
    `Attendance service listening on TCP ${config.get('ATTENDANCE_HOST', '0.0.0.0')}:${config.get('ATTENDANCE_TCP_PORT', '4002')}`,
    'AttendanceService',
  );
}

void bootstrap();
