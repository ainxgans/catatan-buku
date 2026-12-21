import { useEffect, useRef, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import type { Book, BookNote } from '../db/db';
import { useToast } from '../context/ToastContext';
import {
  QUOTE_CARD_ASPECTS,
  QUOTE_CARD_FONTS,
  QUOTE_CARD_LAYOUTS,
  QUOTE_CARD_THEMES,
  buildQuoteFilename,
  canvasToPngBlob,
  getAdaptiveCoverSwatch,
  loadCorsSafeCoverImage,
  renderQuoteCard,
  type QuoteCardAspect,
  type QuoteCardFontId,
  type QuoteCardLayoutId,
  type QuoteCardThemeId,
} from '../utils/quoteCardCanvas';
import { Modal } from './Modal';

interface ShareQuoteModalProps {
  open: boolean;
  onClose: () => void;
  book: Book;
  quote: BookNote | null;
}

interface QuoteCardPrefs {
  aspect: QuoteCardAspect;
  layout: QuoteCardLayoutId;
  theme: QuoteCardThemeId;
  font: QuoteCardFontId;
}

const PREFS_STORAGE_KEY = 'catatan-buku:quote-card-prefs';

const DEFAULT_PREFS: QuoteCardPrefs = {
  aspect: 'story',
  layout: 'card',
  theme: 'forest',
  font: 'newsreader',
};

function loadSavedPrefs(): QuoteCardPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<QuoteCardPrefs>;

    const aspect: QuoteCardAspect =
      parsed.aspect && parsed.aspect in QUOTE_CARD_ASPECTS
        ? parsed.aspect
        : DEFAULT_PREFS.aspect;
    const layout: QuoteCardLayoutId = QUOTE_CARD_LAYOUTS.some(
      (l) => l.id === parsed.layout,
    )
      ? (parsed.layout as QuoteCardLayoutId)
      : DEFAULT_PREFS.layout;
    const theme: QuoteCardThemeId = QUOTE_CARD_THEMES.some(
      (t) => t.id === parsed.theme,
    )
      ? (parsed.theme as QuoteCardThemeId)
      : DEFAULT_PREFS.theme;
    const font: QuoteCardFontId = QUOTE_CARD_FONTS.some(
      (f) => f.id === parsed.font,
    )
      ? (parsed.font as QuoteCardFontId)
      : DEFAULT_PREFS.font;

    return { aspect, layout, theme, font };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function ShareQuoteModal({
  open,
  onClose,
  book,
  quote,
}: ShareQuoteModalProps) {
  const { showToast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [prefs, setPrefs] = useState<QuoteCardPrefs>(() => loadSavedPrefs());
  const { aspect, layout, theme, font } = prefs;

  const [showMeta, setShowMeta] = useState(true);
  const [coverImage, setCoverImage] = useState<HTMLImageElement | null>(null);
  const [exporting, setExporting] = useState(false);

  const canWebShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function';

  useEffect(() => {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota / private mode failures
    }
  }, [prefs]);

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
      layout,
      theme,
      font,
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
  }, [open, book, quote, aspect, layout, theme, font, showMeta, coverImage, showToast]);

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
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4 md:grid md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] md:items-start md:gap-5 md:space-y-0">
        <div className="flex items-center justify-center rounded-xl bg-elevated p-3">
          <canvas
            ref={canvasRef}
            className="max-h-[38dvh] w-auto max-w-full rounded-lg shadow-md md:max-h-[60dvh]"
          />
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <span className="block text-[13px] font-medium text-ink">
              Ukuran
            </span>
            <div
              role="radiogroup"
              aria-label="Ukuran kartu"
              className="grid grid-cols-3 gap-1 rounded-lg bg-elevated p-1"
            >
              {(Object.keys(QUOTE_CARD_ASPECTS) as QuoteCardAspect[]).map(
                (key) => {
                  const active = aspect === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setPrefs((p) => ({ ...p, aspect: key }))}
                      className={`min-h-10 rounded-md px-2 text-[13px] font-medium transition-colors duration-150 ease-out ${
                        active
                          ? 'bg-card text-ink shadow-sm'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {QUOTE_CARD_ASPECTS[key].label}
                    </button>
                  );
                },
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[13px] font-medium text-ink">
              Gaya
            </span>
            <div
              role="radiogroup"
              aria-label="Gaya tata letak"
              className="grid grid-cols-4 gap-1 rounded-lg bg-elevated p-1"
            >
              {QUOTE_CARD_LAYOUTS.map((item) => {
                const active = layout === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() =>
                      setPrefs((p) => ({ ...p, layout: item.id }))
                    }
                    className={`min-h-10 rounded-md px-2 text-[13px] font-medium transition-colors duration-150 ease-out ${
                      active
                        ? 'bg-card text-ink shadow-sm'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[13px] font-medium text-ink">
              Font
            </span>
            <div
              role="radiogroup"
              aria-label="Pilihan font"
              className="grid grid-cols-5 gap-1 rounded-lg bg-elevated p-1"
            >
              {QUOTE_CARD_FONTS.map((item) => {
                const active = font === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setPrefs((p) => ({ ...p, font: item.id }))}
                    style={{
                      fontFamily: item.cssFamily,
                      fontStyle: item.previewItalic ? 'italic' : 'normal',
                    }}
                    className={`min-h-10 rounded-md px-1.5 text-[13px] font-medium transition-colors duration-150 ease-out ${
                      active
                        ? 'bg-card text-ink shadow-sm'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[13px]">
              <span className="font-medium text-ink">Tema</span>
              <span className="text-ink-muted">{activeThemeLabel}</span>
            </div>
            <div
              role="radiogroup"
              aria-label="Tema warna"
              className="grid grid-cols-5 gap-1.5"
            >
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
                    role="radio"
                    aria-label={`Tema ${item.label}`}
                    aria-checked={active}
                    onClick={() => setPrefs((p) => ({ ...p, theme: item.id }))}
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-lg transition-transform duration-150 ease-out active:scale-95"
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
      </div>
    </Modal>
  );
}
