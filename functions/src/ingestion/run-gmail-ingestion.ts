import {
    FieldValue,
    Timestamp,
} from "firebase-admin/firestore";

import * as logger from "firebase-functions/logger";

import {
    AIDIT_GMAIL_MAILBOX,
    AIDIT_GMAIL_OAUTH,
    GMAIL_MESSAGES_COLLECTION,
    GMAIL_RUNS_COLLECTION,
    GMAIL_SOURCE_ITEMS_COLLECTION,
} from "../config/gmail.js";

import {
    getGmailAccessToken,
    getGmailMessage,
    listAiditGmailMessageIds,
} from "../gmail/client.js";

import {
    isAiditGmailEnvelope,
    parseGmailEnvelope,
} from "../gmail/message.js";

import {
    adminDb as db,
} from "../lib/firebase-admin.js";

import {
    normalizeForMatch,
    sha256,
    stableNumericId,
} from "../lib/text.js";

import {
    ensureLegacyScraperDataPurged,
} from "../maintenance/purge-legacy-scraper.js";

import {
    deadlinePresentationForOpportunity,
    deadlinePresentationFromDocument,
    deadlinePresentationRank,
    ensureGmailV2CatalogReconciled,
    meaningfulString,
    semanticKeyForOpportunity,
} from "./gmail-v2-catalog.js";

import {
    ensureGmailV4CatalogReconciled,
    findCanonicalByMeasureIdentity,
    measureIdentitiesAreCompatible,
    measureIdentitiesReferToSameSpecificPage,
    measureIdentityForOpportunity,
    normalizedOpportunityStatus,
    opportunityQualityRejectionReason,
    opportunityTypeMetadata,
    verificationMetadata,
} from "./gmail-v4-quality.js";

import {
    AiditPermanentMessageError,
    buildOpportunityDedupeKey,
    buildOpportunityDescription,
    normalizeOpportunityUrl,
    parseAiditScanV2,
    validateSubjectAgainstScan,
    type AiditOpportunity,
    type AiditScanV2,
} from "./aidit-scan-v2.js";

const OPPORTUNITIES_COLLECTION =
    "opportunities";

const MAX_MESSAGE_ATTEMPTS = 5;
const INGESTION_VERSION = 5;

interface ParserRecoveryOptions {
    retryRejected?: boolean;
    recoveryVersion?: string;
}

interface RunGmailIngestionOptions
    extends ParserRecoveryOptions {
    dateFilter?: string;
}

/*
 * Messaggi validi rifiutati dalla versione precedente del parser.
 *
 * Sono riprovati una sola volta dopo il deploy della correzione. Appena
 * vengono elaborati, il normale stato PROCESSED torna a impedirne ulteriori
 * esecuzioni. La whitelist evita di riaprire indiscriminatamente tutti i
 * messaggi storicamente rifiutati per motivi realmente permanenti.
 */
const RECOVERABLE_REJECTED_MESSAGE_IDS =
    new Set([
        "19fd2570fe2dd36f",
        "19fd28faaf982532",
        "19fd2901a0080493",
    ]);

function parseIsoDate(
    value: string | null,
) {
    if (!value) {
        return null;
    }

    const date = new Date(value);

    return Number.isNaN(
        date.getTime(),
    )
        ? null
        : date;
}

function confidenceRank(
    value: unknown,
) {
    if (value === "high") {
        return 3;
    }

    if (value === "medium") {
        return 2;
    }

    if (value === "low") {
        return 1;
    }

    return 0;
}

function urlQualityRank(
    value: unknown,
) {
    if (
        value === "official-external"
    ) {
        return 3;
    }

    if (value === "direct") {
        return 2;
    }

    if (value === "listing") {
        return 1;
    }

    return 0;
}

function linkAccessRank(
    value: unknown,
) {
    if (value === "public-detail") {
        return 3;
    }

    if (value === "reserved-detail") {
        return 2;
    }

    if (value === "public-listing") {
        return 1;
    }

    return 0;
}

function statusRank(
    value: unknown,
) {
    if (value === "OPEN") {
        return 3;
    }

    if (value === "UPCOMING") {
        return 2;
    }

    if (value === "UNKNOWN") {
        return 1;
    }

    return 0;
}

function sourceIdFor(
    sourceName: string,
) {
    return (
        `gmail-` +
        sha256(
            normalizeForMatch(
                sourceName,
            ),
        ).slice(
            0,
            20,
        )
    );
}

function aliasIdFor(
    sourceEntryUrl: string,
    canonicalId: string,
) {
    return sha256(
        `gmail-v2|${sourceEntryUrl}|${canonicalId}`,
    ).slice(
        0,
        40,
    );
}

function canonicalIdForDedupeKey(
    dedupeKey: string,
) {
    return (
        `opp-` +
        sha256(dedupeKey).slice(
            0,
            32,
        )
    );
}

function documentIdentity(
    existing:
        FirebaseFirestore.DocumentSnapshot,
) {
    return measureIdentityForOpportunity({
        title:
            meaningfulString(
                existing.get("title"),
            ) ??
            "Opportunità senza titolo",

        detailUrl:
            meaningfulString(
                existing.get("sourceUrl"),
            ) ??
            "https://invalid.local",

        detailUrlQuality:
            existing.get(
                "detailUrlQuality",
            ) === "direct" ||
            existing.get(
                "detailUrlQuality",
            ) === "official-external"
                ? existing.get(
                      "detailUrlQuality",
                  )
                : "listing",

        linkAccess:
            existing.get(
                "linkAccess",
            ) === "public-detail" ||
            existing.get(
                "linkAccess",
            ) === "reserved-detail"
                ? existing.get(
                      "linkAccess",
                  )
                : "public-listing",

        evidenceUrl:
            meaningfulString(
                existing.get(
                    "evidenceUrl",
                ),
            ) ??
            meaningfulString(
                existing.get(
                    "listingUrl",
                ),
            ) ??
            "https://invalid.local",

        applicationUrl:
            meaningfulString(
                existing.get(
                    "applicationUrl",
                ),
            ),

        sourceName:
            meaningfulString(
                existing.get("source"),
            ) ??
            "Fonte non disponibile",

        sourceEntryUrl:
            meaningfulString(
                existing.get(
                    "listingUrl",
                ),
            ) ??
            "https://invalid.local",

        issuer:
            meaningfulString(
                existing.get("promoter"),
            ),

        status:
            existing.get("aiStatus") ===
                "OPEN" ||
            existing.get("aiStatus") ===
                "UPCOMING"
                ? existing.get(
                      "aiStatus",
                  )
                : "UNKNOWN",

        publishedAt: null,
        openDate: null,

        deadline:
            meaningfulString(
                existing.get(
                    "deadlineRaw",
                ),
            ),

        territory:
            meaningfulString(
                existing.get(
                    "territory",
                ),
            ),

        target:
            meaningfulString(
                existing.get("target"),
            ),

        category:
            meaningfulString(
                existing.get(
                    "category",
                ),
            ),

        amount:
            meaningfulString(
                existing.get("amount"),
            ),

        aidForm:
            meaningfulString(
                existing.get(
                    "aidForm",
                ),
            ),

        purpose:
            meaningfulString(
                existing.get(
                    "description",
                ),
            ),

        confidence:
            existing.get(
                "confidence",
            ) === "high" ||
            existing.get(
                "confidence",
            ) === "medium"
                ? existing.get(
                      "confidence",
                  )
                : "low",

        reviewRequired:
            existing.get(
                "reviewRequired",
            ) === true,

        evidence:
            meaningfulString(
                existing.get(
                    "evidence",
                ),
            ) ?? "",
    });
}

async function compatibleDocumentFromQuery(
    snapshot:
        FirebaseFirestore.QuerySnapshot,

    opportunity: AiditOpportunity,

    sameSpecificPage = false,
) {
    const incomingIdentity =
        measureIdentityForOpportunity(
            opportunity,
        );

    for (
        const doc of snapshot.docs
    ) {
        const existingIdentity =
            documentIdentity(doc);

        if (
            sameSpecificPage
                ? measureIdentitiesReferToSameSpecificPage(
                      incomingIdentity,
                      existingIdentity,
                  )
                : measureIdentitiesAreCompatible(
                      incomingIdentity,
                      existingIdentity,
                  )
        ) {
            return doc.id;
        }
    }

    return null;
}

async function findCanonicalId(
    opportunity: AiditOpportunity,
    dedupeKey: string,
) {
    const normalizedDetailUrl =
        normalizeOpportunityUrl(
            opportunity.detailUrl,
        );

    /*
     * Un URL di dettaglio specifico può essere condiviso da repliche della
     * stessa misura. Non usiamo invece listing generici, perché una sola pagina
     * può contenere decine di bandi differenti.
     */
    if (
        normalizedDetailUrl &&
        opportunity.linkAccess !==
            "public-listing"
    ) {
        const sameDetail =
            await db
                .collection(
                    OPPORTUNITIES_COLLECTION,
                )
                .where(
                    "sourceUrl",
                    "==",
                    normalizedDetailUrl,
                )
                .limit(20)
                .get();

        const compatibleDetail =
            await compatibleDocumentFromQuery(
                sameDetail,
                opportunity,
                true,
            );

        if (compatibleDetail) {
            return compatibleDetail;
        }
    }

    const sameDedupeKey =
        await db
            .collection(
                OPPORTUNITIES_COLLECTION,
            )
            .where(
                "dedupeKey",
                "==",
                dedupeKey,
            )
            .limit(1)
            .get();

    if (!sameDedupeKey.empty) {
        return sameDedupeKey.docs[0].id;
    }

    const semanticKey =
        semanticKeyForOpportunity(
            opportunity,
        );

    if (semanticKey) {
        const sameSemanticKey =
            await db
                .collection(
                    OPPORTUNITIES_COLLECTION,
                )
                .where(
                    "semanticKey",
                    "==",
                    semanticKey,
                )
                .limit(20)
                .get();

        const compatibleSemantic =
            await compatibleDocumentFromQuery(
                sameSemanticKey,
                opportunity,
            );

        if (compatibleSemantic) {
            return compatibleSemantic;
        }
    }

    const sameMeasure =
        await findCanonicalByMeasureIdentity(
            opportunity,
        );

    if (sameMeasure) {
        return sameMeasure;
    }

    /*
     * Il fallback deve includere titolo, ente e territorio. Usare soltanto il
     * core della misura faceva collidere bandi diversi con parole simili.
     * L'applicationUrl non è mai una chiave di identità: portali come
     * restart.infocamere.it o DGCOL sono condivisi da molte misure.
     */
    return canonicalIdForDedupeKey(
        dedupeKey,
    );
}

function opportunityPrimaryScore(
    opportunity: AiditOpportunity,
) {
    const deadline =
        deadlinePresentationForOpportunity(
            opportunity,
        );

    let score =
        linkAccessRank(
            opportunity.linkAccess,
        ) *
            120 +
        urlQualityRank(
            opportunity.detailUrlQuality,
        ) *
            80 +
        confidenceRank(
            opportunity.confidence,
        ) *
            45 +
        deadlinePresentationRank(
            deadline.presentation,
        ) *
            18 +
        statusRank(
            opportunity.status,
        ) *
            10;

    if (!opportunity.reviewRequired) {
        score += 30;
    }

    if (opportunity.evidenceUrl) {
        score += 30;
    }

    if (opportunity.applicationUrl) {
        score += 20;
    }

    for (
        const value of [
            opportunity.amount,
            opportunity.aidForm,
            opportunity.target,
            opportunity.evidence,
            opportunity.issuer,
            opportunity.territory,
            opportunity.purpose,
        ]
    ) {
        if (meaningfulString(value)) {
            score += 8;
        }
    }

    return score;
}

function existingPrimaryScore(
    existing:
        FirebaseFirestore.DocumentSnapshot,
) {
    if (!existing.exists) {
        return -1;
    }

    let score =
        linkAccessRank(
            existing.get(
                "linkAccess",
            ),
        ) *
            120 +
        urlQualityRank(
            existing.get(
                "detailUrlQuality",
            ),
        ) *
            80 +
        confidenceRank(
            existing.get(
                "confidence",
            ),
        ) *
            45 +
        deadlinePresentationRank(
            deadlinePresentationFromDocument(
                existing,
            ),
        ) *
            18 +
        statusRank(
            existing.get("aiStatus"),
        ) *
            10;

    if (
        existing.get(
            "reviewRequired",
        ) === false
    ) {
        score += 30;
    }

    for (
        const field of [
            "evidenceUrl",
            "applicationUrl",
            "amount",
            "aidForm",
            "target",
            "evidence",
            "promoter",
            "territory",
            "description",
        ]
    ) {
        if (
            meaningfulString(
                existing.get(field),
            )
        ) {
            score +=
                field === "evidenceUrl"
                    ? 30
                    : field ===
                        "applicationUrl"
                      ? 20
                      : 8;
        }
    }

    return score;
}

function shouldReplacePrimarySource(
    existing:
        FirebaseFirestore.DocumentSnapshot,

    opportunity: AiditOpportunity,
    now: Date,
) {
    if (!existing.exists) {
        return true;
    }

    const existingSourceUrl =
        normalizeOpportunityUrl(
            meaningfulString(
                existing.get(
                    "sourceUrl",
                ),
            ),
        );

    const incomingSourceUrl =
        normalizeOpportunityUrl(
            opportunity.detailUrl,
        );

    /* La stessa pagina aggiorna sempre il proprio record atomico. */
    if (
        existingSourceUrl &&
        existingSourceUrl ===
            incomingSourceUrl
    ) {
        return true;
    }

    const existingDeadlineAt =
        existing.get("deadlineAt");

    const incomingDeadline =
        deadlinePresentationForOpportunity(
            opportunity,
        );

    if (
        existingDeadlineAt instanceof
            Timestamp &&
        existingDeadlineAt.toMillis() <
            now.getTime() &&
        incomingDeadline.parsed &&
        incomingDeadline.parsed.date.getTime() >
            now.getTime()
    ) {
        return true;
    }

    return (
        opportunityPrimaryScore(
            opportunity,
        ) >
        existingPrimaryScore(existing)
    );
}

async function upsertOpportunity(
    scan: AiditScanV2,
    rawOpportunity: AiditOpportunity,
    gmailMessageId: string,
    now: Date,
) {
    const normalizedStatus =
        normalizedOpportunityStatus(
            rawOpportunity,
            now,
        );

    const opportunity:
        AiditOpportunity = {
        ...rawOpportunity,

        status: normalizedStatus,

        reviewRequired:
            rawOpportunity.reviewRequired ||
            normalizedStatus ===
                "UNKNOWN" ||
            rawOpportunity.linkAccess ===
                "public-listing",
    };

    const dedupeKey =
        buildOpportunityDedupeKey(
            opportunity,
        );

    const semanticKey =
        semanticKeyForOpportunity(
            opportunity,
        );

    const canonicalId =
        await findCanonicalId(
            opportunity,
            dedupeKey,
        );

    const opportunityRef = db
        .collection(
            OPPORTUNITIES_COLLECTION,
        )
        .doc(canonicalId);

    const existing =
        await opportunityRef.get();

    const replacePrimary =
        shouldReplacePrimarySource(
            existing,
            opportunity,
            now,
        );

    const sourceUrl =
        normalizeOpportunityUrl(
            opportunity.detailUrl,
        ) ??
        opportunity.detailUrl;

    const evidenceUrl =
        normalizeOpportunityUrl(
            opportunity.evidenceUrl,
        ) ??
        opportunity.evidenceUrl;

    const applicationUrl =
        normalizeOpportunityUrl(
            opportunity.applicationUrl,
        );

    const sourceId =
        sourceIdFor(
            opportunity.sourceName,
        );

    const deadline =
        deadlinePresentationForOpportunity(
            opportunity,
        );

    const publishedAt =
        parseIsoDate(
            opportunity.publishedAt,
        );

    const openDateAt =
        parseIsoDate(
            opportunity.openDate,
        );

    const amount =
        meaningfulString(
            opportunity.amount,
        ) ??
        meaningfulString(
            opportunity.aidForm,
        ) ??
        "Da verificare";

    const identity =
        measureIdentityForOpportunity(
            opportunity,
        );

    const opportunityType =
        opportunityTypeMetadata({
            title: opportunity.title,
            category: opportunity.category,
            aidForm: opportunity.aidForm,
            purpose: opportunity.purpose,
        });

    const verification =
        verificationMetadata(
            opportunity.status,
        );

    const userFacing = {
        title: opportunity.title,

        description:
            buildOpportunityDescription(
                opportunity,
            ),

        category:
            opportunity.category ??
            "Da verificare",

        amount,

        deadline:
            deadline.presentation.label,

        deadlineValue:
            deadline.presentation.value,

        status:
            "active" as const,

        promoter:
            opportunity.issuer ??
            opportunity.sourceName,
    };

    const contentHash =
        sha256(
            JSON.stringify({
                ...userFacing,
                sourceUrl,
                evidenceUrl,
                applicationUrl,

                linkAccess:
                    opportunity.linkAccess,

                detailUrlQuality:
                    opportunity.detailUrlQuality,

                confidence:
                    opportunity.confidence,

                reviewRequired:
                    opportunity.reviewRequired,

                aiStatus:
                    opportunity.status,

                deadlineRaw:
                    opportunity.deadline,

                openDate:
                    opportunity.openDate,

                publishedAt:
                    opportunity.publishedAt,
            }),
        );

    const provenancePayload:
        Record<string, unknown> = {
        ingestionPipeline:
            "gmail-v2",

        ingestionVersion:
            INGESTION_VERSION,

        qualityExcluded:
            FieldValue.delete(),

        qualityExcludedReason:
            FieldValue.delete(),

        sourceIds:
            FieldValue.arrayUnion(
                sourceId,
            ),

        sourceLabels:
            FieldValue.arrayUnion(
                opportunity.sourceName,
            ),

        sourceUrls:
            FieldValue.arrayUnion(
                sourceUrl,
            ),

        evidenceUrls:
            FieldValue.arrayUnion(
                evidenceUrl,
            ),

        gmailRunIds:
            FieldValue.arrayUnion(
                scan.runId,
            ),

        gmailMessageIds:
            FieldValue.arrayUnion(
                gmailMessageId,
            ),

        firstSeenAt:
            existing.exists
                ? existing.get(
                      "firstSeenAt",
                  ) ??
                  Timestamp.fromDate(
                      now,
                  )
                : Timestamp.fromDate(
                      now,
                  ),

        lastSeenAt:
            Timestamp.fromDate(now),

        status: "active",

        expiredReason:
            FieldValue.delete(),

        updatedAt:
            FieldValue.serverTimestamp(),
    };

    if (applicationUrl) {
        provenancePayload.applicationUrls =
            FieldValue.arrayUnion(
                applicationUrl,
            );
    }

    if (replacePrimary) {
        await opportunityRef.set(
            {
                ...provenancePayload,
                ...userFacing,

                id:
                    stableNumericId(
                        canonicalId,
                    ),

                canonicalId,
                dedupeKey,
                semanticKey,

                measureCoreKey:
                    identity.measureCoreKey,

                issuerKeys:
                    identity.issuerKeys,

                territoryKey:
                    identity.territoryKey,

                editionKeys:
                    identity.editionKeys,

                programKeys:
                    identity.programKeys,

                titleTokens:
                    identity.titleTokens,

                identityKeys:
                    identity.identityKeys,

                ...opportunityType,
                ...verification,

                aiStatus:
                    opportunity.status,

                applicationUrl,
                sourceId,

                sourceKind:
                    "gmail-ai",

                source:
                    opportunity.sourceName,

                sourceUrl,
                evidenceUrl,

                linkAccess:
                    opportunity.linkAccess,

                listingUrl:
                    opportunity.sourceEntryUrl,

                detailUrlQuality:
                    opportunity.detailUrlQuality,

                confidence:
                    opportunity.confidence,

                reviewRequired:
                    opportunity.reviewRequired,

                evidence:
                    opportunity.evidence,

                aidForm:
                    opportunity.aidForm,

                territory:
                    opportunity.territory,

                target:
                    opportunity.target,

                deadlineAt:
                    deadline.parsed
                        ? Timestamp.fromDate(
                              deadline.parsed
                                  .date,
                          )
                        : null,

                deadlineRaw:
                    opportunity.deadline,

                deadlinePrecision:
                    deadline.parsed
                        ?.precision ?? null,

                deadlineSemanticKind:
                    deadline.presentation
                        .semanticKind,

                publishedAt:
                    publishedAt
                        ? Timestamp.fromDate(
                              publishedAt,
                          )
                        : null,

                openDateAt:
                    openDateAt
                        ? Timestamp.fromDate(
                              openDateAt,
                          )
                        : null,

                contentHash,

                primaryRunId:
                    scan.runId,

                primaryGmailMessageId:
                    gmailMessageId,
            },
            {
                merge: true,
            },
        );
    } else {
        /*
         * Nessun campo descrittivo viene preso da un candidato secondario.
         * Conserviamo soltanto la provenienza e l'ultima ricomparsa. Questo
         * impedisce schede Frankenstein con titolo, date e territorio di bandi
         * differenti.
         */
        await opportunityRef.set(
            provenancePayload,
            {
                merge: true,
            },
        );
    }

    const aliasRef = db
        .collection(
            GMAIL_SOURCE_ITEMS_COLLECTION,
        )
        .doc(
            aliasIdFor(
                opportunity.sourceEntryUrl,
                canonicalId,
            ),
        );

    const aliasSnapshot =
        await aliasRef.get();

    await aliasRef.set(
        {
            pipelineId:
                scan.pipelineId,

            canonicalId,
            sourceId,

            sourceName:
                opportunity.sourceName,

            sourceEntryUrl:
                opportunity.sourceEntryUrl,

            detailUrl: sourceUrl,

            detailUrlQuality:
                opportunity.detailUrlQuality,

            linkAccess:
                opportunity.linkAccess,

            evidenceUrl,
            applicationUrl,

            classification:
                "opportunity",

            activeInListing: true,

            firstSeenAt:
                aliasSnapshot.exists
                    ? aliasSnapshot.get(
                          "firstSeenAt",
                      ) ??
                      Timestamp.fromDate(
                          now,
                      )
                    : Timestamp.fromDate(
                          now,
                      ),

            lastSeenAt:
                Timestamp.fromDate(now),

            lastRunId:
                scan.runId,

            taskPart:
                scan.taskPart,

            subPart:
                scan.subPart,

            cycle:
                scan.cycle,

            updatedAt:
                FieldValue.serverTimestamp(),
        },
        {
            merge: true,
        },
    );

    return canonicalId;
}

async function markMissingAliases(
    scan: AiditScanV2,
    now: Date,
) {
    /*
     * La mancata ricomparsa in una singola scansione AI non prova che
     * un'opportunità sia chiusa. Listing, paginazioni, cache e risultati
     * possono variare tra due run consecutive.
     *
     * Le opportunità scadono soltanto per una deadline realmente superata.
     * Manteniamo questa funzione per compatibilità con il report delle run,
     * ma non disattiviamo più alias e record canonici per semplice assenza.
     */
    void scan;
    void now;

    return 0;
}

async function expirePastDeadlines(
    now: Date,
) {
    const snapshot =
        await db
            .collection(
                OPPORTUNITIES_COLLECTION,
            )
            .where(
                "deadlineAt",
                "<",
                Timestamp.fromDate(
                    now,
                ),
            )
            .limit(250)
            .get();

    const activeDocs =
        snapshot.docs.filter(
            (doc) =>
                doc.get("status") ===
                "active",
        );

    await Promise.all(
        activeDocs.map(
            (doc) =>
                doc.ref.set(
                    {
                        status: "expired",

                        expiredReason:
                            "deadline_passed",

                        updatedAt:
                            FieldValue.serverTimestamp(),
                    },
                    {
                        merge: true,
                    },
                ),
        ),
    );

    return activeDocs.length;
}

async function ingestScan(
    scan: AiditScanV2,
    gmailMessageId: string,
    gmailSubject: string,
    now: Date,
) {
    const runRef = db
        .collection(
            GMAIL_RUNS_COLLECTION,
        )
        .doc(scan.runId);

    const existingRun =
        await runRef.get();

    if (
        existingRun.exists &&
        existingRun.get("status") ===
            "PROCESSED"
    ) {
        return {
            duplicateRun: true,
            opportunitiesProcessed: 0,
            opportunitiesRejectedByQuality: 0,
            aliasesExpired: 0,
        };
    }

    await runRef.set(
        {
            status: "PROCESSING",
            schema: scan.schema,
            pipelineId: scan.pipelineId,
            taskPart: scan.taskPart,
            subPart: scan.subPart,
            cycle: scan.cycle,
            scanStatus: scan.scanStatus,
            scheduledAt: scan.scheduledAt,
            scannedAt: scan.scannedAt,
            gmailMessageId,
            gmailSubject,

            endpointsAssigned:
                scan.endpointsAssigned,

            endpointsCompleted:
                scan.endpointsCompleted,

            endpointsFailed:
                scan.endpointsFailed,

            sourcesAssigned:
                scan.sourcesAssigned,

            sourcesCompleted:
                scan.sourcesCompleted,

            sourcesPartial:
                scan.sourcesPartial,

            sourcesFailed:
                scan.sourcesFailed,

            sourceReports:
                scan.sourceReports,

            scanErrors: scan.errors,

            processingStartedAt:
                Timestamp.fromDate(now),

            updatedAt:
                FieldValue.serverTimestamp(),
        },
        {
            merge: true,
        },
    );

    const canonicalIds =
        new Set<string>();

    let opportunitiesRejectedByQuality =
        0;

    for (
        const opportunity of scan.opportunities
    ) {
        const normalizedStatus =
            normalizedOpportunityStatus(
                opportunity,
                now,
            );

        const normalizedOpportunity:
            AiditOpportunity = {
            ...opportunity,

            status:
                normalizedStatus,

            reviewRequired:
                opportunity.reviewRequired ||
                normalizedStatus ===
                    "UNKNOWN" ||
                opportunity.linkAccess ===
                    "public-listing",
        };

        const rejectionReason =
            opportunityQualityRejectionReason(
                normalizedOpportunity,
                now,
            );

        if (rejectionReason) {
            opportunitiesRejectedByQuality +=
                1;

            logger.info(
                "AIDIT opportunity excluded by V5 quality gate",
                {
                    runId: scan.runId,

                    title:
                        opportunity.title,

                    sourceName:
                        opportunity.sourceName,

                    reason:
                        rejectionReason,
                },
            );

            continue;
        }

        const canonicalId =
            await upsertOpportunity(
                scan,
                normalizedOpportunity,
                gmailMessageId,
                now,
            );

        canonicalIds.add(
            canonicalId,
        );
    }

    const aliasesExpired =
        await markMissingAliases(
            scan,
            now,
        );

    await runRef.set(
        {
            status: "PROCESSED",

            opportunitiesReceived:
                scan.opportunities.length,

            opportunitiesRejectedByQuality,

            opportunitiesAccepted:
                scan.opportunities.length -
                opportunitiesRejectedByQuality,

            canonicalOpportunitiesTouched:
                canonicalIds.size,

            aliasesExpired,

            processedAt:
                FieldValue.serverTimestamp(),

            updatedAt:
                FieldValue.serverTimestamp(),
        },
        {
            merge: true,
        },
    );

    return {
        duplicateRun: false,

        opportunitiesProcessed:
            scan.opportunities.length -
            opportunitiesRejectedByQuality,

        opportunitiesRejectedByQuality,
        aliasesExpired,
    };
}

async function processMessage(
    accessToken: string,
    messageId: string,
    now: Date,
    options: ParserRecoveryOptions = {},
) {
    const messageRef = db
        .collection(
            GMAIL_MESSAGES_COLLECTION,
        )
        .doc(messageId);

    const previous =
        await messageRef.get();

    const previousStatus =
        previous.exists
            ? previous.get("status")
            : null;

    const attempts =
        previous.exists &&
        typeof previous.get(
            "attempts",
        ) === "number"
            ? previous.get("attempts")
            : 0;

    const recoveryAlreadyAttempted =
        Boolean(
            options.recoveryVersion &&
            previous.exists &&
            previous.get(
                "parserRecoveryVersion",
            ) === options.recoveryVersion,
        );

    const retryRejectedMessage =
        previousStatus ===
            "REJECTED" &&
        (
            RECOVERABLE_REJECTED_MESSAGE_IDS.has(
                messageId,
            ) ||
            (
                options.retryRejected === true &&
                !recoveryAlreadyAttempted
            )
        );

    if (
        previousStatus ===
            "PROCESSED" ||
        (
            previousStatus ===
                "REJECTED" &&
            !retryRejectedMessage
        ) ||
        previousStatus ===
            "DEAD_LETTER"
    ) {
        return {
            status:
                "skipped" as const,
        };
    }

    if (retryRejectedMessage) {
        logger.info(
            "AIDIT retrying previously rejected Gmail message after parser fix",
            {
                messageId,
                previousError:
                    previous.exists
                        ? previous.get(
                              "lastError",
                          ) ?? null
                        : null,
            },
        );
    }

    if (
        attempts >=
        MAX_MESSAGE_ATTEMPTS
    ) {
        await messageRef.set(
            {
                status: "DEAD_LETTER",

                updatedAt:
                    FieldValue.serverTimestamp(),
            },
            {
                merge: true,
            },
        );

        return {
            status:
                "skipped" as const,
        };
    }

    await messageRef.set(
        {
            status: "PROCESSING",

            attempts:
                attempts + 1,

            lastAttemptAt:
                Timestamp.fromDate(now),

            ...(
                retryRejectedMessage &&
                options.recoveryVersion
                    ? {
                          parserRecoveryVersion:
                              options.recoveryVersion,
                          parserRecoveryRequestedAt:
                              FieldValue.serverTimestamp(),
                      }
                    : {}
            ),

            updatedAt:
                FieldValue.serverTimestamp(),
        },
        {
            merge: true,
        },
    );

    try {
        const rawMessage =
            await getGmailMessage(
                accessToken,
                messageId,
            );

        const envelope =
            parseGmailEnvelope(
                rawMessage,
            );

        if (
            !isAiditGmailEnvelope(
                envelope,
            )
        ) {
            await messageRef.set(
                {
                    status: "REJECTED",

                    rejectionReason:
                        "sender_recipient_or_subject_filter_failed",

                    subject:
                        envelope.subject,

                    from:
                        envelope.from,

                    to:
                        envelope.to,

                    updatedAt:
                        FieldValue.serverTimestamp(),
                },
                {
                    merge: true,
                },
            );

            return {
                status:
                    "rejected" as const,
            };
        }

        const scan =
            parseAiditScanV2(
                envelope.body,
            );

        validateSubjectAgainstScan(
            envelope.subject,
            scan,
        );

        const result =
            await ingestScan(
                scan,
                messageId,
                envelope.subject,
                now,
            );

        await messageRef.set(
            {
                status: "PROCESSED",

                subject:
                    envelope.subject,

                from:
                    envelope.from,

                to:
                    envelope.to,

                threadId:
                    envelope.threadId,

                gmailInternalDate:
                    envelope.internalDate
                        ? Timestamp.fromDate(
                              envelope.internalDate,
                          )
                        : null,

                runId: scan.runId,

                taskPart:
                    scan.taskPart,

                subPart:
                    scan.subPart,

                cycle:
                    scan.cycle,

                scanStatus:
                    scan.scanStatus,

                duplicateRun:
                    result.duplicateRun,

                opportunitiesProcessed:
                    result.opportunitiesProcessed,

                processedAt:
                    FieldValue.serverTimestamp(),

                recoveredFromRejected:
                    retryRejectedMessage,

                rejectionReason:
                    FieldValue.delete(),

                lastError:
                    FieldValue.delete(),

                updatedAt:
                    FieldValue.serverTimestamp(),
            },
            {
                merge: true,
            },
        );

        return {
            status:
                "processed" as const,

            ...result,
        };
    } catch (error) {
        const message =
            error instanceof Error
                ? error.message
                : String(error);

        const permanent =
            error instanceof
            AiditPermanentMessageError;

        await messageRef.set(
            {
                status:
                    permanent
                        ? "REJECTED"
                        : attempts + 1 >=
                            MAX_MESSAGE_ATTEMPTS
                          ? "DEAD_LETTER"
                          : "FAILED",

                lastError: message,

                updatedAt:
                    FieldValue.serverTimestamp(),
            },
            {
                merge: true,
            },
        );

        if (permanent) {
            logger.warn(
                "AIDIT Gmail message rejected",
                {
                    messageId,
                    error: message,
                },
            );

            return {
                status:
                    "rejected" as const,
            };
        }

        throw error;
    }
}

export async function runGmailIngestion(
    options: RunGmailIngestionOptions = {},
) {
    const startedAt = Date.now();
    const now = new Date();

    const config =
        AIDIT_GMAIL_OAUTH.value();

    if (
        !config ||
        typeof config.clientId !==
            "string" ||
        typeof config.clientSecret !==
            "string" ||
        typeof config.refreshToken !==
            "string" ||
        !config.clientId ||
        !config.clientSecret ||
        !config.refreshToken
    ) {
        throw new Error(
            "Secret AIDIT_GMAIL_OAUTH mancante o incompleto.",
        );
    }

    const accessToken =
        await getGmailAccessToken(
            config,
        );

    await ensureLegacyScraperDataPurged();

    await ensureGmailV2CatalogReconciled(
        now,
        INGESTION_VERSION,
    );

    await ensureGmailV4CatalogReconciled(
        now,
        INGESTION_VERSION,
    );

    const messageIds =
        await listAiditGmailMessageIds(
            accessToken,
            options.dateFilter,
        );

    let processed = 0;
    let rejected = 0;
    let skipped = 0;
    let duplicateRuns = 0;
    let opportunitiesProcessed = 0;
    let opportunitiesRejectedByQuality = 0;

    const errors:
        Array<{
            messageId: string;
            message: string;
        }> = [];

    for (
        const messageId of messageIds.reverse()
    ) {
        try {
            const result =
                await processMessage(
                    accessToken,
                    messageId,
                    now,
                    options,
                );

            if (
                result.status ===
                "processed"
            ) {
                processed += 1;

                opportunitiesProcessed +=
                    result.opportunitiesProcessed;

                opportunitiesRejectedByQuality +=
                    result.opportunitiesRejectedByQuality;

                if (result.duplicateRun) {
                    duplicateRuns += 1;
                }
            } else if (
                result.status ===
                "rejected"
            ) {
                rejected += 1;
            } else {
                skipped += 1;
            }
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : String(error);

            errors.push({
                messageId,
                message,
            });

            logger.error(
                "AIDIT Gmail ingestion message failed",
                {
                    messageId,
                    error: message,
                },
            );
        }
    }

    const expiredByDeadline =
        await expirePastDeadlines(
            now,
        );

    logger.info(
        "AIDIT Gmail poll completed",
        {
            mailbox:
                AIDIT_GMAIL_MAILBOX,

            candidates:
                messageIds.length,

            dateFilter:
                options.dateFilter ??
                "newer_than:2d",

            parserRecoveryVersion:
                options.recoveryVersion ??
                null,

            processed,
            rejected,
            skipped,
            duplicateRuns,
            opportunitiesProcessed,
            opportunitiesRejectedByQuality,
            expiredByDeadline,

            errors:
                errors.length,

            durationMs:
                Date.now() -
                startedAt,
        },
    );

    if (errors.length > 0) {
        throw new Error(
            `AIDIT Gmail poll parziale: ${errors.length} messaggi non processati.`,
        );
    }
}