import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  app.setGlobalPrefix('api');
  app.enableCors({ origin: true, credentials: true });

  const port = config.get<number>('API_GATEWAY_PORT', 3000);
  await app.listen(port);
  console.log(`[api-gateway] listening on http://localhost:${port}/api`);
}

bootstrap();
