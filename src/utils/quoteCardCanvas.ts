import type { Book, BookNote } from '../db/db';
import { getBookCoverPlaceholder } from './format';

export type QuoteCardAspect = 'story' | 'feed';
export type QuoteCardThemeId = 'forest' | 'paper' | 'midnight' | 'amber' | 'cover';

export interface QuoteCardThemeOption {
  id: QuoteCardThemeId;
  label: string;
  swatch: string;
}

export interface QuoteCardRenderOptions {
  book: Pick<Book, 'title' | 'author' | 'coverUrl'>;
  quote: Pick<BookNote, 'content' | 'chapter' | 'pageNumber' | 'pageLabel'>;
  aspect: QuoteCardAspect;
  theme: QuoteCardThemeId;
  showMeta: boolean;
  coverImage: HTMLImageElement | null;
}

interface CardPalette {
  bgTop: string;
  bgBottom: string;
  cardBg: string;
  cardBorder: string;
  quoteText: string;
  titleText: string;
  metaText: string;
  accent: string;
  watermarkText: string;
}

export const QUOTE_CARD_ASPECTS: Record<
  QuoteCardAspect,
  { width: number; height: number; label: string }
> = {
  story: { width: 1080, height: 1920, label: 'Story 9:16' },
  feed: { width: 1080, height: 1350, label: 'Feed 4:5' },
};

export const QUOTE_CARD_THEMES: QuoteCardThemeOption[] = [
  { id: 'forest', label: 'Hutan', swatch: '#14533c' },
  { id: 'paper', label: 'Kertas', swatch: '#f4efe4' },
  { id: 'midnight', label: 'Malam', swatch: '#151c19' },
  { id: 'amber', label: 'Senja', swatch: '#523021' },
  { id: 'cover', label: 'Sampul', swatch: '#2b332e' },
];

const STATIC_PALETTES: Record<Exclude<QuoteCardThemeId, 'cover'>, CardPalette> = {
  forest: {
    bgTop: '#0e3a29',
    bgBottom: '#071e15',
    cardBg: '#14533c',
    cardBorder: 'rgba(255, 255, 255, 0.13)',
    quoteText: '#f6f7f5',
    titleText: '#ffffff',
    metaText: 'rgba(237, 242, 238, 0.74)',
    accent: '#5bc498',
    watermarkText: 'rgba(237, 242, 238, 0.58)',
  },
  paper: {
    bgTop: '#e7e2d7',
    bgBottom: '#d9d2c3',
    cardBg: '#faf8f3',
    cardBorder: 'rgba(19, 25, 22, 0.09)',
    quoteText: '#161b18',
    titleText: '#131916',
    metaText: '#5c6860',
    accent: '#14533c',
    watermarkText: 'rgba(19, 25, 22, 0.48)',
  },
  midnight: {
    bgTop: '#090d0b',
    bgBottom: '#131b18',
    cardBg: '#151c19',
    cardBorder: 'rgba(255, 255, 255, 0.10)',
    quoteText: '#edf2ee',
    titleText: '#f5f8f6',
    metaText: '#8fa096',
    accent: '#5bc498',
    watermarkText: 'rgba(237, 242, 238, 0.50)',
  },
  amber: {
    bgTop: '#3a2217',
    bgBottom: '#1e110b',
    cardBg: '#523021',
    cardBorder: 'rgba(255, 236, 216, 0.13)',
    quoteText: '#fcf6ee',
    titleText: '#fffaf4',
    metaText: 'rgba(252, 246, 238, 0.72)',
    accent: '#eab054',
    watermarkText: 'rgba(252, 246, 238, 0.55)',
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return [0, 0, l * 100];
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;

  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }

  return [(h / 6) * 360, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  const a = sn * Math.min(ln, 1 - ln);

  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = ln - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };

  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return null;
  const num = Number.parseInt(clean, 16);
  if (Number.isNaN(num)) return null;
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function hexToRgba(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return `rgba(91, 196, 152, ${alpha})`;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function extractDominantHsl(
  bookTitle: string,
  coverImage: HTMLImageElement | null,
): [number, number, number] {
  if (coverImage && coverImage.naturalWidth > 0) {
    try {
      const sample = document.createElement('canvas');
      sample.width = 24;
      sample.height = 24;
      const ctx = sample.getContext('2d');
      if (ctx) {
        ctx.drawImage(coverImage, 0, 0, 24, 24);
        const { data } = ctx.getImageData(0, 0, 24, 24);
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 128) continue;
          rSum += data[i];
          gSum += data[i + 1];
          bSum += data[i + 2];
          count += 1;
        }
        if (count > 0) {
          return rgbToHsl(rSum / count, gSum / count, bSum / count);
        }
      }
    } catch {
      // Fall back to deterministic placeholder color
    }
  }

  const placeholderBg = getBookCoverPlaceholder(bookTitle).bg;
  const rgb = hexToRgb(placeholderBg) ?? [43, 51, 46];
  return rgbToHsl(rgb[0], rgb[1], rgb[2]);
}

function buildAdaptiveCoverPalette(
  bookTitle: string,
  coverImage: HTMLImageElement | null,
): CardPalette {
  const [h, rawS, rawL] = extractDominantHsl(bookTitle, coverImage);
  const s = clamp(rawS, 25, 55);
  const cardL = clamp(rawL, 22, 30);

  return {
    bgTop: hslToHex(h, s, cardL - 8),
    bgBottom: hslToHex(h, s, cardL - 15),
    cardBg: hslToHex(h, s, cardL),
    cardBorder: 'rgba(255, 255, 255, 0.13)',
    quoteText: '#f6f7f5',
    titleText: '#ffffff',
    metaText: 'rgba(237, 242, 238, 0.74)',
    accent: hslToHex(h, Math.min(65, s + 15), 68),
    watermarkText: 'rgba(237, 242, 238, 0.56)',
  };
}

export function getAdaptiveCoverSwatch(
  bookTitle: string,
  coverImage: HTMLImageElement | null,
): string {
  return buildAdaptiveCoverPalette(bookTitle, coverImage).cardBg;
}

export async function loadCorsSafeCoverImage(
  coverUrl?: string,
): Promise<HTMLImageElement | null> {
  if (!coverUrl) return null;

  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;

    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      resolve(result);
    };

    const timeoutId = window.setTimeout(() => finish(null), 4000);

    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (img.naturalWidth === 0 || img.naturalHeight === 0) {
        finish(null);
        return;
      }
      try {
        const probe = document.createElement('canvas');
        probe.width = 1;
        probe.height = 1;
        const ctx = probe.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.drawImage(img, 0, 0, 1, 1);
        ctx.getImageData(0, 0, 1, 1);
        finish(img);
      } catch {
        finish(null);
      }
    };
    img.onerror = () => finish(null);
    img.src = coverUrl;
  });
}

async function ensureFontsReady(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;

  const timeout = new Promise<void>((resolve) => {
    window.setTimeout(resolve, 1200);
  });

  const loads = Promise.allSettled([
    document.fonts.ready,
    document.fonts.load('500 44px "Newsreader"'),
    document.fonts.load('700 32px "Plus Jakarta Sans"'),
  ]).then(() => undefined);

  await Promise.race([loads, timeout]);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, width, height, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function truncateLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  const trimmed = text.trim();
  if (ctx.measureText(trimmed).width <= maxWidth) return trimmed;
  let result = trimmed;
  while (result.length > 0 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return result ? `${result.trimEnd()}…` : '…';
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim();
    if (!trimmed) {
      if (lines.length > 0 && lines[lines.length - 1] !== '') {
        lines.push('');
      }
      continue;
    }

    const words = trimmed.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
        continue;
      }

      if (currentLine) {
        lines.push(currentLine);
        currentLine = '';
      }

      if (ctx.measureText(word).width <= maxWidth) {
        currentLine = word;
      } else {
        let chunk = '';
        for (const char of word) {
          if (ctx.measureText(chunk + char).width <= maxWidth) {
            chunk += char;
          } else {
            if (chunk) lines.push(chunk);
            chunk = char;
          }
        }
        currentLine = chunk;
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }
  }

  while (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }

  return lines.length > 0 ? lines : [''];
}

function wrapUpToMaxLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const all = wrapTextLines(ctx, text, maxWidth);
  if (all.length <= maxLines) return all;
  const clamped = all.slice(0, maxLines);
  clamped[maxLines - 1] = truncateLine(ctx, clamped[maxLines - 1], maxWidth);
  return clamped;
}

function drawBookCoverThumb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  bookTitle: string,
  coverImage: HTMLImageElement | null,
): void {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  drawRoundedRectPath(ctx, x, y, width, height, 10);
  ctx.fillStyle = '#1c2622';
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, x, y, width, height, 10);
  ctx.clip();

  if (coverImage && coverImage.naturalWidth > 0 && coverImage.naturalHeight > 0) {
    const imgRatio = coverImage.naturalWidth / coverImage.naturalHeight;
    const targetRatio = width / height;
    let drawW = width;
    let drawH = height;
    let drawX = x;
    let drawY = y;

    if (imgRatio > targetRatio) {
      drawH = height;
      drawW = height * imgRatio;
      drawX = x - (drawW - width) / 2;
    } else {
      drawW = width;
      drawH = width / imgRatio;
      drawY = y - (drawH - height) / 2;
    }
    ctx.drawImage(coverImage, drawX, drawY, drawW, drawH);
  } else {
    const placeholder = getBookCoverPlaceholder(bookTitle);
    ctx.fillStyle = placeholder.bg;
    ctx.fillRect(x, y, width, height);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.5;
    drawRoundedRectPath(ctx, x + 6, y + 6, width - 12, height - 12, 4);
    ctx.stroke();

    ctx.fillStyle = placeholder.text;
    ctx.font = '500 32px "Newsreader", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(placeholder.initials, x + width / 2, y + height / 2 + 2);
  }

  const spineGrad = ctx.createLinearGradient(x, y, x + 12, y);
  spineGrad.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  spineGrad.addColorStop(0.45, 'rgba(0, 0, 0, 0.16)');
  spineGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spineGrad;
  ctx.fillRect(x, y, 12, height);
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, x, y, width, height, 10);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawMiniBookIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const halfW = size / 2;
  ctx.beginPath();
  ctx.moveTo(x + halfW, y + 3);
  ctx.lineTo(x + halfW, y + size - 2);
  ctx.moveTo(x + halfW, y + 4);
  ctx.quadraticCurveTo(x + halfW * 0.5, y + 1, x + 1, y + 3);
  ctx.lineTo(x + 1, y + size - 3);
  ctx.quadraticCurveTo(x + halfW * 0.5, y + size - 5, x + halfW, y + size - 2);
  ctx.moveTo(x + halfW, y + 4);
  ctx.quadraticCurveTo(x + halfW * 1.5, y + 1, x + size - 1, y + 3);
  ctx.lineTo(x + size - 1, y + size - 3);
  ctx.quadraticCurveTo(x + halfW * 1.5, y + size - 5, x + halfW, y + size - 2);
  ctx.stroke();
  ctx.restore();
}

export async function renderQuoteCard(
  canvas: HTMLCanvasElement,
  options: QuoteCardRenderOptions,
): Promise<void> {
  await ensureFontsReady();

  const { book, quote, aspect, theme, showMeta, coverImage } = options;
  const dims = QUOTE_CARD_ASPECTS[aspect];
  const palette =
    theme === 'cover'
      ? buildAdaptiveCoverPalette(book.title, coverImage)
      : STATIC_PALETTES[theme];

  canvas.width = dims.width;
  canvas.height = dims.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Backdrop gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, dims.height);
  bgGrad.addColorStop(0, palette.bgTop);
  bgGrad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, dims.width, dims.height);

  // Subtle centered radial glow
  const glow = ctx.createRadialGradient(
    dims.width / 2,
    dims.height * 0.45,
    40,
    dims.width / 2,
    dims.height * 0.45,
    dims.width * 0.72,
  );
  glow.addColorStop(0, hexToRgba(palette.accent, 0.12));
  glow.addColorStop(1, hexToRgba(palette.accent, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, dims.width, dims.height);

  // Card geometry
  const isStory = aspect === 'story';
  const cardWidth = isStory ? 880 : 900;
  const minCardHeight = isStory ? 620 : 560;
  const maxCardHeight = isStory ? 1320 : 1090;
  const padX = 64;
  const padY = 58;
  const contentWidth = cardWidth - padX * 2;

  const coverW = 86;
  const coverH = 126;
  const headerHeight = 128;
  const headerToQuoteGap = 54;
  const quoteToFooterGap = 50;
  const footerHeight = 52;
  const quoteGlyphHeight = 44;

  const maxQuoteHeight =
    maxCardHeight -
    padY * 2 -
    headerHeight -
    headerToQuoteGap -
    quoteGlyphHeight -
    quoteToFooterGap -
    footerHeight;

  // Auto-size quote typography
  const quoteContent = quote.content.trim();
  const fontSizes = [56, 50, 44, 38, 33, 28];
  let chosenFontSize = fontSizes[fontSizes.length - 1];
  let quoteLines: string[] = [];

  for (const size of fontSizes) {
    ctx.font = `400 ${size}px "Newsreader", Georgia, serif`;
    const lineHeight = Math.round(size * 1.44);
    const wrapped = wrapTextLines(ctx, quoteContent, contentWidth);
    const totalH = wrapped.length * lineHeight;
    if (totalH <= maxQuoteHeight) {
      chosenFontSize = size;
      quoteLines = wrapped;
      break;
    }
    if (size === fontSizes[fontSizes.length - 1]) {
      chosenFontSize = size;
      const maxLines = Math.max(1, Math.floor(maxQuoteHeight / lineHeight));
      quoteLines = wrapUpToMaxLines(ctx, quoteContent, contentWidth, maxLines);
    }
  }

  const quoteLineHeight = Math.round(chosenFontSize * 1.44);
  const quoteBlockHeight = quoteLines.length * quoteLineHeight;

  const naturalCardHeight =
    padY * 2 +
    headerHeight +
    headerToQuoteGap +
    quoteGlyphHeight +
    quoteBlockHeight +
    quoteToFooterGap +
    footerHeight;

  const cardHeight = clamp(naturalCardHeight, minCardHeight, maxCardHeight);
  const cardX = Math.round((dims.width - cardWidth) / 2);
  const cardY = Math.round((dims.height - cardHeight) / 2);

  // Floating card surface
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 20;
  drawRoundedRectPath(ctx, cardX, cardY, cardWidth, cardHeight, 38);
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, cardX, cardY, cardWidth, cardHeight, 38);
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // Header: Cover + Book Title & Author
  const innerX = cardX + padX;
  const headerY = cardY + padY;

  drawBookCoverThumb(
    ctx,
    innerX,
    headerY,
    coverW,
    coverH,
    book.title,
    coverImage,
  );

  const titleX = innerX + coverW + 28;
  const titleMaxW = contentWidth - coverW - 28;
  ctx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
  const titleLines = wrapUpToMaxLines(ctx, book.title, titleMaxW, 2);
  const titleLineHeight = 40;
  const authorLineHeight = 32;
  const titleAuthorGap = 6;
  const metaBlockH =
    titleLines.length * titleLineHeight + titleAuthorGap + authorLineHeight;
  let metaCursorY = headerY + Math.max(0, (coverH - metaBlockH) / 2);

  ctx.fillStyle = palette.titleText;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  for (const line of titleLines) {
    ctx.fillText(line, titleX, metaCursorY);
    metaCursorY += titleLineHeight;
  }

  ctx.font = '500 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = palette.metaText;
  const authorLine = truncateLine(ctx, book.author || 'Penulis tidak diketahui', titleMaxW);
  ctx.fillText(authorLine, titleX, metaCursorY + titleAuthorGap);

  // Center quote vertically in available middle space
  const middleTop = headerY + headerHeight + headerToQuoteGap;
  const footerY = cardY + cardHeight - padY - footerHeight;
  const middleBottom = footerY - quoteToFooterGap;
  const totalQuoteVisualH = quoteGlyphHeight + quoteBlockHeight;
  const quoteStartY = Math.max(
    middleTop,
    Math.round(middleTop + (middleBottom - middleTop - totalQuoteVisualH) / 2),
  );

  // Editorial opening quote mark accent
  ctx.save();
  ctx.fillStyle = palette.accent;
  ctx.font = '600 72px "Newsreader", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('“', innerX - 4, quoteStartY - 16);
  ctx.restore();

  // Quote body
  ctx.save();
  ctx.fillStyle = palette.quoteText;
  ctx.font = `400 ${chosenFontSize}px "Newsreader", Georgia, serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  let lineY = quoteStartY + quoteGlyphHeight;
  for (const line of quoteLines) {
    if (line !== '') {
      ctx.fillText(line, innerX, lineY);
    }
    lineY += quoteLineHeight;
  }
  ctx.restore();

  // Footer divider
  ctx.save();
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, footerY);
  ctx.lineTo(innerX + contentWidth, footerY);
  ctx.stroke();
  ctx.restore();

  // Footer right: Catatan Buku watermark
  const footerTextY = footerY + 28;
  ctx.save();
  ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = palette.watermarkText;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const brandLabel = 'Catatan Buku';
  const brandWidth = ctx.measureText(brandLabel).width;
  ctx.fillText(brandLabel, innerX + contentWidth, footerTextY);
  drawMiniBookIcon(
    ctx,
    innerX + contentWidth - brandWidth - 30,
    footerTextY - 11,
    22,
    palette.watermarkText,
  );
  ctx.restore();

  // Footer left: Page & Chapter
  if (showMeta) {
    const parts: string[] = [];
    if (quote.pageLabel || quote.pageNumber) {
      parts.push(`Hal. ${quote.pageLabel ?? quote.pageNumber}`);
    }
    if (quote.chapter && quote.chapter.trim()) {
      parts.push(quote.chapter.trim());
    }
    if (parts.length > 0) {
      ctx.save();
      ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = palette.metaText;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const maxMetaW = contentWidth - brandWidth - 64;
      const metaLabel = truncateLine(ctx, parts.join(' · '), maxMetaW);
      ctx.fillText(metaLabel, innerX, footerTextY);
      ctx.restore();
    }
  }
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Gagal membuat gambar PNG'));
          return;
        }
        resolve(blob);
      },
      'image/png',
      1,
    );
  });
}

export function buildQuoteFilename(
  bookTitle: string,
  aspect: QuoteCardAspect,
): string {
  const slug = bookTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `kutipan-${slug || 'buku'}-${aspect}.png`;
}
