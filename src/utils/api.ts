import type { Book, BookNote, DailyGoalUnit, ReadingSession } from '../db/db';

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export interface ReadingGoalsSync {
  dailyUnit: DailyGoalUnit;
  dailyTarget: number;
  yearlyBooksTarget: number;
  updatedAt: number;
}

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  avatarUrl: string;
}

export interface AuthMeResult {
  reachable: boolean;
  authenticated: boolean;
  user?: AuthUser;
}

export interface CloudSyncPayload {
  books: Book[];
  sessions: ReadingSession[];
  notes: BookNote[];
  goals?: ReadingGoalsSync;
}

export interface CloudSyncResponse {
  lastSyncedAt: number | null;
  data: CloudSyncPayload;
}

export function getGoogleLoginUrl(): string {
  return `${API_BASE}/api/auth/google`;
}

export async function fetchAuthMe(): Promise<AuthMeResult> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(`${API_BASE}/api/auth/me`, {
      credentials: 'include',
      signal: controller.signal,
    });
    if (!res.ok) {
      return { reachable: false, authenticated: false };
    }
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return { reachable: false, authenticated: false };
    }
    const data = (await res.json()) as {
      authenticated?: boolean;
      user?: AuthUser;
    };
    return {
      reachable: true,
      authenticated: Boolean(data.authenticated),
      user: data.user,
    };
  } catch {
    return { reachable: false, authenticated: false };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function postLogout(): Promise<void> {
  await fetch(`${API_BASE}/api/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  });
}

export async function pullCloudSync(): Promise<CloudSyncResponse> {
  const res = await fetch(`${API_BASE}/api/sync`, {
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error('Gagal mengambil data dari cloud.');
  }
  return (await res.json()) as CloudSyncResponse;
}

export async function pushCloudSync(
  data: CloudSyncPayload,
): Promise<{ lastSyncedAt: number; coverUpdates?: Record<string, string> }> {
  const res = await fetch(`${API_BASE}/api/sync`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data }),
  });
  if (!res.ok) {
    throw new Error('Gagal mengirim data ke cloud.');
  }
  return (await res.json()) as {
    lastSyncedAt: number;
    coverUpdates?: Record<string, string>;
  };
}
