package config

import "testing"

func TestIsEmailAllowed(t *testing.T) {
	multiUser := &Config{AllowedEmails: map[string]struct{}{}}
	if !multiUser.IsEmailAllowed("anyone@example.com") {
		t.Fatal("expected empty AllowedEmails to allow all users")
	}

	restricted := &Config{
		AllowedEmails: map[string]struct{}{
			"owner@example.com": {},
		},
	}
	if !restricted.IsEmailAllowed("  OWNER@Example.com ") {
		t.Fatal("expected case-insensitive trimmed match to be allowed")
	}
	if restricted.IsEmailAllowed("stranger@example.com") {
		t.Fatal("expected unlisted email to be rejected")
	}
}
