#!/usr/bin/env bash
# Starts all Inspectra services for local development:
#   :3000  Next.js client
#   :3001  Express backend
#   :8000  ML inference API

set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"

cleanup() {
  echo ""
  echo "Stopping all services..."
  kill "$PID_ML" "$PID_SERVER" "$PID_CLIENT" 2>/dev/null || true
  wait 2>/dev/null
}
trap cleanup EXIT INT TERM

# ── ML service ─────────────────────────────────────────────────────────────
echo "Starting ML service on :8000..."
(
  cd "$ROOT/research"
  source .venv/bin/activate
  python scripts/serve_api.py
) &> /tmp/inspectra-ml.log &
PID_ML=$!

# Wait briefly and verify the ML service started
sleep 2
if ! kill -0 "$PID_ML" 2>/dev/null; then
  echo "[ERROR] ML service failed to start. Check /tmp/inspectra-ml.log"
  cat /tmp/inspectra-ml.log
  exit 1
fi
echo "  ML service running (pid $PID_ML)"

# ── Backend ────────────────────────────────────────────────────────────────
echo "Starting backend on :3001..."
(
  cd "$ROOT/apps/server"
  npm run dev
) &> /tmp/inspectra-server.log &
PID_SERVER=$!
echo "  Backend running (pid $PID_SERVER)"

# ── Client ─────────────────────────────────────────────────────────────────
echo "Starting client on :3000..."
(
  cd "$ROOT/apps/client"
  npm run dev
) &> /tmp/inspectra-client.log &
PID_CLIENT=$!
echo "  Client running (pid $PID_CLIENT)"

echo ""
echo "All services started. Logs:"
echo "  ML:     /tmp/inspectra-ml.log"
echo "  Server: /tmp/inspectra-server.log"
echo "  Client: /tmp/inspectra-client.log"
echo ""
echo "Press Ctrl+C to stop all services."
wait
