import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AdminAuthGuard, RequirePermissions } from '../identity/auth.guard.js';
import { AuditService } from './audit.service.js';

@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get('logs')
  @UseGuards(AdminAuthGuard)
  @RequirePermissions('view')
  async listLogs(@Query('limit') limitRaw?: string) {
    const limit = limitRaw ? Number.parseInt(limitRaw, 10) : 50;
    const logs = await this.audit.listRecent(Number.isFinite(limit) ? limit : 50);
    return { logs };
  }
}
