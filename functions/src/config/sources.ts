import type { SourceDefinition } from '../types.js';

export const CONFINDUSTRIA_SOURCES: readonly SourceDefinition[] = [
  {
    id: 'confindustria-national-eu',
    organization: 'Confindustria',
    kind: 'eu-bandi',
    listingUrl: 'https://www.confindustria.it/bandi-e-programmi-eu/',
    sourceLabel: 'Confindustria nazionale · Bandi EU',
    maxListingPages: 1,
  },
  {
    id: 'confindustria-national-projects',
    organization: 'Confindustria',
    kind: 'projects',
    listingUrl: 'https://www.confindustria.it/progetti/',
    sourceLabel: 'Confindustria nazionale · Progetti',
    maxListingPages: 6,
  },
] as const;
