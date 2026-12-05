import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'info' | 'warning';

export interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
  duration?: number;
}

interface ToastItem extends ToastInput {
  id: number;
  tone: ToastTone;
}

interface ToastContextValue {
  toast: (input: ToastInput) => number;
  dismissToast: (id: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_STYLES: Record<ToastTone, string> = {
  success: 'border-teal-200 bg-white text-ink-900',
  error: 'border-rose-200 bg-white text-ink-900',
  info: 'border-navy-900/15 bg-white text-ink-900',
  warning: 'border-amber-200 bg-white text-ink-900',
};

const TONE_ICON_STYLES: Record<ToastTone, string> = {
  success: 'bg-teal-50 text-teal-600',
  error: 'bg-rose-50 text-rose-600',
  info: 'bg-paper-100 text-navy-800',
  warning: 'bg-amber-50 text-amber-700',
};

function ToastIcon({ tone }: { tone: ToastTone }) {
  if (tone === 'success') return <CheckCircle2 aria-hidden="true" size={18} />;
  if (tone === 'error') return <AlertTriangle aria-hidden="true" size={18} />;
  if (tone === 'warning') return <AlertTriangle aria-hidden="true" size={18} />;
  return <Info aria-hidden="true" size={18} />;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counter = useRef(0);
  const timers = useRef(new Map<number, number>());

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (input: ToastInput) => {
      counter.current += 1;
      const id = counter.current;
      const item: ToastItem = { ...input, id, tone: input.tone ?? 'info' };
      setToasts((current) => [...current.slice(-3), item]);
      const timer = window.setTimeout(
        () => dismissToast(id),
        input.duration ?? (item.tone === 'error' ? 7000 : 4500),
      );
      timers.current.set(id, timer);
      return id;
    },
    [dismissToast],
  );

  useEffect(() => {
    const activeTimers = timers.current;
    return () => {
      for (const timer of activeTimers.values()) window.clearTimeout(timer);
      activeTimers.clear();
    };
  }, []);

  const value = useMemo(() => ({ toast, dismissToast }), [toast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-4 top-4 z-[100] flex flex-col items-end gap-2 sm:left-auto sm:right-6 sm:top-6 sm:w-[24rem]"
        aria-live="polite"
        aria-atomic="false"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            className={`pointer-events-auto flex w-full items-start gap-3 rounded-2xl border p-4 shadow-[0_18px_50px_-24px_rgba(15,30,51,0.5)] ${TONE_STYLES[item.tone]}`}
            role={item.tone === 'error' ? 'alert' : 'status'}
          >
            <span
              className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full ${TONE_ICON_STYLES[item.tone]}`}
            >
              <ToastIcon tone={item.tone} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-5">{item.title}</p>
              {item.description ? (
                <p className="mt-0.5 text-sm leading-5 text-ink-600">{item.description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              className="rounded-full p-1 text-ink-500 transition hover:bg-paper-100 hover:text-ink-900"
              aria-label="Dismiss notification"
            >
              <X aria-hidden="true" size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider.');
  return context;
}
