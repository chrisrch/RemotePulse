import { useEffect, useState } from 'react';
import { attendanceApi } from '../api/services';
import { Icon } from './ui/Icon';

interface Props {
  path: string | null | undefined;
  alt?: string;
  className?: string;
}

/**
 * Displays a JWT-protected proof photo. Fetches with Authorization header,
 * then renders via an object URL (plain <img src="/api/files/..."> would
 * not send the Bearer token).
 */
export function PhotoImage({ path, alt = 'Proof of work', className = '' }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    setFailed(false);
    setUrl(null);
    if (!path) return;

    attendanceApi
      .fetchPhoto(path)
      .then((u) => {
        if (cancelled) {
          URL.revokeObjectURL(u);
          return;
        }
        objectUrl = u;
        setUrl(u);
      })
      .catch(() => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!path || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1 bg-slate-50 text-[10px] font-medium text-slate-400 ring-1 ring-inset ring-slate-200 ${className}`}
      >
        <Icon name={failed ? 'alert' : 'image'} size={16} />
        <span>{failed ? 'Unavailable' : 'No photo'}</span>
      </div>
    );
  }
  if (!url) {
    return <div className={`animate-pulse rounded-lg bg-slate-200/80 ${className}`} />;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Open full size"
        className={`group relative block cursor-zoom-in overflow-hidden rounded-lg ring-1 ring-inset ring-slate-200 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${className}`}
      >
        <img src={url} alt={alt} className="h-full w-full object-cover transition duration-200 group-hover:scale-105" />
        <span className="absolute inset-0 flex items-center justify-center bg-slate-900/0 text-white opacity-0 transition group-hover:bg-slate-900/35 group-hover:opacity-100">
          <Icon name="eye" size={16} />
        </span>
      </button>

      {open && (
        <div
          className="animate-fade-in fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Photo preview"
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close preview"
            className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
          >
            <Icon name="x" size={20} />
          </button>
          <img
            src={url}
            alt={alt}
            onClick={(e) => e.stopPropagation()}
            className="animate-fade-up max-h-[88vh] max-w-full rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}
    </>
  );
}
