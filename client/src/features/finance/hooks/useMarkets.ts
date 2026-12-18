import { useCallback, useEffect, useState } from "react";

import {
  getMarketMovers,
  getMarketSummary,
  getMarkets,
} from "@/features/finance/api/markets";
import type {
  MarketSummary,
  Markets,
  Movers,
  Region,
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

  return state;
}

export function useMarkets() {
  return useLoadable<Markets>(getMarkets, REFRESH_MS);
}

export function useMarketMovers(region: Region) {
  const load = useCallback(() => getMarketMovers(region), [region]);
  return useLoadable<Movers>(load, REFRESH_MS);
}

export function useMarketSummary(region: Region) {
  const load = useCallback(() => getMarketSummary(region), [region]);
  return useLoadable<MarketSummary>(load);
}
