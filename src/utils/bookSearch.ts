export const GOOGLE_BOOKS_KEY_STORAGE = 'catatan-buku:google-books-api-key';

export interface BookSearchResult {
  id: string;
  title: string;
  author: string;
  totalPages?: number;
  coverUrl?: string;
  source: 'google' | 'openlibrary';
}

export function getGoogleBooksApiKey(): string {
  try {
    return localStorage.getItem(GOOGLE_BOOKS_KEY_STORAGE)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function setGoogleBooksApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(GOOGLE_BOOKS_KEY_STORAGE, trimmed);
    } else {
      localStorage.removeItem(GOOGLE_BOOKS_KEY_STORAGE);
    }
  } catch {
    // Ignore storage access errors
  }
}

interface GoogleBooksVolume {
  id: string;
  volumeInfo?: {
    title?: string;
    authors?: string[];
    pageCount?: number;
    imageLinks?: {
      thumbnail?: string;
      smallThumbnail?: string;
    };
  };
}

export async function searchGoogleBooks(
  query: string,
  apiKey: string,
  signal: AbortSignal,
): Promise<BookSearchResult[]> {
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=5&key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`Google Books error (${res.status})`);
  }
  const data = (await res.json()) as { items?: GoogleBooksVolume[] };
  return (data.items ?? []).map((item) => {
    const info = item.volumeInfo;
    const rawCover = info?.imageLinks?.thumbnail ?? info?.imageLinks?.smallThumbnail;
    const coverUrl = rawCover ? rawCover.replace(/^http:\/\//i, 'https://') : undefined;
    return {
      id: `gb-${item.id}`,
      title: info?.title ?? 'Tanpa Judul',
      author: info?.authors?.[0] ?? 'Penulis tidak diketahui',
      totalPages:
        info?.pageCount && info.pageCount > 0 ? info.pageCount : undefined,
      coverUrl,
      source: 'google',
    };
  });
}

interface OpenLibraryDoc {
  key: string;
  title?: string;
  author_name?: string[];
  number_of_pages_median?: number;
  cover_i?: number;
}

export async function searchOpenLibrary(
  query: string,
  signal: AbortSignal,
): Promise<BookSearchResult[]> {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=5&fields=key,title,author_name,number_of_pages_median,cover_i`;
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`Open Library error (${res.status})`);
  }
  const data = (await res.json()) as { docs?: OpenLibraryDoc[] };
  return (data.docs ?? []).map((doc) => ({
    id: `ol-${doc.key}`,
    title: doc.title ?? 'Tanpa Judul',
    author: doc.author_name?.[0] ?? 'Penulis tidak diketahui',
    totalPages:
      doc.number_of_pages_median && doc.number_of_pages_median > 0
        ? doc.number_of_pages_median
        : undefined,
    coverUrl: doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
      : undefined,
    source: 'openlibrary',
  }));
}

export async function searchBooksOnline(
  query: string,
  signal: AbortSignal,
): Promise<{ results: BookSearchResult[]; fallbackNotice?: string }> {
  const apiKey = getGoogleBooksApiKey();

  if (apiKey) {
    try {
      const googleResults = await searchGoogleBooks(query, apiKey, signal);
      if (googleResults.length > 0) {
        return { results: googleResults };
      }
      const olResults = await searchOpenLibrary(query, signal);
      return {
        results: olResults,
        fallbackNotice:
          olResults.length > 0
            ? 'Tidak ditemukan di Google Books, menampilkan hasil Open Library.'
            : undefined,
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw err;
      }
      const olResults = await searchOpenLibrary(query, signal);
      return {
        results: olResults,
        fallbackNotice: 'Google Books gagal diakses, menampilkan hasil dari Open Library.',
      };
    }
  }

  const olResults = await searchOpenLibrary(query, signal);
  return { results: olResults };
}
