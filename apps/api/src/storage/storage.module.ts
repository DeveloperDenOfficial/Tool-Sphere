import { Global, Module } from '@nestjs/common';
import { CloudinaryStorageService } from './cloudinary-storage.service.js';
import { R2StorageProvider } from './r2-storage.provider.js';
import { StorageProvider } from './storage.provider.js';

@Global()
@Module({
  providers: [
    { provide: StorageProvider, useClass: R2StorageProvider },
    CloudinaryStorageService,
  ],
  exports: [StorageProvider, CloudinaryStorageService],
})
export class StorageModule {}
