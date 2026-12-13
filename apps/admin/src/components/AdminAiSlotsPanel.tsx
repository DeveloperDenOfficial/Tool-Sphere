'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { pushAdminToast } from './AdminToastHost';

type AiProvider = 'GEMINI' | 'RAPIDROUTER' | 'OPENAI' | 'ANTHROPIC' | 'OPENROUTER';

interface AiSlotRow {
  slotNumber: number;
  provider: AiProvider;
  modelName: string;
  enabled: boolean;
  priority: number;
  maxTokens: number;
  temperature: number;
  timeoutMs: number;
  fallbackOnError: boolean;
}

interface AiEventRow {
  id: string;
  slotNumber: number;
  provider: string;
  modelName: string;
  status: string;
  latencyMs: number | null;
  error: string | null;
  createdAt: string;
}

const MODEL_SUGGESTIONS: Record<AiProvider, readonly string[]> = {
  GEMINI: ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro'],
  RAPIDROUTER: ['google/gemma-4-31b-it:free'],
  OPENAI: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'],
  ANTHROPIC: ['claude-3-5-haiku-latest', 'claude-sonnet-4-20250514'],
  OPENROUTER: ['openai/gpt-4o-mini', 'google/gemini-2.5-flash', 'anthropic/claude-3.5-haiku'],
};

const DEFAULT_SLOT: AiSlotRow = {
  slotNumber: 1,
  provider: 'GEMINI',
  modelName: 'gemini-2.5-flash',
  enabled: true,
  priority: 1,
  maxTokens: 2048,
  temperature: 0.4,
  timeoutMs: 15000,
  fallbackOnError: true,
};

export function AdminAiSlotsPanel() {
  const [slots, setSlots] = useState<AiSlotRow[]>([]);
  const [events, setEvents] = useState<AiEventRow[]>([]);
  const [knowledgeSummary, setKnowledgeSummary] = useState<{ approved: number; draft: number }>({
    approved: 0,
    draft: 0,
  });
  const [draft, setDraft] = useState<AiSlotRow>(DEFAULT_SLOT);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await adminFetch<{
        slots: AiSlotRow[];
        events: AiEventRow[];
        knowledgeSummary: { approved: number; draft: number };
      }>('/admin/support/ai-config');
      setSlots(res.slots ?? []);
      setEvents(res.events ?? []);
      setKnowledgeSummary(res.knowledgeSummary ?? { approved: 0, draft: 0 });
    } catch (e) {
      pushAdminToast('error', e instanceof Error ? e.message : 'Failed to load AI governance config');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminFetch(`/admin/support/ai-config/${draft.slotNumber}`, {
        method: 'PUT',
        body: JSON.stringify({
          provider: draft.provider,
          modelName: draft.modelName,
          enabled: draft.enabled,
          priority: draft.priority,
          maxTokens: draft.maxTokens,
          temperature: draft.temperature,
          timeoutMs: draft.timeoutMs,
          fallbackOnError: draft.fallbackOnError,
        }),
      });
      pushAdminToast('success', `Saved AI fallback slot #${draft.slotNumber}`);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save slot');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="pearl-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#0071e7]/12 text-[#0071e7] text-[10px] font-bold uppercase tracking-wider">
            AI Orchestration &amp; Failover
          </span>
          <h1 className="text-xl font-semibold text-[var(--fg)] tracking-tight mt-1">
            Multi-Slot AI Fallback Chain &amp; Governance
          </h1>
          <p className="text-xs text-[var(--fg-muted)] mt-0.5">
            Configure prioritized model slots, timeouts, temperature, and automatic failover across providers.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-full glass-inset-panel px-4 py-1.5 text-xs font-semibold text-[var(--fg)] hover:ring-1 hover:ring-[#0071e7]/40 cursor-pointer"
        >
          ↻ Refresh Slots
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="pearl-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--fg-muted)]">Configured Slots</div>
          <div className="mt-1 text-2xl font-bold font-mono text-[var(--fg)]">{slots.length}</div>
        </div>
        <div className="pearl-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--fg-muted)]">Active Slots</div>
          <div className="mt-1 text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
            {slots.filter((s) => s.enabled).length}
          </div>
        </div>
        <div className="pearl-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--fg-muted)]">Approved Knowledge</div>
          <div className="mt-1 text-2xl font-bold font-mono text-[var(--fg)]">{knowledgeSummary.approved}</div>
        </div>
        <div className="pearl-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--fg-muted)]">Draft Knowledge</div>
          <div className="mt-1 text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">{knowledgeSummary.draft}</div>
        </div>
      </div>

      <form
        onSubmit={(e) => void handleSaveSlot(e)}
        className="pearl-card p-5 space-y-4"
      >
        <h2 className="text-sm font-bold text-[var(--fg)]">Configure Failover Slot #{draft.slotNumber}</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-[var(--fg-muted)]">Slot # (1–6)</span>
            <input
              type="number"
              min={1}
              max={6}
              value={draft.slotNumber}
              onChange={(e) => setDraft({ ...draft, slotNumber: Number(e.target.value) || 1 })}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[var(--fg-muted)]">Provider</span>
            <select
              value={draft.provider}
              onChange={(e) => {
                const provider = e.target.value as AiProvider;
                setDraft({
                  ...draft,
                  provider,
                  modelName: MODEL_SUGGESTIONS[provider][0] ?? draft.modelName,
                });
              }}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
            >
              <option value="GEMINI">GEMINI</option>
              <option value="RAPIDROUTER">RAPIDROUTER</option>
              <option value="OPENAI">OPENAI</option>
              <option value="ANTHROPIC">ANTHROPIC</option>
              <option value="OPENROUTER">OPENROUTER</option>
            </select>
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold text-[var(--fg-muted)]">Model Name</span>
            <input
              required
              value={draft.modelName}
              onChange={(e) => setDraft({ ...draft, modelName: e.target.value })}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs font-mono text-[var(--fg)]"
            />
          </label>
        </div>

        {/* Quick model suggestions */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-[var(--fg-muted)] font-semibold">Suggested:</span>
          {MODEL_SUGGESTIONS[draft.provider].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setDraft({ ...draft, modelName: m })}
              className={`rounded-full px-2.5 py-0.5 font-mono cursor-pointer transition-colors ${
                draft.modelName === m
                  ? 'bg-[#0071e7] text-white'
                  : 'glass-inset-panel text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-[var(--fg-muted)]">Priority (1 = Primary)</span>
            <input
              type="number"
              min={1}
              max={10}
              value={draft.priority}
              onChange={(e) => setDraft({ ...draft, priority: Number(e.target.value) || 1 })}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs font-mono text-[var(--fg)]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[var(--fg-muted)]">Max Tokens</span>
            <input
              type="number"
              min={128}
              max={32768}
              value={draft.maxTokens}
              onChange={(e) => setDraft({ ...draft, maxTokens: Number(e.target.value) || 2048 })}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs font-mono text-[var(--fg)]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[var(--fg-muted)]">Temperature (0–2)</span>
            <input
              type="number"
              min={0}
              max={2}
              step={0.1}
              value={draft.temperature}
              onChange={(e) => setDraft({ ...draft, temperature: Number(e.target.value) })}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs font-mono text-[var(--fg)]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[var(--fg-muted)]">Timeout (ms)</span>
            <input
              type="number"
              min={1000}
              max={60000}
              step={1000}
              value={draft.timeoutMs}
              onChange={(e) => setDraft({ ...draft, timeoutMs: Number(e.target.value) || 15000 })}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs font-mono text-[var(--fg)]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-4 text-xs text-[var(--fg)]">
            <label className="inline-flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
                className="accent-[#0071e7]"
              />
              Slot Enabled
            </label>
            <label className="inline-flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={draft.fallbackOnError}
                onChange={(e) => setDraft({ ...draft, fallbackOnError: e.target.checked })}
                className="accent-[#0071e7]"
              />
              Auto-fallback on error
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="btn-sovereign px-5 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save Slot'}
          </button>
        </div>

        {slots.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2">
            {slots.map((s) => (
              <button
                key={s.slotNumber}
                type="button"
                onClick={() => setDraft(s)}
                className={`glass-inset-panel p-3 text-left text-xs cursor-pointer transition-all ${
                  draft.slotNumber === s.slotNumber ? 'ring-2 ring-[#0071e7]' : 'hover:ring-1 hover:ring-[#0071e7]/40'
                }`}
              >
                <div className="flex items-center justify-between font-bold text-[var(--fg)]">
                  <span>Slot #{s.slotNumber} · {s.provider}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      s.enabled
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-[var(--border)] text-[var(--fg-muted)]'
                    }`}
                  >
                    {s.enabled ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-[var(--fg-muted)]">
                  {s.modelName} · P{s.priority} · {s.maxTokens} tok · {s.temperature}T
                </div>
              </button>
            ))}
          </div>
        ) : null}
      </form>

      <section className="pearl-card p-5 space-y-2.5">
        <h2 className="text-sm font-bold text-[var(--fg)]">Recent AI Execution Events ({events.length})</h2>
        {events.length === 0 ? (
          <p className="py-3 text-xs text-[var(--fg-muted)]">No AI slot events recorded yet.</p>
        ) : (
          events.slice(0, 12).map((ev) => (
            <div
              key={ev.id}
              className="flex flex-wrap items-center justify-between gap-2 glass-inset-panel px-3.5 py-2 text-xs"
            >
              <span className="font-mono text-[var(--fg)]">
                Slot #{ev.slotNumber} · {ev.provider} / {ev.modelName}
              </span>
              <span className="flex items-center gap-2 font-mono text-[11px] text-[var(--fg-muted)]">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    ev.status === 'OK' || ev.status === 'SUCCESS'
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {ev.status}
                </span>
                {ev.latencyMs ? `${ev.latencyMs}ms · ` : ''}
                {new Date(ev.createdAt).toLocaleTimeString()}
              </span>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
