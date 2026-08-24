import assert from "node:assert/strict";
import test from "node:test";

import {
    strictSemanticDuplicateDocuments,
} from "../maintenance/dedupe-aidit-opportunities.js";

function opportunityDocument(
    patch: Record<string, unknown> = {},
) {
    return {
        semanticKey:
            "fondo veneto energia|veneto",

        title:
            "Fondo Veneto Energia",

        territory:
            "Veneto",

        territoryKey:
            "veneto",

        editionKeys: [],

        promoter:
            "Regione Veneto",

        issuerKeys: [
            "regione veneto",
        ],

        source:
            "CONFINDUSTRIA VENETO EST",

        sourceLabels: [
            "CONFINDUSTRIA VENETO EST",
        ],

        sourceIds: [
            "gmail-veneto-est",
        ],

        sourceUrl:
            "https://example.com/fondo-veneto-energia",

        sourceUrls: [
            "https://example.com/fondo-veneto-energia",
        ],

        evidenceUrl:
            "https://example.com/fondo-veneto-energia",

        evidenceUrls: [
            "https://example.com/fondo-veneto-energia",
        ],

        deadlineRaw: null,
        deadlineAt: null,
        openDateAt: null,

        target:
            "PMI e grandi imprese",

        aidForm:
            "Finanziamento agevolato e contributo",

        amount:
            "Investimenti da 100.000 a 600.000 euro",

        category:
            "Energia",

        description:
            "Sostegno agli investimenti energetici delle imprese.",

        confidence:
            "high",

        reviewRequired:
            false,

        aiStatus:
            "OPEN",

        linkAccess:
            "public-detail",

        detailUrlQuality:
            "direct",

        ...patch,
    };
}

test(
    "stessa misura con issuer scritto diversamente viene riconosciuta come doppione",
    () => {
        const first =
            opportunityDocument();

        const second =
            opportunityDocument({
                promoter:
                    "CONFINDUSTRIA VENETO EST",

                issuerKeys: [
                    "confindustria veneto est",
                ],

                target: "PMI",

                amount:
                    "Finanziamento agevolato e contributo",
            });

        assert.equal(
            strictSemanticDuplicateDocuments(
                first,
                second,
            ),
            true,
        );
    },
);

test(
    "stesso titolo e territorio ma scadenze concrete diverse restano separati",
    () => {
        const first =
            opportunityDocument({
                semanticKey:
                    "bando formazione 2026|veneto",
                title:
                    "Bando Formazione 2026",
                deadlineRaw:
                    "2026-09-30T23:59:59+02:00",
            });

        const second =
            opportunityDocument({
                semanticKey:
                    "bando formazione 2026|veneto",
                title:
                    "Bando Formazione 2026",
                deadlineRaw:
                    "2026-11-30T23:59:59+01:00",
            });

        assert.equal(
            strictSemanticDuplicateDocuments(
                first,
                second,
            ),
            false,
        );
    },
);

test(
    "anni o sessioni esplicitamente differenti restano separati",
    () => {
        const first =
            opportunityDocument({
                semanticKey:
                    "programma imprese|veneto",
                title:
                    "Programma Imprese",
                editionKeys: [
                    "year:2026",
                    "sessione:prima",
                ],
            });

        const second =
            opportunityDocument({
                semanticKey:
                    "programma imprese|veneto",
                title:
                    "Programma Imprese",
                editionKeys: [
                    "year:2026",
                    "sessione:seconda",
                ],
            });

        assert.equal(
            strictSemanticDuplicateDocuments(
                first,
                second,
            ),
            false,
        );
    },
);

test(
    "due bandi diversi pubblicati sulla stessa pagina non vengono uniti",
    () => {
        const commonListing =
            "https://example.com/bandi";

        const digital =
            opportunityDocument({
                semanticKey:
                    "bando innovazione digitale 2026|veneto",
                title:
                    "Bando Innovazione Digitale 2026",
                sourceUrl:
                    commonListing,
                sourceUrls: [
                    commonListing,
                ],
            });

        const energy =
            opportunityDocument({
                semanticKey:
                    "bando efficienza energetica 2026|veneto",
                title:
                    "Bando Efficienza Energetica 2026",
                sourceUrl:
                    commonListing,
                sourceUrls: [
                    commonListing,
                ],
            });

        assert.equal(
            strictSemanticDuplicateDocuments(
                digital,
                energy,
            ),
            false,
        );
    },
);

test(
    "stesso nome ma nessun dettaglio corroborante non basta per eliminare un record",
    () => {
        const first =
            opportunityDocument({
                semanticKey:
                    "bando imprese 2026|veneto",
                title:
                    "Bando Imprese 2026",
                promoter:
                    "Ente A",
                issuerKeys: [
                    "ente a",
                ],
                source:
                    "Fonte A",
                sourceLabels: [
                    "Fonte A",
                ],
                sourceIds: [
                    "fonte-a",
                ],
                sourceUrl:
                    "https://a.example/bando",
                sourceUrls: [
                    "https://a.example/bando",
                ],
                evidenceUrl:
                    "https://a.example/bando",
                evidenceUrls: [
                    "https://a.example/bando",
                ],
                target:
                    "Imprese manifatturiere",
                aidForm:
                    "Contributo a fondo perduto",
                amount:
                    "10.000 euro",
            });

        const second =
            opportunityDocument({
                semanticKey:
                    "bando imprese 2026|veneto",
                title:
                    "Bando Imprese 2026",
                promoter:
                    "Ente B",
                issuerKeys: [
                    "ente b",
                ],
                source:
                    "Fonte B",
                sourceLabels: [
                    "Fonte B",
                ],
                sourceIds: [
                    "fonte-b",
                ],
                sourceUrl:
                    "https://b.example/bando",
                sourceUrls: [
                    "https://b.example/bando",
                ],
                evidenceUrl:
                    "https://b.example/bando",
                evidenceUrls: [
                    "https://b.example/bando",
                ],
                target:
                    "Imprese agricole",
                aidForm:
                    "Garanzia",
                amount:
                    "100.000 euro",
            });

        assert.equal(
            strictSemanticDuplicateDocuments(
                first,
                second,
            ),
            false,
        );
    },
);

test(
    "stessa misura riportata da fonti diverse con la stessa scadenza concreta viene unita",
    () => {
        const first =
            opportunityDocument({
                semanticKey:
                    "pr fesr veneto azione 1 3 7 distretti del commercio|veneto",
                title:
                    "PR FESR Veneto Azione 1.3.7 - Distretti del commercio",
                promoter:
                    "CONFINDUSTRIA VERONA",
                source:
                    "CONFINDUSTRIA VERONA",
                sourceLabels: [
                    "CONFINDUSTRIA VERONA",
                ],
                sourceIds: [
                    "verona",
                ],
                sourceUrl:
                    "https://verona.example/distetti",
                sourceUrls: [
                    "https://verona.example/distetti",
                ],
                deadlineRaw:
                    "2027-01-12T23:59:59+01:00",
                target:
                    "Imprese ammissibili",
                aidForm:
                    "Sovvenzione",
            });

        const second =
            opportunityDocument({
                semanticKey:
                    "pr fesr veneto azione 1 3 7 distretti del commercio|veneto",
                title:
                    "PR FESR Veneto Azione 1.3.7 - Distretti del commercio",
                promoter:
                    "CONFINDUSTRIA VENETO EST",
                source:
                    "CONFINDUSTRIA VENETO EST",
                sourceLabels: [
                    "CONFINDUSTRIA VENETO EST",
                ],
                sourceIds: [
                    "veneto-est",
                ],
                sourceUrl:
                    "https://venetoest.example/distetti",
                sourceUrls: [
                    "https://venetoest.example/distetti",
                ],
                deadlineRaw:
                    "2027-01-12T12:00:00+01:00",
                target: "PMI",
                aidForm:
                    "Sovvenzione",
            });

        assert.equal(
            strictSemanticDuplicateDocuments(
                first,
                second,
            ),
            true,
        );
    },
);