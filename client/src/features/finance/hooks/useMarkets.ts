import { useCallback, useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { useT } from "next-i18next/client";
import { toast } from "sonner";

import {
  addToWatchlist,
  getMarketMovers,
  getMarketSummary,
  getMarkets,
  getWatchlist,
  removeFromWatchlist,
} from "@/features/finance/api/markets";
import type {
  MarketSummary,
  Markets,
  Movers,
  Region,
  Watchlist,
} from "@/features/finance/types/markets.types";

const REFRESH_MS = 60_000;

type Loadable<T> =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "ready"; data: T };

function useLoadable<T>(load: () => Promise<T>, refreshMs?: number) {
  const [state, setState] = useState<Loadable<T>>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    const run = () =>
      load()
        .then((data) => !cancelled && setState({ status: "ready", data }))
        .catch(
          () =>
            !cancelled &&
            setState((current) =>
              current.status === "ready" ? current : { status: "failed" }
            )
        );

    run();
    const timer = refreshMs ? setInterval(run, refreshMs) : undefined;
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [load, refreshMs]);

  return [state, setState] as const;
}

export function useMarkets() {
  return useLoadable<Markets>(getMarkets, REFRESH_MS)[0];
}

export function useMarketMovers(region: Region) {
  const load = useCallback(() => getMarketMovers(region), [region]);
  return useLoadable<Movers>(load, REFRESH_MS)[0];
}

export function useMarketSummary(region: Region) {
  const load = useCallback(() => getMarketSummary(region), [region]);
  return useLoadable<MarketSummary>(load)[0];
}

export function useWatchlist(region: Region) {
  const { t } = useT("finance");
  const load = useCallback(() => getWatchlist(region), [region]);
  const [watchlist, setWatchlist] = useLoadable<Watchlist>(load, REFRESH_MS);
  const [pending, setPending] = useState<string | null>(null);

  // shortcut: a refresh already in flight can show the old list for one cycle, refetch after saving if users notice
  const toggle = async (symbol: string) => {
    if (watchlist.status !== "ready" || pending) return;
    const watched = watchlist.data.quotes.some((q) => q.symbol === symbol);
    setPending(symbol);
    try {
      const added = watched
        ? await removeFromWatchlist(symbol)
        : await addToWatchlist(symbol);
      setWatchlist((current) => {
        if (current.status !== "ready") return current;
        const others = current.data.quotes.filter((q) => q.symbol !== symbol);
        return {
          status: "ready",
          data: {
            ...current.data,
            quotes: added ? [...others, added] : others,
          },
        };
      });
    } catch (error) {
      const full = isAxiosError(error) && error.response?.status === 409;
      toast.error(t(full ? "watchlist.full" : "watchlist.failed"));
    } finally {
      setPending(null);
    }
  };

  return { watchlist, pending, toggle };
}
