package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"time"

	"catatan-buku/backend/internal/auth"
	"catatan-buku/backend/internal/config"
	"catatan-buku/backend/internal/covers"
	"catatan-buku/backend/internal/syncapi"
	"github.com/jackc/pgx/v5/pgxpool"
)

func NewRouter(
	pool *pgxpool.Pool,
	cfg *config.Config,
	authSvc *auth.Service,
	syncHandler *syncapi.Handler,
	coverCache *covers.Cache,
) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := pool.Ping(ctx); err != nil {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusServiceUnavailable)
			_ = json.NewEncoder(w).Encode(map[string]string{"status": "error", "db": "unreachable"})
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_ = json.NewEncoder(w).Encode(map[string]string{"status": "ok", "db": "ok"})
	})

	mux.HandleFunc("GET /api/auth/google", authSvc.HandleGoogleLogin)
	mux.HandleFunc("GET /api/auth/google/callback", authSvc.HandleGoogleCallback)
	mux.HandleFunc("GET /api/auth/me", authSvc.HandleMe)
	mux.HandleFunc("POST /api/auth/logout", authSvc.HandleLogout)

	mux.Handle("GET /api/sync", authSvc.RequireAuth(http.HandlerFunc(syncHandler.HandleGetSync)))
	mux.Handle("PUT /api/sync", authSvc.RequireAuth(http.HandlerFunc(syncHandler.HandlePutSync)))
	if coverCache != nil {
		mux.HandleFunc("GET /api/covers/{filename}", coverCache.HandleServe)
	}

	return withCORS(cfg, mux)
}

func withCORS(cfg *config.Config, next http.Handler) http.Handler {
	allowedOrigins := map[string]struct{}{
		cfg.FrontendURL:           {},
		"http://localhost:5173":   {},
		"http://127.0.0.1:5173":   {},
		"http://127.0.0.1:4173":   {},
	}

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin != "" {
			if _, ok := allowedOrigins[origin]; ok {
				w.Header().Set("Access-Control-Allow-Origin", origin)
				w.Header().Set("Vary", "Origin")
				w.Header().Set("Access-Control-Allow-Credentials", "true")
				w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS")
				w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
			}
		}

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		next.ServeHTTP(w, r)
	})
}
