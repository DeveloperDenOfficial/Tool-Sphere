'use client';

import React, { useEffect, useRef } from 'react';
import { EditorState, type Extension } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, placeholder as cmPlaceholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { defaultHighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { json } from '@codemirror/lang-json';
import { sql } from '@codemirror/lang-sql';
import { xml } from '@codemirror/lang-xml';
import { html } from '@codemirror/lang-html';
import { markdown } from '@codemirror/lang-markdown';

export type CodeLanguage = 'json' | 'sql' | 'xml' | 'html' | 'markdown' | 'plain';

function getLanguageExtension(lang: CodeLanguage): Extension {
  switch (lang) {
    case 'json':
      return json();
    case 'sql':
      return sql();
    case 'xml':
      return xml();
    case 'html':
      return html();
    case 'markdown':
      return markdown();
    default:
      return [];
  }
}

interface CodeEditorProps {
  readonly value: string;
  readonly onChange?: (next: string) => void;
  readonly language?: CodeLanguage;
  readonly readOnly?: boolean;
  readonly placeholder?: string;
  readonly ariaLabel?: string;
}

export function CodeEditor({
  value,
  onChange,
  language = 'plain',
  readOnly = false,
  placeholder = '',
  ariaLabel = 'Code editor',
}: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const theme = EditorView.theme({
      '&': {
        backgroundColor: 'var(--bg-inset)',
        color: 'var(--ink-primary)',
        fontFamily: 'var(--font-mono)',
        fontSize: '13px',
        minHeight: '260px',
        maxHeight: '420px',
        borderRadius: '0.375rem',
        border: '1px solid var(--border-hairline)',
      },
      '.cm-scroller': { overflow: 'auto', fontFamily: 'var(--font-mono)' },
      '.cm-content': { padding: '10px 0', minHeight: '260px' },
      '.cm-gutters': {
        backgroundColor: 'var(--bg-surface)',
        color: 'var(--ink-muted)',
        borderRight: '1px solid var(--border-hairline)',
      },
      '&.cm-focused': { outline: '2px solid var(--signal-accent)', outlineOffset: '-1px' },
    });

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        getLanguageExtension(language),
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
        EditorView.lineWrapping,
        ...(placeholder ? [cmPlaceholder(placeholder)] : []),
        theme,
        EditorView.updateListener.of((update) => {
          if (update.docChanged && onChangeRef.current) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: host });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Recreate editor when language or readOnly changes
  }, [language, readOnly, placeholder]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  return <div ref={hostRef} aria-label={ariaLabel} className="w-full" />;
}
