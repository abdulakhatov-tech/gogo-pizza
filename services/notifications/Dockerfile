# syntax=docker/dockerfile:1
# NestJS notifications mikroservisi — ko'p bosqichli, minimal runtime.

ARG NODE_VERSION=20

# ---------- deps ----------
FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund && cp -R node_modules /prod_modules \
  && npm install --no-audit --no-fund

# ---------- build ----------
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---------- run ----------
FROM node:${NODE_VERSION}-alpine AS run
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
RUN addgroup -g 1001 -S nodejs && adduser -S nestjs -u 1001
# Faqat production bog'liqliklar va qurilgan kod.
COPY --from=deps --chown=nestjs:nodejs /prod_modules ./node_modules
COPY --from=build --chown=nestjs:nodejs /app/dist ./dist
COPY --chown=nestjs:nodejs package.json ./

USER nestjs
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/main.js"]
