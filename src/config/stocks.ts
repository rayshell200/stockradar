import stockRadarConfig from "../../config/stock-radar.json";

const configuredSymbols = import.meta.env.VITE_STOCK_RADAR_SYMBOLS as string | undefined;

const configSymbols = stockRadarConfig.symbols.join(",");

export const defaultStockSymbols: string[] = (configuredSymbols || configSymbols)
  .split(",")
  .map((symbol) => symbol.trim().toUpperCase())
  .filter(Boolean);
