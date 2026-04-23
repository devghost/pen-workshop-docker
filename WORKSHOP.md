# Docker for Frontend Developers

A practical, hands-on guide to Docker and Docker Compose — from zero to a full
local dev environment with hot reload, all the way to a production deploy on
Railway.

---

## Table of contents

- [Overview](#overview)
- [Part 0 — Prerequisites & Setup](#part-0--prerequisites--setup)
- [Part 1 — Core Concepts](#part-1--core-concepts)
- [Part 2 — Your First Dockerfile](#part-2--your-first-dockerfile)
- [Part 3 — Docker Compose for Local Development](#part-3--docker-compose-for-local-development)
- [Part 4 — Production-Ready Containers](#part-4--production-ready-containers)
- [Part 5 — Environment Variables](#part-5--environment-variables)
- [Part 6 — Deploying to Railway](#part-6--deploying-to-railway)
- [Part 7 — Vercel and When Containers Aren't the Answer](#part-7--vercel-and-when-containers-arent-the-answer)
- [Quick Reference](#quick-reference)
- [Troubleshooting](#troubleshooting)

---

## Overview

### Why should a frontend developer care about Docker?

You write components, you run `npm install`, you open `localhost:3000`. What
does Docker have to do with you?

More than you might think.

**Scenario A — The new team member.**
A colleague clones your repo, runs `npm install`, and gets a cascade of errors
because they are on Node 18 while you're on Node 20. Nothing in the README
mentions this. It takes two hours to diagnose.

**Scenario B — The database.**
Your app needs PostgreSQL. You spend a morning installing it natively, it
conflicts with a port already in use, and you end up with a broken Homebrew
setup. Your Windows teammate has a completely different problem.

**Scenario C — The staging mystery.**
Your app works on your machine but fails in CI. The environment is subtly
different — a different timezone, a different version of a system library — and
you have no way to reproduce it locally.

Docker solves all three scenarios by packaging an application together with
everything it needs to run: runtime, dependencies, config, and environment. The
result is a container that behaves identically on every machine — your laptop,
your colleague's laptop, CI, and production.

### What we'll build

The workshop uses **DevBoard**, a minimal task tracker:

- **Frontend** — Vite + vanilla JavaScript, served by nginx in production
- **API** — Express REST API (Node.js)

The app is intentionally simple. The point is Docker, not the application.

### Duration and structure

| Part | Topic | Time |
|------|-------|------|
| 0 | Prerequisites & setup | 20 min |
| 1 | Core concepts | 30 min |
| 2 | Your first Dockerfile | 45 min |
| 3 | Docker Compose for local development | 60 min |
| 4 | Production-ready containers | 45 min |
| 5 | Environment variables | 30 min |
| 6 | Deploying to Railway | 30 min |
| 7 | Vercel and when not to use containers | 15 min |

Total: ~4.5 hours. Take breaks between parts.

---

## Part 0 — Prerequisites & Setup

### 0.1 Install Docker Desktop

Docker Desktop is the easiest way to get Docker running on macOS or Windows.
On Linux you can install Docker Engine directly.

**macOS / Windows**

Go to [docs.docker.com/get-docker](https://docs.docker.com/get-docker/) and
download the installer for your OS. Follow the instructions, then launch
Docker Desktop. You should see the Docker whale icon in your menu bar or
taskbar.

**Linux (Ubuntu / Debian)**

```bash
# Add Docker's official GPG key and repository
sudo apt-get update
sudo apt-get install ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
  https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update
sudo apt-get install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Allow your user to run Docker without sudo
sudo usermod -aG docker $USER
# Log out and back in for the group change to take effect
```

### 0.2 Verify the installation

```bash
docker --version
# Docker version 26.x.x, build ...

docker compose version
# Docker Compose version v2.x.x

docker run hello-world
```

The last command downloads a tiny test image, runs it, and prints a
confirmation message. If you see "Hello from Docker!" you're ready to go.

> **What just happened?**
> Docker pulled the `hello-world` image from Docker Hub (the public registry),
> created a container from it, ran the container, and then stopped it. You'll
> understand every part of that in the next section.

### 0.3 Explore the starter app (no Docker yet)

Before we containerise anything, get the app running the normal way so you
understand what we're working with.

```bash
# Terminal 1 — start the API
cd starter/api
npm install
npm run dev
# → API running on http://localhost:3001

# Terminal 2 — start the frontend
cd starter/frontend
npm install
npm run dev
# → http://localhost:5173
```

Open [http://localhost:5173](http://localhost:5173). You should see DevBoard
with a few pre-seeded tasks. Add a task, toggle one, delete one. Everything
works.

Now count what it took to get here:

- Node.js installed (a specific version)
- npm installed
- Two terminal windows
- Manual dependency installation in two directories
- Two separate processes to manage

With Docker + Compose, you'll replace all of that with `docker compose up`.

---

## Part 1 — Core Concepts

Before writing a single line of Docker config, you need to understand five
terms. Everything else builds on these.

### 1.1 Image

An **image** is a read-only snapshot of a filesystem plus metadata about how
to run it (which command to execute, which ports to expose, etc.).

Think of an image like a class in programming: it's a blueprint. You never
run an image directly — you create a container from it.

```
Image = filesystem snapshot + runtime config
```

Images are layered. Each instruction in a Dockerfile adds a layer. Layers are
cached, so if you change a late instruction, Docker only rebuilds from that
point — earlier layers are reused from cache. This is why you install
dependencies before copying source code.

### 1.2 Container

A **container** is a running instance of an image.

```
Container = Image (blueprint) + running process
```

Containers are isolated from each other and from the host. They have their own
filesystem, their own network stack, and their own process tree. But unlike a
virtual machine, they share the host's kernel — that's what makes them
lightweight and fast to start.

You can run many containers from the same image. Stop a container and it
disappears (unless you explicitly told Docker to keep it). The image it came
from is unaffected.

### 1.3 Registry

A **registry** is a server that stores and distributes images. Docker Hub
(`hub.docker.com`) is the default public registry. When you run:

```bash
docker pull node:20-alpine
```

Docker contacts Docker Hub, finds the `node` image with the `20-alpine` tag,
and downloads it to your local machine.

Other registries you'll encounter:

| Registry | Used by |
|----------|---------|
| Docker Hub | Public images (node, nginx, postgres, etc.) |
| GitHub Container Registry (ghcr.io) | GitHub-hosted images |
| Google Artifact Registry | Google Cloud |
| Railway / Render | Internal deployment registries |

### 1.4 Volume

A **volume** is a way to persist data beyond the lifecycle of a container.

By default a container's filesystem is ephemeral — stop the container and any
files written inside it are gone. Volumes solve this by mounting a directory
from the host (or a Docker-managed location) into the container.

Two kinds you'll use in this workshop:

**Bind mount** — maps a specific host path into the container. Used for source
code in development so the container sees your edits in real time.

```
/home/you/project/src  →  /app/src  (inside the container)
```

**Named volume** — Docker manages the storage location. Used for `node_modules`
so the container's packages don't get overwritten by the host's (which may have
been built for a different OS/architecture).

```
frontend_modules  →  /app/node_modules  (Docker manages the location)
```

### 1.5 Network

Docker containers on the same **network** can reach each other by service name.
When Docker Compose creates a network, every service automatically gets a DNS
entry matching its service name.

That's why in `vite.config.js` you can write:

```js
proxy: {
  '/tasks': { target: 'http://api:3001' }
}
```

`api` resolves to the API container's IP on the internal Docker network.
From the host, you can't use that hostname — it only works container-to-container.

### 1.6 Quick mental model

```
Docker Hub / Registry
      │
      │  docker pull / docker build
      ▼
   Image  ──────────────  docker run  ──────────────►  Container
 (blueprint)                                           (running process)
      │                                                      │
      │                                               Volume (storage)
      │                                               Network (communication)
```

---

## Part 2 — Your First Dockerfile

### 2.1 What is a Dockerfile?

A `Dockerfile` is a text file that describes how to build an image. Each line
is an instruction. Docker executes them in order, creating a new image layer
for each one.

```dockerfile
FROM node:20-alpine        # Start from an official Node.js image
WORKDIR /app               # Set the working directory inside the container
COPY package.json .        # Copy package.json into /app
RUN npm ci                 # Run npm ci inside the container
COPY . .                   # Copy the rest of the source
EXPOSE 3001                # Document that port 3001 will be used
CMD ["node", "server.js"]  # Default command when the container starts
```

Common instructions:

| Instruction | Purpose |
|-------------|---------|
| `FROM` | Base image to build on |
| `WORKDIR` | Set (and create) the working directory |
| `COPY` | Copy files from the build context into the image |
| `ADD` | Like COPY but also handles URLs and tar extraction (prefer COPY) |
| `RUN` | Execute a shell command during the build |
| `ENV` | Set an environment variable (available at build time and runtime) |
| `ARG` | Build-time variable (only available during `docker build`) |
| `EXPOSE` | Document which port the app listens on (informational only) |
| `CMD` | Default command when the container starts (can be overridden) |
| `ENTRYPOINT` | Main executable (CMD becomes arguments to ENTRYPOINT) |

### 2.2 Write a Dockerfile for the API

Navigate to `starter/api/`. We'll write a Dockerfile for it together.

Create a file called `Dockerfile` (no extension) in `starter/api/`:

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev
COPY . .
EXPOSE 3001
CMD ["node", "server.js"]
```

Let's look at each line:

**`FROM node:20-alpine`**

We start from the official Node.js image. The `20` tag pins the Node major
version so the image doesn't silently change. `alpine` means the base OS is
Alpine Linux, a minimal distribution (~5 MB vs ~900 MB for Debian). Always
prefer `alpine` variants for smaller, faster images.

Available tags: `node:20`, `node:20-alpine`, `node:20-slim`, `node:lts-alpine`.
Use `node:20-alpine` for production; avoid `node:latest` (unpinned = risky).

**`WORKDIR /app`**

Creates `/app` inside the container and sets it as the current directory.
All subsequent `COPY`, `RUN`, and `CMD` instructions use this as their working
directory. Think of it as `mkdir -p /app && cd /app`.

**`COPY package.json package-lock.json* ./`**

Copy the package manifests first, before anything else. The `*` on
`package-lock.json` makes it optional (works even if the lockfile doesn't
exist). This is the layer-caching trick: if `package.json` hasn't changed,
Docker uses the cached layer for the `npm ci` step below.

**`RUN npm ci --omit=dev`**

`npm ci` is like `npm install` but uses `package-lock.json` exactly —
deterministic, faster in CI, and correctly handles peer deps. `--omit=dev`
skips devDependencies (test runners, linters, etc.) in the image. Smaller image,
smaller attack surface.

**`COPY . .`**

Copy the rest of the source code. This comes after `npm ci` so that changing
your source code doesn't invalidate the node_modules layer.

**`EXPOSE 3001`**

Documents which port the app listens on. This does NOT actually open the port —
that happens when you run the container with `-p 3001:3001`. Think of `EXPOSE`
as documentation.

**`CMD ["node", "server.js"]`**

The default command. Use the JSON array form (exec form), not the string form
(`CMD node server.js`). The string form runs via shell (`/bin/sh -c`) which
means your process won't receive OS signals like `SIGTERM` correctly — the
shell will eat them. Exec form runs the process directly.

### 2.3 Build and run the API image

```bash
cd starter/api

# Build the image and tag it as "devboard-api"
docker build -t devboard-api .

# Check that the image was created
docker images | grep devboard-api

# Run a container from the image
docker run -p 3001:3001 devboard-api
```

The `-p 3001:3001` flag maps port 3001 on your host to port 3001 in the
container. The format is `hostPort:containerPort`.

Test it:

```bash
curl http://localhost:3001/health
# {"status":"ok","uptime":...}

curl http://localhost:3001/tasks
# [{"id":"1","title":"Read the WORKSHOP.md guide",...}]
```

Press `Ctrl+C` to stop the container.

> **What just happened?**
> Docker started a process (`node server.js`) inside an isolated environment.
> The `-p` flag punched a hole in that isolation to forward traffic from your
> host port 3001 to the container's port 3001. Everything else (filesystem,
> network, environment) is isolated.

### 2.4 Useful flags for `docker run`

```bash
# Run in the background (detached mode)
docker run -d -p 3001:3001 --name my-api devboard-api

# See running containers
docker ps

# See all containers (including stopped ones)
docker ps -a

# Follow the logs of a named container
docker logs -f my-api

# Execute a command inside a running container (useful for debugging)
docker exec -it my-api sh

# Stop and remove the container
docker stop my-api
docker rm my-api

# Stop + remove in one step
docker rm -f my-api
```

### 2.5 The .dockerignore file

A `.dockerignore` file works like `.gitignore` but for the Docker build context.
When you run `docker build .`, Docker sends the entire current directory to the
Docker daemon as the "build context". Without `.dockerignore`, it sends
`node_modules/`, `.git/`, build artifacts — all of it.

Create `starter/api/.dockerignore`:

```
node_modules
dist
.env
.env.*
*.log
```

Why this matters:

| Without .dockerignore | With .dockerignore |
|----------------------|-------------------|
| Sends node_modules (100+ MB) to daemon | Sends only source files (~10 KB) |
| Build context bloated | Faster builds |
| .env files might leak into the image | Secrets stay out |

Rule of thumb: any directory in `.gitignore` probably belongs in
`.dockerignore` too.

### 2.6 Checkpoint

Before moving on, verify:

```bash
# Build the image
docker build -t devboard-api starter/api/

# Run it
docker run -d -p 3001:3001 --name api devboard-api

# Health check
curl http://localhost:3001/health
# Should return: {"status":"ok","uptime":...}

# Clean up
docker rm -f api
```

---

## Part 3 — Docker Compose for Local Development

Running containers manually with `docker run` gets tedious fast. As soon as
you have more than one service you need to:

- Remember the right flags for each one
- Start them in the right order
- Wire them together on a network
- Manage environment variables
- Handle volumes

**Docker Compose** solves all of that with a single YAML file.

### 3.1 docker-compose.yml structure

A Compose file describes your entire application stack. The top-level keys are:

```yaml
services:    # the containers that make up your app
volumes:     # named volumes (optional)
networks:    # custom networks (optional)
```

Each service maps to one container:

```yaml
services:
  frontend:
    build: ./frontend    # build from the Dockerfile in ./frontend
    ports:
      - "5173:5173"      # hostPort:containerPort
    volumes:
      - ./frontend:/app  # bind mount: source → destination in container
    environment:
      - NODE_ENV=development
    depends_on:
      - api              # start api before frontend
```

### 3.2 Create the development Compose file

Create `starter/docker-compose.yml`:

```yaml
services:

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile.dev
    ports:
      - "5173:5173"
    volumes:
      - ./frontend:/app
      - frontend_modules:/app/node_modules
    environment:
      - NODE_ENV=development
    depends_on:
      - api
    networks:
      - devboard

  api:
    build:
      context: ./api
      dockerfile: Dockerfile
    ports:
      - "3001:3001"
    volumes:
      - ./api:/app
      - api_modules:/app/node_modules
    environment:
      - NODE_ENV=development
      - PORT=3001
    command: ["node", "--watch", "server.js"]
    networks:
      - devboard

volumes:
  frontend_modules:
  api_modules:

networks:
  devboard:
    driver: bridge
```

### 3.3 The development Dockerfile for the frontend

We need a separate `Dockerfile.dev` for the frontend because:

- In development we want `vite dev` with HMR, not `nginx` with a static build
- The source code is mounted as a volume, not copied
- We don't need the builder stage

Create `starter/frontend/Dockerfile.dev`:

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci
EXPOSE 5173
CMD ["npx", "vite", "--host", "0.0.0.0"]
```

**Why `--host 0.0.0.0`?**

By default, Vite only binds to `127.0.0.1` (loopback). Inside a container,
`127.0.0.1` only refers to the container itself — your host machine can't reach
it. Binding to `0.0.0.0` means "accept connections on all interfaces", including
the one Docker bridged to the host.

You can also set this in `vite.config.js`:

```js
export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
})
```

### 3.4 The node_modules volume trick

Notice the two named volumes:

```yaml
volumes:
  - ./frontend:/app             # bind mount: your source code
  - frontend_modules:/app/node_modules   # named volume: node_modules
```

Without the named volume, the bind mount (`./frontend:/app`) would overwrite
everything in `/app` with what's on your host — including `node_modules`.
Your host's `node_modules` might not be compatible with the container's OS
(e.g., native modules compiled for macOS won't run on Alpine Linux).

With the named volume, Docker mounts the host source at `/app` first, then
mounts the Docker-managed volume at `/app/node_modules`. The named volume
"wins" for the `node_modules` directory — the container uses the packages it
installed during `RUN npm ci`, not the ones on your host.

Result: editing `src/main.js` on your host triggers HMR. Changing
`package.json` requires a rebuild (`docker compose up --build`).

### 3.5 Update vite.config.js to proxy API requests

The frontend needs to call the API. In development, both run inside Docker on
the `devboard` network, so the frontend can reach the API at `http://api:3001`.

Update `starter/frontend/vite.config.js`:

```js
import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/tasks':  { target: 'http://api:3001', changeOrigin: true },
      '/health': { target: 'http://api:3001', changeOrigin: true },
    },
  },
})
```

Now any request to `/tasks` from the frontend is forwarded to the API container.
This means:
1. No CORS issues (same origin from the browser's perspective)
2. No hardcoded URLs in the frontend code
3. The API port doesn't even need to be published to the host

### 3.6 Start everything with docker compose up

```bash
cd starter   # (or wherever your docker-compose.yml is)

# Build images and start all services
docker compose up

# Or build + start in the background
docker compose up -d --build
```

Docker Compose:
1. Reads `docker-compose.yml`
2. Builds images for any service with a `build:` key (using the cache)
3. Creates the `devboard` network
4. Creates the named volumes
5. Starts the `api` container first (because `frontend` depends_on it)
6. Starts the `frontend` container

Open [http://localhost:5173](http://localhost:5173).

Now edit `starter/frontend/src/style.css` — change a color. The browser
should update without a full reload. That's HMR working through Docker volumes.

### 3.7 Essential Compose commands

```bash
# Start (attach to logs)
docker compose up

# Start in the background
docker compose up -d

# Rebuild images before starting (needed after Dockerfile changes)
docker compose up --build

# Stop all services (containers removed, volumes and networks preserved)
docker compose down

# Stop + remove named volumes (fresh start — node_modules reinstalled on next up)
docker compose down -v

# List running services
docker compose ps

# Tail logs from all services
docker compose logs -f

# Tail logs from a specific service
docker compose logs -f api

# Exec into a running container
docker compose exec api sh
docker compose exec frontend sh

# Run a one-off command without starting the service
docker compose run --rm api node --version

# Restart a specific service
docker compose restart frontend

# Pull latest images (for services using pre-built images)
docker compose pull
```

### 3.8 Depends_on and health checks

`depends_on` ensures Docker starts services in the right order. But it only
waits for the container to start — not for the process inside to be ready.

For a simple app like DevBoard this is fine. For a more complex setup (frontend
waiting for a database to be accepting connections), use a health check:

```yaml
api:
  ...
  healthcheck:
    test: ["CMD", "curl", "-f", "http://localhost:3001/health"]
    interval: 5s
    timeout: 3s
    retries: 5
    start_period: 10s

frontend:
  ...
  depends_on:
    api:
      condition: service_healthy   # wait until healthcheck passes
```

### 3.9 Checkpoint — part 3

```bash
# Bring up the full stack
docker compose up

# Verify both services are running
docker compose ps

# Confirm the API is reachable from within the frontend container
docker compose exec frontend wget -qO- http://api:3001/health

# Make a live edit to starter/frontend/src/style.css
# → HMR should update the browser without a full reload

# Bring everything down
docker compose down
```

---

## Part 4 — Production-Ready Containers

Development containers are optimised for speed of iteration: hot reload,
verbose logging, dev tools. Production containers are optimised for size,
security, and correctness.

### 4.1 Multi-stage builds

A **multi-stage build** uses multiple `FROM` statements in a single Dockerfile.
Each stage produces intermediate artifacts; only the final stage is kept in the
image. You get a tiny production image without a separate build machine.

For the frontend, the pattern is:

```
Stage 1 (deps)     — install npm packages
       ↓ (only node_modules copied forward)
Stage 2 (builder)  — run `npm run build`
       ↓ (only /dist copied forward)
Stage 3 (runner)   — nginx serving /dist
```

The final image contains only nginx and your static HTML/JS/CSS files.
**No Node.js. No npm. No source code.** Around 25 MB total.

```dockerfile
# Stage 1 — install dependencies
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

# Stage 2 — build
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build
# /app/dist now contains the static files

# Stage 3 — serve
FROM nginx:1.27-alpine AS runner
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

`COPY --from=deps` and `COPY --from=builder` are the key: they reach into
previous stages and pull out only what's needed.

### 4.2 The nginx config

When you serve a Vite SPA with nginx you need to handle:

1. **Static files** — serve from `/usr/share/nginx/html`
2. **SPA routing** — any URL that doesn't match a file should return `index.html`
3. **Caching** — hashed filenames can be cached forever; `index.html` should not
4. **Gzip** — compress assets
5. **API proxying** — forward `/tasks` to the API service

```nginx
server {
    listen 80;

    root /usr/share/nginx/html;
    index index.html;

    gzip on;
    gzip_types text/plain text/css application/javascript application/json;

    # Cache hashed assets (JS, CSS) for 1 year — Vite adds content hashes
    location ~* \.(js|css|png|jpg|svg|woff2?)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }

    # SPA fallback — unknown routes return index.html
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Proxy API requests to the api service
    location /tasks {
        proxy_pass         http://api:3001;
        proxy_http_version 1.1;
        proxy_set_header   Host $host;
        proxy_set_header   X-Real-IP $remote_addr;
    }

    location /health {
        proxy_pass http://api:3001;
    }
}
```

Save this as `starter/frontend/nginx.conf`.

### 4.3 Create the production Dockerfile

Save this as `starter/frontend/Dockerfile` (the same file you'll use in
production — replace the simple one from Part 2):

```dockerfile
# Stage 1 — deps
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

# Stage 2 — builder
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# Stage 3 — runner (nginx)
FROM nginx:1.27-alpine AS runner
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

### 4.4 Optimise the API Dockerfile

Add two improvements to the API Dockerfile:

**Run as a non-root user.** By default containers run as `root`. If an attacker
exploits a vulnerability in your app they get root inside the container. Not
the end of the world (containers are isolated), but it's easy to avoid:

```dockerfile
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

FROM node:20-alpine AS runner
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser
WORKDIR /app
COPY --from=deps --chown=appuser:appgroup /app/node_modules ./node_modules
COPY --chown=appuser:appgroup . .
ENV NODE_ENV=production
ENV PORT=3001
EXPOSE 3001
CMD ["node", "server.js"]
```

**Use exec form for CMD.** You already know this from Part 2 — exec form
delivers OS signals to the process instead of burying them in a shell.

### 4.5 Build and compare image sizes

```bash
# Build the production frontend image
docker build -t devboard-frontend:prod starter/frontend/

# Build the dev image
docker build -t devboard-frontend:dev -f starter/frontend/Dockerfile.dev starter/frontend/

# Compare sizes
docker images | grep devboard

# You should see something like:
# devboard-frontend  prod   ...   24MB
# devboard-frontend  dev    ...   180MB
```

The production image is 6-7x smaller because it contains only nginx and the
compiled static files — no Node.js, no source code.

### 4.6 The production Compose file

Create `starter/docker-compose.prod.yml`:

```yaml
services:

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
      args:
        VITE_API_URL: ""
    ports:
      - "8080:80"
    depends_on:
      - api
    networks:
      - devboard
    restart: unless-stopped

  api:
    build:
      context: ./api
      dockerfile: Dockerfile
    expose:
      - "3001"
    environment:
      - NODE_ENV=production
      - PORT=3001
    networks:
      - devboard
    restart: unless-stopped

networks:
  devboard:
    driver: bridge
```

Notice:
- The frontend uses `Dockerfile` (multi-stage), not `Dockerfile.dev`
- There are no source bind-mounts
- The API port is not published to the host (`expose` vs `ports`) —
  nginx handles routing internally
- `restart: unless-stopped` automatically restarts containers that crash

```bash
# Build and run the production stack
docker compose -f docker-compose.prod.yml up --build

# Visit http://localhost:8080
```

### 4.7 Checkpoint — part 4

- Build both frontend images and compare their sizes
- Start the production Compose stack with `docker compose -f docker-compose.prod.yml up --build`
- Verify [http://localhost:8080](http://localhost:8080) works
- Stop a container with `docker compose -f docker-compose.prod.yml stop api` and confirm `restart: unless-stopped` brings it back
- Run `docker compose -f docker-compose.prod.yml down` to clean up

---

## Part 5 — Environment Variables

Environment variables are the standard way to configure containers. The twelve-
factor app methodology calls this "III. Config: store config in the environment."

### 5.1 Three ways to set env vars in Docker

**1 — Inline in docker-compose.yml**

```yaml
services:
  api:
    environment:
      - NODE_ENV=production
      - PORT=3001
```

Fine for non-sensitive config. Goes into version control. Don't use for secrets.

**2 — An .env file (loaded by Compose)**

Compose automatically reads `.env` in the same directory as `docker-compose.yml`
and substitutes `${VARIABLE}` references:

```yaml
# docker-compose.yml
services:
  api:
    environment:
      - NODE_ENV=${NODE_ENV}
      - PORT=${PORT}
```

```
# .env
NODE_ENV=development
PORT=3001
```

Add `.env` to `.gitignore`. Commit `.env.example` with placeholder values so
teammates know what's needed.

**3 — env_file directive**

```yaml
services:
  api:
    env_file:
      - .env
      - .env.local    # overrides .env, if it exists
```

Compose reads the file and passes every key=value to the container. Cleaner
than listing them individually in `environment:`.

### 5.2 Build-time vs runtime variables

This distinction is critical for Vite apps.

**Build-time variables (Vite / ARG)**

Vite replaces `import.meta.env.VITE_*` references at build time. By the time
the app is running in a browser there is no Node.js — the values are baked
into the JS bundle.

```dockerfile
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build
```

Pass the value at build time:

```bash
docker build --build-arg VITE_API_URL=https://api.example.com -t frontend .
```

Or in Compose:

```yaml
build:
  context: ./frontend
  args:
    VITE_API_URL: https://api.example.com
```

**Runtime variables (Node.js / ENV)**

Node.js reads `process.env` when it starts. Pass these at `docker run` time:

```bash
docker run -e PORT=4000 devboard-api
```

Or in Compose:

```yaml
environment:
  - PORT=3001
```

**The common mistake** is trying to change a `VITE_*` variable at runtime.
It won't work — the value is baked into the bundle during `npm run build`.
If you need a different API URL in staging vs production, you need different
builds (or a different approach like injecting config at request time via
an nginx `sub_filter`).

### 5.3 Secrets management

Never put real secrets (API keys, database passwords, JWT secrets) in:

- Dockerfile (they end up in the image and are readable by anyone who has it)
- docker-compose.yml committed to git
- .env committed to git
- Build args (they appear in `docker history`)

For production, use the platform's secret management:

| Platform | Mechanism |
|----------|-----------|
| Railway | Environment variables (encrypted) |
| Vercel | Environment variables |
| Docker Swarm | `docker secret` |
| Kubernetes | `Secret` objects |
| AWS | Secrets Manager / Parameter Store |
| GitHub Actions | Repository secrets |

For local dev, `.env` files (in `.gitignore`) are fine.

### 5.4 Docker Compose env_file example

```yaml
# docker-compose.yml
services:
  api:
    build: ./api
    env_file:
      - .env          # shared config
      - .env.local    # personal overrides (optional, gitignored)
    ports:
      - "3001:3001"
```

```
# .env.example  (committed to git — safe values only)
PORT=3001
NODE_ENV=development
VITE_API_URL=

# .env  (gitignored — real values)
PORT=3001
NODE_ENV=development
VITE_API_URL=
```

```bash
cp .env.example .env
# edit .env as needed
docker compose up
```

### 5.5 Inspect env vars in a running container

```bash
# Print all environment variables inside the container
docker compose exec api env

# Or for a specific variable
docker compose exec api printenv NODE_ENV
```

---

## Part 6 — Deploying to Railway

Railway is a hosting platform that can deploy Docker containers directly from
a Git repository. It's a great fit for full-stack apps because it handles
databases, environment variables, and custom domains.

### 6.1 How Railway deployment works

1. You push code to GitHub
2. Railway detects a `Dockerfile` (or uses Nixpacks to auto-detect the runtime)
3. Railway builds the image in their cloud
4. Railway runs the container on their infrastructure
5. Railway assigns a public URL

For the DevBoard API, Railway will:
- Build the image using `api/Dockerfile`
- Run the container with the environment variables you configure
- Give it a public URL like `https://devboard-api-production.up.railway.app`

### 6.2 Create a Railway account and project

1. Go to [railway.app](https://railway.app) and sign in with GitHub
2. Click "New Project" → "Deploy from GitHub repo"
3. Select your forked version of this repository

If your repository has multiple services (frontend and API in subdirectories),
Railway can deploy each as a separate service.

### 6.3 Deploy the API

In Railway:

1. Click "Add Service" → "GitHub Repo"
2. Select your repository
3. Under "Settings" → "Build":
   - Set the **Root Directory** to `solution/api` (or wherever your API Dockerfile lives)
   - Railway will find the `Dockerfile` automatically
4. Under "Variables" add:
   - `NODE_ENV` = `production`
   - `PORT` = `3001` (Railway maps this to their internal port system)
5. Click "Deploy"

Railway will build the image and deploy it. You'll see live build logs.
Once it's green, click "Generate Domain" to get a public URL.

Test it:

```bash
curl https://your-api.up.railway.app/health
# {"status":"ok","uptime":...}
```

### 6.4 Deploy the frontend

The frontend needs to know the API URL at build time (it's a `VITE_*` variable).

In Railway:

1. Add another service → select the same repository
2. Set the **Root Directory** to `solution/frontend`
3. Under "Variables" add:
   - `VITE_API_URL` = `https://your-api.up.railway.app`
4. Click "Deploy"

Railway builds the Docker image with `--build-arg VITE_API_URL=...` and runs
the nginx container. Generate a domain for the frontend too.

> **Important:** Every time you change `VITE_API_URL`, you need to redeploy
> the frontend (it's baked in at build time). Environment variable changes on
> the API side take effect on the next restart — no rebuild needed.

### 6.5 The railway.json file (optional)

You can configure Railway deployments from code by adding a `railway.json`
file to your project root:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build": {
    "builder": "DOCKERFILE",
    "dockerfilePath": "solution/api/Dockerfile"
  },
  "deploy": {
    "startCommand": "node server.js",
    "restartPolicyType": "ON_FAILURE",
    "restartPolicyMaxRetries": 3
  }
}
```

### 6.6 Add a database (bonus)

Railway makes it trivial to add a PostgreSQL database:

1. In your project, click "Add Service" → "Database" → "PostgreSQL"
2. Railway creates a managed Postgres instance and injects `DATABASE_URL`
   into all services automatically

In your API, you'd read it as `process.env.DATABASE_URL`. No more in-memory
storage, no manual database setup.

### 6.7 Railway vs alternatives

| Platform | Containers | Databases | Free tier | Best for |
|----------|-----------|-----------|-----------|---------|
| Railway | Yes | Yes (Postgres, MySQL, Redis) | Yes (limited) | Full-stack apps |
| Render | Yes | Yes | Yes (limited) | Similar to Railway |
| Fly.io | Yes | Yes | Yes (limited) | Global deployments |
| Heroku | Yes (dynos) | Yes | No (paid only now) | Legacy apps |
| DigitalOcean App Platform | Yes | Yes | No | Simple deployments |
| AWS ECS | Yes | Yes | Pay-per-use | Enterprise |

---

## Part 7 — Vercel and When Containers Aren't the Answer

Docker and containers are powerful, but they're not the right tool for
everything. Vercel is a compelling alternative for frontend-heavy projects.

### 7.1 How Vercel works (it's not containers)

Vercel uses a serverless/edge model:

1. You push code to GitHub
2. Vercel builds your app (`npm run build`)
3. Static files are served from a global CDN
4. Server-side code (API routes, Server Components) runs as serverless functions

There are no persistent containers. There is no `Dockerfile`. Vite output is
served directly from the CDN.

### 7.2 When to use Vercel

| Use case | Vercel | Railway/Docker |
|---------|--------|---------------|
| Static site / SPA | Excellent | Overkill |
| Next.js app | Excellent (built for it) | Works but loses some features |
| Backend API with long-running processes | No | Yes |
| WebSockets | No (serverless functions are stateless) | Yes |
| Consistent dev/prod environments | Limited | Yes |
| Complex multi-service stack | No | Yes |
| Database that needs to stay warm | No | Yes |

### 7.3 Deploying the frontend to Vercel

For the DevBoard frontend:

```bash
npm i -g vercel

cd solution/frontend
vercel

# Vercel detects Vite and configures the build automatically:
#   Build command: npm run build
#   Output directory: dist
#   Install command: npm install
```

Set the `VITE_API_URL` environment variable in the Vercel dashboard to point
at your Railway API URL. Every push to `main` triggers an automatic redeploy.

### 7.4 Hybrid architecture

A common and pragmatic pattern:

```
Frontend (Vite SPA) → Vercel (CDN, free, fast)
API (Node/Express)  → Railway (container, always on)
Database            → Railway (Postgres)
```

Vercel for the parts that are well-served by CDNs and serverless.
Railway/Docker for the parts that need persistent processes or multiple services.

---

## Quick Reference

### Essential Docker commands

```bash
# Images
docker images                          # list local images
docker pull node:20-alpine             # download an image
docker build -t name:tag .             # build from Dockerfile in current dir
docker build -t name:tag --build-arg KEY=val .  # with build args
docker rmi name:tag                    # remove an image
docker image prune                     # remove dangling images

# Containers
docker run image                       # run a container
docker run -d image                    # detached (background)
docker run -p 3001:3001 image          # publish port host:container
docker run -e KEY=val image            # set env var
docker run -v /host/path:/app image    # bind mount
docker run --name myapp image          # named container
docker run --rm image                  # auto-remove when stopped
docker ps                              # list running containers
docker ps -a                           # all containers
docker stop name                       # stop a container (SIGTERM)
docker kill name                       # force stop (SIGKILL)
docker rm name                         # remove a stopped container
docker rm -f name                      # force remove (running or not)
docker logs name                       # show logs
docker logs -f name                    # follow logs
docker exec -it name sh                # interactive shell
docker inspect name                    # full container metadata

# Volumes
docker volume ls                       # list volumes
docker volume create name              # create a named volume
docker volume rm name                  # remove a volume
docker volume prune                    # remove all unused volumes

# Networks
docker network ls
docker network inspect devboard
docker network prune

# Cleanup (careful!)
docker system prune                    # remove stopped containers, dangling images, unused networks
docker system prune -a                 # also remove unused images (all of them)
docker system prune -a --volumes       # also remove volumes
```

### Essential Compose commands

```bash
docker compose up                      # build + start (attach to logs)
docker compose up -d                   # detached
docker compose up --build              # force rebuild before starting
docker compose up --build service      # rebuild only one service
docker compose down                    # stop + remove containers + networks
docker compose down -v                 # also remove volumes
docker compose ps                      # list services
docker compose logs -f                 # follow logs (all services)
docker compose logs -f api             # follow logs for one service
docker compose exec api sh             # exec into running container
docker compose run --rm api node -e "console.log(1)"  # one-off command
docker compose restart api             # restart one service
docker compose stop                    # stop without removing
docker compose start                   # start stopped containers
docker compose pull                    # pull latest images
docker compose config                  # validate and print resolved config
```

### Dockerfile cheat sheet

```dockerfile
FROM node:20-alpine              # base image (always pin the tag)
WORKDIR /app                     # set working directory
COPY package*.json ./            # copy files (src dst)
COPY --from=stage /path ./path   # copy from another stage (multi-stage)
RUN npm ci                       # run command (creates a layer)
ARG KEY=default                  # build-time variable
ENV KEY=value                    # environment variable (build + runtime)
EXPOSE 3001                      # document port (informational)
USER appuser                     # switch to non-root user
CMD ["node", "server.js"]        # default command (exec form — no shell)
ENTRYPOINT ["node"]              # main process (CMD becomes args)
LABEL version="1.0"              # metadata
HEALTHCHECK CMD curl -f http://localhost:3001/health || exit 1
```

### Layer caching rules

1. Copy dependency manifests (`package.json`) first
2. Install dependencies (`npm ci`) — this layer is cached until manifests change
3. Copy source code last — code changes don't bust the deps cache

```dockerfile
# Good (deps cached separately from source)
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

# Bad (any source change busts the npm ci cache)
COPY . .
RUN npm ci
```

### docker-compose.yml skeleton

```yaml
services:
  web:
    build:
      context: ./web          # directory containing Dockerfile
      dockerfile: Dockerfile  # optional, defaults to "Dockerfile"
      args:                   # build arguments
        VITE_API_URL: ""
    image: myapp:latest       # tag the built image
    container_name: web       # optional fixed container name
    ports:
      - "3000:3000"           # hostPort:containerPort
    volumes:
      - ./web:/app            # bind mount (dev)
      - web_modules:/app/node_modules  # named volume
    environment:
      - NODE_ENV=development
    env_file:
      - .env
    depends_on:
      api:
        condition: service_healthy
    networks:
      - app
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
      interval: 10s
      timeout: 5s
      retries: 3
      start_period: 30s

volumes:
  web_modules:

networks:
  app:
    driver: bridge
```

---

## Troubleshooting

### "Port is already in use"

```
Error: bind: address already in use
```

Something on your host is using the port. Find it:

```bash
# macOS / Linux
lsof -i :3001
# or
ss -ltnp | grep 3001

# Kill the process
kill -9 <PID>
```

Or change the host port in Compose:
```yaml
ports:
  - "3002:3001"   # map to a different host port
```

### "Cannot connect to the Docker daemon"

Docker Desktop isn't running. Launch it from your Applications folder /
Start menu and wait for the whale icon to turn solid.

On Linux: `sudo systemctl start docker`

### Changes to source code aren't reflected

- Are you using a bind mount? Check `docker compose ps` and make sure the
  container is running.
- Check `docker compose logs frontend` for errors.
- If you added a new file, Vite's HMR might need a full refresh — try
  `Ctrl+Shift+R` in the browser.
- If `package.json` changed, you need to rebuild: `docker compose up --build`.

### node_modules errors or ENOENT

The named volume for `node_modules` might be stale. Clear it:

```bash
docker compose down -v
docker compose up --build
```

### "I can reach localhost:5173 but not the API"

The API might not be running, or the Vite proxy isn't configured:

```bash
# Check both services are up
docker compose ps

# Check the API logs
docker compose logs api

# Test the proxy from inside the frontend container
docker compose exec frontend wget -qO- http://api:3001/health
```

### Container exits immediately

```bash
# Check what happened
docker compose logs api

# Get the exit code
docker compose ps
```

The exit code will point you at the issue:
- `exit 1` — application error (read the logs)
- `exit 137` — out of memory
- `exit 139` — segfault (rare with Node.js)

### Build fails with "not found" errors

Make sure your `.dockerignore` isn't accidentally excluding files that
your `Dockerfile` needs. Comment out entries one by one to diagnose.

### Volumes aren't persisting between restarts

Named volumes persist through `docker compose down`. They are removed only
with `docker compose down -v`. If data is disappearing, check that you're
actually using a named volume and not an anonymous one.

### "permission denied" when writing to a volume

Your container might be running as a non-root user but the volume is owned
by root. Fix with `--chown` in the Dockerfile:

```dockerfile
RUN addgroup -S app && adduser -S app -G app
USER app
COPY --chown=app:app . .
```

### docker compose up is slow

Docker caches image layers. The first build is always slow (it downloads base
images). Subsequent builds with unchanged dependencies are fast.

If every build rebuilds everything:
- Check that `package.json` copy comes before `npm ci` (layer cache ordering)
- Make sure `.dockerignore` excludes `node_modules` (else the COPY layer changes every time)

---

## Going further

You now have the Docker fundamentals. Here are directions to explore next:

**Container security**

- Use non-root users in all production containers (covered in Part 4)
- Scan images for vulnerabilities: `docker scout cve myimage`
- Use distroless or scratch base images for minimal attack surface

**Orchestration**

When you need multiple replicas, rolling updates, and self-healing, look at:
- **Docker Swarm** — built into Docker, simpler than Kubernetes
- **Kubernetes (k8s)** — the industry standard for large-scale container orchestration
- **Railway / Render** — managed platforms that handle orchestration for you

**Multi-platform builds**

If your team uses Apple Silicon (ARM) and you deploy to AMD64 servers:

```bash
# Build for both architectures
docker buildx build --platform linux/amd64,linux/arm64 -t myapp . --push
```

**CI/CD with Docker**

Every major CI platform supports Docker. A GitHub Actions workflow:

```yaml
# .github/workflows/deploy.yml
jobs:
  build-and-push:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with:
          username: ${{ secrets.DOCKERHUB_USERNAME }}
          password: ${{ secrets.DOCKERHUB_TOKEN }}
      - uses: docker/build-push-action@v5
        with:
          context: ./api
          push: true
          tags: myuser/devboard-api:latest
```

**Development containers (devcontainers)**

VS Code and GitHub Codespaces support `.devcontainer/devcontainer.json` — the
entire development environment (editor extensions, tools, services) inside a
container. Your whole team gets identical setups:

```json
{
  "name": "DevBoard",
  "dockerComposeFile": "docker-compose.yml",
  "service": "frontend",
  "workspaceFolder": "/app",
  "extensions": ["esbenp.prettier-vscode", "dbaeumer.vscode-eslint"]
}
```

**Caching in CI**

GitHub Actions caches Docker layers using `cache-from` and `cache-to`:

```yaml
- uses: docker/build-push-action@v5
  with:
    cache-from: type=gha
    cache-to: type=gha,mode=max
```

---

*Workshop by Pencil · [github.com/pencil-co/pen-workshop-docker](https://github.com/pencil-co/pen-workshop-docker)*
