package syncapi

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"time"

	"catatan-buku/backend/internal/auth"
	"catatan-buku/backend/internal/covers"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Book struct {
	ID               int64   `json:"id"`
	Title            string  `json:"title"`
	Author           string  `json:"author"`
	TotalPages       int     `json:"totalPages"`
	CurrentPage      int     `json:"currentPage"`
	CurrentPageLabel *string `json:"currentPageLabel,omitempty"`
	CurrentLine      *int    `json:"currentLine,omitempty"`
	LastSnippet      *string `json:"lastSnippet,omitempty"`
	Status           string  `json:"status"`
	CoverURL         *string `json:"coverUrl,omitempty"`
	FinishedAt       *int64  `json:"finishedAt,omitempty"`
	CreatedAt        int64   `json:"createdAt"`
	UpdatedAt        int64   `json:"updatedAt"`
}

type ReadingSession struct {
	ID              int64   `json:"id"`
	BookID          int64   `json:"bookId"`
	StartPage       int     `json:"startPage"`
	StartPageLabel  *string `json:"startPageLabel,omitempty"`
	EndPage         int     `json:"endPage"`
	EndPageLabel    *string `json:"endPageLabel,omitempty"`
	EndLine         *int    `json:"endLine,omitempty"`
	EndSnippet      *string `json:"endSnippet,omitempty"`
	DurationSeconds int     `json:"durationSeconds"`
	StartedAt       int64   `json:"startedAt"`
	EndedAt         int64   `json:"endedAt"`
}

type BookNote struct {
	ID         int64   `json:"id"`
	BookID     int64   `json:"bookId"`
	Chapter    string  `json:"chapter"`
	PageNumber *int    `json:"pageNumber,omitempty"`
	PageLabel  *string `json:"pageLabel,omitempty"`
	Type       string  `json:"type"`
	Content    string  `json:"content"`
	CreatedAt  int64   `json:"createdAt"`
	UpdatedAt  int64   `json:"updatedAt"`
}

type ReadingGoals struct {
	DailyUnit         string `json:"dailyUnit"`
	DailyTarget       int    `json:"dailyTarget"`
	YearlyBooksTarget int    `json:"yearlyBooksTarget"`
	UpdatedAt         int64  `json:"updatedAt"`
}

type SyncData struct {
	Books    []Book           `json:"books"`
	Sessions []ReadingSession `json:"sessions"`
	Notes    []BookNote       `json:"notes"`
	Goals    *ReadingGoals    `json:"goals,omitempty"`
}

type Handler struct {
	pool       *pgxpool.Pool
	coverCache *covers.Cache
}

func NewHandler(pool *pgxpool.Pool, coverCache *covers.Cache) *Handler {
	return &Handler{
		pool:       pool,
		coverCache: coverCache,
	}
}

func (h *Handler) HandleGetSync(w http.ResponseWriter, r *http.Request) {
	user, ok := auth.UserFromContext(r.Context())
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Unauthorized"})
		return
	}

	data, lastSyncedAt, err := h.LoadUserData(r.Context(), user.ID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{
			"error": "Gagal memuat data cloud.",
		})
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"lastSyncedAt": lastSyncedAt,
		"data":         data,
	})
}

func (h *Handler) HandlePutSync(w http.ResponseWriter, r *http.Request) {
	user, ok := auth.UserFromContext(r.Context())
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "Unauthorized"})
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 10<<20)
	var req struct {
		Data SyncData `json:"data"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{
			"error": "Payload JSON tidak valid.",
		})
		return
	}

	coverUpdates := make(map[string]string)
	if h.coverCache != nil {
		for i := range req.Data.Books {
			b := &req.Data.Books[i]
			if b.CoverURL == nil || *b.CoverURL == "" {
				continue
			}
			cachedPath, changed := h.coverCache.EnsureCached(r.Context(), *b.CoverURL)
			if changed && cachedPath != *b.CoverURL {
				b.CoverURL = &cachedPath
				coverUpdates[strconv.FormatInt(b.ID, 10)] = cachedPath
			}
		}
	}

	lastSyncedAt, err := h.SaveUserData(r.Context(), user.ID, req.Data)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{
			"error": "Gagal menyimpan data ke cloud.",
		})
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"lastSyncedAt": lastSyncedAt,
		"coverUpdates": coverUpdates,
		"counts": map[string]int{
			"books":    len(req.Data.Books),
			"sessions": len(req.Data.Sessions),
			"notes":    len(req.Data.Notes),
		},
	})
}

func (h *Handler) LoadUserData(
	ctx context.Context,
	userID int64,
) (*SyncData, *int64, error) {
	data := &SyncData{
		Books:    make([]Book, 0),
		Sessions: make([]ReadingSession, 0),
		Notes:    make([]BookNote, 0),
	}

	bookRows, err := h.pool.Query(
		ctx,
		`SELECT id, title, author, total_pages, current_page, current_page_label,
		        current_line, last_snippet, status, cover_url, finished_at, created_at, updated_at
		 FROM books WHERE user_id = $1 ORDER BY updated_at DESC`,
		userID,
	)
	if err != nil {
		return nil, nil, fmt.Errorf("query books: %w", err)
	}
	defer bookRows.Close()

	for bookRows.Next() {
		var b Book
		if err := bookRows.Scan(
			&b.ID, &b.Title, &b.Author, &b.TotalPages, &b.CurrentPage, &b.CurrentPageLabel,
			&b.CurrentLine, &b.LastSnippet, &b.Status, &b.CoverURL, &b.FinishedAt, &b.CreatedAt, &b.UpdatedAt,
		); err != nil {
			return nil, nil, fmt.Errorf("scan book: %w", err)
		}
		data.Books = append(data.Books, b)
	}
	if err := bookRows.Err(); err != nil {
		return nil, nil, fmt.Errorf("iterate books: %w", err)
	}

	sessionRows, err := h.pool.Query(
		ctx,
		`SELECT id, book_id, start_page, start_page_label, end_page, end_page_label,
		        end_line, end_snippet, duration_seconds, started_at, ended_at
		 FROM reading_sessions WHERE user_id = $1 ORDER BY started_at DESC`,
		userID,
	)
	if err != nil {
		return nil, nil, fmt.Errorf("query sessions: %w", err)
	}
	defer sessionRows.Close()

	for sessionRows.Next() {
		var s ReadingSession
		if err := sessionRows.Scan(
			&s.ID, &s.BookID, &s.StartPage, &s.StartPageLabel, &s.EndPage, &s.EndPageLabel,
			&s.EndLine, &s.EndSnippet, &s.DurationSeconds, &s.StartedAt, &s.EndedAt,
		); err != nil {
			return nil, nil, fmt.Errorf("scan session: %w", err)
		}
		data.Sessions = append(data.Sessions, s)
	}
	if err := sessionRows.Err(); err != nil {
		return nil, nil, fmt.Errorf("iterate sessions: %w", err)
	}

	noteRows, err := h.pool.Query(
		ctx,
		`SELECT id, book_id, chapter, page_number, page_label, type, content, created_at, updated_at
		 FROM book_notes WHERE user_id = $1 ORDER BY created_at DESC`,
		userID,
	)
	if err != nil {
		return nil, nil, fmt.Errorf("query notes: %w", err)
	}
	defer noteRows.Close()

	for noteRows.Next() {
		var n BookNote
		if err := noteRows.Scan(
			&n.ID, &n.BookID, &n.Chapter, &n.PageNumber, &n.PageLabel,
			&n.Type, &n.Content, &n.CreatedAt, &n.UpdatedAt,
		); err != nil {
			return nil, nil, fmt.Errorf("scan note: %w", err)
		}
		data.Notes = append(data.Notes, n)
	}
	if err := noteRows.Err(); err != nil {
		return nil, nil, fmt.Errorf("iterate notes: %w", err)
	}

	var goals ReadingGoals
	err = h.pool.QueryRow(
		ctx,
		`SELECT daily_unit, daily_target, yearly_books_target, updated_at
		 FROM reading_goals WHERE user_id = $1`,
		userID,
	).Scan(&goals.DailyUnit, &goals.DailyTarget, &goals.YearlyBooksTarget, &goals.UpdatedAt)
	if err == nil {
		data.Goals = &goals
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return nil, nil, fmt.Errorf("query reading goals: %w", err)
	}

	var lastSynced int64
	var lastSyncedPtr *int64
	err = h.pool.QueryRow(
		ctx,
		`SELECT last_synced_at FROM user_sync_state WHERE user_id = $1`,
		userID,
	).Scan(&lastSynced)
	if err == nil {
		lastSyncedPtr = &lastSynced
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return nil, nil, fmt.Errorf("query sync state: %w", err)
	}

	return data, lastSyncedPtr, nil
}

func (h *Handler) SaveUserData(
	ctx context.Context,
	userID int64,
	data SyncData,
) (int64, error) {
	tx, err := h.pool.Begin(ctx)
	if err != nil {
		return 0, fmt.Errorf("begin sync tx: %w", err)
	}
	defer func() {
		_ = tx.Rollback(ctx)
	}()

	if _, err := tx.Exec(ctx, `DELETE FROM book_notes WHERE user_id = $1`, userID); err != nil {
		return 0, fmt.Errorf("clear notes: %w", err)
	}
	if _, err := tx.Exec(ctx, `DELETE FROM reading_sessions WHERE user_id = $1`, userID); err != nil {
		return 0, fmt.Errorf("clear sessions: %w", err)
	}
	if _, err := tx.Exec(ctx, `DELETE FROM books WHERE user_id = $1`, userID); err != nil {
		return 0, fmt.Errorf("clear books: %w", err)
	}

	bookIDs := make(map[int64]struct{}, len(data.Books))
	for _, b := range data.Books {
		if b.ID <= 0 || b.Title == "" || b.Author == "" {
			continue
		}
		bookIDs[b.ID] = struct{}{}
		if _, err := tx.Exec(
			ctx,
			`INSERT INTO books (
				user_id, id, title, author, total_pages, current_page, current_page_label,
				current_line, last_snippet, status, cover_url, finished_at, created_at, updated_at
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
			userID, b.ID, b.Title, b.Author, b.TotalPages, b.CurrentPage, b.CurrentPageLabel,
			b.CurrentLine, b.LastSnippet, b.Status, b.CoverURL, b.FinishedAt, b.CreatedAt, b.UpdatedAt,
		); err != nil {
			return 0, fmt.Errorf("insert book %d: %w", b.ID, err)
		}
	}

	for _, s := range data.Sessions {
		if s.ID <= 0 {
			continue
		}
		if _, exists := bookIDs[s.BookID]; !exists {
			continue
		}
		if _, err := tx.Exec(
			ctx,
			`INSERT INTO reading_sessions (
				user_id, id, book_id, start_page, start_page_label, end_page, end_page_label,
				end_line, end_snippet, duration_seconds, started_at, ended_at
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
			userID, s.ID, s.BookID, s.StartPage, s.StartPageLabel, s.EndPage, s.EndPageLabel,
			s.EndLine, s.EndSnippet, s.DurationSeconds, s.StartedAt, s.EndedAt,
		); err != nil {
			return 0, fmt.Errorf("insert session %d: %w", s.ID, err)
		}
	}

	for _, n := range data.Notes {
		if n.ID <= 0 {
			continue
		}
		if _, exists := bookIDs[n.BookID]; !exists {
			continue
		}
		if _, err := tx.Exec(
			ctx,
			`INSERT INTO book_notes (
				user_id, id, book_id, chapter, page_number, page_label, type, content, created_at, updated_at
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
			userID, n.ID, n.BookID, n.Chapter, n.PageNumber, n.PageLabel,
			n.Type, n.Content, n.CreatedAt, n.UpdatedAt,
		); err != nil {
			return 0, fmt.Errorf("insert note %d: %w", n.ID, err)
		}
	}

	if data.Goals != nil {
		dailyUnit := "pages"
		if data.Goals.DailyUnit == "minutes" {
			dailyUnit = "minutes"
		}
		dailyTarget := max(0, data.Goals.DailyTarget)
		yearlyTarget := max(0, data.Goals.YearlyBooksTarget)
		updatedAt := data.Goals.UpdatedAt
		if updatedAt <= 0 {
			updatedAt = time.Now().UnixMilli()
		}
		if _, err := tx.Exec(
			ctx,
			`INSERT INTO reading_goals (
				user_id, daily_unit, daily_target, yearly_books_target, updated_at
			) VALUES ($1,$2,$3,$4,$5)
			ON CONFLICT (user_id) DO UPDATE SET
				daily_unit = EXCLUDED.daily_unit,
				daily_target = EXCLUDED.daily_target,
				yearly_books_target = EXCLUDED.yearly_books_target,
				updated_at = EXCLUDED.updated_at`,
			userID, dailyUnit, dailyTarget, yearlyTarget, updatedAt,
		); err != nil {
			return 0, fmt.Errorf("upsert reading goals: %w", err)
		}
	}

	nowMs := time.Now().UnixMilli()
	if _, err := tx.Exec(
		ctx,
		`INSERT INTO user_sync_state (user_id, last_synced_at)
		 VALUES ($1, $2)
		 ON CONFLICT (user_id) DO UPDATE SET last_synced_at = EXCLUDED.last_synced_at`,
		userID,
		nowMs,
	); err != nil {
		return 0, fmt.Errorf("upsert sync state: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return 0, fmt.Errorf("commit sync tx: %w", err)
	}
	return nowMs, nil
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}
