import stockRadarConfig from "../../config/stock-radar.json";

const configuredSymbols = import.meta.env.VITE_STOCK_RADAR_SYMBOLS as string | undefined;

function getConfigSymbol(entry: unknown): string {
  if (typeof entry === "string") {
    return entry;
  }

  if (entry && typeof entry === "object" && "symbol" in entry) {
    return String(entry.symbol);
  }

  return "";
}

const configSymbols = stockRadarConfig.symbols.map(getConfigSymbol).join(",");

export const defaultStockSymbols: string[] = (configuredSymbols || configSymbols)
  .split(",")
  .map((symbol) => symbol.trim().toUpperCase())
  .filter(Boolean)
  .filter((symbol, index, symbols) => symbols.indexOf(symbol) === index);
