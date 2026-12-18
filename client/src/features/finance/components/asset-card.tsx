"use client";

import { memo } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import {
  Area,
  AreaChart,
  ReferenceLine,
  ResponsiveContainer,
  YAxis,
} from "recharts";

import type { Asset } from "@/features/finance/types/markets.types";
import {
  changeTone,
  formatPrice,
  formatSigned,
} from "@/features/finance/utils/format";
import { cn } from "@/lib/utils";

const CHART_MARGIN = { top: 4, right: 0, bottom: 0, left: 0 };

function AssetCard({ asset }: { asset: Asset }) {
  const previousClose = asset.price - asset.change;
  const data = asset.points.map((value) => ({ value }));
  const gradientId = `spark-${asset.symbol.replace(/\W/g, "")}`;
  const Arrow = asset.change < 0 ? ArrowDownRight : ArrowUpRight;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-700/50 dark:bg-stone-800/30">
      <div className="space-y-1 px-4 pt-3.5">
        <div className="flex items-center justify-between gap-2">
          {/* Asset Name */}
          <h3 className="truncate text-sm font-medium text-stone-900 dark:text-stone-100">
            {asset.name}
          </h3>

          {/* Gain / Loss percent change for asset */}
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-0.5 text-sm tabular-nums",
              changeTone(asset.change)
            )}
          >
            <Arrow className="size-3.5" aria-hidden />
            {Math.abs(asset.change_percent).toFixed(2)}%
          </span>
        </div>

        {/* Asset Price and percentage change */}
        <div className="flex items-center justify-between gap-2 text-xs tabular-nums text-stone-500 dark:text-stone-400">
          <span>{formatPrice(asset)}</span>
          <span>{formatSigned(asset.change)}</span>
        </div>
      </div>

      {/* Financial Chart */}
      <div className={cn("mt-3 h-16", changeTone(asset.change))} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={CHART_MARGIN}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="currentColor" stopOpacity={0.25} />
                <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
              </linearGradient>
            </defs>
            <YAxis
              hide
              domain={[
                (min: number) => Math.min(min, previousClose),
                (max: number) => Math.max(max, previousClose),
              ]}
            />
            <ReferenceLine
              y={previousClose}
              stroke="currentColor"
              strokeOpacity={0.5}
              strokeDasharray="2 3"
            />
            <Area
              dataKey="value"
              type="monotone"
              stroke="currentColor"
              strokeWidth={1.5}
              fill={`url(#${gradientId})`}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </article>
  );
}

export default memo(AssetCard);
