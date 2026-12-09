import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'toolsphere-api',
      timestamp: new Date().toISOString(),
    };
  }
}
