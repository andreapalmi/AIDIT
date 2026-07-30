import {
    Bando,
    initialBandi,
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

export function formatCompactDate(
    value: string,
) {
    return new Intl.DateTimeFormat(
        'it-IT',
        {
            day: 'numeric',
            month: 'short',
        },
    )
        .format(
            new Date(
                `${value}T12:00:00`,
            ),
        )
        .replace('.', '');
}

export function getMatchScore(
    bando: Bando,
) {
    const categoryValue =
        [...bando.category].reduce(
            (
                sum,
                character,
            ) =>
                sum +
                character.charCodeAt(0),
            0,
        );

    return (
        68 +
        (
            bando.id * 17 +
            bando.title.length * 7 +
            categoryValue
        ) %
            31
    );
}

export function getMatchLabel(
    score: number,
) {
    if (score >= 90) {
        return 'Molto adatto';
    }

    if (score >= 80) {
        return 'Adatto';
    }

    return 'Da valutare';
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

    if (!normalizedQuery) {
        return true;
    }

    const searchableText = [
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

export function getDefaultSeenIds() {
    return new Set(
        initialBandi
            .filter(
                (
                    bando,
                ) =>
                    !bando.isNew ||
                    bando.status ===
                        'expired',
            )
            .map(
                (
                    bando,
                ) =>
                    bando.id,
            ),
    );
}

export function getBandoSymbol(
    category: string,
) {
    const value =
        category.toLocaleLowerCase(
            'it-IT',
        );

    if (value.includes('energia')) {
        return {
            ios: 'bolt.fill',
            android: 'bolt',
            web: 'bolt',
        } as const;
    }

    if (value.includes('digit')) {
        return {
            ios: 'cpu',
            android: 'memory',
            web: 'memory',
        } as const;
    }

    if (value.includes('export')) {
        return {
            ios: 'globe.europe.africa.fill',
            android: 'public',
            web: 'public',
        } as const;
    }

    if (
        value.includes(
            'formazione',
        )
    ) {
        return {
            ios: 'graduationcap.fill',
            android: 'school',
            web: 'school',
        } as const;
    }

    if (
        value.includes(
            'sicurezza',
        )
    ) {
        return {
            ios: 'shield.fill',
            android: 'shield',
            web: 'shield',
        } as const;
    }

    if (
        value.includes(
            'innovazione',
        )
    ) {
        return {
            ios: 'sparkles',
            android: 'auto_awesome',
            web: 'auto_awesome',
        } as const;
    }

    if (value.includes('sosten')) {
        return {
            ios: 'leaf.fill',
            android: 'eco',
            web: 'eco',
        } as const;
    }

    if (value.includes('invest')) {
        return {
            ios: 'gearshape.2.fill',
            android:
                'precision_manufacturing',
            web:
                'precision_manufacturing',
        } as const;
    }

    return {
        ios: 'building.2.fill',
        android: 'factory',
        web: 'factory',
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