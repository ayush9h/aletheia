"use client";

import { Star } from "lucide-react";
import { useT } from "next-i18next/client";

import QuoteList from "@/features/finance/components/quote-list";
import type { Watchlist as WatchlistData } from "@/features/finance/types/markets.types";
import { cn } from "@/lib/utils";

const MIN_ROWS = 4;

export default function Watchlist({
  watchlist: { quotes, suggestions },
  pending,
  onToggle,
}: {
  watchlist: WatchlistData;
  pending: string | null;
  onToggle: (symbol: string) => void;
}) {
  const { t } = useT("finance");
  const watched = new Set(quotes.map(({ symbol }) => symbol));
  // Suggestions fill the list until the user has enough of their own
  const fillers = suggestions
    .filter(({ symbol }) => !watched.has(symbol))
    .slice(0, Math.max(0, MIN_ROWS - quotes.length));

  return (
    <div className="max-h-[28rem] overflow-y-auto">
      <QuoteList
        quotes={[...quotes, ...fillers]}
        action={({ symbol, name }) => (
          <button
            type="button"
            aria-pressed={watched.has(symbol)}
            aria-label={t("watchlist.star", { name })}
            disabled={pending !== null}
            onClick={() => onToggle(symbol)}
            className="focus-visible:ring-brand-500/60 -mr-1.5 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-stone-400 outline-none transition-colors hover:bg-stone-100 hover:text-stone-700 focus-visible:ring-2 disabled:cursor-default dark:text-stone-500 dark:hover:bg-stone-800 dark:hover:text-stone-200"
          >
            <Star
              aria-hidden
              className={cn(
                "size-4",
                watched.has(symbol) && "fill-amber-400 text-amber-400",
                pending === symbol && "animate-pulse"
              )}
            />
          </button>
        )}
      />
    </div>
  );
}
