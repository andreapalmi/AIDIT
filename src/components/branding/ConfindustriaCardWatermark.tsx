import {
    useEffect,
    useMemo,
} from 'react';

import {
    StyleSheet,
    View,
    type DimensionValue,
} from 'react-native';

import Animated, {
    Easing,
    cancelAnimation,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming,
    type SharedValue,
} from 'react-native-reanimated';

import {
    ConfindustriaLogo,
} from '@/components/branding/ConfindustriaLogo';

type WatermarkVariant =
    | 'compact'
    | 'hero'
    | 'home';

type Props = {
    seed: number;
    expired?: boolean;
    variant?: WatermarkVariant;
};

type LogoConfig = {
    size: number;

    left: DimensionValue;
    top: DimensionValue;

    opacity: number;

    radiusX: number;
    radiusY: number;

    secondaryX: number;
    secondaryY: number;

    phaseA: number;
    phaseB: number;
    phaseC: number;
};

/*
 * HOME
 *
 * Ogni logo ha una propria zona dello spazio.
 *
 * Sono organizzati su 3 righe × 4 colonne,
 * ma le posizioni sono volutamente leggermente
 * irregolari per non sembrare una griglia.
 *
 * La distanza tra i punti è molto superiore a:
 *
 * dimensione logo
 * +
 * escursione massima dell'animazione
 *
 * quindi le rispettive aree di movimento
 * non possono toccarsi.
 */
const HOME_SLOTS = [
    {
        left: 4,
        top: 6,
    },

    {
        left: 29,
        top: 12,
    },

    {
        left: 54,
        top: 5,
    },

    {
        left: 79,
        top: 11,
    },

    {
        left: 10,
        top: 39,
    },

    {
        left: 35,
        top: 45,
    },

    {
        left: 60,
        top: 38,
    },

    {
        left: 84,
        top: 44,
    },

    {
        left: 3,
        top: 72,
    },

    {
        left: 28,
        top: 78,
    },

    {
        left: 53,
        top: 71,
    },

    {
        left: 78,
        top: 77,
    },
] as const;

export function ConfindustriaCardWatermark({
    seed,
    expired = false,
    variant = 'compact',
}: Props) {
    const progress =
        useSharedValue(
            0,
        );

    const logoCount =
        variant ===
        'home'
            ? HOME_SLOTS.length
            : variant ===
                'hero'
              ? 12
              : 9;

    const logos =
        useMemo(
            () =>
                Array.from(
                    {
                        length:
                            logoCount,
                    },
                    (
                        _,
                        index,
                    ) =>
                        makeLogoConfig(
                            seed,
                            index,
                            variant,
                        ),
                ),
            [
                logoCount,
                seed,
                variant,
            ],
        );

    useEffect(
        () => {
            /*
             * Un unico clock per tutti i loghi.
             *
             * Questo è importante:
             * tutti terminano il proprio percorso
             * nello stesso momento.
             *
             * Quando progress passa da 1 a 0
             * ogni logo è già tornato esattamente
             * al proprio punto iniziale.
             *
             * Quindi non esiste alcuno scatto.
             */
            const duration =
                variant ===
                'home'
                    ? 5200
                    : 4300 +
                      seededRange(
                          seed,
                          41,
                          0,
                          650,
                      );

            progress.value =
                0;

            progress.value =
                withRepeat(
                    withTiming(
                        1,
                        {
                            duration,

                            easing:
                                Easing.linear,
                        },
                    ),

                    -1,

                    false,
                );

            return () => {
                cancelAnimation(
                    progress,
                );
            };
        },
        [
            progress,
            seed,
            variant,
        ],
    );

    return (
        <View
            pointerEvents="none"
            style={
                styles.layer
            }
        >
            {logos.map(
                (
                    config,
                    index,
                ) => (
                    <FloatingLogo
                        key={`${seed}-${variant}-${index}`}
                        progress={
                            progress
                        }
                        config={
                            config
                        }
                        expired={
                            expired
                        }
                    />
                ),
            )}
        </View>
    );
}

function FloatingLogo({
    progress,
    config,
    expired,
}: {
    progress:
        SharedValue<number>;

    config:
        LogoConfig;

    expired:
        boolean;
}) {
    const animatedStyle =
        useAnimatedStyle(
            () => {
                const theta =
                    progress.value *
                    Math.PI *
                    2;

                /*
                 * Movimento CHIUSO.
                 *
                 * Sottraendo il valore iniziale
                 * della sinusoide:
                 *
                 * progress 0 → offset 0
                 * progress 1 → offset 0
                 *
                 * Ogni logo parte quindi esattamente
                 * dalla propria coordinata base,
                 * si muove nella sua zona,
                 * torna esattamente lì
                 * e ricomincia.
                 */

                const x =
                    (
                        Math.sin(
                            theta +
                                config.phaseA,
                        ) -
                        Math.sin(
                            config.phaseA,
                        )
                    ) *
                        config.radiusX +
                    (
                        Math.sin(
                            theta *
                                2 +
                                config.phaseB,
                        ) -
                        Math.sin(
                            config.phaseB,
                        )
                    ) *
                        config.secondaryX;

                const y =
                    (
                        Math.cos(
                            theta +
                                config.phaseB,
                        ) -
                        Math.cos(
                            config.phaseB,
                        )
                    ) *
                        config.radiusY +
                    (
                        Math.cos(
                            theta *
                                2 +
                                config.phaseC,
                        ) -
                        Math.cos(
                            config.phaseC,
                        )
                    ) *
                        config.secondaryY;

                const rotation =
                    (
                        Math.sin(
                            theta +
                                config.phaseC,
                        ) -
                        Math.sin(
                            config.phaseC,
                        )
                    ) *
                    1.8;

                /*
                 * Anche la scala torna esattamente
                 * a 1 alla fine del ciclo.
                 */
                const scale =
                    1 +
                    (
                        Math.sin(
                            theta *
                                2 +
                                config.phaseA,
                        ) -
                        Math.sin(
                            config.phaseA,
                        )
                    ) *
                        0.012;

                return {
                    transform: [
                        {
                            translateX:
                                x,
                        },

                        {
                            translateY:
                                y,
                        },

                        {
                            rotate:
                                `${rotation}deg`,
                        },

                        {
                            scale,
                        },
                    ],
                };
            },
            [
                config.phaseA,
                config.phaseB,
                config.phaseC,
                config.radiusX,
                config.radiusY,
                config.secondaryX,
                config.secondaryY,
            ],
        );

    return (
        <Animated.View
            style={[
                styles.logoPosition,

                {
                    width:
                        config.size,

                    height:
                        config.size,

                    left:
                        config.left,

                    top:
                        config.top,

                    opacity:
                        expired
                            ? config.opacity *
                              0.52
                            : config.opacity,
                },

                animatedStyle,
            ]}
        >
            <ConfindustriaLogo
                tone={
                    expired
                        ? 'expired'
                        : 'standard'
                }
                style={{
                    width:
                        config.size,

                    height:
                        config.size,
                }}
            />
        </Animated.View>
    );
}

function makeLogoConfig(
    seed: number,
    index: number,
    variant: WatermarkVariant,
): LogoConfig {
    const localSeed =
        Math.abs(
            seed,
        ) *
            31 +
        index *
            59;

    /*
     * HOME
     *
     * Qui NON scegliamo casualmente
     * la posizione.
     *
     * Ogni aquila riceve una posizione
     * predefinita e isolata.
     */
    if (
        variant ===
        'home'
    ) {
        const slot =
            HOME_SLOTS[
                index %
                    HOME_SLOTS.length
            ];

        return {
            /*
             * Più grandi e leggibili,
             * ma dimensioni controllate.
             */
            size:
                seededRange(
                    localSeed,
                    1,
                    29,
                    35,
                ),

            left:
                `${slot.left}%` as DimensionValue,

            top:
                `${slot.top}%` as DimensionValue,

            opacity:
                seededRange(
                    localSeed,
                    4,
                    0.18,
                    0.28,
                ),

            /*
             * Movimento piccolo.
             *
             * Ogni logo rimane dentro
             * la propria cella.
             */
            radiusX:
                seededRange(
                    localSeed,
                    5,
                    3.2,
                    5.2,
                ),

            radiusY:
                seededRange(
                    localSeed,
                    6,
                    3,
                    5,
                ),

            secondaryX:
                seededRange(
                    localSeed,
                    7,
                    0.7,
                    1.5,
                ),

            secondaryY:
                seededRange(
                    localSeed,
                    8,
                    0.7,
                    1.5,
                ),

            /*
             * Il percorso rimane diverso
             * per ogni logo, ma la sua area
             * di movimento non cambia.
             */
            phaseA:
                seededRange(
                    localSeed,
                    9,
                    0,
                    Math.PI *
                        2,
                ),

            phaseB:
                seededRange(
                    localSeed,
                    10,
                    0,
                    Math.PI *
                        2,
                ),

            phaseC:
                seededRange(
                    localSeed,
                    11,
                    0,
                    Math.PI *
                        2,
                ),
        };
    }

    /*
     * HERO / COMPACT
     *
     * Manteniamo il comportamento
     * delle altre parti dell'app.
     */

    const hero =
        variant ===
        'hero';

    const leftPercent =
        seededRange(
            localSeed,
            2,
            1,
            91,
        );

    const topPercent =
        seededRange(
            localSeed,
            3,
            10,
            83,
        );

    return {
        size:
            seededRange(
                localSeed,
                1,
                hero
                    ? 18
                    : 13,
                hero
                    ? 29
                    : 21,
            ),

        left:
            `${leftPercent}%` as DimensionValue,

        top:
            `${topPercent}%` as DimensionValue,

        opacity:
            seededRange(
                localSeed,
                4,
                hero
                    ? 0.07
                    : 0.06,
                hero
                    ? 0.135
                    : 0.115,
            ),

        radiusX:
            seededRange(
                localSeed,
                5,
                4,
                hero
                    ? 10
                    : 8,
            ),

        radiusY:
            seededRange(
                localSeed,
                6,
                4,
                hero
                    ? 10
                    : 8,
            ),

        secondaryX:
            seededRange(
                localSeed,
                7,
                1.5,
                3.4,
            ),

        secondaryY:
            seededRange(
                localSeed,
                8,
                1.5,
                3.4,
            ),

        phaseA:
            seededRange(
                localSeed,
                9,
                0,
                Math.PI *
                    2,
            ),

        phaseB:
            seededRange(
                localSeed,
                10,
                0,
                Math.PI *
                    2,
            ),

        phaseC:
            seededRange(
                localSeed,
                11,
                0,
                Math.PI *
                    2,
            ),
    };
}

function seededUnit(
    seed: number,
    salt: number,
) {
    const value =
        Math.sin(
            (
                seed +
                1
            ) *
                12.9898 +
                salt *
                    78.233,
        ) *
        43758.5453;

    return (
        value -
        Math.floor(
            value,
        )
    );
}

function seededRange(
    seed: number,
    salt: number,
    min: number,
    max: number,
) {
    return (
        min +
        seededUnit(
            seed,
            salt,
        ) *
            (
                max -
                min
            )
    );
}

const styles =
    StyleSheet.create({
        layer: {
            position:
                'absolute',

            top:
                0,

            right:
                0,

            bottom:
                0,

            left:
                0,

            overflow:
                'hidden',
        },

        logoPosition: {
            position:
                'absolute',
        },
    });