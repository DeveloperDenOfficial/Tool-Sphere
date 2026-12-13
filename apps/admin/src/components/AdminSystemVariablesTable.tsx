'use client';

import { ADMIN_MAX_PAGE_SIZE, PaginationBar } from '@toolsphere/ui';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { pushAdminToast } from './AdminToastHost';

interface SystemVariableRow {
  id: string;
  key: string;
  value: string;
  valueType: 'STRING' | 'NUMBER' | 'BOOLEAN' | 'JSON';
  category: string;
  description: string | null;
  isPublic: boolean;
  updatedAt: string;
}

export function AdminSystemVariablesTable() {
  const [rows, setRows] = useState<SystemVariableRow[]>([]);
  const [page, setPage] = useState(1);
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const [valueType, setValueType] = useState<'STRING' | 'NUMBER' | 'BOOLEAN' | 'JSON'>('STRING');
  const [category, setCategory] = useState('GENERAL');
  const [description, setDescription] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await adminFetch<{ items: SystemVariableRow[] }>('/admin/system-variables');
      setRows(res.items ?? []);
    } catch (e) {
      pushAdminToast('error', e instanceof Error ? e.message : 'Failed to load system variables');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminFetch(`/admin/system-variables/${encodeURIComponent(key.trim().toUpperCase())}`, {
        method: 'PUT',
        body: JSON.stringify({
          value,
          valueType,
          category: category.trim() || 'GENERAL',
          description: description.trim() || null,
        }),
      });
      setKey('');
      setValue('');
      setDescription('');
      pushAdminToast('success', 'System variable saved');
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleDelete = async (varKey: string) => {
    try {
      await adminFetch(`/admin/system-variables/${encodeURIComponent(varKey)}`, { method: 'DELETE' });
      pushAdminToast('success', `Deleted ${varKey}`);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const slice = rows.slice((page - 1) * ADMIN_MAX_PAGE_SIZE, page * ADMIN_MAX_PAGE_SIZE);

  return (
    <section className="rounded-2xl border border-hairline bg-surface p-5 space-y-4">
      <h2 className="text-sm font-bold text-ink-primary">Normalized System Variables ({rows.length})</h2>
      <form onSubmit={(e) => void handleSave(e)} className="grid grid-cols-1 md:grid-cols-5 gap-3">
        <input
          required
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="MAX_BATCH_FILES"
          className="rounded-xl border border-hairline bg-inset px-3 py-2 text-xs font-mono text-ink-primary"
        />
        <input
          required
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Value"
          className="rounded-xl border border-hairline bg-inset px-3 py-2 text-xs text-ink-primary"
        />
        <select
          value={valueType}
          onChange={(e) => setValueType(e.target.value as SystemVariableRow['valueType'])}
          className="rounded-xl border border-hairline bg-inset px-3 py-2 text-xs text-ink-primary"
        >
          <option value="STRING">STRING</option>
          <option value="NUMBER">NUMBER</option>
          <option value="BOOLEAN">BOOLEAN</option>
          <option value="JSON">JSON</option>
        </select>
        <input
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder="Category"
          className="rounded-xl border border-hairline bg-inset px-3 py-2 text-xs text-ink-primary"
        />
        <button
          type="submit"
          className="rounded-xl bg-[#0071e7] px-4 py-2 text-xs font-semibold text-white"
        >
          Save Variable
        </button>
      </form>

      <div className="space-y-2">
        {slice.length === 0 ? (
          <p className="py-4 text-center text-xs text-ink-muted">No custom system variables yet.</p>
        ) : (
          slice.map((row) => (
            <div
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-inset px-3.5 py-2.5 text-xs"
            >
              <button
                type="button"
                onClick={() => {
                  setKey(row.key);
                  setValue(row.value);
                  setValueType(row.valueType);
                  setCategory(row.category);
                  setDescription(row.description ?? '');
                }}
                className="text-left"
              >
                <span className="font-mono font-bold text-ink-primary">{row.key}</span>
                <span className="mx-2 text-ink-muted">=</span>
                <span className="font-mono text-ink-muted">{row.value}</span>
                <span className="ml-2 rounded bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted">
                  {row.valueType} Â· {row.category}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(row.key)}
                className="text-xs font-semibold text-rose-700 dark:text-rose-400 hover:underline"
              >
                Delete
              </button>
            </div>
          ))
        )}
      </div>
      <PaginationBar page={page} pageSize={ADMIN_MAX_PAGE_SIZE} totalCount={rows.length} onPageChange={setPage} />
    </section>
  );
}
