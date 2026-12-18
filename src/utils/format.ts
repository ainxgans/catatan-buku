import type { BookStatus } from '../db/db';

export const BOOK_STATUS_LABELS: Record<BookStatus, string> = {
  reading: 'Sedang dibaca',
  tbr: 'Ingin dibaca',
  finished: 'Selesai',
  dnf: 'Berhenti',
};

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return [hours, minutes, seconds].map((v) => String(v).padStart(2, '0')).join(':');
}

export function formatDurationHuman(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe < 60) {
    return `${safe} dtk`;
  }
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (hours === 0) {
    return `${minutes} mnt`;
  }
  if (minutes === 0) {
    return `${hours} jam`;
  }
  return `${hours}j ${minutes}m`;
}

export function formatEtaHours(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return '-';
  const totalMinutes = Math.round(hours * 60);
  if (totalMinutes < 60) {
    return `~${Math.max(1, totalMinutes)} mnt`;
  }
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m > 0 ? `~${h}j ${m}m` : `~${h} jam`;
}

export function formatDateId(timestamp: number): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestamp));
}

export function formatDateTimeId(timestamp: number): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function toLocalDateKey(timestamp: number): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function calculatePagesPerHour(
  pagesRead: number,
  durationSeconds: number,
): number | null {
  if (pagesRead <= 0 || durationSeconds <= 0) {
    return null;
  }
  const hours = durationSeconds / 3600;
  const speed = pagesRead / hours;
  return Number.isFinite(speed) ? speed : null;
}

export function calculateProgressPercent(currentPage: number, totalPages: number): number {
  if (totalPages <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((currentPage / totalPages) * 100)));
}

const COVER_PALETTES = [
  { bg: '#14533c', text: '#f6f7f5' },
  { bg: '#1e3a5f', text: '#f6f7f5' },
  { bg: '#6b2737', text: '#f6f7f5' },
  { bg: '#2d3a3a', text: '#f6f7f5' },
  { bg: '#3c325c', text: '#f6f7f5' },
  { bg: '#2b332e', text: '#f6f7f5' },
];

export function getBookCoverPlaceholder(title: string): {
  bg: string;
  text: string;
  initials: string;
} {
  let hash = 0;
  for (let i = 0; i < title.length; i += 1) {
    hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
  }
  const palette = COVER_PALETTES[hash % COVER_PALETTES.length];
  const words = title.trim().split(/\s+/).filter(Boolean);
  const initials =
    words.length >= 2
      ? `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase()
      : (words[0]?.slice(0, 2) ?? 'BK').toUpperCase();
  return { ...palette, initials };
}

const ROMAN_REGEX =
  /^m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/i;

export function isValidRomanNumeral(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return ROMAN_REGEX.test(trimmed);
}

export function sanitizePositiveIntInput(raw: string): string {
  return raw.replace(/\D/g, '').replace(/^0+/, '');
}

export function sanitizePageInput(raw: string): string {
  const cleaned = raw.replace(/\s+/g, '');
  return cleaned.replace(/^0+(?=[0-9ivxlcdm])/i, '');
}

export interface ParsedPageInput {
  pageNumber: number;
  pageLabel?: string;
}

export function parsePageInput(
  raw: string,
  allowZero = true,
): ParsedPageInput | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return allowZero ? { pageNumber: 0, pageLabel: undefined } : null;
  }

  if (/^\d+$/.test(trimmed)) {
    const num = Number.parseInt(trimmed, 10);
    if (!Number.isFinite(num)) return null;
    if (!allowZero && num < 1) return null;
    return { pageNumber: num, pageLabel: undefined };
  }

  if (isValidRomanNumeral(trimmed)) {
    return { pageNumber: 0, pageLabel: trimmed.toLowerCase() };
  }

  return null;
}

export function formatPageDisplay(pageNumber: number, pageLabel?: string): string {
  return pageLabel || String(pageNumber);
}
