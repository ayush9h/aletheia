import { api } from "@/lib/api/axios";
import type {
  MarketSummary,
  Markets,
  Movers,
} from "@/features/finance/types/markets.types";

export async function getMarkets() {
  const { data } = await api.get<Markets>("/markets");
  return data;
}

export async function getMarketSummary() {
  const { data } = await api.get<MarketSummary>("/markets/summary");
  return data;
}

export async function getMarketMovers() {
  const { data } = await api.get<Movers>("/markets/movers");
  return data;
}
