import type { StockRadarData } from "../types/stockRadar";

export interface MarketDataProvider {
  getAvailableStocks(): Promise<string[]>;
  getStockRadarData(symbol: string): Promise<StockRadarData>;
}
