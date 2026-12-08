# Multi-stage hardened Docker build for the NestJS API
FROM node:20-slim AS base

# Install system dependencies with security hardening & clear apt cache
RUN apt-get update -y && apt-get install -y --no-install-recommends \
    openssl \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Development stage (explicitly targeted for hot-reload dev workflows)
FROM base AS dev
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx prisma generate \
    && chown -R node:node /app
USER node
EXPOSE 3001
CMD ["sh", "scripts/docker-dev-entrypoint.sh"]

# Builder stage for production artifact compilation
FROM base AS builder
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx prisma generate \
    && npm run build

# Default hardened production stage
FROM base AS production
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev \
    && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma

RUN chown -R node:node /app

# Enforce least-privilege non-root container execution
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]
