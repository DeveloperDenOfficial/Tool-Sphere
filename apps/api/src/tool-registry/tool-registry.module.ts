import { Global, Module } from '@nestjs/common';
import { ToolRegistryController } from './tool-registry.controller.js';
import { ToolRegistryService } from './tool-registry.service.js';

@Global()
@Module({
  controllers: [ToolRegistryController],
  providers: [ToolRegistryService],
  exports: [ToolRegistryService],
})
export class ToolRegistryModule {}
