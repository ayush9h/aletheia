import { api } from "@/lib/api/axios";
import type {
  MarketSummary,
  Markets,
  Movers,
  Quote,
  Region,
  SearchResult,
  Watchlist,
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

export async function getWatchlist(region: Region) {
  const { data } = await api.get<Watchlist>("/markets/watchlist", {
    params: { region },
  });
  return data;
}

export async function addToWatchlist(symbol: string) {
  const { data } = await api.put<Quote>(
    `/markets/watchlist/${encodeURIComponent(symbol)}`
  );
  return data;
}

export async function removeFromWatchlist(symbol: string) {
  await api.delete(`/markets/watchlist/${encodeURIComponent(symbol)}`);
}

export async function searchMarkets(q: string, signal: AbortSignal) {
  const { data } = await api.get<{ results: SearchResult[] }>(
    "/markets/search",
    { params: { q }, signal }
  );
  return data.results;
}
