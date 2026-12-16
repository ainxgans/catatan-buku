.PHONY: build-backend test-backend up restart-api down logs

build-backend:
	cd backend && CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="-s -w" -o bin/catatan-buku-api ./cmd/server

test-backend:
	cd backend && go vet ./... && go test -v ./...

up: build-backend
	docker compose up -d --build

restart-api: build-backend
	docker compose restart api

down:
	docker compose down

logs:
	docker compose logs -f api
