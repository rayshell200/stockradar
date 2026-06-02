import type { NormalizedStockRadarSegment, StockRadarData } from "../types/stockRadar";

export function normalizeStockRadarData(data: StockRadarData): NormalizedStockRadarSegment[] {
  const maxMove = Math.max(0.1, ...data.segments.map((segment) => Math.abs(segment.changePercent)));

  return data.segments.map((segment) => ({
    ...segment,
    normalizedMove: segment.changePercent / maxMove,
    trendScore: Math.max(-1, Math.min(1, segment.changePercent / 3.5)),
  }));
}
