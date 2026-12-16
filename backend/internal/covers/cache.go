package covers

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

const (
	maxCoverBytes = 5 << 20 // 5 MB
	apiPrefix     = "/api/covers/"
)

var (
	supportedExts = []string{".jpg", ".png", ".webp", ".gif"}
	filenameRegex = regexp.MustCompile(`^[a-f0-9]{64}\.(jpg|png|webp|gif)$`)
)

type Cache struct {
	dir    string
	client *http.Client
}

func NewCache(dir string) (*Cache, error) {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, fmt.Errorf("create cover cache dir: %w", err)
	}

	dialer := &net.Dialer{Timeout: 5 * time.Second}
	transport := &http.Transport{
		DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
			host, port, err := net.SplitHostPort(addr)
			if err != nil {
				return nil, err
			}
			ips, err := net.DefaultResolver.LookupIPAddr(ctx, host)
			if err != nil {
				return nil, err
			}
			for _, ipAddr := range ips {
				if !isPublicIP(ipAddr.IP) {
					return nil, fmt.Errorf("blocked non-public IP: %s", ipAddr.IP.String())
				}
			}
			if len(ips) == 0 {
				return nil, errors.New("no resolved IP addresses")
			}
			return dialer.DialContext(ctx, network, net.JoinHostPort(ips[0].IP.String(), port))
		},
	}

	client := &http.Client{
		Timeout:   8 * time.Second,
		Transport: transport,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if len(via) >= 4 {
				return errors.New("too many redirects")
			}
			if req.URL.Scheme != "http" && req.URL.Scheme != "https" {
				return errors.New("unsupported redirect scheme")
			}
			return nil
		},
	}

	return &Cache{
		dir:    dir,
		client: client,
	}, nil
}

func isPublicIP(ip net.IP) bool {
	if ip == nil {
		return false
	}
	if ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast() ||
		ip.IsLinkLocalMulticast() || ip.IsMulticast() || ip.IsUnspecified() {
		return false
	}
	return true
}

func (c *Cache) EnsureCached(ctx context.Context, rawURL string) (string, bool) {
	trimmed := strings.TrimSpace(rawURL)
	if trimmed == "" || strings.HasPrefix(trimmed, apiPrefix) {
		return rawURL, false
	}

	parsed, err := url.Parse(trimmed)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Host == "" {
		return rawURL, false
	}

	sum := sha256.Sum256([]byte(trimmed))
	hash := hex.EncodeToString(sum[:])

	for _, ext := range supportedExts {
		name := hash + ext
		if _, err := os.Stat(filepath.Join(c.dir, name)); err == nil {
			return apiPrefix + name, true
		}
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, trimmed, nil)
	if err != nil {
		return rawURL, false
	}
	req.Header.Set("User-Agent", "CatatanBuku/1.0")

	resp, err := c.client.Do(req)
	if err != nil {
		return rawURL, false
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return rawURL, false
	}

	data, err := io.ReadAll(io.LimitReader(resp.Body, maxCoverBytes+1))
	if err != nil || len(data) == 0 || len(data) > maxCoverBytes {
		return rawURL, false
	}

	ext := extFromImageBytes(data)
	if ext == "" {
		return rawURL, false
	}

	filename := hash + ext
	targetPath := filepath.Join(c.dir, filename)

	tmp, err := os.CreateTemp(c.dir, "cover-*.tmp")
	if err != nil {
		return rawURL, false
	}
	tmpName := tmp.Name()
	if _, err := tmp.Write(data); err != nil {
		_ = tmp.Close()
		_ = os.Remove(tmpName)
		return rawURL, false
	}
	if err := tmp.Close(); err != nil {
		_ = os.Remove(tmpName)
		return rawURL, false
	}
	if err := os.Chmod(tmpName, 0o644); err != nil {
		_ = os.Remove(tmpName)
		return rawURL, false
	}
	if err := os.Rename(tmpName, targetPath); err != nil {
		_ = os.Remove(tmpName)
		return rawURL, false
	}

	return apiPrefix + filename, true
}

func (c *Cache) HandleServe(w http.ResponseWriter, r *http.Request) {
	filename := r.PathValue("filename")
	if !filenameRegex.MatchString(filename) {
		http.NotFound(w, r)
		return
	}

	fullPath := filepath.Join(c.dir, filename)
	f, err := os.Open(fullPath)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer f.Close()

	info, err := f.Stat()
	if err != nil || info.IsDir() {
		http.NotFound(w, r)
		return
	}

	switch filepath.Ext(filename) {
	case ".jpg":
		w.Header().Set("Content-Type", "image/jpeg")
	case ".png":
		w.Header().Set("Content-Type", "image/png")
	case ".webp":
		w.Header().Set("Content-Type", "image/webp")
	case ".gif":
		w.Header().Set("Content-Type", "image/gif")
	}
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	http.ServeContent(w, r, filename, info.ModTime(), f)
}

func extFromImageBytes(data []byte) string {
	mime := http.DetectContentType(data)
	switch mime {
	case "image/jpeg":
		return ".jpg"
	case "image/png":
		return ".png"
	case "image/webp":
		return ".webp"
	case "image/gif":
		return ".gif"
	default:
		return ""
	}
}
