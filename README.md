# Catatan Buku

Aplikasi web **Progressive Web App (PWA)** offline-first untuk melacak progres membaca buku, mencatat posisi baca secara presisi, menjalankan timer baca, menulis catatan bab & kutipan, serta memantau statistik membaca. Seluruh data disimpan 100% secara lokal di IndexedDB perangkat.

## Fitur Utama

- **Perpustakaan & Manajemen Buku**: Filter berdasarkan status (`Sedang Dibaca`, `Ingin Dibaca`, `Selesai`, `Berhenti`), progres halaman, dan pencarian opsional via Open Library saat online (otomatis nonaktif saat offline).
- **Timer Baca & Bookmark Presisi**: Timer berbasis timestamp di `localStorage` (tetap akurat saat layar terkunci atau berpindah tab), dukungan Screen Wake Lock, serta simpan posisi terakhir berupa **halaman** (mendukung angka & huruf Romawi seperti `iv`/`xii`), **baris**, dan **potongan kalimat**.
- **Detail Buku**: Catatan yang dikelompokkan per bab dengan pencarian kata kunci, daftar kutipan dengan tombol salin cepat, dan riwayat sesi baca beserta kecepatan (`halaman/jam`).
- **Statistik Membaca**: Ringkasan halaman bulan ini & sepanjang waktu, total durasi, kecepatan rata-rata, streak harian, heatmap aktivitas 30 hari, dan estimasi waktu selesai (ETA) tiap buku.
- **Pengaturan & Portabilitas Data**: Pilihan tema (`Sistem`, `Terang`, `Gelap`), ekspor/impor cadangan lengkap (`JSON`), ekspor catatan & kutipan ke Markdown (`.md`), serta indikator mode offline.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React
- **Offline & Local DB**: `vite-plugin-pwa` (Workbox `autoUpdate`), Dexie.js (IndexedDB)
- **Backend & Database**: Go 1.25 (`net/http`, `pgx/v5`), PostgreSQL 17, Google OAuth 2.0
- **Container**: Docker Compose (binary Go di-build statis di host, dijalankan di `alpine:3.21`)

## Menjalankan Secara Lokal

### 1. Frontend (PWA)

```bash
npm install
npm run dev
```

> **Catatan Linux (`EMFILE: too many open files`)**: Jika limit `inotify` penuh, jalankan dengan polling:
> ```bash
> CHOKIDAR_USEPOLLING=1 npm run dev
> ```

### 2. Backend Go + PostgreSQL (Opsional untuk Login Google & Cloud Sync)

Salin `.env.example` menjadi `.env` lalu isi `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` (serta `ALLOWED_EMAILS` jika ingin membatasi akses hanya untuk email tertentu):

```bash
cp .env.example .env
make up
```

Perintah `make up` akan mem-build binary statis Go di host (`backend/bin/catatan-buku-api`) lalu menjalankan container PostgreSQL + API Alpine.

Untuk build produksi frontend dan preview PWA:

```bash
npm run build
npm run preview
```

## Struktur Folder

```text
src/
├── components/   # Komponen UI (AppShell, BottomNav, Modal, BookCard, form modal)
├── context/      # TimerContext dan ToastContext
├── db/           # Skema Dexie.js (db.ts) dan ekspor/impor cadangan (backup.ts)
├── hooks/        # Custom hooks (useTimer, useWakeLock, useTheme, useOnlineStatus)
├── pages/        # LibraryPage, TimerPage, BookDetailPage, StatsPage, SettingsPage
└── utils/        # Formatter, parser halaman Romawi, kalkulator statistik, ekspor Markdown
```
