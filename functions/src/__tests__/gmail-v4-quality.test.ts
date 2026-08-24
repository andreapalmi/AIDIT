import assert from "node:assert/strict";
import test from "node:test";

import {
    isConcreteEconomicOpportunity,
    measureIdentitiesAreCompatible,
    measureIdentitiesReferToSameSpecificPage,
    measureIdentityForOpportunity,
    normalizedOpportunityStatus,
    opportunityQualityRejectionReason,
    opportunityTypeMetadata,
    verificationMetadata,
} from "../ingestion/gmail-v4-quality.js";

import {
    parseAiditScanV2,
    type AiditOpportunity,
} from "../ingestion/aidit-scan-v2.js";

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

        sourceName:
            "Fonte di prova",

        sourceEntryUrl:
            "https://example.com/listing",

        issuer:
            "Ente di prova",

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
            "La pagina indica uno sportello aperto.",

        ...patch,
    };
}

test(
    "un evento senza beneficio economico viene escluso",
    () => {
        const result =
            isConcreteEconomicOpportunity(
                opportunity({
                    title:
                        "AURA - The Luxury Travel Event",

                    category:
                        "Turismo",

                    amount: null,

                    aidForm:
                        "Riapertura termini di partecipazione",

                    purpose:
                        "Partecipazione a evento B2B",

                    evidence:
                        "La fonte segnala la riapertura dei termini.",
                }),
            );

        assert.equal(
            result,
            false,
        );
    },
);

test(
    "una notizia generica senza beneficio economico viene esclusa",
    () => {
        const result =
            isConcreteEconomicOpportunity(
                opportunity({
                    title:
                        "Piano strategico per la competitività delle imprese",

                    category:
                        "Politiche industriali",

                    amount: null,
                    aidForm: null,

                    purpose:
                        "Presentare le priorità del sistema produttivo",

                    evidence:
                        "La pagina descrive il piano e le sue linee guida.",
                }),
            );

        assert.equal(
            result,
            false,
        );
    },
);

test(
    "un evento con voucher economico resta valido",
    () => {
        const result =
            isConcreteEconomicOpportunity(
                opportunity({
                    title:
                        "Fiera internazionale con voucher per le PMI",

                    aidForm:
                        "Voucher a fondo perduto",

                    purpose:
                        "Rimborsare parte dei costi di partecipazione alla fiera",
                }),
            );

        assert.equal(
            result,
            true,
        );
    },
);

test(
    "le varianti dello stesso Investimenti sostenibili 4.0 sono compatibili",
    () => {
        const first =
            measureIdentityForOpportunity(
                opportunity({
                    title:
                        "Investimenti sostenibili 4.0 - nuovo sportello Sud",

                    issuer: "MIMIT",

                    territory:
                        "Mezzogiorno",
                }),
            );

        const second =
            measureIdentityForOpportunity(
                opportunity({
                    title:
                        "Investimenti sostenibili 4.0 - nuovo bando 2026 per PMI del Mezzogiorno",

                    issuer:
                        "Ministero delle Imprese e del Made in Italy",

                    territory:
                        "Basilicata, Calabria, Campania, Molise, Puglia, Sicilia e Sardegna",
                }),
            );

        assert.equal(
            measureIdentitiesAreCompatible(
                first,
                second,
            ),
            true,
        );
    },
);

test(
    "edizioni annuali esplicitamente diverse non vengono unite",
    () => {
        const first =
            measureIdentityForOpportunity(
                opportunity({
                    title:
                        "Voucher digitalizzazione 2025",
                }),
            );

        const second =
            measureIdentityForOpportunity(
                opportunity({
                    title:
                        "Voucher digitalizzazione 2026",
                }),
            );

        assert.equal(
            measureIdentitiesAreCompatible(
                first,
                second,
            ),
            false,
        );
    },
);

test(
    "l esonero contributivo viene normalizzato come incentivo occupazionale",
    () => {
        const metadata =
            opportunityTypeMetadata({
                title:
                    "Bonus Donne 2026",

                category:
                    "Occupazione",

                aidForm:
                    "Esonero contributivo",

                purpose:
                    "Favorire nuove assunzioni",
            });

        assert.equal(
            metadata.opportunityType,
            "employment-incentive",
        );
    },
);

test(
    "UNKNOWN resta visibile come Da verificare",
    () => {
        assert.deepEqual(
            verificationMetadata(
                "UNKNOWN",
            ),
            {
                verificationState:
                    "unknown",

                verificationLabel:
                    "Da verificare",
            },
        );
    },
);

test(
    "le varianti Fondimpresa dello stesso avviso vengono unite",
    () => {
        const first =
            measureIdentityForOpportunity(
                opportunity({
                    title:
                        "Fondimpresa Avviso 4/2026 - formazione su competenze avanzate",

                    issuer:
                        "Fondimpresa",
                }),
            );

        const second =
            measureIdentityForOpportunity(
                opportunity({
                    title:
                        "Fondimpresa Avviso 4/2026 - Sicurezza obbligatoria sul lavoro e competenze avanzate",

                    issuer:
                        "Fondimpresa",
                }),
            );

        assert.equal(
            measureIdentitiesAreCompatible(
                first,
                second,
            ),
            true,
        );
    },
);

test(
    "portali di domanda condivisi non rendono compatibili misure diverse",
    () => {
        const sustainable =
            measureIdentityForOpportunity(
                opportunity({
                    title:
                        "Bando Impresa Sostenibile 2026",

                    issuer:
                        "Camera di Commercio di Milano Monza Brianza Lodi",

                    territory:
                        "Milano, Monza Brianza e Lodi",

                    applicationUrl:
                        "https://restart.infocamere.it/",
                }),
            );

        const digital =
            measureIdentityForOpportunity(
                opportunity({
                    title:
                        "Bando PID Voucher Doppia Transizione 2026 Salerno",

                    issuer:
                        "Camera di Commercio di Salerno",

                    territory:
                        "Provincia di Salerno",

                    applicationUrl:
                        "https://restart.infocamere.it/",
                }),
            );

        assert.equal(
            measureIdentitiesAreCompatible(
                sustainable,
                digital,
            ),
            false,
        );
    },
);

test(
    "Battery Booster viene riconosciuto anche con titoli differenti",
    () => {
        const first =
            measureIdentityForOpportunity(
                opportunity({
                    title:
                        "Battery Booster Facility",

                    issuer:
                        "Commissione europea",

                    territory:
                        "Unione europea",
                }),
            );

        const second =
            measureIdentityForOpportunity(
                opportunity({
                    title:
                        "Battery Booster - sostegno alla produzione di celle per batterie",

                    issuer:
                        "Commissione europea",

                    territory:
                        "Spazio economico europeo",
                }),
            );

        assert.equal(
            measureIdentitiesAreCompatible(
                first,
                second,
            ),
            true,
        );
    },
);

test(
    "un piano strategico senza candidatura viene escluso anche se cita risorse economiche",
    () => {
        const reason =
            opportunityQualityRejectionReason(
                opportunity({
                    title:
                        "ZES 2.0 - Piano strategico Intesa Sanpaolo e Confindustria",

                    amount:
                        "60 miliardi di euro",

                    aidForm:
                        "Finanziamenti",

                    purpose:
                        "Piano strategico per sostenere lo sviluppo",

                    status:
                        "UNKNOWN",

                    reviewRequired:
                        true,

                    linkAccess:
                        "public-detail",

                    evidence:
                        "Il comunicato non espone una finestra di domanda, criteri completi o un portale di candidatura.",
                }),
            );

        assert.equal(
            reason,
            "strategic_plan_without_application",
        );
    },
);

test(
    "una pagina generale sui canali Fondimpresa viene esclusa",
    () => {
        const reason =
            opportunityQualityRejectionReason(
                opportunity({
                    title:
                        "Canali Fondimpresa per il finanziamento della formazione continua",

                    amount:
                        "Finanziamento della formazione",

                    aidForm:
                        "Formazione finanziata",

                    deadline: null,
                    openDate: null,
                    applicationUrl: null,

                    status:
                        "UNKNOWN",

                    reviewRequired:
                        true,
                }),
            );

        assert.equal(
            reason,
            "generic_program_page",
        );
    },
);

test(
    "OPEN con apertura futura viene corretto in UPCOMING",
    () => {
        const status =
            normalizedOpportunityStatus(
                opportunity({
                    status: "OPEN",

                    openDate:
                        "2026-09-10T10:00:00+02:00",
                }),
                new Date(
                    "2026-08-02T16:00:00Z",
                ),
            );

        assert.equal(
            status,
            "UPCOMING",
        );
    },
);

function scanPayload(
    opportunityValue:
        Record<string, unknown>,
) {
    return JSON.stringify({
        schema:
            "AIDIT_SCAN_V2",

        pipelineId:
            "aidit-bandi-v2",

        producer:
            "chatgpt-task-gmail",

        messageType:
            "OPPORTUNITY_SCAN",

        taskPart: "1/5",
        subPart: "A/6",
        cycle: "AM",

        runId:
            "20260803-AM-T1-A",

        scheduledAt:
            "2026-08-03T06:30:00+02:00",

        scannedAt:
            "2026-08-03T06:35:00+02:00",

        scanStatus:
            "SUCCESS",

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

                entryUrls: [
                    "https://example.com/listing",
                ],

                status:
                    "SUCCESS",

                endpointsAssigned: 1,
                endpointsCompleted: 1,
                endpointsFailed: 0,
                candidatesAnalyzed: 1,
                opportunitiesAccepted: 1,
                failedUrls: [],
            },
        ],

        opportunities: [
            {
                title:
                    "Misura di prova",

                detailUrl:
                    "https://example.com/dettaglio",

                detailUrlQuality:
                    "direct",

                applicationUrl:
                    null,

                sourceName:
                    "Fonte di prova",

                sourceEntryUrl:
                    "https://example.com/listing",

                issuer:
                    "Ente di prova",

                status: "OPEN",
                publishedAt: null,
                openDate: null,

                deadline:
                    "2026-12-31",

                territory:
                    "Italia",

                target:
                    "Imprese",

                category:
                    "Investimenti",

                amount:
                    "Contributo fino a 10.000 euro",

                aidForm:
                    "Contributo a fondo perduto",

                purpose:
                    "Sostenere investimenti aziendali",

                confidence:
                    "high",

                reviewRequired:
                    false,

                evidence:
                    "La pagina pubblica conferma apertura e scadenza.",

                ...opportunityValue,
            },
        ],

        errors: [],
    });
}

test(
    "il parser V4.1 conserva area riservata e fonte pubblica separata",
    () => {
        const scan =
            parseAiditScanV2(
                scanPayload({
                    detailUrl:
                        "https://example.com/area-riservata/misura-2026",

                    linkAccess:
                        "reserved-detail",

                    evidenceUrl:
                        "https://example.com/elenco-bandi",

                    evidence:
                        "Fonte verificata: https://example.com/elenco-bandi — Il listing pubblico riporta titolo e apertura; il dettaglio richiede login.",
                }),
            );

        assert.equal(
            scan.opportunities[0]
                .linkAccess,
            "reserved-detail",
        );

        assert.equal(
            scan.opportunities[0]
                .evidenceUrl,
            "https://example.com/elenco-bandi",
        );
    },
);

test(
    "il parser riconosce un vecchio listing anche senza campi V4.1",
    () => {
        const scan =
            parseAiditScanV2(
                scanPayload({
                    detailUrl:
                        "https://example.com/bandi",

                    detailUrlQuality:
                        "listing",

                    status:
                        "UNKNOWN",

                    deadline: null,

                    reviewRequired:
                        false,

                    evidence:
                        "Il listing pubblico conferma la misura, ma la finestra non è verificabile.",
                }),
            );

        assert.equal(
            scan.opportunities[0]
                .linkAccess,
            "public-listing",
        );

        assert.equal(
            scan.opportunities[0]
                .evidenceUrl,
            "https://example.com/listing",
        );

        assert.equal(
            scan.opportunities[0]
                .reviewRequired,
            true,
        );
    },
);

test(
    "un URL di login prevale su una classificazione pubblica errata",
    () => {
        const scan =
            parseAiditScanV2(
                scanPayload({
                    detailUrl:
                        "https://example.com/login?redirect=misura-2026",

                    linkAccess:
                        "public-detail",

                    evidenceUrl:
                        "https://example.com/listing",

                    evidence:
                        "Il dettaglio richiede login; il listing pubblico conferma il titolo.",
                }),
            );

        assert.equal(
            scan.opportunities[0]
                .linkAccess,
            "reserved-detail",
        );
    },
);

test(
    "le varianti del consolidamento startup Piemonte vengono unite",
    () => {
        const first =
            measureIdentityForOpportunity(
                opportunity({
                    title:
                        "Consolidamento patrimoniale e crescita delle start up innovative",

                    issuer:
                        "Regione Piemonte",

                    territory:
                        "Piemonte",
                }),
            );

        const second =
            measureIdentityForOpportunity(
                opportunity({
                    title:
                        "Incentivi alle startup innovative del Piemonte",

                    issuer:
                        "Regione Piemonte",

                    territory:
                        "Piemonte",
                }),
            );

        assert.equal(
            measureIdentitiesAreCompatible(
                first,
                second,
            ),
            true,
        );
    },
);

test(
    "la stessa pagina specifica riconcilia metadati territoriali incoerenti",
    () => {
        const first =
            measureIdentityForOpportunity(
                opportunity({
                    title:
                        "Contributi per la partecipazione delle PMI a fiere internazionali 2026",

                    issuer:
                        "Confindustria Umbria",

                    territory:
                        "Italia",
                }),
            );

        const second =
            measureIdentityForOpportunity(
                opportunity({
                    title:
                        "Contributi PMI per fiere internazionali 2026",

                    issuer:
                        "Regione Umbria",

                    territory:
                        "Umbria",
                }),
            );

        assert.equal(
            measureIdentitiesAreCompatible(
                first,
                second,
            ),
            false,
        );

        assert.equal(
            measureIdentitiesReferToSameSpecificPage(
                first,
                second,
            ),
            true,
        );
    },
);