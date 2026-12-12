import { describe, expect, it, vi } from 'vitest';
import { CmsBrandingService, SiteBrandingInputSchema } from './cms-branding.service.js';

describe('CmsBrandingService', () => {
  it('rejects invalid hex colors in branding payload', () => {
    const parsed = SiteBrandingInputSchema.safeParse({
      siteName: 'Tool Sphere',
      primaryColorHex: 'not-a-color',
    });
    expect(parsed.success).toBe(false);
  });

  it('never leaks draftConfigJson in public branding response', async () => {
    const prisma = {
      cmsSiteBranding: {
        findUnique: vi.fn().mockResolvedValue({
          id: 1,
          siteName: 'Tool Sphere',
          siteTagline: 'Every tool you need. One place.',
          primaryColorHex: '#2563EB',
          draftConfigJson: { siteName: 'SECRET DRAFT' },
        }),
      },
    };
    const audit = { record: vi.fn() };
    const svc = new CmsBrandingService(prisma as never, audit as never);
    const pub = await svc.getPublicBranding();
    expect(pub.siteName).toBe('Tool Sphere');
    expect('draftConfigJson' in pub).toBe(false);
  });
});
