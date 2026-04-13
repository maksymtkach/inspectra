FROM node:20-alpine AS builder
WORKDIR /app
COPY modules/frontend/package*.json ./modules/frontend/
RUN cd modules/frontend && npm install
COPY core/ ./core/
COPY modules/frontend/ ./modules/frontend/
# Ensure public/ exists so the runner COPY never fails
RUN mkdir -p /app/modules/frontend/public
WORKDIR /app/modules/frontend
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/modules/frontend/.next/standalone ./
COPY --from=builder /app/modules/frontend/.next/static ./modules/frontend/.next/static
COPY --from=builder /app/modules/frontend/public ./modules/frontend/public
EXPOSE 3000
CMD ["node", "modules/frontend/server.js"]
