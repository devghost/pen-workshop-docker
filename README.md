# pen-workshop-docker

> You joined a team where every developer runs a different Node version, the
> database behaves differently on Windows vs macOS, and "works on my machine"
> is a real phrase people say without irony. Docker fixes that. This workshop
> shows you how — from a single container all the way to a production deploy.

## What you'll learn

- What Docker is and why frontend developers specifically benefit from it
- How to install and configure Docker Desktop (including resource limits)
- Core concepts: images, containers, volumes, networks, and registries
- Write a `Dockerfile` for a Vite-based frontend app
- Spot and fix 7 common Dockerfile anti-patterns (hands-on exercise)
- Serve a production build with nginx inside a container
- Use multi-stage builds to keep images small (~21 MB vs ~180 MB)
- Set up a full local dev environment with Docker Compose and hot-module replacement
- Run multiple services (frontend + API + PostgreSQL + Adminer) with a single command
- Use `docker-compose.override.yml` for per-developer customisation
- Handle environment variables correctly for dev and production
- Proxy API requests through nginx and Vite's dev server
- Attach Node.js inspector for step-through debugging inside containers
- Inspect image layer sizes with `dive`
- Deploy a containerised app to Railway with a proper image tagging strategy
- Use dev containers for identical environments across your whole team
- Understand where Vercel fits and when to reach for it instead

## Duration

~6 hours (works great as a full-day team workshop with breaks)

## Prerequisites

- Comfortable with the terminal (basic `cd`, `ls`, `cat`)
- Node.js and npm installed locally
- A GitHub account (for the Railway deployment section)
- No prior Docker knowledge required

## Getting started

1. **Install Docker Desktop** — [docs.docker.com/get-docker](https://docs.docker.com/get-docker/)

2. **Clone this repo**

   ```bash
   git clone https://github.com/devghost/pen-workshop-docker.git
   cd pen-workshop-docker
   ```

3. **Open the workshop guide**

   ```bash
   # macOS / Linux
   open WORKSHOP.md   # or any Markdown viewer you prefer
   ```

4. **Explore the starter app without Docker first**

   ```bash
   # Terminal 1 — API
   cd starter/api && npm install && npm run dev

   # Terminal 2 — Frontend
   cd starter/frontend && npm install && npm run dev
   ```

   Visit [http://localhost:5173](http://localhost:5173) — you should see the DevBoard app.
   Then follow WORKSHOP.md to containerise it step by step.

5. **Peek at the solution** when you get stuck (no shame — that's what it's for)

   ```bash
   cd solution
   docker compose up
   # → http://localhost:5173 (dev)  or  -f docker-compose.prod.yml → :8080 (prod)
   ```

## Repo structure

```
pen-workshop-docker/
├── WORKSHOP.md                       ← the full guide (start here)
├── README.md                         ← this file
├── .devcontainer/                    ← VS Code / GitHub Codespaces config
├── .github/workflows/docker.yml      ← CI pipeline (build, test, push)
├── starter/                          ← app with NO Docker config (your starting point)
│   ├── frontend/                     ← Vite + vanilla JS
│   ├── api/                          ← Express REST API
│   ├── Dockerfile.broken             ← anti-patterns exercise
│   └── Dockerfile.broken.solution    ← exercise solution with explanations
└── solution/                         ← completed Docker setup (reference)
    ├── frontend/
    │   ├── Dockerfile                ← multi-stage production build (~21 MB)
    │   ├── Dockerfile.dev            ← lightweight dev image with HMR
    │   ├── nginx.conf                ← SPA routing, gzip, caching, API proxy
    │   └── .dockerignore
    ├── api/
    │   ├── Dockerfile                ← multi-stage, non-root user, HEALTHCHECK
    │   ├── db.js                     ← PostgreSQL connection (falls back to in-memory)
    │   └── db/init.sql               ← schema + seed data
    ├── docker-compose.yml            ← dev: frontend + API + PostgreSQL + Adminer
    ├── docker-compose.prod.yml       ← production simulation
    ├── docker-compose.override.yml.example  ← per-developer overrides template
    ├── Makefile                      ← make up / down / logs / shell-api / ...
    └── .env.example
```

## The app: DevBoard

A minimal task tracker with a Vite frontend and an Express API. It's intentionally simple so Docker concepts stay front and centre — not the application code.

---

Open **WORKSHOP.md** and follow it from the top. Each part builds on the previous one.
