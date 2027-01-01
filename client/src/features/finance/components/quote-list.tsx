import type { ReactNode } from "react";
import Image from "next/image";

import type { Quote } from "@/features/finance/types/markets.types";
import {
  changeTone,
  formatPrice,
  formatSigned,
  tickerLabel,
} from "@/features/finance/utils/format";

export default function QuoteList({
  quotes,
  action,
}: {
  quotes: Quote[];
  action?: (quote: Quote) => ReactNode;
}) {
  return (
    <ul className="divide-y divide-stone-200 dark:divide-stone-700/50">
      {quotes.map((quote) => {
        const { ticker, market } = tickerLabel(quote.symbol);
        return (
          <li key={quote.symbol} className="flex items-center gap-3 px-4 py-3">
            {quote.logo ? (
              <Image
                src={quote.logo}
                alt=""
                width={36}
                height={36}
                unoptimized
                className="size-9 shrink-0 rounded-lg"
              />
            ) : (
              <span
                aria-hidden
                className="size-9 bg-brand-50 text-brand-600 dark:bg-brand-950/50 dark:text-brand-400 flex shrink-0 items-center justify-center rounded-lg text-sm font-medium"
              >
                {quote.name[0]}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-stone-900 dark:text-stone-100">
                {quote.name}
              </p>
              <p className="truncate font-mono text-xs text-stone-500 dark:text-stone-400">
                {ticker} · {market}
              </p>
            </div>
            <div className="text-right text-sm tabular-nums">
              <p className="text-stone-900 dark:text-stone-100">
                {formatPrice(quote)}
              </p>
              <p className={changeTone(quote.change)}>
                {formatSigned(quote.change_percent, "%")}
              </p>
            </div>
            {action?.(quote)}
          </li>
        );
      })}
    </ul>
  );
}
