# Додаток Д. Інструкція з розгортання та запуску системи Inspectra

---

## Д.1 Змінні середовища (.env.example)

```bash
# Скопіювати у .env та заповнити перед запуском

JWT_SECRET=change-this-to-a-secure-random-string

# URL, який браузер використовує для запитів до серверної частини
NEXT_PUBLIC_BACKEND_URL=http://localhost:3001
```

---

## Д.2 Конфігурація Docker Compose — production (docker-compose.yml)

```yaml
services:

  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB:       ai_detection
      POSTGRES_USER:     postgres
      POSTGRES_PASSWORD: postgres
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test:     ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout:  5s
      retries:  5

  backend:
    build:
      context:    .
      dockerfile: apps/server/Dockerfile
    ports:
      - "3001:3001"
    environment:
      DATABASE_URL:    postgresql://postgres:postgres@postgres:5432/ai_detection
      JWT_SECRET:      ${JWT_SECRET:-change-this-in-production}
      ML_SERVICE_URL:  http://ml-api:8000
      PORT:            3001
    depends_on:
      postgres:
        condition: service_healthy
      ml-api:
        condition: service_healthy

  frontend:
    build:
      context:    .
      dockerfile: apps/client/Dockerfile
    ports:
      - "3000:3000"
    environment:
      NEXT_PUBLIC_BACKEND_URL: ${NEXT_PUBLIC_BACKEND_URL:-http://localhost:3001}
    depends_on:
      - backend

  ml-api:
    build:
      context:    .
      dockerfile: apps/model/Dockerfile.serve
    ports:
      - "8000:8000"
    volumes:
      - ./research/outputs:/workspace/outputs
      - ./research/data:/workspace/data
    healthcheck:
      test: ["CMD", "python", "-c",
             "import json, urllib.request; d=json.load(urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=5)); raise SystemExit(0 if d.get('ok') else 1)"]
      interval:     10s
      timeout:      10s
      retries:      30
      start_period: 60s

volumes:
  postgres_data:
```

---

## Д.3 Конфігурація Docker Compose — розробка (docker-compose.dev.yml)

```yaml
services:

  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER:     postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB:       ai_detection
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  ml:
    build:
      context:    .
      dockerfile: apps/model/Dockerfile.serve
    ports:
      - "8000:8000"
    volumes:
      - ./research/outputs:/workspace/outputs
      - ./research/data:/workspace/data
    environment:
      TOKENIZERS_PARALLELISM: "false"
      OMP_NUM_THREADS:        "1"

  backend:
    build:
      context:    .
      dockerfile: apps/server/Dockerfile
      target:     dev
    working_dir: /app/apps/server
    command: >
      sh -c "npx prisma generate &&
             npx prisma db push --accept-data-loss &&
             npx ts-node prisma/seed.ts &&
             npx ts-node-dev --respawn --transpile-only --poll src/index.ts"
    ports:
      - "3001:3001"
    environment:
      DATABASE_URL:   postgresql://postgres:postgres@postgres:5432/ai_detection
      ML_SERVICE_URL: http://ml:8000
    volumes:
      - .:/app
      - backend_node_modules:/app/apps/server/node_modules
    depends_on:
      - postgres
      - ml

  frontend:
    build:
      context:    .
      dockerfile: apps/client/Dockerfile
      target:     dev
    working_dir: /app/apps/client
    command: npm run dev -- --hostname 0.0.0.0
    ports:
      - "3000:3000"
    environment:
      NEXT_PUBLIC_BACKEND_URL:  ${NEXT_PUBLIC_BACKEND_URL:-http://localhost:3001}
      WATCHPACK_POLLING:        "true"
      NEXT_TELEMETRY_DISABLED:  "1"
    volumes:
      - .:/app
      - frontend_node_modules:/app/apps/client/node_modules
    depends_on:
      - backend

volumes:
  postgres_data:
  backend_node_modules:
  frontend_node_modules:
```

---

## Д.4 Dockerfile серверної частини (apps/server/Dockerfile)

```dockerfile
# ── Залежності ────────────────────────────────────────────────────────────────
FROM node:20-alpine AS deps
RUN apk add --no-cache openssl
WORKDIR /app
COPY apps/server/package*.json ./apps/server/
COPY apps/server/prisma        ./apps/server/prisma/
RUN cd apps/server && npm install

# ── Режим розробки ────────────────────────────────────────────────────────────
FROM node:20-alpine AS dev
RUN apk add --no-cache openssl
WORKDIR /app/apps/server
COPY --from=deps /app/apps/server/node_modules ./node_modules
COPY apps/server/package*.json ./
COPY apps/server/prisma        ./prisma/
EXPOSE 3001
CMD ["sh", "-c", \
     "npx prisma generate && \
      npx prisma db push --accept-data-loss && \
      npx ts-node-dev --respawn --transpile-only --poll src/index.ts"]

# ── Збірка ────────────────────────────────────────────────────────────────────
FROM deps AS builder
COPY core/           ./core/
COPY apps/server/    ./apps/server/
WORKDIR /app/apps/server
RUN npx prisma generate && npm run build

# ── Production-образ ──────────────────────────────────────────────────────────
FROM node:20-alpine AS runner
RUN apk add --no-cache openssl
WORKDIR /app
COPY --from=builder /app/apps/server/dist         ./dist
COPY --from=builder /app/apps/server/node_modules ./node_modules
COPY --from=builder /app/apps/server/prisma       ./prisma
COPY --from=builder /app/apps/server/package.json ./
EXPOSE 3001
CMD ["sh", "-c", "npx prisma db push --accept-data-loss && node dist/apps/server/src/index.js"]
```

---

## Д.5 Dockerfile ML-сервісу (apps/model/Dockerfile.serve)

```dockerfile
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1   \
    PYTHONUNBUFFERED=1          \
    PIP_NO_CACHE_DIR=1          \
    TOKENIZERS_PARALLELISM=false \
    MPLCONFIGDIR=/tmp/matplotlib \
    TRANSFORMERS_VERBOSITY=error

WORKDIR /workspace

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

COPY apps/model/requirements.serve.txt /tmp/requirements.serve.txt
RUN pip install --upgrade pip && pip install -r /tmp/requirements.serve.txt

COPY apps/model/src/            ./src/
COPY research/src/              ./src/
COPY research/scripts/serve_api.py ./scripts/serve_api.py
COPY research/config/           ./config/

# outputs/ та data/ монтуються як volumes під час запуску
EXPOSE 8000
CMD ["python", "scripts/serve_api.py", "--host", "0.0.0.0", "--port", "8000"]
```

---

## Д.6 Dockerfile клієнтської частини (apps/client/Dockerfile)

```dockerfile
# ── Залежності ────────────────────────────────────────────────────────────────
FROM node:20-alpine AS deps
WORKDIR /app
COPY apps/client/package*.json ./apps/client/
RUN cd apps/client && npm install

# ── Режим розробки ────────────────────────────────────────────────────────────
FROM node:20-alpine AS dev
WORKDIR /app/apps/client
COPY --from=deps /app/apps/client/node_modules ./node_modules
COPY apps/client/package*.json ./
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]

# ── Збірка ────────────────────────────────────────────────────────────────────
FROM deps AS builder
COPY core/           ./core/
COPY apps/client/    ./apps/client/
RUN mkdir -p /app/apps/client/public
WORKDIR /app/apps/client
RUN npm run build

# ── Production-образ ──────────────────────────────────────────────────────────
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/apps/client/.next/standalone ./
COPY --from=builder /app/apps/client/.next/static     ./.next/static
COPY --from=builder /app/apps/client/public           ./public
EXPOSE 3000
CMD ["node", "server.js"]
```

---

## Д.7 Скрипт локального запуску без Docker (dev.sh)

```bash
#!/usr/bin/env bash
# Запускає всі сервіси Inspectra для локальної розробки:
#   :3000  Next.js (клієнтська частина)
#   :3001  Express (серверна частина)
#   :8000  ML inference API

set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"

cleanup() {
  echo "Зупинення сервісів..."
  kill "$PID_ML" "$PID_SERVER" "$PID_CLIENT" 2>/dev/null || true
  wait 2>/dev/null
}
trap cleanup EXIT INT TERM

# ── ML-сервіс ────────────────────────────────────────────────────────────────
echo "Запуск ML-сервісу на :8000..."
(
  cd "$ROOT/research"
  source .venv/bin/activate
  python scripts/serve_api.py
) &> /tmp/inspectra-ml.log &
PID_ML=$!

sleep 2
if ! kill -0 "$PID_ML" 2>/dev/null; then
  echo "[ERROR] ML-сервіс не запустився. Лог: /tmp/inspectra-ml.log"
  cat /tmp/inspectra-ml.log
  exit 1
fi

# ── Серверна частина ─────────────────────────────────────────────────────────
echo "Запуск серверної частини на :3001..."
(
  cd "$ROOT/apps/server"
  npm run dev
) &> /tmp/inspectra-server.log &
PID_SERVER=$!

# ── Клієнтська частина ───────────────────────────────────────────────────────
echo "Запуск клієнтської частини на :3000..."
(
  cd "$ROOT/apps/client"
  npm run dev
) &> /tmp/inspectra-client.log &
PID_CLIENT=$!

echo ""
echo "Усі сервіси запущено. Логи:"
echo "  ML:     /tmp/inspectra-ml.log"
echo "  Server: /tmp/inspectra-server.log"
echo "  Client: /tmp/inspectra-client.log"
echo ""
echo "Для зупинки натисніть Ctrl+C."
wait
```
