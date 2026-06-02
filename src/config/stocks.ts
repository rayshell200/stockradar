const configuredSymbols = import.meta.env.VITE_STOCK_RADAR_SYMBOLS as string | undefined;

export const defaultStockSymbols: string[] = (configuredSymbols || "MSFT,MU,SNDK,BB,MDA,QQQ,ORCL,GOOG,TSLA")
  .split(",")
  .map((symbol) => symbol.trim().toUpperCase())
  .filter(Boolean);
