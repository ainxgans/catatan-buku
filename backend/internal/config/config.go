package config

import (
	"errors"
	"os"
	"strings"
)

type Config struct {
	Port               string
	DatabaseURL        string
	GoogleClientID     string
	GoogleClientSecret string
	GoogleRedirectURL  string
	FrontendURL        string
	CookieSecure       bool
	AllowedEmails      map[string]struct{}
	CoverCacheDir      string
}

func Load() (*Config, error) {
	dbURL := strings.TrimSpace(os.Getenv("DATABASE_URL"))
	if dbURL == "" {
		return nil, errors.New("DATABASE_URL is required")
	}

	port := strings.TrimSpace(os.Getenv("PORT"))
	if port == "" {
		port = "8080"
	}

	frontendURL := strings.TrimRight(strings.TrimSpace(os.Getenv("FRONTEND_URL")), "/")
	if frontendURL == "" {
		frontendURL = "http://localhost:5173"
	}

	redirectURL := strings.TrimSpace(os.Getenv("GOOGLE_REDIRECT_URL"))
	if redirectURL == "" {
		redirectURL = "http://localhost:" + port + "/api/auth/google/callback"
	}

	allowed := make(map[string]struct{})
	for _, raw := range strings.Split(os.Getenv("ALLOWED_EMAILS"), ",") {
		email := strings.ToLower(strings.TrimSpace(raw))
		if email != "" {
			allowed[email] = struct{}{}
		}
	}

	coverCacheDir := strings.TrimSpace(os.Getenv("COVER_CACHE_DIR"))
	if coverCacheDir == "" {
		coverCacheDir = "/data/covers"
	}

	return &Config{
		Port:               port,
		DatabaseURL:        dbURL,
		GoogleClientID:     strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_ID")),
		GoogleClientSecret: strings.TrimSpace(os.Getenv("GOOGLE_CLIENT_SECRET")),
		GoogleRedirectURL:  redirectURL,
		FrontendURL:        frontendURL,
		CookieSecure:       strings.EqualFold(strings.TrimSpace(os.Getenv("COOKIE_SECURE")), "true"),
		AllowedEmails:      allowed,
		CoverCacheDir:      coverCacheDir,
	}, nil
}

func (c *Config) IsEmailAllowed(email string) bool {
	if len(c.AllowedEmails) == 0 {
		return true
	}
	_, ok := c.AllowedEmails[strings.ToLower(strings.TrimSpace(email))]
	return ok
}

func (c *Config) HasGoogleOAuth() bool {
	return c.GoogleClientID != "" && c.GoogleClientSecret != ""
}
