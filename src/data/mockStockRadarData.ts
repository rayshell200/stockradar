import { sampleMuStockRadarData } from "./sampleMuData";
import type { StockRadarData } from "../types/stockRadar";

export function getMockStockRadarData(symbol: string): StockRadarData {
  const normalizedSymbol = symbol.trim().toUpperCase();

  if (normalizedSymbol === "MU.TO" || normalizedSymbol === "MICRON CDR") {
    return sampleMuStockRadarData;
  }

  return {
    ...sampleMuStockRadarData,
    symbol: normalizedSymbol || sampleMuStockRadarData.symbol,
  };
}
