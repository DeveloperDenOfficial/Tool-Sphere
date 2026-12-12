import { createServer } from 'node:http';
import { PgBoss, type Job } from 'pg-boss';

async function bootstrap(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is required for @toolsphere/worker');
  }

  const boss = new PgBoss({ connectionString });
  boss.on('error', (err: unknown) => {
    console.error('[worker] pg-boss error:', err);
  });

  await boss.start();
  console.log('[worker] pg-boss started');

  await boss.work('maintenance.cleanup_guest_files', async (jobs: Job<unknown>[]) => {
    for (const job of jobs) {
      console.log(`[worker] processed job ${job.id}`);
    }
  });

  // Minimal health server so Render Web Service health checks pass
  const port = Number(process.env.PORT ?? 4001);
  const server = createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', service: 'toolsphere-worker' }));
      return;
    }
    res.writeHead(404);
    res.end();
  });
  server.listen(port);

  const shutdown = async () => {
    console.log('[worker] draining pg-boss...');
    await boss.stop({ graceful: true, timeout: 10000 });
    server.close(() => process.exit(0));
  };

  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());
}

void bootstrap();
