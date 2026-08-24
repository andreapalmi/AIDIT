export type BandoStatus = 'active' | 'expired';

export type BandoVerificationState =
  | 'open'
  | 'upcoming'
  | 'unknown';

export type BandoSourceLinkAccess =
  | 'public-detail'
  | 'reserved-detail'
  | 'public-listing';

export type Bando = {
  id: number;
  status: BandoStatus;
  verificationState: BandoVerificationState;
  verificationLabel: string;
  reviewRequired: boolean;
  category: string;
  isNew: boolean;
  title: string;
  amount: string;
  deadline: string;
  deadlineValue: string;
  source: string;
  description: string;
  sourceUrl?: string;
  sourceLinkAccess?: BandoSourceLinkAccess;
  evidenceUrl?: string;
  canonicalId?: string;
  origin?: 'demo' | 'remote';
  matchScore?: number | null;
};

/*
 * La modalità demo dei bandi è disattivata.
 * Manteniamo questi export vuoti solo per compatibilità con eventuale
 * codice storico, ma nessun bando simulato può più entrare nel catalogo.
 */
export const initialBandi: Bando[] = [];

export const simulatedBandi: Omit<
  Bando,
  'id' | 'status' | 'isNew'
>[] = [];