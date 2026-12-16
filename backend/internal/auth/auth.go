package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"catatan-buku/backend/internal/config"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	sessionCookieName = "cb_session"
	stateCookieName   = "cb_oauth_state"
	sessionTTL        = 30 * 24 * time.Hour
)

type contextKey string

const userContextKey contextKey = "auth_user"

type User struct {
	ID        int64  `json:"id"`
	Email     string `json:"email"`
	Name      string `json:"name"`
	AvatarURL string `json:"avatarUrl"`
}

type Service struct {
	pool       *pgxpool.Pool
	cfg        *config.Config
	httpClient *http.Client
}

func NewService(pool *pgxpool.Pool, cfg *config.Config) *Service {
	return &Service{
		pool: pool,
		cfg:  cfg,
		httpClient: &http.Client{
			Timeout: 10 * time.Second,
		},
	}
}

func GenerateRandomToken(nBytes int) (string, error) {
	buf := make([]byte, nBytes)
	if _, err := rand.Read(buf); err != nil {
		return "", fmt.Errorf("generate random token: %w", err)
	}
	return hex.EncodeToString(buf), nil
}

func HashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func UserFromContext(ctx context.Context) (*User, bool) {
	u, ok := ctx.Value(userContextKey).(*User)
	return u, ok && u != nil
}

func (s *Service) UpsertGoogleUser(
	ctx context.Context,
	googleSub, email, name, avatarURL string,
) (*User, error) {
	var u User
	err := s.pool.QueryRow(
		ctx,
		`INSERT INTO users (google_sub, email, name, avatar_url)
		 VALUES ($1, $2, $3, $4)
		 ON CONFLICT (google_sub) DO UPDATE
		 SET email = EXCLUDED.email,
		     name = EXCLUDED.name,
		     avatar_url = EXCLUDED.avatar_url,
		     updated_at = NOW()
		 RETURNING id, email, name, avatar_url`,
		googleSub,
		strings.ToLower(strings.TrimSpace(email)),
		name,
		avatarURL,
	).Scan(&u.ID, &u.Email, &u.Name, &u.AvatarURL)
	if err != nil {
		return nil, fmt.Errorf("upsert google user: %w", err)
	}
	return &u, nil
}

func (s *Service) CreateSession(ctx context.Context, userID int64) (string, error) {
	rawToken, err := GenerateRandomToken(32)
	if err != nil {
		return "", err
	}
	tokenHash := HashToken(rawToken)
	expiresAt := time.Now().Add(sessionTTL)

	if _, err := s.pool.Exec(
		ctx,
		`INSERT INTO auth_sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
		userID,
		tokenHash,
		expiresAt,
	); err != nil {
		return "", fmt.Errorf("create auth session: %w", err)
	}

	return rawToken, nil
}

func (s *Service) GetUserBySessionToken(ctx context.Context, rawToken string) (*User, error) {
	if strings.TrimSpace(rawToken) == "" {
		return nil, nil
	}
	tokenHash := HashToken(rawToken)

	var u User
	err := s.pool.QueryRow(
		ctx,
		`SELECT u.id, u.email, u.name, u.avatar_url
		 FROM auth_sessions s
		 JOIN users u ON u.id = s.user_id
		 WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
		tokenHash,
	).Scan(&u.ID, &u.Email, &u.Name, &u.AvatarURL)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("get user by session: %w", err)
	}
	return &u, nil
}

func (s *Service) DeleteSession(ctx context.Context, rawToken string) error {
	if strings.TrimSpace(rawToken) == "" {
		return nil
	}
	if _, err := s.pool.Exec(
		ctx,
		`DELETE FROM auth_sessions WHERE token_hash = $1`,
		HashToken(rawToken),
	); err != nil {
		return fmt.Errorf("delete session: %w", err)
	}
	return nil
}

func (s *Service) HandleGoogleLogin(w http.ResponseWriter, r *http.Request) {
	if !s.cfg.HasGoogleOAuth() {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{
			"error": "Google OAuth belum dikonfigurasi di server.",
		})
		return
	}

	state, err := GenerateRandomToken(16)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{
			"error": "Gagal membuat state OAuth.",
		})
		return
	}

	http.SetCookie(w, &http.Cookie{
		Name:     stateCookieName,
		Value:    state,
		Path:     "/",
		MaxAge:   600,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   s.cfg.CookieSecure,
	})

	params := url.Values{
		"client_id":     {s.cfg.GoogleClientID},
		"redirect_uri":  {s.cfg.GoogleRedirectURL},
		"response_type": {"code"},
		"scope":         {"openid email profile"},
		"state":         {state},
		"prompt":        {"select_account"},
	}

	http.Redirect(
		w,
		r,
		"https://accounts.google.com/o/oauth2/v2/auth?"+params.Encode(),
		http.StatusFound,
	)
}

func (s *Service) HandleGoogleCallback(w http.ResponseWriter, r *http.Request) {
	if !s.cfg.HasGoogleOAuth() {
		http.Redirect(w, r, s.cfg.FrontendURL+"/#/settings?auth_error=not_configured", http.StatusFound)
		return
	}

	stateCookie, err := r.Cookie(stateCookieName)
	http.SetCookie(w, &http.Cookie{
		Name:     stateCookieName,
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   s.cfg.CookieSecure,
	})

	queryState := r.URL.Query().Get("state")
	if err != nil || stateCookie.Value == "" || stateCookie.Value != queryState {
		http.Redirect(w, r, s.cfg.FrontendURL+"/#/settings?auth_error=invalid_state", http.StatusFound)
		return
	}

	code := r.URL.Query().Get("code")
	if code == "" {
		http.Redirect(w, r, s.cfg.FrontendURL+"/#/settings?auth_error=missing_code", http.StatusFound)
		return
	}

	accessToken, err := s.exchangeGoogleCode(r.Context(), code)
	if err != nil {
		http.Redirect(w, r, s.cfg.FrontendURL+"/#/settings?auth_error=token_exchange", http.StatusFound)
		return
	}

	info, err := s.fetchGoogleUserInfo(r.Context(), accessToken)
	if err != nil || info.Sub == "" || info.Email == "" {
		http.Redirect(w, r, s.cfg.FrontendURL+"/#/settings?auth_error=userinfo", http.StatusFound)
		return
	}

	if !s.cfg.IsEmailAllowed(info.Email) {
		http.Redirect(w, r, s.cfg.FrontendURL+"/#/settings?auth_error=not_allowed", http.StatusFound)
		return
	}

	user, err := s.UpsertGoogleUser(r.Context(), info.Sub, info.Email, info.Name, info.Picture)
	if err != nil {
		http.Redirect(w, r, s.cfg.FrontendURL+"/#/settings?auth_error=server", http.StatusFound)
		return
	}

	rawToken, err := s.CreateSession(r.Context(), user.ID)
	if err != nil {
		http.Redirect(w, r, s.cfg.FrontendURL+"/#/settings?auth_error=server", http.StatusFound)
		return
	}

	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName,
		Value:    rawToken,
		Path:     "/",
		MaxAge:   int(sessionTTL.Seconds()),
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   s.cfg.CookieSecure,
	})

	http.Redirect(w, r, s.cfg.FrontendURL+"/#/settings?auth=ok", http.StatusFound)
}

func (s *Service) HandleMe(w http.ResponseWriter, r *http.Request) {
	cookie, err := r.Cookie(sessionCookieName)
	if err != nil || cookie.Value == "" {
		writeJSON(w, http.StatusOK, map[string]any{"authenticated": false})
		return
	}

	user, err := s.GetUserBySessionToken(r.Context(), cookie.Value)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{
			"error": "Gagal memeriksa sesi.",
		})
		return
	}
	if user == nil {
		writeJSON(w, http.StatusOK, map[string]any{"authenticated": false})
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"authenticated": true,
		"user":          user,
	})
}

func (s *Service) HandleLogout(w http.ResponseWriter, r *http.Request) {
	if cookie, err := r.Cookie(sessionCookieName); err == nil && cookie.Value != "" {
		_ = s.DeleteSession(r.Context(), cookie.Value)
	}

	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName,
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Secure:   s.cfg.CookieSecure,
	})

	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (s *Service) RequireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		cookie, err := r.Cookie(sessionCookieName)
		if err != nil || cookie.Value == "" {
			writeJSON(w, http.StatusUnauthorized, map[string]string{
				"error": "Autentikasi diperlukan.",
			})
			return
		}

		user, err := s.GetUserBySessionToken(r.Context(), cookie.Value)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{
				"error": "Gagal memverifikasi sesi.",
			})
			return
		}
		if user == nil {
			writeJSON(w, http.StatusUnauthorized, map[string]string{
				"error": "Sesi tidak valid atau kedaluwarsa.",
			})
			return
		}

		ctx := context.WithValue(r.Context(), userContextKey, user)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func (s *Service) exchangeGoogleCode(ctx context.Context, code string) (string, error) {
	form := url.Values{
		"code":          {code},
		"client_id":     {s.cfg.GoogleClientID},
		"client_secret": {s.cfg.GoogleClientSecret},
		"redirect_uri":  {s.cfg.GoogleRedirectURL},
		"grant_type":    {"authorization_code"},
	}

	req, err := http.NewRequestWithContext(
		ctx,
		http.MethodPost,
		"https://oauth2.googleapis.com/token",
		strings.NewReader(form.Encode()),
	)
	if err != nil {
		return "", fmt.Errorf("create token request: %w", err)
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return "", fmt.Errorf("exchange code: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 2048))
		return "", fmt.Errorf("google token status %d: %s", resp.StatusCode, string(body))
	}

	var parsed struct {
		AccessToken string `json:"access_token"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&parsed); err != nil {
		return "", fmt.Errorf("decode token response: %w", err)
	}
	if parsed.AccessToken == "" {
		return "", errors.New("empty access token from google")
	}
	return parsed.AccessToken, nil
}

type googleUserInfo struct {
	Sub     string `json:"sub"`
	Email   string `json:"email"`
	Name    string `json:"name"`
	Picture string `json:"picture"`
}

func (s *Service) fetchGoogleUserInfo(ctx context.Context, accessToken string) (*googleUserInfo, error) {
	req, err := http.NewRequestWithContext(
		ctx,
		http.MethodGet,
		"https://www.googleapis.com/oauth2/v3/userinfo",
		nil,
	)
	if err != nil {
		return nil, fmt.Errorf("create userinfo request: %w", err)
	}
	req.Header.Set("Authorization", "Bearer "+accessToken)

	resp, err := s.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("fetch userinfo: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("google userinfo status %d", resp.StatusCode)
	}

	var info googleUserInfo
	if err := json.NewDecoder(resp.Body).Decode(&info); err != nil {
		return nil, fmt.Errorf("decode userinfo: %w", err)
	}
	return &info, nil
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}
