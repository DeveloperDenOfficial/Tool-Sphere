import { PrismaClient } from '@prisma/client';
import { LAUNCH_CATEGORIES, LAUNCH_TOOL_METADATA } from '@toolsphere/tools';
import { ADMIN_ROLE_CODES, PERMISSION_CODES, PLAN_FILE_LIMITS } from '@toolsphere/types';
import { hashPassword } from '../src/identity/crypto.utils.js';

const prisma = new PrismaClient();

const ROLE_PERMISSION_MAP: Record<(typeof ADMIN_ROLE_CODES)[number], readonly string[]> = {
  SUPER_ADMIN: PERMISSION_CODES,
  PLATFORM_ADMIN: ['view', 'create', 'edit', 'delete', 'publish', 'unpublish', 'approve', 'export', 'configure'],
  CONTENT_MANAGER: ['view', 'create', 'edit', 'publish', 'unpublish'],
  TOOL_MANAGER: ['view', 'create', 'edit', 'publish', 'unpublish', 'configure'],
  BILLING_MANAGER: ['view', 'edit', 'export', 'configure'],
  SUPPORT: ['view', 'edit'],
  ANALYST: ['view', 'export'],
};

async function main(): Promise<void> {
  // 1. Seed Categories
  const categoryIdBySlug = new Map<string, string>();
  for (const cat of LAUNCH_CATEGORIES) {
    const upserted = await prisma.category.upsert({
      where: { slug: cat.slug },
      create: {
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        sortOrder: cat.sortOrder,
        minToolsToShow: cat.minToolsToShow,
        isActive: true,
      },
      update: {
        name: cat.name,
        description: cat.description,
        sortOrder: cat.sortOrder,
        minToolsToShow: cat.minToolsToShow,
      },
    });
    categoryIdBySlug.set(cat.slug, upserted.id);
  }

  // 2. Seed all 34 Launch Tools + Category links
  for (const tool of LAUNCH_TOOL_METADATA) {
    const upsertedTool = await prisma.tool.upsert({
      where: { canonicalId: tool.canonicalId },
      create: {
        canonicalId: tool.canonicalId,
        slug: tool.slug,
        name: tool.name,
        shortDescription: tool.shortDescription,
        classification: tool.classification,
        executionMethod: tool.executionMethod,
        accessTier: tool.accessTier,
        status: 'LIVE',
        version: tool.version,
        tags: [...tool.tags],
        synonyms: [...tool.synonyms],
      },
      update: {
        slug: tool.slug,
        name: tool.name,
        shortDescription: tool.shortDescription,
        classification: tool.classification,
        executionMethod: tool.executionMethod,
        accessTier: tool.accessTier,
        status: 'LIVE',
        version: tool.version,
        tags: [...tool.tags],
        synonyms: [...tool.synonyms],
      },
    });

    const categoryId = categoryIdBySlug.get(tool.categorySlug);
    if (categoryId) {
      await prisma.toolCategory.upsert({
        where: { toolId_categoryId: { toolId: upsertedTool.id, categoryId } },
        create: { toolId: upsertedTool.id, categoryId },
        update: {},
      });
    }
  }

  // 3. Seed Free & Pro Plans (integer minor units)
  await prisma.plan.upsert({
    where: { code: 'free' },
    create: {
      code: 'free',
      tier: 'FREE',
      name: 'Free',
      monthlyPriceMinor: 0,
      annualPriceMinor: 0,
      currency: 'USD',
      limitsJson: { ...PLAN_FILE_LIMITS.FREE },
      isActive: true,
    },
    update: { limitsJson: { ...PLAN_FILE_LIMITS.FREE } },
  });

  await prisma.plan.upsert({
    where: { code: 'pro' },
    create: {
      code: 'pro',
      tier: 'PRO',
      name: 'Pro',
      monthlyPriceMinor: 900,
      annualPriceMinor: 9000,
      currency: 'USD',
      limitsJson: { ...PLAN_FILE_LIMITS.PRO },
      isActive: true,
    },
    update: { limitsJson: { ...PLAN_FILE_LIMITS.PRO } },
  });

  // 4. Seed RBAC Permissions & Roles
  const permIdByCode = new Map<string, string>();
  for (const code of PERMISSION_CODES) {
    const perm = await prisma.permission.upsert({
      where: { code },
      create: { code },
      update: {},
    });
    permIdByCode.set(code, perm.id);
  }

  for (const roleCode of ADMIN_ROLE_CODES) {
    const role = await prisma.role.upsert({
      where: { code: roleCode },
      create: { code: roleCode, name: roleCode.replace(/_/g, ' ') },
      update: {},
    });
    for (const permCode of ROLE_PERMISSION_MAP[roleCode]) {
      const permissionId = permIdByCode.get(permCode);
      if (permissionId) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId } },
          create: { roleId: role.id, permissionId },
          update: {},
        });
      }
    }
  }

  // 5. Optional Admin Seed (only when explicitly configured via env; otherwise use one-time Master Admin Bootstrap at /login)
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    const superAdminRole = await prisma.role.findUnique({ where: { code: 'SUPER_ADMIN' } });
    if (superAdminRole) {
      const passwordHash = await hashPassword(adminPassword);
      const adminUserAccount = await prisma.user.upsert({
        where: { email: adminEmail },
        create: {
          email: adminEmail,
          passwordHash,
          displayName: 'Super Admin',
          emailVerified: true,
          isActive: true,
        },
        update: {
          passwordHash,
          isActive: true,
        },
      });

      await prisma.adminUser.upsert({
        where: { userId: adminUserAccount.id },
        create: {
          userId: adminUserAccount.id,
          roleId: superAdminRole.id,
        },
        update: {
          roleId: superAdminRole.id,
        },
      });
    }
  }

  console.log(
    `Seeded ${LAUNCH_CATEGORIES.length} categories, ${LAUNCH_TOOL_METADATA.length} tools, 2 plans, ${ADMIN_ROLE_CODES.length} roles.`,
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
