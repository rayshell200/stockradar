# Stock Time Radar

Stock Time Radar is a dark trading-dashboard MVP for seeing market momentum at a glance. It maps multiple timeframes into five circular rings so a trader can quickly compare short-term action against the larger trend.

## Run

```bash
npm install
npm run dev
```

## IB Gateway Data Source

The app reads market data through a local Node bridge to the classic IB Gateway/TWS API. Start IB Gateway with API access enabled, then run:

```bash
npm run dev:all
```

Defaults:

- IB host: `127.0.0.1`
- IB Gateway port: `4001`
- API server: `http://localhost:8787`
- Stock list: `MSFT, MU, SNDK, BB, MDA, QQQ, ORCL, GOOG, TSLA`

Configure the default stock list in `config/stock-radar.json`, or override it at runtime with comma-separated contracts:

```bash
STOCK_RADAR_SYMBOLS="MSFT,GOOG,ORCL,QQQ,SHOP:TSE:CAD" VITE_STOCK_RADAR_SYMBOLS="MSFT,GOOG,ORCL,QQQ,SHOP" npm run dev:all
```

The server format is `DISPLAY_SYMBOL:EXCHANGE:CURRENCY:PRIMARY_EXCHANGE`. Only the display symbol is required; missing values default to `SMART` and `USD`.
In `config/stock-radar.json`, each entry can be either a plain symbol string or an object with `symbol`, `exchange`, `currency`, and `primaryExch`. Canadian TSX names use `SMART`, `CAD`, and `TSE`.
Ticker lists are deduplicated by display symbol and capped at 50 symbols. You can paste a comma-separated list into the app toolbar, apply it without restarting the server, and switch between single-ticker focus and an all-tickers page.
The browser refreshes the active radar data automatically once per minute.

## Local Cache

Pulled radar payloads are persisted in a local SQLite database at `data/stock-radar.sqlite`.
The cache keeps records for at most 5 days and purges older rows automatically.
Fresh cache entries are reused for 55 seconds by default, which keeps page reloads and all-ticker views fast while still allowing the once-per-minute refresh to pull new IB data.

Useful cache environment variables:

- `STOCK_RADAR_DB_PATH`: override the SQLite file path
- `STOCK_RADAR_CACHE_MAX_AGE_MS`: override the fresh-cache window

## Recency Proximity Layout

This is not a standard clockwise donut chart.

In the radar, position means time distance. The newest segment, `recencyIndex: 0`, is placed at the top focus area. Older segments expand symmetrically left and right as their `recencyIndex` increases. Color means price movement, and ring means timeframe.

- Outer ring: `1m`
- Second ring: `5m`
- Third ring: `15m`
- Fourth ring: `1h`
- Fifth ring: `1d`
- Inner ring: `1w`

## Replacing Mock Data Later

Market data is isolated behind `MarketDataProvider`:

```ts
export interface MarketDataProvider {
  getAvailableStocks(): Promise<string[]>;
  getStockRadarData(symbol: string): Promise<StockRadarData>;
}
```

The app uses `HttpMarketDataProvider`, which calls the local IB Gateway API bridge. `MockMarketDataProvider` remains available for offline UI work with local sample data.

## Input Data Format

```ts
export interface StockRadarData {
  symbol: string;
  currentPrice: number;
  currentChangePercent: number;
  updatedAt: string;
  segments: StockRadarSegment[];
}
```

Each segment includes `timeframe`, `recencyIndex`, OHLC values, volume, timestamps, and `changePercent`. The chart uses:

- `timeframe` to choose the ring
- `recencyIndex` to choose proximity from the top focus area
- `changePercent`, `high`, `low`, and current price to choose red, green, gray, and intensity

Dark green means current price is above the bar high and that bar closed up. Light green means current price is above the bar high but that bar closed down. Dark red means current price is below the bar low and that bar closed down. Light red means current price is below the bar low but that bar closed up.

The included `MU.TO` data is manually estimated test data for visual validation only, not market-accurate data.
