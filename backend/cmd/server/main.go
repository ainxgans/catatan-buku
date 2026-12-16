package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os/signal"
	"syscall"
	"time"

	"catatan-buku/backend/internal/auth"
	"catatan-buku/backend/internal/config"
	"catatan-buku/backend/internal/covers"
	"catatan-buku/backend/internal/db"
	"catatan-buku/backend/internal/httpapi"
	"catatan-buku/backend/internal/syncapi"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("load config: %v", err)
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	pool, err := db.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("connect database: %v", err)
	}
	defer pool.Close()

	coverCache, err := covers.NewCache(cfg.CoverCacheDir)
	if err != nil {
		log.Fatalf("init cover cache: %v", err)
	}

	authSvc := auth.NewService(pool, cfg)
	syncHandler := syncapi.NewHandler(pool, coverCache)
	router := httpapi.NewRouter(pool, cfg, authSvc, syncHandler, coverCache)

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           router,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		log.Printf("catatan-buku API listening on :%s", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("listen and serve: %v", err)
		}
	}()

	<-ctx.Done()
	log.Println("shutting down API server...")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("graceful shutdown error: %v", err)
	}
}
