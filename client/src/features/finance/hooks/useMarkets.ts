import { useEffect, useState } from "react";

import {
  getMarketMovers,
  getMarketSummary,
  getMarkets,
} from "@/features/finance/api/markets";
import type {
  MarketSummary,
  Markets,
  Movers,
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

  return state;
}

export function useMarkets() {
  return useLoadable<Markets>(getMarkets, REFRESH_MS);
}

export function useMarketMovers() {
  return useLoadable<Movers>(getMarketMovers, REFRESH_MS);
}

export function useMarketSummary() {
  return useLoadable<MarketSummary>(getMarketSummary);
}
