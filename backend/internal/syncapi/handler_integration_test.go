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
	if len(got.Data.Sessions) != 1 || len(got.Data.Notes) != 1 {
		t.Fatalf("expected 1 session and 1 note, got %d sessions, %d notes", len(got.Data.Sessions), len(got.Data.Notes))
	}
}
