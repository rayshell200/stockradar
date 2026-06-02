import type { NormalizedStockRadarSegment, StockRadarData } from "../types/stockRadar";

export function calculateTrendScore(segments: NormalizedStockRadarSegment[]) {
  if (segments.length === 0) {
    return 0;
  }

  const timeframeWeight = {
    "1m": 1.1,
    "5m": 1.35,
    "15m": 1.2,
    "1h": 1.65,
    "1d": 0.75,
    "1w": 0.4,
  };

  const weightedTotal = segments.reduce((total, segment) => {
    const recencyWeight = 1 / (segment.recencyIndex + 1);
    const weight = recencyWeight * timeframeWeight[segment.timeframe];
    return total + segment.trendScore * weight;
  }, 0);

  const weightTotal = segments.reduce((total, segment) => {
    return total + (1 / (segment.recencyIndex + 1)) * timeframeWeight[segment.timeframe];
  }, 0);

  return Math.round((weightedTotal / weightTotal) * 100);
}

export function getTrendLabel(score: number) {
  if (score >= 35) return "Bullish";
  if (score >= 12) return "Constructive";
  if (score <= -35) return "Bearish";
  if (score <= -6) return "Weakening";
  return "Choppy";
}

export function getCurrentTrend(data: StockRadarData, normalizedSegments: NormalizedStockRadarSegment[]) {
  const score = calculateTrendScore(normalizedSegments);

  return {
    label: getTrendLabel(score),
    score,
    direction: data.currentChangePercent >= 0 ? "up" : "down",
  };
}
