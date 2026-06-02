import type { Timeframe } from "../types/stockRadar";

export interface RingConfig {
  timeframe: Timeframe;
  label: string;
  innerRadius: number;
  outerRadius: number;
}

export const ringConfigs: RingConfig[] = [
  { timeframe: "1m", label: "1m", innerRadius: 254, outerRadius: 302 },
  { timeframe: "5m", label: "5m", innerRadius: 210, outerRadius: 248 },
  { timeframe: "15m", label: "15m", innerRadius: 168, outerRadius: 204 },
  { timeframe: "1h", label: "1h", innerRadius: 126, outerRadius: 162 },
  { timeframe: "1d", label: "1d", innerRadius: 90, outerRadius: 120 },
  { timeframe: "1w", label: "1w", innerRadius: 60, outerRadius: 84 },
];

export function getRecencyProximityAngles(recencyIndex: number, segmentCount: number) {
  const slotWidth = 360 / Math.max(segmentCount, 1);
  const pair = Math.ceil(recencyIndex / 2);
  const side = recencyIndex === 0 ? 0 : recencyIndex % 2 === 1 ? 1 : -1;
  const centerAngle = side * pair * slotWidth;
  const halfWidth = slotWidth * 0.47;

  return {
    startAngle: centerAngle - halfWidth,
    endAngle: centerAngle + halfWidth,
  };
}
