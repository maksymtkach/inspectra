FROM node:20-alpine AS deps
WORKDIR /app
COPY apps/frontend/package*.json ./apps/frontend/
RUN cd apps/frontend && npm install

FROM node:20-alpine AS dev
WORKDIR /app/apps/frontend
COPY --from=deps /app/apps/frontend/node_modules ./node_modules
COPY apps/frontend/package*.json ./
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]

FROM deps AS builder
COPY core/ ./core/
COPY apps/frontend/ ./apps/frontend/
RUN mkdir -p /app/apps/frontend/public
WORKDIR /app/apps/frontend
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
# standalone/ contains server.js at its root
COPY --from=builder /app/apps/frontend/.next/standalone ./
# static assets must sit next to server.js
COPY --from=builder /app/apps/frontend/.next/static ./.next/static
COPY --from=builder /app/apps/frontend/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
