import type { Quote } from "@/features/finance/types/markets.types";

export function formatPrice({ price, currency }: Quote) {
  return price.toLocaleString("en-IN", {
    style: currency ? "currency" : "decimal",
    currency: currency ?? undefined,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatSigned(value: number, suffix = "") {
  return `${value > 0 ? "+" : ""}${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}${suffix}`;
}

export function changeTone(value: number) {
  return value < 0 ? "text-red-500" : "text-emerald-600 dark:text-emerald-500";
}

export function tickerLabel(symbol: string) {
  if (symbol.endsWith(".NS"))
    return { ticker: symbol.slice(0, -3), market: "NSE" };
  if (symbol.endsWith(".BO"))
    return { ticker: symbol.slice(0, -3), market: "BSE" };
  if (symbol.endsWith("-USD"))
    return { ticker: symbol.replace("-", ""), market: "Crypto" };
  return { ticker: symbol, market: "US" };
}

export function updatedAgo(iso: string, lng: string) {
  return new Intl.RelativeTimeFormat(lng, { numeric: "auto" }).format(
    Math.round((new Date(iso).getTime() - Date.now()) / 60_000),
    "minute"
  );
}
