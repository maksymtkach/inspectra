FROM node:20-alpine AS deps
WORKDIR /app
COPY apps/client/package*.json ./apps/client/
RUN cd apps/client && npm install

FROM node:20-alpine AS dev
WORKDIR /app/apps/client
COPY --from=deps /app/apps/client/node_modules ./node_modules
COPY apps/client/package*.json ./
ARG NEXT_PUBLIC_BACKEND_URL
ENV NEXT_PUBLIC_BACKEND_URL=${NEXT_PUBLIC_BACKEND_URL}
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]

FROM deps AS builder
ARG NEXT_PUBLIC_BACKEND_URL
ENV NEXT_PUBLIC_BACKEND_URL=${NEXT_PUBLIC_BACKEND_URL}
ENV NEXT_TELEMETRY_DISABLED=1
COPY core/ ./core/
COPY apps/client/ ./apps/client/
RUN mkdir -p /app/apps/client/public
WORKDIR /app/apps/client
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ARG NEXT_PUBLIC_BACKEND_URL
ENV NODE_ENV=production
ENV NEXT_PUBLIC_BACKEND_URL=${NEXT_PUBLIC_BACKEND_URL}
ENV NEXT_TELEMETRY_DISABLED=1
# standalone/ contains server.js at its root
COPY --from=builder /app/apps/client/.next/standalone ./
# static assets must sit next to server.js
COPY --from=builder /app/apps/client/.next/static ./.next/static
COPY --from=builder /app/apps/client/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
