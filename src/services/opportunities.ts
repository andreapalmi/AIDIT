import {
  collection,
  onSnapshot,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';

import type {
  Bando,
  BandoSourceLinkAccess,
  BandoVerificationState,
} from '@/data/demo-bandi';

import { db } from '@/lib/firebase';

const DEADLINE_NONE = '9999-12-28';
const DEADLINE_UNTIL_FUNDS = '9999-12-29';
const DEADLINE_NOT_PUBLISHED = '9999-12-30';
const DEADLINE_UNKNOWN = '9999-12-31';

const AIDIT_LINK_METADATA_PREFIX = '[[AIDIT_LINK_METADATA:';
const AIDIT_LINK_METADATA_SUFFIX = ']]';

function normalizeUtilityText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('it-IT')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function cleanOptionalString(value: unknown) {
  if (typeof value !== 'string') {
    return null;
  }

  const cleaned = value.trim();

  return cleaned || null;
}

function isPlaceholderText(value: string | null) {
  if (!value) {
    return true;
  }

  const normalized = normalizeUtilityText(value);

  return [
    'da verificare',
    'scadenza da verificare',
    'data da verificare',
    'importo da verificare',
    'forma di aiuto da verificare',
    'beneficiari da verificare',
    'target da verificare',
    'territorio da verificare',
    'categoria da verificare',
    'ente da verificare',
    'promotore da verificare',
    'non disponibile',
    'non indicato',
    'non indicata',
    'n d',
    'nd',
    'n a',
    'na',
  ].includes(normalized);
}

function firstMeaningfulString(...values: unknown[]) {
  for (const value of values) {
    const cleaned = cleanOptionalString(value);

    if (cleaned && !isPlaceholderText(cleaned)) {
      return cleaned;
    }
  }

  return null;
}

function extractEvidenceUrl(value: string) {
  const match = value.match(
    /Fonte verificata:\s*(https?:\/\/\S+?)(?:\s+[—-]\s+|$)/i,
  );

  return match?.[1]?.replace(/[),.;]+$/, '') ?? null;
}

function stripEvidenceSourcePrefix(value: string) {
  return value
    .replace(
      /Fonte verificata:\s*https?:\/\/\S+?\s+[—-]\s+/gi,
      '',
    )
    .trim();
}

function isBandoSourceLinkAccess(
  value: unknown,
): value is BandoSourceLinkAccess {
  return (
    value === 'public-detail' ||
    value === 'reserved-detail' ||
    value === 'public-listing'
  );
}

function resolveVerificationState(
  data: DocumentData,
): BandoVerificationState {
  if (
    data.verificationState === 'open' ||
    data.verificationState === 'upcoming' ||
    data.verificationState === 'unknown'
  ) {
    return data.verificationState;
  }

  if (data.aiStatus === 'OPEN') {
    return 'open';
  }

  if (data.aiStatus === 'UPCOMING') {
    return 'upcoming';
  }

  return 'unknown';
}

function verificationLabelFor(
  state: BandoVerificationState,
  storedLabel: unknown,
) {
  const cleaned = cleanOptionalString(
    storedLabel,
  );

  if (cleaned) {
    return cleaned;
  }

  if (state === 'open') {
    return 'Aperto';
  }

  if (state === 'upcoming') {
    return 'In apertura';
  }

  return 'Da verificare';
}

function readAiditLinkMetadata(value: unknown) {
  if (typeof value !== 'string') {
    return {
      cleanEvidence: null,
      linkAccess: null as BandoSourceLinkAccess | null,
      evidenceUrl: null,
    };
  }

  const markerIndex = value.lastIndexOf(
    AIDIT_LINK_METADATA_PREFIX,
  );

  if (markerIndex < 0) {
    return {
      cleanEvidence:
        stripEvidenceSourcePrefix(value) || null,

      linkAccess:
        null as BandoSourceLinkAccess | null,

      evidenceUrl:
        extractEvidenceUrl(value),
    };
  }

  const markerEnd = value.indexOf(
    AIDIT_LINK_METADATA_SUFFIX,
    markerIndex,
  );

  const evidenceBeforeMarker = value
    .slice(0, markerIndex)
    .trim();

  const cleanEvidence =
    stripEvidenceSourcePrefix(evidenceBeforeMarker) || null;

  const inlineEvidenceUrl =
    extractEvidenceUrl(evidenceBeforeMarker);

  if (markerEnd < 0) {
    return {
      cleanEvidence,

      linkAccess:
        null as BandoSourceLinkAccess | null,

      evidenceUrl:
        inlineEvidenceUrl,
    };
  }

  const rawJson = value.slice(
    markerIndex + AIDIT_LINK_METADATA_PREFIX.length,
    markerEnd,
  );

  try {
    const parsed = JSON.parse(rawJson) as {
      linkAccess?: unknown;
      evidenceUrl?: unknown;
    };

    return {
      cleanEvidence,

      linkAccess:
        isBandoSourceLinkAccess(parsed.linkAccess)
          ? parsed.linkAccess
          : null,

      evidenceUrl:
        cleanOptionalString(parsed.evidenceUrl) ??
        inlineEvidenceUrl,
    };
  } catch {
    return {
      cleanEvidence,

      linkAccess:
        null as BandoSourceLinkAccess | null,

      evidenceUrl:
        inlineEvidenceUrl,
    };
  }
}

function resolveSourceLinkAccess(
  data: DocumentData,
  sourceUrl: string | null,
  cleanEvidence: string | null,
  metadataLinkAccess: BandoSourceLinkAccess | null,
): BandoSourceLinkAccess {
  if (isBandoSourceLinkAccess(data.linkAccess)) {
    return data.linkAccess;
  }

  if (metadataLinkAccess) {
    return metadataLinkAccess;
  }

  const signal = normalizeUtilityText(
    [
      sourceUrl,
      cleanEvidence,
      data.description,
    ]
      .filter(
        (value): value is string =>
          typeof value === 'string',
      )
      .join(' '),
  );

  const reserved = [
    'area riservata',
    'area associati',
    'accesso riservato',
    'autenticazione',
    'effettua il login',
    'login richiesto',
    'richiede login',
    'richiede autenticazione',
    'riservato agli associati',
    'contenuto riservato',
    'dettaglio riservato',
  ].some((marker) => signal.includes(marker));

  if (reserved) {
    return 'reserved-detail';
  }

  const listing =
    data.detailUrlQuality === 'listing' ||
    [
      'il listing',
      'dal listing',
      'nel listing',
      'pagina generica',
      'dettaglio non recuperato',
      'dettaglio non e stato recuperato',
      'dettaglio non raggiungibile',
      'dettaglio non e raggiungibile',
      'reindirizza alla home',
      'pagina di elenco',
      'elenco pubblico',
    ].some((marker) => signal.includes(marker));

  return listing
    ? 'public-listing'
    : 'public-detail';
}

function sameUrl(
  first: string | null,
  second: string | null,
) {
  if (!first || !second) {
    return false;
  }

  return (
    first.replace(/\/+$/, '') ===
    second.replace(/\/+$/, '')
  );
}

function contextText(data: DocumentData) {
  return [
    data.title,
    data.description,
    data.evidence,
    data.purpose,
    data.aidForm,
    data.amount,
    data.deadline,
    data.openDate,
    data.opportunityStatus,
    data.v2Status,
    data.sourceName,
    data.source,
  ]
    .filter(
      (value): value is string =>
        typeof value === 'string',
    )
    .join('\n');
}

function extractDescriptionFact(
  description: string,
  label: string,
) {
  const normalizedLabel =
    normalizeUtilityText(label);

  for (const line of description.split('\n')) {
    const separatorIndex = line.indexOf(':');

    if (separatorIndex < 0) {
      continue;
    }

    const currentLabel = normalizeUtilityText(
      line.slice(0, separatorIndex),
    );

    if (currentLabel !== normalizedLabel) {
      continue;
    }

    return (
      line
        .slice(separatorIndex + 1)
        .trim() || null
    );
  }

  return null;
}

function isLegacyUtilityOpportunity(
  data: DocumentData,
) {
  if (
    data.sourceId !==
    'confindustria-national-projects'
  ) {
    return false;
  }

  const title =
    typeof data.title === 'string'
      ? normalizeUtilityText(data.title)
      : '';

  const sourceUrl =
    typeof data.sourceUrl === 'string'
      ? data.sourceUrl.toLocaleLowerCase('it-IT')
      : '';

  const navigationTitle =
    title === 'archivio progetti' ||
    title === 'progetti in corso' ||
    (
      title.includes('progetti in corso') &&
      title.includes('archivio progetti')
    );

  const navigationUrl =
    /\/progetti\/?(?:[?#].*)?$/.test(sourceUrl) ||
    sourceUrl.includes('/progetti/filter/') ||
    /\/progetti\/(?:archivio|archive)(?:-|\/)/.test(
      sourceUrl,
    );

  return navigationTitle || navigationUrl;
}

function isDemoOpportunity(data: DocumentData) {
  if (
    data.demo === true ||
    data.isDemo === true ||
    data.origin === 'demo'
  ) {
    return true;
  }

  const source = firstMeaningfulString(
    data.source,
    data.sourceName,
  );

  if (!source) {
    return false;
  }

  const normalized = normalizeUtilityText(source);

  return (
    normalized.endsWith(' demo') ||
    normalized.includes(' modalita demo')
  );
}

function resolveAmountDisplay(
  data: DocumentData,
  description: string,
) {
  const rawAmount =
    cleanOptionalString(data.amount);

  if (
    rawAmount &&
    !isPlaceholderText(rawAmount)
  ) {
    return rawAmount;
  }

  const directAidForm =
    firstMeaningfulString(data.aidForm);

  if (directAidForm) {
    return directAidForm;
  }

  const descriptionAidForm =
    extractDescriptionFact(
      description,
      'Forma di aiuto',
    );

  if (
    descriptionAidForm &&
    !isPlaceholderText(descriptionAidForm)
  ) {
    return descriptionAidForm;
  }

  const normalizedContext =
    normalizeUtilityText(contextText(data));

  const variableAmount =
    normalizedContext.includes('importo variabile') ||
    normalizedContext.includes('incentivo variabile') ||
    normalizedContext.includes(
      'calcolato secondo tecnologia',
    ) ||
    normalizedContext.includes(
      'calcolato in base alla tecnologia',
    ) ||
    normalizedContext.includes(
      'calcolato in base all intervento',
    ) ||
    normalizedContext.includes(
      'dipende dall intervento',
    );

  if (variableAmount) {
    return 'Importo variabile';
  }

  const notPublishedYet =
    normalizedContext.includes(
      'importo non ancora pubblicato',
    ) ||
    normalizedContext.includes(
      'dettagli economici non ancora pubblicati',
    ) ||
    normalizedContext.includes(
      'successivo provvedimento',
    );

  return notPublishedYet
    ? 'Importo non ancora pubblicato'
    : 'Da verificare';
}

function hasConcreteDeadlineValue(
  value: string | null,
) {
  return Boolean(
    value &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    value < '9000-01-01',
  );
}

function resolveDeadlineDisplay(
  data: DocumentData,
) {
  const rawDeadline =
    cleanOptionalString(data.deadline);

  const rawDeadlineValue =
    cleanOptionalString(data.deadlineValue);

  if (
    rawDeadline &&
    !isPlaceholderText(rawDeadline) &&
    hasConcreteDeadlineValue(rawDeadlineValue)
  ) {
    return {
      deadline:
        rawDeadline,

      deadlineValue:
        rawDeadlineValue as string,
    };
  }

  const normalizedContext =
    normalizeUtilityText(contextText(data));

  const noDeadline =
    normalizedContext.includes(
      'senza scadenza',
    ) ||
    normalizedContext.includes(
      'nessuna scadenza',
    ) ||
    normalizedContext.includes(
      'non ha scadenza',
    );

  if (noDeadline) {
    return {
      deadline:
        'Senza scadenza',

      deadlineValue:
        DEADLINE_NONE,
    };
  }

  const untilFunds =
    normalizedContext.includes(
      'fino a esaurimento risorse',
    ) ||
    normalizedContext.includes(
      'fino ad esaurimento risorse',
    ) ||
    normalizedContext.includes(
      'sino a esaurimento risorse',
    ) ||
    normalizedContext.includes(
      'salvo esaurimento risorse',
    ) ||
    normalizedContext.includes(
      'fino a esaurimento fondi',
    ) ||
    normalizedContext.includes(
      'fino ad esaurimento fondi',
    ) ||
    normalizedContext.includes(
      'sino a esaurimento fondi',
    );

  if (untilFunds) {
    return {
      deadline:
        'Fino a esaurimento fondi',

      deadlineValue:
        DEADLINE_UNTIL_FUNDS,
    };
  }

  const notPublished =
    normalizedContext.includes(
      'data non ancora pubblicata',
    ) ||
    normalizedContext.includes(
      'scadenza non ancora pubblicata',
    ) ||
    normalizedContext.includes(
      'finestra non ancora pubblicata',
    ) ||
    normalizedContext.includes(
      'non indica ancora la finestra',
    ) ||
    normalizedContext.includes(
      'termini e modalita di presentazione demandati a un successivo provvedimento',
    ) ||
    normalizedContext.includes(
      'termini e modalita demandati a un successivo provvedimento',
    ) ||
    normalizedContext.includes(
      'successivo provvedimento',
    );

  if (notPublished) {
    return {
      deadline:
        'Data non ancora pubblicata',

      deadlineValue:
        DEADLINE_NOT_PUBLISHED,
    };
  }

  if (
    rawDeadline &&
    !isPlaceholderText(rawDeadline)
  ) {
    return {
      deadline:
        rawDeadline,

      deadlineValue:
        rawDeadlineValue ??
        DEADLINE_UNKNOWN,
    };
  }

  return {
    deadline:
      'Da verificare',

    deadlineValue:
      DEADLINE_UNKNOWN,
  };
}

function mapOpportunity(
  snapshot:
    QueryDocumentSnapshot<DocumentData>,
): Bando | null {
  const data = snapshot.data();

  if (
    data.qualityExcluded === true ||
    isLegacyUtilityOpportunity(data) ||
    isDemoOpportunity(data)
  ) {
    return null;
  }

  const title =
    cleanOptionalString(data.title);

  const category =
    cleanOptionalString(data.category);

  const source = firstMeaningfulString(
    data.source,
    data.sourceName,
    data.issuer,
  );

  const linkMetadata =
    readAiditLinkMetadata(data.evidence);

  const cleanEvidence =
    linkMetadata.cleanEvidence;

  const storedDescription =
    typeof data.description === 'string'
      ? stripEvidenceSourcePrefix(
          data.description,
        )
      : data.description;

  const description = firstMeaningfulString(
    storedDescription,
    data.purpose,
    cleanEvidence,
  );

  if (
    typeof data.id !== 'number' ||
    !title ||
    !category ||
    !source ||
    !description ||
    (
      data.status !== 'active' &&
      data.status !== 'expired'
    )
  ) {
    return null;
  }

  const deadline =
    resolveDeadlineDisplay(data);

  const verificationState =
    resolveVerificationState(data);

  const verificationUnknown =
    verificationState === 'unknown';

  const verificationLabel =
    verificationLabelFor(
      verificationState,
      data.verificationLabel,
    );

  const deadlineIsUnknown =
    isPlaceholderText(deadline.deadline) ||
    deadline.deadlineValue ===
      DEADLINE_UNKNOWN;

  const deadlineLabel =
    verificationUnknown
      ? deadlineIsUnknown
        ? 'Da verificare'
        : `Da verificare · ${deadline.deadline}`
      : deadline.deadline;

  const sourceUrl = firstMeaningfulString(
    data.sourceUrl,
    data.detailUrl,
    data.applicationUrl,
  );

  const sourceLinkAccess =
    resolveSourceLinkAccess(
      data,
      sourceUrl,
      cleanEvidence,
      linkMetadata.linkAccess,
    );

  const evidenceUrlCandidate =
    firstMeaningfulString(
      data.evidenceUrl,
      linkMetadata.evidenceUrl,
      sourceLinkAccess === 'public-detail'
        ? null
        : data.listingUrl,
      sourceUrl,
    );

  const evidenceUrl =
    evidenceUrlCandidate &&
    !sameUrl(
      evidenceUrlCandidate,
      sourceUrl,
    )
      ? evidenceUrlCandidate
      : undefined;

  return {
    id:
      data.id,

    status:
      data.status,

    verificationState,

    verificationLabel,

    reviewRequired:
      data.reviewRequired === true ||
      verificationUnknown,

    category,

    isNew:
      data.status === 'active',

    title,

    amount:
      resolveAmountDisplay(
        data,
        description,
      ),

    deadline:
      deadlineLabel,

    deadlineValue:
      verificationUnknown
        ? DEADLINE_UNKNOWN
        : deadline.deadlineValue,

    source,

    description,

    sourceUrl:
      sourceUrl ??
      undefined,

    sourceLinkAccess,

    evidenceUrl,

    canonicalId:
      firstMeaningfulString(
        data.canonicalId,
      ) ??
      snapshot.id,

    origin:
      'remote',

    matchScore:
      typeof data.matchScore === 'number'
        ? data.matchScore
        : null,
  };
}

export function subscribeToOpportunities(
  onItems:
    (items: Bando[]) => void,

  onError?:
    (error: Error) => void,
) {
  return onSnapshot(
    collection(
      db,
      'opportunities',
    ),

    (snapshot) => {
      const items = snapshot.docs
        .map(mapOpportunity)
        .filter(
          (item): item is Bando =>
            Boolean(item),
        )
        .sort((a, b) => {
          const deadlineOrder =
            a.deadlineValue.localeCompare(
              b.deadlineValue,
            );

          return deadlineOrder !== 0
            ? deadlineOrder
            : b.id - a.id;
        });

      onItems(items);
    },

    (error) => {
      onError?.(error);
    },
  );
}