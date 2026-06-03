#!/usr/bin/env bash
set -euo pipefail

UI_PORT="${STOCK_RADAR_UI_PORT:-5173}"
API_PORT="${STOCK_RADAR_API_PORT:-8787}"

stop_port() {
  local port="$1"
  local pids

  pids="$(lsof -ti "tcp:$port" 2>/dev/null || true)"

  if [[ -n "$pids" ]]; then
    echo "Stopping process(es) on port $port: $pids"
    kill $pids 2>/dev/null || true
  else
    echo "No process found on port $port"
  fi
}

stop_matching_processes() {
  local pattern="$1"
  local pids

  pids="$(pgrep -f "$pattern" 2>/dev/null || true)"

  if [[ -n "$pids" ]]; then
    echo "Stopping matching process(es): $pattern"
    kill $pids 2>/dev/null || true
  fi
}

echo "Stopping Stock Radar..."
stop_port "$UI_PORT"
stop_port "$API_PORT"
stop_matching_processes "npm run dev:all"
stop_matching_processes "server/ibGatewayServer.cjs"
stop_matching_processes "node_modules/vite/bin/vite.js"

echo "Stock Radar stopped."
