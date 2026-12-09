import React from 'react';

export interface NoticeProps {
  readonly tone?: 'info' | 'warn' | 'error';
  readonly title?: string;
  readonly children: React.ReactNode;
  readonly action?: React.ReactNode;
}

export function Notice({ tone = 'info', title, children, action }: NoticeProps) {
  const border =
    tone === 'error' ? 'border-danger text-danger' : tone === 'warn' ? 'border-warn' : 'border-hairline';

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-md border bg-surface px-3.5 py-3 text-sm ${border}`}
    >
      <div>
        {title ? <strong className="me-1.5 font-semibold">{title}:</strong> : null}
        <span>{children}</span>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
