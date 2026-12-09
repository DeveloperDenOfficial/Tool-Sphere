import { Module } from '@nestjs/common';
import { EmailProvider, ResendEmailProvider } from '../notifications/email.provider.js';
import { AdminAuthGuard, AuthGuard } from './auth.guard.js';
import { IdentityController } from './identity.controller.js';
import { IdentityService } from './identity.service.js';
import { TurnstileService } from './turnstile.service.js';

@Module({
  controllers: [IdentityController],
  providers: [
    IdentityService,
    TurnstileService,
    AuthGuard,
    AdminAuthGuard,
    { provide: EmailProvider, useClass: ResendEmailProvider },
  ],
  exports: [IdentityService, AuthGuard, AdminAuthGuard, EmailProvider],
})
export class IdentityModule {}
