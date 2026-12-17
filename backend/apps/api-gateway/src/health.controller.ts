import { Controller, Get } from '@nestjs/common';
import { Public } from './auth/decorators';

@Controller('health')
export class HealthController {
  @Public()
  @Get()
  check() {
    return { service: 'api-gateway', status: 'ok', timestamp: new Date().toISOString() };
  }
}
