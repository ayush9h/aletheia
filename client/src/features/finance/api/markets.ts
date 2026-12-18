import { api } from "@/lib/api/axios";
import type {
  MarketSummary,
  Markets,
  Movers,
  Region,
} from "@/features/finance/types/markets.types";

export async function getMarkets() {
  const { data } = await api.get<Markets>("/markets");
  return data;
}

export async function getMarketSummary(region: Region) {
  const { data } = await api.get<MarketSummary>("/markets/summary", {
    params: { region },
  });
  return data;
}

export async function getMarketMovers(region: Region) {
  const { data } = await api.get<Movers>("/markets/movers", {
    params: { region },
  });
  return data;
}
