import { DollarSignIcon, IndianRupeeIcon } from "lucide-react";

export const REGIONS = [
  {
    key: "in",
    label: "India Markets",
    icon: IndianRupeeIcon,
    exchange: "NSE",
    timeZone: "Asia/Kolkata",
    zone: "IST",
  },
  {
    key: "us",
    label: "US Markets",
    icon: DollarSignIcon,
    exchange: "US",
    timeZone: "America/New_York",
    zone: "ET",
  },
] as const;

export type RegionInfo = (typeof REGIONS)[number];
