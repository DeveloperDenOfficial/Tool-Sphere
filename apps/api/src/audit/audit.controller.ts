import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AdminAuthGuard, RequirePermissions } from '../identity/auth.guard.js';
import { AuditService } from './audit.service.js';

@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get('logs')
  @UseGuards(AdminAuthGuard)
  @RequirePermissions('view')
  async listLogs(
    @Query('page') pageRaw?: string,
    @Query('pageSize') pageSizeRaw?: string,
    @Query('limit') limitRaw?: string,
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
  ) {
    const page = pageRaw ? Number.parseInt(pageRaw, 10) : 1;
    const pageSize = pageSizeRaw
      ? Number.parseInt(pageSizeRaw, 10)
      : limitRaw
        ? Number.parseInt(limitRaw, 10)
        : 10;
    return this.audit.listPaginated({
      page: Number.isFinite(page) ? page : 1,
      pageSize: Number.isFinite(pageSize) ? pageSize : 10,
      action,
      entityType,
    });
  }
}
