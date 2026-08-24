export type SourceKind = 'eu-bandi' | 'projects';

export type SourceDefinition = {
  id: string;
  organization: string;
  kind: SourceKind;
  listingUrl: string;
  sourceLabel: string;
  maxListingPages: number;
};

export type DiscoveredItem = {
  sourceId: string;
  sourceKind: SourceKind;
  listingUrl: string;
  title: string;
  url: string;
  listingText?: string;
};

export type OpportunityStatus = 'active' | 'expired';

export type ParsedOpportunity = {
  title: string;
  description: string;
  category: string;
  amount: string;
  deadlineLabel: string;
  deadlineValue: string;
  deadlineAt: Date | null;
  publishedAt: Date | null;
  promoter: string;
  status: OpportunityStatus;
  relevant: boolean;
  relevanceReason: string;
};

export type StoredOpportunity = {
  id: number;
  canonicalId: string;
  sourceId: string;
  sourceKind: SourceKind;
  source: string;
  sourceUrl: string;
  listingUrl: string;
  title: string;
  description: string;
  category: string;
  amount: string;
  deadline: string;
  deadlineValue: string;
  status: OpportunityStatus;
  promoter: string;
  dedupeKey: string;
  contentHash: string;
};
