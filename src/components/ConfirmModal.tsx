import type { ReactNode } from 'react';
import { Modal } from './Modal';

interface ConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  isLoading?: boolean;
  children?: ReactNode;
}

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  destructive = false,
  isLoading = false,
  children,
}: ConfirmModalProps) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="space-y-4">
        <p className="text-[15px] leading-relaxed text-ink-secondary">{message}</p>
        {children}
        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            disabled={isLoading}
            className="min-h-11 rounded-lg border border-line bg-card px-4 py-2.5 text-[15px] font-medium text-ink transition-colors duration-200 ease-out hover:bg-elevated disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => void onConfirm()}
            disabled={isLoading}
            className={`min-h-11 rounded-lg px-4 py-2.5 text-[15px] font-medium transition-colors duration-200 ease-out disabled:opacity-50 ${
              destructive
                ? 'bg-danger-solid text-white hover:opacity-90'
                : 'bg-accent text-accent-ink hover:bg-accent-hover'
            }`}
          >
            {isLoading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
