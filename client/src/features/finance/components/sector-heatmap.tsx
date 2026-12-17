import AppTooltip from "@/components/ui/app-tooltip";
import type { Movers } from "@/features/finance/types/markets.types";
import { formatSigned, tickerLabel } from "@/features/finance/utils/format";
import { cn } from "@/lib/utils";

const SCALE = [
  { upTo: -2, className: "bg-red-700" },
  { upTo: -1, className: "bg-red-600" },
  { upTo: -0.25, className: "bg-red-500/80" },
  { upTo: 0.25, className: "bg-stone-500" },
  { upTo: 1, className: "bg-emerald-600/80" },
  { upTo: 2, className: "bg-emerald-600" },
  { upTo: Infinity, className: "bg-emerald-700" },
];

function tone(changePercent: number) {
  return SCALE.find((step) => changePercent <= step.upTo)!.className;
}

export default function SectorHeatmap({ movers }: { movers: Movers }) {
  const sectors = movers.heatmap
    .map((entry) => ({
      ...entry,
      total: entry.stocks.reduce((sum, stock) => sum + stock.market_cap, 0),
    }))
    .filter((entry) => entry.total > 0)
    .sort((a, b) => b.total - a.total);
  const updated = new Date(movers.updated_at).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });

  return (
    <>
      <div className="overflow-x-auto">
        <div className="flex h-[26rem] min-w-[44rem] gap-px bg-stone-200 dark:bg-stone-700/50">
          {sectors.map((entry) => (
            <div
              key={entry.sector}
              style={{ flexGrow: entry.total }}
              className="flex min-w-0 basis-0 flex-col bg-white dark:bg-stone-900"
            >
              <AppTooltip label={entry.sector}>
                <p className="truncate px-1.5 py-1 text-[11px] font-medium text-stone-700 dark:text-stone-300">
                  {entry.sector}
                </p>
              </AppTooltip>
              <div className="flex min-h-0 flex-1 flex-col gap-px">
                {entry.stocks.map((stock) => (
                  <AppTooltip
                    key={stock.symbol}
                    label={`${stock.name} � ${formatSigned(
                      stock.change_percent,
                      "%"
                    )}`}
                  >
                    <div
                      style={{ flexGrow: stock.market_cap }}
                      className={cn(
                        "min-h-0 basis-0 overflow-hidden px-1.5 py-1 text-[11px] leading-tight text-white",
                        tone(stock.change_percent)
                      )}
                    >
                      <p className="truncate font-medium">
                        {tickerLabel(stock.symbol).ticker}
                      </p>
                      <p className="truncate tabular-nums opacity-90">
                        {formatSigned(stock.change_percent, "%")}
                      </p>
                    </div>
                  </AppTooltip>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 px-4 py-3 text-xs text-stone-500 dark:border-stone-700/50 dark:text-stone-400">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          −3%
          {SCALE.map((step) => (
            <span
              key={step.upTo}
              aria-hidden
              className={cn("size-2.5 rounded-sm", step.className)}
            />
          ))}
          +3%
        </span>
        <span>Top NSE stocks by market cap · {updated} IST</span>
      </div>
    </>
  );
}
