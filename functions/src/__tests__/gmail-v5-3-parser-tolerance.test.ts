import assert from "node:assert/strict";
import test from "node:test";

import {
    parseAiditScanV2,
} from "../ingestion/aidit-scan-v2.js";

function rawOpportunity(
    patch: Record<string, unknown> = {},
) {
    return {
        title: "Bando di prova",
        detailUrl:
            "https://example.com/bando",
        detailUrlQuality: "direct",
        linkAccess: "public-detail",
        evidenceUrl:
            "https://example.com/bando",
        applicationUrl: null,
        sourceName: "Fonte di prova",
        sourceEntryUrl:
            "https://example.com/bandi",
        issuer: "Ente di prova",
        status: "OPEN",
        publishedAt: null,
        openDate: null,
        deadline: "2026-12-31",
        territory: "Italia",
        target: "Imprese",
        category: "Investimenti",
        amount: "10.000 euro",
        aidForm:
            "Contributo a fondo perduto",
        purpose:
            "Sostenere investimenti aziendali",
        confidence: "high",
        reviewRequired: false,
        evidence:
            "Fonte verificata: https://example.com/bando — La pagina conferma la misura.",
        ...patch,
    };
}

function rawPayload({
    entryPatch = {},
    sourcePatch = {},
    scanPatch = {},
    opportunities = [],
    errors = [],
}: {
    entryPatch?: Record<string, unknown>;
    sourcePatch?: Record<string, unknown>;
    scanPatch?: Record<string, unknown>;
    opportunities?: Array<Record<string, unknown>>;
    errors?: unknown[];
} = {}) {
    const entryUrl =
        "https://example.com/bandi";

    return JSON.stringify({
        schema: "AIDIT_SCAN_V2",
        pipelineId: "aidit-bandi-v2",
        producer: "chatgpt-task-gmail",
        messageType: "OPPORTUNITY_SCAN",
        coverageContract:
            "AIDIT_DEEP_V1",
        taskPart: "1/5",
        subPart: "A/6",
        cycle: "AM",
        runId:
            "20260806-AM-T1-A-test",
        scheduledAt:
            "2026-08-06T06:30:00+02:00",
        scannedAt:
            "2026-08-06T06:35:00+02:00",
        scanStatus: "SUCCESS",
        endpointsAssigned: 1,
        endpointsCompleted: 1,
        endpointsFailed: 0,
        sourcesAssigned: 1,
        sourcesCompleted: 1,
        sourcesPartial: 0,
        sourcesFailed: 0,
        sourceReports: [
            {
                sourceName:
                    "Fonte di prova",
                entryUrls: [entryUrl],
                status: "SUCCESS",
                endpointsAssigned: 1,
                endpointsCompleted: 1,
                endpointsFailed: 0,
                candidatesAnalyzed: 1,
                opportunitiesAccepted:
                    opportunities.length,
                failedUrls: [],
                coverageComplete: true,
                entryReports: [
                    {
                        entryUrl,
                        status: "SUCCESS",
                        scanMode:
                            "INITIAL_DEEP",
                        listingPagesVisited: [
                            entryUrl,
                        ],
                        paginationDetected:
                            false,
                        paginationCompleted:
                            true,
                        candidateUrlsFound: 1,
                        candidateUrlsOpened: 1,
                        unopenedCandidateUrls: [],
                        nextPageUrl: null,
                        oldestItemPublishedAt:
                            "2026-01-01",
                        historicalCoverageComplete:
                            true,
                        stopReason:
                            "NO_PAGINATION",
                        ...entryPatch,
                    },
                ],
                ...sourcePatch,
            },
        ],
        opportunities,
        errors,
        ...scanPatch,
    });
}

test(
    "normalizza metadati secondari senza perdere l'email",
    () => {
        const scan = parseAiditScanV2(
            rawPayload({
                entryPatch: {
                    status: "FAILED",
                    scanMode: "RECOVERY",
                    listingPagesVisited: [],
                    paginationDetected: false,
                    paginationCompleted: false,
                    candidateUrlsFound: 0,
                    candidateUrlsOpened: 0,
                    oldestItemPublishedAt: null,
                    historicalCoverageComplete: true,
                    stopReason: "FETCH_FAILED",
                },
                sourcePatch: {
                    status: "FAILED",
                    endpointsCompleted: 0,
                    endpointsFailed: 1,
                    failedUrls: [
                        "https://example.com/bandi",
                    ],
                    coverageComplete: true,
                },
                scanPatch: {
                    scanStatus: "PARTIAL",
                    endpointsCompleted: 0,
                    endpointsFailed: 1,
                    sourcesCompleted: 0,
                    sourcesFailed: 1,
                },
                opportunities: [
                    rawOpportunity({
                        detailUrlQuality:
                            "source-detail",
                        reviewRequired:
                            "https://example.com/verifica",
                    }),
                ],
                errors: [
                    {
                        type: "TECHNICAL_ERROR",
                        urls: [
                            "https://example.com/a",
                            "https://example.com/b",
                        ],
                        message:
                            "Due endpoint non acquisibili.",
                    },
                    {
                        reason:
                            "Errore senza URL.",
                    },
                    {
                        url: "MULTIPLE",
                        reason:
                            "Riepilogo tecnico.",
                    },
                ],
            }),
        );

        const entry =
            scan.sourceReports[0]
                .entryReports[0];

        assert.equal(
            entry.stopReason,
            "TECHNICAL_ERROR",
        );
        assert.equal(
            entry.historicalCoverageComplete,
            false,
        );
        assert.equal(
            scan.sourceReports[0]
                .coverageComplete,
            false,
        );
        assert.deepEqual(
            scan.sourceReports[0]
                .failedUrls,
            [
                {
                    url:
                        "https://example.com/bandi",
                    reason:
                        "Errore segnalato dalla scansione.",
                },
            ],
        );
        assert.equal(
            scan.opportunities[0]
                .detailUrlQuality,
            "direct",
        );
        assert.equal(
            scan.opportunities[0]
                .reviewRequired,
            true,
        );
        assert.equal(
            scan.errors.length,
            4,
        );
        assert.match(
            scan.errors[0],
            /example\.com\/a/,
        );
        assert.equal(
            scan.errors[2],
            "Errore senza URL.",
        );
        assert.match(
            scan.errors[3],
            /^MULTIPLE —/,
        );
    },
);

test(
    "normalizza source-listing e CANDIDATES_UNOPENED",
    () => {
        const scan = parseAiditScanV2(
            rawPayload({
                entryPatch: {
                    status: "PARTIAL",
                    paginationCompleted: false,
                    candidateUrlsFound: 2,
                    candidateUrlsOpened: 1,
                    unopenedCandidateUrls: [
                        "https://example.com/bando-2",
                    ],
                    historicalCoverageComplete: false,
                    stopReason:
                        "CANDIDATES_UNOPENED",
                },
                sourcePatch: {
                    status: "PARTIAL",
                    endpointsCompleted: 0,
                    coverageComplete: false,
                },
                scanPatch: {
                    scanStatus: "PARTIAL",
                    endpointsCompleted: 0,
                    sourcesCompleted: 0,
                    sourcesPartial: 1,
                },
                opportunities: [
                    rawOpportunity({
                        detailUrlQuality:
                            "source-listing",
                        linkAccess:
                            "public-listing",
                    }),
                ],
            }),
        );

        assert.equal(
            scan.sourceReports[0]
                .entryReports[0]
                .stopReason,
            "UNOPENED_CANDIDATES",
        );
        assert.equal(
            scan.opportunities[0]
                .detailUrlQuality,
            "listing",
        );
        assert.equal(
            scan.opportunities[0]
                .reviewRequired,
            true,
        );
    },
);

test(
    "normalizza i motivi di arresto alternativi del Task",
    () => {
        const variants = [
            "NAVIGATION_NOT_EXHAUSTED",
            "PAGINATION_UNRESOLVED",
            "BUDGET_EXHAUSTED",
            "RUN_LIMIT",
        ];

        for (const stopReason of variants) {
            const scan = parseAiditScanV2(
                rawPayload({
                    entryPatch: {
                        status: "PARTIAL",
                        paginationCompleted:
                            false,
                        historicalCoverageComplete:
                            false,
                        stopReason,
                    },
                    sourcePatch: {
                        status: "PARTIAL",
                        endpointsCompleted: 0,
                        coverageComplete: false,
                    },
                    scanPatch: {
                        scanStatus: "PARTIAL",
                        endpointsCompleted: 0,
                        sourcesCompleted: 0,
                        sourcesPartial: 1,
                    },
                }),
            );

            assert.equal(
                scan.sourceReports[0]
                    .entryReports[0]
                    .stopReason,
                "SCAN_LIMIT",
            );
        }
    },
);
test(
    "normalizza task slot counters ed entryReports top-level osservati il 7 agosto",
    () => {
        const entryUrl =
            "https://example.com/bandi";

        const scan = parseAiditScanV2(
            JSON.stringify({
                schema: "AIDIT_SCAN_V2",
                coverageContract:
                    "AIDIT_DEEP_V1",
                task: "T2/5",
                slot: {
                    subPart: "C/6",
                    cycle: "AM",
                    scheduledAt:
                        "2026-08-07T08:30:00+02:00",
                },
                runId:
                    "aidit-t2-c-am-20260807T083000-test",
                scannedAt:
                    "2026-08-07T08:35:46+02:00",
                status: "PARTIAL",
                counters: {
                    sourcesAssigned: 1,
                    sourcesCompleted: 0,
                    sourcesPartial: 1,
                    sourcesFailed: 0,
                    endpointsAssigned: 1,
                    endpointsCompleted: 0,
                    endpointsFailed: 0,
                },
                sourceReports: [
                    {
                        sourceName:
                            "Fonte di prova",
                        entryUrls: [entryUrl],
                        status: "PARTIAL",
                    },
                ],
                entryReports: [
                    {
                        sourceName:
                            "Fonte di prova",
                        entryUrl,
                        status: "PARTIAL",
                        scanMode: "RECOVERY",
                        listingPagesVisited: 1,
                        paginationDetected: false,
                        paginationCompleted: false,
                        candidateUrlsFound: 0,
                        candidateUrlsOpened: 0,
                        nextPageUrl: null,
                        historicalCoverageComplete:
                            false,
                        stopReason:
                            "TECHNICAL_UNRESOLVED",
                    },
                ],
                opportunities: [],
                errors: [],
            }),
        );

        assert.equal(
            scan.pipelineId,
            "aidit-bandi-v2",
        );
        assert.equal(
            scan.producer,
            "chatgpt-task-gmail",
        );
        assert.equal(
            scan.messageType,
            "OPPORTUNITY_SCAN",
        );
        assert.equal(scan.taskPart, "2/5");
        assert.equal(scan.subPart, "C/6");
        assert.equal(scan.cycle, "AM");
        assert.equal(
            scan.runId,
            "20260807-AM-T2-C",
        );
        assert.equal(
            scan.sourceReports[0]
                .entryReports.length,
            1,
        );
        assert.deepEqual(
            scan.sourceReports[0]
                .entryReports[0]
                .listingPagesVisited,
            [entryUrl],
        );
        assert.equal(
            scan.sourceReports[0]
                .entryReports[0]
                .stopReason,
            "TECHNICAL_ERROR",
        );
    },
);

test(
    "normalizza identita RESTORED e SCAN_REPORT osservate il 9 agosto",
    () => {
        const entryUrl =
            "https://example.com/bandi";

        const scan = parseAiditScanV2(
            JSON.stringify({
                schema: "AIDIT_SCAN_V2",
                pipelineId:
                    "AIDIT-BANDI-V5.2.2-RESTORED",
                producer: "ChatGPT",
                messageType: "SCAN_REPORT",
                coverageContract:
                    "AIDIT_DEEP_V1",
                taskPart: "2/5",
                subPart: "B/6",
                cycle: "PM",
                runId:
                    "20260809-PM-T2-B",
                scheduledAt:
                    "2026-08-09T13:30:00+02:00",
                scannedAt:
                    "2026-08-09T13:33:37+02:00",
                scanStatus: "PARTIAL",
                endpointsAssigned: 1,
                endpointsCompleted: 0,
                endpointsFailed: 0,
                sourcesAssigned: 1,
                sourcesCompleted: 0,
                sourcesPartial: 1,
                sourcesFailed: 0,
                sourceReports: [
                    {
                        sourceName:
                            "Fonte di prova",
                        entryUrls: [entryUrl],
                        status: "PARTIAL",
                        endpointsAssigned: 1,
                        endpointsCompleted: 0,
                        endpointsFailed: 0,
                        opportunitiesAccepted: 0,
                        entryReports: [
                            {
                                entryUrl,
                                status: "PARTIAL",
                                scanMode: "RECOVERY",
                                listingPagesVisited: 1,
                                paginationDetected:
                                    false,
                                paginationCompleted:
                                    false,
                                candidateUrlsFound: 0,
                                candidateUrlsOpened: 0,
                                unopenedCandidateUrls: [],
                                nextPageUrl: null,
                                historicalCoverageComplete:
                                    false,
                                stopReason:
                                    "CANDIDATE_NOT_OPENED",
                            },
                        ],
                    },
                ],
                opportunities: [],
                errors: [],
            }),
        );

        assert.equal(
            scan.pipelineId,
            "aidit-bandi-v2",
        );
        assert.equal(
            scan.producer,
            "chatgpt-task-gmail",
        );
        assert.equal(
            scan.messageType,
            "OPPORTUNITY_SCAN",
        );
        assert.equal(
            scan.sourceReports[0]
                .entryReports[0]
                .stopReason,
            "UNOPENED_CANDIDATES",
        );
    },
);

test(
    "normalizza T-prefisso counters e riepiloghi source osservati nelle run successive",
    () => {
        const entryUrl =
            "https://example.com/bandi";

        const opportunity = rawOpportunity();

        const scan = parseAiditScanV2(
            JSON.stringify({
                schema: "AIDIT_SCAN_V2",
                pipelineId:
                    "aidit-bandi-v2",
                producer:
                    "chatgpt-task-gmail",
                messageType:
                    "OPPORTUNITY_SCAN",
                coverageContract:
                    "AIDIT_DEEP_V1",
                taskPart: "T1/5",
                subPart: "F/6",
                cycle: "PM",
                slot: {
                    timezone:
                        "Europe/Rome",
                    scheduledAt:
                        "2026-08-09T17:30:00+02:00",
                },
                runId:
                    "aidit-t1-f6-pm-38ad7e7725cf",
                scannedAt:
                    "2026-08-09T17:32:39+02:00",
                scanStatus: "PARTIAL",
                counters: {
                    sourcesAssigned: 1,
                    sourcesCompleted: 0,
                    sourcesPartial: 1,
                    sourcesFailed: 0,
                    endpointsAssigned: 1,
                    endpointsCompleted: 0,
                    endpointsPartial: 1,
                    endpointsFailed: 0,
                },
                sourceReports: [
                    {
                        sourceName:
                            "Fonte di prova",
                        entryUrls: [entryUrl],
                        status: "PARTIAL",
                        candidatesFound: 2,
                        candidatesOpened: 1,
                    },
                ],
                entryReports: [
                    {
                        sourceName:
                            "Fonte di prova",
                        entryUrl,
                        status: "PARTIAL",
                        scanMode: "RECOVERY",
                        listingPagesVisited: [
                            entryUrl,
                        ],
                        paginationDetected: false,
                        paginationCompleted: false,
                        candidateUrlsFound: 2,
                        candidateUrlsOpened: 1,
                        unopenedCandidateUrls: [
                            "https://example.com/bando-2",
                        ],
                        nextPageUrl: null,
                        oldestItemDateReached:
                            "2026-07-01",
                        historicalCoverageComplete:
                            false,
                        stopReason:
                            "UNOPENED_CANDIDATE",
                    },
                ],
                opportunities: [opportunity],
                errors: [],
            }),
        );

        assert.equal(scan.taskPart, "1/5");
        assert.equal(
            scan.runId,
            "20260809-PM-T1-F",
        );
        assert.equal(
            scan.sourceReports[0]
                .candidatesAnalyzed,
            1,
        );
        assert.equal(
            scan.sourceReports[0]
                .opportunitiesAccepted,
            1,
        );
        assert.equal(
            scan.sourceReports[0]
                .entryReports[0]
                .oldestItemPublishedAt,
            "2026-07-01",
        );
    },
);

test(
    "normalizza lo schema opportunity storico del 7 agosto senza inventare dati di fonte",
    () => {
        const listingA =
            "https://example.com/credito";
        const listingB =
            "https://example.com/bandi";

        const scan = parseAiditScanV2(
            JSON.stringify({
                schema: "AIDIT_SCAN_V2",
                coverageContract:
                    "AIDIT_DEEP_V1",
                task: "T2/5",
                slot: {
                    subPart: "C/6",
                    cycle: "AM",
                    scheduledAt:
                        "2026-08-07T08:30:00+02:00",
                },
                runId:
                    "aidit-t2-c-am-20260807T083000-test",
                scannedAt:
                    "2026-08-07T08:35:46+02:00",
                status: "PARTIAL",
                counters: {
                    sourcesAssigned: 1,
                    sourcesCompleted: 0,
                    sourcesPartial: 1,
                    sourcesFailed: 0,
                    endpointsAssigned: 2,
                    endpointsCompleted: 0,
                    endpointsFailed: 0,
                },
                sourceReports: [
                    {
                        sourceName:
                            "Fonte storica",
                        entryUrls: [
                            listingA,
                            listingB,
                        ],
                        status: "PARTIAL",
                    },
                ],
                entryReports: [
                    {
                        entryUrl: listingA,
                        status: "PARTIAL",
                        scanMode: "RECOVERY",
                        listingPagesVisited: [
                            listingA,
                        ],
                        paginationDetected: false,
                        paginationCompleted: false,
                        candidateUrlsFound: 1,
                        candidateUrlsOpened: 1,
                        unopenedCandidateUrls: [],
                        nextPageUrl: null,
                        historicalCoverageComplete:
                            false,
                        stopReason:
                            "TECHNICAL_ERROR",
                    },
                    {
                        entryUrl: listingB,
                        status: "PARTIAL",
                        scanMode: "RECOVERY",
                        listingPagesVisited: [
                            listingB,
                        ],
                        paginationDetected: false,
                        paginationCompleted: false,
                        candidateUrlsFound: 1,
                        candidateUrlsOpened: 1,
                        unopenedCandidateUrls: [],
                        nextPageUrl: null,
                        historicalCoverageComplete:
                            false,
                        stopReason:
                            "TECHNICAL_ERROR",
                    },
                ],
                opportunities: [
                    {
                        sourceName:
                            "Fonte storica",
                        title:
                            "Bando Innovazione Digitale 2026",
                        status: "UNKNOWN",
                        openDate: "2026-07-20",
                        deadline: null,
                        benefitType:
                            "sovvenzione",
                        benefit:
                            "Contributo per innovazione digitale.",
                        beneficiaries:
                            "Imprese ammissibili",
                        territory: "Italia",
                        applicationUrl: listingA,
                        evidenceUrl: listingA,
                        evidence:
                            `Fonte verificata: ${listingA} — La pagina listing conferma la misura.`,
                        linkAccess:
                            "public-listing",
                        reviewRequired: true,
                    },
                ],
                errors: [],
            }),
        );

        const opportunity =
            scan.opportunities[0];

        assert.equal(
            opportunity.detailUrl,
            listingA,
        );
        assert.equal(
            opportunity.detailUrlQuality,
            "listing",
        );
        assert.equal(
            opportunity.sourceEntryUrl,
            listingA,
        );
        assert.equal(
            opportunity.target,
            "Imprese ammissibili",
        );
        assert.equal(
            opportunity.aidForm,
            "sovvenzione",
        );
        assert.equal(
            opportunity.purpose,
            "Contributo per innovazione digitale.",
        );
        assert.equal(
            opportunity.confidence,
            "low",
        );
    },
);

test(
    "normalizza counts come alias storico di counters",
    () => {
        const scan = parseAiditScanV2(
            rawPayload({
                scanPatch: {
                    endpointsAssigned:
                        undefined,
                    endpointsCompleted:
                        undefined,
                    endpointsFailed:
                        undefined,
                    sourcesAssigned:
                        undefined,
                    sourcesCompleted:
                        undefined,
                    sourcesPartial:
                        undefined,
                    sourcesFailed:
                        undefined,
                    counts: {
                        endpointsAssigned: 1,
                        endpointsCompleted: 1,
                        endpointsFailed: 0,
                        sourcesAssigned: 1,
                        sourcesCompleted: 1,
                        sourcesPartial: 0,
                        sourcesFailed: 0,
                    },
                },
            }),
        );

        assert.equal(
            scan.endpointsAssigned,
            1,
        );
        assert.equal(scan.sourcesAssigned, 1);
    },
);

test(
    "ignora placeholder testuali negli unopenedCandidateUrls ma conserva il candidato non aperto",
    () => {
        const scan = parseAiditScanV2(
            rawPayload({
                entryPatch: {
                    status: "PARTIAL",
                    paginationCompleted: true,
                    candidateUrlsFound: 1,
                    candidateUrlsOpened: 0,
                    unopenedCandidateUrls: [
                        "BANDO RINNOVA VEICOLI — detail URL non risolto dal listing corrente",
                    ],
                    historicalCoverageComplete:
                        true,
                    stopReason:
                        "UNOPENED_CANDIDATE",
                },
                sourcePatch: {
                    status: "PARTIAL",
                    endpointsCompleted: 0,
                    coverageComplete: false,
                },
                scanPatch: {
                    scanStatus: "PARTIAL",
                    endpointsCompleted: 0,
                    sourcesCompleted: 0,
                    sourcesPartial: 1,
                },
            }),
        );

        const entry =
            scan.sourceReports[0]
                .entryReports[0];

        assert.equal(
            entry.candidateUrlsFound,
            1,
        );
        assert.equal(
            entry.candidateUrlsOpened,
            0,
        );
        assert.deepEqual(
            entry.unopenedCandidateUrls,
            [],
        );
        assert.equal(
            entry.stopReason,
            "UNOPENED_CANDIDATES",
        );
    },
);

test(
    "deduplica e completa entryReports top-level per entryUrl senza sovrassegnarli per sourceName",
    () => {
        const entryA =
            "https://example.com/a";
        const entryB =
            "https://example.com/b";

        const scan = parseAiditScanV2(
            JSON.stringify({
                schema: "AIDIT_SCAN_V2",
                pipelineId:
                    "aidit-bandi-v2",
                producer:
                    "chatgpt-task-gmail",
                messageType:
                    "OPPORTUNITY_SCAN",
                coverageContract:
                    "AIDIT_DEEP_V1",
                taskPart: "2/5",
                subPart: "F/6",
                cycle: "PM",
                runId:
                    "20260808-PM-T2-F",
                scheduledAt:
                    "2026-08-08T17:30:00+02:00",
                scannedAt:
                    "2026-08-08T17:37:49+02:00",
                scanStatus: "PARTIAL",
                endpointsAssigned: 2,
                endpointsCompleted: 0,
                endpointsFailed: 0,
                sourcesAssigned: 2,
                sourcesCompleted: 0,
                sourcesPartial: 2,
                sourcesFailed: 0,
                sourceReports: [
                    {
                        sourceName:
                            "Fonte duplicata",
                        entryUrls: [entryA],
                        status: "PARTIAL",
                    },
                    {
                        sourceName:
                            "Fonte duplicata",
                        entryUrls: [entryB],
                        status: "PARTIAL",
                    },
                ],
                entryReports: [
                    {
                        sourceName:
                            "Fonte duplicata",
                        entryUrl: entryA,
                        status: "PARTIAL",
                        scanMode: "RECOVERY",
                        listingPagesVisited: [
                            entryA,
                        ],
                        paginationDetected: false,
                        paginationCompleted: false,
                        candidateUrlsFound: 0,
                        candidateUrlsOpened: 0,
                        unopenedCandidateUrls: [],
                        nextPageUrl: null,
                        historicalCoverageComplete:
                            false,
                        stopReason:
                            "TECHNICAL_ERROR",
                    },
                    {
                        sourceName:
                            "Fonte duplicata",
                        entryUrl: entryB,
                        status: "PARTIAL",
                        scanMode: "RECOVERY",
                        listingPagesVisited: [
                            entryB,
                        ],
                        paginationDetected: false,
                        paginationCompleted: false,
                        candidateUrlsFound: 0,
                        candidateUrlsOpened: 0,
                        unopenedCandidateUrls: [],
                        nextPageUrl: null,
                        historicalCoverageComplete:
                            false,
                        stopReason:
                            "TECHNICAL_ERROR",
                    },
                ],
                opportunities: [],
                errors: [],
            }),
        );

        assert.equal(
            scan.sourceReports[0]
                .entryReports.length,
            1,
        );
        assert.equal(
            scan.sourceReports[0]
                .entryReports[0].entryUrl,
            entryA,
        );
        assert.equal(
            scan.sourceReports[1]
                .entryReports[0].entryUrl,
            entryB,
        );
    },
);

test(
    "continua a rifiutare identita AIDIT sconosciute",
    () => {
        assert.throws(
            () =>
                parseAiditScanV2(
                    rawPayload({
                        scanPatch: {
                            pipelineId:
                                "pipeline-non-riconosciuta",
                        },
                    }),
                ),
            /pipelineId AIDIT non valido/,
        );
    },
);
