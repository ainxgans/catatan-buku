CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  google_sub TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  avatar_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS books (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id BIGINT NOT NULL,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  total_pages INT NOT NULL,
  current_page INT NOT NULL DEFAULT 0,
  current_page_label TEXT,
  current_line INT,
  last_snippet TEXT,
  status TEXT NOT NULL,
  cover_url TEXT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS reading_sessions (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id BIGINT NOT NULL,
  book_id BIGINT NOT NULL,
  start_page INT NOT NULL,
  start_page_label TEXT,
  end_page INT NOT NULL,
  end_page_label TEXT,
  end_line INT,
  end_snippet TEXT,
  duration_seconds INT NOT NULL,
  started_at BIGINT NOT NULL,
  ended_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (user_id, book_id) REFERENCES books(user_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS book_notes (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id BIGINT NOT NULL,
  book_id BIGINT NOT NULL,
  chapter TEXT NOT NULL,
  page_number INT,
  page_label TEXT,
  type TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (user_id, book_id) REFERENCES books(user_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_sync_state (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  last_synced_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires_at ON auth_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_books_user_updated ON books(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_user_book ON reading_sessions(user_id, book_id);
CREATE INDEX IF NOT EXISTS idx_notes_user_book ON book_notes(user_id, book_id);
