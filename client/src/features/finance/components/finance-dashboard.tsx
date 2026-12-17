"use client";

import type { ReactNode } from "react";

import AssetCard from "@/features/finance/components/asset-card";
import {
  COLUMNS,
  PAGE,
  Skeleton,
} from "@/features/finance/components/finance-skeleton";
import MarketSummary from "@/features/finance/components/market-summary";
import MoversTabs from "@/features/finance/components/movers-tabs";
import QuoteList from "@/features/finance/components/quote-list";
import SectorHeatmap from "@/features/finance/components/sector-heatmap";
import {
  useMarketMovers,
  useMarketSummary,
  useMarkets,
} from "@/features/finance/hooks/useMarkets";
import type { Asset } from "@/features/finance/types/markets.types";
import { updatedAgo } from "@/features/finance/utils/format";
import { cn } from "@/lib/utils";

const CARD =
  "overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-700/50 dark:bg-stone-800/30";
const SENTIMENT_THRESHOLD = 0.5;

function sentimentOf(assets: Asset[]) {
  const indices = assets.filter((asset) => !asset.currency);
  const average =
    indices.reduce((sum, asset) => sum + asset.change_percent, 0) /
    indices.length;
  if (average <= -SENTIMENT_THRESHOLD)
    return { label: "Bearish", tone: "text-red-500" };
  if (average >= SENTIMENT_THRESHOLD)
    return { label: "Bullish", tone: "text-emerald-600 dark:text-emerald-500" };
  return { label: "Neutral", tone: "text-stone-500 dark:text-stone-400" };
}

function Section({
  title,
  meta,
  children,
}: {
  title: string;
  meta?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-medium text-stone-900 dark:text-stone-100">
          {title}
        </h2>
        {meta && (
          <span className="text-xs text-stone-500 dark:text-stone-400">
            {meta}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

function Unavailable({ children }: { children: ReactNode }) {
  return (
    <p
      className={cn(
        CARD,
        "px-5 py-6 text-sm text-stone-500 dark:text-stone-400"
      )}
    >
      {children}
    </p>
  );
}

export default function FinanceDashboard() {
  const markets = useMarkets();
  const movers = useMarketMovers();
  const summary = useMarketSummary();
  const sentiment =
    markets.status === "ready" ? sentimentOf(markets.data.assets) : null;
  const today = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

  return (
    <div className={PAGE}>
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-stone-200 pb-4 dark:border-stone-700/50">
        <h1 className="text-lg font-medium text-stone-900 dark:text-stone-100">
          India Markets
        </h1>

        <div className="text-right text-sm">
          {sentiment && (
            <p className={sentiment.tone}>{sentiment.label} sentiment</p>
          )}
          <p className="text-stone-500 dark:text-stone-400">
            {markets.status === "ready" &&
              (markets.data.market_open
                ? "Markets open · "
                : "Markets closed · ")}
            {today}, IST
          </p>
        </div>
      </header>

      <div className={COLUMNS}>
        <div className="min-w-0 space-y-8">
          <Section title="Top assets">
            {markets.status === "failed" ? (
              <Unavailable>
                Market data is unavailable right now. Try again in a minute.
              </Unavailable>
            ) : (
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                {markets.status === "ready"
                  ? markets.data.assets.map((asset) => (
                      <AssetCard key={asset.symbol} asset={asset} />
                    ))
                  : Array.from({ length: 4 }, (_, index) => (
                      <Skeleton key={index} className="h-[8.5rem]" />
                    ))}
              </div>
            )}
          </Section>

          <Section
            title="Market summary"
            meta={
              summary.status === "ready"
                ? `Updated ${updatedAgo(summary.data.updated_at)}`
                : undefined
            }
          >
            {summary.status === "ready" ? (
              <div className={CARD}>
                <MarketSummary summary={summary.data} />
              </div>
            ) : summary.status === "failed" ? (
              <Unavailable>
                Today&apos;s market summary is unavailable right now.
              </Unavailable>
            ) : (
              <Skeleton className="h-72" />
            )}
          </Section>

          <Section title="Sector heatmap">
            {movers.status === "ready" ? (
              <div className={CARD}>
                <SectorHeatmap movers={movers.data} />
              </div>
            ) : movers.status === "failed" ? (
              <Unavailable>
                The sector heatmap is unavailable right now.
              </Unavailable>
            ) : (
              <Skeleton className="h-[29rem]" />
            )}
          </Section>
        </div>

        <div className="min-w-0 space-y-8">
          <Section title="Watchlist">
            {markets.status === "ready" ? (
              <div className={CARD}>
                <QuoteList quotes={markets.data.watchlist} />
              </div>
            ) : markets.status === "failed" ? (
              <Unavailable>
                Watchlist prices are unavailable right now.
              </Unavailable>
            ) : (
              <Skeleton className="h-64" />
            )}
          </Section>

          <Section title="Market movers">
            {movers.status === "ready" ? (
              <div className={CARD}>
                <MoversTabs movers={movers.data} />
              </div>
            ) : movers.status === "failed" ? (
              <Unavailable>
                Market movers are unavailable right now.
              </Unavailable>
            ) : (
              <Skeleton className="h-80" />
            )}
          </Section>

          <Section title="Popular cryptocurrencies">
            {markets.status === "ready" ? (
              <div className={CARD}>
                <QuoteList quotes={markets.data.crypto} />
              </div>
            ) : markets.status === "failed" ? (
              <Unavailable>
                Crypto prices are unavailable right now.
              </Unavailable>
            ) : (
              <Skeleton className="h-64" />
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}
