import {
  FieldValue,
  Timestamp,
} from 'firebase-admin/firestore';

import * as logger from 'firebase-functions/logger';

import {
  CONFINDUSTRIA_SOURCES,
} from '../config/sources.js';

import {
  adminDb as db,
} from '../lib/firebase-admin.js';

import {
  fetchHtml,
} from '../lib/http.js';

import {
  dedupeKeyFromTitle,
  normalizeForMatch,
  sha256,
  stableNumericId,
} from '../lib/text.js';

import {
  discoverItems,
  discoverProjectNextPage,
  parseOpportunityDetail,
} from '../scrapers/confindustria.js';

import type {
  DiscoveredItem,
  SourceDefinition,
  StoredOpportunity,
} from '../types.js';

const OPPORTUNITIES_COLLECTION =
  'opportunities';

const SOURCE_ITEMS_COLLECTION =
  'opportunitySourceItems';

const SOURCE_RUNS_COLLECTION =
  'sourceRuns';

/*
 * Rimane 4 perché il parser del contenuto non cambia.
 * Questa patch aggiunge invece una pulizia dei record legacy
 * generati dalle vecchie versioni del crawler.
 */
const PARSER_VERSION =
  4;

const DETAIL_RECHECK_MS =
  12 *
  60 *
  60 *
  1000;

function sourceItemKey(
  item:
    DiscoveredItem,
) {
  return sha256(
    `${item.sourceId}|${item.url}`,
  ).slice(
    0,
    40,
  );
}

function listingFingerprint(
  item:
    DiscoveredItem,
) {
  return sha256(
    `${item.title}|${item.listingText ?? ''}`,
  );
}

function canonicalIdForDedupeKey(
  dedupeKey:
    string,
) {
  return `opp-${sha256(
    dedupeKey,
  ).slice(
    0,
    32,
  )}`;
}

function fallbackDedupeKey(
  title:
    string,

  url:
    string,
) {
  return `fallback-${sha256(
    `${title}|${url}`,
  ).slice(
    0,
    32,
  )}`;
}

function timestampMillis(
  value:
    unknown,
) {
  if (
    value &&
    typeof value ===
      'object' &&
    'toMillis' in
      value &&
    typeof (
      value as {
        toMillis?:
          unknown;
      }
    ).toMillis ===
      'function'
  ) {
    return (
      value as {
        toMillis:
          () => number;
      }
    ).toMillis();
  }

  return 0;
}

function safePathname(
  value:
    unknown,
) {
  if (
    typeof value !==
      'string' ||
    !value
  ) {
    return '';
  }

  try {
    return new URL(
      value,
    ).pathname.replace(
      /\/+$/,
      '',
    );
  } catch {
    return '';
  }
}

function isLegacyProjectUtilityOpportunity(
  data:
    Record<
      string,
      unknown
    >,
) {
  if (
    data.sourceId !==
    'confindustria-national-projects'
  ) {
    return false;
  }

  const title =
    typeof data.title ===
      'string'
      ? normalizeForMatch(
          data.title,
        )
      : '';

  const path =
    safePathname(
      data.sourceUrl,
    );

  const navigationTitle =
    title ===
      'archivio progetti' ||
    title ===
      'progetti in corso' ||
    (
      title.includes(
        'progetti in corso',
      ) &&
      title.includes(
        'archivio progetti',
      )
    );

  const navigationUrl =
    path ===
      '/progetti' ||
    path.startsWith(
      '/progetti/filter/',
    ) ||
    /\/progetti\/(?:archivio|archive)(?:-|\/|$)/i.test(
      path,
    );

  return (
    navigationTitle ||
    navigationUrl
  );
}

async function discoverSource(
  source:
    SourceDefinition,
) {
  const items =
    new Map<
      string,
      DiscoveredItem
    >();

  let currentUrl:
    string | null =
      source.listingUrl;

  let page =
    0;

  while (
    currentUrl &&
    page <
      source.maxListingPages
  ) {
    page +=
      1;

    const html =
      await fetchHtml(
        currentUrl,
      );

    for (
      const item
      of discoverItems(
        html,
        source,
        currentUrl,
      )
    ) {
      items.set(
        item.url,
        item,
      );
    }

    if (
      source.kind !==
      'projects'
    ) {
      break;
    }

    currentUrl =
      discoverProjectNextPage(
        html,
        currentUrl,
      );
  }

  return [
    ...items.values(),
  ];
}

async function findCanonicalId(
  dedupeKey:
    string,
) {
  const sameOpportunity =
    await db
      .collection(
        OPPORTUNITIES_COLLECTION,
      )
      .where(
        'dedupeKey',
        '==',
        dedupeKey,
      )
      .limit(
        1,
      )
      .get();

  return sameOpportunity.empty
    ? canonicalIdForDedupeKey(
        dedupeKey,
      )
    : sameOpportunity.docs[
        0
      ].id;
}

async function deleteOrphanedCanonicalOpportunity(
  canonicalId:
    string,
) {
  const aliases =
    await db
      .collection(
        SOURCE_ITEMS_COLLECTION,
      )
      .where(
        'canonicalId',
        '==',
        canonicalId,
      )
      .get();

  const stillLinkedToValidSource =
    aliases.docs.some(
      (
        alias,
      ) =>
        alias.get(
          'classification',
        ) ===
        'opportunity',
    );

  if (
    stillLinkedToValidSource
  ) {
    return false;
  }

  await db
    .collection(
      OPPORTUNITIES_COLLECTION,
    )
    .doc(
      canonicalId,
    )
    .delete();

  return true;
}

/*
 * Le prime versioni avevano salvato alcuni elementi
 * dell'interfaccia di /progetti/ come se fossero opportunità.
 *
 * Il parser attuale non li scopre più e quindi, senza questa
 * pulizia, i documenti legacy resterebbero per sempre in Firestore.
 */
async function cleanupLegacyProjectUtilityOpportunities(
  source:
    SourceDefinition,

  now:
    Date,
) {
  if (
    source.kind !==
    'projects'
  ) {
    return 0;
  }

  const candidates =
    await db
      .collection(
        OPPORTUNITIES_COLLECTION,
      )
      .where(
        'sourceId',
        '==',
        source.id,
      )
      .get();

  let removed =
    0;

  for (
    const opportunity
    of candidates.docs
  ) {
    const data =
      opportunity.data() as
        Record<
          string,
          unknown
        >;

    if (
      !isLegacyProjectUtilityOpportunity(
        data,
      )
    ) {
      continue;
    }

    const aliases =
      await db
        .collection(
          SOURCE_ITEMS_COLLECTION,
        )
        .where(
          'canonicalId',
          '==',
          opportunity.id,
        )
        .get();

    const sourceAliases =
      aliases.docs.filter(
        (
          alias,
        ) =>
          alias.get(
            'sourceId',
          ) ===
          source.id,
      );

    await Promise.all(
      sourceAliases.map(
        (
          alias,
        ) =>
          alias.ref.set(
            {
              classification:
                'ignored',

              relevanceReason:
                'legacy_navigation_record',

              activeInListing:
                false,

              canonicalId:
                FieldValue.delete(),

              lastSeenAt:
                Timestamp.fromDate(
                  now,
                ),

              updatedAt:
                FieldValue.serverTimestamp(),
            },
            {
              merge:
                true,
            },
          ),
      ),
    );

    const deleted =
      await deleteOrphanedCanonicalOpportunity(
        opportunity.id,
      );

    if (
      deleted
    ) {
      removed +=
        1;
    }
  }

  return removed;
}

async function processSourceItem(
  source:
    SourceDefinition,

  item:
    DiscoveredItem,

  now:
    Date,
) {
  const sourceKey =
    sourceItemKey(
      item,
    );

  const sourceRef =
    db
      .collection(
        SOURCE_ITEMS_COLLECTION,
      )
      .doc(
        sourceKey,
      );

  const sourceSnapshot =
    await sourceRef.get();

  const fingerprint =
    listingFingerprint(
      item,
    );

  const previousFingerprint =
    sourceSnapshot.exists
      ? sourceSnapshot.get(
          'listingFingerprint',
        )
      : null;

  const previousClassification =
    sourceSnapshot.exists
      ? sourceSnapshot.get(
          'classification',
        )
      : null;

  const previousCanonicalId =
    sourceSnapshot.exists
      ? sourceSnapshot.get(
          'canonicalId',
        )
      : null;

  const previousParserVersion =
    sourceSnapshot.exists &&
    typeof sourceSnapshot.get(
      'parserVersion',
    ) ===
      'number'
      ? sourceSnapshot.get(
          'parserVersion',
        )
      : 0;

  const lastDetailCheckMs =
    sourceSnapshot.exists
      ? timestampMillis(
          sourceSnapshot.get(
            'lastDetailCheckAt',
          ),
        )
      : 0;

  const listingChanged =
    previousFingerprint !==
    fingerprint;

  const detailCheckDue =
    now.getTime() -
      lastDetailCheckMs >=
    DETAIL_RECHECK_MS;

  const parserOutdated =
    previousParserVersion !==
    PARSER_VERSION;

  if (
    sourceSnapshot.exists &&
    previousClassification ===
      'ignored' &&
    !listingChanged &&
    !detailCheckDue &&
    !parserOutdated
  ) {
    await sourceRef.set(
      {
        lastSeenAt:
          Timestamp.fromDate(
            now,
          ),

        activeInListing:
          true,

        updatedAt:
          FieldValue.serverTimestamp(),
      },
      {
        merge:
          true,
      },
    );

    return {
      status:
        'ignored' as const,

      reason:
        sourceSnapshot.get(
          'relevanceReason',
        ) ??
        'cached_ignore',

      removedCanonical:
        false,
    };
  }

  if (
    sourceSnapshot.exists &&
    typeof previousCanonicalId ===
      'string' &&
    previousCanonicalId.length >
      0 &&
    !listingChanged &&
    !detailCheckDue &&
    !parserOutdated
  ) {
    await sourceRef.set(
      {
        lastSeenAt:
          Timestamp.fromDate(
            now,
          ),

        activeInListing:
          true,

        updatedAt:
          FieldValue.serverTimestamp(),
      },
      {
        merge:
          true,
      },
    );

    await db
      .collection(
        OPPORTUNITIES_COLLECTION,
      )
      .doc(
        previousCanonicalId,
      )
      .set(
        {
          lastSeenAt:
            Timestamp.fromDate(
              now,
            ),
        },
        {
          merge:
            true,
        },
      );

    return {
      status:
        'unchanged' as const,
    };
  }

  const html =
    await fetchHtml(
      item.url,
    );

  const parsed =
    parseOpportunityDetail(
      html,
      item,
      now,
    );

  if (
    !parsed.relevant
  ) {
    await sourceRef.set(
      {
        sourceId:
          source.id,

        sourceKind:
          source.kind,

        sourceUrl:
          item.url,

        listingUrl:
          source.listingUrl,

        listingFingerprint:
          fingerprint,

        parserVersion:
          PARSER_VERSION,

        classification:
          'ignored',

        relevanceReason:
          parsed.relevanceReason,

        canonicalId:
          FieldValue.delete(),

        activeInListing:
          true,

        firstSeenAt:
          sourceSnapshot.exists
            ? sourceSnapshot.get(
                'firstSeenAt',
              ) ??
              Timestamp.fromDate(
                now,
              )
            : Timestamp.fromDate(
                now,
              ),

        lastSeenAt:
          Timestamp.fromDate(
            now,
          ),

        lastDetailCheckAt:
          Timestamp.fromDate(
            now,
          ),

        updatedAt:
          FieldValue.serverTimestamp(),
      },
      {
        merge:
          true,
      },
    );

    const removedCanonical =
      typeof previousCanonicalId ===
        'string' &&
      previousCanonicalId.length >
        0
        ? await deleteOrphanedCanonicalOpportunity(
            previousCanonicalId,
          )
        : false;

    return {
      status:
        'ignored' as const,

      reason:
        parsed.relevanceReason,

      removedCanonical,
    };
  }

  const dedupeKey =
    dedupeKeyFromTitle(
      parsed.title,
    ) ||
    fallbackDedupeKey(
      parsed.title,
      item.url,
    );

  const canonicalId =
    typeof previousCanonicalId ===
      'string' &&
    previousCanonicalId.length >
      0
      ? previousCanonicalId
      : await findCanonicalId(
          dedupeKey,
        );

  const numericId =
    stableNumericId(
      canonicalId,
    );

  const contentHash =
    sha256(
      JSON.stringify({
        title:
          parsed.title,

        description:
          parsed.description,

        category:
          parsed.category,

        amount:
          parsed.amount,

        deadlineValue:
          parsed.deadlineValue,

        status:
          parsed.status,

        promoter:
          parsed.promoter,
      }),
    );

  const payload:
    StoredOpportunity =
      {
        id:
          numericId,

        canonicalId,

        sourceId:
          source.id,

        sourceKind:
          source.kind,

        source:
          source.sourceLabel,

        sourceUrl:
          item.url,

        listingUrl:
          source.listingUrl,

        title:
          parsed.title,

        description:
          parsed.description,

        category:
          parsed.category,

        amount:
          parsed.amount,

        deadline:
          parsed.deadlineLabel,

        deadlineValue:
          parsed.deadlineValue,

        status:
          parsed.status,

        promoter:
          parsed.promoter,

        dedupeKey,

        contentHash,
      };

  const opportunityRef =
    db
      .collection(
        OPPORTUNITIES_COLLECTION,
      )
      .doc(
        canonicalId,
      );

  const existing =
    await opportunityRef.get();

  const previousHash =
    existing.exists
      ? existing.get(
          'contentHash',
        )
      : null;

  await opportunityRef.set(
    {
      ...payload,

      parserVersion:
        PARSER_VERSION,

      sourceIds:
        FieldValue.arrayUnion(
          source.id,
        ),

      sourceLabels:
        FieldValue.arrayUnion(
          source.sourceLabel,
        ),

      sourceUrls:
        FieldValue.arrayUnion(
          item.url,
        ),

      deadlineAt:
        parsed.deadlineAt
          ? Timestamp.fromDate(
              parsed.deadlineAt,
            )
          : null,

      publishedAt:
        parsed.publishedAt
          ? Timestamp.fromDate(
              parsed.publishedAt,
            )
          : null,

      firstSeenAt:
        existing.exists
          ? existing.get(
              'firstSeenAt',
            ) ??
            Timestamp.fromDate(
              now,
            )
          : Timestamp.fromDate(
              now,
            ),

      lastSeenAt:
        Timestamp.fromDate(
          now,
        ),

      updatedAt:
        FieldValue.serverTimestamp(),
    },
    {
      merge:
        true,
    },
  );

  await sourceRef.set(
    {
      canonicalId,

      sourceId:
        source.id,

      sourceKind:
        source.kind,

      sourceUrl:
        item.url,

      listingUrl:
        source.listingUrl,

      listingFingerprint:
        fingerprint,

      parserVersion:
        PARSER_VERSION,

      classification:
        'opportunity',

      relevanceReason:
        parsed.relevanceReason,

      dedupeKey,

      activeInListing:
        true,

      firstSeenAt:
        sourceSnapshot.exists
          ? sourceSnapshot.get(
              'firstSeenAt',
            ) ??
            Timestamp.fromDate(
              now,
            )
          : Timestamp.fromDate(
              now,
            ),

      lastSeenAt:
        Timestamp.fromDate(
          now,
        ),

      lastDetailCheckAt:
        Timestamp.fromDate(
          now,
        ),

      updatedAt:
        FieldValue.serverTimestamp(),
    },
    {
      merge:
        true,
    },
  );

  return {
    status:
      existing.exists
        ? previousHash ===
          contentHash
          ? 'unchanged'
          : 'updated'
        : 'created',
  } as const;
}

async function markItemsMissingFromListing(
  source:
    SourceDefinition,

  discovered:
    DiscoveredItem[],

  now:
    Date,
) {
  const activeKeys =
    new Set(
      discovered.map(
        sourceItemKey,
      ),
    );

  const knownItems =
    await db
      .collection(
        SOURCE_ITEMS_COLLECTION,
      )
      .where(
        'sourceId',
        '==',
        source.id,
      )
      .get();

  const updates:
    Array<
      Promise<unknown>
    > =
      [];

  const affectedCanonicalIds =
    new Set<
      string
    >();

  for (
    const doc
    of knownItems.docs
  ) {
    if (
      activeKeys.has(
        doc.id,
      )
    ) {
      continue;
    }

    if (
      doc.get(
        'activeInListing',
      ) ===
      false
    ) {
      continue;
    }

    const canonicalId =
      doc.get(
        'canonicalId',
      );

    if (
      typeof canonicalId ===
        'string' &&
      canonicalId.length >
        0
    ) {
      affectedCanonicalIds.add(
        canonicalId,
      );
    }

    updates.push(
      doc.ref.set(
        {
          activeInListing:
            false,

          missingSince:
            Timestamp.fromDate(
              now,
            ),

          updatedAt:
            FieldValue.serverTimestamp(),
        },
        {
          merge:
            true,
        },
      ),
    );
  }

  await Promise.all(
    updates,
  );

  for (
    const canonicalId
    of affectedCanonicalIds
  ) {
    const aliases =
      await db
        .collection(
          SOURCE_ITEMS_COLLECTION,
        )
        .where(
          'canonicalId',
          '==',
          canonicalId,
        )
        .get();

    const stillActive =
      aliases.docs.some(
        (
          alias,
        ) =>
          alias.get(
            'activeInListing',
          ) ===
          true,
      );

    if (
      !stillActive
    ) {
      await db
        .collection(
          OPPORTUNITIES_COLLECTION,
        )
        .doc(
          canonicalId,
        )
        .set(
          {
            status:
              'expired',

            updatedAt:
              FieldValue.serverTimestamp(),
          },
          {
            merge:
              true,
          },
        );
    }
  }

  return updates.length;
}

async function syncSource(
  source:
    SourceDefinition,

  now:
    Date,
) {
  const startedAt =
    Date.now();

  const runRef =
    db
      .collection(
        SOURCE_RUNS_COLLECTION,
      )
      .doc(
        source.id,
      );

  try {
    const discovered =
      await discoverSource(
        source,
      );

    if (
      discovered.length ===
      0
    ) {
      throw new Error(
        `Nessun elemento rilevato nel listing ${source.listingUrl}; parsing da verificare.`,
      );
    }

    let created =
      0;

    let updated =
      0;

    let unchanged =
      0;

    let ignored =
      0;

    let removed =
      0;

    const errors:
      Array<{
        url:
          string;

        message:
          string;
      }> =
        [];

    for (
      const item
      of discovered
    ) {
      try {
        const result =
          await processSourceItem(
            source,
            item,
            now,
          );

        if (
          result.status ===
          'created'
        ) {
          created +=
            1;
        } else if (
          result.status ===
          'updated'
        ) {
          updated +=
            1;
        } else if (
          result.status ===
          'unchanged'
        ) {
          unchanged +=
            1;
        } else {
          ignored +=
            1;

          if (
            'removedCanonical' in
              result &&
            result.removedCanonical
          ) {
            removed +=
              1;
          }
        }
      } catch (
        error
      ) {
        const message =
          error instanceof
          Error
            ? error.message
            : String(
                error,
              );

        errors.push({
          url:
            item.url,

          message,
        });

        logger.error(
          'AIDIT item ingestion failed',
          {
            sourceId:
              source.id,

            url:
              item.url,

            error:
              message,
          },
        );
      }
    }

    /*
     * Pulisce anche eventuali residui delle vecchie versioni
     * che il parser moderno non scopre più.
     */
    removed +=
      await cleanupLegacyProjectUtilityOpportunities(
        source,
        now,
      );

    const missingFromListing =
      source.kind ===
      'eu-bandi'
        ? await markItemsMissingFromListing(
            source,
            discovered,
            now,
          )
        : 0;

    const status =
      errors.length ===
      0
        ? 'ok'
        : errors.length <
            discovered.length
          ? 'partial'
          : 'error';

    await runRef.set(
      {
        sourceId:
          source.id,

        organization:
          source.organization,

        listingUrl:
          source.listingUrl,

        parserVersion:
          PARSER_VERSION,

        status,

        checkedAt:
          Timestamp.fromDate(
            now,
          ),

        durationMs:
          Date.now() -
          startedAt,

        discovered:
          discovered.length,

        created,

        updated,

        unchanged,

        ignored,

        removed,

        missingFromListing,

        errors:
          errors.slice(
            0,
            20,
          ),

        lastError:
          FieldValue.delete(),
      },
      {
        merge:
          true,
      },
    );

    logger.info(
      'AIDIT source synced',
      {
        sourceId:
          source.id,

        parserVersion:
          PARSER_VERSION,

        discovered:
          discovered.length,

        created,

        updated,

        unchanged,

        ignored,

        removed,

        missingFromListing,

        errors:
          errors.length,
      },
    );

    return {
      sourceId:
        source.id,

      status,

      discovered:
        discovered.length,

      created,

      updated,

      unchanged,

      ignored,

      removed,

      missingFromListing,

      errors:
        errors.length,
    };
  } catch (
    error
  ) {
    const message =
      error instanceof
      Error
        ? error.message
        : String(
            error,
          );

    await runRef.set(
      {
        sourceId:
          source.id,

        organization:
          source.organization,

        listingUrl:
          source.listingUrl,

        parserVersion:
          PARSER_VERSION,

        status:
          'error',

        checkedAt:
          Timestamp.fromDate(
            now,
          ),

        durationMs:
          Date.now() -
          startedAt,

        lastError:
          message,
      },
      {
        merge:
          true,
      },
    );

    logger.error(
      'AIDIT source sync failed',
      {
        sourceId:
          source.id,

        parserVersion:
          PARSER_VERSION,

        error:
          message,
      },
    );

    return {
      sourceId:
        source.id,

      status:
        'error' as const,

      discovered:
        0,

      created:
        0,

      updated:
        0,

      unchanged:
        0,

      ignored:
        0,

      removed:
        0,

      missingFromListing:
        0,

      errors:
        1,
    };
  }
}

export async function runConfindustriaIngestion(
  now =
    new Date(),
) {
  const results =
    [];

  for (
    const source
    of CONFINDUSTRIA_SOURCES
  ) {
    results.push(
      await syncSource(
        source,
        now,
      ),
    );
  }

  return results;
}