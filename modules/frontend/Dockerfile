FROM node:20-alpine AS builder
WORKDIR /app
COPY modules/frontend/package*.json ./modules/frontend/
RUN cd modules/frontend && npm install
COPY core/ ./core/
COPY modules/frontend/ ./modules/frontend/
RUN mkdir -p /app/modules/frontend/public
WORKDIR /app/modules/frontend
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# standalone/ contains server.js at its root
COPY --from=builder /app/modules/frontend/.next/standalone ./
# static assets must sit next to server.js
COPY --from=builder /app/modules/frontend/.next/static ./.next/static
COPY --from=builder /app/modules/frontend/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
