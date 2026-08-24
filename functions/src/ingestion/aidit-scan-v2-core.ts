export type AiditScanStatus = "SUCCESS" | "PARTIAL" | "FAILED";
export type AiditOpportunityStatus = "OPEN" | "UPCOMING" | "UNKNOWN";
export type AiditDetailUrlQuality = "direct" | "official-external" | "listing";
export type AiditLinkAccess = "public-detail" | "reserved-detail" | "public-listing";
export type AiditConfidence = "high" | "medium" | "low";

export interface AiditFailedUrl {
    url: string;
    reason: string;
}

export type AiditEntryScanMode =
    | "INITIAL_DEEP"
    | "INCREMENTAL"
    | "RECOVERY";

export type AiditTraversalStopReason =
    | "NO_PAGINATION"
    | "NO_NEXT_PAGE"
    | "ARCHIVE_EXHAUSTED"
    | "PREVIOUSLY_SCANNED_BOUNDARY"
    | "MAX_PAGES_PER_RUN"
    | "TIME_LIMIT"
    | "TECHNICAL_ERROR"
    | "ACCESS_RESTRICTED"
    | "UNOPENED_CANDIDATES"
    | "SCAN_LIMIT"
    | "UNKNOWN";

export interface AiditEntryReport {
    entryUrl: string;
    status: AiditScanStatus;
    scanMode: AiditEntryScanMode;
    listingPagesVisited: string[];
    paginationDetected: boolean;
    paginationCompleted: boolean;
    candidateUrlsFound: number;
    candidateUrlsOpened: number;
    unopenedCandidateUrls: string[];
    nextPageUrl: string | null;
    oldestItemPublishedAt: string | null;
    historicalCoverageComplete: boolean;
    stopReason: AiditTraversalStopReason;
}

export interface AiditSourceReport {
    sourceName: string;
    entryUrls: string[];
    status: AiditScanStatus;
    endpointsAssigned: number;
    endpointsCompleted: number;
    endpointsFailed: number;
    candidatesAnalyzed: number;
    opportunitiesAccepted: number;
    failedUrls: AiditFailedUrl[];
    coverageComplete: boolean;
    entryReports: AiditEntryReport[];
}

export interface AiditOpportunity {
    title: string;
    detailUrl: string;
    detailUrlQuality: AiditDetailUrlQuality;
    linkAccess: AiditLinkAccess;
    evidenceUrl: string;
    applicationUrl: string | null;
    sourceName: string;
    sourceEntryUrl: string;
    issuer: string | null;
    status: AiditOpportunityStatus;
    publishedAt: string | null;
    openDate: string | null;
    deadline: string | null;
    territory: string | null;
    target: string | null;
    category: string | null;
    amount: string | null;
    aidForm: string | null;
    purpose: string | null;
    confidence: AiditConfidence;
    reviewRequired: boolean;
    evidence: string;
}

export interface AiditScanV2 {
    schema: "AIDIT_SCAN_V2";
    pipelineId: "aidit-bandi-v2";
    producer: "chatgpt-task-gmail";
    messageType: "OPPORTUNITY_SCAN";
    coverageContract: "AIDIT_DEEP_V1" | null;
    taskPart: string;
    subPart: string;
    cycle: "AM" | "PM";
    runId: string;
    scheduledAt: string;
    scannedAt: string;
    scanStatus: AiditScanStatus;
    endpointsAssigned: number;
    endpointsCompleted: number;
    endpointsFailed: number;
    sourcesAssigned: number;
    sourcesCompleted: number;
    sourcesPartial: number;
    sourcesFailed: number;
    sourceReports: AiditSourceReport[];
    opportunities: AiditOpportunity[];

    /*
     * Contratto interno intenzionalmente stabile.
     *
     * Anche quando il JSON ricevuto contiene:
     *
     * errors: [
     *   {
     *     url: "...",
     *     reason: "..."
     *   }
     * ]
     *
     * il parser lo normalizza a string[].
     *
     * In questo modo il resto del backend non deve cambiare.
     */
    errors: string[];
}

export class AiditPermanentMessageError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "AiditPermanentMessageError";
    }
}

function isObject(value: unknown): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function stringValue(
    value: unknown,
    field: string,
    maxLength = 4000,
): string {
    if (typeof value !== "string") {
        throw new AiditPermanentMessageError(
            `Campo ${field} non valido.`,
        );
    }

    const cleaned = value.trim();

    if (!cleaned) {
        throw new AiditPermanentMessageError(
            `Campo ${field} non valido.`,
        );
    }

    return cleaned.slice(0, maxLength);
}

function nullableString(
    value: unknown,
    field: string,
    maxLength = 4000,
): string | null {
    if (value === null || value === undefined) {
        return null;
    }

    return stringValue(value, field, maxLength);
}

function integerValue(
    value: unknown,
    field: string,
): number {
    if (
        !Number.isInteger(value) ||
        (value as number) < 0
    ) {
        throw new AiditPermanentMessageError(
            `Campo ${field} non valido.`,
        );
    }

    return value as number;
}

function booleanValue(
    value: unknown,
    field: string,
): boolean {
    if (typeof value !== "boolean") {
        throw new AiditPermanentMessageError(
            `Campo ${field} non valido.`,
        );
    }

    return value;
}

function enumValue<T extends string>(
    value: unknown,
    field: string,
    allowed: readonly T[],
): T {
    if (
        typeof value !== "string" ||
        !allowed.includes(value as T)
    ) {
        throw new AiditPermanentMessageError(
            `Campo ${field} non valido.`,
        );
    }

    return value as T;
}

function validateUrl(
    value: unknown,
    field: string,
): string {
    const cleaned = stringValue(
        value,
        field,
        5000,
    );

    let parsed: URL;

    try {
        parsed = new URL(cleaned);
    } catch {
        throw new AiditPermanentMessageError(
            `Campo ${field} non valido.`,
        );
    }

    if (
        parsed.protocol !== "http:" &&
        parsed.protocol !== "https:"
    ) {
        throw new AiditPermanentMessageError(
            `Campo ${field} non valido.`,
        );
    }

    return cleaned;
}

function validateNullableUrl(
    value: unknown,
    field: string,
): string | null {
    if (value === null || value === undefined) {
        return null;
    }

    return validateUrl(value, field);
}

function validateIsoLike(
    value: string,
    field: string,
): string {
    if (Number.isNaN(Date.parse(value))) {
        throw new AiditPermanentMessageError(
            `Campo ${field} non valido.`,
        );
    }

    return value;
}

function parseFailedUrl(
    value: unknown,
    field: string,
): AiditFailedUrl {
    if (!isObject(value)) {
        throw new AiditPermanentMessageError(
            `Campo ${field} non valido.`,
        );
    }

    return {
        url: validateUrl(
            value.url,
            `${field}.url`,
        ),

        reason: stringValue(
            value.reason,
            `${field}.reason`,
            1200,
        ),
    };
}

function parseEntryReport(
    value: unknown,
    field: string,
): AiditEntryReport {
    if (!isObject(value)) {
        throw new AiditPermanentMessageError(
            `Campo ${field} non valido.`,
        );
    }

    if (!Array.isArray(value.listingPagesVisited)) {
        throw new AiditPermanentMessageError(
            `Campo ${field}.listingPagesVisited non valido.`,
        );
    }

    if (!Array.isArray(value.unopenedCandidateUrls)) {
        throw new AiditPermanentMessageError(
            `Campo ${field}.unopenedCandidateUrls non valido.`,
        );
    }

    if (
        value.listingPagesVisited.length > 100 ||
        value.unopenedCandidateUrls.length > 100
    ) {
        throw new AiditPermanentMessageError(
            `Campo ${field} troppo grande.`,
        );
    }

    const report: AiditEntryReport = {
        entryUrl: validateUrl(
            value.entryUrl,
            `${field}.entryUrl`,
        ),

        status: enumValue(
            value.status,
            `${field}.status`,
            [
                "SUCCESS",
                "PARTIAL",
                "FAILED",
            ] as const,
        ),

        scanMode: enumValue(
            value.scanMode,
            `${field}.scanMode`,
            [
                "INITIAL_DEEP",
                "INCREMENTAL",
                "RECOVERY",
            ] as const,
        ),

        listingPagesVisited:
            value.listingPagesVisited.map(
                (page, pageIndex) =>
                    validateUrl(
                        page,
                        `${field}.listingPagesVisited[${pageIndex}]`,
                    ),
            ),

        paginationDetected: booleanValue(
            value.paginationDetected,
            `${field}.paginationDetected`,
        ),

        paginationCompleted: booleanValue(
            value.paginationCompleted,
            `${field}.paginationCompleted`,
        ),

        candidateUrlsFound: integerValue(
            value.candidateUrlsFound,
            `${field}.candidateUrlsFound`,
        ),

        candidateUrlsOpened: integerValue(
            value.candidateUrlsOpened,
            `${field}.candidateUrlsOpened`,
        ),

        unopenedCandidateUrls:
            value.unopenedCandidateUrls.map(
                (url, urlIndex) =>
                    validateUrl(
                        url,
                        `${field}.unopenedCandidateUrls[${urlIndex}]`,
                    ),
            ),

        nextPageUrl: validateNullableUrl(
            value.nextPageUrl,
            `${field}.nextPageUrl`,
        ),

        oldestItemPublishedAt: nullableString(
            value.oldestItemPublishedAt,
            `${field}.oldestItemPublishedAt`,
            80,
        ),

        historicalCoverageComplete: booleanValue(
            value.historicalCoverageComplete,
            `${field}.historicalCoverageComplete`,
        ),

        stopReason: enumValue(
            value.stopReason,
            `${field}.stopReason`,
            [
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
            ] as const,
        ),
    };

    if (
        report.candidateUrlsOpened >
        report.candidateUrlsFound
    ) {
        throw new AiditPermanentMessageError(
            `Contatori candidati incoerenti in ${field}.`,
        );
    }

    const unopenedCount =
        report.candidateUrlsFound -
        report.candidateUrlsOpened;

    if (
        report.unopenedCandidateUrls.length >
        unopenedCount
    ) {
        throw new AiditPermanentMessageError(
            `URL candidati non aperti incoerenti in ${field}.`,
        );
    }

    const completeStopReason = [
        "NO_PAGINATION",
        "NO_NEXT_PAGE",
        "ARCHIVE_EXHAUSTED",
        "PREVIOUSLY_SCANNED_BOUNDARY",
    ].includes(report.stopReason);

    if (
        report.status === "SUCCESS" &&
        (
            !report.paginationCompleted ||
            report.candidateUrlsOpened !==
                report.candidateUrlsFound ||
            !completeStopReason
        )
    ) {
        throw new AiditPermanentMessageError(
            `Stato SUCCESS incoerente con la copertura in ${field}.`,
        );
    }

    if (
        report.historicalCoverageComplete &&
        !report.paginationCompleted
    ) {
        throw new AiditPermanentMessageError(
            `Copertura storica incoerente in ${field}.`,
        );
    }

    if (
        report.stopReason ===
            "MAX_PAGES_PER_RUN" &&
        !report.nextPageUrl
    ) {
        throw new AiditPermanentMessageError(
            `Cursor mancante in ${field}.`,
        );
    }

    return report;
}

function parseSourceReport(
    value: unknown,
    index: number,
    deepCoverageRequired: boolean,
): AiditSourceReport {
    const field = `sourceReports[${index}]`;

    if (!isObject(value)) {
        throw new AiditPermanentMessageError(
            `Campo ${field} non valido.`,
        );
    }

    if (!Array.isArray(value.entryUrls)) {
        throw new AiditPermanentMessageError(
            `Campo ${field}.entryUrls non valido.`,
        );
    }

    if (!Array.isArray(value.failedUrls)) {
        throw new AiditPermanentMessageError(
            `Campo ${field}.failedUrls non valido.`,
        );
    }

    const rawEntryReports =
        value.entryReports === undefined ||
        value.entryReports === null
            ? []
            : value.entryReports;

    if (!Array.isArray(rawEntryReports)) {
        throw new AiditPermanentMessageError(
            `Campo ${field}.entryReports non valido.`,
        );
    }

    if (
        value.entryUrls.length > 500 ||
        value.failedUrls.length > 500 ||
        rawEntryReports.length > 500
    ) {
        throw new AiditPermanentMessageError(
            `Campo ${field} troppo grande.`,
        );
    }

    const entryUrls = value.entryUrls.map(
        (entry, entryIndex) =>
            validateUrl(
                entry,
                `${field}.entryUrls[${entryIndex}]`,
            ),
    );

    const entryReports = rawEntryReports.map(
        (entry, entryIndex) =>
            parseEntryReport(
                entry,
                `${field}.entryReports[${entryIndex}]`,
            ),
    );

    if (deepCoverageRequired) {
        if (
            entryReports.length !==
            entryUrls.length
        ) {
            throw new AiditPermanentMessageError(
                `Numero entryReports incoerente in ${field}.`,
            );
        }

        const expectedUrls =
            new Set(
                entryUrls.map(
                    normalizeUrlForComparison,
                ),
            );

        const reportedUrls =
            new Set(
                entryReports.map(
                    (entry) =>
                        normalizeUrlForComparison(
                            entry.entryUrl,
                        ),
                ),
            );

        if (
            expectedUrls.size !==
                reportedUrls.size ||
            [...expectedUrls].some(
                (url) =>
                    !reportedUrls.has(url),
            )
        ) {
            throw new AiditPermanentMessageError(
                `entryReports non corrispondenti agli entryUrls in ${field}.`,
            );
        }
    }

    const computedCoverageComplete =
        entryReports.length > 0 &&
        entryReports.every(
            (entry) =>
                entry.status === "SUCCESS" &&
                entry.paginationCompleted &&
                entry.candidateUrlsOpened ===
                    entry.candidateUrlsFound &&
                entry.historicalCoverageComplete,
        );

    const explicitCoverageComplete =
        value.coverageComplete === undefined ||
        value.coverageComplete === null
            ? computedCoverageComplete
            : booleanValue(
                  value.coverageComplete,
                  `${field}.coverageComplete`,
              );

    if (
        deepCoverageRequired &&
        explicitCoverageComplete !==
            computedCoverageComplete
    ) {
        throw new AiditPermanentMessageError(
            `coverageComplete incoerente in ${field}.`,
        );
    }

    const report: AiditSourceReport = {
        sourceName: stringValue(
            value.sourceName,
            `${field}.sourceName`,
            300,
        ),

        entryUrls,

        status: enumValue(
            value.status,
            `${field}.status`,
            [
                "SUCCESS",
                "PARTIAL",
                "FAILED",
            ] as const,
        ),

        endpointsAssigned: integerValue(
            value.endpointsAssigned,
            `${field}.endpointsAssigned`,
        ),

        endpointsCompleted: integerValue(
            value.endpointsCompleted,
            `${field}.endpointsCompleted`,
        ),

        endpointsFailed: integerValue(
            value.endpointsFailed,
            `${field}.endpointsFailed`,
        ),

        candidatesAnalyzed: integerValue(
            value.candidatesAnalyzed,
            `${field}.candidatesAnalyzed`,
        ),

        opportunitiesAccepted: integerValue(
            value.opportunitiesAccepted,
            `${field}.opportunitiesAccepted`,
        ),

        failedUrls: value.failedUrls.map(
            (entry, failedIndex) =>
                parseFailedUrl(
                    entry,
                    `${field}.failedUrls[${failedIndex}]`,
                ),
        ),

        coverageComplete:
            explicitCoverageComplete,

        entryReports,
    };

    if (
        report.endpointsCompleted +
            report.endpointsFailed >
        report.endpointsAssigned
    ) {
        throw new AiditPermanentMessageError(
            `Contatori endpoint incoerenti in ${field}.`,
        );
    }

    if (
        deepCoverageRequired &&
        report.endpointsAssigned !==
            entryReports.length
    ) {
        throw new AiditPermanentMessageError(
            `endpointsAssigned incoerente con entryReports in ${field}.`,
        );
    }

    if (deepCoverageRequired) {
        const completedEntries =
            entryReports.filter(
                (entry) =>
                    entry.status === "SUCCESS",
            ).length;

        const failedEntries =
            entryReports.filter(
                (entry) =>
                    entry.status === "FAILED",
            ).length;

        if (
            report.endpointsCompleted !==
                completedEntries ||
            report.endpointsFailed !==
                failedEntries
        ) {
            throw new AiditPermanentMessageError(
                `Contatori endpoint non corrispondenti agli entryReports in ${field}.`,
            );
        }

        if (
            report.status === "SUCCESS" &&
            !report.coverageComplete
        ) {
            throw new AiditPermanentMessageError(
                `Stato SUCCESS senza copertura completa in ${field}.`,
            );
        }

        if (
            report.status === "FAILED" &&
            entryReports.some(
                (entry) =>
                    entry.status !== "FAILED",
            )
        ) {
            throw new AiditPermanentMessageError(
                `Stato FAILED incoerente in ${field}.`,
            );
        }
    } else if (
        report.status === "SUCCESS" &&
        report.endpointsCompleted +
            report.endpointsFailed !==
            report.endpointsAssigned
    ) {
        throw new AiditPermanentMessageError(
            `Stato SUCCESS incoerente in ${field}.`,
        );
    }

    return report;
}

function normalizeUrlForComparison(
    value: string,
) {
    try {
        const url = new URL(value);

        url.hash = "";
        url.hostname = url.hostname.toLowerCase();

        if (url.pathname.length > 1) {
            url.pathname = url.pathname.replace(
                /\/+$/,
                "",
            );
        }

        return url.toString();
    } catch {
        return value.trim();
    }
}

function sameNormalizedUrl(
    first: string,
    second: string,
) {
    return (
        normalizeUrlForComparison(first) ===
        normalizeUrlForComparison(second)
    );
}

function extractEvidenceUrl(
    evidence: string,
) {
    const match = evidence.match(
        /Fonte verificata:\s*(https?:\/\/\S+?)(?:\s+[—-]\s+|$)/i,
    );

    return (
        match?.[1]?.replace(
            /[),.;]+$/,
            "",
        ) ?? null
    );
}

function linkSignal(
    ...values: Array<string | null>
) {
    return values
        .filter(
            (value): value is string =>
                typeof value === "string" &&
                value.length > 0,
        )
        .join(" ")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

function inferredLinkAccess(
    detailUrl: string,
    detailUrlQuality: AiditDetailUrlQuality,
    evidence: string,
): AiditLinkAccess {
    const signal = linkSignal(
        detailUrl,
        evidence,
    );

    const reserved = [
        "area riservata",
        "area associati",
        "accesso riservato",
        "autenticazione",
        "effettua il login",
        "login richiesto",
        "richiede login",
        "richiede autenticazione",
        "riservato agli associati",
        "contenuto riservato",
        "dettaglio riservato",
    ].some((marker) => signal.includes(marker));

    if (reserved) {
        return "reserved-detail";
    }

    if (detailUrlQuality === "listing") {
        return "public-listing";
    }

    return "public-detail";
}

function parseOpportunity(
    value: unknown,
    index: number,
): AiditOpportunity {
    const field = `opportunities[${index}]`;

    if (!isObject(value)) {
        throw new AiditPermanentMessageError(
            `Campo ${field} non valido.`,
        );
    }

    const title = stringValue(
        value.title,
        `${field}.title`,
        600,
    );

    const detailUrl = validateUrl(
        value.detailUrl,
        `${field}.detailUrl`,
    );

    let detailUrlQuality = enumValue(
        value.detailUrlQuality,
        `${field}.detailUrlQuality`,
        [
            "direct",
            "official-external",
            "listing",
        ] as const,
    );

    const sourceEntryUrl = validateUrl(
        value.sourceEntryUrl,
        `${field}.sourceEntryUrl`,
    );

    const evidence = stringValue(
        value.evidence,
        `${field}.evidence`,
        6000,
    );

    const explicitLinkAccess =
        value.linkAccess === null ||
        value.linkAccess === undefined
            ? null
            : enumValue(
                  value.linkAccess,
                  `${field}.linkAccess`,
                  [
                      "public-detail",
                      "reserved-detail",
                      "public-listing",
                  ] as const,
              );

    const inferred = inferredLinkAccess(
        detailUrl,
        detailUrlQuality,
        evidence,
    );

    let linkAccess: AiditLinkAccess =
        explicitLinkAccess ?? inferred;

    /*
     * La destinazione effettiva prevale sull'etichetta prodotta dal Task.
     * In questo modo un URL di login non può essere salvato come pagina
     * pubblica e un listing non può essere presentato come dettaglio diretto.
     */
    if (inferred === "reserved-detail") {
        linkAccess = "reserved-detail";
    } else if (
        detailUrlQuality === "listing" ||
        explicitLinkAccess === "public-listing"
    ) {
        linkAccess = "public-listing";
    }

    if (linkAccess === "public-listing") {
        detailUrlQuality = "listing";
    } else if (
        linkAccess === "reserved-detail" &&
        detailUrlQuality === "listing"
    ) {
        detailUrlQuality = "direct";
    }

    const explicitEvidenceUrl =
        validateNullableUrl(
            value.evidenceUrl,
            `${field}.evidenceUrl`,
        );

    const inlineEvidenceUrl =
        extractEvidenceUrl(evidence);

    let evidenceUrl =
        explicitEvidenceUrl ??
        inlineEvidenceUrl ??
        (
            linkAccess === "public-detail"
                ? detailUrl
                : sourceEntryUrl
        );

    if (
        linkAccess === "reserved-detail" &&
        sameNormalizedUrl(
            evidenceUrl,
            detailUrl,
        ) &&
        !sameNormalizedUrl(
            sourceEntryUrl,
            detailUrl,
        )
    ) {
        evidenceUrl = sourceEntryUrl;
    }

    const status = enumValue(
        value.status,
        `${field}.status`,
        [
            "OPEN",
            "UPCOMING",
            "UNKNOWN",
        ] as const,
    );

    let reviewRequired = booleanValue(
        value.reviewRequired,
        `${field}.reviewRequired`,
    );

    if (
        status === "UNKNOWN" ||
        linkAccess === "public-listing"
    ) {
        reviewRequired = true;
    }

    return {
        title,
        detailUrl,
        detailUrlQuality,
        linkAccess,
        evidenceUrl,

        applicationUrl:
            validateNullableUrl(
                value.applicationUrl,
                `${field}.applicationUrl`,
            ),

        sourceName: stringValue(
            value.sourceName,
            `${field}.sourceName`,
            300,
        ),

        sourceEntryUrl,

        issuer: nullableString(
            value.issuer,
            `${field}.issuer`,
            500,
        ),

        status,

        publishedAt: nullableString(
            value.publishedAt,
            `${field}.publishedAt`,
            80,
        ),

        openDate: nullableString(
            value.openDate,
            `${field}.openDate`,
            80,
        ),

        deadline: nullableString(
            value.deadline,
            `${field}.deadline`,
            80,
        ),

        territory: nullableString(
            value.territory,
            `${field}.territory`,
            500,
        ),

        target: nullableString(
            value.target,
            `${field}.target`,
            2000,
        ),

        category: nullableString(
            value.category,
            `${field}.category`,
            500,
        ),

        amount: nullableString(
            value.amount,
            `${field}.amount`,
            2000,
        ),

        aidForm: nullableString(
            value.aidForm,
            `${field}.aidForm`,
            1000,
        ),

        purpose: nullableString(
            value.purpose,
            `${field}.purpose`,
            3000,
        ),

        confidence: enumValue(
            value.confidence,
            `${field}.confidence`,
            [
                "high",
                "medium",
                "low",
            ] as const,
        ),

        reviewRequired,
        evidence,
    };
}

/*
 * Il contratto AIDIT iniziale produceva:
 *
 * errors: [
 *   "descrizione errore"
 * ]
 *
 * Alcune run V2 producono invece:
 *
 * errors: [
 *   {
 *     url: "https://...",
 *     reason: "descrizione errore"
 *   }
 * ]
 *
 * Entrambe le forme sono valide in ingresso.
 *
 * Internamente manteniamo comunque string[],
 * così nessun altro file del backend deve cambiare.
 */
function parseTopLevelError(
    value: unknown,
    index: number,
): string {
    const field = `errors[${index}]`;

    if (typeof value === "string") {
        return stringValue(
            value,
            field,
            1200,
        );
    }

    if (isObject(value)) {
        const reason = stringValue(
            value.reason,
            `${field}.reason`,
            1200,
        );

        const url =
            value.url === null ||
            value.url === undefined
                ? null
                : validateUrl(
                      value.url,
                      `${field}.url`,
                  );

        if (!url) {
            return reason;
        }

        return `${url} — ${reason}`.slice(
            0,
            1200,
        );
    }

    throw new AiditPermanentMessageError(
        `Campo ${field} non valido.`,
    );
}

export function parseAiditScanV2(
    rawBody: string,
): AiditScanV2 {
    if (
        typeof rawBody !== "string" ||
        rawBody.length === 0 ||
        rawBody.length > 2000000
    ) {
        throw new AiditPermanentMessageError(
            "Corpo email AIDIT non valido.",
        );
    }

    let parsed: unknown;

    try {
        parsed = JSON.parse(rawBody);
    } catch {
        throw new AiditPermanentMessageError(
            "Il corpo email AIDIT non contiene JSON valido.",
        );
    }

    if (!isObject(parsed)) {
        throw new AiditPermanentMessageError(
            "Payload AIDIT non valido.",
        );
    }

    if (parsed.schema !== "AIDIT_SCAN_V2") {
        throw new AiditPermanentMessageError(
            "schema AIDIT non valido.",
        );
    }

    if (parsed.pipelineId !== "aidit-bandi-v2") {
        throw new AiditPermanentMessageError(
            "pipelineId AIDIT non valido.",
        );
    }

    if (
        parsed.producer !==
        "chatgpt-task-gmail"
    ) {
        throw new AiditPermanentMessageError(
            "producer AIDIT non valido.",
        );
    }

    if (
        parsed.messageType !==
        "OPPORTUNITY_SCAN"
    ) {
        throw new AiditPermanentMessageError(
            "messageType AIDIT non valido.",
        );
    }

    if (!Array.isArray(parsed.sourceReports)) {
        throw new AiditPermanentMessageError(
            "Campo sourceReports non valido.",
        );
    }

    if (!Array.isArray(parsed.opportunities)) {
        throw new AiditPermanentMessageError(
            "Campo opportunities non valido.",
        );
    }

    if (!Array.isArray(parsed.errors)) {
        throw new AiditPermanentMessageError(
            "Campo errors non valido.",
        );
    }

    if (parsed.sourceReports.length > 200) {
        throw new AiditPermanentMessageError(
            "Campo sourceReports troppo grande.",
        );
    }

    if (parsed.opportunities.length > 500) {
        throw new AiditPermanentMessageError(
            "Campo opportunities troppo grande.",
        );
    }

    if (parsed.errors.length > 200) {
        throw new AiditPermanentMessageError(
            "Campo errors troppo grande.",
        );
    }

    const coverageContract =
        parsed.coverageContract === null ||
        parsed.coverageContract === undefined
            ? null
            : enumValue(
                  parsed.coverageContract,
                  "coverageContract",
                  ["AIDIT_DEEP_V1"] as const,
              );

    const taskPart = stringValue(
        parsed.taskPart,
        "taskPart",
        10,
    );

    const subPart = stringValue(
        parsed.subPart,
        "subPart",
        10,
    );

    const cycle = enumValue(
        parsed.cycle,
        "cycle",
        [
            "AM",
            "PM",
        ] as const,
    );

    const rawRunId = stringValue(
        parsed.runId,
        "runId",
        80,
    );

    const scheduledAt = validateIsoLike(
        stringValue(
            parsed.scheduledAt,
            "scheduledAt",
            80,
        ),
        "scheduledAt",
    );

    const scannedAt = validateIsoLike(
        stringValue(
            parsed.scannedAt,
            "scannedAt",
            80,
        ),
        "scannedAt",
    );

    const taskMatch =
        taskPart.match(/^([1-5])\/5$/);

    if (!taskMatch) {
        throw new AiditPermanentMessageError(
            "Campo taskPart non valido.",
        );
    }

    const subMatch =
        subPart.match(/^([A-F])\/6$/);

    if (!subMatch) {
        throw new AiditPermanentMessageError(
            "Campo subPart non valido.",
        );
    }

    const runMatch = rawRunId.match(
        /^(\d{8})-(AM|PM)-T([1-5])-([A-F])(?:-[A-Za-z0-9][A-Za-z0-9_-]{0,31})?$/,
    );

    if (!runMatch) {
        throw new AiditPermanentMessageError(
            "Campo runId non valido.",
        );
    }

    const runId = [
        runMatch[1],
        runMatch[2],
        `T${runMatch[3]}`,
        runMatch[4],
    ].join("-");

    if (
        runMatch[2] !== cycle ||
        runMatch[3] !== taskMatch[1] ||
        runMatch[4] !== subMatch[1]
    ) {
        throw new AiditPermanentMessageError(
            "runId incoerente con taskPart/subPart/cycle.",
        );
    }

    const scheduledDate = scheduledAt
        .slice(0, 10)
        .replace(/-/g, "");

    if (
        /^\d{8}$/.test(scheduledDate) &&
        runMatch[1] !== scheduledDate
    ) {
        throw new AiditPermanentMessageError(
            "runId incoerente con scheduledAt.",
        );
    }

    const scan: AiditScanV2 = {
        schema: "AIDIT_SCAN_V2",
        pipelineId: "aidit-bandi-v2",
        producer: "chatgpt-task-gmail",
        messageType: "OPPORTUNITY_SCAN",
        coverageContract,
        taskPart,
        subPart,
        cycle,
        runId,
        scheduledAt,
        scannedAt,

        scanStatus: enumValue(
            parsed.scanStatus,
            "scanStatus",
            [
                "SUCCESS",
                "PARTIAL",
                "FAILED",
            ] as const,
        ),

        endpointsAssigned: integerValue(
            parsed.endpointsAssigned,
            "endpointsAssigned",
        ),

        endpointsCompleted: integerValue(
            parsed.endpointsCompleted,
            "endpointsCompleted",
        ),

        endpointsFailed: integerValue(
            parsed.endpointsFailed,
            "endpointsFailed",
        ),

        sourcesAssigned: integerValue(
            parsed.sourcesAssigned,
            "sourcesAssigned",
        ),

        sourcesCompleted: integerValue(
            parsed.sourcesCompleted,
            "sourcesCompleted",
        ),

        sourcesPartial: integerValue(
            parsed.sourcesPartial,
            "sourcesPartial",
        ),

        sourcesFailed: integerValue(
            parsed.sourcesFailed,
            "sourcesFailed",
        ),

        sourceReports: parsed.sourceReports.map(
            (report, index) =>
                parseSourceReport(
                    report,
                    index,
                    coverageContract ===
                        "AIDIT_DEEP_V1",
                ),
        ),

        opportunities: parsed.opportunities.map(
            (opportunity, index) =>
                parseOpportunity(
                    opportunity,
                    index,
                ),
        ),

        errors: parsed.errors.map(
            (error, index) =>
                parseTopLevelError(
                    error,
                    index,
                ),
        ),
    };

    if (
        scan.coverageContract ===
        "AIDIT_DEEP_V1"
    ) {
        /*
         * I contatori globali sono un riepilogo prodotto dal Task e possono
         * contenere piccoli scostamenti aritmetici. I sourceReports sono il
         * dettaglio autorevole: normalizziamo sempre i totali globali da lì,
         * evitando di scartare un'intera email valida per un solo contatore.
         */
        scan.sourcesAssigned =
            scan.sourceReports.length;

        scan.sourcesCompleted =
            scan.sourceReports.filter(
                (report) =>
                    report.status ===
                    "SUCCESS",
            ).length;

        scan.sourcesPartial =
            scan.sourceReports.filter(
                (report) =>
                    report.status ===
                    "PARTIAL",
            ).length;

        scan.sourcesFailed =
            scan.sourceReports.filter(
                (report) =>
                    report.status ===
                    "FAILED",
            ).length;

        scan.endpointsAssigned =
            scan.sourceReports.reduce(
                (total, report) =>
                    total +
                    report.endpointsAssigned,
                0,
            );

        scan.endpointsCompleted =
            scan.sourceReports.reduce(
                (total, report) =>
                    total +
                    report.endpointsCompleted,
                0,
            );

        scan.endpointsFailed =
            scan.sourceReports.reduce(
                (total, report) =>
                    total +
                    report.endpointsFailed,
                0,
            );
    }

    if (
        scan.endpointsCompleted +
            scan.endpointsFailed >
        scan.endpointsAssigned
    ) {
        throw new AiditPermanentMessageError(
            "Contatori endpoint globali incoerenti.",
        );
    }

    if (
        scan.scanStatus === "SUCCESS" &&
        scan.endpointsCompleted +
            scan.endpointsFailed !==
            scan.endpointsAssigned
    ) {
        throw new AiditPermanentMessageError(
            "scanStatus SUCCESS incoerente con i contatori endpoint.",
        );
    }

    if (
        scan.sourcesCompleted +
            scan.sourcesPartial +
            scan.sourcesFailed >
        scan.sourcesAssigned
    ) {
        throw new AiditPermanentMessageError(
            "Contatori source globali incoerenti.",
        );
    }

    if (
        scan.coverageContract ===
        "AIDIT_DEEP_V1"
    ) {
        if (
            scan.scanStatus ===
                "SUCCESS" &&
            scan.sourceReports.some(
                (report) =>
                    !report.coverageComplete
            )
        ) {
            throw new AiditPermanentMessageError(
                "scanStatus SUCCESS senza copertura profonda completa.",
            );
        }
    }

    return scan;
}

export function validateSubjectAgainstScan(
    subject: string,
    scan: AiditScanV2,
): void {
    const match = subject
        .trim()
        .match(
            /^AIDIT-BANDI-V2 \| T([1-5])\/5 \| ([A-F])\/6 \| (AM|PM) \| (.+)$/,
        );

    if (!match) {
        throw new AiditPermanentMessageError(
            "Oggetto email AIDIT non valido.",
        );
    }

    const subjectTaskPart = `${match[1]}/5`;
    const subjectSubPart = `${match[2]}/6`;
    const subjectCycle =
        match[3] as "AM" | "PM";

    const subjectScheduledAt =
        match[4].trim();

    if (
        subjectTaskPart !== scan.taskPart ||
        subjectSubPart !== scan.subPart ||
        subjectCycle !== scan.cycle ||
        subjectScheduledAt !== scan.scheduledAt
    ) {
        throw new AiditPermanentMessageError(
            "Oggetto email incoerente con il payload AIDIT.",
        );
    }
}

function normalizeTextForKey(
    value: string | null,
): string {
    return (value ?? "")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .replace(/\s+/g, " ");
}

export function normalizeOpportunityUrl(
    value: string | null,
): string | null {
    if (!value) {
        return null;
    }

    try {
        const url = new URL(value);

        url.hash = "";

        const trackingParams = [
            "utm_source",
            "utm_medium",
            "utm_campaign",
            "utm_term",
            "utm_content",
            "gclid",
            "fbclid",
            "mc_cid",
            "mc_eid",
        ];

        for (const param of trackingParams) {
            url.searchParams.delete(param);
        }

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
        return value.trim() || null;
    }
}

export function buildOpportunityDedupeKey(
    opportunity: AiditOpportunity,
): string {
    const title =
        normalizeTextForKey(
            opportunity.title,
        );

    const issuer =
        normalizeTextForKey(
            opportunity.issuer,
        );

    const source =
        normalizeTextForKey(
            opportunity.sourceName,
        );

    const territory =
        normalizeTextForKey(
            opportunity.territory,
        );

    /*
     * Un listing può contenere molte misure differenti. La chiave non deve
     * quindi mai ridursi all'URL della pagina aggregatrice quando il titolo è
     * disponibile. In assenza dell'ente emittente usiamo la fonte come
     * discriminante conservativa; la deduplicazione semantica successiva può
     * comunque riunire repliche realmente compatibili provenienti da fonti
     * diverse.
     */
    if (title) {
        return [
            title,
            issuer || source,
            territory,
        ].join("|");
    }

    return (
        normalizeOpportunityUrl(
            opportunity.detailUrl,
        ) ??
        opportunity.detailUrl.trim()
    );
}

export function buildOpportunityDescription(
    opportunity: AiditOpportunity,
): string {
    const blocks: string[] = [];

    if (opportunity.purpose) {
        blocks.push(opportunity.purpose);
    }

    if (opportunity.target) {
        blocks.push(
            `Destinatari: ${opportunity.target}`,
        );
    }

    if (opportunity.aidForm) {
        blocks.push(
            `Forma di aiuto: ${opportunity.aidForm}`,
        );
    }

    if (opportunity.amount) {
        blocks.push(
            `Importo: ${opportunity.amount}`,
        );
    }

    if (opportunity.territory) {
        blocks.push(
            `Territorio: ${opportunity.territory}`,
        );
    }

    if (opportunity.evidence) {
        blocks.push(
            `Evidenza: ${opportunity.evidence}`,
        );
    }

    return blocks
        .join("\n\n")
        .slice(0, 12000);
}