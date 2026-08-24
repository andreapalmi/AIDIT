import assert from "node:assert/strict";
import test from "node:test";

import {
    buildOpportunityDedupeKey,
    parseAiditScanV2,
    type AiditOpportunity,
} from "../ingestion/aidit-scan-v2.js";

import {
    measureIdentitiesAreCompatible,
    measureIdentityForOpportunity,
    opportunityTypeMetadata,
} from "../ingestion/gmail-v4-quality.js";

function opportunity(
    patch: Partial<AiditOpportunity>,
): AiditOpportunity {
    return {
        title: "Bando di prova",
        detailUrl:
            "https://example.com/dettaglio",
        detailUrlQuality: "direct",
        linkAccess: "public-detail",
        evidenceUrl:
            "https://example.com/dettaglio",
        applicationUrl: null,
        sourceName: "Fonte di prova",
        sourceEntryUrl:
            "https://example.com/listing",
        issuer: "Ente di prova",
        status: "OPEN",
        publishedAt: null,
        openDate: null,
        deadline: null,
        territory: "Italia",
        target: "Imprese",
        category: "Investimenti",
        amount:
            "Contributo fino a 10.000 euro",
        aidForm:
            "Contributo a fondo perduto",
        purpose:
            "Sostenere investimenti aziendali",
        confidence: "high",
        reviewRequired: false,
        evidence:
            "Fonte verificata: https://example.com/dettaglio — La pagina conferma la misura.",
        ...patch,
    };
}

function compatible(
    first: Partial<AiditOpportunity>,
    second: Partial<AiditOpportunity>,
) {
    return measureIdentitiesAreCompatible(
        measureIdentityForOpportunity(
            opportunity(first),
        ),
        measureIdentityForOpportunity(
            opportunity(second),
        ),
    );
}

test(
    "due bandi sullo stesso listing mantengono chiavi differenti",
    () => {
        const common = {
            detailUrl:
                "https://www.confindustria.pc.it/mobile/notizie-elenco.asp?sezione=Credito+e+Finanza",
            detailUrlQuality:
                "listing" as const,
            linkAccess:
                "public-listing" as const,
            issuer: null,
            territory: null,
            sourceName:
                "CONFINDUSTRIA PIACENZA",
        };

        const digital =
            buildOpportunityDedupeKey(
                opportunity({
                    ...common,
                    title:
                        "Bando Innovazione Digitale 2026",
                }),
            );

        const energy =
            buildOpportunityDedupeKey(
                opportunity({
                    ...common,
                    title:
                        "Bando Efficienza Energetica 2026",
                }),
            );

        assert.notEqual(
            digital,
            energy,
        );
    },
);

test(
    "le varianti del bando Formazione Lavoro Alto Piemonte vengono unite",
    () => {
        assert.equal(
            compatible(
                {
                    title:
                        "Bando Formazione-Lavoro e Certificazione Competenze 2026",
                    issuer:
                        "Camera di Commercio Monte Rosa Laghi Alto Piemonte",
                    territory:
                        "Province di Biella, Novara, Verbano-Cusio-Ossola e Vercelli",
                },
                {
                    title:
                        "Bando Formazione-lavoro e certificazione delle competenze 2026",
                    issuer:
                        "Camera di Commercio Monte Rosa Laghi Alto Piemonte",
                    territory:
                        "Biella, Novara, Verbano Cusio Ossola e Vercelli",
                },
            ),
            true,
        );
    },
);

test(
    "GreenTour nazionale e replica regionale vengono unite",
    () => {
        assert.equal(
            compatible(
                {
                    title: "GreenTour",
                    issuer:
                        "Ministero del Turismo",
                    territory: "Italia",
                },
                {
                    title:
                        "GreenTour 2026 - Agevolazioni per il settore turistico",
                    issuer:
                        "CONFINDUSTRIA VERONA",
                    territory: "Veneto",
                },
            ),
            true,
        );
    },
);

test(
    "le varianti del Voucher Doppia Transizione Marche vengono unite",
    () => {
        assert.equal(
            compatible(
                {
                    title:
                        "Bando Voucher Doppia Transizione 2026 - Unioncamere Marche",
                    issuer:
                        "Unioncamere Marche",
                    territory: "Marche",
                },
                {
                    title:
                        "Bando Voucher Doppia Transizione 2026 Marche",
                    issuer:
                        "Camera di Commercio delle Marche",
                    territory: "Marche",
                },
            ),
            true,
        );
    },
);

test(
    "le varianti del cosviluppo Italia Francia nella stessa sessione vengono unite",
    () => {
        assert.equal(
            compatible(
                {
                    title:
                        "Bando Cosviluppo e Coproduzione Italia-Francia 2026 – seconda sessione",
                    issuer:
                        "Ministero della Cultura e CNC",
                    territory:
                        "Italia-Francia",
                },
                {
                    title:
                        "Bando per contributi selettivi allo sviluppo e alla coproduzione di opere franco-italiane - Anno 2026, seconda sessione",
                    issuer:
                        "Direzione Generale Cinema e Audiovisivo - Ministero della Cultura e Centre national du cinéma",
                    territory:
                        "Italia e Francia",
                },
            ),
            true,
        );
    },
);

test(
    "le varianti Rinnova Veicoli Lombardia vengono unite",
    () => {
        assert.equal(
            compatible(
                {
                    title:
                        "Bando Rinnova Veicoli 2026/2027 – prima finestra",
                    issuer:
                        "Regione Lombardia / Unioncamere Lombardia",
                    territory:
                        "Lombardia",
                },
                {
                    title:
                        "Rinnova veicoli 2026-2027 per MPMI e lavoratori autonomi",
                    issuer:
                        "Regione Lombardia",
                    territory:
                        "Lombardia",
                },
            ),
            true,
        );
    },
);

test(
    "le varianti SIMEST Energia vengono unite",
    () => {
        assert.equal(
            compatible(
                {
                    title:
                        "Energia per la competitività internazionale",
                    issuer: "SIMEST",
                    territory: "Italia",
                },
                {
                    title:
                        "SIMEST - finanziamenti alle imprese per il caro energia",
                    issuer: "SIMEST",
                    territory: "Italia",
                },
            ),
            true,
        );
    },
);

test(
    "le varianti del credito gasolio autotrasporto vengono unite",
    () => {
        assert.equal(
            compatible(
                {
                    title:
                        "Credito d'imposta per imprese di autotrasporto merci contro l'aumento del prezzo del gasolio",
                    issuer:
                        "Ministero delle Infrastrutture e dei Trasporti",
                    territory: "Italia",
                },
                {
                    title:
                        "Credito d'imposta sul 70% della maggiore spesa per il gasolio da autotrazione per autotrasporto merci",
                    issuer:
                        "MIT",
                    territory: "Italia",
                },
            ),
            true,
        );
    },
);

test(
    "il Tax Credit cinema non collide con la misura piemontese di attrazione investimenti",
    () => {
        assert.equal(
            compatible(
                {
                    title:
                        "Tax Credit per l’attrazione in Italia di investimenti cinematografici e audiovisivi – Anno 2026",
                    issuer:
                        "Ministero della Cultura",
                    territory: "Italia",
                },
                {
                    title:
                        "Misura sull'attrazione e il sostegno della propensione agli investimenti nel territorio",
                    issuer:
                        "Regione Piemonte",
                    territory: "Piemonte",
                },
            ),
            false,
        );
    },
);

test(
    "I3 Strand 1 e Strand 2a restano separati",
    () => {
        assert.equal(
            compatible(
                {
                    title:
                        "I3 2026 – Strand 1 – I3-2026-INV1",
                    issuer:
                        "Commissione europea – EISMEA",
                    territory:
                        "Unione europea",
                },
                {
                    title:
                        "I3 2026 – Strand 2a – I3-2026-INV2a",
                    issuer:
                        "Commissione europea – EISMEA",
                    territory:
                        "Unione europea",
                },
            ),
            false,
        );
    },
);

test(
    "bonus ordinario e domande residue restano separati",
    () => {
        assert.equal(
            compatible(
                {
                    title:
                        "Bonus Giovani 2026",
                    issuer: "INPS",
                    territory: "Italia",
                    target:
                        "Assunzioni effettuate dal 1 gennaio al 31 dicembre 2026",
                },
                {
                    title:
                        "Bonus Coesione Giovani - domande residue entro il 30 settembre 2026",
                    issuer: "INPS",
                    territory: "Italia",
                    target:
                        "Rapporti agevolati dal 1 settembre 2024 al 31 dicembre 2025",
                    evidence:
                        "Fonte verificata: https://example.com — Istanze residue per il periodo 2024-2025.",
                },
            ),
            false,
        );
    },
);

test(
    "le varianti dell'esonero per l'assunzione di madri con almeno tre figli vengono unite",
    () => {
        assert.equal(
            compatible(
                {
                    title:
                        "Bonus assunzioni madri con almeno tre figli — 2026",
                    issuer: "INPS",
                    territory: "Italia",
                    aidForm:
                        "Esonero contributivo",
                },
                {
                    title:
                        "Esonero contributivo per l'assunzione di lavoratrici madri - Legge di Bilancio 2026",
                    issuer: "INPS",
                    territory: "Italia",
                    target:
                        "Madri con almeno tre figli minorenni",
                    aidForm:
                        "Esonero contributivo",
                },
            ),
            true,
        );
    },
);

test(
    "la rassegna SWIch e il dettaglio ufficiale Piemonte vengono uniti",
    () => {
        assert.equal(
            compatible(
                {
                    title:
                        "Bando SWIch — 40 milioni per l'innovazione",
                    issuer:
                        "Elettricità Futura",
                    territory: "Piemonte",
                },
                {
                    title:
                        "PR FESR 2021-2027 SWIch - Edizione 2026",
                    issuer:
                        "Regione Piemonte",
                    territory: "Piemonte",
                },
            ),
            true,
        );
    },
);

test(
    "la segnalazione generica delle fiere lombarde viene unita al secondo sportello ufficiale",
    () => {
        assert.equal(
            compatible(
                {
                    title:
                        "Contributi per la partecipazione a fiere internazionali",
                    issuer:
                        "Elettricità Futura",
                    territory: "Lombardia",
                    target:
                        "Imprese lombarde",
                },
                {
                    title:
                        "Contributi per la partecipazione delle MPMI alle fiere internazionali in Lombardia — secondo sportello 2026",
                    issuer:
                        "Unioncamere Lombardia",
                    territory: "Lombardia",
                    target: "MPMI",
                },
            ),
            true,
        );
    },
);

test(
    "le fiere internazionali nazionali o umbre non vengono fuse con il bando lombardo",
    () => {
        assert.equal(
            compatible(
                {
                    title:
                        "Contributi a favore di PMI per partecipazione a fiere internazionali dal 1 aprile al 31 dicembre 2026",
                    issuer:
                        "Confindustria Umbria",
                    territory: "Italia",
                },
                {
                    title:
                        "Contributi per la partecipazione delle MPMI alle fiere internazionali in Lombardia — secondo sportello 2026",
                    issuer:
                        "Unioncamere Lombardia",
                    territory: "Lombardia",
                },
            ),
            false,
        );
    },
);

test(
    "un contributo agli investimenti non diventa incentivo occupazionale per la sola parola occupazione",
    () => {
        assert.equal(
            opportunityTypeMetadata({
                title:
                    "Attrazione degli investimenti delle Grandi Imprese in Calabria",
                category:
                    "Investimenti produttivi; innovazione; ricerca e sviluppo",
                aidForm:
                    "Contributo in conto capitale",
                purpose:
                    "Attrarre investimenti con impatto occupazionale",
            }).opportunityType,
            "grant",
        );
    },
);

test(
    "una misura mista di finanziamento e sovvenzione resta finanziamento agevolato",
    () => {
        assert.equal(
            opportunityTypeMetadata({
                title:
                    "Misura sull'attrazione e il sostegno della propensione agli investimenti nel territorio",
                category:
                    "Investimenti produttivi e occupazione",
                aidForm:
                    "Finanziamento agevolato e sovvenzione",
                purpose:
                    "Sostenere investimenti e incremento occupazionale",
            }).opportunityType,
            "subsidized-financing",
        );
    },
);

test(
    "un esonero per assunzioni resta un incentivo occupazionale",
    () => {
        assert.equal(
            opportunityTypeMetadata({
                title:
                    "Esonero contributivo per l'assunzione di madri con almeno tre figli",
                category: "Occupazione",
                aidForm:
                    "Esonero contributivo",
                purpose:
                    "Favorire le assunzioni",
            }).opportunityType,
            "employment-incentive",
        );
    },
);

function deepPayload(
    entryPatch: Record<string, unknown>,
    sourcePatch: Record<string, unknown> = {},
    scanPatch: Record<string, unknown> = {},
) {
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
            "20260803-AM-T1-A",
        scheduledAt:
            "2026-08-03T06:30:00+02:00",
        scannedAt:
            "2026-08-03T06:35:00+02:00",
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
                candidatesAnalyzed: 2,
                opportunitiesAccepted: 1,
                failedUrls: [],
                coverageComplete: true,
                entryReports: [
                    {
                        entryUrl,
                        status:
                            "SUCCESS",
                        scanMode:
                            "INITIAL_DEEP",
                        listingPagesVisited: [
                            entryUrl,
                            `${entryUrl}?page=2`,
                        ],
                        paginationDetected:
                            true,
                        paginationCompleted:
                            true,
                        candidateUrlsFound: 2,
                        candidateUrlsOpened: 2,
                        unopenedCandidateUrls: [],
                        nextPageUrl: null,
                        oldestItemPublishedAt:
                            "2025-01-01",
                        historicalCoverageComplete:
                            true,
                        stopReason:
                            "ARCHIVE_EXHAUSTED",
                        ...entryPatch,
                    },
                ],
                ...sourcePatch,
            },
        ],
        opportunities: [],
        errors: [],
        ...scanPatch,
    });
}

test(
    "il parser accetta un report di copertura profonda completo",
    () => {
        const scan =
            parseAiditScanV2(
                deepPayload({}),
            );

        assert.equal(
            scan.sourceReports[0]
                .coverageComplete,
            true,
        );

        assert.equal(
            scan.sourceReports[0]
                .entryReports[0]
                .candidateUrlsOpened,
            2,
        );
    },
);

test(
    "il parser rifiuta SUCCESS quando un candidato non è stato aperto",
    () => {
        assert.throws(() =>
            parseAiditScanV2(
                deepPayload({
                    candidateUrlsOpened: 1,
                    unopenedCandidateUrls: [
                        "https://example.com/bando-2",
                    ],
                }),
            ),
        );
    },
);

test(
    "il parser accetta una scansione profonda parziale con cursor di continuazione",
    () => {
        const scan =
            parseAiditScanV2(
                deepPayload(
                    {
                        status:
                            "PARTIAL",
                        paginationCompleted:
                            false,
                        candidateUrlsFound: 3,
                        candidateUrlsOpened: 3,
                        nextPageUrl:
                            "https://example.com/bandi?page=3",
                        historicalCoverageComplete:
                            false,
                        stopReason:
                            "MAX_PAGES_PER_RUN",
                    },
                    {
                        status:
                            "PARTIAL",
                        endpointsCompleted: 0,
                        coverageComplete:
                            false,
                    },
                    {
                        scanStatus:
                            "PARTIAL",
                        endpointsCompleted: 0,
                        sourcesCompleted: 0,
                        sourcesPartial: 1,
                    },
                ),
            );

        assert.equal(
            scan.sourceReports[0]
                .entryReports[0]
                .nextPageUrl,
            "https://example.com/bandi?page=3",
        );
    },
);

test(
    "il parser accetta un suffisso tecnico nel runId e lo normalizza",
    () => {
        const scan =
            parseAiditScanV2(
                deepPayload(
                    {},
                    {},
                    {
                        runId:
                            "20260803-AM-T1-A-cc1f350f",
                    },
                ),
            );

        assert.equal(
            scan.runId,
            "20260803-AM-T1-A",
        );
    },
);

test(
    "il parser accetta UNOPENED_CANDIDATES per una scansione parziale",
    () => {
        const scan =
            parseAiditScanV2(
                deepPayload(
                    {
                        status:
                            "PARTIAL",
                        paginationCompleted:
                            false,
                        candidateUrlsFound: 2,
                        candidateUrlsOpened: 1,
                        unopenedCandidateUrls: [
                            "https://example.com/bando-2",
                        ],
                        historicalCoverageComplete:
                            false,
                        stopReason:
                            "UNOPENED_CANDIDATES",
                    },
                    {
                        status:
                            "PARTIAL",
                        endpointsCompleted: 0,
                        coverageComplete:
                            false,
                    },
                    {
                        scanStatus:
                            "PARTIAL",
                    },
                ),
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
    "il parser accetta SCAN_LIMIT per una scansione parziale",
    () => {
        const scan =
            parseAiditScanV2(
                deepPayload(
                    {
                        status:
                            "PARTIAL",
                        paginationCompleted:
                            false,
                        historicalCoverageComplete:
                            false,
                        stopReason:
                            "SCAN_LIMIT",
                    },
                    {
                        status:
                            "PARTIAL",
                        endpointsCompleted: 0,
                        coverageComplete:
                            false,
                    },
                    {
                        scanStatus:
                            "PARTIAL",
                    },
                ),
            );

        assert.equal(
            scan.sourceReports[0]
                .entryReports[0]
                .stopReason,
            "SCAN_LIMIT",
        );
    },
);

test(
    "i contatori globali vengono ricalcolati dai sourceReports",
    () => {
        const scan =
            parseAiditScanV2(
                deepPayload(
                    {},
                    {},
                    {
                        endpointsAssigned: 99,
                        endpointsCompleted: 0,
                        endpointsFailed: 99,
                        sourcesAssigned: 99,
                        sourcesCompleted: 0,
                        sourcesPartial: 99,
                        sourcesFailed: 0,
                    },
                ),
            );

        assert.equal(
            scan.endpointsAssigned,
            1,
        );

        assert.equal(
            scan.endpointsCompleted,
            1,
        );

        assert.equal(
            scan.endpointsFailed,
            0,
        );

        assert.equal(
            scan.sourcesAssigned,
            1,
        );

        assert.equal(
            scan.sourcesCompleted,
            1,
        );

        assert.equal(
            scan.sourcesPartial,
            0,
        );
    },
);