package covers

import (
	"crypto/sha256"
	"encoding/hex"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestIsPublicIP(t *testing.T) {
	blocked := []string{"127.0.0.1", "10.0.0.1", "192.168.1.1", "169.254.169.254", "::1", "0.0.0.0"}
	for _, s := range blocked {
		if isPublicIP(net.ParseIP(s)) {
			t.Fatalf("expected %s to be blocked", s)
		}
	}

	if !isPublicIP(net.ParseIP("1.1.1.1")) {
		t.Fatal("expected 1.1.1.1 to be allowed")
	}
}

func TestHandleServeAndFilenameValidation(t *testing.T) {
	dir := t.TempDir()
	cache, err := NewCache(dir)
	if err != nil {
		t.Fatalf("NewCache: %v", err)
	}

	sum := sha256.Sum256([]byte("https://example.com/cover.png"))
	validName := hex.EncodeToString(sum[:]) + ".png"
	// Minimal 1x1 PNG header bytes
	pngBytes := []byte{0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A}
	if err := os.WriteFile(filepath.Join(dir, validName), pngBytes, 0o644); err != nil {
		t.Fatalf("write test cover: %v", err)
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/covers/{filename}", cache.HandleServe)

	req := httptest.NewRequest(http.MethodGet, "/api/covers/"+validName, nil)
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	if got := rec.Header().Get("Content-Type"); got != "image/png" {
		t.Fatalf("expected image/png, got %q", got)
	}
	if got := rec.Header().Get("Cache-Control"); got != "public, max-age=31536000, immutable" {
		t.Fatalf("unexpected Cache-Control: %q", got)
	}

	invalidCases := []string{
		"/api/covers/not-a-hash.png",
		"/api/covers/..%2F..%2Fetc%2Fpasswd",
		"/api/covers/" + hex.EncodeToString(sum[:]) + ".svg",
		"/api/covers/" + hex.EncodeToString(sum[:]) + ".jpg",
	}
	for _, path := range invalidCases {
		badReq := httptest.NewRequest(http.MethodGet, path, nil)
		badRec := httptest.NewRecorder()
		mux.ServeHTTP(badRec, badReq)
		if badRec.Code != http.StatusNotFound {
			t.Fatalf("expected 404 for %s, got %d", path, badRec.Code)
		}
	}

	// Also verify HandleServe directly blocks path traversal
	directReq := httptest.NewRequest(http.MethodGet, "/api/covers/x", nil)
	directReq.SetPathValue("filename", "../etc/passwd")
	directRec := httptest.NewRecorder()
	cache.HandleServe(directRec, directReq)
	if directRec.Code != http.StatusNotFound {
		t.Fatalf("expected 404 for direct traversal, got %d", directRec.Code)
	}
}
