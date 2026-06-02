import type { StockRadarSegment } from "../types/stockRadar";

export function getSegmentColor(segment: StockRadarSegment, currentPrice: number) {
  const isUpBar = segment.changePercent > 0.08;
  const isDownBar = segment.changePercent < -0.08;

  if (!isUpBar && !isDownBar) {
    return "rgba(132, 145, 160, 0.64)";
  }

  if (currentPrice > segment.high) {
    return isUpBar ? "rgba(0, 126, 76, 0.98)" : "rgba(83, 255, 185, 0.82)";
  }

  if (currentPrice < segment.low) {
    return isDownBar ? "rgba(142, 9, 31, 0.98)" : "rgba(255, 134, 150, 0.82)";
  }

  return isUpBar ? "rgba(0, 216, 132, 0.72)" : "rgba(255, 48, 78, 0.72)";
}
