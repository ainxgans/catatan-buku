import type { Book, BookNote } from '../db/db';
import { getBookCoverPlaceholder } from './format';

export type QuoteCardAspect = 'story' | 'feed' | 'square';
export type QuoteCardLayoutId = 'card' | 'editorial' | 'minimal' | 'poster';
export type QuoteCardThemeId =
  | 'forest'
  | 'paper'
  | 'midnight'
  | 'amber'
  | 'cover'
  | 'marine'
  | 'gallery'
  | 'wine'
  | 'sage'
  | 'cobalt';
export type QuoteCardFontId =
  | 'newsreader'
  | 'playfair'
  | 'jakarta'
  | 'space'
  | 'typewriter';

export interface QuoteCardLayoutOption {
  id: QuoteCardLayoutId;
  label: string;
}

export interface QuoteCardThemeOption {
  id: QuoteCardThemeId;
  label: string;
  swatch: string;
}

export interface QuoteCardFontOption {
  id: QuoteCardFontId;
  label: string;
  cssFamily: string;
  previewItalic?: boolean;
  canvasFamily: string;
  canvasStyle: string;
  glyphStyle: string;
  sizes: number[];
  lineHeightRatio: number;
  loadSpec: string;
  glyphLoadSpec: string;
}

export interface QuoteCardRenderOptions {
  book: Pick<Book, 'title' | 'author' | 'coverUrl'>;
  quote: Pick<BookNote, 'content' | 'chapter' | 'pageNumber' | 'pageLabel'>;
  aspect: QuoteCardAspect;
  layout?: QuoteCardLayoutId;
  theme: QuoteCardThemeId;
  font?: QuoteCardFontId;
  showMeta: boolean;
  coverImage: HTMLImageElement | null;
}

interface CardPalette {
  bgTop: string;
  bgBottom: string;
  cardBg: string;
  cardBorder: string;
  fullBleedTop: string;
  fullBleedBottom: string;
  quoteText: string;
  titleText: string;
  metaText: string;
  accent: string;
  watermarkText: string;
  isLight: boolean;
}

export const QUOTE_CARD_ASPECTS: Record<
  QuoteCardAspect,
  { width: number; height: number; label: string }
> = {
  story: { width: 1080, height: 1920, label: 'Story 9:16' },
  feed: { width: 1080, height: 1350, label: 'Feed 4:5' },
  square: { width: 1080, height: 1080, label: 'Persegi 1:1' },
};

export const QUOTE_CARD_LAYOUTS: QuoteCardLayoutOption[] = [
  { id: 'card', label: 'Kartu' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'minimal', label: 'Minimalis' },
  { id: 'poster', label: 'Poster' },
];

export const QUOTE_CARD_THEMES: QuoteCardThemeOption[] = [
  { id: 'forest', label: 'Hutan', swatch: '#14533c' },
  { id: 'paper', label: 'Kertas', swatch: '#f4efe4' },
  { id: 'midnight', label: 'Malam', swatch: '#151c19' },
  { id: 'amber', label: 'Senja', swatch: '#523021' },
  { id: 'cover', label: 'Sampul', swatch: '#2b332e' },
  { id: 'marine', label: 'Samudra', swatch: '#102a43' },
  { id: 'gallery', label: 'Galeri', swatch: '#f5f7fa' },
  { id: 'wine', label: 'Burgundi', swatch: '#431522' },
  { id: 'sage', label: 'Lumut', swatch: '#edf3ee' },
  { id: 'cobalt', label: 'Kobalt', swatch: '#18358a' },
];

export const QUOTE_CARD_FONTS: QuoteCardFontOption[] = [
  {
    id: 'newsreader',
    label: 'Buku',
    cssFamily: '"Newsreader", Georgia, serif',
    canvasFamily: '"Newsreader", Georgia, serif',
    canvasStyle: '400',
    glyphStyle: '600',
    sizes: [56, 50, 44, 38, 33, 28],
    lineHeightRatio: 1.44,
    loadSpec: '400 44px "Newsreader"',
    glyphLoadSpec: '600 72px "Newsreader"',
  },
  {
    id: 'playfair',
    label: 'Klasik',
    cssFamily: '"Playfair Display", Georgia, serif',
    previewItalic: true,
    canvasFamily: '"Playfair Display", Georgia, serif',
    canvasStyle: 'italic 500',
    glyphStyle: '600',
    sizes: [54, 48, 42, 36, 31, 27],
    lineHeightRatio: 1.42,
    loadSpec: 'italic 500 44px "Playfair Display"',
    glyphLoadSpec: '600 72px "Playfair Display"',
  },
  {
    id: 'jakarta',
    label: 'Modern',
    cssFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
    canvasFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
    canvasStyle: '500',
    glyphStyle: '700',
    sizes: [50, 44, 38, 34, 30, 26],
    lineHeightRatio: 1.44,
    loadSpec: '500 44px "Plus Jakarta Sans"',
    glyphLoadSpec: '700 72px "Plus Jakarta Sans"',
  },
  {
    id: 'space',
    label: 'Poster',
    cssFamily: '"Space Grotesk", system-ui, sans-serif',
    canvasFamily: '"Space Grotesk", system-ui, sans-serif',
    canvasStyle: '500',
    glyphStyle: '700',
    sizes: [52, 46, 40, 35, 30, 26],
    lineHeightRatio: 1.38,
    loadSpec: '500 44px "Space Grotesk"',
    glyphLoadSpec: '700 72px "Space Grotesk"',
  },
  {
    id: 'typewriter',
    label: 'Ketik',
    cssFamily: '"Courier Prime", monospace',
    canvasFamily: '"Courier Prime", "Courier New", monospace',
    canvasStyle: '400',
    glyphStyle: '400',
    sizes: [42, 38, 34, 30, 27, 24],
    lineHeightRatio: 1.54,
    loadSpec: '400 38px "Courier Prime"',
    glyphLoadSpec: '400 64px "Courier Prime"',
  },
];

const STATIC_PALETTES: Record<Exclude<QuoteCardThemeId, 'cover'>, CardPalette> = {
  forest: {
    bgTop: '#0e3a29',
    bgBottom: '#071e15',
    cardBg: '#14533c',
    cardBorder: 'rgba(255, 255, 255, 0.13)',
    fullBleedTop: '#124a35',
    fullBleedBottom: '#0a291d',
    quoteText: '#f6f7f5',
    titleText: '#ffffff',
    metaText: 'rgba(237, 242, 238, 0.74)',
    accent: '#5bc498',
    watermarkText: 'rgba(237, 242, 238, 0.58)',
    isLight: false,
  },
  paper: {
    bgTop: '#e7e2d7',
    bgBottom: '#d9d2c3',
    cardBg: '#faf8f3',
    cardBorder: 'rgba(19, 25, 22, 0.09)',
    fullBleedTop: '#faf7f0',
    fullBleedBottom: '#efe9dc',
    quoteText: '#161b18',
    titleText: '#131916',
    metaText: '#5c6860',
    accent: '#14533c',
    watermarkText: 'rgba(19, 25, 22, 0.48)',
    isLight: true,
  },
  midnight: {
    bgTop: '#090d0b',
    bgBottom: '#131b18',
    cardBg: '#151c19',
    cardBorder: 'rgba(255, 255, 255, 0.10)',
    fullBleedTop: '#141a17',
    fullBleedBottom: '#0b0f0d',
    quoteText: '#edf2ee',
    titleText: '#f5f8f6',
    metaText: '#8fa096',
    accent: '#5bc498',
    watermarkText: 'rgba(237, 242, 238, 0.50)',
    isLight: false,
  },
  amber: {
    bgTop: '#3a2217',
    bgBottom: '#1e110b',
    cardBg: '#523021',
    cardBorder: 'rgba(255, 236, 216, 0.13)',
    fullBleedTop: '#4a2b1d',
    fullBleedBottom: '#26150d',
    quoteText: '#fcf6ee',
    titleText: '#fffaf4',
    metaText: 'rgba(252, 246, 238, 0.72)',
    accent: '#eab054',
    watermarkText: 'rgba(252, 246, 238, 0.55)',
    isLight: false,
  },
  marine: {
    bgTop: '#081828',
    bgBottom: '#0d2137',
    cardBg: '#102a43',
    cardBorder: 'rgba(224, 238, 252, 0.12)',
    fullBleedTop: '#0e243a',
    fullBleedBottom: '#081624',
    quoteText: '#f0f6fc',
    titleText: '#ffffff',
    metaText: 'rgba(224, 238, 252, 0.74)',
    accent: '#7cc4fa',
    watermarkText: 'rgba(224, 238, 252, 0.56)',
    isLight: false,
  },
  gallery: {
    bgTop: '#e4e8ee',
    bgBottom: '#d7dde6',
    cardBg: '#f5f7fa',
    cardBorder: 'rgba(17, 22, 27, 0.10)',
    fullBleedTop: '#f7f8fa',
    fullBleedBottom: '#ebeff5',
    quoteText: '#11161b',
    titleText: '#0d1217',
    metaText: '#52606d',
    accent: '#1d4ed8',
    watermarkText: 'rgba(17, 22, 27, 0.48)',
    isLight: true,
  },
  wine: {
    bgTop: '#2b0c15',
    bgBottom: '#19070c',
    cardBg: '#431522',
    cardBorder: 'rgba(253, 240, 242, 0.13)',
    fullBleedTop: '#3b111d',
    fullBleedBottom: '#21080f',
    quoteText: '#fdf6f7',
    titleText: '#ffffff',
    metaText: 'rgba(253, 240, 242, 0.74)',
    accent: '#e8a3b2',
    watermarkText: 'rgba(253, 240, 242, 0.56)',
    isLight: false,
  },
  sage: {
    bgTop: '#d7e3d9',
    bgBottom: '#c8d8cb',
    cardBg: '#edf3ee',
    cardBorder: 'rgba(20, 38, 29, 0.10)',
    fullBleedTop: '#eff5f0',
    fullBleedBottom: '#e2ece4',
    quoteText: '#14261d',
    titleText: '#102018',
    metaText: '#4d6357',
    accent: '#1f6347',
    watermarkText: 'rgba(20, 38, 29, 0.50)',
    isLight: true,
  },
  cobalt: {
    bgTop: '#102463',
    bgBottom: '#0a1845',
    cardBg: '#18358a',
    cardBorder: 'rgba(235, 241, 255, 0.14)',
    fullBleedTop: '#16307d',
    fullBleedBottom: '#0d1e52',
    quoteText: '#ffffff',
    titleText: '#ffffff',
    metaText: 'rgba(235, 241, 255, 0.76)',
    accent: '#f6d860',
    watermarkText: 'rgba(235, 241, 255, 0.58)',
    isLight: false,
  },
};

let cachedGrainCanvas: HTMLCanvasElement | null = null;

function getGrainCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedGrainCanvas) return cachedGrainCanvas;

  const grain = document.createElement('canvas');
  grain.width = 128;
  grain.height = 128;
  const gCtx = grain.getContext('2d');
  if (!gCtx) return null;

  const imgData = gCtx.createImageData(128, 128);
  const { data } = imgData;
  let seed = 1337;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = seed & 255;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  gCtx.putImageData(imgData, 0, 0);
  cachedGrainCanvas = grain;
  return grain;
}

function drawSubtleGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  const grain = getGrainCanvas();
  if (!grain) return;
  const pattern = ctx.createPattern(grain, 'repeat');
  if (!pattern) return;

  ctx.save();
  ctx.globalAlpha = 0.028;
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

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
    fullBleedTop: hslToHex(h, s, cardL - 2),
    fullBleedBottom: hslToHex(h, s, cardL - 12),
    quoteText: '#f6f7f5',
    titleText: '#ffffff',
    metaText: 'rgba(237, 242, 238, 0.74)',
    accent: hslToHex(h, Math.min(65, s + 15), 68),
    watermarkText: 'rgba(237, 242, 238, 0.56)',
    isLight: false,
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

function getFontConfig(fontId: QuoteCardFontId): QuoteCardFontOption {
  return QUOTE_CARD_FONTS.find((f) => f.id === fontId) ?? QUOTE_CARD_FONTS[0];
}

async function ensureFontsReady(fontId: QuoteCardFontId): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;

  const fontCfg = getFontConfig(fontId);
  const timeout = new Promise<void>((resolve) => {
    window.setTimeout(resolve, 1500);
  });

  const loads = Promise.allSettled([
    document.fonts.ready,
    document.fonts.load(fontCfg.loadSpec),
    document.fonts.load(fontCfg.glyphLoadSpec),
    document.fonts.load('700 32px "Plus Jakarta Sans"'),
    document.fonts.load('500 24px "Plus Jakarta Sans"'),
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

function fitQuoteLines(
  ctx: CanvasRenderingContext2D,
  quoteContent: string,
  maxWidth: number,
  maxHeight: number,
  fontCfg: QuoteCardFontOption,
): { fontSize: number; lineHeight: number; lines: string[] } {
  const sizes = fontCfg.sizes;
  let chosenFontSize = sizes[sizes.length - 1];
  let lines: string[] = [];

  for (const size of sizes) {
    ctx.font = `${fontCfg.canvasStyle} ${size}px ${fontCfg.canvasFamily}`;
    const lineHeight = Math.round(size * fontCfg.lineHeightRatio);
    const wrapped = wrapTextLines(ctx, quoteContent, maxWidth);
    const totalH = wrapped.length * lineHeight;
    if (totalH <= maxHeight) {
      chosenFontSize = size;
      lines = wrapped;
      break;
    }
    if (size === sizes[sizes.length - 1]) {
      chosenFontSize = size;
      const maxLines = Math.max(1, Math.floor(maxHeight / lineHeight));
      lines = wrapUpToMaxLines(ctx, quoteContent, maxWidth, maxLines);
    }
  }

  return {
    fontSize: chosenFontSize,
    lineHeight: Math.round(chosenFontSize * fontCfg.lineHeightRatio),
    lines,
  };
}

function formatQuoteMeta(
  quote: Pick<BookNote, 'chapter' | 'pageNumber' | 'pageLabel'>,
  showMeta: boolean,
): string | null {
  if (!showMeta) return null;
  const parts: string[] = [];
  if (quote.pageLabel || quote.pageNumber) {
    parts.push(`Hal. ${quote.pageLabel ?? quote.pageNumber}`);
  }
  if (quote.chapter && quote.chapter.trim()) {
    parts.push(quote.chapter.trim());
  }
  return parts.length > 0 ? parts.join(' · ') : null;
}

function drawBookCoverThumb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  bookTitle: string,
  coverImage: HTMLImageElement | null,
  radius = 10,
): void {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  drawRoundedRectPath(ctx, x, y, width, height, radius);
  ctx.fillStyle = '#1c2622';
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, x, y, width, height, radius);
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
    drawRoundedRectPath(ctx, x + 5, y + 5, width - 10, height - 10, 4);
    ctx.stroke();

    ctx.fillStyle = placeholder.text;
    const initialsFontSize = Math.max(20, Math.round(width * 0.36));
    ctx.font = `500 ${initialsFontSize}px "Newsreader", Georgia, serif`;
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
  drawRoundedRectPath(ctx, x, y, width, height, radius);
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

function drawBrandWatermark(
  ctx: CanvasRenderingContext2D,
  rightX: number,
  centerY: number,
  color: string,
  fontSize = 22,
): number {
  ctx.save();
  ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const brandLabel = 'Catatan Buku';
  const brandWidth = ctx.measureText(brandLabel).width;
  ctx.fillText(brandLabel, rightX, centerY);
  drawMiniBookIcon(
    ctx,
    rightX - brandWidth - fontSize - 8,
    centerY - fontSize / 2,
    fontSize,
    color,
  );
  ctx.restore();
  return brandWidth;
}

function drawBlurredCoverBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  coverImage: HTMLImageElement,
): void {
  const step1 = document.createElement('canvas');
  step1.width = 24;
  step1.height = 36;
  const s1 = step1.getContext('2d');

  const step2 = document.createElement('canvas');
  step2.width = 72;
  step2.height = 108;
  const s2 = step2.getContext('2d');

  if (!s1 || !s2) return;

  s1.imageSmoothingEnabled = true;
  s1.imageSmoothingQuality = 'high';
  s1.drawImage(coverImage, 0, 0, step1.width, step1.height);

  s2.imageSmoothingEnabled = true;
  s2.imageSmoothingQuality = 'high';
  s2.drawImage(step1, 0, 0, step2.width, step2.height);

  const imgRatio = coverImage.naturalWidth / coverImage.naturalHeight;
  const targetRatio = width / height;
  let drawW = width;
  let drawH = height;
  let drawX = 0;
  let drawY = 0;

  if (imgRatio > targetRatio) {
    drawH = height;
    drawW = height * imgRatio;
    drawX = -(drawW - width) / 2;
  } else {
    drawW = width;
    drawH = width / imgRatio;
    drawY = -(drawH - height) / 2;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(step2, drawX - 20, drawY - 20, drawW + 40, drawH + 40);
  ctx.restore();
}

function renderCardLayout(
  ctx: CanvasRenderingContext2D,
  dims: { width: number; height: number },
  aspect: QuoteCardAspect,
  palette: CardPalette,
  fontCfg: QuoteCardFontOption,
  book: QuoteCardRenderOptions['book'],
  quote: QuoteCardRenderOptions['quote'],
  showMeta: boolean,
  coverImage: HTMLImageElement | null,
): void {
  const bgGrad = ctx.createLinearGradient(0, 0, 0, dims.height);
  bgGrad.addColorStop(0, palette.bgTop);
  bgGrad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, dims.width, dims.height);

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

  const isStory = aspect === 'story';
  const isSquare = aspect === 'square';
  const cardWidth = isStory ? 880 : 900;
  const minCardHeight = isStory ? 620 : isSquare ? 520 : 560;
  const maxCardHeight = isStory ? 1320 : isSquare ? 880 : 1090;
  const padX = 64;
  const padY = isSquare ? 50 : 58;
  const contentWidth = cardWidth - padX * 2;

  const coverW = 86;
  const coverH = 126;
  const headerHeight = 128;
  const headerToQuoteGap = isSquare ? 42 : 54;
  const quoteToFooterGap = isSquare ? 40 : 50;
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

  const fitted = fitQuoteLines(
    ctx,
    quote.content.trim(),
    contentWidth,
    maxQuoteHeight,
    fontCfg,
  );
  const quoteBlockHeight = fitted.lines.length * fitted.lineHeight;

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

  drawSubtleGrain(ctx, dims.width, dims.height);

  ctx.save();
  drawRoundedRectPath(ctx, cardX, cardY, cardWidth, cardHeight, 38);
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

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
  const authorLine = truncateLine(
    ctx,
    book.author || 'Penulis tidak diketahui',
    titleMaxW,
  );
  ctx.fillText(authorLine, titleX, metaCursorY + titleAuthorGap);

  const middleTop = headerY + headerHeight + headerToQuoteGap;
  const footerY = cardY + cardHeight - padY - footerHeight;
  const middleBottom = footerY - quoteToFooterGap;
  const totalQuoteVisualH = quoteGlyphHeight + quoteBlockHeight;
  const quoteStartY = Math.max(
    middleTop,
    Math.round(middleTop + (middleBottom - middleTop - totalQuoteVisualH) / 2),
  );

  ctx.save();
  ctx.fillStyle = palette.accent;
  ctx.font = `${fontCfg.glyphStyle} 72px ${fontCfg.canvasFamily}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('“', innerX - 4, quoteStartY - 16);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = palette.quoteText;
  ctx.font = `${fontCfg.canvasStyle} ${fitted.fontSize}px ${fontCfg.canvasFamily}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  let lineY = quoteStartY + quoteGlyphHeight;
  for (const line of fitted.lines) {
    if (line !== '') {
      ctx.fillText(line, innerX, lineY);
    }
    lineY += fitted.lineHeight;
  }
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, footerY);
  ctx.lineTo(innerX + contentWidth, footerY);
  ctx.stroke();
  ctx.restore();

  const footerTextY = footerY + 28;
  const brandWidth = drawBrandWatermark(
    ctx,
    innerX + contentWidth,
    footerTextY,
    palette.watermarkText,
    22,
  );

  const metaLabel = formatQuoteMeta(quote, showMeta);
  if (metaLabel) {
    ctx.save();
    ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = palette.metaText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const maxMetaW = contentWidth - brandWidth - 64;
    ctx.fillText(truncateLine(ctx, metaLabel, maxMetaW), innerX, footerTextY);
    ctx.restore();
  }
}

function renderEditorialLayout(
  ctx: CanvasRenderingContext2D,
  dims: { width: number; height: number },
  aspect: QuoteCardAspect,
  palette: CardPalette,
  fontCfg: QuoteCardFontOption,
  book: QuoteCardRenderOptions['book'],
  quote: QuoteCardRenderOptions['quote'],
  showMeta: boolean,
  coverImage: HTMLImageElement | null,
): void {
  const bgGrad = ctx.createLinearGradient(0, 0, 0, dims.height);
  bgGrad.addColorStop(0, palette.fullBleedTop);
  bgGrad.addColorStop(1, palette.fullBleedBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, dims.width, dims.height);
  drawSubtleGrain(ctx, dims.width, dims.height);

  const marginX = 84;
  const padY = aspect === 'story' ? 112 : aspect === 'square' ? 76 : 92;
  const contentWidth = dims.width - marginX * 2;

  // Top editorial bar
  const topBarY = padY;
  const metaLabel = formatQuoteMeta(quote, showMeta);

  ctx.save();
  ctx.fillStyle = palette.accent;
  drawRoundedRectPath(ctx, marginX, topBarY, 52, 4, 2);
  ctx.fill();
  ctx.restore();

  if (metaLabel) {
    ctx.save();
    ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = palette.metaText;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      truncateLine(ctx, metaLabel, contentWidth - 80),
      marginX + contentWidth,
      topBarY + 2,
    );
    ctx.restore();
  }

  const topRuleY = topBarY + 28;
  ctx.save();
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(marginX, topRuleY);
  ctx.lineTo(marginX + contentWidth, topRuleY);
  ctx.stroke();
  ctx.restore();

  // Bottom bar geometry
  const coverW = 58;
  const coverH = 84;
  const bottomBarHeight = coverH;
  const bottomBarY = dims.height - padY - bottomBarHeight;
  const bottomRuleY = bottomBarY - 28;

  const quoteGlyphHeight = 68;
  const quoteZoneTop = topRuleY + 48;
  const quoteZoneBottom = bottomRuleY - 48;
  const maxQuoteHeight = Math.max(160, quoteZoneBottom - quoteZoneTop - quoteGlyphHeight);

  const fitted = fitQuoteLines(
    ctx,
    quote.content.trim(),
    contentWidth,
    maxQuoteHeight,
    fontCfg,
  );
  const quoteBlockHeight = fitted.lines.length * fitted.lineHeight;
  const totalQuoteVisualH = quoteGlyphHeight + quoteBlockHeight;
  const quoteStartY = Math.max(
    quoteZoneTop,
    Math.round(quoteZoneTop + (quoteZoneBottom - quoteZoneTop - totalQuoteVisualH) / 2),
  );

  ctx.save();
  ctx.fillStyle = hexToRgba(palette.accent, 0.85);
  ctx.font = `${fontCfg.glyphStyle} 104px ${fontCfg.canvasFamily}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('“', marginX - 6, quoteStartY - 26);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = palette.quoteText;
  ctx.font = `${fontCfg.canvasStyle} ${fitted.fontSize}px ${fontCfg.canvasFamily}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  let lineY = quoteStartY + quoteGlyphHeight;
  for (const line of fitted.lines) {
    if (line !== '') {
      ctx.fillText(line, marginX, lineY);
    }
    lineY += fitted.lineHeight;
  }
  ctx.restore();

  // Bottom rule + book info + watermark
  ctx.save();
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(marginX, bottomRuleY);
  ctx.lineTo(marginX + contentWidth, bottomRuleY);
  ctx.stroke();
  ctx.restore();

  drawBookCoverThumb(
    ctx,
    marginX,
    bottomBarY,
    coverW,
    coverH,
    book.title,
    coverImage,
    7,
  );

  const watermarkCenterY = bottomBarY + coverH / 2;
  const brandWidth = drawBrandWatermark(
    ctx,
    marginX + contentWidth,
    watermarkCenterY,
    palette.watermarkText,
    22,
  );

  const infoX = marginX + coverW + 22;
  const infoMaxW = contentWidth - coverW - 22 - brandWidth - 52;
  ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
  const titleLine = truncateLine(ctx, book.title, infoMaxW);
  ctx.font = '500 21px "Plus Jakarta Sans", system-ui, sans-serif';
  const authorLine = truncateLine(
    ctx,
    book.author || 'Penulis tidak diketahui',
    infoMaxW,
  );

  const infoBlockH = 32 + 4 + 26;
  const infoTopY = bottomBarY + Math.max(0, (coverH - infoBlockH) / 2);

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = palette.titleText;
  ctx.fillText(titleLine, infoX, infoTopY);

  ctx.font = '500 21px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = palette.metaText;
  ctx.fillText(authorLine, infoX, infoTopY + 36);
  ctx.restore();
}

function renderMinimalLayout(
  ctx: CanvasRenderingContext2D,
  dims: { width: number; height: number },
  aspect: QuoteCardAspect,
  palette: CardPalette,
  fontCfg: QuoteCardFontOption,
  book: QuoteCardRenderOptions['book'],
  quote: QuoteCardRenderOptions['quote'],
  showMeta: boolean,
): void {
  const bgGrad = ctx.createLinearGradient(0, 0, 0, dims.height);
  bgGrad.addColorStop(0, palette.fullBleedTop);
  bgGrad.addColorStop(1, palette.fullBleedBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, dims.width, dims.height);
  drawSubtleGrain(ctx, dims.width, dims.height);

  const marginX = 110;
  const contentWidth = dims.width - marginX * 2;
  const padY = aspect === 'story' ? 120 : aspect === 'square' ? 76 : 96;
  const centerX = dims.width / 2;

  const metaLabel = formatQuoteMeta(quote, showMeta);
  const footerHeight = metaLabel ? 72 : 36;
  const footerBottomY = dims.height - padY;
  const dividerGap = 44;
  const dividerH = 2;
  const bookInfoGap = 32;
  const bookInfoH = 72;
  const glyphH = 56;

  const topLimit = padY;
  const bottomLimit = footerBottomY - footerHeight - 36;
  const maxQuoteHeight = Math.max(
    140,
    bottomLimit - topLimit - glyphH - dividerGap - dividerH - bookInfoGap - bookInfoH,
  );

  const fitted = fitQuoteLines(
    ctx,
    quote.content.trim(),
    contentWidth,
    maxQuoteHeight,
    fontCfg,
  );
  const quoteBlockHeight = fitted.lines.length * fitted.lineHeight;

  const totalCenterH =
    glyphH + quoteBlockHeight + dividerGap + dividerH + bookInfoGap + bookInfoH;
  const startY = Math.max(
    topLimit,
    Math.round(topLimit + (bottomLimit - topLimit - totalCenterH) / 2),
  );

  // Centered opening quote ornament
  ctx.save();
  ctx.fillStyle = palette.accent;
  ctx.font = `${fontCfg.glyphStyle} 84px ${fontCfg.canvasFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('“', centerX, startY - 18);
  ctx.restore();

  // Centered quote text
  ctx.save();
  ctx.fillStyle = palette.quoteText;
  ctx.font = `${fontCfg.canvasStyle} ${fitted.fontSize}px ${fontCfg.canvasFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  let lineY = startY + glyphH;
  for (const line of fitted.lines) {
    if (line !== '') {
      ctx.fillText(line, centerX, lineY);
    }
    lineY += fitted.lineHeight;
  }
  ctx.restore();

  // Short centered accent divider
  const dividerY = startY + glyphH + quoteBlockHeight + dividerGap;
  ctx.save();
  ctx.fillStyle = palette.accent;
  drawRoundedRectPath(ctx, centerX - 32, dividerY, 64, dividerH, 1);
  ctx.fill();
  ctx.restore();

  // Centered book title & author
  const bookInfoY = dividerY + dividerH + bookInfoGap;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = palette.titleText;
  ctx.fillText(truncateLine(ctx, book.title, contentWidth), centerX, bookInfoY);

  ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = palette.metaText;
  ctx.fillText(
    truncateLine(ctx, book.author || 'Penulis tidak diketahui', contentWidth),
    centerX,
    bookInfoY + 38,
  );
  ctx.restore();

  // Bottom centered meta & watermark
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (metaLabel) {
    ctx.font = '500 21px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = palette.metaText;
    ctx.fillText(
      truncateLine(ctx, metaLabel, contentWidth),
      centerX,
      footerBottomY - 46,
    );
  }
  ctx.font = '600 21px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = palette.watermarkText;
  ctx.fillText('Catatan Buku', centerX, footerBottomY - 12);
  ctx.restore();
}

function renderPosterLayout(
  ctx: CanvasRenderingContext2D,
  dims: { width: number; height: number },
  aspect: QuoteCardAspect,
  palette: CardPalette,
  fontCfg: QuoteCardFontOption,
  book: QuoteCardRenderOptions['book'],
  quote: QuoteCardRenderOptions['quote'],
  showMeta: boolean,
  coverImage: HTMLImageElement | null,
): void {
  // Base backdrop
  if (coverImage && coverImage.naturalWidth > 0 && coverImage.naturalHeight > 0) {
    drawBlurredCoverBackdrop(ctx, dims.width, dims.height, coverImage);
    const scrim = ctx.createLinearGradient(0, 0, 0, dims.height);
    scrim.addColorStop(0, 'rgba(10, 14, 12, 0.56)');
    scrim.addColorStop(0.5, 'rgba(10, 14, 12, 0.68)');
    scrim.addColorStop(1, 'rgba(10, 14, 12, 0.84)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, dims.width, dims.height);

    const tint = ctx.createRadialGradient(
      dims.width * 0.5,
      dims.height * 0.35,
      60,
      dims.width * 0.5,
      dims.height * 0.35,
      dims.width * 0.85,
    );
    tint.addColorStop(0, hexToRgba(palette.bgTop, 0.28));
    tint.addColorStop(1, hexToRgba(palette.bgBottom, 0.38));
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, dims.width, dims.height);
  } else {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, dims.height);
    bgGrad.addColorStop(0, palette.isLight ? '#17231e' : palette.bgTop);
    bgGrad.addColorStop(1, palette.isLight ? '#0b110e' : palette.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, dims.width, dims.height);

    const glow = ctx.createRadialGradient(
      dims.width * 0.25,
      dims.height * 0.22,
      40,
      dims.width * 0.35,
      dims.height * 0.4,
      dims.width * 0.85,
    );
    glow.addColorStop(0, hexToRgba(palette.accent, 0.24));
    glow.addColorStop(1, hexToRgba(palette.accent, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, dims.width, dims.height);
  }

  const marginX = 84;
  const padY = aspect === 'story' ? 108 : aspect === 'square' ? 72 : 88;
  const contentWidth = dims.width - marginX * 2;
  const isSquare = aspect === 'square';
  const coverW = isSquare ? 82 : 96;
  const coverH = isSquare ? 120 : 140;

  drawBookCoverThumb(
    ctx,
    marginX,
    padY,
    coverW,
    coverH,
    book.title,
    coverImage,
    10,
  );

  const titleX = marginX + coverW + 28;
  const titleMaxW = contentWidth - coverW - 28;
  ctx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
  const titleLines = wrapUpToMaxLines(ctx, book.title, titleMaxW, 2);
  const titleLineHeight = 40;
  const authorLineHeight = 30;
  const metaBlockH = titleLines.length * titleLineHeight + 6 + authorLineHeight;
  let metaCursorY = padY + Math.max(0, (coverH - metaBlockH) / 2);

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffffff';
  for (const line of titleLines) {
    ctx.fillText(line, titleX, metaCursorY);
    metaCursorY += titleLineHeight;
  }

  ctx.font = '500 23px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(240, 245, 242, 0.78)';
  ctx.fillText(
    truncateLine(ctx, book.author || 'Penulis tidak diketahui', titleMaxW),
    titleX,
    metaCursorY + 6,
  );
  ctx.restore();

  const footerHeight = 52;
  const footerY = dims.height - padY - footerHeight;
  const quoteZoneTop = padY + coverH + (isSquare ? 40 : 56);
  const quoteZoneBottom = footerY - (isSquare ? 36 : 48);
  const quoteGlyphHeight = 50;
  const maxQuoteHeight = Math.max(140, quoteZoneBottom - quoteZoneTop - quoteGlyphHeight);

  const fitted = fitQuoteLines(
    ctx,
    quote.content.trim(),
    contentWidth,
    maxQuoteHeight,
    fontCfg,
  );
  const quoteBlockHeight = fitted.lines.length * fitted.lineHeight;
  const totalQuoteVisualH = quoteGlyphHeight + quoteBlockHeight;
  const quoteStartY = Math.max(
    quoteZoneTop,
    Math.round(quoteZoneTop + (quoteZoneBottom - quoteZoneTop - totalQuoteVisualH) / 2),
  );

  const posterAccent = palette.isLight ? '#7dd3fc' : palette.accent;

  ctx.save();
  ctx.fillStyle = posterAccent;
  ctx.font = `${fontCfg.glyphStyle} 82px ${fontCfg.canvasFamily}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('“', marginX - 4, quoteStartY - 18);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#f7f9f8';
  ctx.font = `${fontCfg.canvasStyle} ${fitted.fontSize}px ${fontCfg.canvasFamily}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  let lineY = quoteStartY + quoteGlyphHeight;
  for (const line of fitted.lines) {
    if (line !== '') {
      ctx.fillText(line, marginX, lineY);
    }
    lineY += fitted.lineHeight;
  }
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(marginX, footerY);
  ctx.lineTo(marginX + contentWidth, footerY);
  ctx.stroke();
  ctx.restore();

  const footerTextY = footerY + 28;
  const brandWidth = drawBrandWatermark(
    ctx,
    marginX + contentWidth,
    footerTextY,
    'rgba(240, 245, 242, 0.65)',
    22,
  );

  const metaLabel = formatQuoteMeta(quote, showMeta);
  if (metaLabel) {
    ctx.save();
    ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(240, 245, 242, 0.78)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const maxMetaW = contentWidth - brandWidth - 64;
    ctx.fillText(truncateLine(ctx, metaLabel, maxMetaW), marginX, footerTextY);
    ctx.restore();
  }
}

export async function renderQuoteCard(
  canvas: HTMLCanvasElement,
  options: QuoteCardRenderOptions,
): Promise<void> {
  const layout = options.layout ?? 'card';
  const fontId = options.font ?? 'newsreader';
  await ensureFontsReady(fontId);

  const { book, quote, aspect, theme, showMeta, coverImage } = options;
  const dims = QUOTE_CARD_ASPECTS[aspect];
  const palette =
    theme === 'cover'
      ? buildAdaptiveCoverPalette(book.title, coverImage)
      : STATIC_PALETTES[theme];
  const fontCfg = getFontConfig(fontId);

  canvas.width = dims.width;
  canvas.height = dims.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  switch (layout) {
    case 'editorial':
      renderEditorialLayout(
        ctx,
        dims,
        aspect,
        palette,
        fontCfg,
        book,
        quote,
        showMeta,
        coverImage,
      );
      break;
    case 'minimal':
      renderMinimalLayout(
        ctx,
        dims,
        aspect,
        palette,
        fontCfg,
        book,
        quote,
        showMeta,
      );
      break;
    case 'poster':
      renderPosterLayout(
        ctx,
        dims,
        aspect,
        palette,
        fontCfg,
        book,
        quote,
        showMeta,
        coverImage,
      );
      break;
    case 'card':
    default:
      renderCardLayout(
        ctx,
        dims,
        aspect,
        palette,
        fontCfg,
        book,
        quote,
        showMeta,
        coverImage,
      );
      break;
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
