# Stage 1: Install dependencies cleanly from lockfile
FROM node:24-bookworm-slim AS deps
WORKDIR /app

RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

# Stage 2: Generate Prisma Client & build NestJS
FROM node:24-bookworm-slim AS builder
WORKDIR /app

RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json tsconfig.json tsconfig.build.json nest-cli.json ./
COPY prisma ./prisma
COPY scripts/load-root-env.mjs scripts/prisma-env.mjs scripts/refresh-demo-windows.mjs ./scripts/
COPY docker-entrypoint.sh ./docker-entrypoint.sh

# Normalize Windows CRLF line endings & permissions in builder so runner retains node:node ownership
RUN sed -i 's/\r$//' ./docker-entrypoint.sh && chmod 0755 ./docker-entrypoint.sh

# Generate Prisma Client before copying src so source-only edits reuse the cached Prisma layer
RUN node scripts/prisma-env.mjs generate

COPY src ./src

RUN npm run build
RUN npm prune --omit=dev
RUN node scripts/prisma-env.mjs generate

# Stage 3: Minimal non-root production runtime
FROM node:24-bookworm-slim AS runner
WORKDIR /app

RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates curl \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=3001

COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/prisma ./prisma
COPY --from=builder --chown=node:node /app/scripts ./scripts
COPY --from=builder --chown=node:node /app/docker-entrypoint.sh ./docker-entrypoint.sh

USER node

EXPOSE 3001

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD curl -fsS http://127.0.0.1:3001/health || exit 1

ENTRYPOINT ["./docker-entrypoint.sh"]
