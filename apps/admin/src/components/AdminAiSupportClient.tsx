'use client';

import {
  ADMIN_MAX_PAGE_SIZE,
  Badge,
  Button,
  Notice,
  PaginationBar,
  usePagination,
} from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { pushAdminToast } from './AdminToastHost';

interface AiRunRow {
  readonly id: string;
  readonly status: string;
  readonly durationMs: number | null;
  readonly createdAt: string;
  readonly tool: { readonly slug: string; readonly name: string };
  readonly workspace: { readonly id: string; readonly name: string } | null;
}

interface AiOverview {
  readonly totalAiRuns: number;
  readonly totalAccounts: number;
  readonly totalAvailableCredits: number;
  readonly totalReservedCredits: number;
  readonly openTickets: number;
  readonly model: string;
  readonly recentAiRuns: readonly AiRunRow[];
}

interface PlatformVars {
  enableAiTools: boolean;
  [key: string]: unknown;
}

interface VaultSummary {
  readonly keys: ReadonlyArray<{ key: string; configured: boolean; source: string }>;
}

interface AiGovVariant {
  defaultModel: string;
  systemPreamble: string;
  maxPromptChars: number;
}

interface AiGovState {
  draft: AiGovVariant;
  published: AiGovVariant;
  previousPublished: AiGovVariant | null;
  updatedAt: string | null;
}

export function AdminAiSupportClient() {
  const [overview, setOverview] = useState<AiOverview | null>(null);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [varsSnapshot, setVarsSnapshot] = useState<PlatformVars | null>(null);
  const [gov, setGov] = useState<AiGovState | null>(null);
  const [govBusy, setGovBusy] = useState(false);
  const [sandboxPrompt, setSandboxPrompt] = useState('Summarize: Tool Sphere runs browser-first utilities privately.');
  const [sandboxOut, setSandboxOut] = useState<{ model: string; output: string; totalTokens: number; latencyMs: number } | null>(null);
  const [sandboxBusy, setSandboxBusy] = useState(false);
  const [knowledge, setKnowledge] = useState<Array<{ id: string; title: string; toolSlug: string | null; content: string; status: string }>>([]);
  const [kbTitle, setKbTitle] = useState('');
  const [kbToolSlug, setKbToolSlug] = useState('');
  const [kbContent, setKbContent] = useState('');
  const [grantEmail, setGrantEmail] = useState('');
  const [grantAmount, setGrantAmount] = useState(25);
  const [grantReason, setGrantReason] = useState('Support courtesy credit grant');
  const [granting, setGranting] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, vars, vault, govRes, kbRes] = await Promise.all([
        adminFetch<AiOverview>('/admin/ai/overview'),
        adminFetch<PlatformVars>('/admin/settings/variables'),
        adminFetch<VaultSummary>('/admin/settings/vault').catch(() => ({ keys: [] })),
        adminFetch<AiGovState>('/admin/settings/ai-governance').catch(() => null),
        adminFetch<{ items: Array<{ id: string; title: string; toolSlug: string | null; content: string; status: string }> }>('/admin/ai/knowledge').catch(() => ({ items: [] })),
      ]);
      setOverview(ov);
      setVarsSnapshot(vars);
      setAiEnabled(Boolean(vars.enableAiTools));
      if (govRes) setGov(govRes);
      setKnowledge(kbRes.items);
      const gemini = vault.keys.find((k) => k.key === 'GEMINI_API_KEY');
      setGeminiConfigured(Boolean(gemini?.configured));
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        pushAdminToast('error', err instanceof Error ? err.message : 'Failed to load AI operations.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const runsPage = usePagination(overview?.recentAiRuns ?? [], ADMIN_MAX_PAGE_SIZE);

  async function toggleAi() {
    if (!varsSnapshot) return;
    setToggling(true);
    try {
      const next = { ...varsSnapshot, enableAiTools: !aiEnabled };
      await adminFetch('/admin/settings/variables', {
        method: 'PUT',
        body: JSON.stringify(next),
      });
      setVarsSnapshot(next);
      setAiEnabled(!aiEnabled);
      pushAdminToast('success', !aiEnabled ? 'AI tools enabled globally.' : 'AI tools paused globally.');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to toggle AI tools.');
    } finally {
      setToggling(false);
    }
  }

  async function handleGrant(e: React.FormEvent) {
    e.preventDefault();
    setGranting(true);
    try {
      const res = await adminFetch<{ email: string; availableBalance: number }>('/admin/ai/grant-credits', {
        method: 'POST',
        body: JSON.stringify({
          email: grantEmail.trim(),
          amount: Number(grantAmount),
          reason: grantReason.trim(),
        }),
      });
      pushAdminToast('success', `Granted ${grantAmount} credits to ${res.email} (new balance: ${res.availableBalance}).`);
      setGrantEmail('');
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to grant credits.');
    } finally {
      setGranting(false);
    }
  }

  if (unauth) {
    return (
      <Notice tone="info" title="Sign in required" action={<Link href="/login"><Button size="sm" variant="primary">Sign In</Button></Link>}>
        Sign in with an admin account to manage AI operations and user credits.
      </Notice>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">AI Operations &amp; Credits</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Monitor Gemini AI execution, toggle AI availability live, grant workspace credits, and triage support.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/settings/api-keys">
            <Button size="sm" variant="secondary">Configure Gemini Key</Button>
          </Link>
          <Button
            size="sm"
            variant={aiEnabled ? 'secondary' : 'primary'}
            onClick={() => void toggleAi()}
            disabled={loading || toggling}
          >
            {toggling ? 'Updating...' : aiEnabled ? 'Pause AI Tools' : 'Enable AI Tools'}
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-hairline bg-surface p-4">
          <div className="text-xs text-ink-muted">AI Runtime</div>
          <div className="mt-1.5 flex items-center gap-2">
            <Badge tone={aiEnabled ? 'teal' : 'neutral'}>{aiEnabled ? 'ACTIVE' : 'PAUSED'}</Badge>
          </div>
        </div>
        <div className="rounded-xl border border-hairline bg-surface p-4">
          <div className="text-xs text-ink-muted">Gemini Key</div>
          <div className="mt-1.5">
            <Badge tone={geminiConfigured ? 'teal' : 'neutral'}>
              {geminiConfigured ? 'CONFIGURED' : 'NOT SET'}
            </Badge>
          </div>
        </div>
        <div className="rounded-xl border border-hairline bg-surface p-4">
          <div className="text-xs text-ink-muted">Total AI Runs</div>
          <div className="mt-1 font-display text-2xl font-bold">{overview?.totalAiRuns ?? 0}</div>
        </div>
        <div className="rounded-xl border border-hairline bg-surface p-4">
          <div className="text-xs text-ink-muted">Credits in Circulation</div>
          <div className="mt-1 font-display text-2xl font-bold">{overview?.totalAvailableCredits ?? 0}</div>
        </div>
        <div className="rounded-xl border border-hairline bg-surface p-4">
          <div className="text-xs text-ink-muted">Open Support Tickets</div>
          <div className="mt-1 flex items-center justify-between">
            <span className="font-display text-2xl font-bold">{overview?.openTickets ?? 0}</span>
            <Link href="/support" className="text-xs font-semibold text-[#2563EB] hover:underline">
              Open Queue →
            </Link>
          </div>
        </div>
      </div>

      {/* Grant Credits Form */}
      <form onSubmit={handleGrant} className="space-y-4 rounded-xl border border-hairline bg-surface p-5">
        <div>
          <h2 className="font-display text-base font-bold">Grant AI Credits to User Workspace</h2>
          <p className="text-xs text-ink-muted">
            Writes an immutable <code className="font-mono">GRANT</code> entry to the credit ledger and logs an audit event.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <label className="block space-y-1 md:col-span-2">
            <span className="text-xs font-semibold text-ink-muted">User Account Email</span>
            <input
              type="email"
              required
              value={grantEmail}
              onChange={(e) => setGrantEmail(e.target.value)}
              placeholder="user@example.com"
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Credits to Grant</span>
            <input
              type="number"
              required
              min={1}
              max={10000}
              value={grantAmount}
              onChange={(e) => setGrantAmount(Number(e.target.value))}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-sm outline-none focus:border-[#2563EB]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Audit Reason</span>
            <input
              type="text"
              required
              minLength={2}
              value={grantReason}
              onChange={(e) => setGrantReason(e.target.value)}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <Button type="submit" size="sm" variant="primary" disabled={granting}>
            {granting ? 'Granting...' : 'Grant Credits'}
          </Button>
        </div>
      </form>

      {/* Recent AI Executions */}
      <div className="overflow-hidden rounded-xl border border-hairline bg-surface">
        <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
          <h2 className="font-display text-sm font-bold">Recent AI Tool Executions</h2>
          <span className="font-mono text-xs text-ink-muted">Model: {overview?.model ?? 'gemini-2.5-flash'}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-hairline bg-inset/50 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-2.5">Tool</th>
                <th className="px-4 py-2.5">Workspace</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Duration</th>
                <th className="px-4 py-2.5">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {runsPage.pageItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-ink-muted">
                    {loading ? 'Loading AI executions...' : 'No AI tool executions recorded yet.'}
                  </td>
                </tr>
              ) : (
                runsPage.pageItems.map((run) => (
                  <tr key={run.id} className="border-b border-hairline last:border-none">
                    <td className="px-4 py-2.5 font-medium">{run.tool.name}</td>
                    <td className="px-4 py-2.5 text-xs text-ink-muted">{run.workspace?.name ?? 'Guest'}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone={run.status === 'COMPLETE' ? 'teal' : 'neutral'}>{run.status}</Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs">{run.durationMs ? `${run.durationMs}ms` : '—'}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-ink-muted">{run.createdAt}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={runsPage.page}
          totalCount={runsPage.totalCount}
          pageSize={runsPage.pageSize}
          onPageChange={runsPage.setPage}
        />
      </div>

      {gov ? (
        <div className="space-y-4 rounded-xl border border-hairline bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold">AI Prompt &amp; Model Governance</h2>
              <p className="text-xs text-ink-muted">
                Published model: <code className="font-mono">{gov.published.defaultModel}</code> · Max prompt: {gov.published.maxPromptChars} chars
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={govBusy}
                onClick={async () => {
                  setGovBusy(true);
                  try {
                    const next = await adminFetch<AiGovState>('/admin/settings/ai-governance/draft', {
                      method: 'PUT',
                      body: JSON.stringify(gov.draft),
                    });
                    setGov(next);
                    pushAdminToast('success', 'AI governance draft saved.');
                  } catch (err) {
                    pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save draft.');
                  } finally {
                    setGovBusy(false);
                  }
                }}
              >
                Save Draft
              </Button>
              <Button
                size="sm"
                variant="primary"
                disabled={govBusy}
                onClick={async () => {
                  setGovBusy(true);
                  try {
                    await adminFetch('/admin/settings/ai-governance/draft', {
                      method: 'PUT',
                      body: JSON.stringify(gov.draft),
                    });
                    const next = await adminFetch<AiGovState>('/admin/settings/ai-governance/publish', {
                      method: 'POST',
                    });
                    setGov(next);
                    pushAdminToast('success', 'AI governance published to runtime.');
                  } catch (err) {
                    pushAdminToast('error', err instanceof Error ? err.message : 'Publish failed.');
                  } finally {
                    setGovBusy(false);
                  }
                }}
              >
                Publish Live
              </Button>
              {gov.previousPublished ? (
                <Button
                  size="sm"
                  disabled={govBusy}
                  onClick={async () => {
                    setGovBusy(true);
                    try {
                      const next = await adminFetch<AiGovState>('/admin/settings/ai-governance/rollback', {
                        method: 'POST',
                      });
                      setGov(next);
                      pushAdminToast('success', 'Rolled back AI governance.');
                    } catch (err) {
                      pushAdminToast('error', err instanceof Error ? err.message : 'Rollback failed.');
                    } finally {
                      setGovBusy(false);
                    }
                  }}
                >
                  Rollback
                </Button>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-ink-muted">Default Gemini Model</span>
              <input
                type="text"
                value={gov.draft.defaultModel}
                onChange={(e) => setGov({ ...gov, draft: { ...gov.draft, defaultModel: e.target.value } })}
                className="w-full rounded-md border border-hairline bg-inset px-3 py-1.5 font-mono text-xs"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-ink-muted">Max Prompt Characters</span>
              <input
                type="number"
                min={500}
                max={32000}
                value={gov.draft.maxPromptChars}
                onChange={(e) => setGov({ ...gov, draft: { ...gov.draft, maxPromptChars: Number(e.target.value) } })}
                className="w-full rounded-md border border-hairline bg-inset px-3 py-1.5 font-mono text-xs"
              />
            </label>
          </div>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-ink-muted">Global System Preamble</span>
            <textarea
              rows={2}
              value={gov.draft.systemPreamble}
              onChange={(e) => setGov({ ...gov, draft: { ...gov.draft, systemPreamble: e.target.value } })}
              className="w-full rounded-md border border-hairline bg-inset px-3 py-1.5 text-xs"
            />
          </label>

          <div className="space-y-2 border-t border-hairline pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink-primary">
                Admin Test Sandbox (uses draft model &amp; preamble, zero user credit deduction)
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={sandboxBusy || !sandboxPrompt.trim()}
                onClick={async () => {
                  setSandboxBusy(true);
                  setSandboxOut(null);
                  try {
                    const res = await adminFetch<{ model: string; output: string; totalTokens: number; latencyMs: number }>(
                      '/admin/settings/ai-governance/test',
                      {
                        method: 'POST',
                        body: JSON.stringify({
                          prompt: sandboxPrompt.trim(),
                          model: gov.draft.defaultModel,
                          systemPreamble: gov.draft.systemPreamble,
                        }),
                      },
                    );
                    setSandboxOut(res);
                    pushAdminToast('success', `Sandbox completed (${res.model}, ${res.latencyMs}ms).`);
                  } catch (err) {
                    pushAdminToast('error', err instanceof Error ? err.message : 'Sandbox test failed.');
                  } finally {
                    setSandboxBusy(false);
                  }
                }}
              >
                {sandboxBusy ? 'Running...' : 'Run Sandbox Test'}
              </Button>
            </div>
            <textarea
              rows={2}
              value={sandboxPrompt}
              onChange={(e) => setSandboxPrompt(e.target.value)}
              placeholder="Enter test prompt..."
              className="w-full rounded-md border border-hairline bg-inset px-3 py-1.5 font-mono text-xs"
            />
            {sandboxOut ? (
              <div className="rounded-lg border border-hairline bg-inset p-3 font-mono text-[11px]">
                <div className="mb-1 text-ink-muted">
                  Model: {sandboxOut.model} · Tokens: {sandboxOut.totalTokens} · Latency: {sandboxOut.latencyMs}ms
                </div>
                <pre className="whitespace-pre-wrap text-ink-primary">{sandboxOut.output}</pre>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="space-y-4 rounded-xl border border-hairline bg-surface p-5">
        <h2 className="font-display text-sm font-bold">AI Knowledge Base &amp; Approvals ({knowledge.length})</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await adminFetch('/admin/ai/knowledge', {
                method: 'POST',
                body: JSON.stringify({
                  title: kbTitle.trim(),
                  ...(kbToolSlug.trim() ? { toolSlug: kbToolSlug.trim() } : {}),
                  content: kbContent.trim(),
                }),
              });
              setKbTitle('');
              setKbToolSlug('');
              setKbContent('');
              pushAdminToast('success', 'Knowledge draft created.');
              await load();
            } catch (err) {
              pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save knowledge item.');
            }
          }}
          className="space-y-2 text-xs"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input type="text" required value={kbTitle} onChange={(e) => setKbTitle(e.target.value)} placeholder="Title (e.g. Summarizer tone rules)" className="rounded-md border border-hairline bg-inset px-3 py-1.5" />
            <input type="text" value={kbToolSlug} onChange={(e) => setKbToolSlug(e.target.value)} placeholder="Optional tool slug (e.g. ai-text-summarizer)" className="rounded-md border border-hairline bg-inset px-3 py-1.5 font-mono" />
          </div>
          <textarea rows={2} required minLength={10} value={kbContent} onChange={(e) => setKbContent(e.target.value)} placeholder="Policy or prompt guidance..." className="w-full rounded-md border border-hairline bg-inset px-3 py-1.5" />
          <Button size="sm" variant="primary" type="submit">Add Knowledge Draft</Button>
        </form>
        <div className="space-y-2 text-xs">
          {knowledge.length === 0 ? (
            <p className="text-ink-muted">No AI knowledge entries yet.</p>
          ) : (
            knowledge.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hairline bg-inset px-3 py-2">
                <div className="min-w-0">
                  <div className="font-semibold text-ink-primary">{item.title} {item.toolSlug ? <span className="font-mono text-[10px] text-ink-muted">({item.toolSlug})</span> : null}</div>
                  <div className="truncate text-ink-muted">{item.content}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge tone={item.status === 'APPROVED' ? 'teal' : 'neutral'}>{item.status}</Badge>
                  {item.status !== 'APPROVED' ? (
                    <Button size="sm" variant="secondary" onClick={() => void adminFetch(`/admin/ai/knowledge/${item.id}/approve`, { method: 'POST' }).then(() => load())}>Approve</Button>
                  ) : (
                    <Button size="sm" onClick={() => void adminFetch(`/admin/ai/knowledge/${item.id}/archive`, { method: 'POST' }).then(() => load())}>Archive</Button>
                  )}
                  <Button size="sm" onClick={() => void adminFetch(`/admin/ai/knowledge/${item.id}`, { method: 'DELETE' }).then(() => load())}>Delete</Button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
