import type { StockRadarData } from "../types/stockRadar";

interface CenterSummaryProps {
  data: StockRadarData;
  trendLabel: string;
  score: number;
}

export function CenterSummary({ data, trendLabel, score }: CenterSummaryProps) {
  const changeClass = data.currentChangePercent >= 0 ? "positive" : "negative";

  return (
    <div className="center-summary">
      <div className="summary-symbol">{data.symbol}</div>
      <div className="summary-price">${data.currentPrice.toFixed(2)}</div>
      <div className={`summary-change ${changeClass}`}>
        {data.currentChangePercent >= 0 ? "+" : ""}
        {data.currentChangePercent.toFixed(2)}%
      </div>
      <div className="summary-trend">{trendLabel}</div>
      <div className="summary-score">Score {score}</div>
    </div>
  );
}
