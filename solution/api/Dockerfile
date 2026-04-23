# ──────────────────────────────────────────────────────────────────────────────
# Stage 1 — deps
# ──────────────────────────────────────────────────────────────────────────────
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

# ──────────────────────────────────────────────────────────────────────────────
# Stage 2 — runner
#   Lightweight runtime image.  We copy only the production node_modules and
#   source — no devDependencies, no build artifacts, no npm cache.
# ──────────────────────────────────────────────────────────────────────────────
FROM node:20-alpine AS runner

# Run as a non-root user (principle of least privilege)
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

WORKDIR /app

COPY --from=deps --chown=appuser:appgroup /app/node_modules ./node_modules
COPY --chown=appuser:appgroup . .

ENV NODE_ENV=production
ENV PORT=3001

EXPOSE 3001

# Use `node` directly, not `npm start`, so SIGTERM is received by node
CMD ["node", "server.js"]
