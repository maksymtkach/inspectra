FROM node:20-alpine AS deps
RUN apk add --no-cache openssl
WORKDIR /app
# Copy package files and schema first so prisma generate works during install
COPY apps/backend/package*.json ./apps/backend/
COPY apps/backend/prisma ./apps/backend/prisma/
RUN cd apps/backend && npm install

FROM node:20-alpine AS dev
RUN apk add --no-cache openssl
WORKDIR /app/apps/backend
COPY --from=deps /app/apps/backend/node_modules ./node_modules
COPY apps/backend/package*.json ./
COPY apps/backend/prisma ./prisma/
EXPOSE 3001
CMD ["sh", "-c", "npx prisma generate && npx prisma db push --accept-data-loss && npx ts-node-dev --respawn --transpile-only --poll src/index.ts"]

FROM deps AS builder
# Copy source before generating so the client matches the committed schema
COPY core/ ./core/
COPY apps/backend/ ./apps/backend/
WORKDIR /app/apps/backend
RUN npx prisma generate && npm run build

FROM node:20-alpine AS runner
RUN apk add --no-cache openssl
WORKDIR /app
COPY --from=builder /app/apps/backend/dist ./dist
COPY --from=builder /app/apps/backend/node_modules ./node_modules
COPY --from=builder /app/apps/backend/prisma ./prisma
COPY --from=builder /app/apps/backend/package.json ./
EXPOSE 3001
CMD ["sh", "-c", "npx prisma db push --accept-data-loss && node dist/apps/backend/src/index.js"]
