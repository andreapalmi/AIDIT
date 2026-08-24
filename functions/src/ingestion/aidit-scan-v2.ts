import {
    parseAiditScanV2 as parseAiditScanV2Strict,
    type AiditScanV2,
} from "./aidit-scan-v2-core.js";

export {
    AiditPermanentMessageError,
    buildOpportunityDedupeKey,
    buildOpportunityDescription,
    normalizeOpportunityUrl,
    validateSubjectAgainstScan
} from "./aidit-scan-v2-core.js";

export type {
    AiditConfidence,
    AiditDetailUrlQuality,
    AiditEntryReport,
    AiditEntryScanMode,
    AiditFailedUrl,
    AiditLinkAccess,
    AiditOpportunity,
    AiditOpportunityStatus,
    AiditScanStatus,
    AiditScanV2,
    AiditSourceReport,
    AiditTraversalStopReason
} from "./aidit-scan-v2-core.js";

type JsonObject = Record<string, unknown>;

function isObject(
    value: unknown,
): value is JsonObject {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function cleanString(
    value: unknown,
    maxLength = 5000,
): string | null {
    if (typeof value !== "string") {
        return null;
    }

    const cleaned = value.trim();

    return cleaned
        ? cleaned.slice(0, maxLength)
        : null;
}

function validHttpUrl(
    value: unknown,
): string | null {
    const cleaned = cleanString(value);

    if (!cleaned) {
        return null;
    }

    try {
        const url = new URL(cleaned);

        return url.protocol === "http:" ||
            url.protocol === "https:"
            ? cleaned
            : null;
    } catch {
        return null;
    }
}

function nonNegativeInteger(
    value: unknown,
): number | null {
    return (
        Number.isInteger(value) &&
        (value as number) >= 0
    )
        ? value as number
        : null;
}

function looseBoolean(
    value: unknown,
    fallback: boolean,
): boolean {
    if (typeof value === "boolean") {
        return value;
    }

    if (value === 0) {
        return false;
    }

    if (value === 1) {
        return true;
    }

    if (typeof value !== "string") {
        return fallback;
    }

    const normalized = value
        .trim()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

    if (
        [
            "false",
            "no",
            "0",
            "non richiesto",
            "not required",
        ].includes(normalized)
    ) {
        return false;
    }

    if (
        [
            "true",
            "yes",
            "si",
            "1",
            "richiesto",
            "required",
        ].includes(normalized)
    ) {
        return true;
    }

    return normalized.length > 0
        ? true
        : fallback;
}

function normalizeDetailUrlQuality(
    value: unknown,
) {
    const normalized = cleanString(
        value,
        100,
    )
        ?.toLowerCase()
        .replace(/[_\s]+/g, "-");

    if (
        normalized === "direct" ||
        normalized === "source-detail" ||
        normalized === "detail" ||
        normalized === "direct-detail" ||
        normalized === "public-detail"
    ) {
        return "direct";
    }

    if (
        normalized === "official-external" ||
        normalized === "official" ||
        normalized === "official-detail" ||
        normalized === "external-official"
    ) {
        return "official-external";
    }

    if (
        normalized === "listing" ||
        normalized === "source-listing" ||
        normalized === "public-listing" ||
        normalized === "listing-page" ||
        normalized?.includes("listing")
    ) {
        return "listing";
    }

    /*
     * Un valore sconosciuto non deve far perdere la scheda. "listing" è la
     * scelta più prudente perché il parser forza anche reviewRequired=true.
     */
    return "listing";
}

function normalizeStopReason(
    value: unknown,
) {
    const normalized = cleanString(
        value,
        120,
    )
        ?.toUpperCase()
        .replace(/[\s-]+/g, "_");

    const aliases: Record<string, string> = {
        CANDIDATES_UNOPENED:
            "UNOPENED_CANDIDATES",
        UNOPENED_CANDIDATE:
            "UNOPENED_CANDIDATES",
        CANDIDATE_NOT_OPENED:
            "UNOPENED_CANDIDATES",
        NAVIGATION_NOT_EXHAUSTED:
            "SCAN_LIMIT",
        PAGINATION_UNRESOLVED:
            "SCAN_LIMIT",
        TECHNICAL_UNRESOLVED:
            "TECHNICAL_ERROR",
        BUDGET_EXHAUSTED:
            "SCAN_LIMIT",
        RUN_LIMIT:
            "SCAN_LIMIT",
        ACCESS_CHALLENGE:
            "ACCESS_RESTRICTED",
        ACCESS_DENIED:
            "ACCESS_RESTRICTED",
        BLOCKED:
            "ACCESS_RESTRICTED",
        FETCH_FAILED:
            "TECHNICAL_ERROR",
        FETCH_ERROR:
            "TECHNICAL_ERROR",
        TIMEOUT:
            "TECHNICAL_ERROR",
    };

    const canonical = normalized
        ? aliases[normalized] ?? normalized
        : "UNKNOWN";

    const allowed = new Set([
        "NO_PAGINATION",
        "NO_NEXT_PAGE",
        "ARCHIVE_EXHAUSTED",
        "PREVIOUSLY_SCANNED_BOUNDARY",
        "MAX_PAGES_PER_RUN",
        "TIME_LIMIT",
        "TECHNICAL_ERROR",
        "ACCESS_RESTRICTED",
        "UNOPENED_CANDIDATES",
        "SCAN_LIMIT",
        "UNKNOWN",
    ]);

    return allowed.has(canonical)
        ? canonical
        : "UNKNOWN";
}

function normalizeFailedUrls(
    value: unknown,
) {
    if (!Array.isArray(value)) {
        return [];
    }

    const normalized: Array<{
        url: string;
        reason: string;
    }> = [];

    for (const item of value) {
        if (typeof item === "string") {
            const url = cleanString(item);

            if (url) {
                normalized.push({
                    url,
                    reason:
                        "Errore segnalato dalla scansione.",
                });
            }

            continue;
        }

        if (!isObject(item)) {
            continue;
        }

        const url = cleanString(item.url);

        if (!url) {
            continue;
        }

        normalized.push({
            url,
            reason:
                cleanString(
                    item.reason,
                    1200,
                ) ??
                cleanString(
                    item.message,
                    1200,
                ) ??
                cleanString(
                    item.type,
                    1200,
                ) ??
                "Errore segnalato dalla scansione.",
        });
    }

    return normalized;
}

function normalizeListingPagesVisited(
    value: unknown,
    entryUrl: string | null,
) {
    if (Array.isArray(value)) {
        return value;
    }

    const count = nonNegativeInteger(value);

    if (
        count !== null &&
        count > 0 &&
        entryUrl
    ) {
        /*
         * Alcune run hanno sostituito l'array con il solo numero di pagine.
         * Non ricostruiamo URL mai ricevuti: conserviamo soltanto l'entryUrl,
         * che è l'unica pagina certamente nota dal payload.
         */
        return [entryUrl];
    }

    if (count === 0) {
        return [];
    }

    return value;
}

function normalizeCandidateUrls(
    value: unknown,
) {
    if (!Array.isArray(value)) {
        return [];
    }

    const normalized: string[] = [];

    for (const item of value) {
        const direct = validHttpUrl(item);

        if (direct) {
            normalized.push(direct);
            continue;
        }

        if (!isObject(item)) {
            continue;
        }

        const nested =
            validHttpUrl(item.url) ??
            validHttpUrl(item.detailUrl) ??
            validHttpUrl(item.href);

        if (nested) {
            normalized.push(nested);
        }
    }

    return [...new Set(normalized)];
}

function normalizeEntryReport(
    value: unknown,
): unknown {
    if (!isObject(value)) {
        return value;
    }

    const entryUrl = cleanString(
        value.entryUrl,
    );

    const unopenedCandidateUrls =
        normalizeCandidateUrls(
            value.unopenedCandidateUrls,
        );

    const candidateUrlsOpened =
        nonNegativeInteger(
            value.candidateUrlsOpened,
        ) ?? 0;

    const rawCandidateUrlsFound =
        nonNegativeInteger(
            value.candidateUrlsFound,
        ) ?? candidateUrlsOpened;

    /*
     * Se il Task elenca URL non aperti, quegli URL sono prova diretta che i
     * candidati erano stati trovati. Correggiamo solo questa incoerenza
     * aritmetica deterministica, senza inventare candidati.
     */
    const candidateUrlsFound = Math.max(
        rawCandidateUrlsFound,
        candidateUrlsOpened,
        candidateUrlsOpened +
            unopenedCandidateUrls.length,
    );

    const paginationDetected =
        looseBoolean(
            value.paginationDetected,
            false,
        );

    const paginationCompleted =
        looseBoolean(
            value.paginationCompleted,
            false,
        );

    const report: JsonObject = {
        ...value,
        listingPagesVisited:
            normalizeListingPagesVisited(
                value.listingPagesVisited ??
                    value.pagesVisited,
                entryUrl,
            ),
        paginationDetected,
        paginationCompleted,
        candidateUrlsFound,
        candidateUrlsOpened,
        unopenedCandidateUrls,
        oldestItemPublishedAt:
            value.oldestItemPublishedAt ??
            value.oldestItemDateReached ??
            null,
        stopReason:
            normalizeStopReason(
                value.stopReason,
            ),
    };

    const status = cleanString(
        report.status,
        30,
    );

    if (
        status === "FAILED" ||
        !paginationCompleted
    ) {
        report.historicalCoverageComplete =
            false;
    } else {
        report.historicalCoverageComplete =
            looseBoolean(
                report.historicalCoverageComplete,
                false,
            );
    }

    if (
        report.stopReason ===
            "MAX_PAGES_PER_RUN" &&
        !cleanString(report.nextPageUrl)
    ) {
        report.stopReason = "SCAN_LIMIT";
    }

    const completeStopReasons = new Set([
        "NO_PAGINATION",
        "NO_NEXT_PAGE",
        "ARCHIVE_EXHAUSTED",
        "PREVIOUSLY_SCANNED_BOUNDARY",
    ]);

    if (
        status === "SUCCESS" &&
        paginationCompleted &&
        report.candidateUrlsFound ===
            report.candidateUrlsOpened &&
        !completeStopReasons.has(
            String(report.stopReason),
        )
    ) {
        report.stopReason = "NO_NEXT_PAGE";
    }

    return report;
}

function sourceCoverageComplete(
    entryReports: unknown[],
) {
    return (
        entryReports.length > 0 &&
        entryReports.every((entry) => {
            if (!isObject(entry)) {
                return false;
            }

            return (
                entry.status === "SUCCESS" &&
                entry.paginationCompleted === true &&
                entry.candidateUrlsOpened ===
                    entry.candidateUrlsFound &&
                entry.historicalCoverageComplete ===
                    true
            );
        })
    );
}

function normalizeUrlForMatch(
    value: string,
) {
    try {
        const url = new URL(value);

        url.hash = "";
        url.hostname =
            url.hostname.toLowerCase();

        if (url.pathname.length > 1) {
            url.pathname =
                url.pathname.replace(
                    /\/+$/,
                    "",
                );
        }

        return url.toString();
    } catch {
        return value.trim();
    }
}

function entryReportsForSource(
    source: JsonObject,
    topLevelEntryReports: unknown[],
) {
    const nestedReports =
        Array.isArray(source.entryReports)
            ? source.entryReports
            : [];

    const sourceName = cleanString(
        source.sourceName,
        300,
    );

    const entryUrls =
        Array.isArray(source.entryUrls)
            ? new Set(
                  source.entryUrls
                      .map((value) =>
                          cleanString(value),
                      )
                      .filter(
                          (
                              value,
                          ): value is string =>
                              value !== null,
                      )
                      .map(
                          normalizeUrlForMatch,
                      ),
              )
            : new Set<string>();

    const candidates = [
        ...nestedReports,
        ...topLevelEntryReports.filter(
            (candidate) => {
                if (!isObject(candidate)) {
                    return false;
                }

                const candidateEntryUrl =
                    cleanString(
                        candidate.entryUrl,
                    );

                /*
                 * Quando source.entryUrls è disponibile, quello è il legame
                 * più forte e non usiamo sourceName: alcune run riusavano lo
                 * stesso nome in report distinti. Il nome resta un fallback
                 * soltanto per sorgenti senza entryUrls utilizzabili.
                 */
                if (entryUrls.size > 0) {
                    return (
                        candidateEntryUrl !==
                            null &&
                        entryUrls.has(
                            normalizeUrlForMatch(
                                candidateEntryUrl,
                            ),
                        )
                    );
                }

                const candidateSourceName =
                    cleanString(
                        candidate.sourceName,
                        300,
                    );

                return (
                    sourceName !== null &&
                    candidateSourceName ===
                        sourceName
                );
            },
        ),
    ];

    const unique = new Map<
        string,
        unknown
    >();

    for (const candidate of candidates) {
        if (!isObject(candidate)) {
            continue;
        }

        const entryUrl = cleanString(
            candidate.entryUrl,
        );

        if (!entryUrl) {
            continue;
        }

        const key =
            normalizeUrlForMatch(entryUrl);

        if (!unique.has(key)) {
            unique.set(key, candidate);
        }
    }

    return [...unique.values()];
}

function countOpportunitiesForSource(
    opportunities: unknown[],
    sourceName: string | null,
) {
    if (!sourceName) {
        return 0;
    }

    return opportunities.filter(
        (opportunity) =>
            isObject(opportunity) &&
            cleanString(
                opportunity.sourceName,
                300,
            ) === sourceName,
    ).length;
}

function normalizeSourceReport(
    value: unknown,
    topLevelEntryReports: unknown[],
    opportunities: unknown[],
): unknown {
    if (!isObject(value)) {
        return value;
    }

    const rawEntryReports =
        entryReportsForSource(
            value,
            topLevelEntryReports,
        );

    const entryReports =
        rawEntryReports.map(
            normalizeEntryReport,
        );

    const completedEntries =
        entryReports.filter(
            (entry) =>
                isObject(entry) &&
                entry.status === "SUCCESS",
        ).length;

    const failedEntries =
        entryReports.filter(
            (entry) =>
                isObject(entry) &&
                entry.status === "FAILED",
        ).length;

    const coverageComplete =
        sourceCoverageComplete(
            entryReports,
        );

    let status = cleanString(
        value.status,
        30,
    );

    if (entryReports.length > 0) {
        if (
            failedEntries ===
            entryReports.length
        ) {
            status = "FAILED";
        } else if (coverageComplete) {
            status = "SUCCESS";
        } else {
            status = "PARTIAL";
        }
    }

    const candidatesAnalyzed =
        nonNegativeInteger(
            value.candidatesAnalyzed,
        ) ??
        nonNegativeInteger(
            value.candidatesOpened,
        ) ??
        entryReports.reduce<number>(
            (total, entry) =>
                total +
                (
                    isObject(entry)
                        ? nonNegativeInteger(
                              entry.candidateUrlsOpened,
                          ) ?? 0
                        : 0
                ),
            0,
        );

    const sourceName = cleanString(
        value.sourceName,
        300,
    );

    const opportunitiesAccepted =
        nonNegativeInteger(
            value.opportunitiesAccepted,
        ) ??
        countOpportunitiesForSource(
            opportunities,
            sourceName,
        );

    return {
        ...value,
        status,
        endpointsAssigned:
            entryReports.length > 0
                ? entryReports.length
                : value.endpointsAssigned,
        endpointsCompleted:
            entryReports.length > 0
                ? completedEntries
                : value.endpointsCompleted,
        endpointsFailed:
            entryReports.length > 0
                ? failedEntries
                : value.endpointsFailed,
        candidatesAnalyzed,
        opportunitiesAccepted,
        failedUrls:
            normalizeFailedUrls(
                value.failedUrls,
            ),
        entryReports,
        coverageComplete,
    };
}

function sourceEntryUrlForOpportunity(
    opportunity: JsonObject,
    sourceReports: unknown[],
) {
    const explicit = validHttpUrl(
        opportunity.sourceEntryUrl,
    );

    if (explicit) {
        return explicit;
    }

    const sourceName = cleanString(
        opportunity.sourceName,
        300,
    );

    if (!sourceName) {
        return opportunity.sourceEntryUrl;
    }

    const candidateUrls: string[] = [];

    for (const source of sourceReports) {
        if (
            !isObject(source) ||
            cleanString(
                source.sourceName,
                300,
            ) !== sourceName ||
            !Array.isArray(source.entryUrls)
        ) {
            continue;
        }

        for (const rawUrl of source.entryUrls) {
            const url = validHttpUrl(rawUrl);

            if (url) {
                candidateUrls.push(url);
            }
        }
    }

    const uniqueUrls = [
        ...new Map(
            candidateUrls.map((url) => [
                normalizeUrlForMatch(url),
                url,
            ]),
        ).values(),
    ];

    const evidenceUrl = validHttpUrl(
        opportunity.evidenceUrl,
    );
    const applicationUrl = validHttpUrl(
        opportunity.applicationUrl,
    );

    for (const observedUrl of [
        evidenceUrl,
        applicationUrl,
    ]) {
        if (!observedUrl) {
            continue;
        }

        const exact = uniqueUrls.find(
            (candidate) =>
                normalizeUrlForMatch(
                    candidate,
                ) ===
                normalizeUrlForMatch(
                    observedUrl,
                ),
        );

        if (exact) {
            return exact;
        }
    }

    return uniqueUrls.length === 1
        ? uniqueUrls[0]
        : opportunity.sourceEntryUrl;
}

function normalizeOpportunity(
    value: unknown,
    sourceReports: unknown[],
): unknown {
    if (!isObject(value)) {
        return value;
    }

    const sourceEntryUrl =
        sourceEntryUrlForOpportunity(
            value,
            sourceReports,
        );

    const evidenceUrl = validHttpUrl(
        value.evidenceUrl,
    );
    const applicationUrl = validHttpUrl(
        value.applicationUrl,
    );
    const explicitDetailUrl = validHttpUrl(
        value.detailUrl,
    );

    /*
     * Nelle run del 7-8 agosto il vecchio schema opportunity non aveva
     * detailUrl: evidenceUrl era però l'URL realmente letto. È quindi il
     * fallback più fedele. sourceEntryUrl/applicationUrl vengono usati solo
     * se sono gli unici URL esplicitamente presenti nel payload.
     */
    const detailUrl =
        explicitDetailUrl ??
        evidenceUrl ??
        validHttpUrl(sourceEntryUrl) ??
        applicationUrl ??
        value.detailUrl;

    const linkAccess = cleanString(
        value.linkAccess,
        80,
    );

    let detailUrlQuality =
        normalizeDetailUrlQuality(
            value.detailUrlQuality,
        );

    if (
        value.detailUrlQuality === undefined ||
        value.detailUrlQuality === null
    ) {
        if (
            linkAccess === "public-listing" ||
            (
                validHttpUrl(sourceEntryUrl) !==
                    null &&
                validHttpUrl(detailUrl) !== null &&
                normalizeUrlForMatch(
                    validHttpUrl(
                        sourceEntryUrl,
                    )!,
                ) ===
                    normalizeUrlForMatch(
                        validHttpUrl(detailUrl)!,
                    )
            )
        ) {
            detailUrlQuality = "listing";
        } else {
            detailUrlQuality = "direct";
        }
    }

    const reviewRequired = looseBoolean(
        value.reviewRequired,
        false,
    );

    const rawConfidence = cleanString(
        value.confidence,
        30,
    );

    const confidence = [
        "high",
        "medium",
        "low",
    ].includes(rawConfidence ?? "")
        ? rawConfidence
        : (
              reviewRequired ||
              value.status === "UNKNOWN" ||
              linkAccess === "public-listing"
          )
        ? "low"
        : "medium";

    return {
        ...value,
        detailUrl,
        detailUrlQuality,
        sourceEntryUrl,
        target:
            value.target ??
            value.beneficiaries ??
            null,
        aidForm:
            value.aidForm ??
            value.benefitType ??
            null,
        purpose:
            value.purpose ??
            value.benefit ??
            null,
        confidence,
        reviewRequired,
    };
}

function normalizeErrors(
    value: unknown,
) {
    if (!Array.isArray(value)) {
        return [];
    }

    const normalized: string[] = [];

    for (
        let index = 0;
        index < value.length;
        index += 1
    ) {
        const item = value[index];

        if (typeof item === "string") {
            const message = cleanString(
                item,
                1200,
            );

            if (message) {
                normalized.push(message);
            }

            continue;
        }

        if (!isObject(item)) {
            normalized.push(
                `Errore non strutturato ricevuto in errors[${index}].`,
            );
            continue;
        }

        const reason =
            cleanString(
                item.reason,
                1200,
            ) ??
            cleanString(
                item.message,
                1200,
            ) ??
            cleanString(
                item.type,
                1200,
            ) ??
            "Errore segnalato dalla scansione.";

        const urls: string[] = [];
        const directUrl = cleanString(
            item.url,
        );

        if (directUrl) {
            urls.push(directUrl);
        }

        if (Array.isArray(item.urls)) {
            for (const rawUrl of item.urls) {
                const url = cleanString(rawUrl);

                if (url) {
                    urls.push(url);
                }
            }
        }

        const uniqueUrls = [...new Set(urls)];

        if (uniqueUrls.length === 0) {
            normalized.push(reason);
            continue;
        }

        for (const url of uniqueUrls) {
            normalized.push(
                `${url} — ${reason}`.slice(
                    0,
                    1200,
                ),
            );
        }
    }

    return normalized;
}

function normalizedIdentityValue(
    value: unknown,
    allowedAliases: string[],
    canonical: string,
) {
    const cleaned = cleanString(
        value,
        200,
    );

    if (!cleaned) {
        return canonical;
    }

    const normalized =
        cleaned.toLowerCase();

    if (
        allowedAliases.some(
            (alias) =>
                alias.toLowerCase() ===
                normalized,
        )
    ) {
        return canonical;
    }

    return value;
}

function normalizeTaskPart(
    value: unknown,
) {
    const cleaned = cleanString(
        value,
        20,
    );

    if (!cleaned) {
        return value;
    }

    const match = cleaned.match(
        /^T?([1-5])\/5$/i,
    );

    return match
        ? `${match[1]}/5`
        : value;
}

function canonicalRunId(
    scheduledAt: unknown,
    cycle: unknown,
    taskPart: unknown,
    subPart: unknown,
) {
    const scheduled = cleanString(
        scheduledAt,
        80,
    );

    const cycleValue = cleanString(
        cycle,
        10,
    );

    const taskValue = cleanString(
        taskPart,
        10,
    );

    const subValue = cleanString(
        subPart,
        10,
    );

    if (
        !scheduled ||
        !cycleValue ||
        !taskValue ||
        !subValue
    ) {
        return null;
    }

    const date = scheduled
        .slice(0, 10)
        .replace(/-/g, "");

    const taskMatch =
        taskValue.match(/^([1-5])\/5$/);

    const subMatch =
        subValue.match(/^([A-F])\/6$/);

    if (
        !/^\d{8}$/.test(date) ||
        !/^(AM|PM)$/.test(cycleValue) ||
        !taskMatch ||
        !subMatch
    ) {
        return null;
    }

    return [
        date,
        cycleValue,
        `T${taskMatch[1]}`,
        subMatch[1],
    ].join("-");
}

function runIdIsStrictCompatible(
    value: unknown,
) {
    const cleaned = cleanString(
        value,
        80,
    );

    return (
        cleaned !== null &&
        /^(\d{8})-(AM|PM)-T([1-5])-([A-F])(?:-[A-Za-z0-9][A-Za-z0-9_-]{0,31})?$/.test(
            cleaned,
        )
    );
}

function normalizePayload(
    value: JsonObject,
): JsonObject {
    /*
     * Da agosto 2026 alcune Scheduled Task hanno iniziato a cambiare
     * l'involucro del report pur continuando a dichiarare AIDIT_SCAN_V2.
     * Riconduciamo esclusivamente le varianti osservate al contratto storico.
     * Il parser core rimane severo su tutti i dati sostanziali.
     */
    if (value.schema !== "AIDIT_SCAN_V2") {
        return value;
    }

    const slot = isObject(value.slot)
        ? value.slot
        : {};

    const counters = isObject(value.counters)
        ? value.counters
        : isObject(value.counts)
        ? value.counts
        : {};

    const taskPart = normalizeTaskPart(
        value.taskPart ?? value.task,
    );

    const subPart =
        value.subPart ?? slot.subPart;

    const cycle =
        value.cycle ?? slot.cycle;

    const scheduledAt =
        value.scheduledAt ??
        slot.scheduledAt;

    const normalizedRunId =
        runIdIsStrictCompatible(
            value.runId,
        )
            ? value.runId
            : canonicalRunId(
                  scheduledAt,
                  cycle,
                  taskPart,
                  subPart,
              ) ?? value.runId;

    const opportunities =
        Array.isArray(
            value.opportunities,
        )
            ? value.opportunities
            : value.opportunities;

    const opportunityArray =
        Array.isArray(opportunities)
            ? opportunities
            : [];

    const topLevelEntryReports =
        Array.isArray(
            value.entryReports,
        )
            ? value.entryReports
            : [];

    const normalizedSources =
        Array.isArray(
            value.sourceReports,
        )
            ? value.sourceReports.map(
                  (source) =>
                      normalizeSourceReport(
                          source,
                          topLevelEntryReports,
                          opportunityArray,
                      ),
              )
            : value.sourceReports;

    return {
        ...value,
        pipelineId:
            normalizedIdentityValue(
                value.pipelineId,
                [
                    "aidit-bandi-v2",
                    "AIDIT-BANDI-V5.2.2-RESTORED",
                ],
                "aidit-bandi-v2",
            ),
        producer:
            normalizedIdentityValue(
                value.producer,
                [
                    "chatgpt-task-gmail",
                    "ChatGPT",
                    "AIDIT BANDI V5.2.2 RESTORED",
                    "AIDIT-BANDI-V5.2.2-RESTORED",
                ],
                "chatgpt-task-gmail",
            ),
        messageType:
            normalizedIdentityValue(
                value.messageType,
                [
                    "OPPORTUNITY_SCAN",
                    "SCAN_REPORT",
                ],
                "OPPORTUNITY_SCAN",
            ),
        taskPart,
        subPart,
        cycle,
        runId: normalizedRunId,
        scheduledAt,
        scannedAt:
            value.scannedAt ??
            slot.scannedAt,
        scanStatus:
            value.scanStatus ??
            value.status,
        endpointsAssigned:
            value.endpointsAssigned ??
            counters.endpointsAssigned,
        endpointsCompleted:
            value.endpointsCompleted ??
            counters.endpointsCompleted,
        endpointsFailed:
            value.endpointsFailed ??
            counters.endpointsFailed,
        sourcesAssigned:
            value.sourcesAssigned ??
            counters.sourcesAssigned,
        sourcesCompleted:
            value.sourcesCompleted ??
            counters.sourcesCompleted,
        sourcesPartial:
            value.sourcesPartial ??
            counters.sourcesPartial,
        sourcesFailed:
            value.sourcesFailed ??
            counters.sourcesFailed,
        sourceReports:
            normalizedSources,
        opportunities:
            Array.isArray(opportunities)
                ? opportunities.map(
                      (opportunity) =>
                          normalizeOpportunity(
                              opportunity,
                              Array.isArray(
                                  normalizedSources,
                              )
                                  ? normalizedSources
                                  : [],
                          ),
                  )
                : opportunities,
        errors: normalizeErrors(
            value.errors,
        ),
    };
}

/*
 * Il parser storico resta intenzionalmente severo sui dati strutturali
 * dell'opportunità. Prima di richiamarlo normalizziamo soltanto equivalenze
 * deterministiche osservate nelle email AIDIT; ogni forma sconosciuta resta
 * responsabilità del parser core e continua a essere rifiutata.
 */
export function parseAiditScanV2(
    rawBody: string,
): AiditScanV2 {
    if (
        typeof rawBody !== "string" ||
        rawBody.length === 0 ||
        rawBody.length > 2000000
    ) {
        return parseAiditScanV2Strict(
            rawBody,
        );
    }

    let parsed: unknown;

    try {
        parsed = JSON.parse(rawBody);
    } catch {
        return parseAiditScanV2Strict(
            rawBody,
        );
    }

    if (!isObject(parsed)) {
        return parseAiditScanV2Strict(
            rawBody,
        );
    }

    return parseAiditScanV2Strict(
        JSON.stringify(
            normalizePayload(parsed),
        ),
    );
}