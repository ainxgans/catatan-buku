package syncapi

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"

	"catatan-buku/backend/internal/auth"
	"catatan-buku/backend/internal/config"
	"catatan-buku/backend/internal/db"
)

func TestSyncRoundTripWithPostgres(t *testing.T) {
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		t.Skip("DATABASE_URL not set; skipping Postgres integration test")
	}

	ctx := context.Background()
	pool, err := db.Connect(ctx, dbURL)
	if err != nil {
		t.Fatalf("connect db: %v", err)
	}
	defer pool.Close()

	cfg := &config.Config{FrontendURL: "http://localhost:5173"}
	authSvc := auth.NewService(pool, cfg)
	handler := NewHandler(pool, nil)

	user, err := authSvc.UpsertGoogleUser(ctx, "test-sub-uat", "uat@example.com", "UAT User", "")
	if err != nil {
		t.Fatalf("upsert user: %v", err)
	}
	t.Cleanup(func() {
		_, _ = pool.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, user.ID)
	})

	token, err := authSvc.CreateSession(ctx, user.ID)
	if err != nil {
		t.Fatalf("create session: %v", err)
	}

	pageLabel := "xii"
	finishedAt := int64(1700000900000)
	payload := map[string]any{
		"data": SyncData{
			Books: []Book{
				{
					ID:               1,
					Title:            "Filosofi Teras",
					Author:           "Henry Manampiring",
					TotalPages:       320,
					CurrentPage:      0,
					CurrentPageLabel: &pageLabel,
					Status:           "reading",
					FinishedAt:       &finishedAt,
					CreatedAt:        1700000000000,
					UpdatedAt:        1700000001000,
				},
			},
			Sessions: []ReadingSession{
				{
					ID:              1,
					BookID:          1,
					StartPage:       0,
					EndPage:         10,
					DurationSeconds: 600,
					StartedAt:       1700000000000,
					EndedAt:         1700000600000,
				},
			},
			Notes: []BookNote{
				{
					ID:        1,
					BookID:    1,
					Chapter:   "Bab 1",
					Type:      "note",
					Content:   "Dikotomi kendali",
					CreatedAt: 1700000000000,
					UpdatedAt: 1700000000000,
				},
			},
			Goals: &ReadingGoals{
				DailyUnit:         "minutes",
				DailyTarget:       30,
				YearlyBooksTarget: 24,
				UpdatedAt:         1700000800000,
			},
		},
	}

	body, err := json.Marshal(payload)
	if err != nil {
		t.Fatalf("marshal payload: %v", err)
	}

	putReq := httptest.NewRequest(http.MethodPut, "/api/sync", bytes.NewReader(body))
	putReq.AddCookie(&http.Cookie{Name: "cb_session", Value: token})
	putRec := httptest.NewRecorder()
	authSvc.RequireAuth(http.HandlerFunc(handler.HandlePutSync)).ServeHTTP(putRec, putReq)

	if putRec.Code != http.StatusOK {
		t.Fatalf("PUT /api/sync status = %d, body = %s", putRec.Code, putRec.Body.String())
	}

	getReq := httptest.NewRequest(http.MethodGet, "/api/sync", nil)
	getReq.AddCookie(&http.Cookie{Name: "cb_session", Value: token})
	getRec := httptest.NewRecorder()
	authSvc.RequireAuth(http.HandlerFunc(handler.HandleGetSync)).ServeHTTP(getRec, getReq)

	if getRec.Code != http.StatusOK {
		t.Fatalf("GET /api/sync status = %d, body = %s", getRec.Code, getRec.Body.String())
	}

	var got struct {
		LastSyncedAt *int64   `json:"lastSyncedAt"`
		Data         SyncData `json:"data"`
	}
	if err := json.Unmarshal(getRec.Body.Bytes(), &got); err != nil {
		t.Fatalf("unmarshal GET /api/sync: %v", err)
	}
	if got.LastSyncedAt == nil || *got.LastSyncedAt <= 0 {
		t.Fatal("expected non-zero lastSyncedAt")
	}
	if len(got.Data.Books) != 1 || got.Data.Books[0].Title != "Filosofi Teras" {
		t.Fatalf("unexpected books: %+v", got.Data.Books)
	}
	if got.Data.Books[0].CurrentPageLabel == nil || *got.Data.Books[0].CurrentPageLabel != "xii" {
		t.Fatalf("expected currentPageLabel=xii, got %+v", got.Data.Books[0].CurrentPageLabel)
	}
	if got.Data.Books[0].FinishedAt == nil || *got.Data.Books[0].FinishedAt != finishedAt {
		t.Fatalf("expected finishedAt=%d, got %+v", finishedAt, got.Data.Books[0].FinishedAt)
	}
	if got.Data.Goals == nil {
		t.Fatal("expected goals to be persisted")
	}
	if got.Data.Goals.DailyUnit != "minutes" || got.Data.Goals.DailyTarget != 30 || got.Data.Goals.YearlyBooksTarget != 24 {
		t.Fatalf("unexpected goals: %+v", got.Data.Goals)
	}
	if len(got.Data.Sessions) != 1 || len(got.Data.Notes) != 1 {
		t.Fatalf("expected 1 session and 1 note, got %d sessions, %d notes", len(got.Data.Sessions), len(got.Data.Notes))
	}
}

func TestSyncDataJSONCompatibility(t *testing.T) {
	legacyJSON := `{"books":[{"id":1,"title":"A","author":"B","totalPages":100,"currentPage":10,"status":"reading","createdAt":1,"updatedAt":2}],"sessions":[],"notes":[]}`
	var legacy SyncData
	if err := json.Unmarshal([]byte(legacyJSON), &legacy); err != nil {
		t.Fatalf("unmarshal legacy SyncData: %v", err)
	}
	if legacy.Goals != nil {
		t.Fatalf("expected nil goals for legacy payload, got %+v", legacy.Goals)
	}
	if legacy.Books[0].FinishedAt != nil {
		t.Fatalf("expected nil finishedAt for legacy book, got %+v", legacy.Books[0].FinishedAt)
	}

	finishedAt := int64(1700000005000)
	modern := SyncData{
		Books: []Book{
			{
				ID:         2,
				Title:      "B",
				Author:     "C",
				TotalPages: 200,
				Status:     "finished",
				FinishedAt: &finishedAt,
				CreatedAt:  1,
				UpdatedAt:  2,
			},
		},
		Sessions: []ReadingSession{},
		Notes:    []BookNote{},
		Goals: &ReadingGoals{
			DailyUnit:         "pages",
			DailyTarget:       25,
			YearlyBooksTarget: 12,
			UpdatedAt:         3,
		},
	}

	raw, err := json.Marshal(modern)
	if err != nil {
		t.Fatalf("marshal modern SyncData: %v", err)
	}

	var decoded SyncData
	if err := json.Unmarshal(raw, &decoded); err != nil {
		t.Fatalf("unmarshal modern SyncData: %v", err)
	}
	if decoded.Books[0].FinishedAt == nil || *decoded.Books[0].FinishedAt != finishedAt {
		t.Fatalf("expected finishedAt=%d, got %+v", finishedAt, decoded.Books[0].FinishedAt)
	}
	if decoded.Goals == nil || decoded.Goals.DailyUnit != "pages" || decoded.Goals.DailyTarget != 25 || decoded.Goals.YearlyBooksTarget != 12 {
		t.Fatalf("unexpected decoded goals: %+v", decoded.Goals)
	}
}
