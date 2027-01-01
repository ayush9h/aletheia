"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { SlidersHorizontal } from "lucide-react";
import { useT } from "next-i18next/client";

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
import Watchlist from "@/features/finance/components/watchlist";
import { REGIONS } from "@/features/finance/constants/regions";
import {
  useMarketMovers,
  useMarketSummary,
  useMarkets,
  useWatchlist,
} from "@/features/finance/hooks/useMarkets";
import type { Asset, Region } from "@/features/finance/types/markets.types";
import { updatedAgo } from "@/features/finance/utils/format";
import { cn } from "@/lib/utils";

const WatchlistDialog = dynamic(
  () => import("@/features/finance/components/watchlist-dialog")
);

const CARD =
  "overflow-hidden rounded-xl border border-stone-200 bg-white dark:border-stone-700/50 dark:bg-stone-800/30";
const SENTIMENT_THRESHOLD = 0.5;
const SENTIMENT_RANGE = 2;
const SENTIMENT_BARS = 10;

function sentimentOf(assets: Asset[]) {
  const indices = assets.filter((asset) => !asset.currency);
  const average =
    indices.reduce((sum, asset) => sum + asset.change_percent, 0) /
    indices.length;
  const position = (average + SENTIMENT_RANGE) / (2 * SENTIMENT_RANGE);
  const lit = Math.min(
    SENTIMENT_BARS,
    Math.max(1, Math.round(position * SENTIMENT_BARS))
  );
  if (average <= -SENTIMENT_THRESHOLD)
    return { label: "bearish", tone: "text-red-500", bar: "bg-red-500", lit };
  if (average >= SENTIMENT_THRESHOLD)
    return {
      label: "bullish",
      tone: "text-emerald-600 dark:text-emerald-500",
      bar: "bg-emerald-500",
      lit,
    };
  return {
    label: "neutral",
    tone: "text-stone-500 dark:text-stone-400",
    bar: "bg-amber-400",
    lit,
  };
}

function SentimentMeter({
  label,
  tone,
  bar,
  lit,
}: ReturnType<typeof sentimentOf>) {
  const { t } = useT("finance");
  return (
    <p className={cn("inline-flex items-center gap-2", tone)}>
      {/* 4px bars and gaps stay whole pixels at 125% and 150% display scaling */}
      <span aria-hidden className="flex items-center gap-1">
        {Array.from({ length: SENTIMENT_BARS }, (_, index) => (
          <span
            key={index}
            className={cn(
              "h-3.5 w-1 rounded-[1px]",
              index < lit ? bar : "bg-stone-200 dark:bg-stone-700"
            )}
          />
        ))}
      </span>
      {t(`sentiment.${label}`)}
    </p>
  );
}

function Section({
  title,
  meta,
  action,
  children,
}: {
  title: string;
  meta?: string;
  action?: ReactNode;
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
        {action}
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
  const { t, i18n } = useT("finance");
  const [region, setRegion] = useState<Region>("in");
  const markets = useMarkets();
  const movers = useMarketMovers(region);
  const summary = useMarketSummary(region);
  const { watchlist, pending, toggle } = useWatchlist(region);
  const [editing, setEditing] = useState(false);
  const regionInfo = REGIONS.find(({ key }) => key === region)!;

  const regionMarkets =
    markets.status === "ready" ? markets.data.regions[region] : null;
  const sentiment = regionMarkets ? sentimentOf(regionMarkets.assets) : null;
  const today = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: regionInfo.timeZone,
  });

  return (
    <div className={PAGE}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="sr-only">{t("markets")}</h1>
        <div role="tablist" aria-label={t("region")} className="flex gap-1.5">
          {REGIONS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={region === key}
              onClick={() => setRegion(key)}
              className={cn(
                "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors duration-150",
                region === key
                  ? "bg-brand-100 text-brand-700 dark:bg-brand-950/50 dark:text-brand-400"
                  : "text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              {t(label)}
            </button>
          ))}
        </div>

        <div className="space-y-0.5 text-right text-xs">
          {sentiment && <SentimentMeter {...sentiment} />}
          <p className="text-stone-500 dark:text-stone-400">
            {regionMarkets &&
              (regionMarkets.market_open
                ? `${t("open")} · `
                : `${t("closed")} · `)}
            {today}, {regionInfo.zone}
          </p>
        </div>
      </header>

      <div className={COLUMNS}>
        <div className="min-w-0 space-y-8">
          <Section title={t("topAssets")}>
            {markets.status === "failed" ? (
              <Unavailable>
                {t("unavailable.markets")}
              </Unavailable>
            ) : (
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                {regionMarkets
                  ? regionMarkets.assets.map((asset) => (
                      <AssetCard key={asset.symbol} asset={asset} />
                    ))
                  : Array.from({ length: 4 }, (_, index) => (
                      <Skeleton key={index} className="h-[8.5rem]" />
                    ))}
              </div>
            )}
          </Section>

          <Section
            title={t("summary")}
            meta={
              summary.status === "ready"
                ? t("updated", { ago: updatedAgo(summary.data.updated_at, i18n.resolvedLanguage ?? "en") })
                : undefined
            }
          >
            {summary.status === "ready" ? (
              <div className={CARD}>
                <MarketSummary summary={summary.data} />
              </div>
            ) : summary.status === "failed" ? (
              <Unavailable>
                {t("unavailable.summary")}
              </Unavailable>
            ) : (
              <Skeleton className="h-72" />
            )}
          </Section>

          <Section title={t("heatmap")}>
            {movers.status === "ready" ? (
              <div className={CARD}>
                <SectorHeatmap movers={movers.data} region={regionInfo} />
              </div>
            ) : movers.status === "failed" ? (
              <Unavailable>
                {t("unavailable.heatmap")}
              </Unavailable>
            ) : (
              <Skeleton className="h-[29rem]" />
            )}
          </Section>
        </div>

        <div className="min-w-0 space-y-8">
          <Section
            title={t(
              watchlist.status === "ready" && watchlist.data.quotes.length > 0
                ? "watchlist.title"
                : "watchlist.create"
            )}
            action={
              watchlist.status === "ready" && (
                <button
                  type="button"
                  aria-label={t("watchlist.edit")}
                  onClick={() => setEditing(true)}
                  className="focus-visible:ring-brand-500/60 -my-1 flex size-7 shrink-0 cursor-pointer items-center justify-center self-center rounded-md text-stone-500 outline-none transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:ring-2 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
                >
                  <SlidersHorizontal className="size-4" aria-hidden />
                </button>
              )
            }
          >
            {watchlist.status === "ready" ? (
              <div className={CARD}>
                <Watchlist
                  watchlist={watchlist.data}
                  pending={pending}
                  onToggle={toggle}
                />
                {editing && (
                  <WatchlistDialog
                    open
                    onOpenChange={setEditing}
                    watchlist={watchlist.data}
                    pending={pending}
                    onToggle={toggle}
                  />
                )}
              </div>
            ) : watchlist.status === "failed" ? (
              <Unavailable>{t("unavailable.watchlist")}</Unavailable>
            ) : (
              <Skeleton className="h-64" />
            )}
          </Section>

          <Section title={t("movers")}>
            {movers.status === "ready" ? (
              <div className={CARD}>
                <MoversTabs movers={movers.data} />
              </div>
            ) : movers.status === "failed" ? (
              <Unavailable>
                {t("unavailable.movers")}
              </Unavailable>
            ) : (
              <Skeleton className="h-80" />
            )}
          </Section>

          <Section title={t("crypto")}>
            {markets.status === "ready" ? (
              <div className={CARD}>
                <QuoteList quotes={markets.data.crypto} />
              </div>
            ) : markets.status === "failed" ? (
              <Unavailable>
                {t("unavailable.crypto")}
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
