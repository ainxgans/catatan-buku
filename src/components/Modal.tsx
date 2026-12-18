import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  maxWidthClass?: string;
}

function isPointerOutside(e: PointerEvent, dialog: HTMLDialogElement): boolean {
  const rect = dialog.getBoundingClientRect();
  return (
    e.clientX < rect.left ||
    e.clientX > rect.right ||
    e.clientY < rect.top ||
    e.clientY > rect.bottom
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-md',
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onCloseRef.current();
    };

    dialog.addEventListener('close', handleClose);

    // Fallback for browsers without native closedby="any"
    let pressedOutside = false;
    const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isPointerOutside(e, dialog);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isPointerOutside(e, dialog)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    if (!supportsClosedBy) {
      dialog.addEventListener('pointerdown', handlePointerDown);
      dialog.addEventListener('pointerup', handlePointerUp);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener('pointerdown', handlePointerDown);
        dialog.removeEventListener('pointerup', handlePointerUp);
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      className={`m-auto mb-0 w-full ${maxWidthClass} rounded-t-xl border border-line bg-card p-0 text-ink shadow-2xl sm:mb-auto sm:rounded-xl`}
    >
      <div className="flex max-h-[88dvh] flex-col pb-[env(safe-area-inset-bottom)] sm:pb-0">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h1
            id={titleId}
            className="font-serif text-[20px] font-medium tracking-[-0.015em] text-ink"
          >
            {title}
          </h1>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Tutup"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-secondary transition-colors duration-200 ease-out hover:bg-elevated hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </dialog>
  );
}
