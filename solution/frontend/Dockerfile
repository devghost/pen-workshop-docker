# ──────────────────────────────────────────────────────────────────────────────
# Stage 1 — deps
#   Install only production + dev dependencies from package.json.
#   This layer is cached as long as package.json doesn't change.
# ──────────────────────────────────────────────────────────────────────────────
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

# ──────────────────────────────────────────────────────────────────────────────
# Stage 2 — builder
#   Copy source and run `npm run build`.
#   VITE_API_URL is consumed by Vite at build time; pass it via --build-arg.
#   If left empty the app falls back to a relative path (same-origin requests).
# ──────────────────────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build-time argument that becomes an environment variable for Vite
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

# ──────────────────────────────────────────────────────────────────────────────
# Stage 3 — runner
#   Serve the static /dist folder with nginx.
#   The final image contains no Node.js, only nginx + static files (~25 MB).
# ──────────────────────────────────────────────────────────────────────────────
FROM nginx:1.27-alpine AS runner

# Replace the default nginx config with our custom one
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy built assets from the builder stage
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

# HEALTHCHECK — pings nginx's default status page.
# If nginx crashes, Docker marks the container unhealthy and can restart it.
HEALTHCHECK --interval=15s --timeout=5s --retries=3 --start-period=10s \
  CMD wget -qO- http://localhost/index.html || exit 1

CMD ["nginx", "-g", "daemon off;"]
