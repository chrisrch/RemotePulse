import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.TCP,
    options: {
      host: config.get<string>('ATTENDANCE_SERVICE_HOST', '127.0.0.1'),
      port: config.get<number>('ATTENDANCE_SERVICE_TCP_PORT', 4002),
    },
  });

  await app.startAllMicroservices();

  const port = config.get<number>('ATTENDANCE_SERVICE_PORT', 3002);
  await app.listen(port);
  console.log(`[attendance-service] HTTP :${port} | TCP :${config.get('ATTENDANCE_SERVICE_TCP_PORT', 4002)}`);
}

bootstrap();
