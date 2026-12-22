export type FlagStatus = 'pending' | 'confirmed' | 'dismissed';
export type FlagDecision = 'confirm' | 'dismiss';

export interface RelatedTrade {
  id: string;
  buyer: string;
  seller: string;
  keyId: string;
  amount: number;
  timestamp: string;
}

export interface TradeFlag {
  id: string;
  rule: string;
  score: number; // 0-100
  status: FlagStatus;
  buyerWallet: string;
  sellerWallet: string;
  keyId: string;
  keyName?: string;
  amount: number;
  createdAt: string;
  fundingSource?: { address: string; label?: string } | null;
  relatedTrades: RelatedTrade[];
  reviewNote?: string | null;
}

export interface TradeFlagFilters {
  rule?: string;
  minScore?: number;
  maxScore?: number;
  from?: string;
  to?: string;
}

export interface TradeFlagPage {
  items: TradeFlag[];
  nextCursor: string | null;
}
