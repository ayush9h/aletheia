import AppTooltip from "@/components/ui/app-tooltip";
import type { RegionInfo } from "@/features/finance/constants/regions";
import type { Movers, Stock } from "@/features/finance/types/markets.types";
import {
  changeTone,
  formatSigned,
  tickerLabel,
} from "@/features/finance/utils/format";
import { squarify, type Rect } from "@/features/finance/utils/treemap";
import { cn } from "@/lib/utils";

const WIDTH = 16;
const HEIGHT = 9;

const SCALE = [
  { upTo: -2, className: "bg-red-700" },
  { upTo: -1, className: "bg-red-600" },
  { upTo: -0.25, className: "bg-red-500/80" },
  { upTo: 0.25, className: "bg-stone-400 dark:bg-stone-600" },
  { upTo: 1, className: "bg-emerald-600/80" },
  { upTo: 2, className: "bg-emerald-600" },
  { upTo: Infinity, className: "bg-emerald-700" },
];

function tone(changePercent: number) {
  return SCALE.find((step) => changePercent <= step.upTo)!.className;
}

function placement({ x, y, width, height }: Rect, bounds: Rect) {
  return {
    left: `${(x / bounds.width) * 100}%`,
    top: `${(y / bounds.height) * 100}%`,
    width: `${(width / bounds.width) * 100}%`,
    height: `${(height / bounds.height) * 100}%`,
  };
}

function weightedChange(stocks: Stock[]) {
  const total = stocks.reduce((sum, stock) => sum + stock.market_cap, 0);
  return (
    stocks.reduce(
      (sum, stock) => sum + stock.market_cap * stock.change_percent,
      0
    ) / total
  );
}

export default function SectorHeatmap({
  movers,
  region,
}: {
  movers: Movers;
  region: RegionInfo;
}) {
  const bounds = { x: 0, y: 0, width: WIDTH, height: HEIGHT };
  const sectors = squarify(
    movers.heatmap,
    (entry) => entry.stocks.reduce((sum, stock) => sum + stock.market_cap, 0),
    bounds
  );
  const updated = new Date(movers.updated_at).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: region.timeZone,
  });

  return (
    <>
      <div className="overflow-x-auto p-1.5">
        <div className="relative aspect-[16/9] min-w-[40rem]">
          {sectors.map((sector) => {
            const area = {
              x: 0,
              y: 0,
              width: sector.width,
              height: sector.height,
            };
            const change = weightedChange(sector.item.stocks);
            return (
              <div
                key={sector.item.sector}
                style={placement(sector, bounds)}
                className="absolute p-0.5"
              >
                <div className="flex h-full flex-col overflow-hidden rounded-lg ">
                  <div className="flex shrink-0 items-baseline justify-between gap-2 px-2 py-1 text-[11px]">
                    <span className="truncate font-medium text-stone-700 dark:text-stone-200">
                      {sector.item.sector}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 tabular-nums",
                        changeTone(change)
                      )}
                    >
                      {formatSigned(change, "%")}
                    </span>
                  </div>
                  <div className="relative mx-1 mb-1 flex-1">
                    {squarify(
                      sector.item.stocks,
                      (stock) => stock.market_cap,
                      area
                    ).map((cell) => (
                      <AppTooltip
                        key={cell.item.symbol}
                        label={`${cell.item.name} · ${formatSigned(
                          cell.item.change_percent,
                          "%"
                        )}`}
                      >
                        <div
                          style={placement(cell, area)}
                          className="absolute p-px"
                        >
                          <div
                            className={cn(
                              "@container flex h-full flex-col items-center justify-center overflow-hidden rounded-[4px] px-1 text-center leading-tight text-white",
                              tone(cell.item.change_percent)
                            )}
                          >
                            <span className="@min-[2.75rem]:block hidden max-w-full truncate text-[11px] font-semibold">
                              {tickerLabel(cell.item.symbol).ticker}
                            </span>
                            <span className="@min-[3.5rem]:block hidden text-[10px] tabular-nums opacity-90">
                              {formatSigned(cell.item.change_percent, "%")}
                            </span>
                          </div>
                        </div>
                      </AppTooltip>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 px-4 py-3 text-xs text-stone-500 dark:border-stone-700/50 dark:text-stone-400">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          -3%
          {SCALE.map((step) => (
            <span
              key={step.upTo}
              aria-hidden
              className={cn("size-2.5 rounded-sm", step.className)}
            />
          ))}
          +3%
        </span>
        <span>
          Top {region.exchange} stocks by market cap · {updated} {region.zone}
        </span>
      </div>
    </>
  );
}
