export type Timeframe = "1m" | "5m" | "15m" | "1h" | "1d" | "1w";

export interface StockRadarSegment {
  timeframe: Timeframe;
  recencyIndex: number;
  startTime: string;
  endTime: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  changePercent: number;
}

export interface StockRadarData {
  symbol: string;
  currentPrice: number;
  currentChangePercent: number;
  updatedAt: string;
  dataSource?: "cache" | "ib";
  fetchedAt?: string;
  segments: StockRadarSegment[];
}

export interface NormalizedStockRadarSegment extends StockRadarSegment {
  normalizedMove: number;
  trendScore: number;
}
