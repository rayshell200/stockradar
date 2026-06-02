import { useEffect, useMemo, useState } from "react";
import { StockRadarChart } from "./components/StockRadarChart";
import { StockRadarLegend } from "./components/StockRadarLegend";
import { defaultStockSymbols } from "./config/stocks";
import { HttpMarketDataProvider } from "./providers/HttpMarketDataProvider";
import type { StockRadarData } from "./types/stockRadar";

type DisplayMode = "single" | "all";

const maxTickerCount = 20;

function parseSymbolList(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(",")
        .map((symbol) => symbol.trim().toUpperCase())
        .filter(Boolean),
    ),
  ).slice(0, maxTickerCount);
}

export default function App() {
  const provider = useMemo(() => new HttpMarketDataProvider(), []);
  const [symbols, setSymbols] = useState<string[]>(defaultStockSymbols);
  const [selectedSymbol, setSelectedSymbol] = useState(defaultStockSymbols[0] || "MU");
  const [symbolListInput, setSymbolListInput] = useState(defaultStockSymbols.join(", "));
  const [displayMode, setDisplayMode] = useState<DisplayMode>("single");
  const [data, setData] = useState<StockRadarData | null>(null);
  const [allData, setAllData] = useState<Record<string, StockRadarData>>({});
  const [allErrors, setAllErrors] = useState<Record<string, string>>({});
  const [listWarning, setListWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setRefreshTick((currentTick) => currentTick + 1);
    }, 60_000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    provider.getAvailableStocks().then((nextSymbols) => {
      const cappedSymbols = nextSymbols.slice(0, maxTickerCount);

      setSymbols(cappedSymbols);
      setSymbolListInput(cappedSymbols.join(", "));
      setSelectedSymbol((currentSymbol: string) => (
        cappedSymbols.includes(currentSymbol) ? currentSymbol : cappedSymbols[0] || currentSymbol
      ));
    });
  }, [provider]);

  useEffect(() => {
    let active = true;

    if (displayMode !== "single") {
      return () => {
        active = false;
      };
    }

    setData(null);
    setError(null);

    provider
      .getStockRadarData(selectedSymbol)
      .then((nextData) => {
        if (active) {
          setData(nextData);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Unable to load radar data.");
        }
      });

    return () => {
      active = false;
    };
  }, [displayMode, provider, refreshTick, selectedSymbol]);

  useEffect(() => {
    let active = true;

    if (displayMode !== "all") {
      return () => {
        active = false;
      };
    }

    setAllData({});
    setAllErrors({});
    setError(null);

    async function loadAllSymbols() {
      for (const symbol of symbols) {
        if (!active) {
          return;
        }

        try {
          const nextData = await provider.getStockRadarData(symbol);

          if (active) {
            setAllData((currentData) => ({ ...currentData, [symbol]: nextData }));
          }
        } catch (err) {
          if (active) {
            setAllErrors((currentErrors) => ({
              ...currentErrors,
              [symbol]: err instanceof Error ? err.message : "Unable to load radar data.",
            }));
          }
        }
      }
    }

    loadAllSymbols();

    return () => {
      active = false;
    };
  }, [displayMode, provider, refreshTick, symbols]);

  function applySymbolList() {
    const rawSymbols = symbolListInput
      .split(",")
      .map((symbol) => symbol.trim())
      .filter(Boolean);
    const nextSymbols = parseSymbolList(symbolListInput);

    if (!nextSymbols.length) {
      return;
    }

    setListWarning(rawSymbols.length > maxTickerCount ? `Showing the first ${maxTickerCount} tickers.` : null);
    setSymbols(nextSymbols);
    setSymbolListInput(nextSymbols.join(", "));
    setSelectedSymbol((currentSymbol: string) => (
      nextSymbols.includes(currentSymbol) ? currentSymbol : nextSymbols[0]
    ));
  }

  const loadedCount = Object.keys(allData).length + Object.keys(allErrors).length;

  const symbolPicker = (
    <header className="app-toolbar">
      <div className="ticker-list-control">
        <label htmlFor="stock-symbols">Tickers</label>
        <input
          id="stock-symbols"
          value={symbolListInput}
          onChange={(event) => setSymbolListInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              applySymbolList();
            }
          }}
          placeholder="MSFT, GOOG, ORCL, QQQ"
        />
        <button type="button" onClick={applySymbolList}>
          Apply
        </button>
      </div>
      <div className="display-mode-control" role="group" aria-label="Display mode">
        <button
          type="button"
          className={displayMode === "single" ? "active" : ""}
          onClick={() => setDisplayMode("single")}
        >
          Single
        </button>
        <button
          type="button"
          className={displayMode === "all" ? "active" : ""}
          onClick={() => setDisplayMode("all")}
        >
          All
        </button>
      </div>
      <div className="stock-select-control">
        <label htmlFor="stock-symbol">Stock</label>
        <select
          id="stock-symbol"
          value={selectedSymbol}
          onChange={(event) => setSelectedSymbol(event.target.value)}
          disabled={displayMode === "all"}
        >
          {symbols.map((symbol) => (
            <option key={symbol} value={symbol}>
              {symbol}
            </option>
          ))}
        </select>
      </div>
    </header>
  );

  if (displayMode === "single" && error) {
    return (
      <main className="app-shell">
        {symbolPicker}
        {listWarning && <p className="ticker-warning">{listWarning}</p>}
        <section className="status-panel" role="alert">
          <h1>IB Gateway data unavailable</h1>
          <p>{error}</p>
        </section>
      </main>
    );
  }

  if (displayMode === "single" && !data) {
    return (
      <main className="app-shell loading">
        {symbolPicker}
        {listWarning && <p className="ticker-warning">{listWarning}</p>}
        <p>Loading {selectedSymbol} radar...</p>
      </main>
    );
  }

  if (displayMode === "all") {
    return (
      <main className="app-shell">
        {symbolPicker}
        {listWarning && <p className="ticker-warning">{listWarning}</p>}
        <div className="all-radar-header">
          <p>
            Showing {symbols.length} ticker{symbols.length === 1 ? "" : "s"}.
            {" "}
            Loaded {loadedCount}/{symbols.length}.
          </p>
        </div>
        <section className="all-radar-grid" aria-label="All ticker radars">
          {symbols.map((symbol) => {
            const stockData = allData[symbol];
            const symbolError = allErrors[symbol];

            return (
              <article className="radar-card" key={symbol}>
                {stockData ? (
                  <StockRadarChart data={stockData} compact />
                ) : (
                  <div className="radar-card-status" role={symbolError ? "alert" : "status"}>
                    <h2>{symbol}</h2>
                    <p>{symbolError || "Loading radar..."}</p>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      {symbolPicker}
      {listWarning && <p className="ticker-warning">{listWarning}</p>}
      <div className="dashboard-grid">
        <StockRadarChart data={data!} />
        <StockRadarLegend />
      </div>
    </main>
  );
}
