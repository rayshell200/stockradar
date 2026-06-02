import { getMockStockRadarData } from "../data/mockStockRadarData";
import { defaultStockSymbols } from "../config/stocks";
import type { StockRadarData } from "../types/stockRadar";
import type { MarketDataProvider } from "./MarketDataProvider";

export class MockMarketDataProvider implements MarketDataProvider {
  async getAvailableStocks(): Promise<string[]> {
    return defaultStockSymbols;
  }

  async getStockRadarData(symbol: string): Promise<StockRadarData> {
    return getMockStockRadarData(symbol);
  }
}
