# pen-workshop-docker

> You joined a team where every developer runs a different Node version, the
> database behaves differently on Windows vs macOS, and "works on my machine"
> is a real phrase people say without irony. Docker fixes that. This workshop
> shows you how — from a single container all the way to a production deploy.

## What you'll learn

- What Docker is and why frontend developers specifically benefit from it
- How to install and configure Docker Desktop
- Core concepts: images, containers, volumes, networks, and registries
- Write a `Dockerfile` for a Vite-based frontend app
- Serve a production build with nginx inside a container
- Use multi-stage builds to keep images small and secure
- Set up a full local dev environment with Docker Compose and hot-module replacement
- Run multiple services (frontend + API) with a single `docker compose up`
- Handle environment variables correctly for dev and production
- Proxy API requests through nginx and Vite's dev server
- Deploy a containerised app to Railway
- Understand where Vercel fits and when to reach for it instead

## Duration

~4–5 hours (works great as a full-day team workshop with breaks)

## Prerequisites

- Comfortable with the terminal (basic `cd`, `ls`, `cat`)
- Node.js and npm installed locally
- A GitHub account (for the Railway deployment section)
- No prior Docker knowledge required

## Getting started

1. **Install Docker Desktop** — [docs.docker.com/get-docker](https://docs.docker.com/get-docker/)

2. **Clone this repo**

   ```bash
   git clone https://github.com/pencil-co/pen-workshop-docker.git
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
├── WORKSHOP.md              ← the full guide (start here)
├── README.md                ← this file
├── starter/                 ← the app with NO Docker config (your starting point)
│   ├── frontend/            ← Vite + vanilla JS
│   └── api/                 ← Express REST API
└── solution/                ← completed Docker setup (reference)
    ├── frontend/
    │   ├── Dockerfile        ← multi-stage production build
    │   ├── Dockerfile.dev    ← lightweight dev image
    │   ├── nginx.conf        ← nginx config for serving static files
    │   └── .dockerignore
    ├── api/
    │   ├── Dockerfile
    │   └── .dockerignore
    ├── docker-compose.yml        ← local development
    ├── docker-compose.prod.yml   ← production simulation
    └── .env.example
```

## The app: DevBoard

A minimal task tracker with a Vite frontend and an Express API. It's intentionally simple so Docker concepts stay front and centre — not the application code.

---

Open **WORKSHOP.md** and follow it from the top. Each part builds on the previous one.
