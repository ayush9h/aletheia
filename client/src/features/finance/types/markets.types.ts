export interface Quote {
  symbol: string;
  name: string;
  currency: string | null;
  price: number;
  change: number;
  change_percent: number;
}

export interface Asset extends Quote {
  points: number[];
}

export interface Stock extends Quote {
  market_cap: number;
}

export interface Markets {
  market_open: boolean;
  updated_at: string;
  assets: Asset[];
  watchlist: Quote[];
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
