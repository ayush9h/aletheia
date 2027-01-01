export interface Quote {
  symbol: string;
  name: string;
  currency: string | null;
  logo: string | null;
  price: number;
  change: number;
  change_percent: number;
}

export type SearchResult = Pick<Quote, "symbol" | "name">;

export interface Watchlist {
  quotes: Quote[];
  suggestions: Quote[];
}

export interface Asset extends Quote {
  points: number[];
}

export interface Stock extends Quote {
  market_cap: number;
}

export type Region = "in" | "us";

export interface RegionMarkets {
  market_open: boolean;
  assets: Asset[];
}

export interface Markets {
  updated_at: string;
  regions: Record<Region, RegionMarkets>;
  crypto: Quote[];
}

export interface SectorStocks {
  sector: string;
  stocks: Stock[];
}

export interface Movers {
  updated_at: string;
  heatmap: SectorStocks[];
  gainers: Stock[];
  losers: Stock[];
  active: Stock[];
}

export interface Headline {
  title: string;
  snippet: string;
  url: string;
}

export interface MarketSummary {
  updated_at: string;
  headlines: Headline[];
}
