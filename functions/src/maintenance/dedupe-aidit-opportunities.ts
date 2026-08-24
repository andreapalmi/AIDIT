import {
    FieldValue,
    Timestamp,
    type DocumentData,
    type QueryDocumentSnapshot,
} from "firebase-admin/firestore";

import * as logger from "firebase-functions/logger";

import {
    HttpsError,
    onCall,
} from "firebase-functions/v2/https";

import {
    GMAIL_SOURCE_ITEMS_COLLECTION,
} from "../config/gmail.js";

import {
    adminDb,
} from "../lib/firebase-admin.js";

import {
    normalizeForMatch,
    sha256,
} from "../lib/text.js";

import {
    measureIdentitiesAreCompatible,
    measureIdentityForOpportunity,
} from "../ingestion/gmail-v4-quality.js";

import {
    type AiditOpportunity,
} from "../ingestion/aidit-scan-v2.js";

const REGION =
    "europe-west1";

const OPPORTUNITIES_COLLECTION =
    "opportunities";

const REQUIRED_CONFIRMATION =
    "MERGE_AIDIT_DUPLICATES";

const RECENT_LOOKBACK_MINUTES = 30;

const NON_ANNUAL_MEASURE_CORES =
    new Set([
        "conto termico 3 0",
    ]);

const ALLOWED_EMAILS =
    new Set([
        "palmi.motovlog@gmail.com",
        "andrea.palmisano.work@gmail.com",
    ]);

function meaningfulString(
    value: unknown,
) {
    if (typeof value !== "string") {
        return null;
    }

    const cleaned = value.trim();

    return cleaned || null;
}

function arrayStrings(
    value: unknown,
) {
    if (!Array.isArray(value)) {
        return [];
    }

    return value.filter(
        (item): item is string =>
            typeof item === "string" &&
            item.length > 0,
    );
}

function normalizedStringSet(
    values: unknown[],
) {
    return new Set(
        values
            .flatMap((value) =>
                Array.isArray(value)
                    ? value
                    : [value],
            )
            .filter(
                (value): value is string =>
                    typeof value === "string" &&
                    value.trim().length > 0,
            )
            .map((value) =>
                normalizeForMatch(value),
            )
            .filter(Boolean),
    );
}

function setsIntersect(
    first: Set<string>,
    second: Set<string>,
) {
    for (const value of first) {
        if (second.has(value)) {
            return true;
        }
    }

    return false;
}

function textTokens(
    value: unknown,
) {
    if (typeof value !== "string") {
        return new Set<string>();
    }

    return new Set(
        normalizeForMatch(value)
            .split(" ")
            .filter(
                (token) =>
                    token.length >= 3,
            ),
    );
}

function textContainment(
    first: unknown,
    second: unknown,
) {
    const firstTokens =
        textTokens(first);

    const secondTokens =
        textTokens(second);

    if (
        firstTokens.size === 0 ||
        secondTokens.size === 0
    ) {
        return 0;
    }

    let intersection = 0;

    for (const token of firstTokens) {
        if (secondTokens.has(token)) {
            intersection += 1;
        }
    }

    return (
        intersection /
        Math.min(
            firstTokens.size,
            secondTokens.size,
        )
    );
}

function dateDayFromString(
    value: unknown,
) {
    if (typeof value !== "string") {
        return null;
    }

    const direct = value.match(
        /^(\d{4}-\d{2}-\d{2})/,
    );

    if (direct) {
        return direct[1];
    }

    const parsed = new Date(value);

    if (
        Number.isNaN(
            parsed.getTime(),
        )
    ) {
        return null;
    }

    return parsed
        .toISOString()
        .slice(0, 10);
}

function dateDayFromDocument(
    data: DocumentData,
    rawField: string,
    timestampField: string,
) {
    const rawDay =
        dateDayFromString(
            data[rawField],
        );

    if (rawDay) {
        return rawDay;
    }

    const timestamp =
        data[timestampField];

    if (
        timestamp instanceof Timestamp
    ) {
        return timestamp
            .toDate()
            .toISOString()
            .slice(0, 10);
    }

    return null;
}

function dateDaysConflict(
    first: string | null,
    second: string | null,
) {
    return Boolean(
        first &&
        second &&
        first !== second,
    );
}

function editionConflicts(
    firstValue: unknown,
    secondValue: unknown,
) {
    const first =
        arrayStrings(firstValue);

    const second =
        arrayStrings(secondValue);

    if (
        first.length === 0 ||
        second.length === 0
    ) {
        return {
            yearConflict: false,
            windowConflict: false,
        };
    }

    const firstYears =
        new Set(
            first.filter((key) =>
                key.startsWith(
                    "year:",
                ),
            ),
        );

    const secondYears =
        new Set(
            second.filter((key) =>
                key.startsWith(
                    "year:",
                ),
            ),
        );

    const firstWindows =
        new Set(
            first.filter(
                (key) =>
                    !key.startsWith(
                        "year:",
                    ),
            ),
        );

    const secondWindows =
        new Set(
            second.filter(
                (key) =>
                    !key.startsWith(
                        "year:",
                    ),
            ),
        );

    return {
        yearConflict:
            firstYears.size > 0 &&
            secondYears.size > 0 &&
            !setsIntersect(
                firstYears,
                secondYears,
            ),

        windowConflict:
            firstWindows.size > 0 &&
            secondWindows.size > 0 &&
            !setsIntersect(
                firstWindows,
                secondWindows,
            ),
    };
}

function documentAsOpportunity(
    data: DocumentData,
): AiditOpportunity {
    const detailUrl =
        meaningfulString(
            data.sourceUrl,
        ) ??
        meaningfulString(
            data.listingUrl,
        ) ??
        "https://invalid.local";

    const detailUrlQuality =
        data.detailUrlQuality ===
            "direct" ||
        data.detailUrlQuality ===
            "official-external" ||
        data.detailUrlQuality ===
            "listing"
            ? data.detailUrlQuality
            : "listing";

    const linkAccess =
        data.linkAccess ===
            "public-detail" ||
        data.linkAccess ===
            "reserved-detail" ||
        data.linkAccess ===
            "public-listing"
            ? data.linkAccess
            : detailUrlQuality ===
                "listing"
              ? "public-listing"
              : "public-detail";

    const confidence =
        data.confidence === "high" ||
        data.confidence === "medium" ||
        data.confidence === "low"
            ? data.confidence
            : "low";

    const status =
        data.aiStatus === "OPEN" ||
        data.aiStatus === "UPCOMING" ||
        data.aiStatus === "UNKNOWN"
            ? data.aiStatus
            : "UNKNOWN";

    return {
        title:
            meaningfulString(
                data.title,
            ) ??
            "Opportunità senza titolo",

        detailUrl,
        detailUrlQuality,
        linkAccess,

        evidenceUrl:
            meaningfulString(
                data.evidenceUrl,
            ) ??
            meaningfulString(
                data.listingUrl,
            ) ??
            detailUrl,

        applicationUrl:
            meaningfulString(
                data.applicationUrl,
            ),

        sourceName:
            meaningfulString(
                data.source,
            ) ??
            "Fonte non disponibile",

        sourceEntryUrl:
            meaningfulString(
                data.listingUrl,
            ) ??
            detailUrl,

        issuer:
            meaningfulString(
                data.promoter,
            ),

        status,
        publishedAt: null,
        openDate: null,

        deadline:
            meaningfulString(
                data.deadlineRaw,
            ),

        territory:
            meaningfulString(
                data.territory,
            ),

        target:
            meaningfulString(
                data.target,
            ),

        category:
            meaningfulString(
                data.category,
            ),

        amount:
            meaningfulString(
                data.amount,
            ),

        aidForm:
            meaningfulString(
                data.aidForm,
            ),

        purpose:
            meaningfulString(
                data.description,
            ),

        confidence,

        reviewRequired:
            data.reviewRequired === true,

        evidence:
            meaningfulString(
                data.evidence,
            ) ?? "",
    };
}

function sourceSignals(
    data: DocumentData,
) {
    return normalizedStringSet([
        data.source,
        data.sourceId,
        data.sourceLabels,
        data.sourceIds,
    ]);
}

function issuerSignals(
    data: DocumentData,
) {
    return normalizedStringSet([
        data.promoter,
        data.issuer,
        data.issuerKeys,
    ]);
}

function urlSignals(
    data: DocumentData,
) {
    return new Set(
        [
            data.sourceUrl,
            data.evidenceUrl,
            data.sourceUrls,
            data.evidenceUrls,
        ]
            .flatMap((value) =>
                Array.isArray(value)
                    ? value
                    : [value],
            )
            .filter(
                (value): value is string =>
                    typeof value === "string" &&
                    value.trim().length > 0,
            )
            .map((value) =>
                value
                    .trim()
                    .replace(/\/+$/, ""),
            ),
    );
}

/**
 * Criterio volutamente conservativo usato SOLO per record che hanno già la
 * stessa semanticKey (titolo normalizzato + territorio).
 *
 * Non usa mai il semplice fatto che due record stiano sulla stessa pagina.
 * Blocca anni/sessioni incompatibili e date concrete differenti. Quando la
 * normale identità V5 non basta perché l'issuer è stato scritto diversamente,
 * richiede almeno due conferme fattuali fra fonte, ente, URL, date, target,
 * forma di aiuto e importo.
 */
export function strictSemanticDuplicateDocuments(
    first: DocumentData,
    second: DocumentData,
) {
    const firstSemanticKey =
        meaningfulString(
            first.semanticKey,
        );

    const secondSemanticKey =
        meaningfulString(
            second.semanticKey,
        );

    if (
        !firstSemanticKey ||
        firstSemanticKey !==
            secondSemanticKey
    ) {
        return false;
    }

    const firstTitle =
        meaningfulString(
            first.title,
        );

    const secondTitle =
        meaningfulString(
            second.title,
        );

    if (
        !firstTitle ||
        !secondTitle ||
        normalizeForMatch(
            firstTitle,
        ) !==
            normalizeForMatch(
                secondTitle,
            )
    ) {
        return false;
    }

    const firstTerritory =
        meaningfulString(
            first.territoryKey,
        ) ??
        meaningfulString(
            first.territory,
        );

    const secondTerritory =
        meaningfulString(
            second.territoryKey,
        ) ??
        meaningfulString(
            second.territory,
        );

    if (
        firstTerritory &&
        secondTerritory &&
        normalizeForMatch(
            firstTerritory,
        ) !==
            normalizeForMatch(
                secondTerritory,
            )
    ) {
        return false;
    }

    const editionConflict =
        editionConflicts(
            first.editionKeys,
            second.editionKeys,
        );

    if (editionConflict.windowConflict) {
        return false;
    }

    const firstMeasureCore =
        meaningfulString(
            first.measureCoreKey,
        );

    const secondMeasureCore =
        meaningfulString(
            second.measureCoreKey,
        );

    const ignoreNoisyYearConflict =
        Boolean(
            firstMeasureCore &&
            firstMeasureCore ===
                secondMeasureCore &&
            NON_ANNUAL_MEASURE_CORES.has(
                firstMeasureCore,
            ),
        );

    if (
        editionConflict.yearConflict &&
        !ignoreNoisyYearConflict
    ) {
        return false;
    }

    const firstDeadline =
        dateDayFromDocument(
            first,
            "deadlineRaw",
            "deadlineAt",
        );

    const secondDeadline =
        dateDayFromDocument(
            second,
            "deadlineRaw",
            "deadlineAt",
        );

    if (
        dateDaysConflict(
            firstDeadline,
            secondDeadline,
        )
    ) {
        return false;
    }

    const firstOpenDate =
        dateDayFromDocument(
            first,
            "openDateRaw",
            "openDateAt",
        );

    const secondOpenDate =
        dateDayFromDocument(
            second,
            "openDateRaw",
            "openDateAt",
        );

    if (
        dateDaysConflict(
            firstOpenDate,
            secondOpenDate,
        )
    ) {
        return false;
    }

    if (
        ignoreNoisyYearConflict &&
        setsIntersect(
            issuerSignals(first),
            issuerSignals(second),
        )
    ) {
        return true;
    }

    const firstIdentity =
        measureIdentityForOpportunity(
            documentAsOpportunity(
                first,
            ),
        );

    const secondIdentity =
        measureIdentityForOpportunity(
            documentAsOpportunity(
                second,
            ),
        );

    if (
        measureIdentitiesAreCompatible(
            firstIdentity,
            secondIdentity,
        )
    ) {
        return true;
    }

    let corroborations = 0;

    if (
        setsIntersect(
            sourceSignals(first),
            sourceSignals(second),
        )
    ) {
        corroborations += 1;
    }

    if (
        setsIntersect(
            issuerSignals(first),
            issuerSignals(second),
        )
    ) {
        corroborations += 1;
    }

    if (
        setsIntersect(
            urlSignals(first),
            urlSignals(second),
        )
    ) {
        corroborations += 1;
    }

    if (
        firstDeadline &&
        secondDeadline &&
        firstDeadline ===
            secondDeadline
    ) {
        corroborations += 1;
    }

    if (
        firstOpenDate &&
        secondOpenDate &&
        firstOpenDate ===
            secondOpenDate
    ) {
        corroborations += 1;
    }

    if (
        textContainment(
            first.target,
            second.target,
        ) >= 0.65
    ) {
        corroborations += 1;
    }

    if (
        textContainment(
            first.aidForm,
            second.aidForm,
        ) >= 0.65
    ) {
        corroborations += 1;
    }

    if (
        textContainment(
            first.amount,
            second.amount,
        ) >= 0.7
    ) {
        corroborations += 1;
    }

    return corroborations >= 2;
}

function documentRichnessScore(
    doc: QueryDocumentSnapshot,
) {
    const data = doc.data();

    let score = 0;

    if (
        data.qualityExcluded !== true
    ) {
        score += 80;
    }

    if (
        data.linkAccess ===
        "public-detail"
    ) {
        score += 120;
    } else if (
        data.linkAccess ===
        "reserved-detail"
    ) {
        score += 70;
    }

    if (
        data.detailUrlQuality ===
        "official-external"
    ) {
        score += 110;
    } else if (
        data.detailUrlQuality ===
        "direct"
    ) {
        score += 80;
    }

    if (data.confidence === "high") {
        score += 60;
    } else if (
        data.confidence === "medium"
    ) {
        score += 35;
    }

    if (
        data.reviewRequired === false
    ) {
        score += 25;
    }

    if (
        data.deadlineAt instanceof
        Timestamp
    ) {
        score += 35;
    }

    for (
        const field of [
            "applicationUrl",
            "amount",
            "aidForm",
            "target",
            "evidence",
            "evidenceUrl",
            "description",
            "promoter",
            "territory",
        ]
    ) {
        if (
            meaningfulString(
                data[field],
            )
        ) {
            score += 8;
        }
    }

    return score;
}

function timestampMin(
    first: unknown,
    second: unknown,
) {
    const timestamps = [
        first,
        second,
    ].filter(
        (value): value is Timestamp =>
            value instanceof Timestamp,
    );

    if (timestamps.length === 0) {
        return null;
    }

    return timestamps.reduce(
        (earliest, current) =>
            current.toMillis() <
            earliest.toMillis()
                ? current
                : earliest,
    );
}

function timestampMax(
    first: unknown,
    second: unknown,
) {
    const timestamps = [
        first,
        second,
    ].filter(
        (value): value is Timestamp =>
            value instanceof Timestamp,
    );

    if (timestamps.length === 0) {
        return null;
    }

    return timestamps.reduce(
        (latest, current) =>
            current.toMillis() >
            latest.toMillis()
                ? current
                : latest,
    );
}

function unionStringsFromDocuments(
    docs: QueryDocumentSnapshot[],
    field: string,
) {
    return [
        ...new Set(
            docs.flatMap((doc) =>
                arrayStrings(
                    doc.get(field),
                ),
            ),
        ),
    ];
}

function sourceAliasIdFor(
    sourceEntryUrl: string,
    canonicalId: string,
) {
    return sha256(
        `gmail-v2|${sourceEntryUrl}|${canonicalId}`,
    ).slice(0, 40);
}

function duplicatePartitions(
    docs: QueryDocumentSnapshot[],
) {
    const partitions:
        QueryDocumentSnapshot[][] = [];

    for (const doc of docs) {
        const compatiblePartition =
            partitions.find(
                (partition) =>
                    partition.every(
                        (candidate) =>
                            strictSemanticDuplicateDocuments(
                                doc.data(),
                                candidate.data(),
                            ),
                    ),
            );

        if (compatiblePartition) {
            compatiblePartition.push(
                doc,
            );
        } else {
            partitions.push([
                doc,
            ]);
        }
    }

    return partitions.filter(
        (partition) =>
            partition.length > 1,
    );
}

async function mergeDuplicatePartition(
    docs: QueryDocumentSnapshot[],
) {
    const ordered = [
        ...docs,
    ].sort(
        (first, second) => {
            const richnessDifference =
                documentRichnessScore(
                    second,
                ) -
                documentRichnessScore(
                    first,
                );

            if (
                richnessDifference !== 0
            ) {
                return richnessDifference;
            }

            const firstSeen =
                first.get(
                    "firstSeenAt",
                );

            const secondSeen =
                second.get(
                    "firstSeenAt",
                );

            if (
                firstSeen instanceof
                    Timestamp &&
                secondSeen instanceof
                    Timestamp
            ) {
                return (
                    firstSeen.toMillis() -
                    secondSeen.toMillis()
                );
            }

            return first.id.localeCompare(
                second.id,
            );
        },
    );

    const winner = ordered[0];
    const losers = ordered.slice(1);

    let firstSeenAt =
        winner.get(
            "firstSeenAt",
        );

    let lastSeenAt =
        winner.get(
            "lastSeenAt",
        );

    for (const doc of losers) {
        firstSeenAt =
            timestampMin(
                firstSeenAt,
                doc.get(
                    "firstSeenAt",
                ),
            ) ?? firstSeenAt;

        lastSeenAt =
            timestampMax(
                lastSeenAt,
                doc.get(
                    "lastSeenAt",
                ),
            ) ?? lastSeenAt;
    }

    const mergedCanonicalIds = [
        ...new Set([
            ...arrayStrings(
                winner.get(
                    "mergedCanonicalIds",
                ),
            ),
            ...losers.flatMap(
                (loser) => [
                    loser.id,
                    ...arrayStrings(
                        loser.get(
                            "mergedCanonicalIds",
                        ),
                    ),
                ],
            ),
        ]),
    ];

    const patch:
        Record<string, unknown> = {
        sourceIds:
            unionStringsFromDocuments(
                ordered,
                "sourceIds",
            ),

        sourceLabels:
            unionStringsFromDocuments(
                ordered,
                "sourceLabels",
            ),

        sourceUrls:
            unionStringsFromDocuments(
                ordered,
                "sourceUrls",
            ),

        evidenceUrls:
            unionStringsFromDocuments(
                ordered,
                "evidenceUrls",
            ),

        applicationUrls:
            unionStringsFromDocuments(
                ordered,
                "applicationUrls",
            ),

        gmailRunIds:
            unionStringsFromDocuments(
                ordered,
                "gmailRunIds",
            ),

        gmailMessageIds:
            unionStringsFromDocuments(
                ordered,
                "gmailMessageIds",
            ),

        mergedCanonicalIds,

        duplicateCleanupVersion:
            "strict-semantic-v1",

        updatedAt:
            FieldValue.serverTimestamp(),
    };

    if (
        firstSeenAt instanceof Timestamp
    ) {
        patch.firstSeenAt =
            firstSeenAt;
    }

    if (
        lastSeenAt instanceof Timestamp
    ) {
        patch.lastSeenAt =
            lastSeenAt;
    }

    await winner.ref.set(
        patch,
        {
            merge: true,
        },
    );

    for (const loser of losers) {
        const aliases =
            await adminDb
                .collection(
                    GMAIL_SOURCE_ITEMS_COLLECTION,
                )
                .where(
                    "canonicalId",
                    "==",
                    loser.id,
                )
                .get();

        for (const alias of aliases.docs) {
            const sourceEntryUrl =
                meaningfulString(
                    alias.get(
                        "sourceEntryUrl",
                    ),
                );

            if (!sourceEntryUrl) {
                await alias.ref.set(
                    {
                        canonicalId:
                            winner.id,

                        mergedFromCanonicalId:
                            loser.id,

                        updatedAt:
                            FieldValue.serverTimestamp(),
                    },
                    {
                        merge: true,
                    },
                );

                continue;
            }

            const targetRef =
                adminDb
                    .collection(
                        GMAIL_SOURCE_ITEMS_COLLECTION,
                    )
                    .doc(
                        sourceAliasIdFor(
                            sourceEntryUrl,
                            winner.id,
                        ),
                    );

            const target =
                await targetRef.get();

            const aliasFirstSeen =
                timestampMin(
                    alias.get(
                        "firstSeenAt",
                    ),
                    target.get(
                        "firstSeenAt",
                    ),
                );

            const aliasLastSeen =
                timestampMax(
                    alias.get(
                        "lastSeenAt",
                    ),
                    target.get(
                        "lastSeenAt",
                    ),
                );

            const mergedAlias:
                Record<string, unknown> = {
                ...alias.data(),
                ...(target.exists
                    ? target.data()
                    : {}),

                canonicalId:
                    winner.id,

                mergedFromCanonicalId:
                    loser.id,

                updatedAt:
                    FieldValue.serverTimestamp(),
            };

            if (aliasFirstSeen) {
                mergedAlias.firstSeenAt =
                    aliasFirstSeen;
            }

            if (aliasLastSeen) {
                mergedAlias.lastSeenAt =
                    aliasLastSeen;
            }

            await targetRef.set(
                mergedAlias,
                {
                    merge: true,
                },
            );

            if (
                targetRef.id !==
                alias.id
            ) {
                await alias.ref.delete();
            }
        }

        await loser.ref.delete();
    }

    return {
        semanticKey:
            meaningfulString(
                winner.get(
                    "semanticKey",
                ),
            ),

        title:
            meaningfulString(
                winner.get(
                    "title",
                ),
            ),

        winnerCanonicalId:
            winner.id,

        removedCanonicalIds:
            losers.map(
                (loser) =>
                    loser.id,
            ),
    };
}

async function cleanupSemanticKeys(
    semanticKeys: string[],
) {
    const uniqueKeys = [
        ...new Set(
            semanticKeys.filter(Boolean),
        ),
    ];

    const mergedGroups: Array<{
        semanticKey: string | null;
        title: string | null;
        winnerCanonicalId: string;
        removedCanonicalIds: string[];
    }> = [];

    let documentsInspected = 0;

    for (const semanticKey of uniqueKeys) {
        const snapshot =
            await adminDb
                .collection(
                    OPPORTUNITIES_COLLECTION,
                )
                .where(
                    "semanticKey",
                    "==",
                    semanticKey,
                )
                .limit(25)
                .get();

        documentsInspected +=
            snapshot.size;

        if (
            snapshot.size < 2
        ) {
            continue;
        }

        for (
            const partition of duplicatePartitions(
                snapshot.docs,
            )
        ) {
            mergedGroups.push(
                await mergeDuplicatePartition(
                    partition,
                ),
            );
        }
    }

    return {
        semanticKeysChecked:
            uniqueKeys.length,

        documentsInspected,

        groupsMerged:
            mergedGroups.length,

        duplicatesRemoved:
            mergedGroups.reduce(
                (total, group) =>
                    total +
                    group
                        .removedCanonicalIds
                        .length,
                0,
            ),

        mergedGroups,
    };
}

/**
 * Chiamata dopo l'ingestione Gmail. Legge solo i documenti aggiornati di
 * recente, poi controlla l'intero piccolo gruppo con la stessa semanticKey.
 * Se qualcosa va storto, index.ts intercetta l'errore: la scansione AIDIT non
 * viene mai invalidata da questa manutenzione aggiuntiva.
 */
export async function cleanupRecentAiditDuplicates(
    now: Date,
) {
    const threshold =
        Timestamp.fromDate(
            new Date(
                now.getTime() -
                    RECENT_LOOKBACK_MINUTES *
                        60 *
                        1000,
            ),
        );

    const recent =
        await adminDb
            .collection(
                OPPORTUNITIES_COLLECTION,
            )
            .where(
                "updatedAt",
                ">=",
                threshold,
            )
            .get();

    const semanticKeys =
        recent.docs
            .map((doc) =>
                meaningfulString(
                    doc.get(
                        "semanticKey",
                    ),
                ),
            )
            .filter(
                (value): value is string =>
                    Boolean(value),
            );

    if (
        semanticKeys.length === 0
    ) {
        return {
            semanticKeysChecked: 0,
            documentsInspected: 0,
            groupsMerged: 0,
            duplicatesRemoved: 0,
            mergedGroups: [],
        };
    }

    const result =
        await cleanupSemanticKeys(
            semanticKeys,
        );

    if (
        result.duplicatesRemoved > 0
    ) {
        logger.info(
            "AIDIT recent duplicate cleanup completed",
            result,
        );
    }

    return result;
}

async function cleanupAllAiditDuplicates() {
    const snapshot =
        await adminDb
            .collection(
                OPPORTUNITIES_COLLECTION,
            )
            .where(
                "ingestionPipeline",
                "==",
                "gmail-v2",
            )
            .get();

    const semanticKeyCounts =
        new Map<string, number>();

    for (const doc of snapshot.docs) {
        const semanticKey =
            meaningfulString(
                doc.get(
                    "semanticKey",
                ),
            );

        if (!semanticKey) {
            continue;
        }

        semanticKeyCounts.set(
            semanticKey,
            (
                semanticKeyCounts.get(
                    semanticKey,
                ) ?? 0
            ) + 1,
        );
    }

    const duplicateSemanticKeys =
        [...semanticKeyCounts.entries()]
            .filter(
                ([, count]) =>
                    count > 1,
            )
            .map(
                ([semanticKey]) =>
                    semanticKey,
            );

    const result =
        await cleanupSemanticKeys(
            duplicateSemanticKeys,
        );

    return {
        catalogDocumentsBefore:
            snapshot.size,
        ...result,
    };
}

function requireAuthorizedCaller(
    request: {
        auth?: {
            uid: string;
            token: Record<
                string,
                unknown
            >;
        };
        data: unknown;
    },
) {
    const uid =
        request.auth?.uid;

    if (!uid) {
        throw new HttpsError(
            "unauthenticated",
            "Devi accedere ad AIDIT prima di eseguire la pulizia dei doppioni.",
        );
    }

    const email =
        typeof request.auth?.token
            .email === "string"
            ? request.auth.token.email
                  .trim()
                  .toLowerCase()
            : "";

    if (
        !ALLOWED_EMAILS.has(email)
    ) {
        throw new HttpsError(
            "permission-denied",
            "Questo account non è autorizzato a pulire il catalogo AIDIT.",
        );
    }

    const confirmation =
        typeof request.data ===
            "object" &&
        request.data !== null &&
        "confirmation" in
            request.data &&
        typeof request.data
            .confirmation === "string"
            ? request.data
                  .confirmation
            : "";

    if (
        confirmation !==
        REQUIRED_CONFIRMATION
    ) {
        throw new HttpsError(
            "failed-precondition",
            "Conferma di sicurezza non valida.",
        );
    }

    return {
        uid,
        email,
    };
}

export const cleanupAiditDuplicateOpportunities =
    onCall(
        {
            region: REGION,
            memory: "512MiB",
            timeoutSeconds: 540,
            maxInstances: 1,
            concurrency: 1,
        },
        async (request) => {
            const caller =
                requireAuthorizedCaller(
                    request,
                );

            const maintenanceRef =
                adminDb
                    .collection(
                        "backendMaintenance",
                    )
                    .doc(
                        "aidit-duplicate-cleanup",
                    );

            await maintenanceRef.set(
                {
                    status:
                        "PROCESSING",

                    requestedByUid:
                        caller.uid,

                    requestedByEmail:
                        caller.email,

                    startedAt:
                        FieldValue.serverTimestamp(),

                    completedAt: null,

                    lastError:
                        FieldValue.delete(),
                },
                {
                    merge: true,
                },
            );

            try {
                const result =
                    await cleanupAllAiditDuplicates();

                await maintenanceRef.set(
                    {
                        status:
                            "COMPLETED",

                        ...result,

                        completedAt:
                            FieldValue.serverTimestamp(),
                    },
                    {
                        merge: true,
                    },
                );

                logger.info(
                    "AIDIT full duplicate cleanup completed",
                    {
                        uid:
                            caller.uid,

                        email:
                            caller.email,

                        ...result,
                    },
                );

                return {
                    ok: true,
                    ...result,
                };
            } catch (error) {
                const message =
                    error instanceof Error
                        ? error.message
                        : String(error);

                await maintenanceRef.set(
                    {
                        status:
                            "FAILED",

                        lastError:
                            message,

                        failedAt:
                            FieldValue.serverTimestamp(),
                    },
                    {
                        merge: true,
                    },
                );

                logger.error(
                    "AIDIT full duplicate cleanup failed",
                    {
                        uid:
                            caller.uid,

                        email:
                            caller.email,

                        error:
                            message,
                    },
                );

                throw new HttpsError(
                    "internal",
                    "Pulizia dei doppioni AIDIT non riuscita.",
                );
            }
        },
    );