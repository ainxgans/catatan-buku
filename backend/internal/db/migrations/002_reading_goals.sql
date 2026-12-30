ALTER TABLE books
  ADD COLUMN IF NOT EXISTS finished_at BIGINT;

CREATE TABLE IF NOT EXISTS reading_goals (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  daily_unit TEXT NOT NULL DEFAULT 'pages',
  daily_target INT NOT NULL DEFAULT 0,
  yearly_books_target INT NOT NULL DEFAULT 0,
  updated_at BIGINT NOT NULL
);
