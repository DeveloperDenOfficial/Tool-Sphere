import { Injectable, Logger, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { PgBoss } from 'pg-boss';
import { QueueProvider } from './queue.provider.js';

@Injectable()
export class PgBossQueueProvider extends QueueProvider implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(PgBossQueueProvider.name);
  private boss: PgBoss | null = null;

  async onModuleInit(): Promise<void> {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString || process.env.NODE_ENV === 'test') {
      return;
    }
    this.boss = new PgBoss({ connectionString });
    this.boss.on('error', (err: unknown) => this.logger.error('pg-boss error', err));
    await this.boss.start();
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.boss) {
      await this.boss.stop({ graceful: true, timeout: 10000 });
    }
  }

  async enqueue(
    jobName: string,
    payload: Record<string, unknown>,
    singletonKey?: string,
  ): Promise<string | null> {
    if (!this.boss) return null;
    return this.boss.send(jobName, payload, {
      retryLimit: 5,
      retryBackoff: true,
      ...(singletonKey ? { singletonKey } : {}),
    });
  }
}
