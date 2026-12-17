import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { Logger } from '@nestjs/common';
import { EmployeeModule } from './employee.module';

async function bootstrap() {
  const app = await NestFactory.create(EmployeeModule);
  const config = app.get(ConfigService);

  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.TCP,
    options: {
      host: config.get<string>('EMPLOYEE_HOST', '127.0.0.1'),
      port: config.get<number>('EMPLOYEE_TCP_PORT', 4001),
    },
  });

  await app.startAllMicroservices();
  await app.init();
  Logger.log(
    `Employee service listening on TCP ${config.get('EMPLOYEE_HOST', '0.0.0.0')}:${config.get('EMPLOYEE_TCP_PORT', '4001')}`,
    'EmployeeService',
  );
}

bootstrap();
