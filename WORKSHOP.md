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
- [Part 2.5 — Dockerfile Anti-Patterns Exercise](#part-25--dockerfile-anti-patterns-exercise)
- [Part 3 — Docker Compose for Local Development](#part-3--docker-compose-for-local-development)
- [Part 3.5 — Adding a Database](#part-35--adding-a-database)
- [Part 4 — Production-Ready Containers](#part-4--production-ready-containers)
- [Part 5 — Environment Variables](#part-5--environment-variables)
- [Part 6 — Deploying to Railway](#part-6--deploying-to-railway)
- [Part 7 — Vercel and When Containers Aren't the Answer](#part-7--vercel-and-when-containers-arent-the-answer)
- [Part 8 — Debugging Inside Containers](#part-8--debugging-inside-containers)
- [Part 9 — Dev Containers](#part-9--dev-containers)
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
- **API** — Express REST API (Node.js) with PostgreSQL support
- **Database** — PostgreSQL (added in Part 3.5)

The app is intentionally simple. The point is Docker, not the application.

### Duration and structure

| Part | Topic | Time |
|------|-------|------|
| 0 | Prerequisites & setup | 20 min |
| 1 | Core concepts | 30 min |
| 2 | Your first Dockerfile | 45 min |
| 2.5 | Dockerfile anti-patterns exercise | 30 min |
| 3 | Docker Compose for local development | 60 min |
| 3.5 | Adding a database | 45 min |
| 4 | Production-ready containers | 45 min |
| 5 | Environment variables | 30 min |
| 6 | Deploying to Railway | 30 min |
| 7 | Vercel and when not to use containers | 15 min |
| 8 | Debugging inside containers | 30 min |
| 9 | Dev containers | 20 min |

Total: ~6 hours. Works well as a full-day team workshop with breaks.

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

### 0.2 Configure Docker Desktop resource limits

> **Do this before anything else.** The default 2 GB RAM limit causes mysterious
> slowdowns and OOM crashes that look like application bugs but are actually
> resource starvation.

Docker Desktop → Settings (gear icon) → Resources:

| Setting | Default | Recommended |
|---------|---------|-------------|
| Memory | 2 GB | 4–6 GB |
| CPUs | 2 | 4 (or half your cores) |
| Disk image size | 64 GB | 80+ GB |

Click **Apply & Restart** when done.

You can also enforce limits per-container in `docker-compose.yml` to prevent
one misbehaving service from starving the rest:

```yaml
services:
  api:
    deploy:
      resources:
        limits:
          memory: 512m
          cpus: '0.5'
        reservations:
          memory: 128m
```

### 0.3 Verify the installation

```bash
docker --version
# Docker version 26.x.x, build ...

docker compose version
# Docker Compose version v2.x.x

docker run hello-world
```

The last command downloads a tiny test image, runs it, and prints
"Hello from Docker!" If you see that, you're ready.

> **What just happened?**
> Docker pulled the `hello-world` image from Docker Hub, created a container
> from it, ran the container, and stopped it. You'll understand every part of
> that in the next section.

### 0.4 Explore the starter app (no Docker yet)

Before containerising anything, get the app running the normal way.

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

Open [http://localhost:5173](http://localhost:5173). You should see DevBoard.
Now count what it took to get here: Node.js installed, two terminals, two
`npm install` runs, two separate processes. With Docker + Compose you'll
replace all of that with `docker compose up`.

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
been built for a different OS/architecture), and for database data that should
persist between restarts.

```
frontend_modules  →  /app/node_modules  (Docker manages the location)
postgres_data     →  /var/lib/postgresql/data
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
| `RUN` | Execute a shell command during the build |
| `ENV` | Set an environment variable (build time and runtime) |
| `ARG` | Build-time variable (only available during `docker build`) |
| `EXPOSE` | Document which port the app listens on (informational only) |
| `HEALTHCHECK` | Command Docker runs to determine container health |
| `CMD` | Default command when the container starts (can be overridden) |
| `ENTRYPOINT` | Main executable (CMD becomes arguments to ENTRYPOINT) |

### 2.2 Write a Dockerfile for the API

Navigate to `starter/api/`. Create a file called `Dockerfile` (no extension):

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

**`WORKDIR /app`**

Creates `/app` inside the container and sets it as the current directory.
All subsequent `COPY`, `RUN`, and `CMD` instructions use this as their working
directory. Think of it as `mkdir -p /app && cd /app`.

**`COPY package.json package-lock.json* ./`**

Copy the package manifests first, before anything else. The `*` on
`package-lock.json` makes it optional. This is the layer-caching trick: if
`package.json` hasn't changed, Docker uses the cached layer for the `npm ci`
step below.

**`RUN npm ci --omit=dev`**

`npm ci` uses `package-lock.json` exactly — deterministic and faster than
`npm install` in CI. `--omit=dev` skips devDependencies. Smaller image,
smaller attack surface.

**`COPY . .`**

Copy the rest of the source code. This comes after `npm ci` so that changing
your source doesn't invalidate the node_modules layer.

**`EXPOSE 3001`**

Documents which port the app listens on. This does NOT actually open the port.
Think of `EXPOSE` as documentation.

**`CMD ["node", "server.js"]`**

Use the JSON array form (exec form), not the string form (`CMD node server.js`).
The string form runs via shell (`/bin/sh -c`) which means the shell process
(PID 1) intercepts OS signals. When Docker sends SIGTERM to stop the container,
/bin/sh eats the signal and node never shuts down gracefully — Docker waits
10 seconds and then sends SIGKILL. Exec form runs the process directly as PID 1.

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
# {"status":"ok","uptime":...,"storage":"memory"}

curl http://localhost:3001/tasks
# [{"id":"1","title":"Read the WORKSHOP.md guide",...}]
```

Press `Ctrl+C` to stop the container.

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
Docker daemon. Without `.dockerignore`, it sends `node_modules/`, `.git/`,
build artifacts, `.env` files — all of it.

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

### 2.6 HEALTHCHECK

A `HEALTHCHECK` instruction tells Docker how to test whether the container is
actually working, not just running. It's the difference between "the process
is alive" and "the app is ready to serve traffic."

```dockerfile
HEALTHCHECK --interval=10s --timeout=5s --retries=5 --start-period=15s \
  CMD wget -qO- http://localhost:3001/health || exit 1
```

Options:

| Option | Default | Meaning |
|--------|---------|---------|
| `--interval` | 30s | How often to run the check |
| `--timeout` | 30s | How long to wait for a response |
| `--retries` | 3 | How many consecutive failures = unhealthy |
| `--start-period` | 0s | Grace period before checks start |

Once you add a HEALTHCHECK, `docker ps` shows the health status:

```
STATUS
Up 2 minutes (healthy)
Up 30 seconds (starting)
Up 5 minutes (unhealthy)
```

Compose can gate service startup on health:

```yaml
depends_on:
  api:
    condition: service_healthy   # don't start frontend until API is healthy
```

### 2.7 Checkpoint

Before moving on, verify:

```bash
docker build -t devboard-api starter/api/
docker run -d -p 3001:3001 --name api devboard-api
curl http://localhost:3001/health
docker rm -f api
```

---

## Part 2.5 — Dockerfile Anti-Patterns Exercise

Most Dockerfiles you'll encounter in the wild have at least one of these
problems. This exercise trains you to spot them.

### The exercise

Open `starter/Dockerfile.broken`. It contains a Dockerfile that "works" —
it builds and runs — but has **7 problems**.

Your task:
1. Read each section carefully
2. Write down what you think is wrong before checking the hints
3. Create `starter/Dockerfile.fixed` with all problems corrected
4. Compare your solution against `starter/Dockerfile.broken.solution`

Go now. Read the file. Don't continue until you've made your guesses.

---

### The 7 anti-patterns (spoilers — read after the exercise)

**A — `FROM node:latest` — unpinned base image**

`latest` is resolved at pull time. When Node 22 becomes "latest" your image
silently changes on the next `docker build --no-cache`. You lose reproducibility
and can't audit what changed between builds. The Debian-based `node:latest` is
also ~900 MB vs ~50 MB for `node:20-alpine`.

Fix: `FROM node:20-alpine`

---

**B — `COPY . .` before `npm install` — cache-busting**

Docker's layer cache invalidates from the changed layer downward. Copying all
source files before `npm ci` means that editing any `.js` file — even a
one-character comment change — invalidates the npm install cache and reinstalls
all packages on every build.

```
BEFORE (any file change busts the cache):        AFTER (only package.json changes bust it):
  COPY . .          ← cache miss on every change   COPY package*.json ./
  RUN npm install                                   RUN npm ci
                                                    COPY . .
```

At 30–120 seconds per install, multiplied by your whole team, this adds up fast.

---

**C — `npm install` instead of `npm ci` — non-deterministic**

`npm install` resolves semver ranges and can silently upgrade packages. It also
modifies `package-lock.json`, which can cause confusing git diffs. In Docker
images you want the exact versions from the lockfile:

```dockerfile
RUN npm ci --omit=dev
```

`npm ci`: reads lockfile exactly, fails if lockfile is out of sync,
never modifies it, faster (no resolution step).

---

**D — `ENV DB_PASSWORD=secret` — secrets baked into the image**

Run `docker history <image>` and you'll see every ENV instruction in plain text.
Push the image to a registry and anyone with read access can extract your
secrets.

Never put secrets in a Dockerfile. Inject them at runtime:

```yaml
# docker-compose.yml
environment:
  - DB_PASSWORD=${DB_PASSWORD}   # reads from .env file or shell env

# Or via env_file:
env_file:
  - .env
```

---

**E — Installing unused tools — image bloat**

Every package you install:
1. Increases image size (more bandwidth, slower deploys, more storage costs)
2. Increases the attack surface (more CVEs to track and patch)
3. Gives attackers more tools if your container is compromised

If your app doesn't need `vim`, `git`, `htop`, or `curl` to run, don't install
them. Alpine Linux's minimal base is already an advantage — don't throw it away.

---

**F — Shell form CMD — broken signal handling**

```dockerfile
# Shell form — /bin/sh is PID 1, node is a child process
CMD node server.js

# Exec form — node is PID 1, receives signals directly
CMD ["node", "server.js"]
```

When Docker stops a container it sends SIGTERM to PID 1. With shell form,
`/bin/sh` is PID 1 and doesn't forward signals to child processes. Your server
never knows it should shut down. Docker waits 10 seconds (default grace period)
and sends SIGKILL, force-killing your process and dropping any in-flight
requests.

To verify: run the bad container and time `docker stop <name>`. It will always
take exactly 10 seconds. Fix it and the stop becomes instant.

---

**Bonus — no .dockerignore**

Without `.dockerignore`:
- Your host's `node_modules` (compiled for macOS/Windows) gets copied into a
  Linux container — native modules break silently
- `docker build` sends the entire directory to the daemon on every build,
  including gigabytes of node_modules
- `.env` files can be accidentally included in the build context (and from there
  into image layers)

---

### Scoring

| Problems found | Assessment |
|---------------|-----------|
| 0–2 | Read the Dockerfile reference docs |
| 3–4 | Good start, common ones found |
| 5–6 | Solid Docker instincts |
| 7 + bonus | You're ready to review team Dockerfiles |

---

## Part 3 — Docker Compose for Local Development

Running containers manually with `docker run` gets tedious fast. As soon as
you have more than one service you need to: remember the right flags, start
them in the right order, wire them together on a network, and manage volumes.

**Docker Compose** solves all of that with a single YAML file.

### 3.1 docker-compose.yml structure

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

We need a separate `Dockerfile.dev` for the frontend because in development we
want `vite dev` with HMR, not nginx with a static build. The source code is
mounted as a volume, not copied.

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

### 3.4 The node_modules volume trick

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
"wins" for the `node_modules` directory.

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

### 3.6 Start everything

```bash
cd starter
docker compose up
```

Open [http://localhost:5173](http://localhost:5173). Edit
`starter/frontend/src/style.css` — change a color. The browser updates without
a full reload. That's HMR working through Docker volumes.

### 3.7 Essential Compose commands

```bash
docker compose up                      # build + start (attach to logs)
docker compose up -d                   # detached
docker compose up --build              # force rebuild before starting
docker compose down                    # stop + remove containers + networks
docker compose down -v                 # also remove volumes (full reset)
docker compose ps                      # list services + health status
docker compose logs -f                 # follow all logs
docker compose logs -f api             # follow one service
docker compose exec api sh             # interactive shell in running container
docker compose run --rm api node -v    # one-off command
docker compose restart frontend        # restart one service
```

### 3.8 docker-compose.override.yml

One of Compose's most useful and least-known features: if a file named
`docker-compose.override.yml` exists alongside `docker-compose.yml`, Compose
automatically merges it on top.

This means:
- `docker-compose.yml` — shared config, committed to git
- `docker-compose.override.yml` — personal config, gitignored

Each developer can customise their local stack without touching the shared file.

```bash
cp solution/docker-compose.override.yml.example solution/docker-compose.override.yml
# edit as needed
docker compose up
```

Common overrides:

**Enable the Node.js inspector for step-through debugging:**
```yaml
# docker-compose.override.yml
services:
  api:
    command: ["node", "--inspect=0.0.0.0:9229", "--watch", "server.js"]
    ports:
      - "9229:9229"
```

**Use a different host port to avoid conflicts:**
```yaml
services:
  postgres:
    ports:
      - "5433:5432"   # use 5433 on host instead of 5432
```

**Enable verbose logging for one service:**
```yaml
services:
  api:
    environment:
      - DEBUG=express:*
```

When multiple developers work on the same project:
- Alice has the inspector open
- Bob has DEBUG logging on
- Neither needs to change the shared `docker-compose.yml`
- CI uses `docker-compose.yml` only — no overrides

### 3.9 Depends_on and health checks

`depends_on` with `condition: service_healthy` waits for the health check to
pass before starting dependent services:

```yaml
api:
  ...
  healthcheck:
    test: ["CMD", "wget", "-qO-", "http://localhost:3001/health"]
    interval: 5s
    timeout: 3s
    retries: 5
    start_period: 10s

frontend:
  ...
  depends_on:
    api:
      condition: service_healthy
```

Check health status at any time:

```bash
docker compose ps
# NAME       STATUS
# api        Up 2 minutes (healthy)
# frontend   Up 1 minute (healthy)
# postgres   Up 3 minutes (healthy)
```

### 3.10 Checkpoint — part 3

```bash
docker compose up
docker compose ps
docker compose exec frontend wget -qO- http://api:3001/health
# Make a live edit to src/style.css → HMR updates the browser
docker compose down
```

---

## Part 3.5 — Adding a Database

This is the moment Docker becomes indispensable for frontend developers. Adding
a database to your stack used to mean a morning of native installs, port
conflicts, and version mismatches. With Docker Compose it's twelve lines.

### 3.5.1 Add PostgreSQL to docker-compose.yml

Add these services to your `docker-compose.yml`:

```yaml
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB:       devboard
      POSTGRES_USER:     devboard
      POSTGRES_PASSWORD: devboard
    volumes:
      # Data persists across restarts
      - postgres_data:/var/lib/postgresql/data
      # Init script — runs once when the volume is first created
      - ./api/db/init.sql:/docker-entrypoint-initdb.d/init.sql:ro
    ports:
      - "5432:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U devboard -d devboard"]
      interval: 5s
      timeout: 5s
      retries: 10
      start_period: 10s
    networks:
      - devboard

  adminer:
    image: adminer:4
    ports:
      - "8081:8080"
    depends_on:
      postgres:
        condition: service_healthy
    networks:
      - devboard
```

Add `postgres_data` to the top-level `volumes` block:

```yaml
volumes:
  frontend_modules:
  api_modules:
  postgres_data:
```

Update `api`'s `depends_on` and `environment` to use the database:

```yaml
  api:
    ...
    environment:
      - NODE_ENV=development
      - PORT=3001
      - DATABASE_URL=postgresql://devboard:devboard@postgres:5432/devboard
    depends_on:
      postgres:
        condition: service_healthy
```

### 3.5.2 Create the init SQL

Create `starter/api/db/init.sql`:

```sql
CREATE TABLE IF NOT EXISTS tasks (
  id         SERIAL       PRIMARY KEY,
  title      TEXT         NOT NULL,
  priority   TEXT         NOT NULL DEFAULT 'medium'
                          CHECK (priority IN ('low', 'medium', 'high')),
  done       BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

INSERT INTO tasks (title, priority)
SELECT * FROM (VALUES
  ('Read the WORKSHOP.md guide',                'high'),
  ('Install Docker Desktop',                    'high'),
  ('Run: docker run hello-world',               'medium'),
  ('Add the postgres service to docker-compose','high'),
  ('Open Adminer at http://localhost:8081',     'medium')
) AS seed(title, priority)
WHERE NOT EXISTS (SELECT 1 FROM tasks);
```

Docker mounts any `*.sql` file placed in `/docker-entrypoint-initdb.d/` and
runs it when the PostgreSQL container starts with a fresh (empty) data volume.
Change the volume and the script runs again. Keep the same volume and it doesn't
— this avoids re-seeding on every restart.

### 3.5.3 Connect the API to PostgreSQL

Add `pg` to the API dependencies:

```bash
cd starter/api && npm install pg
```

Create `starter/api/db.js`:

```js
import pg from 'pg'

const { Pool } = pg

let pool = null

export function getDb() {
  if (!process.env.DATABASE_URL) return null
  if (!pool) {
    pool = new Pool({ connectionString: process.env.DATABASE_URL })
    pool.on('error', err => console.error('[db] Pool error:', err.message))
  }
  return pool
}
```

Then update `server.js` to use a storage abstraction that delegates to
PostgreSQL when `DATABASE_URL` is set and falls back to in-memory otherwise:

```js
import { getDb } from './db.js'

const store = {
  async getAll() {
    const db = getDb()
    if (db) {
      const { rows } = await db.query(
        'SELECT id, title, priority, done, created_at FROM tasks ORDER BY created_at DESC'
      )
      return rows.map(r => ({ ...r, id: String(r.id), createdAt: r.created_at }))
    }
    return memTasks
  },
  // ... create, patch, delete methods
}
```

See `solution/api/server.js` for the full implementation.

### 3.5.4 Adminer — a database GUI in a single Docker image

Adminer is a full-featured database admin UI that ships as a single PHP file,
packaged in a 10 MB Docker image. No installation, no configuration — just:

```bash
docker compose up
```

Visit [http://localhost:8081](http://localhost:8081):
- System: **PostgreSQL**
- Server: **postgres** (the Compose service name)
- Username: **devboard**
- Password: **devboard**
- Database: **devboard**

You can browse tables, run SQL queries, export data, and inspect the schema.

### 3.5.5 Why data volumes matter

```bash
# Start the stack and add some tasks
docker compose up -d
curl -X POST http://localhost:3001/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Test persistence","priority":"high"}'

# Stop and remove containers (volumes preserved)
docker compose down

# Start again — your data is still there
docker compose up -d
curl http://localhost:3001/tasks
# → your task is still there

# Full reset — destroys the volume
docker compose down -v
docker compose up -d
# → back to seed data only
```

This is how you'd run a local database for months without losing data.
`docker compose down` is safe. `docker compose down -v` is "start fresh."

### 3.5.6 Connect with psql from the host

```bash
# If psql is installed on your host
psql postgresql://devboard:devboard@localhost:5432/devboard

# Or connect via the postgres container (no local psql needed)
docker compose exec postgres psql -U devboard -d devboard
```

Once in psql:
```sql
SELECT count(*) FROM tasks;
SELECT * FROM tasks WHERE done = false ORDER BY created_at DESC;
\dt           -- list tables
\d tasks      -- describe the tasks table
\q            -- quit
```

### 3.5.7 Checkpoint — part 3.5

```bash
docker compose up -d
docker compose ps
# All four services should show (healthy)

# Test data persistence
curl -X POST http://localhost:3001/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Persistence test","priority":"high"}'

docker compose down
docker compose up -d
curl http://localhost:3001/tasks
# → "Persistence test" should still be there

# Open Adminer
open http://localhost:8081   # macOS
# Connect: System=PostgreSQL  Server=postgres  User/Pass/DB=devboard
```

---

## Part 4 — Production-Ready Containers

Development containers are optimised for speed of iteration. Production
containers are optimised for size, security, and correctness.

### 4.1 Multi-stage builds

A **multi-stage build** uses multiple `FROM` statements in a single Dockerfile.
Each stage produces intermediate artifacts; only the final stage is kept in the
image.

For the frontend, the pattern is:

```
Stage 1 (deps)     — install npm packages
       ↓ (only node_modules copied forward)
Stage 2 (builder)  — run `npm run build`
       ↓ (only /dist copied forward)
Stage 3 (runner)   — nginx serving /dist
```

The final image contains only nginx and static HTML/JS/CSS.
**No Node.js. No npm. No source code.** ~25 MB total.

```dockerfile
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM nginx:1.27-alpine AS runner
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD wget -qO- http://localhost/index.html || exit 1
CMD ["nginx", "-g", "daemon off;"]
```

`COPY --from=deps` and `COPY --from=builder` reach into previous stages and
pull out only what's needed.

### 4.2 The nginx config

When you serve a Vite SPA with nginx you need:

1. **Static files** — serve from `/usr/share/nginx/html`
2. **SPA routing** — any URL that doesn't match a file returns `index.html`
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

    # Cache hashed assets (Vite adds content hashes) for 1 year
    location ~* \.(js|css|png|jpg|svg|woff2?)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }

    # SPA fallback
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Proxy API requests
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

### 4.3 Optimise the API Dockerfile

Add two improvements:

**Run as a non-root user:**

```dockerfile
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser
```

**Add HEALTHCHECK:**

```dockerfile
HEALTHCHECK --interval=10s --timeout=5s --retries=5 --start-period=15s \
  CMD wget -qO- http://localhost:3001/health || exit 1
```

### 4.4 Build and compare image sizes

```bash
docker build -t devboard-frontend:prod solution/frontend/
docker build -t devboard-frontend:dev -f solution/frontend/Dockerfile.dev solution/frontend/

docker images | grep devboard
# devboard-frontend  prod   ...   ~25MB
# devboard-frontend  dev    ...   ~180MB
```

The production image is 6–7x smaller.

### 4.5 Inspecting images with dive

`dive` is a CLI tool that shows you exactly what each layer of a Docker image
contains — which files were added, modified, or removed — and how much space
each instruction costs.

**Install dive:**

```bash
# macOS
brew install dive

# Linux
DIVE_VERSION=$(curl -sL "https://api.github.com/repos/wagoodman/dive/releases/latest" | grep '"tag_name":' | sed -E 's/.*"v([^"]+)".*/\1/')
curl -OL https://github.com/wagoodman/dive/releases/download/v${DIVE_VERSION}/dive_${DIVE_VERSION}_linux_amd64.deb
sudo apt install ./dive_${DIVE_VERSION}_linux_amd64.deb
```

**Run it:**

```bash
dive devboard-frontend:prod
```

The TUI shows:
- Left panel: each image layer (Dockerfile instruction) with its size
- Right panel: the filesystem tree for the selected layer, with added/modified/removed files colour-coded

Look for:
- Large layers caused by copying `node_modules` before the multi-stage copy
- Temporary files that weren't cleaned up in `RUN` commands
- `.git` or `node_modules` accidentally included in the build context

**CI image efficiency check** (non-interactive):

```bash
CI=true dive devboard-frontend:prod
# Exits non-zero if wasted space exceeds the threshold
```

You can add this to GitHub Actions to fail the build if an image becomes
inefficient.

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
      - DATABASE_URL=postgresql://devboard:devboard@postgres:5432/devboard
    depends_on:
      postgres:
        condition: service_healthy
    networks:
      - devboard
    restart: unless-stopped

  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB:       devboard
      POSTGRES_USER:     devboard
      POSTGRES_PASSWORD: devboard
    volumes:
      - postgres_data:/var/lib/postgresql/data
    networks:
      - devboard
    restart: unless-stopped

volumes:
  postgres_data:

networks:
  devboard:
    driver: bridge
```

```bash
docker compose -f docker-compose.prod.yml up --build
# → http://localhost:8080
```

### 4.7 Checkpoint — part 4

```bash
# Build and compare image sizes
docker build -t devboard-frontend:prod solution/frontend/

# Run the production stack
docker compose -f solution/docker-compose.prod.yml up --build
# Visit http://localhost:8080

# (Optional) Inspect layers with dive
dive devboard-frontend:prod

docker compose -f solution/docker-compose.prod.yml down
```

---

## Part 5 — Environment Variables

Environment variables are the standard way to configure containers.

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

Add `.env` to `.gitignore`. Commit `.env.example` with placeholder values.

**3 — env_file directive**

```yaml
services:
  api:
    env_file:
      - .env
      - .env.local    # overrides .env, if it exists
```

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

Pass at build time:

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

**The common mistake** is trying to change a `VITE_*` variable at runtime.
The value is baked into the bundle during `npm run build` — changing `ENV` in
a running container has no effect. If you need different API URLs per
environment, you need different builds.

**Runtime variables (Node.js / ENV)**

Node.js reads `process.env` when it starts. Pass at runtime:

```yaml
environment:
  - DATABASE_URL=postgresql://user:pass@postgres:5432/db
```

### 5.3 Secrets management

Never put real secrets in:
- Dockerfile (`ENV` is visible in `docker history`)
- `docker-compose.yml` committed to git
- `.env` committed to git
- Build args (appear in `docker history` too)

For production:

| Platform | Mechanism |
|----------|-----------|
| Railway | Environment variables (encrypted at rest) |
| Vercel | Environment variables |
| GitHub Actions | Repository secrets |
| AWS | Secrets Manager / Parameter Store |
| Kubernetes | Secret objects |

### 5.4 Inspect env vars in a running container

```bash
docker compose exec api env
docker compose exec api printenv NODE_ENV
docker compose exec api printenv DATABASE_URL
```

---

## Part 6 — Deploying to Railway

Railway is a hosting platform that deploys Docker containers directly from a
Git repository.

### 6.1 How Railway deployment works

1. Push code to GitHub
2. Railway detects a `Dockerfile` (or uses Nixpacks to auto-detect the runtime)
3. Railway builds the image in their cloud
4. Railway runs the container on their infrastructure
5. Railway assigns a public URL

### 6.2 Deploy the API

1. Go to [railway.app](https://railway.app) and sign in with GitHub
2. Click "New Project" → "Deploy from GitHub repo"
3. Select your repository
4. Under "Settings" → "Build" set **Root Directory** to `solution/api`
5. Under "Variables" add: `NODE_ENV=production`, `PORT=3001`
6. Click "Deploy" — watch the live build logs
7. Click "Generate Domain" once the build succeeds

```bash
curl https://your-api.up.railway.app/health
# {"status":"ok","uptime":...,"storage":"postgres"}
```

### 6.3 Add a PostgreSQL database

In your Railway project:
1. Click "Add Service" → "Database" → "PostgreSQL"
2. Railway creates a managed Postgres instance and injects `DATABASE_URL`
   into all services in the same project automatically

Your API will connect to Postgres on its next deploy. The `storage` field in
`/health` will change from `"memory"` to `"postgres"`.

### 6.4 Image tagging strategy

> Don't use `:latest` in production. It's not a version — it's a moving target.

`:latest` means "the most recently pushed image". When you roll back, "latest"
still points to the broken version. When you debug an incident, you can't tell
which code was running.

Robust tagging strategy (all applied in the GitHub Actions workflow):

| Tag | Example | Purpose |
|-----|---------|---------|
| `:latest` | `devboard-api:latest` | Convenience (dev only) |
| `:YYYY-MM-DD` | `devboard-api:2025-04-23` | Human-readable, sortable |
| `:sha-abc1234` | `devboard-api:sha-e12339a` | Immutable, exact reproducibility |
| `:v1.2.3` | `devboard-api:v1.2.3` | Semantic versioning, for stable APIs |

The GitHub Actions workflow in this repo applies all three non-semver tags
automatically on every push to `main`.

To roll back to a specific build on Railway:
1. Find the image tag you want (by date or SHA)
2. Railway → Service → Deployments → Deploy a specific image tag

### 6.5 Deploy the frontend

1. Add another service → same repository
2. Root Directory: `solution/frontend`
3. Variables: `VITE_API_URL` = your Railway API URL
4. Deploy

Every time you change `VITE_API_URL` you need to redeploy (it's baked in at
build time). API-side env var changes take effect on the next restart.

### 6.6 The railway.json file (optional)

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build": {
    "builder": "DOCKERFILE",
    "dockerfilePath": "solution/api/Dockerfile"
  },
  "deploy": {
    "restartPolicyType": "ON_FAILURE",
    "restartPolicyMaxRetries": 3
  }
}
```

### 6.7 Checkpoint — part 6

- Deploy the API to Railway
- Add a PostgreSQL service — confirm `/health` shows `"storage":"postgres"`
- Deploy the frontend with `VITE_API_URL` pointing at the Railway API
- Test the full production stack in your browser
- Try a rollback by deploying a previous image tag

---

## Part 7 — Vercel and When Containers Aren't the Answer

Docker and containers are powerful, but they're not the right tool for
everything.

### 7.1 How Vercel works (it's not containers)

Vercel uses a serverless/edge model:

1. Push code to GitHub
2. Vercel builds your app (`npm run build`)
3. Static files are served from a global CDN
4. Server-side code runs as serverless functions

There are no persistent containers. There is no `Dockerfile`.

### 7.2 When to use Vercel vs Docker/Railway

| Use case | Vercel | Railway/Docker |
|---------|--------|---------------|
| Static site / SPA | Excellent | Overkill |
| Next.js app | Excellent (built for it) | Works but loses ISR, edge features |
| REST API with long-running processes | No | Yes |
| WebSockets | No (functions are stateless) | Yes |
| Consistent dev/prod environments | Limited | Yes |
| Multiple services in one project | No | Yes |
| Database (persistent) | No | Yes |

### 7.3 Deploying the frontend to Vercel

```bash
npm i -g vercel
cd solution/frontend
vercel
# Vercel detects Vite: build command = npm run build, output = dist
```

Set `VITE_API_URL` in the Vercel dashboard → every push to `main` triggers
an automatic redeploy.

### 7.4 Hybrid architecture (pragmatic)

```
Frontend (Vite SPA)  →  Vercel  (CDN, free tier, instant global deploy)
API (Node/Express)   →  Railway (container, always on)
Database             →  Railway (Postgres, managed)
```

Vercel for CDN-friendly parts. Railway/Docker for the parts that need
persistent processes.

---

## Part 8 — Debugging Inside Containers

Containers are not black boxes. Here's how to look inside them.

### 8.1 Viewing logs

```bash
# Follow logs from all services
docker compose logs -f

# Follow one service
docker compose logs -f api

# Last 50 lines then follow
docker compose logs --tail 50 -f api

# Show timestamps
docker compose logs -t -f api
```

### 8.2 Opening a shell inside a running container

```bash
# sh is always available (Alpine doesn't have bash by default)
docker compose exec api sh

# Once inside, you can:
ls -la                        # inspect the filesystem
cat server.js                 # check the running source
env                           # print all environment variables
wget -qO- http://localhost:3001/health  # test from inside
node --version                # verify Node.js version
ps aux                        # check running processes
```

For a one-off command without entering interactive mode:

```bash
docker compose exec api node --version
docker compose exec api printenv DATABASE_URL
docker compose exec postgres psql -U devboard -c "SELECT count(*) FROM tasks"
```

### 8.3 Attaching the Node.js inspector (step-through debugging)

The Node.js inspector lets you set breakpoints and step through code in Chrome
DevTools or VS Code, even when the process is running inside a container.

**Step 1** — Start the API with the inspector enabled. Use
`docker-compose.override.yml`:

```yaml
# docker-compose.override.yml
services:
  api:
    command: ["node", "--inspect=0.0.0.0:9229", "--watch", "server.js"]
    ports:
      - "9229:9229"
```

`0.0.0.0` is required — the default `127.0.0.1` is only reachable from inside
the container.

**Step 2** — Start the stack:

```bash
docker compose up
```

**Step 3a — Chrome DevTools:**

1. Open `chrome://inspect`
2. Under "Remote Target", click "Configure..." and add `localhost:9229`
3. Your Node.js process appears — click "inspect"
4. You now have full Chrome DevTools connected to Node.js inside Docker

**Step 3b — VS Code:**

Add a `.vscode/launch.json` to the project:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Attach to Docker (API)",
      "type": "node",
      "request": "attach",
      "port": 9229,
      "address": "localhost",
      "restart": true,
      "sourceMaps": true,
      "localRoot": "${workspaceFolder}/solution/api",
      "remoteRoot": "/app"
    }
  ]
}
```

Press F5 (or Run → Start Debugging). VS Code attaches to the running container.
Set a breakpoint in `server.js`, make an API request — the debugger pauses on
your breakpoint.

> **The `localRoot` / `remoteRoot` mapping** tells VS Code that your local
> `solution/api/` maps to `/app` inside the container. Without this, breakpoints
> won't align with the running code.

### 8.4 Debugging a container that won't start

When a container exits immediately, `docker compose logs` is your first stop:

```bash
docker compose up
# → container exits
docker compose logs api
# → Error: Cannot find module './db.js'
```

Common causes:

| Exit code | Likely cause |
|-----------|-------------|
| 1 | Application error (read the logs) |
| 137 | Out of memory (increase Docker Desktop memory limit) |
| 139 | Segfault (rare with Node.js) |

To run a broken container's image with a custom command (bypassing CMD):

```bash
docker run --rm -it devboard-api:ci sh
# Now you can poke around the filesystem, run the app manually, etc.
```

### 8.5 Inspecting the filesystem

```bash
# See all files in the running container
docker compose exec api find /app -type f

# Compare what's in the image vs what's on disk
docker compose exec api ls -la /app/node_modules | head -20

# Check if a specific file made it into the container
docker compose exec api cat /app/package.json
```

To inspect a stopped (or failed) container:

```bash
# Get the container ID even if it's stopped
docker ps -a | grep api

# Copy files out of a stopped container
docker cp <container-id>:/app/server.js ./debug-server.js
```

### 8.6 docker inspect

`docker inspect` returns the full JSON metadata for a container or image:

```bash
# Full metadata for the running API container
docker inspect devboard-api

# Just the IP address
docker inspect devboard-api --format '{{.NetworkSettings.Networks.devboard.IPAddress}}'

# Environment variables
docker inspect devboard-api --format '{{range .Config.Env}}{{println .}}{{end}}'

# Inspect an image
docker inspect devboard-api:latest
```

### 8.7 Checkpoint — part 8

```bash
# 1. Open a shell in the API container and inspect the environment
docker compose exec api sh
env | grep -E "NODE_ENV|PORT|DATABASE"
exit

# 2. Enable the inspector via override.yml and attach Chrome DevTools
#    Set a breakpoint in the GET /tasks handler
#    Hit http://localhost:3001/tasks — confirm the breakpoint fires

# 3. Deliberately break server.js (e.g. add a syntax error)
#    Run docker compose up and read the error from the logs
#    Fix the file — --watch reloads automatically
```

---

## Part 9 — Dev Containers

A dev container packages the entire development environment into a container —
editor extensions, Node.js version, tools, services — so every developer on
your team has an identical setup. No more "it works on my machine."

### 9.1 What is a dev container?

When you open a folder in VS Code with a `.devcontainer/devcontainer.json`
config, VS Code (or GitHub Codespaces) offers to "Reopen in Container". It:

1. Builds (or pulls) the container image
2. Starts any required services (via Compose)
3. Installs the VS Code extensions listed in the config
4. Mounts your project files into the container
5. Gives you a terminal that runs *inside* the container

From that point on, every terminal command runs in the container — `node`,
`npm`, `psql`, everything — while your editor still runs on the host.

### 9.2 The devcontainer.json config

This project's `.devcontainer/devcontainer.json`:

```json
{
  "name": "DevBoard",
  "dockerComposeFile": [
    "../solution/docker-compose.yml",
    "docker-compose.devcontainer.yml"
  ],
  "service": "frontend",
  "workspaceFolder": "/workspace",
  "customizations": {
    "vscode": {
      "extensions": [
        "esbenp.prettier-vscode",
        "dbaeumer.vscode-eslint",
        "ms-azuretools.vscode-docker",
        "ckolkman.vscode-postgres"
      ],
      "settings": {
        "editor.formatOnSave": true
      }
    }
  },
  "forwardPorts": [5173, 3001, 5432, 8081],
  "postCreateCommand": "echo '✓ DevBoard dev container ready'"
}
```

The companion `docker-compose.devcontainer.yml` overrides the `frontend`
service so VS Code can manage it:

```yaml
services:
  frontend:
    volumes:
      - ..:/workspace:cached
    command: sleep infinity
```

### 9.3 How to use it

**VS Code (local):**

1. Install the "Dev Containers" extension
   (`ms-vscode-remote.remote-containers`)
2. Open this repo in VS Code
3. Click the green button in the bottom-left corner → "Reopen in Container"
4. Wait for the container to build (first time only)
5. You're now working inside the container

**GitHub Codespaces:**

1. Click "Code" → "Codespaces" → "Create codespace on main"
2. GitHub builds the container in the cloud
3. VS Code opens in the browser, connected to the container
4. The full stack (frontend, API, postgres, adminer) is available

### 9.4 Why this matters

| Without dev containers | With dev containers |
|----------------------|---------------------|
| "Works on my machine" | Identical environment for everyone |
| README says "install Node 20" | Node 20 is in the container |
| Brew/Chocolatey conflicts | Isolated from the host |
| Onboarding takes half a day | Onboarding takes 10 minutes |
| Works locally, fails in CI | Local = CI = production |

### 9.5 Checkpoint — part 9

1. Install the VS Code "Dev Containers" extension
2. Open this repo and choose "Reopen in Container"
3. Once inside, open a terminal: `node --version` — which version is it?
4. Run `docker compose ps` from inside the container
5. Open [http://localhost:5173](http://localhost:5173) — does the app work?

---

## Quick Reference

### Essential Docker commands

```bash
# Images
docker images                          # list local images
docker pull node:20-alpine             # download an image
docker build -t name:tag .             # build from Dockerfile in current dir
docker build -t name:tag --build-arg KEY=val .
docker build --no-cache -t name:tag .  # ignore layer cache
docker rmi name:tag                    # remove an image
docker image prune                     # remove dangling images
docker image prune -a                  # remove ALL unused images

# Containers
docker run image                       # run a container
docker run -d image                    # detached (background)
docker run -p 3001:3001 image          # publish port host:container
docker run -e KEY=val image            # set env var
docker run -v /host/path:/app image    # bind mount
docker run --name myapp image          # named container
docker run --rm image                  # auto-remove when stopped
docker ps                              # list running containers
docker ps -a                           # all containers (incl. stopped)
docker stop name                       # stop a container (SIGTERM)
docker kill name                       # force stop (SIGKILL)
docker rm name                         # remove a stopped container
docker rm -f name                      # force remove (running or not)
docker logs name                       # show logs
docker logs -f name                    # follow logs
docker logs --tail 50 -f name          # last 50 lines, then follow
docker exec -it name sh                # interactive shell
docker inspect name                    # full container metadata
docker cp name:/app/file ./local       # copy file out of container
docker stats                           # live resource usage

# Volumes
docker volume ls
docker volume create name
docker volume rm name
docker volume prune

# Networks
docker network ls
docker network inspect devboard
docker network prune

# System cleanup
docker system prune                    # stopped containers + dangling images + unused networks
docker system prune -a                 # also remove unused images
docker system prune -a --volumes       # also remove volumes
```

### Essential Compose commands

```bash
docker compose up                      # build + start (attach)
docker compose up -d                   # detached
docker compose up --build              # force rebuild
docker compose up --build service      # rebuild one service
docker compose down                    # stop + remove containers
docker compose down -v                 # also remove volumes
docker compose ps                      # list services + health
docker compose logs -f                 # all logs
docker compose logs -f api             # one service
docker compose exec api sh             # shell in running container
docker compose run --rm api node -v    # one-off command
docker compose restart api             # restart one service
docker compose stop                    # stop without removing
docker compose start                   # start stopped containers
docker compose config                  # print merged config (useful with override.yml)
```

### Makefile shortcuts (solution/)

```bash
make up           # docker compose up
make up-d         # docker compose up -d
make down         # docker compose down
make down-v       # docker compose down -v (full reset)
make build        # docker compose build
make logs         # docker compose logs -f
make logs-api     # docker compose logs -f api
make shell-api    # docker compose exec api sh
make shell-db     # psql inside the postgres container
make prod-up      # start production stack
make prod-down    # stop production stack
make clean        # down + image prune
make prune        # nuclear cleanup (careful)
```

### Dockerfile cheat sheet

```dockerfile
FROM node:20-alpine              # base image (always pin the tag)
WORKDIR /app                     # set working directory
COPY package*.json ./            # copy files (src dst)
COPY --from=stage /path ./path   # copy from another stage
RUN npm ci                       # run command (creates a layer)
ARG KEY=default                  # build-time variable only
ENV KEY=value                    # environment variable (build + runtime)
EXPOSE 3001                      # document port (informational)
USER appuser                     # switch to non-root user
HEALTHCHECK --interval=10s --timeout=5s --retries=5 \
  CMD wget -qO- http://localhost:3001/health || exit 1
CMD ["node", "server.js"]        # default command (exec form — no shell)
ENTRYPOINT ["node"]              # main process
```

### Layer caching rules

```dockerfile
# Correct order (deps cached separately from source)
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

# Wrong order (any source change busts the npm ci cache)
COPY . .
RUN npm ci
```

### docker-compose.yml skeleton

```yaml
services:
  web:
    build:
      context: ./web
      dockerfile: Dockerfile
      args:
        VITE_API_URL: ""
    ports:
      - "3000:3000"
    volumes:
      - ./web:/app
      - web_modules:/app/node_modules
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
      test: ["CMD", "wget", "-qO-", "http://localhost:3000/health"]
      interval: 10s
      timeout: 5s
      retries: 3
      start_period: 30s
    deploy:
      resources:
        limits:
          memory: 512m

volumes:
  web_modules:

networks:
  app:
    driver: bridge
```

### .vscode/launch.json for container debugging

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Attach to Docker (API)",
      "type": "node",
      "request": "attach",
      "port": 9229,
      "address": "localhost",
      "restart": true,
      "sourceMaps": true,
      "localRoot": "${workspaceFolder}/solution/api",
      "remoteRoot": "/app"
    }
  ]
}
```

---

## Troubleshooting

### "Port is already in use"

```
Error: bind: address already in use
```

```bash
# macOS / Linux — find the process on the port
lsof -i :3001
# or
ss -ltnp | grep 3001

kill -9 <PID>
```

Or change the host port:

```yaml
ports:
  - "3002:3001"
```

### "Cannot connect to the Docker daemon"

Docker Desktop isn't running. Launch it and wait for the whale icon to turn solid.

On Linux: `sudo systemctl start docker`

### Changes to source code aren't reflected

- Is there a bind mount? Check `docker compose ps`
- Check `docker compose logs frontend` for errors
- If you added a new file, try a hard refresh (`Ctrl+Shift+R`)
- If `package.json` changed, rebuild: `docker compose up --build`

### node_modules errors or ENOENT

The named volume for `node_modules` might be stale:

```bash
docker compose down -v
docker compose up --build
```

### Cannot reach the API from the frontend

```bash
# Check both services are up and healthy
docker compose ps

# Test the proxy from inside the frontend container
docker compose exec frontend wget -qO- http://api:3001/health
```

### Container exits immediately

```bash
docker compose logs api
docker compose ps   # check the exit code
```

| Exit code | Likely cause |
|-----------|-------------|
| 1 | Application error (read logs) |
| 137 | OOM — increase Docker Desktop memory limit |
| 139 | Segfault |

### Build is slow — every build reinstalls packages

Check layer order in your Dockerfile:

```dockerfile
# CORRECT — deps layer cached until package.json changes
COPY package.json package-lock.json* ./
RUN npm ci
COPY . .

# WRONG — deps layer cache busted on every source change
COPY . .
RUN npm ci
```

Also check that `node_modules` is in `.dockerignore`.

### Database data disappeared

- `docker compose down` — data **preserved** (volumes intact)
- `docker compose down -v` — data **destroyed** (volumes removed)

Use `down -v` only when you want a clean slate. For safety, alias it so you
always notice: `alias docker-nuke='docker compose down -v'`

### "permission denied" writing to a volume

```dockerfile
RUN addgroup -S app && adduser -S app -G app
USER app
COPY --chown=app:app . .
```

### Windows-specific issues

**Line endings (CRLF vs LF)**

Shell scripts inside containers expect Unix line endings (LF). If you're on
Windows and git is configured with `core.autocrlf=true`, it may convert your
scripts to CRLF, causing errors like:

```
/bin/sh: ./entrypoint.sh: not found
# or
env: 'node\r': No such file or directory
```

Fix: add a `.gitattributes` file to force LF for shell scripts:

```
*.sh  text eol=lf
Dockerfile*  text eol=lf
```

Or configure git per-repo:

```bash
git config core.autocrlf false
git rm --cached -r .
git reset --hard
```

**Volume paths on Windows**

On Windows, volume paths in `docker-compose.yml` need forward slashes or be
escaped. Use relative paths (`./frontend:/app`) — Compose handles the
conversion. Avoid absolute Windows paths (`C:\Users\...`).

**Docker Desktop WSL2 backend**

Docker Desktop on Windows uses WSL2 (Windows Subsystem for Linux 2).
For best performance, clone your project inside the WSL2 filesystem
(`\\wsl$\Ubuntu\home\username\...`), not the Windows filesystem
(`C:\Users\...`). Bind mounts from the Windows filesystem to a Linux container
go through a translation layer that is 2–5x slower.

To check: Docker Desktop → Settings → Resources → WSL Integration.

**Port binding on Windows**

If a port is in use on Windows, you might see the error even if no application
is visible in Task Manager. Some Windows services (Hyper-V, IIS) claim ports
at the system level. Find them with:

```powershell
netstat -ano | findstr :5432
# Then in Task Manager → find the PID
```

---

## Going further

**Container security**
- Scan images for vulnerabilities: `docker scout cve myimage`
- Use distroless base images for minimal attack surface
- Read the [OWASP Docker Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Docker_Security_Cheat_Sheet.html)

**Multi-platform builds**

If your team uses Apple Silicon (ARM) and you deploy to AMD64 servers:

```bash
docker buildx build --platform linux/amd64,linux/arm64 -t myapp . --push
```

**Orchestration**
- **Docker Swarm** — built in, simpler than Kubernetes
- **Kubernetes** — industry standard for large-scale workloads
- **Railway / Render** — managed platforms that handle orchestration for you

**CI/CD caching**

The GitHub Actions workflow in this repo uses `type=gha` cache for Buildx.
First run is slow (downloads base images). Second run is fast (layers cached).

**Image scanning in CI**

```yaml
- name: Scan image for vulnerabilities
  uses: aquasecurity/trivy-action@master
  with:
    image-ref: devboard-api:ci
    severity: CRITICAL,HIGH
    exit-code: 1   # fail the build if critical CVEs found
```

---

*Workshop by Pencil · [github.com/devghost/pen-workshop-docker](https://github.com/devghost/pen-workshop-docker)*
