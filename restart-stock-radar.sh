#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
UI_PORT="${STOCK_RADAR_UI_PORT:-5173}"
API_PORT="${STOCK_RADAR_API_PORT:-8787}"
LOG_FILE="${STOCK_RADAR_LOG_FILE:-$APP_DIR/stock-radar.log}"

cd "$APP_DIR"

stop_port() {
  local port="$1"
  local pids

  pids="$(lsof -ti "tcp:$port" 2>/dev/null || true)"

  if [[ -n "$pids" ]]; then
    echo "Stopping process(es) on port $port: $pids"
    kill $pids 2>/dev/null || true
  fi
}

echo "Restarting Stock Radar..."
stop_port "$UI_PORT"
stop_port "$API_PORT"

sleep 1

if [[ ! -d node_modules ]]; then
  echo "Installing dependencies..."
  npm install
fi

echo "Ensuring native SQLite dependency matches Node $(node -v)..."
npm rebuild better-sqlite3 >/dev/null

echo "Starting Stock Radar. Logs: $LOG_FILE"
nohup npm run dev:all > "$LOG_FILE" 2>&1 &
APP_PID="$!"

echo "Started Stock Radar launcher PID: $APP_PID"
echo "UI:  http://localhost:$UI_PORT/"
echo "API: http://localhost:$API_PORT/api/stocks"
