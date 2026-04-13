FROM node:20-alpine AS builder
WORKDIR /app
COPY modules/backend/package*.json ./modules/backend/
RUN cd modules/backend && npm install
COPY core/ ./core/
COPY modules/backend/ ./modules/backend/
WORKDIR /app/modules/backend
RUN npm run db:generate && npm run build

FROM node:20-alpine AS runner
WORKDIR /app
COPY --from=builder /app/modules/backend/dist ./dist
COPY --from=builder /app/modules/backend/node_modules ./node_modules
COPY --from=builder /app/modules/backend/prisma ./prisma
COPY --from=builder /app/modules/backend/package.json ./
EXPOSE 3001
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
