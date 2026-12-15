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
      host: config.get<string>('AUTH_SERVICE_HOST', '127.0.0.1'),
      port: config.get<number>('AUTH_SERVICE_TCP_PORT', 4001),
    },
  });

  await app.startAllMicroservices();

  const port = config.get<number>('AUTH_SERVICE_PORT', 3001);
  await app.listen(port);
  console.log(`[auth-employee-service] HTTP :${port} | TCP :${config.get('AUTH_SERVICE_TCP_PORT', 4001)}`);
}

bootstrap();
