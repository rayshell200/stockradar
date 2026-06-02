import { defaultStockSymbols } from "../config/stocks";
import type { StockRadarData } from "../types/stockRadar";
import type { MarketDataProvider } from "./MarketDataProvider";

export class HttpMarketDataProvider implements MarketDataProvider {
  constructor(private readonly baseUrl = "/api") {}

  async getAvailableStocks(): Promise<string[]> {
    const response = await fetch(`${this.baseUrl}/stocks`);

    if (!response.ok) {
      return defaultStockSymbols;
    }

    const payload = (await response.json()) as { symbols?: string[] };
    return payload.symbols?.length ? payload.symbols : defaultStockSymbols;
  }

  async getStockRadarData(symbol: string): Promise<StockRadarData> {
    const response = await fetch(`${this.baseUrl}/radar/${encodeURIComponent(symbol)}`);

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(payload?.error || `Unable to load ${symbol} radar data.`);
    }

    return response.json() as Promise<StockRadarData>;
  }
}
