import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { LedgerModule } from '../ledger/ledger.module.js';
import { AiOrchestratorService } from './ai-orchestrator.service.js';
import { AiController } from './ai.controller.js';
import { AiProvider } from './ai.provider.js';
import { GeminiAiProvider } from './gemini-ai.provider.js';

@Module({
  imports: [IdentityModule, LedgerModule],
  controllers: [AiController],
  providers: [
    AiOrchestratorService,
    { provide: AiProvider, useClass: GeminiAiProvider },
  ],
  exports: [AiOrchestratorService],
})
export class AiModule {}
