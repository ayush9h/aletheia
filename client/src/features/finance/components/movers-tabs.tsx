"use client";

import { useState } from "react";

import QuoteList from "@/features/finance/components/quote-list";
import type { Movers } from "@/features/finance/types/markets.types";

const TABS = [
  { key: "gainers", label: "Gainers" },
  { key: "losers", label: "Losers" },
  { key: "active", label: "Active" },
] as const;

export default function MoversTabs({ movers }: { movers: Movers }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("gainers");

  return (
    <>
      <div
        role="tablist"
        aria-label="Market movers"
        className="flex gap-1.5 px-3 pt-3 pb-1"
      >
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`h-7 shrink-0 cursor-pointer rounded-full px-3 text-xs font-medium transition-colors duration-150 ${
              tab === key
                ? "bg-brand-100 text-brand-700 dark:bg-brand-950/50 dark:text-brand-400"
                : "text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        <QuoteList quotes={movers[tab]} />
      </div>
    </>
  );
}
