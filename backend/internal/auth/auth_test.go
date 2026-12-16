package auth

import "testing"

func TestTokenHelpers(t *testing.T) {
	t1, err := GenerateRandomToken(16)
	if err != nil {
		t.Fatalf("GenerateRandomToken: %v", err)
	}
	t2, err := GenerateRandomToken(16)
	if err != nil {
		t.Fatalf("GenerateRandomToken: %v", err)
	}
	if len(t1) != 32 {
		t.Fatalf("expected 32 hex chars, got %d", len(t1))
	}
	if t1 == t2 {
		t.Fatal("expected unique random tokens")
	}

	h1 := HashToken(t1)
	h2 := HashToken(t1)
	if h1 != h2 || len(h1) != 64 {
		t.Fatalf("unexpected hash output: %q", h1)
	}
	if h1 == t1 {
		t.Fatal("hash should not equal raw token")
	}
}
