import { useEffect, useRef, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import type { Book, BookNote } from '../db/db';
import { useToast } from '../context/ToastContext';
import {
  QUOTE_CARD_ASPECTS,
  QUOTE_CARD_THEMES,
  buildQuoteFilename,
  canvasToPngBlob,
  getAdaptiveCoverSwatch,
  loadCorsSafeCoverImage,
  renderQuoteCard,
  type QuoteCardAspect,
  type QuoteCardThemeId,
} from '../utils/quoteCardCanvas';
import { Modal } from './Modal';

interface ShareQuoteModalProps {
  open: boolean;
  onClose: () => void;
  book: Book;
  quote: BookNote | null;
}

export function ShareQuoteModal({
  open,
  onClose,
  book,
  quote,
}: ShareQuoteModalProps) {
  const { showToast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [aspect, setAspect] = useState<QuoteCardAspect>('story');
  const [theme, setTheme] = useState<QuoteCardThemeId>('forest');
  const [showMeta, setShowMeta] = useState(true);
  const [coverImage, setCoverImage] = useState<HTMLImageElement | null>(null);
  const [exporting, setExporting] = useState(false);

  const canWebShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function';

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    void loadCorsSafeCoverImage(book.coverUrl).then((img) => {
      if (!cancelled) {
        setCoverImage(img);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [open, book.coverUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!open || !quote || !canvas) return;

    let cancelled = false;
    void renderQuoteCard(canvas, {
      book,
      quote,
      aspect,
      theme,
      showMeta,
      coverImage,
    }).catch(() => {
      if (!cancelled) {
        showToast('Gagal merender kartu kutipan', 'error');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [open, book, quote, aspect, theme, showMeta, coverImage, showToast]);

  const hasMeta = Boolean(
    quote?.pageLabel || quote?.pageNumber || quote?.chapter?.trim(),
  );
  const activeThemeLabel =
    QUOTE_CARD_THEMES.find((t) => t.id === theme)?.label ?? '';

  async function triggerDownload(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Gambar kutipan disimpan');
  }

  async function handleDownload() {
    const canvas = canvasRef.current;
    if (!canvas || exporting) return;
    setExporting(true);
    try {
      const blob = await canvasToPngBlob(canvas);
      await triggerDownload(blob, buildQuoteFilename(book.title, aspect));
    } catch {
      showToast('Gagal menyimpan gambar', 'error');
    } finally {
      setExporting(false);
    }
  }

  async function handleShare() {
    const canvas = canvasRef.current;
    if (!canvas || exporting) return;
    setExporting(true);
    try {
      const blob = await canvasToPngBlob(canvas);
      const filename = buildQuoteFilename(book.title, aspect);
      const file = new File([blob], filename, { type: 'image/png' });

      if (canWebShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: book.title,
        });
      } else {
        await triggerDownload(blob, filename);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      try {
        const blob = await canvasToPngBlob(canvas);
        await triggerDownload(blob, buildQuoteFilename(book.title, aspect));
      } catch {
        showToast('Gagal membagikan gambar', 'error');
      }
    } finally {
      setExporting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Bagikan Kutipan"
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-center rounded-xl bg-elevated p-3">
          <canvas
            ref={canvasRef}
            className="max-h-[44dvh] w-auto max-w-full rounded-lg shadow-md"
          />
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-elevated p-1">
          {(Object.keys(QUOTE_CARD_ASPECTS) as QuoteCardAspect[]).map((key) => {
            const active = aspect === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setAspect(key)}
                aria-pressed={active}
                className={`min-h-10 rounded-md px-3 text-[13px] font-medium transition-colors duration-150 ease-out ${
                  active
                    ? 'bg-card text-ink shadow-sm'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {QUOTE_CARD_ASPECTS[key].label}
              </button>
            );
          })}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-medium text-ink">Tema</span>
            <span className="text-ink-muted">{activeThemeLabel}</span>
          </div>
          <div className="flex items-center gap-2.5">
            {QUOTE_CARD_THEMES.map((item) => {
              const active = theme === item.id;
              const swatchColor =
                item.id === 'cover'
                  ? getAdaptiveCoverSwatch(book.title, coverImage)
                  : item.swatch;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTheme(item.id)}
                  aria-label={`Tema ${item.label}`}
                  aria-pressed={active}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full transition-transform duration-150 ease-out active:scale-95"
                >
                  <span
                    style={{ backgroundColor: swatchColor }}
                    className={`h-8 w-8 rounded-full border border-line ${
                      active
                        ? 'ring-2 ring-accent ring-offset-2 ring-offset-card'
                        : ''
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {hasMeta && (
          <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-[14px] text-ink-secondary">
            <input
              type="checkbox"
              checked={showMeta}
              onChange={(e) => setShowMeta(e.target.checked)}
              className="h-4 w-4 rounded border-line accent-accent"
            />
            <span>Tampilkan bab & halaman</span>
          </label>
        )}

        <div className="flex items-center gap-2.5 pt-1">
          {canWebShare ? (
            <>
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleShare()}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover disabled:opacity-60"
              >
                <Share2 className="h-4 w-4" />
                <span>Bagikan</span>
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleDownload()}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line bg-card px-4 text-[15px] font-medium text-ink transition-colors duration-200 ease-out hover:bg-elevated disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                <span>Simpan PNG</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleDownload()}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-[15px] font-medium text-accent-ink transition-colors duration-200 ease-out hover:bg-accent-hover disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              <span>Simpan PNG</span>
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
