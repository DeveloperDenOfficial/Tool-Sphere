import { PrismaClient } from '@prisma/client';

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  const suffix = Date.now().toString();

  const tool = await prisma.tool.create({
    data: {
      canonicalId: `spike.tool.${suffix}`,
      slug: `spike-tool-${suffix}`,
      name: 'Spike Test Tool',
      shortDescription: 'Temporary tool for RLS isolation verification.',
      classification: 'BUILT_IN',
      executionMethod: 'BROWSER',
      accessTier: 'FREE',
      status: 'DRAFT',
    },
  });

  const userA = await prisma.user.create({
    data: { email: `spike-a-${suffix}@toolsphere.test`, displayName: 'Spike User A' },
  });
  const userB = await prisma.user.create({
    data: { email: `spike-b-${suffix}@toolsphere.test`, displayName: 'Spike User B' },
  });

  const wsA = await prisma.workspace.create({
    data: { ownerId: userA.id, name: 'Workspace A', type: 'PERSONAL' },
  });
  const wsB = await prisma.workspace.create({
    data: { ownerId: userB.id, name: 'Workspace B', type: 'PERSONAL' },
  });

  // Insert tenant-scoped rows using least-privilege toolsphere_app role
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL ROLE toolsphere_app`;
    await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${wsA.id}, true)`;
    await tx.savedItem.create({
      data: {
        workspaceId: wsA.id,
        ownerId: userA.id,
        toolId: tool.id,
        title: 'Secret A',
        payloadJson: { secret: 'alpha' },
      },
    });
  });

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL ROLE toolsphere_app`;
    await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${wsB.id}, true)`;
    await tx.savedItem.create({
      data: {
        workspaceId: wsB.id,
        ownerId: userB.id,
        toolId: tool.id,
        title: 'Secret B',
        payloadJson: { secret: 'beta' },
      },
    });
  });

  // Test 1: Query as Workspace A (should see ONLY Secret A)
  const itemsForA = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL ROLE toolsphere_app`;
    await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${wsA.id}, true)`;
    return tx.savedItem.findMany();
  });

  // Test 2: Query without tenant context (fail-closed -> should see 0 rows)
  const itemsUnscoped = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL ROLE toolsphere_app`;
    await tx.$executeRaw`SELECT set_config('app.current_workspace_id', '', true)`;
    return tx.savedItem.findMany();
  });

  // Test 3: Cross-tenant INSERT must be rejected by RLS WITH CHECK
  let crossTenantInsertBlocked = false;
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL ROLE toolsphere_app`;
      await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${wsA.id}, true)`;
      await tx.savedItem.create({
        data: {
          workspaceId: wsB.id,
          ownerId: userB.id,
          toolId: tool.id,
          title: 'Forged Cross-Tenant Row',
          payloadJson: {},
        },
      });
    });
  } catch {
    crossTenantInsertBlocked = true;
  }

  // Test 4: Measure 10 pooled transaction-scoped queries
  const latenciesMs: number[] = [];
  for (let i = 0; i < 10; i++) {
    const start = performance.now();
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL ROLE toolsphere_app`;
      await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${wsB.id}, true)`;
      return tx.savedItem.findMany();
    });
    latenciesMs.push(Math.round(performance.now() - start));
  }
  latenciesMs.sort((a, b) => a - b);
  const p50 = latenciesMs[Math.floor(latenciesMs.length * 0.5)] ?? 0;
  const p95 = latenciesMs[Math.floor(latenciesMs.length * 0.95)] ?? 0;

  console.log('Workspace A count:', itemsForA.length, 'titles:', itemsForA.map((i) => i.title));
  console.log('Unscoped count (fail-closed):', itemsUnscoped.length);
  console.log('Cross-tenant INSERT blocked by RLS:', crossTenantInsertBlocked);
  console.log(`Pooled tx+RLS latencies (ms): [${latenciesMs.join(', ')}] | p50=${p50}ms, p95=${p95}ms`);

  // Cleanup
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL ROLE toolsphere_app`;
    await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${wsA.id}, true)`;
    await tx.savedItem.deleteMany({ where: { workspaceId: wsA.id } });
  });
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL ROLE toolsphere_app`;
    await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${wsB.id}, true)`;
    await tx.savedItem.deleteMany({ where: { workspaceId: wsB.id } });
  });
  await prisma.workspace.deleteMany({ where: { id: { in: [wsA.id, wsB.id] } } });
  await prisma.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });
  await prisma.tool.delete({ where: { id: tool.id } });

  await prisma.$disconnect();

  if (itemsForA.length !== 1 || itemsForA[0]?.title !== 'Secret A') {
    throw new Error('RLS isolation failed for Workspace A!');
  }
  if (itemsUnscoped.length !== 0) {
    throw new Error('RLS fail-closed check failed! Unscoped query returned rows.');
  }
  if (!crossTenantInsertBlocked) {
    throw new Error('RLS WITH CHECK failed! Cross-tenant insert was not blocked.');
  }

  console.log('PASS: Prisma + Neon PgBouncer transaction-scoped RLS verified.');
}

void main();
