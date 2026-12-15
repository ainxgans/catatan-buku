# Project Specification: Offline-First Reading Tracker PWA

## 1. Role & Objective

Act as a Senior Frontend Engineer specializing in Progressive Web Apps (PWA), offline-first architecture, and mobile-first UI/UX. Build a lightweight, fast, **100% offline-capable Reading Tracker PWA** where users can track books they are reading, log exact reading positions (page, line, and last word/snippet), run a resilient reading timer, write chapter notes & quotes, view reading statistics, and back up their data locally.

**Language:** Write all code, comments, and technical identifiers in English. Use clean **Indonesian** (or keep strings easy to localize) for the UI copy.

---

## 2. Tech Stack (Strict)

* **Framework:** React 18+ with TypeScript & Vite
* **Styling:** Tailwind CSS + `lucide-react` for icons
* **Local Database:** `dexie` + `dexie-react-hooks` (IndexedDB wrapper)
* **PWA:** `vite-plugin-pwa` (Workbox, `registerType: 'autoUpdate'`)
* **Routing:** `react-router-dom` (or clean state-based/hash routing for seamless offline SPA support)
* **No Backend:** All data is stored locally in IndexedDB. Online features (like book search) must gracefully degrade when offline.

---

## 3. UI/UX & Design Guidelines

* **Mobile-First:** Design primarily for mobile viewports (`max-w-md mx-auto` centered container on desktop with subtle border/shadow, full-bleed on mobile).
* **Navigation:** Fixed **Bottom Navigation Bar** with 4 tabs:
  1. `Library` (Buku)
  2. `Timer` (Baca)
  3. `Stats` (Statistik)
  4. `Settings` (Pengaturan)
* **Aesthetic:** Clean, warm, bookish, minimal, high-contrast typography. Support Light & Dark mode (respect system preference + manual toggle in Settings).
* **Touch-Friendly:** Minimum 44px tap targets, bottom sheets/modals for forms, smooth transitions.

---

## 4. Database Schema (`src/db/db.ts`)

Use **Dexie.js** with the following TypeScript interfaces and tables:

```ts
export type BookStatus = 'tbr' | 'reading' | 'finished' | 'dnf';

export interface Book {
  id?: number;
  title: string;
  author: string;
  totalPages: number;
  currentPage: number;
  currentLine?: number;       // Exact line number last read
  lastSnippet?: string;       // Last few words or sentence read
  status: BookStatus;
  coverUrl?: string;
  createdAt: number;          // Unix timestamp (ms)
  updatedAt: number;          // Unix timestamp (ms)
}

export interface ReadingSession {
  id?: number;
  bookId: number;
  startPage: number;
  endPage: number;
  endLine?: number;
  endSnippet?: string;
  durationSeconds: number;
  startedAt: number;
  endedAt: number;
}

export type NoteType = 'note' | 'quote';

export interface BookNote {
  id?: number;
  bookId: number;
  chapter: string;            // e.g., "Bab 1", "Chapter 3 - Habits", or "Umum"
  pageNumber?: number;
  type: NoteType;
  content: string;
  createdAt: number;
  updatedAt: number;
}
```

**Dexie Indexes:**

* `books: '++id, title, status, updatedAt'`
* `sessions: '++id, bookId, startedAt'`
* `notes: '++id, bookId, chapter, type, createdAt'`

---

## 5. Core Features & Requirements

### A. Library & Book Management

* Filter tabs: `Reading`, `TBR`, `Finished`, `DNF`.
* Book cards display: Cover thumbnail (or generated color placeholder with initials), Title, Author, Progress bar (`currentPage / totalPages` & percentage), and **Last Position badge** (e.g., `Hal. 42 • Baris 12` + truncated `lastSnippet`).
* **Add / Edit Book Modal:**
  * Manual input for all fields.
  * **Optional Online Search:** If `navigator.onLine` is true, show a "Cari via Open Library" search bar that queries `https://openlibrary.org/search.json?q={query}&limit=5` to auto-fill title, author, total pages, and cover URL (`https://covers.openlibrary.org/b/id/{cover_i}-M.jpg`). Hide or disable gracefully when offline.

### B. Resilient Reading Timer & Precision Bookmarking

* Select a book (defaults to the most recently updated `reading` book).
* **CRITICAL Timer Architecture:** Do NOT rely solely on `setInterval` incrementing a counter (mobile browsers pause timers in background/locked screens).
  * Persist active timer state in `localStorage`: `{ bookId, isRunning, startedAt, accumulatedSeconds }`.
  * Calculate displayed elapsed time dynamically as `accumulatedSeconds + (isRunning ? Math.floor((Date.now() - startedAt) / 1000) : 0)`.
* **Screen Wake Lock:** Include a toggle using the browser `navigator.wakeLock.request('screen')` API (with graceful fallback if unsupported) so the screen stays awake during reading.
* **End Session Modal:** Triggered when stopping the timer:
  * Input: `Halaman Terakhir` (pre-filled with book's `currentPage`).
  * Input (optional): `Baris ke-` (`endLine`).
  * Input (optional): `Kata/Kalimat Terakhir` (`endSnippet`).
  * Quick option to mark book as `Finished` if `endPage >= totalPages`.
  * On save: Create `ReadingSession` record, update `Book` (`currentPage`, `currentLine`, `lastSnippet`, `updatedAt`, and `status` if finished), and clear active timer state.

### C. Book Detail: Notes, Quotes & Session History

Clicking a book opens its Detail Page with a header summary (progress, last position, quick "Mulai Baca" button) and 3 sub-tabs:

1. **Notes (Catatan Bab):**
   * Grouped by `chapter` (collapsible or clearly sectioned).
   * Search bar to filter notes by keyword.
   * Add/Edit/Delete note with `chapter`, `pageNumber` (optional), and `content`.
2. **Quotes (Kutipan):**
   * Styled as clean quote cards with page number reference.
   * Add/Edit/Delete quote.
3. **History (Riwayat Sesi):**
   * List of past `ReadingSession` entries showing date, duration, pages read (`startPage -> endPage`), and calculated speed (pages/hour).
   * Ability to delete an erroneous session.

### D. Statistics (`Stats` Tab)

* **Summary Cards:** Total pages read (this month & all-time), total reading time, average reading speed (pages/hour).
* **Reading ETA:** For each currently `reading` book, calculate estimated time remaining based on the user's average reading speed (or that specific book's average speed).
* **Reading Streak & Activity:** Current daily streak count + a simple 30-day or monthly activity heatmap/calendar showing days with at least one reading session.

### E. Data Portability & Settings (`Settings` Tab)

* **Theme Toggle:** Light / Dark / System.
* **Export Backup (JSON):** Dump all `books`, `sessions`, and `notes` into a downloadable `.json` file (`reading-tracker-backup-YYYY-MM-DD.json`).
* **Import Backup (JSON):** File picker to restore data with a confirmation dialog (validate JSON structure before overwriting/merging).
* **Export Notes (Markdown):** Allow exporting a specific book's notes & quotes (or all books) as a clean `.md` file.

### F. PWA & Offline Configuration

* Configure `vite-plugin-pwa` in `vite.config.ts`:
  * `display: 'standalone'`
  * `theme_color` and `background_color` matching the app theme.
  * Include SVG/PNG app icons (`192x192`, `512x512`).
  * Precache all static assets (`**/*.{js,css,html,ico,png,svg}`).
* Display a subtle offline indicator banner/badge when `!navigator.onLine` (reassuring the user that data is still saved locally).

---

## 6. Suggested Folder Structure

```text
src/
├── components/       # Reusable UI components (BottomNav, Modal, BookCard, etc.)
├── db/               # Dexie database setup & helper functions (db.ts, backup.ts)
├── hooks/            # Custom hooks (useTimer, useWakeLock, useOnlineStatus)
├── pages/            # LibraryPage, BookDetailPage, TimerPage, StatsPage, SettingsPage
├── utils/            # Date/time formatters, reading speed/ETA calculators, Markdown exporter
├── App.tsx
└── main.tsx
```

---

## 7. Execution Plan

Please implement this project cleanly in the following order, verifying TypeScript compilation and no console errors along the way:

1. Initialize the Vite + React + TypeScript + Tailwind + `vite-plugin-pwa` project and set up `src/db/db.ts`.
2. Build the Mobile-First App Shell, Bottom Navigation, and `LibraryPage` (CRUD + optional Open Library search).
3. Build `TimerPage` (timestamp-resilient timer + Wake Lock + End Session precision bookmarking modal).
4. Build `BookDetailPage` (Notes grouped by chapter, Quotes, Session History).
5. Build `StatsPage` (metrics, ETA, streak/heatmap) and `SettingsPage` (JSON backup/restore, Markdown export, theme toggle).
6. Run `npm run build` to ensure the production bundle and PWA service worker generate without errors.