# ──────────────────────────────────────────────────────────────────────────────
# Makefile — shorthand for common Docker Compose operations
#
# Usage: make <target>
#   e.g. make up, make down, make logs, make shell-api
# ──────────────────────────────────────────────────────────────────────────────

.PHONY: up up-d down down-v build logs logs-api logs-frontend \
        shell-api shell-frontend shell-db \
        prod-up prod-down \
        ps clean prune

# ── Development ───────────────────────────────────────────────────────────────

## Start all services (attach to logs)
up:
	docker compose up

## Start all services in the background
up-d:
	docker compose up -d

## Stop and remove containers (volumes preserved)
down:
	docker compose down

## Stop and remove containers + volumes (full reset — reinstalls node_modules)
down-v:
	docker compose down -v

## Rebuild all images (needed after Dockerfile or package.json changes)
build:
	docker compose build

## Rebuild a specific service: make build SERVICE=api
build-one:
	docker compose build $(SERVICE)

## Follow logs from all services
logs:
	docker compose logs -f

## Follow logs from the API only
logs-api:
	docker compose logs -f api

## Follow logs from the frontend only
logs-frontend:
	docker compose logs -f frontend

## List all services and their status
ps:
	docker compose ps

# ── Shells ────────────────────────────────────────────────────────────────────

## Open a shell inside the running API container
shell-api:
	docker compose exec api sh

## Open a shell inside the running frontend container
shell-frontend:
	docker compose exec frontend sh

## Open a psql session in the running postgres container
shell-db:
	docker compose exec postgres psql -U devboard -d devboard

# ── Production simulation ─────────────────────────────────────────────────────

## Build and start the production stack (nginx + compiled assets)
prod-up:
	docker compose -f docker-compose.prod.yml up --build

## Stop the production stack
prod-down:
	docker compose -f docker-compose.prod.yml down

# ── Housekeeping ──────────────────────────────────────────────────────────────

## Remove stopped containers, dangling images, unused networks
clean:
	docker compose down
	docker image prune -f

## Nuclear option — removes everything Docker-related (careful!)
prune:
	docker system prune -a --volumes
