'use client';

import { useEffect, useRef } from 'react';

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'CODE',
  'PRE',
  'SVG',
  'PATH',
  'TEXTAREA',
  'INPUT',
  'SELECT',
  'OPTION',
]);

const MAX_CACHE_ENTRIES = 1500;
const MAX_BATCH_SIZE = 80;
const MAX_AUTO_WAVES = 6;

interface NodeMeta {
  orig: string;
  applied: string | null;
}

function shouldTranslateString(raw: string): boolean {
  const s = raw.trim();
  if (s.length < 2 || s.length > 2500) return false;
  if (!/[A-Za-z]{2,}/.test(s)) return false;
  if (/^https?:\/\//i.test(s)) return false;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return false;
  if (/^@[A-Za-z0-9_.-]+$/.test(s)) return false;
  if (/^0x[a-fA-F0-9]{6,}$/.test(s)) return false;
  if (/^[A-Z0-9._:/-]{1,14}$/.test(s)) return false;
  return true;
}

function isSkippedElement(el: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (SKIP_TAGS.has(cur.tagName)) return true;
    if (cur.getAttribute('data-no-translate') === 'true') return true;
    cur = cur.parentElement;
  }
  return false;
}

function readCache(code: string): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(`ts_live_tr_${code}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

function writeCache(code: string, map: Record<string, string>): void {
  try {
    const entries = Object.entries(map);
    const bounded =
      entries.length > MAX_CACHE_ENTRIES
        ? Object.fromEntries(entries.slice(-MAX_CACHE_ENTRIES))
        : map;
    window.localStorage.setItem(`ts_live_tr_${code}`, JSON.stringify(bounded));
  } catch {
    // ignore quota errors
  }
}

export function LiveDomTranslator({ locale }: { readonly locale: string }) {
  const nodeMetaRef = useRef(new WeakMap<Text, NodeMeta>());
  const inflightRef = useRef(new Set<string>());
  const isApplyingRef = useRef(false);
  const waveCountRef = useRef(0);

  useEffect(() => {
    const lang = (locale || 'en').toLowerCase();
    waveCountRef.current = 0;

    // Restore original English text nodes when switching back to English
    const restoreOriginals = () => {
      isApplyingRef.current = true;
      try {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode();
        while (node) {
          const textNode = node as Text;
          const meta = nodeMetaRef.current.get(textNode);
          if (meta && meta.applied !== null && textNode.nodeValue === meta.applied) {
            textNode.nodeValue = meta.orig;
            meta.applied = null;
          }
          node = walker.nextNode();
        }
      } finally {
        isApplyingRef.current = false;
      }
    };

    if (lang === 'en') {
      restoreOriginals();
      return;
    }

    const cache = readCache(lang);
    let debounceTimer: number | null = null;
    let cancelled = false;

    const apiBase =
      process.env.NEXT_PUBLIC_API_URL ??
      (window.location.hostname !== 'localhost' ? '/api/v1' : 'http://localhost:4000/api/v1');

    const runPass = () => {
      if (cancelled) return;
      const missing: string[] = [];
      const missingSet = new Set<string>();
      const nodesByOrig = new Map<string, Text[]>();

      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        const textNode = node as Text;
        const parent = textNode.parentElement;
        if (parent && !isSkippedElement(parent)) {
          const rawVal = textNode.nodeValue ?? '';
          const trimmed = rawVal.trim();
          let meta = nodeMetaRef.current.get(textNode);
          if (!meta) {
            meta = { orig: rawVal, applied: null };
            nodeMetaRef.current.set(textNode, meta);
          } else if (rawVal !== meta.orig && rawVal !== meta.applied) {
            // React updated this node with new source text
            meta.orig = rawVal;
            meta.applied = null;
          }

          const origTrimmed = meta.orig.trim();
          if (shouldTranslateString(origTrimmed)) {
            const hit = cache[origTrimmed];
            if (hit && hit !== origTrimmed) {
              if (trimmed !== hit) {
                const leading = meta.orig.match(/^\s*/)?.[0] ?? '';
                const trailing = meta.orig.match(/\s*$/)?.[0] ?? '';
                const nextVal = `${leading}${hit}${trailing}`;
                isApplyingRef.current = true;
                textNode.nodeValue = nextVal;
                meta.applied = nextVal;
                isApplyingRef.current = false;
              }
            } else {
              const inflightKey = `${lang}:${origTrimmed}`;
              if (!inflightRef.current.has(inflightKey) && !missingSet.has(origTrimmed)) {
                missingSet.add(origTrimmed);
                if (missing.length < MAX_BATCH_SIZE) {
                  missing.push(origTrimmed);
                }
              }
              const list = nodesByOrig.get(origTrimmed) ?? [];
              list.push(textNode);
              nodesByOrig.set(origTrimmed, list);
            }
          }
        }
        node = walker.nextNode();
      }

      if (missing.length === 0 || waveCountRef.current >= MAX_AUTO_WAVES) return;
      waveCountRef.current += 1;

      for (const s of missing) inflightRef.current.add(`${lang}:${s}`);
      void fetch(`${apiBase}/i18n/auto-translate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang, texts: missing }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { translations?: Record<string, string> } | null) => {
          if (cancelled || !data?.translations) return;
          let updated = false;
          for (const [src, tr] of Object.entries(data.translations)) {
            if (tr && tr.trim()) {
              cache[src] = tr.trim();
              updated = true;
              const nodes = nodesByOrig.get(src) ?? [];
              for (const tn of nodes) {
                const meta = nodeMetaRef.current.get(tn);
                if (!meta) continue;
                const leading = meta.orig.match(/^\s*/)?.[0] ?? '';
                const trailing = meta.orig.match(/\s*$/)?.[0] ?? '';
                const nextVal = `${leading}${tr.trim()}${trailing}`;
                isApplyingRef.current = true;
                tn.nodeValue = nextVal;
                meta.applied = nextVal;
                isApplyingRef.current = false;
              }
            }
          }
          if (updated) {
            writeCache(lang, cache);
            if (missingSet.size > MAX_BATCH_SIZE && waveCountRef.current < MAX_AUTO_WAVES) {
              schedulePass();
            }
          }
        })
        .catch(() => undefined)
        .finally(() => {
          for (const s of missing) inflightRef.current.delete(`${lang}:${s}`);
        });
    };

    const schedulePass = () => {
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(runPass, 180);
    };

    schedulePass();

    const observer = new MutationObserver(() => {
      if (isApplyingRef.current) return;
      schedulePass();
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      cancelled = true;
      observer.disconnect();
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
    };
  }, [locale]);

  return null;
}
