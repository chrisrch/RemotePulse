import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

type ToastKind = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastContextValue {
  showToast: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const styles: Record<ToastKind, string> = {
  success: 'border-emerald-200/80 bg-white text-slate-800',
  error: 'border-rose-200/80 bg-white text-slate-800',
  info: 'border-slate-200 bg-white text-slate-800',
};
const icons: Record<ToastKind, { name: IconName; cls: string }> = {
  success: { name: 'check', cls: 'bg-emerald-50 text-emerald-600' },
  error: { name: 'alert', cls: 'bg-rose-50 text-rose-600' },
  info: { name: 'info', cls: 'bg-slate-100 text-slate-600' },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col gap-2.5 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[22rem]">
        {toasts.map((t) => {
          const ic = icons[t.kind];
          return (
            <div
              key={t.id}
              role="status"
              className={`animate-toast-in pointer-events-none flex items-start gap-3 rounded-xl border px-4 py-3 shadow-lg shadow-slate-900/5 ${styles[t.kind]}`}
            >
              <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${ic.cls}`}>
                <Icon name={ic.name} size={14} />
              </span>
              <span className="pt-0.5 text-sm leading-snug">{t.message}</span>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
