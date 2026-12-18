import type { ReactNode } from 'react';

interface Props {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: ReactNode;
}

/** Consistent page heading block with optional right-aligned actions. */
export function PageHeader({ title, description, eyebrow, actions }: Props) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && (
          <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">{eyebrow}</div>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
