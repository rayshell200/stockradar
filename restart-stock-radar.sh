#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
UI_PORT="${STOCK_RADAR_UI_PORT:-5173}"
API_PORT="${STOCK_RADAR_API_PORT:-8787}"
LOG_FILE="${STOCK_RADAR_LOG_FILE:-$APP_DIR/stock-radar.log}"
API_LOG_FILE="${STOCK_RADAR_API_LOG_FILE:-$APP_DIR/stock-radar-api.log}"
UI_LOG_FILE="${STOCK_RADAR_UI_LOG_FILE:-$APP_DIR/stock-radar-ui.log}"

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

echo "Starting Stock Radar API. Logs: $API_LOG_FILE"
nohup node server/ibGatewayServer.cjs > "$API_LOG_FILE" 2>&1 &
API_PID="$!"

echo "Starting Stock Radar UI. Logs: $UI_LOG_FILE"
nohup node node_modules/vite/bin/vite.js --host 127.0.0.1 > "$UI_LOG_FILE" 2>&1 &
UI_PID="$!"

echo "Started Stock Radar API PID: $API_PID"
echo "Started Stock Radar UI PID: $UI_PID"
echo "UI:  http://localhost:$UI_PORT/"
echo "API: http://localhost:$API_PORT/api/stocks"
