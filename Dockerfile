# syntax=docker/dockerfile:1

# ---- Multi-stage build: kichik va xavfsiz production image ----
# 1) deps  — faqat bog'liqliklarni o'rnatadi (kesh qatlami)
# 2) build — Next.js'ni standalone rejimda quradi
# 3) run   — minimal runtime (node_modules'siz, standalone server)

ARG NODE_VERSION=20

# ---------- 1) deps ----------
FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app
# Faqat manifestlarni ko'chiramiz — kod o'zgarsa ham bu qatlam keshdan olinadi.
COPY package.json package-lock.json ./
RUN npm ci

# ---------- 2) build ----------
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Build paytida telemetriyani o'chiramiz.
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---------- 3) run ----------
FROM node:${NODE_VERSION}-alpine AS run
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# root bo'lmagan foydalanuvchi ostida ishlaymiz (xavfsizlik).
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -u 1001

# Standalone chiqishi: server.js + kerakli minimal node_modules.
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/public ./public

USER nextjs
EXPOSE 3000

# Konteyner sog'lig'i: menyu API javob bersa — tirik.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/menu').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
