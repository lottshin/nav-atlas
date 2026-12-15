FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma ./prisma

RUN npm ci --no-audit --no-fund

# Keep the two sans faces used in guide posters and their license.
FROM base AS fonts
RUN apt-get update && apt-get install -y --no-install-recommends fonts-noto-cjk

FROM base AS builder
ENV NODE_ENV=production NAV_STORAGE_MODE=file

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN mkdir -p public && npm run build \
    && mv .next/standalone/node_modules /runtime-modules

FROM base AS runner
RUN apt-get update && apt-get install -y --no-install-recommends fonts-liberation fontconfig \
    && rm -rf /var/lib/apt/lists/*
COPY --from=fonts /usr/share/doc/fonts-noto-cjk/copyright /usr/share/doc/fonts-noto-cjk/copyright
COPY --from=fonts /usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc /usr/share/fonts/opentype/noto/
COPY --from=fonts /usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc /usr/share/fonts/opentype/noto/
RUN fc-cache -f && install -d -m 700 -o node -g node /app/data /app/.next/cache
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

COPY --from=builder /runtime-modules ./node_modules
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

COPY deploy/healthcheck.cjs ./

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=6s --start-period=30s --retries=3 \
  CMD ["node", "healthcheck.cjs"]

CMD ["node", "server.js"]
