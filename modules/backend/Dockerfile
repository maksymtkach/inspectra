FROM node:20-alpine AS builder
RUN apk add --no-cache openssl
WORKDIR /app
# Copy package files and schema first so prisma generate works during install
COPY modules/backend/package*.json ./modules/backend/
COPY modules/backend/prisma ./modules/backend/prisma/
RUN cd modules/backend && npm install
# Copy source before generating so the client matches the committed schema
COPY core/ ./core/
COPY modules/backend/ ./modules/backend/
WORKDIR /app/modules/backend
RUN npx prisma generate && npm run build

FROM node:20-alpine AS runner
RUN apk add --no-cache openssl
WORKDIR /app
COPY --from=builder /app/modules/backend/dist ./dist
COPY --from=builder /app/modules/backend/node_modules ./node_modules
COPY --from=builder /app/modules/backend/prisma ./prisma
COPY --from=builder /app/modules/backend/package.json ./
EXPOSE 3001
CMD ["sh", "-c", "npx prisma db push --accept-data-loss && node dist/modules/backend/src/index.js"]
