import {
    createHash,
} from 'node:crypto';

import {
    FieldValue,
    Timestamp,
} from 'firebase-admin/firestore';

import * as logger from 'firebase-functions/logger';

import {
    GMAIL_SOURCE_ITEMS_COLLECTION,
} from '../config/gmail.js';

import {
    adminDb as db,
} from '../lib/firebase-admin.js';

import {
    dateKeyInTimeZone,
    endOfDateInTimeZone,
    formatItalianDeadline,
    parseIsoDeadline,
    parseItalianDates,
    type ParsedIsoDeadline,
} from '../lib/dates.js';

import {
    normalizeForMatch,
} from '../lib/text.js';

import {
    type AiditOpportunity,
} from './aidit-scan-v2.js';

const OPPORTUNITIES_COLLECTION =
  'opportunities';

const CATALOG_RECONCILE_MIGRATION_ID =
  'gmail-v2-catalog-reconcile-v2';

export const DEADLINE_NONE =
  '9999-12-28';

export const DEADLINE_UNTIL_FUNDS =
  '9999-12-29';

export const DEADLINE_NOT_PUBLISHED =
  '9999-12-30';

export const DEADLINE_UNKNOWN =
  '9999-12-31';

export type DeadlinePresentation = {
  label: string;
  value: string;

  semanticKind:
    | 'date'
    | 'datetime'
    | 'none'
    | 'until-funds'
    | 'not-published'
    | 'investment-period'
    | 'measure-period'
    | 'unknown';
};

export type PreparedDeadline = {
  parsed:
    ParsedIsoDeadline | null;

  presentation:
    DeadlinePresentation;
};

export function meaningfulString(
  value:
    unknown,
) {
  if (
    typeof value !==
    'string'
  ) {
    return null;
  }

  const cleaned =
    value.trim();

  if (!cleaned) {
    return null;
  }

  const normalized =
    normalizeForMatch(
      cleaned,
    );

  if (
    [
      'da verificare',
      'scadenza da verificare',
      'non disponibile',
      'non indicato',
      'non indicata',
      'nd',
      'na',
    ].includes(
      normalized,
    )
  ) {
    return null;
  }

  return cleaned;
}

function semanticTitleKey(
  value: string,
) {
  return normalizeForMatch(
    value,
  )
    .replace(
      /\baccesso diretto per (?:le )?imprese\b/g,
      ' ',
    )
    .replace(
      /\baccesso diretto alle imprese\b/g,
      ' ',
    )
    .replace(
      /\s+/g,
      ' ',
    )
    .trim();
}

export function semanticKeyFor(
  title: string,
  territory:
    string | null,
) {
  const titleKey =
    semanticTitleKey(
      title,
    );

  const territoryKey =
    territory
      ? normalizeForMatch(
          territory,
        )
      : '';

  if (
    !titleKey ||
    !territoryKey
  ) {
    return null;
  }

  return (
    `${titleKey}|` +
    territoryKey
  );
}

export function semanticKeyForOpportunity(
  opportunity:
    AiditOpportunity,
) {
  return semanticKeyFor(
    opportunity.title,
    opportunity.territory,
  );
}

function semanticDeadlinePresentation(
  input: {
    title:
      string | null;

    evidence:
      string | null;

    purpose:
      string | null;
  },
): DeadlinePresentation {
  const rawContext =
    [
      input.title,
      input.evidence,
      input.purpose,
    ]
      .filter(
        (
          value,
        ): value is string =>
          typeof value ===
            'string' &&
          value.length >
            0,
      )
      .join(
        ' ',
      );

  const context =
    normalizeForMatch(
      rawContext,
    );

  if (
    context.includes(
      'senza scadenza',
    ) ||
    context.includes(
      'nessuna scadenza',
    ) ||
    context.includes(
      'non ha scadenza',
    )
  ) {
    return {
      label:
        'Senza scadenza',

      value:
        DEADLINE_NONE,

      semanticKind:
        'none',
    };
  }

  if (
    context.includes(
      'fino a esaurimento risorse',
    ) ||
    context.includes(
      'fino ad esaurimento risorse',
    ) ||
    context.includes(
      'sino a esaurimento risorse',
    ) ||
    context.includes(
      'salvo esaurimento risorse',
    ) ||
    context.includes(
      'fino a esaurimento fondi',
    ) ||
    context.includes(
      'fino ad esaurimento fondi',
    ) ||
    context.includes(
      'sino a esaurimento fondi',
    )
  ) {
    return {
      label:
        'Fino a esaurimento fondi',

      value:
        DEADLINE_UNTIL_FUNDS,

      semanticKind:
        'until-funds',
    };
  }

  if (
    context.includes(
      'data non ancora pubblicata',
    ) ||
    context.includes(
      'scadenza non ancora pubblicata',
    ) ||
    context.includes(
      'finestra non ancora pubblicata',
    ) ||
    context.includes(
      'non indica ancora la finestra',
    ) ||
    context.includes(
      'termini e modalita di presentazione demandati a un successivo provvedimento',
    ) ||
    context.includes(
      'termini e modalita demandati a un successivo provvedimento',
    ) ||
    context.includes(
      'successivo provvedimento',
    )
  ) {
    return {
      label:
        'Data non ancora pubblicata',

      value:
        DEADLINE_NOT_PUBLISHED,

      semanticKind:
        'not-published',
    };
  }

  const dates =
    input.evidence
      ? parseItalianDates(
          input.evidence,
        )
      : [];

  if (
    dates.length >
      0 &&
    context.includes(
      'investiment',
    ) &&
    (
      context.includes(
        'agevolabili',
      ) ||
      context.includes(
        'effettuati',
      )
    ) &&
    context.includes(
      ' al ',
    )
  ) {
    const periodEnd =
      dates[
        dates.length -
          1
      ];

    return {
      label:
        `Investimenti entro ${formatItalianDeadline(
          periodEnd,
        )}`,

      value:
        DEADLINE_UNKNOWN,

      semanticKind:
        'investment-period',
    };
  }

  if (
    dates.length >
      0 &&
    context.includes(
      'periodo d imposta',
    ) &&
    context.includes(
      'fino',
    )
  ) {
    const periodEnd =
      dates[
        dates.length -
          1
      ];

    return {
      label:
        `Misura prevista fino al ${formatItalianDeadline(
          periodEnd,
        )}`,

      value:
        DEADLINE_UNKNOWN,

      semanticKind:
        'measure-period',
    };
  }

  return {
    label:
      'Scadenza da verificare',

    value:
      DEADLINE_UNKNOWN,

    semanticKind:
      'unknown',
  };
}

export function deadlinePresentationForOpportunity(
  opportunity:
    AiditOpportunity,
): PreparedDeadline {
  const parsed =
    parseIsoDeadline(
      opportunity.deadline,
    );

  if (parsed) {
    return {
      parsed,

      presentation: {
        label:
          formatItalianDeadline(
            parsed.date,
          ),

        value:
          parsed.dateKey,

        semanticKind:
          parsed.precision,
      },
    };
  }

  return {
    parsed:
      null,

    presentation:
      semanticDeadlinePresentation({
        title:
          opportunity.title,

        evidence:
          opportunity.evidence,

        purpose:
          opportunity.purpose,
      }),
  };
}

export function deadlinePresentationFromDocument(
  existing:
    FirebaseFirestore.DocumentSnapshot,
): DeadlinePresentation {
  const label =
    meaningfulString(
      existing.get(
        'deadline',
      ),
    ) ??
    'Scadenza da verificare';

  const value =
    meaningfulString(
      existing.get(
        'deadlineValue',
      ),
    ) ??
    DEADLINE_UNKNOWN;

  const storedKind =
    existing.get(
      'deadlineSemanticKind',
    );

  if (
    storedKind ===
      'date' ||
    storedKind ===
      'datetime' ||
    storedKind ===
      'none' ||
    storedKind ===
      'until-funds' ||
    storedKind ===
      'not-published' ||
    storedKind ===
      'investment-period' ||
    storedKind ===
      'measure-period' ||
    storedKind ===
      'unknown'
  ) {
    return {
      label,
      value,

      semanticKind:
        storedKind,
    };
  }

  if (
    /^\d{4}-\d{2}-\d{2}$/.test(
      value,
    ) &&
    value <
      '9000-01-01'
  ) {
    return {
      label,
      value,

      semanticKind:
        'date',
    };
  }

  const normalizedLabel =
    normalizeForMatch(
      label,
    );

  if (
    normalizedLabel.includes(
      'senza scadenza',
    )
  ) {
    return {
      label,

      value:
        DEADLINE_NONE,

      semanticKind:
        'none',
    };
  }

  if (
    normalizedLabel.includes(
      'esaurimento',
    )
  ) {
    return {
      label,

      value:
        DEADLINE_UNTIL_FUNDS,

      semanticKind:
        'until-funds',
    };
  }

  if (
    normalizedLabel.includes(
      'non ancora pubblicata',
    ) ||
    normalizedLabel.includes(
      'da pubblicare',
    )
  ) {
    return {
      label,

      value:
        DEADLINE_NOT_PUBLISHED,

      semanticKind:
        'not-published',
    };
  }

  if (
    normalizedLabel.startsWith(
      'investimenti entro',
    )
  ) {
    return {
      label,

      value:
        DEADLINE_UNKNOWN,

      semanticKind:
        'investment-period',
    };
  }

  if (
    normalizedLabel.startsWith(
      'misura prevista fino',
    )
  ) {
    return {
      label,

      value:
        DEADLINE_UNKNOWN,

      semanticKind:
        'measure-period',
    };
  }

  return {
    label:
      'Scadenza da verificare',

    value:
      DEADLINE_UNKNOWN,

    semanticKind:
      'unknown',
  };
}

export function deadlinePresentationRank(
  value:
    DeadlinePresentation,
) {
  switch (
    value.semanticKind
  ) {
    case 'date':
    case 'datetime':
      return 6;

    case 'none':
    case 'until-funds':
      return 5;

    case 'investment-period':
    case 'measure-period':
      return 4;

    case 'not-published':
      return 3;

    default:
      return 0;
  }
}

function sourceQualityRank(
  value:
    unknown,
) {
  if (
    value ===
    'direct'
  ) {
    return 3;
  }

  if (
    value ===
    'official-external'
  ) {
    return 2;
  }

  if (
    value ===
    'listing'
  ) {
    return 1;
  }

  return 0;
}

function confidenceRank(
  value:
    unknown,
) {
  if (
    value ===
    'high'
  ) {
    return 3;
  }

  if (
    value ===
    'medium'
  ) {
    return 2;
  }

  if (
    value ===
    'low'
  ) {
    return 1;
  }

  return 0;
}

function arrayStrings(
  value:
    unknown,
) {
  if (
    !Array.isArray(
      value,
    )
  ) {
    return [];
  }

  return value.filter(
    (
      item,
    ): item is string =>
      typeof item ===
        'string' &&
      item.length >
        0,
  );
}

function unionStrings(
  ...values:
    unknown[]
) {
  return [
    ...new Set(
      values.flatMap(
        arrayStrings,
      ),
    ),
  ];
}

function timestampMin(
  values:
    unknown[],
) {
  const items =
    values.filter(
      (
        value,
      ): value is Timestamp =>
        value instanceof
        Timestamp,
    );

  if (
    items.length ===
    0
  ) {
    return null;
  }

  return items.reduce(
    (
      best,
      value,
    ) =>
      value.toMillis() <
      best.toMillis()
        ? value
        : best,
  );
}

function timestampMax(
  values:
    unknown[],
) {
  const items =
    values.filter(
      (
        value,
      ): value is Timestamp =>
        value instanceof
        Timestamp,
    );

  if (
    items.length ===
    0
  ) {
    return null;
  }

  return items.reduce(
    (
      best,
      value,
    ) =>
      value.toMillis() >
      best.toMillis()
        ? value
        : best,
  );
}

function richnessScore(
  doc:
    FirebaseFirestore.QueryDocumentSnapshot,
) {
  const data =
    doc.data();

  let score =
    sourceQualityRank(
      data.detailUrlQuality,
    ) *
      100 +
    confidenceRank(
      data.confidence,
    ) *
      20;

  if (
    meaningfulString(
      data.amount,
    )
  ) {
    score += 12;
  }

  if (
    meaningfulString(
      data.aidForm,
    )
  ) {
    score += 6;
  }

  if (
    data.deadlineAt instanceof
      Timestamp ||
    (
      meaningfulString(
        data.deadline,
      ) &&
      normalizeForMatch(
        String(
          data.deadline,
        ),
      ) !==
        'scadenza da verificare'
    )
  ) {
    score += 10;
  }

  if (
    meaningfulString(
      data.applicationUrl,
    )
  ) {
    score += 5;
  }

  if (
    meaningfulString(
      data.evidence,
    )
  ) {
    score +=
      Math.min(
        10,

        Math.floor(
          String(
            data.evidence,
          ).length /
            250,
        ),
      );
  }

  return score;
}

function legacyDateOnlyDeadline(
  data:
    FirebaseFirestore.DocumentData,
) {
  const deadlineValue =
    meaningfulString(
      data.deadlineValue,
    );

  const deadlineAt =
    data.deadlineAt;

  if (
    !deadlineValue ||
    !/^\d{4}-\d{2}-\d{2}$/.test(
      deadlineValue,
    ) ||
    deadlineValue >=
      '9000-01-01' ||
    !(
      deadlineAt instanceof
      Timestamp
    )
  ) {
    return null;
  }

  const date =
    deadlineAt.toDate();

  const utcMidnight =
    date.getUTCHours() ===
      0 &&
    date.getUTCMinutes() ===
      0 &&
    date.getUTCSeconds() ===
      0 &&
    date.getUTCMilliseconds() ===
      0;

  const sameDate =
    date
      .toISOString()
      .slice(
        0,
        10,
      ) ===
    deadlineValue;

  return (
    utcMidnight &&
    sameDate
      ? deadlineValue
      : null
  );
}

function migrationDeadlinePresentation(
  data:
    FirebaseFirestore.DocumentData,
): DeadlinePresentation {
  const existingLabel =
    meaningfulString(
      data.deadline,
    );

  const existingValue =
    meaningfulString(
      data.deadlineValue,
    );

  if (
    existingValue &&
    /^\d{4}-\d{2}-\d{2}$/.test(
      existingValue,
    ) &&
    existingValue <
      '9000-01-01'
  ) {
    return {
      label:
        existingLabel ??
        existingValue,

      value:
        existingValue,

      semanticKind:
        data.deadlinePrecision ===
        'datetime'
          ? 'datetime'
          : 'date',
    };
  }

  return semanticDeadlinePresentation({
    title:
      meaningfulString(
        data.title,
      ),

    evidence:
      meaningfulString(
        data.evidence,
      ),

    purpose:
      meaningfulString(
        data.description,
      ),
  });
}

function aliasIdFor(
  sourceEntryUrl: string,
  canonicalId: string,
) {
  return createHash(
    'sha256',
  )
    .update(
      `gmail-v2|${sourceEntryUrl}|${canonicalId}`,
    )
    .digest(
      'hex',
    )
    .slice(
      0,
      40,
    );
}

async function mergeDuplicateGroup(
  docs:
    FirebaseFirestore.QueryDocumentSnapshot[],
  ingestionVersion:
    number,
) {
  if (
    docs.length <
    2
  ) {
    return 0;
  }

  const ordered =
    [
      ...docs,
    ].sort(
      (
        a,
        b,
      ) =>
        richnessScore(
          b,
        ) -
        richnessScore(
          a,
        ),
    );

  const winner =
    ordered[0];

  const losers =
    ordered.slice(
      1,
    );

  const allDocs =
    [
      winner,
      ...losers,
    ];

  const winnerData =
    winner.data();

  const mergedPayload:
    Record<
      string,
      unknown
    > = {
    semanticKey:
      semanticKeyFor(
        String(
          winnerData.title ??
            '',
        ),

        meaningfulString(
          winnerData.territory,
        ),
      ),

    sourceIds:
      unionStrings(
        ...allDocs.map(
          (
            doc,
          ) =>
            doc.get(
              'sourceIds',
            ),
        ),
      ),

    sourceLabels:
      unionStrings(
        ...allDocs.map(
          (
            doc,
          ) =>
            doc.get(
              'sourceLabels',
            ),
        ),
      ),

    sourceUrls:
      unionStrings(
        ...allDocs.map(
          (
            doc,
          ) =>
            doc.get(
              'sourceUrls',
            ),
        ),
      ),

    gmailRunIds:
      unionStrings(
        ...allDocs.map(
          (
            doc,
          ) =>
            doc.get(
              'gmailRunIds',
            ),
        ),
      ),

    gmailMessageIds:
      unionStrings(
        ...allDocs.map(
          (
            doc,
          ) =>
            doc.get(
              'gmailMessageIds',
            ),
        ),
      ),

    mergedCanonicalIds: [
      ...new Set([
        ...arrayStrings(
          winnerData
            .mergedCanonicalIds,
        ),

        ...losers.map(
          (
            doc,
          ) =>
            doc.id,
        ),
      ]),
    ],

    ingestionVersion,

    updatedAt:
      FieldValue.serverTimestamp(),
  };

  const firstSeenAt =
    timestampMin(
      allDocs.map(
        (
          doc,
        ) =>
          doc.get(
            'firstSeenAt',
          ),
      ),
    );

  const lastSeenAt =
    timestampMax(
      allDocs.map(
        (
          doc,
        ) =>
          doc.get(
            'lastSeenAt',
          ),
      ),
    );

  if (
    firstSeenAt
  ) {
    mergedPayload.firstSeenAt =
      firstSeenAt;
  }

  if (
    lastSeenAt
  ) {
    mergedPayload.lastSeenAt =
      lastSeenAt;
  }

  for (
    const field
    of [
      'applicationUrl',
      'aidForm',
      'territory',
      'target',
      'evidence',
      'promoter',
    ]
  ) {
    if (
      meaningfulString(
        winnerData[
          field
        ],
      )
    ) {
      continue;
    }

    const replacement =
      losers
        .map(
          (
            doc,
          ) =>
            meaningfulString(
              doc.get(
                field,
              ),
            ),
        )
        .find(
          Boolean,
        );

    if (
      replacement
    ) {
      mergedPayload[
        field
      ] =
        replacement;
    }
  }

  if (
    !meaningfulString(
      winnerData.amount,
    )
  ) {
    const amount =
      losers
        .map(
          (
            doc,
          ) =>
            meaningfulString(
              doc.get(
                'amount',
              ),
            ),
        )
        .find(
          Boolean,
        );

    if (amount) {
      mergedPayload.amount =
        amount;
    }
  }

  let bestDeadline =
    migrationDeadlinePresentation(
      winnerData,
    );

  let bestDeadlineDoc =
    winner;

  for (
    const candidate
    of losers
  ) {
    const candidateDeadline =
      migrationDeadlinePresentation(
        candidate.data(),
      );

    if (
      deadlinePresentationRank(
        candidateDeadline,
      ) >
      deadlinePresentationRank(
        bestDeadline,
      )
    ) {
      bestDeadline =
        candidateDeadline;

      bestDeadlineDoc =
        candidate;
    }
  }

  if (
    deadlinePresentationRank(
      bestDeadline,
    ) >
    deadlinePresentationRank(
      migrationDeadlinePresentation(
        winnerData,
      ),
    )
  ) {
    mergedPayload.deadline =
      bestDeadline.label;

    mergedPayload.deadlineValue =
      bestDeadline.value;

    mergedPayload.deadlineSemanticKind =
      bestDeadline.semanticKind;

    mergedPayload.deadlineAt =
      bestDeadlineDoc.get(
        'deadlineAt',
      ) ??
      null;

    mergedPayload.deadlineRaw =
      bestDeadlineDoc.get(
        'deadlineRaw',
      ) ??
      null;

    mergedPayload.deadlinePrecision =
      bestDeadlineDoc.get(
        'deadlinePrecision',
      ) ??
      null;
  }

  if (
    allDocs.some(
      (
        doc,
      ) =>
        doc.get(
          'status',
        ) ===
        'active',
    )
  ) {
    mergedPayload.status =
      'active';

    mergedPayload.expiredReason =
      FieldValue.delete();
  }

  await winner.ref.set(
    mergedPayload,
    {
      merge:
        true,
    },
  );

  for (
    const loser
    of losers
  ) {
    const aliases =
      await db
        .collection(
          GMAIL_SOURCE_ITEMS_COLLECTION,
        )
        .where(
          'canonicalId',
          '==',
          loser.id,
        )
        .get();

    for (
      const alias
      of aliases.docs
    ) {
      const sourceEntryUrl =
        meaningfulString(
          alias.get(
            'sourceEntryUrl',
          ),
        );

      if (
        !sourceEntryUrl
      ) {
        await alias.ref.set(
          {
            canonicalId:
              winner.id,

            updatedAt:
              FieldValue.serverTimestamp(),
          },
          {
            merge:
              true,
          },
        );

        continue;
      }

      const targetId =
        aliasIdFor(
          sourceEntryUrl,
          winner.id,
        );

      const targetRef =
        db
          .collection(
            GMAIL_SOURCE_ITEMS_COLLECTION,
          )
          .doc(
            targetId,
          );

      await targetRef.set(
        {
          ...alias.data(),

          canonicalId:
            winner.id,

          updatedAt:
            FieldValue.serverTimestamp(),
        },
        {
          merge:
            true,
        },
      );

      await alias.ref.delete();
    }

    await loser.ref.delete();
  }

  return losers.length;
}

export async function ensureGmailV2CatalogReconciled(
  now: Date,
  ingestionVersion:
    number,
) {
  const markerRef =
    db
      .collection(
        'backendMigrations',
      )
      .doc(
        CATALOG_RECONCILE_MIGRATION_ID,
      );

  const marker =
    await markerRef.get();

  if (
    marker.exists &&
    marker.get(
      'status',
    ) ===
      'COMPLETED'
  ) {
    return;
  }

  const snapshot =
    await db
      .collection(
        OPPORTUNITIES_COLLECTION,
      )
      .where(
        'ingestionPipeline',
        '==',
        'gmail-v2',
      )
      .get();

  const groups =
    new Map<
      string,
      FirebaseFirestore.QueryDocumentSnapshot[]
    >();

  let repairedDateOnly =
    0;

  let reactivated =
    0;

  let semanticLabelsAdded =
    0;

  for (
    const doc
    of snapshot.docs
  ) {
    const data =
      doc.data();

    const patch:
      Record<
        string,
        unknown
      > = {
      ingestionVersion,
    };

    const semanticKey =
      semanticKeyFor(
        String(
          data.title ??
            '',
        ),

        meaningfulString(
          data.territory,
        ),
      );

    if (
      semanticKey
    ) {
      patch.semanticKey =
        semanticKey;

      const group =
        groups.get(
          semanticKey,
        ) ??
        [];

      group.push(
        doc,
      );

      groups.set(
        semanticKey,
        group,
      );
    }

    const legacyDate =
      legacyDateOnlyDeadline(
        data,
      );

    let correctedDeadlineAt:
      Date | null =
        null;

    if (
      legacyDate
    ) {
      correctedDeadlineAt =
        endOfDateInTimeZone(
          legacyDate,
        );

      if (
        correctedDeadlineAt
      ) {
        patch.deadlineAt =
          Timestamp.fromDate(
            correctedDeadlineAt,
          );

        patch.deadlineValue =
          legacyDate;

        patch.deadlineRaw =
          legacyDate;

        patch.deadlinePrecision =
          'date';

        patch.deadlineSemanticKind =
          'date';

        repairedDateOnly +=
          1;
      }
    } else if (
      data.deadlineAt instanceof
      Timestamp
    ) {
      patch.deadlineValue =
        dateKeyInTimeZone(
          data.deadlineAt.toDate(),
        );

      patch.deadlinePrecision =
        data.deadlinePrecision ===
        'date'
          ? 'date'
          : 'datetime';

      patch.deadlineSemanticKind =
        data.deadlinePrecision ===
        'date'
          ? 'date'
          : 'datetime';
    }

    if (
      !(
        data.deadlineAt instanceof
        Timestamp
      )
    ) {
      const presentation =
        migrationDeadlinePresentation(
          data,
        );

      if (
        presentation
          .semanticKind !==
        'unknown'
      ) {
        patch.deadline =
          presentation.label;

        patch.deadlineValue =
          presentation.value;

        patch.deadlineSemanticKind =
          presentation.semanticKind;

        semanticLabelsAdded +=
          1;
      }
    }

    if (
      !meaningfulString(
        data.amount,
      )
    ) {
      const aidForm =
        meaningfulString(
          data.aidForm,
        );

      if (
        aidForm
      ) {
        patch.amount =
          aidForm;
      }
    }

    if (
      data.status ===
        'expired' &&
      data.expiredReason ===
        'deadline_passed' &&
      correctedDeadlineAt &&
      correctedDeadlineAt.getTime() >=
        now.getTime()
    ) {
      patch.status =
        'active';

      patch.expiredReason =
        FieldValue.delete();

      reactivated +=
        1;
    }

    await doc.ref.set(
      {
        ...patch,

        updatedAt:
          FieldValue.serverTimestamp(),
      },
      {
        merge:
          true,
      },
    );
  }

  let duplicatesMerged =
    0;

  for (
    const docs
    of groups.values()
  ) {
    if (
      docs.length >
      1
    ) {
      duplicatesMerged +=
        await mergeDuplicateGroup(
          docs,
          ingestionVersion,
        );
    }
  }

  await markerRef.set(
    {
      status:
        'COMPLETED',

      ingestionVersion,

      documentsInspected:
        snapshot.size,

      repairedDateOnly,

      reactivated,

      semanticLabelsAdded,

      duplicatesMerged,

      completedAt:
        FieldValue.serverTimestamp(),
    },
    {
      merge:
        true,
    },
  );

  logger.info(
    'AIDIT Gmail V2 catalog reconciled',
    {
      documentsInspected:
        snapshot.size,

      repairedDateOnly,

      reactivated,

      semanticLabelsAdded,

      duplicatesMerged,
    },
  );
}