import { DollarSignIcon, IndianRupeeIcon } from "lucide-react";

export const REGIONS = [
  {
    key: "in",
    // i18n key in the finance namespace
    label: "regions.in",
    icon: IndianRupeeIcon,
    exchange: "NSE",
    timeZone: "Asia/Kolkata",
    zone: "IST",
  },
  {
    key: "us",
    label: "regions.us",
    icon: DollarSignIcon,
    exchange: "US",
    timeZone: "America/New_York",
    zone: "ET",
  },
] as const;

export type RegionInfo = (typeof REGIONS)[number];
