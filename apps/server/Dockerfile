FROM node:20-alpine AS deps
RUN apk add --no-cache openssl
WORKDIR /app
# Copy package files and schema first so prisma generate works during install
COPY apps/server/package*.json ./apps/server/
COPY apps/server/prisma ./apps/server/prisma/
RUN cd apps/server && npm install

FROM node:20-alpine AS dev
RUN apk add --no-cache openssl
WORKDIR /app/apps/server
COPY --from=deps /app/apps/server/node_modules ./node_modules
COPY apps/server/package*.json ./
COPY apps/server/prisma ./prisma/
EXPOSE 3001
CMD ["sh", "-c", "npx prisma generate && npx prisma db push --accept-data-loss && npx ts-node-dev --respawn --transpile-only --poll src/index.ts"]

FROM deps AS builder
# Copy source before generating so the client matches the committed schema
COPY core/ ./core/
COPY apps/server/ ./apps/server/
WORKDIR /app/apps/server
RUN npx prisma generate && npm run build

FROM node:20-alpine AS runner
RUN apk add --no-cache openssl
WORKDIR /app
COPY --from=builder /app/apps/server/dist ./dist
COPY --from=builder /app/apps/server/node_modules ./node_modules
COPY --from=builder /app/apps/server/prisma ./prisma
COPY --from=builder /app/apps/server/package.json ./
EXPOSE 3001
CMD ["sh", "-c", "npx prisma db push --accept-data-loss && node dist/apps/server/src/index.js"]
