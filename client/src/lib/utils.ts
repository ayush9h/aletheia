import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Token caps reset every Monday 00:00 UTC (matches the server's period)
export function getWeeklyResetDate() {
  const now = new Date();
  const daysToMonday = 7 - ((now.getUTCDay() + 6) % 7);
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysToMonday)
  );
}
