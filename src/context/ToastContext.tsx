import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

type ToastVariant = 'success' | 'error' | 'info';

interface ToastMessage {
  id: number;
  text: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (text: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, variant: ToastVariant = 'success') => {
    if (timeoutRef.current) {
      window.clearTimeout(timeoutRef.current);
    }
    setToast({ id: Date.now(), text, variant });
    timeoutRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const Icon =
    toast?.variant === 'error'
      ? AlertCircle
      : toast?.variant === 'info'
        ? Info
        : CheckCircle2;

  const toneClass =
    toast?.variant === 'error'
      ? 'bg-danger-soft text-danger border-danger/25'
      : toast?.variant === 'info'
        ? 'bg-elevated text-ink border-line'
        : 'bg-success-soft text-success border-success/25';

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-20 z-50 mx-auto flex max-w-md justify-center px-4 md:bottom-6"
        >
          <div
            className={`pointer-events-auto flex items-center gap-2 rounded-lg border px-4 py-2.5 text-[15px] font-medium shadow-lg ${toneClass}`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{toast.text}</span>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return ctx;
}
