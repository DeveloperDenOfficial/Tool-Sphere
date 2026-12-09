import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller.js';
import { CronController } from './internal/cron.controller.js';

@Module({
  imports: [],
  controllers: [HealthController, CronController],
})
export class AppModule {}
