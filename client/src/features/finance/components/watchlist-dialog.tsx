"use client";

import { useEffect, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { Command } from "cmdk";
import { Star } from "lucide-react";
import { useT } from "next-i18next/client";

import { searchMarkets } from "@/features/finance/api/markets";
import type {
  SearchResult,
  Watchlist,
} from "@/features/finance/types/markets.types";
import { tickerLabel } from "@/features/finance/utils/format";
import { cn } from "@/lib/utils";

const SEARCH_DELAY_MS = 50;

export default function WatchlistDialog({
  open,
  onOpenChange,
  watchlist: { quotes, suggestions },
  pending,
  onToggle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  watchlist: Watchlist;
  pending: string | null;
  onToggle: (symbol: string) => void;
}) {
  const { t } = useT("finance");
  const [input, setInput] = useState("");
  const [results, setResults] = useState<SearchResult[] | "loading" | "failed">(
    "loading"
  );
  const query = input.trim();
  const watched = new Set(quotes.map(({ symbol }) => symbol));

  useEffect(() => {
    if (!query) return setResults("loading");
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchMarkets(query, controller.signal)
        .then((found) => !controller.signal.aborted && setResults(found))
        .catch(() => !controller.signal.aborted && setResults("failed"));
    }, SEARCH_DELAY_MS);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query]);

  const shown = query
    ? results
    : [...quotes, ...suggestions.filter(({ symbol }) => !watched.has(symbol))];

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label={t("watchlist.edit")}
      shouldFilter={false}
      loop
      overlayClassName="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
      contentClassName="fixed left-1/2 top-[20%] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl shadow-stone-900/10 dark:border-stone-700/60 dark:bg-stone-900 dark:shadow-black/50"
      className="font-paragraph"
    >
      <DialogPrimitive.Title className="sr-only">
        {t("watchlist.edit")}
      </DialogPrimitive.Title>

      <div className="flex items-center gap-3 border-b border-stone-200 px-4 dark:border-stone-700/60">
        <MagnifyingGlassIcon
          aria-hidden
          className="size-4 shrink-0 text-stone-400 dark:text-stone-500"
        />
        <Command.Input
          autoFocus
          maxLength={50}
          value={input}
          onValueChange={setInput}
          placeholder={t("watchlist.placeholder")}
          className="h-14 w-full bg-transparent text-[15px] text-stone-900 outline-none placeholder:text-stone-400 dark:text-stone-100 dark:placeholder:text-stone-500"
        />
      </div>

      <Command.List className="max-h-[22rem] overflow-y-auto p-1.5">
        {typeof shown === "string" || shown.length === 0 ? (
          <p
            role="status"
            className="px-6 py-10 text-center text-sm text-stone-500 dark:text-stone-400"
          >
            {shown === "loading"
              ? t("watchlist.searching")
              : shown === "failed"
              ? t("watchlist.searchFailed")
              : t("watchlist.empty")}
          </p>
        ) : (
          shown.map(({ symbol, name }) => {
            const { ticker, market } = tickerLabel(symbol);
            return (
              <Command.Item
                key={symbol}
                value={symbol}
                aria-checked={watched.has(symbol)}
                onSelect={() => onToggle(symbol)}
                className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2.5 text-sm outline-none transition-colors data-[selected=true]:bg-stone-100 dark:data-[selected=true]:bg-stone-800"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-stone-900 dark:text-stone-100">
                    {name}
                  </span>
                  <span className="block truncate font-mono text-xs text-stone-500 dark:text-stone-400">
                    {ticker} · {market}
                  </span>
                </span>
                <Star
                  aria-hidden
                  className={cn(
                    "size-4 shrink-0 text-stone-400 dark:text-stone-500",
                    watched.has(symbol) && "fill-amber-400 text-amber-400 dark:text-amber-400",
                    pending === symbol && "animate-pulse"
                  )}
                />
              </Command.Item>
            );
          })
        )}
      </Command.List>
    </Command.Dialog>
  );
}
