import {
    Bando,
} from '@/data/demo-bandi';

export type ArchiveTab =
    | 'active'
    | 'expired';

export type MatchFilter =
    | 'all'
    | 'high'
    | 'medium'
    | 'possible';

export type SortMode =
    | 'relevance'
    | 'relevanceAsc'
    | 'deadline'
    | 'newest';

export const ICE = '#E4EAF5';
export const ICE_MID = '#D7E1F4';
export const ICE_BLUE = '#C0D3F1';
export const LIGHT_BLUE = '#9EC0F1';

export const PAPER = '#FBFBFD';

export const ELECTRIC = '#0A67EF';
export const CONFINDUSTRIA_BLUE = '#143A8D';
export const MID_BLUE = '#7594C9';

export const TEXT_BLUE = '#244D83';
export const MUTED_BLUE = '#6F86A8';

export function isSemanticDeadlineValue(
    value: string,
) {
    return [
        '9999-12-28',
        '9999-12-29',
        '9999-12-30',
        '9999-12-31',
    ].includes(
        value,
    );
}

export function formatCompactDate(
    value: string,
) {
    if (value === '9999-12-28') {
        return 'Senza scadenza';
    }

    if (value === '9999-12-29') {
        return 'Fino a esaurimento fondi';
    }

    if (value === '9999-12-30') {
        return 'Data non ancora pubblicata';
    }

    if (value === '9999-12-31') {
        return 'Da verificare';
    }

    const match =
        value.match(
            /^(\d{4})-(\d{2})-(\d{2})$/,
        );

    if (!match) {
        return 'Da verificare';
    }

    const year =
        Number(
            match[1],
        );

    const month =
        Number(
            match[2],
        );

    const day =
        Number(
            match[3],
        );

    const date =
        new Date(
            year,
            month - 1,
            day,
            12,
            0,
            0,
        );

    if (
        Number.isNaN(
            date.getTime(),
        )
    ) {
        return 'Da verificare';
    }

    const includeYear =
        year !==
        new Date().getFullYear();

    return new Intl.DateTimeFormat(
        'it-IT',
        {
            day: 'numeric',
            month: 'short',
            ...(includeYear
                ? {
                      year: 'numeric' as const,
                  }
                : {}),
        },
    )
        .format(
            date,
        )
        .replace('.', '');
}

export function formatCompactDeadline(
    bando: Bando,
) {
    if (
        isSemanticDeadlineValue(
            bando.deadlineValue,
        )
    ) {
        return bando.deadline;
    }

    return formatCompactDate(
        bando.deadlineValue,
    );
}

export function getMatchScore(
    bando: Bando,
): number | null {
    if (
        typeof bando.matchScore ===
        'number'
    ) {
        return Math.max(
            0,
            Math.min(
                100,
                Math.round(
                    bando.matchScore,
                ),
            ),
        );
    }

    /*
     * I bandi reali non devono mostrare
     * percentuali inventate.
     *
     * Finché il matching non viene calcolato
     * dal profilo aziendale, vengono mostrati
     * correttamente come "Da valutare".
     */
    if (
        bando.origin ===
        'remote'
    ) {
        return null;
    }

    const categoryValue =
        [
            ...bando.category,
        ].reduce(
            (
                sum,
                character,
            ) =>
                sum +
                character.charCodeAt(
                    0,
                ),
            0,
        );

    return (
        68 +
        (
            bando.id *
                17 +
            bando.title.length *
                7 +
            categoryValue
        ) %
            31
    );
}

export function getMatchSortScore(
    bando: Bando,
) {
    return (
        getMatchScore(
            bando,
        ) ?? -1
    );
}

export function getMatchLabel(
    score:
        number | null,
) {
    if (
        score === null
    ) {
        return 'Da valutare';
    }

    if (
        score >= 90
    ) {
        return 'Molto adatto';
    }

    if (
        score >= 80
    ) {
        return 'Adatto';
    }

    return 'Da valutare';
}

export function formatMatchBadge(
    bando: Bando,
) {
    const score =
        getMatchScore(
            bando,
        );

    return score === null
        ? 'DA VALUTARE'
        : `${score}% · ${getMatchLabel(
              score,
          ).toUpperCase()}`;
}

export function matchesSearch(
    bando: Bando,
    query: string,
) {
    const normalizedQuery =
        query
            .trim()
            .toLocaleLowerCase(
                'it-IT',
            );

    if (
        !normalizedQuery
    ) {
        return true;
    }

    const searchableText =
        [
            bando.title,
            bando.category,
            bando.amount,
            bando.source,
            bando.description,
            bando.deadline,
        ]
            .join(' ')
            .toLocaleLowerCase(
                'it-IT',
            );

    return searchableText.includes(
        normalizedQuery,
    );
}

/*
 * Lo stato "visto" è esclusivamente locale all'utente.
 * Il catalogo parte vuoto e viene popolato solo da Firestore,
 * quindi non esistono più bandi demo da considerare già visti.
 */
export function getDefaultSeenIds() {
    return new Set<number>();
}

export function getBandoSymbol(
    category: string,
) {
    const value =
        category.toLocaleLowerCase(
            'it-IT',
        );

    if (
        value.includes(
            'energia',
        )
    ) {
        return {
            ios:
                'bolt.fill',

            android:
                'bolt',

            web:
                'bolt',
        } as const;
    }

    if (
        value.includes(
            'digit',
        )
    ) {
        return {
            ios:
                'cpu',

            android:
                'memory',

            web:
                'memory',
        } as const;
    }

    if (
        value.includes(
            'export',
        )
    ) {
        return {
            ios:
                'globe.europe.africa.fill',

            android:
                'public',

            web:
                'public',
        } as const;
    }

    if (
        value.includes(
            'formazione',
        )
    ) {
        return {
            ios:
                'graduationcap.fill',

            android:
                'school',

            web:
                'school',
        } as const;
    }

    if (
        value.includes(
            'sicurezza',
        )
    ) {
        return {
            ios:
                'shield.fill',

            android:
                'shield',

            web:
                'shield',
        } as const;
    }

    if (
        value.includes(
            'innovazione',
        )
    ) {
        return {
            ios:
                'sparkles',

            android:
                'auto_awesome',

            web:
                'auto_awesome',
        } as const;
    }

    if (
        value.includes(
            'sosten',
        )
    ) {
        return {
            ios:
                'leaf.fill',

            android:
                'eco',

            web:
                'eco',
        } as const;
    }

    if (
        value.includes(
            'invest',
        )
    ) {
        return {
            ios:
                'gearshape.2.fill',

            android:
                'precision_manufacturing',

            web:
                'precision_manufacturing',
        } as const;
    }

    return {
        ios:
            'building.2.fill',

        android:
            'factory',

        web:
            'factory',
    } as const;
}

export function getUnseenSignature(
    bandi: Bando[],
) {
    return bandi
        .map(
            (
                bando,
            ) =>
                bando.id,
        )
        .sort(
            (
                a,
                b,
            ) =>
                a - b,
        )
        .join(',');
}