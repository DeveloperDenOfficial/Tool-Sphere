import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { CronMaintenanceRequestSchema } from '@toolsphere/contracts';

function verifyCronSecret(provided: string | undefined, expected: string | undefined): boolean {
  if (!provided || !expected || expected.length < 32) {
    return false;
  }
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

@Controller('internal/cron')
export class CronController {
  @Post('maintenance')
  @HttpCode(HttpStatus.OK)
  async runMaintenance(
    @Headers('x-cron-secret') secret: string | undefined,
    @Body() body: unknown,
  ) {
    if (!verifyCronSecret(secret, process.env.CRON_SECRET)) {
      throw new UnauthorizedException('Invalid cron secret');
    }

    const parsed = CronMaintenanceRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'INVALID_CRON_PAYLOAD',
        message: 'Invalid maintenance task request',
        details: parsed.error.flatten(),
      });
    }

    return {
      accepted: true,
      tasks: parsed.data.tasks,
      executedAt: new Date().toISOString(),
    };
  }
}
