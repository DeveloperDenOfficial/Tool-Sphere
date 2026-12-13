'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { pushAdminToast } from './AdminToastHost';

interface AiSlotRow {
  slotNumber: number;
  provider: 'GEMINI' | 'OPENAI' | 'ANTHROPIC' | 'OPENROUTER';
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
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-hairline bg-surface p-4">
          <div className="text-[11px] text-ink-muted">Configured Slots</div>
          <div className="mt-1 text-2xl font-bold text-ink-primary">{slots.length}</div>
        </div>
        <div className="rounded-2xl border border-hairline bg-surface p-4">
          <div className="text-[11px] text-ink-muted">Active Slots</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {slots.filter((s) => s.enabled).length}
          </div>
        </div>
        <div className="rounded-2xl border border-hairline bg-surface p-4">
          <div className="text-[11px] text-ink-muted">Approved Knowledge</div>
          <div className="mt-1 text-2xl font-bold text-ink-primary">{knowledgeSummary.approved}</div>
        </div>
        <div className="rounded-2xl border border-hairline bg-surface p-4">
          <div className="text-[11px] text-ink-muted">Draft Knowledge</div>
          <div className="mt-1 text-2xl font-bold text-amber-700 dark:text-amber-400">{knowledgeSummary.draft}</div>
        </div>
      </div>

      <form
        onSubmit={(e) => void handleSaveSlot(e)}
        className="rounded-2xl border border-hairline bg-surface p-5 space-y-4"
      >
        <h2 className="text-sm font-bold text-ink-primary">Multi-Slot AI Fallback Chain</h2>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-ink-muted">Slot # (1â€“6)</span>
            <input
              type="number"
              min={1}
              max={6}
              value={draft.slotNumber}
              onChange={(e) => setDraft({ ...draft, slotNumber: Number(e.target.value) || 1 })}
              className="w-full rounded-xl border border-hairline bg-inset px-3 py-2 text-xs text-ink-primary"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-ink-muted">Provider</span>
            <select
              value={draft.provider}
              onChange={(e) => setDraft({ ...draft, provider: e.target.value as AiSlotRow['provider'] })}
              className="w-full rounded-xl border border-hairline bg-inset px-3 py-2 text-xs text-ink-primary"
            >
              <option value="GEMINI">GEMINI</option>
              <option value="OPENAI">OPENAI</option>
              <option value="ANTHROPIC">ANTHROPIC</option>
              <option value="OPENROUTER">OPENROUTER</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-ink-muted">Model Name</span>
            <input
              required
              value={draft.modelName}
              onChange={(e) => setDraft({ ...draft, modelName: e.target.value })}
              className="w-full rounded-xl border border-hairline bg-inset px-3 py-2 text-xs font-mono text-ink-primary"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-ink-muted">Priority</span>
            <input
              type="number"
              min={1}
              max={10}
              value={draft.priority}
              onChange={(e) => setDraft({ ...draft, priority: Number(e.target.value) || 1 })}
              className="w-full rounded-xl border border-hairline bg-inset px-3 py-2 text-xs text-ink-primary"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-ink-muted">Max Tokens</span>
            <input
              type="number"
              min={128}
              max={32768}
              value={draft.maxTokens}
              onChange={(e) => setDraft({ ...draft, maxTokens: Number(e.target.value) || 2048 })}
              className="w-full rounded-xl border border-hairline bg-inset px-3 py-2 text-xs text-ink-primary"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-4 text-xs text-ink-primary">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
              />
              Slot Enabled
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={draft.fallbackOnError}
                onChange={(e) => setDraft({ ...draft, fallbackOnError: e.target.checked })}
              />
              Auto-fallback on error
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#0071e7] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {saving ? 'Savingâ€¦' : 'Save Slot'}
          </button>
        </div>

        {slots.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2">
            {slots.map((s) => (
              <button
                key={s.slotNumber}
                type="button"
                onClick={() => setDraft(s)}
                className="rounded-xl border border-hairline bg-inset p-3 text-left text-xs"
              >
                <div className="flex items-center justify-between font-bold text-ink-primary">
                  <span>Slot #{s.slotNumber} Â· {s.provider}</span>
                  <span className={s.enabled ? 'text-emerald-700 dark:text-emerald-400' : 'text-ink-muted'}>
                    {s.enabled ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-ink-muted">
                  {s.modelName} Â· P{s.priority} Â· {s.maxTokens} tok
                </div>
              </button>
            ))}
          </div>
        ) : null}
      </form>

      <section className="rounded-2xl border border-hairline bg-surface p-5 space-y-2">
        <h2 className="text-sm font-bold text-ink-primary">Recent AI Execution Events ({events.length})</h2>
        {events.length === 0 ? (
          <p className="py-3 text-xs text-ink-muted">No AI slot events recorded yet.</p>
        ) : (
          events.slice(0, 10).map((ev) => (
            <div
              key={ev.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-inset px-3 py-2 text-xs"
            >
              <span className="font-mono text-ink-primary">
                Slot #{ev.slotNumber} Â· {ev.provider} / {ev.modelName}
              </span>
              <span className="text-ink-muted">
                {ev.status} {ev.latencyMs ? `(${ev.latencyMs}ms)` : ''} Â·{' '}
                {new Date(ev.createdAt).toLocaleTimeString()}
              </span>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
