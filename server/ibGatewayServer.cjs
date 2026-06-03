const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3");
const { IBApi, EventName, SecType, BarSizeSetting, WhatToShow } = require("@stoqey/ib");

const PORT = Number(process.env.STOCK_RADAR_API_PORT || 8787);
const IB_HOST = process.env.IB_HOST || "127.0.0.1";
const IB_PORT = Number(process.env.IB_PORT || 4001);
const IB_CLIENT_ID = Number(process.env.IB_CLIENT_ID || 17);
const REQUEST_TIMEOUT_MS = Number(process.env.IB_REQUEST_TIMEOUT_MS || 20_000);
const MAX_TICKER_COUNT = 50;
const CACHE_MAX_AGE_MS = Number(process.env.STOCK_RADAR_CACHE_MAX_AGE_MS || 55_000);
const CACHE_RETENTION_MS = 5 * 24 * 60 * 60 * 1000;
const DB_PATH = process.env.STOCK_RADAR_DB_PATH || path.join(__dirname, "..", "data", "stock-radar.sqlite");
const CONFIG_PATH = process.env.STOCK_RADAR_CONFIG_PATH || path.join(__dirname, "..", "config", "stock-radar.json");

const symbols = parseSymbols(process.env.STOCK_RADAR_SYMBOLS || loadConfiguredSymbols(CONFIG_PATH));
const ib = new IBApi({ host: IB_HOST, port: IB_PORT });
const db = openDatabase(DB_PATH);

let connected = false;
let nextRequestId = 1;
let connectPromise = null;
let isShuttingDown = false;
const inFlightRadarRequests = new Map();

const timeframeRequests = [
  { timeframe: "1m", barSize: BarSizeSetting.MINUTES_ONE, duration: "1 D", limit: 15 },
  { timeframe: "5m", barSize: BarSizeSetting.MINUTES_FIVE, duration: "2 D", limit: 15 },
  { timeframe: "15m", barSize: BarSizeSetting.MINUTES_FIFTEEN, duration: "4 D", limit: 12 },
  { timeframe: "1h", barSize: BarSizeSetting.HOURS_ONE, duration: "10 D", limit: 10 },
  { timeframe: "1d", barSize: BarSizeSetting.DAYS_ONE, duration: "2 M", limit: 10 },
  { timeframe: "1w", barSize: BarSizeSetting.WEEKS_ONE, duration: "1 Y", limit: 8 },
];

ib.on(EventName.connected, () => {
  connected = true;
  console.log(`Connected to IB Gateway at ${IB_HOST}:${IB_PORT}`);
});

ib.on(EventName.disconnected, () => {
  connected = false;
  connectPromise = null;
  console.warn("Disconnected from IB Gateway.");
});

ib.on(EventName.error, (err, code, reqId) => {
  const message = err instanceof Error ? err.message : String(err);
  console.warn(`IB error${reqId != null ? ` reqId=${reqId}` : ""}${code != null ? ` code=${code}` : ""}: ${message}`);
});

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host}`);

    setCorsHeaders(res);

    if (req.method === "OPTIONS") {
      res.writeHead(204).end();
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/stocks") {
      sendJson(res, 200, { symbols: symbols.map(({ symbol }) => symbol) });
      return;
    }

    const radarMatch = url.pathname.match(/^\/api\/radar\/([^/]+)$/);

    if (req.method === "GET" && radarMatch) {
      const requestedSymbol = decodeURIComponent(radarMatch[1]).trim().toUpperCase();
      const stock = findOrCreateStock(requestedSymbol);

      console.log(`Loading radar for ${stock.symbol}`);
      const data = await getCachedOrFreshStockRadarData(stock);
      console.log(`Loaded radar for ${stock.symbol}: ${data.segments.length} segments`);
      sendJson(res, 200, data);
      return;
    }

    sendJson(res, 404, { error: "Not found." });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown server error.";
    sendJson(res, 500, { error: message });
  }
});

server.listen(PORT, () => {
  console.log(`Stock Radar IB API listening on http://localhost:${PORT}`);
  console.log(`Configured symbols: ${symbols.map(({ symbol }) => symbol).join(", ")}`);
  console.log(`SQLite cache: ${DB_PATH}`);
});

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
process.on("beforeExit", (code) => {
  console.warn(`Process beforeExit with code ${code}`);
});
process.on("exit", (code) => {
  console.warn(`Process exit with code ${code}`);
});
process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
  shutdown(1);
});
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled rejection:", reason);
  shutdown(1);
});

function loadConfiguredSymbols(configPath) {
  try {
    const config = JSON.parse(fs.readFileSync(configPath, "utf8"));

    if (Array.isArray(config.symbols)) {
      return config.symbols;
    }
  } catch (err) {
    console.warn(`Unable to read stock config at ${configPath}: ${err instanceof Error ? err.message : err}`);
  }

  return ["MSFT", "MU", "SNDK", "BB", "MDA", "QQQ", "ORCL", "GOOG", "TSLA"];
}

function getCacheKey(stock) {
  return [
    stock.symbol,
    stock.ibSymbol,
    stock.exchange,
    stock.currency,
    stock.primaryExch || "",
  ].join("|");
}

function getCachedRadarData(stock) {
  purgeExpiredCache();

  const cacheKey = getCacheKey(stock);
  const row = db
    .prepare("SELECT symbol, payload, fetched_at FROM radar_cache WHERE symbol = ? OR symbol = ? ORDER BY symbol = ? DESC")
    .get(cacheKey, stock.symbol, cacheKey);

  if (!row) {
    return null;
  }

  try {
    if (row.symbol !== cacheKey) {
      db.prepare(
        `INSERT INTO radar_cache (symbol, payload, fetched_at)
         VALUES (?, ?, ?)
         ON CONFLICT(symbol) DO UPDATE SET
           payload = excluded.payload,
           fetched_at = excluded.fetched_at`,
      ).run(cacheKey, row.payload, row.fetched_at);
    }

    return {
      data: JSON.parse(row.payload),
      fetchedAt: row.fetched_at,
      isFresh: Date.now() - row.fetched_at <= CACHE_MAX_AGE_MS,
    };
  } catch {
    db.prepare("DELETE FROM radar_cache WHERE symbol = ?").run(cacheKey);
    return null;
  }
}

async function getCachedOrFreshStockRadarData(stock) {
  const cached = getCachedRadarData(stock);
  const cacheKey = getCacheKey(stock);

  if (cached?.isFresh) {
    return withDataSource(cached.data, "cache", cached.fetchedAt);
  }

  if (inFlightRadarRequests.has(cacheKey)) {
    return inFlightRadarRequests.get(cacheKey);
  }

  const requestPromise = getFreshStockRadarData(stock).catch((err) => {
    if (cached) {
      console.warn(`Serving stale cached radar for ${stock.symbol}: ${err instanceof Error ? err.message : err}`);
      return withDataSource(cached.data, "cache", cached.fetchedAt);
    }

    throw err;
  });
  inFlightRadarRequests.set(cacheKey, requestPromise);

  try {
    return await requestPromise;
  } finally {
    inFlightRadarRequests.delete(cacheKey);
  }
}

async function getFreshStockRadarData(stock) {
  const freshData = await buildStockRadarData(stock);
  saveRadarData(stock, freshData);
  return withDataSource(freshData, "ib", Date.now());
}

function saveRadarData(stock, data) {
  purgeExpiredCache();

  const cacheKey = getCacheKey(stock);
  db.prepare(
    `INSERT INTO radar_cache (symbol, payload, fetched_at)
     VALUES (?, ?, ?)
     ON CONFLICT(symbol) DO UPDATE SET
       payload = excluded.payload,
       fetched_at = excluded.fetched_at`,
  ).run(cacheKey, JSON.stringify(data), Date.now());
}

function withDataSource(data, source, fetchedAt) {
  return {
    ...data,
    dataSource: source,
    fetchedAt: new Date(fetchedAt).toISOString(),
  };
}

async function buildStockRadarData(stock) {
  await ensureConnected();

  const contract = toContract(stock);
  const responses = [];

  for (const request of timeframeRequests) {
    try {
      const bars = await requestHistoricalBars(contract, request);
      responses.push({
        timeframe: request.timeframe,
        segments: toSegments(request.timeframe, bars.slice(-request.limit).reverse()),
      });
    } catch (err) {
      console.warn(
        `Skipping ${stock.symbol} ${request.timeframe}: ${err instanceof Error ? err.message : err}`,
      );
      responses.push({
        timeframe: request.timeframe,
        segments: [],
      });
    }
  }

  const segments = responses.flatMap((response) => response.segments);

  if (!segments.length) {
    throw new Error(`IB returned no historical bars for ${stock.symbol}.`);
  }

  const latestSegment = segments
    .filter((segment) => segment.timeframe === "1m")
    .sort((a, b) => a.recencyIndex - b.recencyIndex)[0]
    || segments
      .filter((segment) => segment.timeframe === "5m")
      .sort((a, b) => a.recencyIndex - b.recencyIndex)[0]
    || segments[0];
  const previousClose = segments.find(
    (segment) => segment.timeframe === latestSegment.timeframe && segment.recencyIndex === 1,
  )?.close;

  return {
    symbol: stock.symbol,
    currentPrice: latestSegment.close,
    currentChangePercent: percentageChange(previousClose ?? latestSegment.open, latestSegment.close),
    updatedAt: latestSegment.endTime,
    segments,
  };
}

function requestHistoricalBars(contract, request) {
  const reqId = nextRequestId++;
  const bars = [];

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup();
      ib.cancelHistoricalData(reqId);
      reject(new Error(`Timed out waiting for ${request.timeframe} historical data from IB.`));
    }, REQUEST_TIMEOUT_MS);

    const onData = (responseReqId, time, open, high, low, close, volume) => {
      if (responseReqId !== reqId) {
        return;
      }

      if (typeof time === "string" && time.startsWith("finished")) {
        cleanup();
        resolve(bars);
        return;
      }

      bars.push({ time, open, high, low, close, volume });
    };

    const onError = (err, code, responseReqId) => {
      if (responseReqId !== reqId) {
        return;
      }

      cleanup();
      reject(new Error(formatIbError(err, code, request.timeframe)));
    };

    const cleanup = () => {
      clearTimeout(timeout);
      ib.off(EventName.historicalData, onData);
      ib.off(EventName.error, onError);
    };

    ib.on(EventName.historicalData, onData);
    ib.on(EventName.error, onError);
    ib.reqHistoricalData(
      reqId,
      contract,
      "",
      request.duration,
      request.barSize,
      WhatToShow.TRADES,
      true,
      1,
      false,
    );
  });
}

function ensureConnected() {
  if (connected) {
    return Promise.resolve();
  }

  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup();
      connectPromise = null;
      reject(new Error(`Timed out connecting to IB Gateway at ${IB_HOST}:${IB_PORT}.`));
    }, REQUEST_TIMEOUT_MS);

    const onConnected = () => {
      cleanup();
      resolve();
    };

    const onError = (err, code) => {
      cleanup();
      connectPromise = null;
      reject(new Error(formatIbError(err, code, "connect")));
    };

    const cleanup = () => {
      clearTimeout(timeout);
      ib.off(EventName.connected, onConnected);
      ib.off(EventName.error, onError);
    };

    ib.once(EventName.connected, onConnected);
    ib.once(EventName.error, onError);
    ib.connect(IB_CLIENT_ID);
  });

  return connectPromise;
}

function toSegments(timeframe, bars) {
  return bars.map((bar, recencyIndex) => {
    const endTime = parseIbBarTime(bar.time);
    const startTime = new Date(new Date(endTime).getTime() - timeframeDurationMs(timeframe)).toISOString();

    return {
      timeframe,
      recencyIndex,
      startTime,
      endTime,
      open: bar.open,
      high: bar.high,
      low: bar.low,
      close: bar.close,
      volume: Number(bar.volume) || 0,
      changePercent: percentageChange(bar.open, bar.close),
    };
  });
}

function timeframeDurationMs(timeframe) {
  const durations = {
    "1m": 60 * 1000,
    "5m": 5 * 60 * 1000,
    "15m": 15 * 60 * 1000,
    "1h": 60 * 60 * 1000,
    "1d": 24 * 60 * 60 * 1000,
    "1w": 7 * 24 * 60 * 60 * 1000,
  };

  return durations[timeframe] || 0;
}

function toContract(stock) {
  return {
    symbol: stock.ibSymbol,
    secType: SecType.STK,
    exchange: stock.exchange,
    currency: stock.currency,
    primaryExch: stock.primaryExch,
  };
}

function parseSymbols(value) {
  const entries = Array.isArray(value) ? value : value.split(",");
  const seenSymbols = new Set();

  return entries
    .map(parseSymbolEntry)
    .filter(Boolean)
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => {
      if (seenSymbols.has(entry.symbol)) {
        return false;
      }

      seenSymbols.add(entry.symbol);
      return true;
    })
    .sort((a, b) => {
      const marketRank = getMarketSortRank(a.entry) - getMarketSortRank(b.entry);
      return marketRank || a.index - b.index;
    })
    .map(({ entry }) => entry)
    .slice(0, MAX_TICKER_COUNT);
}

function getMarketSortRank(stock) {
  return stock.currency === "USD" ? 0 : 1;
}

function parseSymbolEntry(entry) {
  if (typeof entry === "string") {
    const [displaySymbol, exchange = "SMART", currency = "USD", primaryExch] = entry.trim().split(":");
    const symbol = displaySymbol.trim().toUpperCase();

    if (!symbol) {
      return null;
    }

    return {
      symbol,
      ibSymbol: symbol.includes(".") ? symbol.split(".")[0] : symbol,
      exchange: exchange.trim().toUpperCase(),
      currency: currency.trim().toUpperCase(),
      primaryExch: primaryExch?.trim().toUpperCase() || undefined,
    };
  }

  if (!entry || typeof entry !== "object" || !entry.symbol) {
    return null;
  }

  const symbol = String(entry.symbol).trim().toUpperCase();

  if (!symbol) {
    return null;
  }

  return {
    symbol,
    ibSymbol: String(entry.ibSymbol || (symbol.includes(".") ? symbol.split(".")[0] : symbol)).trim().toUpperCase(),
    exchange: String(entry.exchange || "SMART").trim().toUpperCase(),
    currency: String(entry.currency || "USD").trim().toUpperCase(),
    primaryExch: entry.primaryExch ? String(entry.primaryExch).trim().toUpperCase() : undefined,
  };
}

function findOrCreateStock(symbol) {
  const stock = symbols.find((entry) => entry.symbol === symbol);

  if (stock) {
    return stock;
  }

  return parseSymbols(symbol)[0];
}

function parseIbBarTime(value) {
  if (typeof value !== "string") {
    return new Date(Number(value) * 1000).toISOString();
  }

  if (/^\d{8}$/.test(value)) {
    return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}T00:00:00.000Z`;
  }

  const ibDateTime = value.match(
    /^(\d{4})(\d{2})(\d{2})\s+(\d{2}):(\d{2}):(\d{2})(?:\s+\S+)?$/,
  );

  if (ibDateTime) {
    const [, year, month, day, hour, minute, second] = ibDateTime;
    return new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second),
    ).toISOString();
  }

  if (/^\d+$/.test(value)) {
    return new Date(Number(value) * 1000).toISOString();
  }

  const parsed = new Date(value.replace(" ", "T"));
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

function percentageChange(open, close) {
  if (!Number.isFinite(open) || open === 0) {
    return 0;
  }

  return ((close - open) / open) * 100;
}

function formatIbError(err, code, context) {
  const message = err instanceof Error ? err.message : String(err);
  return `IB ${context} error${code != null ? ` ${code}` : ""}: ${message}`;
}

function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(payload));
}

function openDatabase(dbPath) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const database = new Database(dbPath);
  database.pragma("journal_mode = WAL");
  database.exec(`
    CREATE TABLE IF NOT EXISTS radar_cache (
      symbol TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      fetched_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_radar_cache_fetched_at ON radar_cache (fetched_at);
  `);

  return database;
}

function purgeExpiredCache() {
  db.prepare("DELETE FROM radar_cache WHERE fetched_at < ?").run(Date.now() - CACHE_RETENTION_MS);
}

function shutdown(exitCode = 0) {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  try {
    if (db.open) {
      purgeExpiredCache();
      db.close();
    }
  } catch (err) {
    console.error("Error while closing SQLite cache:", err);
  }

  ib.disconnect();
  server.close(() => process.exit(exitCode));
}
