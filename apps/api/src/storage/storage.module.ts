import { Module } from '@nestjs/common';
import { R2StorageProvider } from './r2-storage.provider.js';
import { StorageProvider } from './storage.provider.js';

@Module({
  providers: [{ provide: StorageProvider, useClass: R2StorageProvider }],
  exports: [StorageProvider],
})
export class StorageModule {}
