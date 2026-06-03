import { CenterSummary } from "./CenterSummary";
import { getSegmentColor } from "../utils/colorScale";
import { describeArcSegment, getArcMidpoint } from "../utils/geometry";
import { getRecencyProximityAngles, ringConfigs } from "../utils/layout";
import { normalizeStockRadarData } from "../utils/normalize";
import { getCurrentTrend } from "../utils/trendScore";
import type { StockRadarData } from "../types/stockRadar";

interface StockRadarChartProps {
  data: StockRadarData;
  compact?: boolean;
}

const size = 640;
const centerX = size / 2;
const centerY = size / 2;

export function StockRadarChart({ data, compact = false }: StockRadarChartProps) {
  const normalizedSegments = normalizeStockRadarData(data);
  const trend = getCurrentTrend(data, normalizedSegments);

  return (
    <section
      className={`chart-shell${compact ? " compact" : ""}`}
      aria-label={`${data.symbol} stock radar chart`}
    >
      {data.dataSource === "cache" && (
        <span
          className="data-source-badge"
          title={`Loaded from local cache${data.fetchedAt ? ` at ${new Date(data.fetchedAt).toLocaleString()}` : ""}`}
          aria-label={`${data.symbol} loaded from local cache`}
        >
          DB
        </span>
      )}
      <svg className="radar-svg" viewBox="0 0 640 640" role="img">
        <title>{`${data.symbol} stock time radar`}</title>
        <defs>
          <filter id="softGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.8" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <circle cx={centerX} cy={centerY} r="304" className="radar-backplate" />
        <line x1={centerX} y1="18" x2={centerX} y2="118" className="now-line" />
        <text x={centerX} y="38" className="now-label" textAnchor="middle">
          NOW
        </text>

        {ringConfigs.map((ring) => (
          <g key={`track-${ring.timeframe}`}>
            <circle
              cx={centerX}
              cy={centerY}
              r={(ring.innerRadius + ring.outerRadius) / 2}
              className="ring-track"
              strokeWidth={ring.outerRadius - ring.innerRadius}
            />
            <text x="606" y={centerY - (ring.innerRadius + ring.outerRadius) / 2 + 5} className="ring-label">
              {ring.label}
            </text>
          </g>
        ))}

        {ringConfigs.map((ring) => {
          const ringSegments = normalizedSegments
            .filter((segment) => segment.timeframe === ring.timeframe)
            .sort((a, b) => a.recencyIndex - b.recencyIndex);

          return (
            <g key={ring.timeframe} filter="url(#softGlow)">
              {ringSegments.map((segment) => {
                const { startAngle, endAngle } = getRecencyProximityAngles(
                  segment.recencyIndex,
                  ringSegments.length,
                );
                const path = describeArcSegment({
                  centerX,
                  centerY,
                  innerRadius: ring.innerRadius,
                  outerRadius: ring.outerRadius,
                  startAngle,
                  endAngle,
                });
                const labelPoint = getArcMidpoint(
                  centerX,
                  centerY,
                  (ring.innerRadius + ring.outerRadius) / 2,
                  startAngle,
                  endAngle,
                );

                return (
                  <g className="segment-group" key={`${ring.timeframe}-${segment.recencyIndex}`}>
                    <path
                      d={path}
                      fill={getSegmentColor(segment, data.currentPrice)}
                      className="radar-segment"
                    >
                      <title>
                        {`${ring.timeframe} #${segment.recencyIndex}: ${segment.changePercent.toFixed(
                          2,
                        )}%`}
                      </title>
                    </path>
                    <text
                      x={labelPoint.x}
                      y={labelPoint.y + 4}
                      textAnchor="middle"
                      className="segment-label"
                    >
                      {segment.recencyIndex}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}

        <circle cx={centerX} cy={centerY} r="56" className="center-ring" />
        <foreignObject x="238" y="248" width="164" height="144">
          <CenterSummary data={data} trendLabel={trend.label} score={trend.score} />
        </foreignObject>
      </svg>
    </section>
  );
}
