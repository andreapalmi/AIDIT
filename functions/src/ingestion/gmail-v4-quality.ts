import {
    FieldValue,
    Timestamp,
} from "firebase-admin/firestore";

import * as logger from "firebase-functions/logger";

import {
    GMAIL_SOURCE_ITEMS_COLLECTION,
} from "../config/gmail.js";

import {
    adminDb as db,
} from "../lib/firebase-admin.js";

import {
    normalizeForMatch,
    sha256,
} from "../lib/text.js";

import {
    type AiditOpportunity,
    type AiditOpportunityStatus,
} from "./aidit-scan-v2.js";

const OPPORTUNITIES_COLLECTION =
    "opportunities";

/*
 * La riconciliazione storica resta volutamente limitata a pochi nuclei
 * identitari verificati con test regressivi. Tutti gli altri accorpamenti
 * continuano ad avvenire durante l'ingestione, usando identità compatibili
 * e senza costruire schede ibride da misure differenti.
 */
const CATALOG_RECONCILE_MIGRATION_ID =
    "gmail-v5-3-quality-reconcile-v2";

export type AiditOpportunityType =
    | "grant"
    | "tax-relief"
    | "subsidized-financing"
    | "guarantee"
    | "employment-incentive"
    | "funded-training"
    | "prize"
    | "other-economic-benefit";

export type AiditVerificationState =
    | "open"
    | "upcoming"
    | "unknown";

export type MeasureIdentity = {
    measureCoreKey: string | null;
    issuerKeys: string[];
    territoryKey: string | null;
    editionKeys: string[];
    programKeys: string[];
    titleTokens: string[];
    identityKeys: string[];
};

const TITLE_STOP_WORDS =
    new Set([
        "a",
        "ad",
        "agevolazione",
        "agevolazioni",
        "ai",
        "al",
        "alla",
        "alle",
        "allo",
        "avviso",
        "avvisi",
        "bando",
        "bandi",
        "call",
        "contributi",
        "contributo",
        "da",
        "dal",
        "dalla",
        "dalle",
        "dei",
        "del",
        "della",
        "delle",
        "di",
        "domanda",
        "domande",
        "edizione",
        "e",
        "finanziamenti",
        "finanziamento",
        "fondo",
        "fondi",
        "gli",
        "il",
        "in",
        "incentivi",
        "incentivo",
        "la",
        "le",
        "lo",
        "misura",
        "misure",
        "nuova",
        "nuove",
        "nuovi",
        "nuovo",
        "per",
        "presentazione",
        "programma",
        "programmi",
        "pr",
        "proroga",
        "pubblica",
        "pubblico",
        "regione",
        "regionale",
        "regionali",
        "riapertura",
        "sostegno",
        "sportello",
        "supporto",
        "un",
        "una",
    ]);

const TOKEN_NOISE =
    new Set([
        "2021",
        "2022",
        "2023",
        "2024",
        "2025",
        "2026",
        "2027",
        "2028",
        "fesr",
        "fse",
        "plus",
    ]);

const ITALIAN_REGIONS = [
    "abruzzo",
    "basilicata",
    "calabria",
    "campania",
    "emilia romagna",
    "friuli venezia giulia",
    "lazio",
    "liguria",
    "lombardia",
    "marche",
    "molise",
    "piemonte",
    "puglia",
    "sardegna",
    "sicilia",
    "toscana",
    "trentino alto adige",
    "umbria",
    "valle d aosta",
    "veneto",
];

const FLEXIBLE_TERRITORY_CORES =
    new Set([
        "automotive veicoli commerciali leggeri",
        "autotrasporto gasolio credito imposta",
        "bonus donne",
        "bonus giovani",
        "bonus zes",
        "conto termico 3 0",
        "fondo pmi euipo",
        "green tour",
        "iperammortamento",
        "investimenti sostenibili 4 0",
        "mission innovation 2 0 hydrogen valley",
        "nuova sabatini",
        "nuova sabatini capitalizzazione",
        "rinnova veicoli lombardia",
        "simest energia competitivita internazionale",
        "simest fondo 394 intelligenza artificiale",
        "esonero assunzione madri tre figli",
        "stabilizzazione rapporti lavoro under 35",
        "sviluppo competenze pmi mezzogiorno",
    ]);

const FLEXIBLE_ISSUER_CORES =
    new Set([
        "automotive veicoli commerciali leggeri",
        "autotrasporto gasolio credito imposta",
        "battery booster",
        "bonus donne",
        "bonus giovani",
        "bonus zes",
        "certificazioni industriali avanzate",
        "consolidamento startup innovative piemonte",
        "conto termico 3 0",
        "cosviluppo coproduzione italia francia",
        "fiere internazionali pmi",
        "fondo pmi euipo",
        "formazione lavoro certificazione competenze alto piemonte",
        "green tour",
        "iperammortamento",
        "investimenti sostenibili 4 0",
        "life mitigazione adattamento clima",
        "mission innovation 2 0 hydrogen valley",
        "nuova sabatini",
        "nuova sabatini capitalizzazione",
        "powerup netzero",
        "rinnova veicoli lombardia",
        "simest energia competitivita internazionale",
        "simest fondo 394 intelligenza artificiale",
        "esonero assunzione madri tre figli",
        "fiere internazionali pmi lombardia",
        "stabilizzazione rapporti lavoro under 35",
        "swich",
        "sviluppo competenze pmi mezzogiorno",
        "voucher digitalizzazione pmi",
        "voucher doppia transizione marche",
    ]);

const DISTINCT_NAMED_CORES =
    new Set([
        "automotive veicoli commerciali leggeri",
        "autotrasporto gasolio credito imposta",
        "battery booster",
        "bonus donne",
        "bonus giovani",
        "bonus zes",
        "certificazioni industriali avanzate",
        "consolidamento startup innovative piemonte",
        "conto termico 3 0",
        "cosviluppo coproduzione italia francia",
        "fiere internazionali pmi",
        "fondo pmi euipo",
        "formazione lavoro certificazione competenze alto piemonte",
        "green tour",
        "iperammortamento",
        "investimenti sostenibili 4 0",
        "i3 strand 1",
        "i3 strand 2a",
        "life mitigazione adattamento clima",
        "mission innovation 2 0 hydrogen valley",
        "nuova sabatini",
        "nuova sabatini capitalizzazione",
        "powerup netzero",
        "rinnova veicoli lombardia",
        "simest energia competitivita internazionale",
        "simest fondo 394 intelligenza artificiale",
        "esonero assunzione madri tre figli",
        "fiere internazionali pmi lombardia",
        "stabilizzazione rapporti lavoro under 35",
        "sviluppo competenze pmi mezzogiorno",
        "swich",
        "tax credit attrazione cinema audiovisivo",
        "voucher digitalizzazione pmi",
        "voucher doppia transizione marche",
    ]);

const TARGETED_RECONCILE_CORES =
    new Set([
        "esonero assunzione madri tre figli",
        "fiere internazionali pmi lombardia",
        "swich",
    ]);

const ECONOMIC_MARKERS = [
    "abbattimento",
    "agevolat",
    "agevolazion",
    "aiuto economico",
    "bonus",
    "cofinanziamento",
    "contribut",
    "credito d imposta",
    "detrazion",
    "esonero",
    "finanziament",
    "formazione finanziat",
    "fondo di sostegno",
    "fondo perduto",
    "garanzia",
    "incentiv",
    "indennizz",
    "integrazione salariale",
    "iperammortamento",
    "prestit",
    "strumento finanziario",
    "anticipo",
    "premio",
    "rimborso",
    "servizi agevolati",
    "sovvenzion",
    "voucher",
];

const ACTIONABLE_MARKERS = [
    "apertura domande",
    "avviso",
    "bando",
    "call",
    "candidatur",
    "domande entro",
    "domande dal",
    "manifestazione di interesse",
    "presentare domanda",
    "scadenza",
    "sportello",
];

const NON_OPPORTUNITY_MARKERS = [
    "analisi",
    "comunicato stampa",
    "linee guida",
    "piano strategico",
    "presentazione delle priorita",
    "protocollo d intesa",
    "rapporto",
    "report",
    "studio",
];

const GENERIC_PROGRAM_MARKERS = [
    "canali di finanziamento",
    "canali fondimpresa",
    "finanziamenti agevolati simest per l internazionalizzazione",
    "finanziamenti simest per l internazionalizzazione",
    "panoramica delle agevolazioni",
    "strumenti di finanziamento disponibili",
    "strumenti per le imprese",
];

const EVENT_MARKERS = [
    "b2b",
    "convegno",
    "evento",
    "expo",
    "fiera",
    "infoday",
    "missione commerciale",
    "roadshow",
    "seminario",
    "travel event",
    "webinar",
    "workshop",
];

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

function normalizedTitle(
    title: string,
) {
    return normalizeForMatch(title)
        .replace(
            /\bgreen\s*tour\b/g,
            "green tour",
        )
        .replace(
            /\bpower\s*up\b/g,
            "powerup",
        )
        .replace(
            /\bswitch\b/g,
            "swich",
        )
        .replace(/\s+/g, " ")
        .trim();
}

function titleTokensFor(
    title: string,
) {
    const tokens = normalizedTitle(title)
        .split(" ")
        .filter(
            (token) =>
                token.length > 1 &&
                !TITLE_STOP_WORDS.has(token) &&
                !TOKEN_NOISE.has(token),
        );

    return [
        ...new Set(tokens),
    ].sort();
}

function programKeysFor(
    title: string,
) {
    const normalized =
        normalizedTitle(title);

    const keys =
        new Set<string>();

    const fondimpresa =
        normalized.includes("fondimpresa")
            ? normalized.match(
                  /\bavviso(?:\s+[a-z]+){0,4}\s+(\d{1,2})\s+(20\d{2})\b/,
              )
            : null;

    if (fondimpresa) {
        keys.add(
            `fondimpresa-avviso-${fondimpresa[1]}-${fondimpresa[2]}`,
        );
    }

    for (
        const match of normalized.matchAll(
            /\b(?:avviso|call)\s+(\d{1,3})\s+(20\d{2})\b/g,
        )
    ) {
        keys.add(
            `${match[1]}-${match[2]}`,
        );
    }

    const i3Strand =
        normalized.match(
            /\bstrand\s+(1|2a)\b/,
        );

    if (
        i3Strand &&
        (
            /\bi3\b/.test(normalized) ||
            normalized.includes(
                "interregional innovation investments",
            )
        )
    ) {
        keys.add(
            `i3-strand-${i3Strand[1]}`,
        );
    }

    const i3OfficialId =
        normalized.match(
            /\bi3\s+2026\s+inv(1|2a)\b/,
        );

    if (i3OfficialId) {
        keys.add(
            `i3-2026-inv${i3OfficialId[1]}`,
        );
    }

    const aliases: Array<
        [string, boolean]
    > = [
        [
            "battery-booster",
            normalized.includes(
                "battery booster",
            ),
        ],

        [
            "green-tour",
            normalized.includes(
                "green tour",
            ),
        ],

        [
            "powerup-netzero",
            normalized.includes(
                "powerup netzero",
            ),
        ],

        [
            "swich",
            /\bswich\b/.test(normalized),
        ],
    ];

    for (
        const [
            key,
            matches,
        ] of aliases
    ) {
        if (matches) {
            keys.add(key);
        }
    }

    return [
        ...keys,
    ].sort();
}

function editionKeysFor(
    title: string,
    contextValues: Array<
        string | null | undefined
    > = [],
) {
    const normalizedTitleOnly =
        normalizedTitle(title);

    const normalized =
        normalizedTitle(
            [
                title,
                ...contextValues.filter(
                    (value): value is string =>
                        typeof value ===
                            "string" &&
                        value.length > 0,
                ),
            ].join(" "),
        );

    const keys =
        new Set<string>();

    const programPeriodYears =
        new Set<string>();

    for (
        const match of normalized.matchAll(
            /\b(20\d{2})\s+(20\d{2})\b/g,
        )
    ) {
        const first =
            Number(match[1]);

        const second =
            Number(match[2]);

        if (second - first >= 2) {
            programPeriodYears.add(
                match[1],
            );

            programPeriodYears.add(
                match[2],
            );
        }
    }

    for (
        const match of normalized.matchAll(
            /\b20\d{2}\b/g,
        )
    ) {
        if (
            !programPeriodYears.has(
                match[0],
            )
        ) {
            keys.add(
                `year:${match[0]}`,
            );
        }
    }

    for (
        const match of normalizedTitleOnly.matchAll(
            /\b(avviso|fase|sportello|call|sessione|finestra)\s+(\d+|[ivx]+|primo|prima|secondo|seconda|terzo|terza|quarto|quarta|quinta)\b/g,
        )
    ) {
        keys.add(
            `${match[1]}:${match[2]}`,
        );
    }

    for (
        const match of normalizedTitleOnly.matchAll(
            /\b(primo|prima|secondo|seconda|terzo|terza|quarto|quarta|quinta)\s+(fase|sportello|sessione|finestra)\b/g,
        )
    ) {
        keys.add(
            `${match[2]}:${match[1]}`,
        );
    }

    const isEmploymentBonus =
        normalized.includes("bonus") &&
        (
            normalized.includes("giovani") ||
            normalized.includes("donne") ||
            /\bzes\b/.test(normalized)
        );

    if (isEmploymentBonus) {
        const isResidualWindow =
            normalized.includes(
                "domande residue",
            ) ||
            normalized.includes(
                "istanze residue",
            ) ||
            normalized.includes(
                "precedente periodo agevolato",
            ) ||
            normalized.includes(
                "rapporti agevolati del periodo",
            ) ||
            /\b2024\s+2025\b/.test(
                normalized,
            );

        keys.add(
            isResidualWindow
                ? "window:residual"
                : "window:standard",
        );
    }

    const i3Strand =
        normalizedTitleOnly.match(
            /\bstrand\s+(1|2a)\b/,
        );

    if (
        i3Strand &&
        (
            /\bi3\b/.test(
                normalizedTitleOnly,
            ) ||
            normalizedTitleOnly.includes(
                "interregional innovation investments",
            )
        )
    ) {
        keys.add(
            `strand:${i3Strand[1]}`,
        );
    }

    return [
        ...keys,
    ].sort();
}

function normalizeIssuerKeys(
    value: string | null,
) {
    if (!value) {
        return [];
    }

    const normalized =
        normalizeForMatch(value);

    const keys =
        new Set<string>();

    const known: Array<
        [string, RegExp]
    > = [
        [
            "mimit",
            /\b(?:mimit|ministero delle imprese e del made in italy)\b/,
        ],

        [
            "mase",
            /\b(?:mase|ministero dell ambiente)\b/,
        ],

        [
            "mit",
            /\b(?:mit|ministero delle infrastrutture e dei trasporti|infrastrutture trasporti)\b/,
        ],

        [
            "ministero-cultura",
            /\b(?:ministero della cultura|direzione generale cinema)\b/,
        ],

        [
            "ministero-turismo",
            /\bministero del turismo\b/,
        ],

        [
            "ministero-agricoltura",
            /\bministero dell agricoltura\b/,
        ],

        [
            "gse",
            /\b(?:gse|gestore dei servizi energetici)\b/,
        ],

        [
            "inps",
            /\binps\b/,
        ],

        [
            "inail",
            /\binail\b/,
        ],

        [
            "simest",
            /\bsimest\b/,
        ],

        [
            "invitalia",
            /\binvitalia\b/,
        ],

        [
            "fondimpresa",
            /\bfondimpresa\b/,
        ],

        [
            "commissione-europea",
            /\b(?:commissione europea|unione europea|cinea)\b/,
        ],

        [
            "euipo",
            /\beuipo\b/,
        ],
    ];

    for (
        const [
            key,
            pattern,
        ] of known
    ) {
        if (pattern.test(normalized)) {
            keys.add(key);
        }
    }

    for (
        const region of ITALIAN_REGIONS
    ) {
        if (
            normalized.includes(
                `regione ${region}`,
            ) ||
            normalized.includes(
                `regione autonoma ${region}`,
            ) ||
            normalized === region
        ) {
            keys.add(
                `regione-${region.replace(
                    /\s+/g,
                    "-",
                )}`,
            );
        }
    }

    const cciaaMatch =
        normalized.match(
            /\b(?:camera di commercio|cciaa)(?: di)?\s+(.+)$/,
        );

    if (cciaaMatch) {
        const place = cciaaMatch[1]
            .replace(
                /\b(?:industria|artigianato|agricoltura|e|ed|dell|della|delle|dei|del|di)\b/g,
                " ",
            )
            .replace(/\s+/g, " ")
            .trim();

        if (place) {
            keys.add(
                `cciaa-${place.replace(
                    /\s+/g,
                    "-",
                )}`,
            );
        }
    }

    const unioncamereMatch =
        normalized.match(
            /\bunioncamere\s+(.+)$/,
        );

    if (unioncamereMatch) {
        keys.add(
            `unioncamere-${unioncamereMatch[1].replace(
                /\s+/g,
                "-",
            )}`,
        );
    }

    if (keys.size === 0) {
        const generic = normalized
            .replace(
                /\b(?:ministero|regione|camera di commercio|cciaa|ente|agenzia|direzione generale)\b/g,
                " ",
            )
            .replace(
                /\b(?:dell|della|delle|dei|del|di|e)\b/g,
                " ",
            )
            .replace(/\s+/g, " ")
            .trim();

        if (generic) {
            keys.add(
                generic.slice(
                    0,
                    160,
                ),
            );
        }
    }

    return [
        ...keys,
    ].sort();
}

function territoryKeyFor(
    value: string | null,
) {
    if (!value) {
        return null;
    }

    const normalized =
        normalizeForMatch(value);

    if (
        normalized.includes(
            "unione europea",
        ) ||
        normalized.includes(
            "spazio economico europeo",
        ) ||
        normalized.includes(
            "paesi associati",
        )
    ) {
        return "eu";
    }

    if (
        normalized.includes(
            "italia francia",
        ) ||
        normalized.includes(
            "franco italian",
        ) ||
        (
            normalized.includes("italia") &&
            normalized.includes("francia")
        )
    ) {
        return "italia-francia";
    }

    const altoPiemonteProvinces = [
        "biella",
        "novara",
        "verbano cusio ossola",
        "vercelli",
    ];

    if (
        altoPiemonteProvinces.every(
            (province) =>
                normalized.includes(
                    province,
                ),
        )
    ) {
        return "alto-piemonte-provinces";
    }

    if (
        normalized.includes(
            "mezzogiorno",
        ) ||
        normalized.includes(
            "regioni meno sviluppate",
        ) ||
        (
            normalized.includes(
                "basilicata",
            ) &&
            normalized.includes(
                "calabria",
            ) &&
            normalized.includes(
                "campania",
            ) &&
            normalized.includes(
                "puglia",
            ) &&
            normalized.includes(
                "sicilia",
            )
        )
    ) {
        return "mezzogiorno";
    }

    for (
        const region of ITALIAN_REGIONS
    ) {
        if (normalized.includes(region)) {
            return region.replace(
                /\s+/g,
                "-",
            );
        }
    }

    if (
        /\bitalia\b/.test(normalized) ||
        normalized.includes(
            "territorio nazionale",
        )
    ) {
        return "italia";
    }

    return normalized.slice(
        0,
        180,
    );
}

function genericTitleCore(
    title: string,
) {
    const tokens =
        titleTokensFor(title);

    if (tokens.length < 2) {
        return null;
    }

    return tokens
        .join(" ")
        .slice(0, 320);
}

function titleCoreFor(
    title: string,
    contextParts: Array<
        string | null | undefined
    > = [],
) {
    const normalizedTitleValue =
        normalizedTitle(title);

    const normalizedContext =
        normalizeForMatch(
            [
                title,
                ...contextParts,
            ]
                .filter(
                    (
                        value,
                    ): value is string =>
                        typeof value ===
                            "string" &&
                        value.length > 0,
                )
                .join(" "),
        )
            .replace(
                /\bswitch\b/g,
                "swich",
            )
            .replace(/\s+/g, " ")
            .trim();

    const normalized =
        normalizedTitleValue;

    const fondimpresa =
        programKeysFor(title).find(
            (key) =>
                key.startsWith(
                    "fondimpresa-avviso-",
                ),
        );

    if (fondimpresa) {
        return fondimpresa.replace(
            /-/g,
            " ",
        );
    }

    const i3Strand =
        normalized.match(
            /\bstrand\s+(1|2a)\b/,
        );

    if (
        i3Strand &&
        (
            /\bi3\b/.test(normalized) ||
            normalized.includes(
                "interregional innovation investments",
            )
        )
    ) {
        return `i3 strand ${i3Strand[1]}`;
    }

    if (
        normalized.includes(
            "investimenti sostenibili 4 0",
        ) ||
        normalized.includes(
            "investimenti innovativi e sostenibili delle pmi",
        )
    ) {
        return "investimenti sostenibili 4 0";
    }

    if (
        (
            normalizedContext.includes(
                "madri",
            ) ||
            normalizedContext.includes(
                "lavoratrici madri",
            )
        ) &&
        (
            normalizedContext.includes(
                "almeno tre figli",
            ) ||
            normalizedContext.includes(
                "tre figli",
            )
        ) &&
        (
            normalizedContext.includes(
                "esonero contribut",
            ) ||
            normalizedContext.includes(
                "bonus assunzion",
            ) ||
            normalizedContext.includes(
                "assunzione",
            )
        )
    ) {
        return "esonero assunzione madri tre figli";
    }

    const bonusKinds = [
        [
            "bonus donne",
            normalized.includes(
                "bonus donne",
            ) ||
                (
                    normalized.includes(
                        "bonus",
                    ) &&
                    /\bdonne\b/.test(
                        normalized,
                    )
                ),
        ],

        [
            "bonus giovani",
            normalized.includes(
                "bonus giovani",
            ) ||
                (
                    normalized.includes(
                        "bonus",
                    ) &&
                    /\bgiovani\b/.test(
                        normalized,
                    )
                ),
        ],

        [
            "bonus zes",
            normalized.includes(
                "bonus zes",
            ) ||
                (
                    normalized.includes(
                        "bonus",
                    ) &&
                    /\bzes\b/.test(
                        normalized,
                    )
                ),
        ],
    ]
        .filter(
            (entry) => entry[1],
        )
        .map(
            (entry) =>
                entry[0] as string,
        );

    if (bonusKinds.length === 1) {
        return bonusKinds[0];
    }

    if (
        normalized.includes(
            "conto termico 3 0",
        )
    ) {
        return "conto termico 3 0";
    }

    if (
        normalized.includes(
            "energia per la competitivita internazionale",
        ) ||
        (
            normalized.includes("simest") &&
            normalized.includes(
                "caro energia",
            )
        )
    ) {
        return "simest energia competitivita internazionale";
    }

    if (
        normalized.includes(
            "nuova sabatini",
        )
    ) {
        return normalized.includes(
            "capitalizzazione",
        )
            ? "nuova sabatini capitalizzazione"
            : "nuova sabatini";
    }

    if (
        normalized.includes(
            "iperammortamento",
        )
    ) {
        return "iperammortamento";
    }

    if (
        normalized.includes("euipo") &&
        (
            normalized.includes("fondo") ||
            normalized.includes(
                "ideas powered",
            )
        )
    ) {
        return "fondo pmi euipo";
    }

    if (
        normalized.includes(
            "mission innovation 2 0",
        ) &&
        (
            normalized.includes(
                "idrogeno",
            ) ||
            normalized.includes(
                "hydrogen",
            )
        )
    ) {
        return "mission innovation 2 0 hydrogen valley";
    }

    if (
        normalized.includes("green tour")
    ) {
        return "green tour";
    }

    if (
        normalized.includes(
            "powerup netzero",
        )
    ) {
        return "powerup netzero";
    }

    if (
        normalized.includes(
            "battery booster",
        )
    ) {
        return "battery booster";
    }

    if (
        normalized.includes(
            "certificazioni industriali avanzate",
        ) ||
        (
            normalized.includes(
                "certificazione strategica",
            ) &&
            normalized.includes("pmi")
        )
    ) {
        return "certificazioni industriali avanzate";
    }

    if (
        normalized.includes("formazione") &&
        normalized.includes("lavoro") &&
        normalized.includes(
            "certificazione",
        ) &&
        normalized.includes(
            "competenze",
        )
    ) {
        return "formazione lavoro certificazione competenze alto piemonte";
    }

    if (
        normalized.includes("voucher") &&
        normalized.includes("doppia") &&
        normalized.includes(
            "transizione",
        ) &&
        normalized.includes("marche")
    ) {
        return "voucher doppia transizione marche";
    }

    if (
        (
            normalized.includes(
                "cosviluppo",
            ) ||
            normalized.includes(
                "sviluppo",
            )
        ) &&
        normalized.includes(
            "coproduzione",
        ) &&
        (
            normalized.includes(
                "italia francia",
            ) ||
            normalized.includes(
                "franco italian",
            )
        )
    ) {
        return "cosviluppo coproduzione italia francia";
    }

    if (
        normalized.includes(
            "rinnova veicoli",
        ) ||
        (
            normalized.includes(
                "rinnovo",
            ) &&
            normalized.includes(
                "veicoli",
            ) &&
            normalized.includes(
                "lombardia",
            )
        )
    ) {
        return "rinnova veicoli lombardia";
    }

    if (
        normalized.includes(
            "credito d imposta",
        ) &&
        normalized.includes(
            "gasolio",
        ) &&
        (
            normalized.includes(
                "autotrasporto",
            ) ||
            normalized.includes(
                "autotrazione",
            )
        )
    ) {
        return "autotrasporto gasolio credito imposta";
    }

    if (
        normalized.includes(
            "tax credit",
        ) &&
        (
            normalized.includes(
                "cinematograf",
            ) ||
            normalized.includes(
                "audiovisiv",
            )
        ) &&
        normalized.includes(
            "attrazione",
        )
    ) {
        return "tax credit attrazione cinema audiovisivo";
    }

    if (
        normalized.includes("attrazione") &&
        normalized.includes(
            "investimenti",
        )
    ) {
        return "attrazione sostegno investimenti";
    }

    if (
        normalized.includes(
            "voucher digitalizzazione pmi",
        )
    ) {
        return "voucher digitalizzazione pmi";
    }

    if (/\bswich\b/.test(normalized)) {
        return "swich";
    }

    if (
        /\bstep\b/.test(normalized) &&
        !normalized.includes(
            "avvisi regionali",
        )
    ) {
        return "step";
    }

    if (
        normalized.includes(
            "stabilizzazione",
        ) &&
        (
            normalized.includes(
                "under 35",
            ) ||
            normalized.includes(
                "rapporti di lavoro",
            ) ||
            normalized.includes(
                "dl 62 2026",
            ) ||
            normalized.includes(
                "articolo 4",
            )
        )
    ) {
        return "stabilizzazione rapporti lavoro under 35";
    }

    if (
        normalized.includes("life") &&
        normalized.includes(
            "mitigazione",
        ) &&
        (
            normalized.includes(
                "cambiamento climatico",
            ) ||
            normalized.includes(
                "cambiamenti climatici",
            )
        )
    ) {
        return "life mitigazione adattamento clima";
    }

    if (
        (
            normalized.includes(
                "startup innovative",
            ) ||
            normalized.includes(
                "start up innovative",
            )
        ) &&
        (
            normalized.includes(
                "consolidamento",
            ) ||
            normalized.includes(
                "crescita",
            ) ||
            normalized.includes(
                "incentivi",
            )
        )
    ) {
        return "consolidamento startup innovative piemonte";
    }

    if (
        (
            normalized.includes(
                "fondo 394 81",
            ) ||
            normalized.includes("simest")
        ) &&
        normalized.includes(
            "intelligenza artificiale",
        )
    ) {
        return "simest fondo 394 intelligenza artificiale";
    }

    if (
        (
            normalized.includes(
                "automotive",
            ) ||
            normalized.includes("rinnovo")
        ) &&
        normalized.includes(
            "veicoli commerciali",
        )
    ) {
        return "automotive veicoli commerciali leggeri";
    }

    if (
        normalized.includes(
            "fiere internazionali",
        )
    ) {
        if (
            normalizedContext.includes(
                "lombardia",
            ) &&
            (
                normalizedContext.includes(
                    "pmi",
                ) ||
                normalizedContext.includes(
                    "mpmi",
                ) ||
                normalizedContext.includes(
                    "unioncamere lombardia",
                ) ||
                normalizedContext.includes(
                    "imprese lombarde",
                )
            )
        ) {
            return "fiere internazionali pmi lombardia";
        }

        if (
            normalized.includes("pmi") ||
            normalized.includes("mpmi")
        ) {
            return "fiere internazionali pmi";
        }
    }

    if (
        normalized.includes(
            "formazione continua",
        ) &&
        normalized.includes(
            "lombardia",
        )
    ) {
        return "lombardia formazione continua";
    }

    if (
        normalized.includes(
            "deindustrializzazione",
        )
    ) {
        return "fondo contrasto deindustrializzazione";
    }

    if (
        normalized.includes("sviluppo") &&
        normalized.includes(
            "competenze",
        ) &&
        normalized.includes("pmi") &&
        normalized.includes(
            "mezzogiorno",
        )
    ) {
        return "sviluppo competenze pmi mezzogiorno";
    }

    return genericTitleCore(title);
}

function identityKeysFor(
    input: {
        measureCoreKey: string | null;
        programKeys: string[];
        titleTokens: string[];
    },
) {
    const keys =
        new Set<string>();

    if (input.measureCoreKey) {
        keys.add(
            `core:${input.measureCoreKey}`,
        );
    }

    for (
        const programKey of input.programKeys
    ) {
        keys.add(
            `program:${programKey}`,
        );
    }

    const anchors = [
        ...input.titleTokens,
    ]
        .filter(
            (token) =>
                token.length >= 5,
        )
        .sort(
            (first, second) =>
                second.length -
                first.length,
        )
        .slice(0, 4);

    for (const anchor of anchors) {
        keys.add(`token:${anchor}`);
    }

    return [
        ...keys,
    ].slice(0, 12);
}

export function measureIdentityForOpportunity(
    opportunity: AiditOpportunity,
): MeasureIdentity {
    const measureCoreKey =
        titleCoreFor(
            opportunity.title,
            [
                opportunity.issuer,
                opportunity.sourceName,
                opportunity.territory,
                opportunity.target,
                opportunity.category,
                opportunity.aidForm,
                opportunity.purpose,
                opportunity.evidence,
            ],
        );

    const programKeys =
        programKeysFor(
            opportunity.title,
        );

    const titleTokens =
        titleTokensFor(
            opportunity.title,
        );

    return {
        measureCoreKey,

        issuerKeys:
            normalizeIssuerKeys(
                opportunity.issuer ??
                    opportunity.sourceName,
            ),

        territoryKey:
            territoryKeyFor(
                opportunity.territory,
            ),

        editionKeys:
            editionKeysFor(
                opportunity.title,
                [
                    opportunity.evidence,
                    opportunity.target,
                    opportunity.purpose,
                ],
            ),

        programKeys,
        titleTokens,

        identityKeys:
            identityKeysFor({
                measureCoreKey,
                programKeys,
                titleTokens,
            }),
    };
}

function measureIdentityForDocument(
    data: FirebaseFirestore.DocumentData,
): MeasureIdentity {
    const title = String(
        data.title ?? "",
    );

    const measureCoreKey =
        titleCoreFor(
            title,
            [
                meaningfulString(
                    data.promoter,
                ),
                meaningfulString(
                    data.issuer,
                ),
                meaningfulString(
                    data.source,
                ),
                meaningfulString(
                    data.territory,
                ),
                meaningfulString(
                    data.target,
                ),
                meaningfulString(
                    data.category,
                ),
                meaningfulString(
                    data.aidForm,
                ),
                meaningfulString(
                    data.description,
                ),
                meaningfulString(
                    data.evidence,
                ),
            ],
        );

    const programKeys =
        programKeysFor(title);

    const titleTokens =
        titleTokensFor(title);

    return {
        measureCoreKey,

        issuerKeys:
            normalizeIssuerKeys(
                meaningfulString(
                    data.promoter,
                ) ??
                    meaningfulString(
                        data.issuer,
                    ) ??
                    meaningfulString(
                        data.source,
                    ),
            ),

        territoryKey:
            territoryKeyFor(
                meaningfulString(
                    data.territory,
                ),
            ),

        editionKeys:
            editionKeysFor(
                title,
                [
                    meaningfulString(
                        data.evidence,
                    ),
                    meaningfulString(
                        data.target,
                    ),
                    meaningfulString(
                        data.description,
                    ),
                ],
            ),

        programKeys,
        titleTokens,

        identityKeys:
            identityKeysFor({
                measureCoreKey,
                programKeys,
                titleTokens,
            }),
    };
}

function arraysIntersect(
    first: string[],
    second: string[],
) {
    const secondSet =
        new Set(second);

    return first.some(
        (value) =>
            secondSet.has(value),
    );
}

function titleSimilarity(
    first: string[],
    second: string[],
) {
    if (
        first.length === 0 ||
        second.length === 0
    ) {
        return {
            intersection: 0,
            jaccard: 0,
            containment: 0,
        };
    }

    const firstSet =
        new Set(first);

    const secondSet =
        new Set(second);

    const intersection = [
        ...firstSet,
    ].filter(
        (token) =>
            secondSet.has(token),
    ).length;

    const union =
        new Set([
            ...firstSet,
            ...secondSet,
        ]).size;

    return {
        intersection,

        jaccard:
            union > 0
                ? intersection / union
                : 0,

        containment:
            intersection /
            Math.min(
                firstSet.size,
                secondSet.size,
            ),
    };
}

function editionsConflict(
    first: string[],
    second: string[],
) {
    if (
        first.length === 0 ||
        second.length === 0
    ) {
        return false;
    }

    const firstYears =
        first.filter(
            (key) =>
                key.startsWith(
                    "year:",
                ),
        );

    const secondYears =
        second.filter(
            (key) =>
                key.startsWith(
                    "year:",
                ),
        );

    if (
        firstYears.length > 0 &&
        secondYears.length > 0 &&
        !arraysIntersect(
            firstYears,
            secondYears,
        )
    ) {
        return true;
    }

    const firstWindows =
        first.filter(
            (key) =>
                !key.startsWith(
                    "year:",
                ),
        );

    const secondWindows =
        second.filter(
            (key) =>
                !key.startsWith(
                    "year:",
                ),
        );

    return (
        firstWindows.length > 0 &&
        secondWindows.length > 0 &&
        !arraysIntersect(
            firstWindows,
            secondWindows,
        )
    );
}

function territoriesAreCompatible(
    first: MeasureIdentity,
    second: MeasureIdentity,
) {
    if (
        !first.territoryKey ||
        !second.territoryKey ||
        first.territoryKey ===
            second.territoryKey
    ) {
        return true;
    }

    const core =
        first.measureCoreKey ===
        second.measureCoreKey
            ? first.measureCoreKey
            : null;

    if (
        !core ||
        !FLEXIBLE_TERRITORY_CORES.has(
            core,
        )
    ) {
        return false;
    }

    const territories =
        new Set([
            first.territoryKey,
            second.territoryKey,
        ]);

    return (
        territories.has("italia") ||
        territories.has("mezzogiorno")
    );
}

function issuersAreCompatible(
    first: MeasureIdentity,
    second: MeasureIdentity,
) {
    if (
        first.issuerKeys.length === 0 ||
        second.issuerKeys.length === 0 ||
        arraysIntersect(
            first.issuerKeys,
            second.issuerKeys,
        )
    ) {
        return true;
    }

    const core =
        first.measureCoreKey ===
        second.measureCoreKey
            ? first.measureCoreKey
            : null;

    return Boolean(
        core &&
            FLEXIBLE_ISSUER_CORES.has(
                core,
            ),
    );
}

export function measureIdentitiesAreCompatible(
    first: MeasureIdentity,
    second: MeasureIdentity,
) {
    if (
        editionsConflict(
            first.editionKeys,
            second.editionKeys,
        ) ||
        !territoriesAreCompatible(
            first,
            second,
        )
    ) {
        return false;
    }

    const sameProgram =
        arraysIntersect(
            first.programKeys,
            second.programKeys,
        );

    const sameCore =
        Boolean(
            first.measureCoreKey &&
                first.measureCoreKey ===
                    second.measureCoreKey,
        );

    if (sameProgram || sameCore) {
        return issuersAreCompatible(
            first,
            second,
        );
    }

    if (
        first.measureCoreKey &&
        second.measureCoreKey &&
        first.measureCoreKey !==
            second.measureCoreKey &&
        (
            DISTINCT_NAMED_CORES.has(
                first.measureCoreKey,
            ) ||
            DISTINCT_NAMED_CORES.has(
                second.measureCoreKey,
            )
        )
    ) {
        return false;
    }

    if (
        !issuersAreCompatible(
            first,
            second,
        )
    ) {
        return false;
    }

    const similarity =
        titleSimilarity(
            first.titleTokens,
            second.titleTokens,
        );

    return (
        similarity.intersection >= 4 &&
        (
            similarity.jaccard >= 0.72 ||
            similarity.containment >= 0.84
        )
    );
}

export function measureIdentitiesReferToSameSpecificPage(
    first: MeasureIdentity,
    second: MeasureIdentity,
) {
    if (
        measureIdentitiesAreCompatible(
            first,
            second,
        )
    ) {
        return true;
    }

    if (
        editionsConflict(
            first.editionKeys,
            second.editionKeys,
        )
    ) {
        return false;
    }

    if (
        arraysIntersect(
            first.programKeys,
            second.programKeys,
        )
    ) {
        return true;
    }

    return Boolean(
        first.measureCoreKey &&
            first.measureCoreKey ===
                second.measureCoreKey,
    );
}

export function opportunityTypeMetadata(
    input: {
        title: string | null;
        category: string | null;
        aidForm: string | null;
        purpose: string | null;
        description?: string | null;
    },
) {
    const title =
        normalizeForMatch(
            input.title ?? "",
        );

    const category =
        normalizeForMatch(
            input.category ?? "",
        );

    const aidForm =
        normalizeForMatch(
            input.aidForm ?? "",
        );

    const purpose =
        normalizeForMatch(
            input.purpose ?? "",
        );

    const description =
        normalizeForMatch(
            input.description ?? "",
        );

    const context = [
        title,
        category,
        aidForm,
        purpose,
        description,
    ]
        .filter(Boolean)
        .join(" ");

    const includesAny = (
        value: string,
        markers: string[],
    ) =>
        markers.some(
            (marker) =>
                value.includes(marker),
        );

    const explicitEmployment =
        includesAny(
            title,
            [
                "assunzion",
                "esonero contribut",
                "bonus donne",
                "bonus giovani",
                "bonus zes",
                "bonus assunzional",
                "incentivo assunzional",
                "stabilizzazione dei rapporti di lavoro",
                "stabilizzazione rapporti lavoro",
            ],
        ) ||
        includesAny(
            aidForm,
            [
                "esonero contribut",
                "sgravio contribut",
                "bonus assunzional",
                "incentivo assunzional",
            ],
        ) ||
        [
            "occupazione",
            "incentivi occupazionali",
            "assunzioni",
            "lavoro e occupazione",
        ].includes(category) ||
        includesAny(
            purpose,
            [
                "favorire l assunzion",
                "favorire le assunzion",
                "sostenere l assunzion",
                "sostenere le assunzion",
                "incentivare l assunzion",
                "incentivare le assunzion",
                "stabilizzare i rapporti di lavoro",
            ],
        );

    let type:
        AiditOpportunityType =
        "other-economic-benefit";

    if (
        includesAny(
            context,
            [
                "credito d imposta",
                "detrazione fiscal",
                "iperammortamento",
                "agevolazione fiscale",
            ],
        )
    ) {
        type = "tax-relief";
    } else if (
        includesAny(
            context,
            [
                "formazione finanziata",
                "fondo interprofessionale",
                "fondimpresa",
            ],
        )
    ) {
        type = "funded-training";
    } else if (
        includesAny(
            context,
            [
                "garanzia",
                "confidi",
            ],
        )
    ) {
        type = "guarantee";
    } else if (
        includesAny(
            aidForm,
            [
                "finanziamento agevolato",
                "prestito agevolato",
                "tasso agevolato",
                "prestito a tasso zero",
                "finanziamento a tasso zero",
                "prestiti a tasso zero",
                "finanziamenti a tasso zero",
            ],
        ) ||
        includesAny(
            title,
            [
                "finanziamento agevolato",
                "prestito agevolato",
                "tasso agevolato",
                "prestito a tasso zero",
                "finanziamento a tasso zero",
            ],
        )
    ) {
        type = "subsidized-financing";
    } else if (explicitEmployment) {
        type = "employment-incentive";
    } else if (
        context.includes("premio") ||
        context.includes("competition")
    ) {
        type = "prize";
    } else if (
        includesAny(
            context,
            [
                "contribut",
                "voucher",
                "sovvenzion",
                "grant",
                "fondo perduto",
            ],
        )
    ) {
        type = "grant";
    }

    const labelByType:
        Record<
            AiditOpportunityType,
            string
        > = {
            grant:
                "Contributo o voucher",

            "tax-relief":
                "Agevolazione fiscale",

            "subsidized-financing":
                "Finanziamento agevolato",

            guarantee:
                "Garanzia",

            "employment-incentive":
                "Incentivo occupazionale",

            "funded-training":
                "Formazione finanziata",

            prize:
                "Premio",

            "other-economic-benefit":
                "Altro beneficio economico",
        };

    return {
        opportunityType: type,
        opportunityTypeLabel:
            labelByType[type],
    };
}

export function verificationMetadata(
    status: AiditOpportunityStatus,
) {
    if (status === "OPEN") {
        return {
            verificationState:
                "open" as const,

            verificationLabel:
                "Aperto",
        };
    }

    if (status === "UPCOMING") {
        return {
            verificationState:
                "upcoming" as const,

            verificationLabel:
                "In apertura",
        };
    }

    return {
        verificationState:
            "unknown" as const,

        verificationLabel:
            "Da verificare",
    };
}

/*
 * Conservata per compatibilità con eventuali import esistenti.
 * La nuova ingestione non la usa più per fondere stati di candidati diversi.
 */
export function strongestOpportunityStatus(
    existing: unknown,
    incoming: AiditOpportunityStatus,
): AiditOpportunityStatus {
    if (
        existing === "OPEN" ||
        existing === "UPCOMING" ||
        existing === "UNKNOWN"
    ) {
        return incoming;
    }

    return incoming;
}

function parseOpportunityDate(
    value: string | null,
) {
    if (!value) {
        return null;
    }

    const parsed = new Date(value);

    return Number.isNaN(
        parsed.getTime(),
    )
        ? null
        : parsed;
}

function deadlineHasPassed(
    value: string | null,
    now: Date,
) {
    if (!value) {
        return false;
    }

    const dateOnly = value.match(
        /^(\d{4})-(\d{2})-(\d{2})$/,
    );

    if (dateOnly) {
        const endOfDayUtc = Date.UTC(
            Number(dateOnly[1]),
            Number(dateOnly[2]) - 1,
            Number(dateOnly[3]),
            23,
            59,
            59,
            999,
        );

        return (
            now.getTime() >
            endOfDayUtc
        );
    }

    const parsed =
        parseOpportunityDate(value);

    return Boolean(
        parsed &&
            parsed.getTime() <
                now.getTime(),
    );
}

export function normalizedOpportunityStatus(
    opportunity: AiditOpportunity,
    now: Date,
): AiditOpportunityStatus {
    const openDate =
        parseOpportunityDate(
            opportunity.openDate,
        );

    if (
        opportunity.status === "OPEN" &&
        openDate &&
        openDate.getTime() >
            now.getTime() +
                5 * 60 * 1000
    ) {
        return "UPCOMING";
    }

    if (
        opportunity.status ===
            "UPCOMING" &&
        openDate &&
        openDate.getTime() <=
            now.getTime()
    ) {
        return "OPEN";
    }

    return opportunity.status;
}

export function opportunityQualityRejectionReason(
    opportunity: AiditOpportunity,
    now = new Date(),
) {
    const title =
        normalizeForMatch(
            opportunity.title,
        );

    const context =
        normalizeForMatch(
            [
                opportunity.title,
                opportunity.category,
                opportunity.aidForm,
                opportunity.amount,
                opportunity.purpose,
                opportunity.evidence,
            ]
                .filter(
                    (
                        value,
                    ): value is string =>
                        typeof value ===
                            "string" &&
                        value.length > 0,
                )
                .join(" "),
        );

    if (
        deadlineHasPassed(
            opportunity.deadline,
            now,
        )
    ) {
        return "deadline_passed";
    }

    const eventLike =
        EVENT_MARKERS.some(
            (marker) =>
                context.includes(marker),
        );

    const economic =
        ECONOMIC_MARKERS.some(
            (marker) =>
                context.includes(marker),
        );

    const actionable =
        ACTIONABLE_MARKERS.some(
            (marker) =>
                context.includes(marker),
        );

    const hasOperationalField =
        Boolean(
            opportunity.applicationUrl ||
                opportunity.openDate ||
                opportunity.deadline,
        );

    if (eventLike && !economic) {
        return "event_without_economic_benefit";
    }

    if (
        !economic &&
        !(
            actionable &&
            hasOperationalField
        )
    ) {
        return "missing_concrete_economic_benefit";
    }

    const hasSpecificEdition =
        programKeysFor(
            opportunity.title,
        ).length > 0 ||
        editionKeysFor(
            opportunity.title,
        ).length > 0;

    const informationalOnly =
        NON_OPPORTUNITY_MARKERS.some(
            (marker) =>
                context.includes(marker),
        );

    if (
        informationalOnly &&
        !hasOperationalField &&
        !hasSpecificEdition &&
        !actionable
    ) {
        return "informational_announcement_without_application";
    }

    if (
        title.includes(
            "piano strategico",
        ) &&
        !hasOperationalField
    ) {
        return "strategic_plan_without_application";
    }

    const aggregateMultipleMeasures =
        (
            title.includes(
                "fonti rinnovabili",
            ) &&
            title.includes(
                "efficienza energetica",
            )
        ) ||
        (
            title.includes("bonus zes") &&
            title.includes(
                "bonus giovani",
            ) &&
            title.includes(
                "bonus donne",
            )
        ) ||
        (
            title.includes("strand 1") &&
            title.includes("strand 2")
        ) ||
        title.startsWith(
            "programma life ",
        ) ||
        title ===
            "open calls for third parties di horizon";

    if (aggregateMultipleMeasures) {
        return "aggregate_multiple_measures";
    }

    const genericProgram =
        GENERIC_PROGRAM_MARKERS.some(
            (marker) =>
                title.includes(marker),
        );

    if (
        (
            genericProgram ||
            title ===
                "avvisi regionali step"
        ) &&
        !hasOperationalField &&
        !hasSpecificEdition
    ) {
        return "generic_program_page";
    }

    return null;
}

export function isConcreteEconomicOpportunity(
    opportunity: AiditOpportunity,
) {
    return (
        opportunityQualityRejectionReason(
            opportunity,
        ) === null
    );
}

function documentAsOpportunity(
    data: FirebaseFirestore.DocumentData,
): AiditOpportunity {
    const aiStatus =
        data.aiStatus === "OPEN" ||
        data.aiStatus === "UPCOMING" ||
        data.aiStatus === "UNKNOWN"
            ? data.aiStatus
            : "UNKNOWN";

    const detailUrlQuality =
        data.detailUrlQuality === "direct" ||
        data.detailUrlQuality ===
            "official-external" ||
        data.detailUrlQuality === "listing"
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
            : detailUrlQuality === "listing"
              ? "public-listing"
              : "public-detail";

    const confidence =
        data.confidence === "high" ||
        data.confidence === "medium" ||
        data.confidence === "low"
            ? data.confidence
            : "low";

    const detailUrl =
        meaningfulString(
            data.sourceUrl,
        ) ??
        meaningfulString(
            data.listingUrl,
        ) ??
        "https://invalid.local";

    const evidenceUrl =
        meaningfulString(
            data.evidenceUrl,
        ) ??
        meaningfulString(
            data.listingUrl,
        ) ??
        detailUrl;

    return {
        title:
            meaningfulString(
                data.title,
            ) ??
            "Opportunità senza titolo",

        detailUrl,
        detailUrlQuality,
        linkAccess,
        evidenceUrl,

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

        status: aiStatus,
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

function documentRichnessScore(
    doc:
        FirebaseFirestore.QueryDocumentSnapshot,
) {
    const data = doc.data();

    let score =
        linkAccessRank(
            data.linkAccess,
        ) *
            120 +
        urlQualityRank(
            data.detailUrlQuality,
        ) *
            80 +
        confidenceRank(
            data.confidence,
        ) *
            45;

    if (
        data.reviewRequired === false
    ) {
        score += 30;
    }

    if (
        meaningfulString(
            data.evidenceUrl,
        )
    ) {
        score += 30;
    }

    if (
        meaningfulString(
            data.applicationUrl,
        )
    ) {
        score += 20;
    }

    if (
        data.deadlineAt instanceof
        Timestamp
    ) {
        score += 35;
    }

    for (
        const field of [
            "amount",
            "aidForm",
            "target",
            "evidence",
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

function compatibilityScore(
    first: MeasureIdentity,
    second: MeasureIdentity,
) {
    const similarity =
        titleSimilarity(
            first.titleTokens,
            second.titleTokens,
        );

    let score =
        similarity.jaccard * 1000 +
        similarity.containment * 500;

    if (
        first.measureCoreKey &&
        first.measureCoreKey ===
            second.measureCoreKey
    ) {
        score += 2000;
    }

    if (
        arraysIntersect(
            first.programKeys,
            second.programKeys,
        )
    ) {
        score += 2500;
    }

    if (
        arraysIntersect(
            first.issuerKeys,
            second.issuerKeys,
        )
    ) {
        score += 400;
    }

    if (
        first.territoryKey &&
        first.territoryKey ===
            second.territoryKey
    ) {
        score += 300;
    }

    return score;
}

export async function findCanonicalByMeasureIdentity(
    opportunity: AiditOpportunity,
) {
    const identity =
        measureIdentityForOpportunity(
            opportunity,
        );

    if (
        !identity.measureCoreKey &&
        identity.programKeys.length === 0 &&
        identity.titleTokens.length < 4
    ) {
        return null;
    }

    const candidates =
        new Map<
            string,
            FirebaseFirestore.QueryDocumentSnapshot
        >();

    if (identity.measureCoreKey) {
        const exactCore =
            await db
                .collection(
                    OPPORTUNITIES_COLLECTION,
                )
                .where(
                    "measureCoreKey",
                    "==",
                    identity.measureCoreKey,
                )
                .limit(50)
                .get();

        for (
            const doc of exactCore.docs
        ) {
            candidates.set(
                doc.id,
                doc,
            );
        }
    }

    const lookupKeys =
        identity.identityKeys
            .filter(
                (key) =>
                    key.startsWith(
                        "program:",
                    ) ||
                    key.startsWith(
                        "token:",
                    ),
            )
            .slice(0, 4);

    for (
        const lookupKey of lookupKeys
    ) {
        const byIdentityKey =
            await db
                .collection(
                    OPPORTUNITIES_COLLECTION,
                )
                .where(
                    "identityKeys",
                    "array-contains",
                    lookupKey,
                )
                .limit(50)
                .get();

        for (
            const doc of byIdentityKey.docs
        ) {
            candidates.set(
                doc.id,
                doc,
            );
        }
    }

    if (
        candidates.size === 0 &&
        identity.issuerKeys.length > 0
    ) {
        const byIssuer =
            await db
                .collection(
                    OPPORTUNITIES_COLLECTION,
                )
                .where(
                    "issuerKeys",
                    "array-contains",
                    identity.issuerKeys[0],
                )
                .limit(100)
                .get();

        for (
            const doc of byIssuer.docs
        ) {
            candidates.set(
                doc.id,
                doc,
            );
        }
    }

    const compatible = [
        ...candidates.values(),
    ]
        .map((doc) => {
            const documentIdentity =
                measureIdentityForDocument(
                    doc.data(),
                );

            return {
                doc,
                documentIdentity,
            };
        })
        .filter((candidate) =>
            measureIdentitiesAreCompatible(
                identity,
                candidate.documentIdentity,
            ),
        )
        .sort(
            (first, second) =>
                compatibilityScore(
                    identity,
                    second.documentIdentity,
                ) +
                documentRichnessScore(
                    second.doc,
                ) -
                (
                    compatibilityScore(
                        identity,
                        first.documentIdentity,
                    ) +
                    documentRichnessScore(
                        first.doc,
                    )
                ),
        );

    return (
        compatible[0]?.doc.id ?? null
    );
}

function unionDocumentStrings(
    docs:
        FirebaseFirestore.QueryDocumentSnapshot[],
    field: string,
) {
    return [
        ...new Set(
            docs.flatMap(
                (doc) =>
                    arrayStrings(
                        doc.get(field),
                    ),
            ),
        ),
    ];
}

function timestampBoundary(
    docs:
        FirebaseFirestore.QueryDocumentSnapshot[],
    field: string,
    direction: "min" | "max",
) {
    const timestamps = docs
        .map(
            (doc) =>
                doc.get(field),
        )
        .filter(
            (
                value,
            ): value is Timestamp =>
                value instanceof Timestamp,
        )
        .sort(
            (first, second) =>
                first.toMillis() -
                second.toMillis(),
        );

    if (timestamps.length === 0) {
        return null;
    }

    return direction === "min"
        ? timestamps[0]
        : timestamps[
              timestamps.length - 1
          ];
}

function targetedDuplicateGroups(
    docs:
        FirebaseFirestore.QueryDocumentSnapshot[],
) {
    const byCore = new Map<
        string,
        Array<{
            doc:
                FirebaseFirestore.QueryDocumentSnapshot;
            identity: MeasureIdentity;
        }>
    >();

    for (const doc of docs) {
        const identity =
            measureIdentityForDocument(
                doc.data(),
            );

        if (
            !identity.measureCoreKey ||
            !TARGETED_RECONCILE_CORES.has(
                identity.measureCoreKey,
            )
        ) {
            continue;
        }

        const entries =
            byCore.get(
                identity.measureCoreKey,
            ) ?? [];

        entries.push({
            doc,
            identity,
        });

        byCore.set(
            identity.measureCoreKey,
            entries,
        );
    }

    const groups:
        FirebaseFirestore.QueryDocumentSnapshot[][] = [];

    for (const entries of byCore.values()) {
        const partitions: typeof entries[] = [];

        for (const entry of entries) {
            const compatiblePartition =
                partitions.find(
                    (partition) =>
                        partition.every(
                            (candidate) =>
                                measureIdentitiesAreCompatible(
                                    entry.identity,
                                    candidate.identity,
                                ),
                        ),
                );

            if (compatiblePartition) {
                compatiblePartition.push(
                    entry,
                );
            } else {
                partitions.push([
                    entry,
                ]);
            }
        }

        for (const partition of partitions) {
            if (partition.length > 1) {
                groups.push(
                    partition.map(
                        (entry) =>
                            entry.doc,
                    ),
                );
            }
        }
    }

    return groups;
}

function sourceAliasIdFor(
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

function timestampMin(
    first: unknown,
    second: unknown,
) {
    const values = [
        first,
        second,
    ].filter(
        (value): value is Timestamp =>
            value instanceof Timestamp,
    );

    if (values.length === 0) {
        return null;
    }

    return values.reduce(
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
    const values = [
        first,
        second,
    ].filter(
        (value): value is Timestamp =>
            value instanceof Timestamp,
    );

    if (values.length === 0) {
        return null;
    }

    return values.reduce(
        (latest, current) =>
            current.toMillis() >
            latest.toMillis()
                ? current
                : latest,
    );
}

async function mergeTargetedDuplicateGroup(
    docs:
        FirebaseFirestore.QueryDocumentSnapshot[],
    ingestionVersion: number,
) {
    const ordered = [
        ...docs,
    ].sort(
        (first, second) =>
            documentRichnessScore(
                second,
            ) -
            documentRichnessScore(
                first,
            ),
    );

    const winner = ordered[0];
    const losers = ordered.slice(1);

    const firstSeenAt =
        timestampBoundary(
            ordered,
            "firstSeenAt",
            "min",
        );

    const lastSeenAt =
        timestampBoundary(
            ordered,
            "lastSeenAt",
            "max",
        );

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
        ingestionVersion,
        sourceIds:
            unionDocumentStrings(
                ordered,
                "sourceIds",
            ),
        sourceLabels:
            unionDocumentStrings(
                ordered,
                "sourceLabels",
            ),
        sourceUrls:
            unionDocumentStrings(
                ordered,
                "sourceUrls",
            ),
        evidenceUrls:
            unionDocumentStrings(
                ordered,
                "evidenceUrls",
            ),
        applicationUrls:
            unionDocumentStrings(
                ordered,
                "applicationUrls",
            ),
        gmailRunIds:
            unionDocumentStrings(
                ordered,
                "gmailRunIds",
            ),
        gmailMessageIds:
            unionDocumentStrings(
                ordered,
                "gmailMessageIds",
            ),
        mergedCanonicalIds,
        updatedAt:
            FieldValue.serverTimestamp(),
    };

    if (firstSeenAt) {
        patch.firstSeenAt =
            firstSeenAt;
    }

    if (lastSeenAt) {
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
        const aliases = await db
            .collection(
                GMAIL_SOURCE_ITEMS_COLLECTION,
            )
            .where(
                "canonicalId",
                "==",
                loser.id,
            )
            .get();

        await Promise.all(
            aliases.docs.map(
                async (alias) => {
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
                        return;
                    }

                    const targetRef = db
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

                    const firstSeenAt =
                        timestampMin(
                            alias.get(
                                "firstSeenAt",
                            ),
                            target.get(
                                "firstSeenAt",
                            ),
                        );

                    const lastSeenAt =
                        timestampMax(
                            alias.get(
                                "lastSeenAt",
                            ),
                            target.get(
                                "lastSeenAt",
                            ),
                        );

                    const mergedAlias: Record<
                        string,
                        unknown
                    > = {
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

                    if (firstSeenAt) {
                        mergedAlias.firstSeenAt =
                            firstSeenAt;
                    }

                    if (lastSeenAt) {
                        mergedAlias.lastSeenAt =
                            lastSeenAt;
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
                },
            ),
        );

        await loser.ref.delete();
    }

    return losers.length;
}

export async function ensureGmailV4CatalogReconciled(
    now: Date,
    ingestionVersion: number,
) {
    const markerRef = db
        .collection(
            "backendMigrations",
        )
        .doc(
            CATALOG_RECONCILE_MIGRATION_ID,
        );

    const marker =
        await markerRef.get();

    if (
        marker.exists &&
        marker.get("status") ===
            "COMPLETED"
    ) {
        return;
    }

    const snapshot = await db
        .collection(
            OPPORTUNITIES_COLLECTION,
        )
        .where(
            "ingestionPipeline",
            "==",
            "gmail-v2",
        )
        .get();

    let metadataAdded = 0;
    let qualityExcluded = 0;
    let correctedExpired = 0;
    let duplicatesMerged = 0;

    for (
        const doc of snapshot.docs
    ) {
        const data = doc.data();

        const opportunity =
            documentAsOpportunity(data);

        const identity =
            measureIdentityForOpportunity(
                opportunity,
            );

        const status =
            normalizedOpportunityStatus(
                opportunity,
                now,
            );

        const verification =
            verificationMetadata(status);

        const type =
            opportunityTypeMetadata({
                title:
                    meaningfulString(
                        data.title,
                    ),

                category:
                    meaningfulString(
                        data.category,
                    ),

                aidForm:
                    meaningfulString(
                        data.aidForm,
                    ),

                purpose: null,

                description:
                    meaningfulString(
                        data.description,
                    ),
            });

        const rejectionReason =
            opportunityQualityRejectionReason(
                opportunity,
                now,
            );

        const patch:
            Record<string, unknown> = {
            ingestionVersion,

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

            aiStatus: status,

            ...verification,
            ...type,

            linkAccess:
                opportunity.linkAccess,

            evidenceUrl:
                opportunity.evidenceUrl,

            qualityExcluded:
                rejectionReason
                    ? true
                    : FieldValue.delete(),

            qualityExcludedReason:
                rejectionReason ??
                FieldValue.delete(),

            updatedAt:
                FieldValue.serverTimestamp(),
        };

        if (rejectionReason) {
            qualityExcluded += 1;
        }

        const deadlineAt =
            data.deadlineAt instanceof
            Timestamp
                ? data.deadlineAt
                : null;

        if (
            data.expiredReason ===
            "missing_from_successful_gmail_scan"
        ) {
            if (
                deadlineAt &&
                deadlineAt.toMillis() <
                    now.getTime()
            ) {
                patch.status = "expired";
                patch.expiredReason =
                    "deadline_passed";
            } else {
                patch.status = "active";
                patch.expiredReason =
                    FieldValue.delete();
            }

            correctedExpired += 1;
        }

        await doc.ref.set(
            patch,
            {
                merge: true,
            },
        );

        metadataAdded += 1;
    }

    for (
        const group of targetedDuplicateGroups(
            snapshot.docs,
        )
    ) {
        duplicatesMerged +=
            await mergeTargetedDuplicateGroup(
                group,
                ingestionVersion,
            );
    }

    const inactiveAliases =
        await db
            .collection(
                GMAIL_SOURCE_ITEMS_COLLECTION,
            )
            .where(
                "activeInListing",
                "==",
                false,
            )
            .get();

    await Promise.all(
        inactiveAliases.docs.map(
            (alias) =>
                alias.ref.set(
                    {
                        activeInListing: true,

                        missingSince:
                            FieldValue.delete(),

                        updatedAt:
                            FieldValue.serverTimestamp(),
                    },
                    {
                        merge: true,
                    },
                ),
        ),
    );

    await markerRef.set(
        {
            status: "COMPLETED",
            ingestionVersion,

            documentsInspected:
                snapshot.size,

            metadataAdded,
            qualityExcluded,
            correctedExpired,

            duplicatesMerged,

            aliasesReactivated:
                inactiveAliases.size,

            completedAt:
                FieldValue.serverTimestamp(),
        },
        {
            merge: true,
        },
    );

    logger.info(
        "AIDIT Gmail V5.2 quality catalog reconciled without destructive merges",
        {
            documentsInspected:
                snapshot.size,

            metadataAdded,
            qualityExcluded,
            correctedExpired,

            aliasesReactivated:
                inactiveAliases.size,
        },
    );
}