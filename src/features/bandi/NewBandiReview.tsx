import {
    useEffect,
    useRef,
    useState,
} from 'react';

import {
    Easing,
    FlatList,
    Animated as NativeAnimated,
    NativeScrollEvent,
    NativeSyntheticEvent,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import Reanimated, {
    FadeIn,
    FadeOut,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConfindustriaLogo } from '@/components/branding/ConfindustriaLogo';
import { Bando } from '@/data/demo-bandi';
import { useAiditIntroFinished } from '@/lib/aidit-ui-state';

import {
    CONFINDUSTRIA_BLUE,
    ELECTRIC,
} from './bandi-utils';
import { ReviewBandoCard } from './ReviewBandoCard';
import { ReviewCompletionPage } from './ReviewCompletionPage';

const PROGRESS_WIDTH = 92;
const REVIEW_PASS_THRESHOLD = 0.28;
const COMPLETION_PASS_THRESHOLD = 0.62;

export function NewBandiReview({
    bandi,
    savedIds,
    width,
    height,
    onToggleSaved,
    onReviewed,
    onOpenBando,
    onBackHome,
    onFinished,
}: {
    bandi: Bando[];
    savedIds: Set<number>;
    width: number;
    height: number;
    onToggleSaved: (bandoId: number) => void;
    onReviewed: (bando: Bando) => void;
    onOpenBando: (bando: Bando) => void;
    onBackHome: () => void;
    onFinished: () => void;
}) {
    const introFinished = useAiditIntroFinished();

    const [session] = useState<Bando[]>(() => [...bandi]);
    const [finishing, setFinishing] = useState(false);
    const [completed, setCompleted] = useState(bandi.length === 0);
    const [showCards, setShowCards] = useState(bandi.length === 0);
    const [entranceReady, setEntranceReady] = useState(
        bandi.length === 0,
    );

    const listRef = useRef<FlatList<Bando>>(null);
    const entrancePlayedRef = useRef(false);
    const entranceTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
    const currentIndexRef = useRef(0);
    const reviewedIdsRef = useRef<Set<number>>(new Set());
    const transitionLockedRef = useRef(false);

    const scrollX = useRef(new NativeAnimated.Value(0)).current;
    const pulse = useRef(new NativeAnimated.Value(0)).current;

    const hintX = useRef(new NativeAnimated.Value(0)).current;
    const hintEntranceOpacity = useRef(
        new NativeAnimated.Value(0),
    ).current;
    const hintEntranceY = useRef(
        new NativeAnimated.Value(4),
    ).current;

    const introTitleOffset = Math.max(
        220,
        Math.min(310, height * 0.34),
    );

    const introTitleY = useRef(
        new NativeAnimated.Value(introTitleOffset),
    ).current;
    const introTitleOpacity = useRef(
        new NativeAnimated.Value(0),
    ).current;
    const introBrandOpacity = useRef(
        new NativeAnimated.Value(0),
    ).current;
    const introMetaOpacity = useRef(
        new NativeAnimated.Value(0),
    ).current;
    const introMetaY = useRef(
        new NativeAnimated.Value(5),
    ).current;

    const introFirstCardScale = useRef(
        new NativeAnimated.Value(0.74),
    ).current;
    const introSecondaryCardsOpacity = useRef(
        new NativeAnimated.Value(bandi.length <= 1 ? 1 : 0),
    ).current;
    const introPopGlowOpacity = useRef(
        new NativeAnimated.Value(0),
    ).current;
    const introPopGlowScale = useRef(
        new NativeAnimated.Value(0.88),
    ).current;
    const introControlsOpacity = useRef(
        new NativeAnimated.Value(0),
    ).current;

    const reviewExit = useRef(
        new NativeAnimated.Value(completed ? 1 : 0),
    ).current;
    const completionOpacity = useRef(
        new NativeAnimated.Value(completed ? 1 : 0),
    ).current;
    const completionScale = useRef(
        new NativeAnimated.Value(completed ? 1 : 0.94),
    ).current;
    const completionY = useRef(
        new NativeAnimated.Value(completed ? 0 : 16),
    ).current;

    const cardWidth = Math.min(
        326,
        Math.max(292, width - 88),
    );

    const cardHeight = Math.min(
        344,
        Math.max(326, height * 0.38),
    );

    const cardStageHeight = cardHeight + 36;
    const cardGap = 48;
    const snapInterval = cardWidth + cardGap;

    const cardStageTop = Math.round(
        height / 2 - cardStageHeight / 2,
    );

    const total = session.length;

    const sidePadding = Math.max(
        0,
        (width - cardWidth) / 2,
    );

    /*
     * Freccia completamente FUORI dal bando.
     */
    const swipeHintRight = Math.max(
        4,
        sidePadding - 32,
    );

    const newBandiLabel =
        total === 1
            ? '1 nuovo bando'
            : `${total} nuovi bandi`;

    const liveProgressWidth =
        total <= 1
            ? PROGRESS_WIDTH
            : scrollX.interpolate({
                  inputRange: [
                      0,
                      (total - 1) *
                          snapInterval,
                  ],
                  outputRange: [
                      PROGRESS_WIDTH /
                          total,
                      PROGRESS_WIDTH,
                  ],
                  extrapolate:
                      'clamp',
              });

    const pulseY =
        pulse.interpolate({
            inputRange: [
                0,
                1,
            ],
            outputRange: [
                0.5,
                -1.65,
            ],
        });

    const auraScale =
        pulse.interpolate({
            inputRange: [
                0,
                1,
            ],
            outputRange: [
                0.997,
                1.024,
            ],
        });

    const auraOpacity =
        pulse.interpolate({
            inputRange: [
                0,
                1,
            ],
            outputRange: [
                0.026,
                0.11,
            ],
        });

    const reviewOpacity =
        reviewExit.interpolate({
            inputRange: [
                0,
                0.72,
                1,
            ],
            outputRange: [
                1,
                0.28,
                0,
            ],
        });

    const reviewY =
        reviewExit.interpolate({
            inputRange: [
                0,
                1,
            ],
            outputRange: [
                0,
                -10,
            ],
        });

    function markReviewedOnce(
        bando: Bando | undefined,
    ) {
        if (
            !bando ||
            reviewedIdsRef.current.has(
                bando.id,
            )
        ) {
            return;
        }

        reviewedIdsRef.current.add(
            bando.id,
        );

        onReviewed(
            bando,
        );
    }

    function startCompletionTransition() {
        if (
            finishing ||
            completed ||
            transitionLockedRef.current
        ) {
            return;
        }

        transitionLockedRef.current =
            true;

        setFinishing(
            true,
        );

        completionOpacity.setValue(
            0,
        );

        completionScale.setValue(
            0.94,
        );

        completionY.setValue(
            16,
        );

        NativeAnimated.parallel([
            NativeAnimated.timing(
                reviewExit,
                {
                    toValue:
                        1,

                    duration:
                        250,

                    easing:
                        Easing.out(
                            Easing.cubic,
                        ),

                    useNativeDriver:
                        true,
                },
            ),

            NativeAnimated.sequence([
                NativeAnimated.delay(
                    105,
                ),

                NativeAnimated.parallel([
                    NativeAnimated.timing(
                        completionOpacity,
                        {
                            toValue:
                                1,

                            duration:
                                330,

                            easing:
                                Easing.out(
                                    Easing.cubic,
                                ),

                            useNativeDriver:
                                true,
                        },
                    ),

                    NativeAnimated.spring(
                        completionScale,
                        {
                            toValue:
                                1,

                            damping:
                                18,

                            stiffness:
                                175,

                            mass:
                                0.8,

                            useNativeDriver:
                                true,
                        },
                    ),

                    NativeAnimated.spring(
                        completionY,
                        {
                            toValue:
                                0,

                            damping:
                                19,

                            stiffness:
                                170,

                            mass:
                                0.8,

                            useNativeDriver:
                                true,
                        },
                    ),
                ]),
            ]),
        ]).start(
            () => {
                setCompleted(
                    true,
                );

                setFinishing(
                    false,
                );
            },
        );
    }

    /*
     * INTRO
     */
    useEffect(
        () => {
            if (
                !introFinished ||
                entrancePlayedRef.current ||
                completed
            ) {
                return;
            }

            entrancePlayedRef.current =
                true;

            setEntranceReady(
                false,
            );

            setShowCards(
                false,
            );

            introTitleY.setValue(
                introTitleOffset,
            );

            introTitleOpacity.setValue(
                0,
            );

            introBrandOpacity.setValue(
                0,
            );

            introMetaOpacity.setValue(
                0,
            );

            introMetaY.setValue(
                5,
            );

            introFirstCardScale.setValue(
                0.74,
            );

            introSecondaryCardsOpacity.setValue(
                total <= 1
                    ? 1
                    : 0,
            );

            introPopGlowOpacity.setValue(
                0,
            );

            introPopGlowScale.setValue(
                0.88,
            );

            introControlsOpacity.setValue(
                0,
            );

            NativeAnimated.sequence([
                NativeAnimated.timing(
                    introTitleOpacity,
                    {
                        toValue:
                            1,

                        duration:
                            320,

                        easing:
                            Easing.out(
                                Easing.cubic,
                            ),

                        useNativeDriver:
                            true,
                    },
                ),

                NativeAnimated.delay(
                    830,
                ),

                NativeAnimated.timing(
                    introTitleY,
                    {
                        toValue:
                            0,

                        duration:
                            1150,

                        easing:
                            Easing.bezier(
                                0.16,
                                1,
                                0.3,
                                1,
                            ),

                        useNativeDriver:
                            true,
                    },
                ),
            ]).start();

            const brandTimer =
                setTimeout(
                    () => {
                        NativeAnimated.timing(
                            introBrandOpacity,
                            {
                                toValue:
                                    1,

                                duration:
                                    410,

                                easing:
                                    Easing.out(
                                        Easing.cubic,
                                    ),

                                useNativeDriver:
                                    true,
                            },
                        ).start();
                    },
                    1950,
                );

            const metaTimer =
                setTimeout(
                    () => {
                        NativeAnimated.parallel([
                            NativeAnimated.timing(
                                introMetaOpacity,
                                {
                                    toValue:
                                        1,

                                    duration:
                                        330,

                                    easing:
                                        Easing.out(
                                            Easing.cubic,
                                        ),

                                    useNativeDriver:
                                        true,
                                },
                            ),

                            NativeAnimated.timing(
                                introMetaY,
                                {
                                    toValue:
                                        0,

                                    duration:
                                        420,

                                    easing:
                                        Easing.out(
                                            Easing.cubic,
                                        ),

                                    useNativeDriver:
                                        true,
                                },
                            ),
                        ]).start();
                    },
                    2280,
                );

            const cardTimer =
                setTimeout(
                    () => {
                        introFirstCardScale.setValue(
                            0.74,
                        );

                        introSecondaryCardsOpacity.setValue(
                            total <=
                            1
                                ? 1
                                : 0,
                        );

                        introPopGlowOpacity.setValue(
                            0,
                        );

                        introPopGlowScale.setValue(
                            0.88,
                        );

                        setShowCards(
                            true,
                        );

                        /*
                         * Il primo è visibile.
                         * Da questo momento è già visto.
                         */
                        markReviewedOnce(
                            session[
                                0
                            ],
                        );

                        requestAnimationFrame(
                            () => {
                                NativeAnimated.parallel([
                                    NativeAnimated.sequence([
                                        NativeAnimated.timing(
                                            introFirstCardScale,
                                            {
                                                toValue:
                                                    1.045,

                                                duration:
                                                    260,

                                                easing:
                                                    Easing.out(
                                                        Easing.cubic,
                                                    ),

                                                useNativeDriver:
                                                    true,
                                            },
                                        ),

                                        NativeAnimated.spring(
                                            introFirstCardScale,
                                            {
                                                toValue:
                                                    1,

                                                damping:
                                                    15,

                                                stiffness:
                                                    250,

                                                mass:
                                                    0.68,

                                                restDisplacementThreshold:
                                                    0.001,

                                                restSpeedThreshold:
                                                    0.001,

                                                useNativeDriver:
                                                    true,
                                            },
                                        ),
                                    ]),

                                    NativeAnimated.sequence([
                                        NativeAnimated.timing(
                                            introPopGlowOpacity,
                                            {
                                                toValue:
                                                    0.2,

                                                duration:
                                                    110,

                                                easing:
                                                    Easing.out(
                                                        Easing.cubic,
                                                    ),

                                                useNativeDriver:
                                                    true,
                                            },
                                        ),

                                        NativeAnimated.timing(
                                            introPopGlowOpacity,
                                            {
                                                toValue:
                                                    0,

                                                duration:
                                                    390,

                                                easing:
                                                    Easing.out(
                                                        Easing.cubic,
                                                    ),

                                                useNativeDriver:
                                                    true,
                                            },
                                        ),
                                    ]),

                                    NativeAnimated.timing(
                                        introPopGlowScale,
                                        {
                                            toValue:
                                                1.08,

                                            duration:
                                                480,

                                            easing:
                                                Easing.out(
                                                    Easing.cubic,
                                                ),

                                            useNativeDriver:
                                                true,
                                        },
                                    ),
                                ]).start();
                            },
                        );
                    },
                    2440,
                );

            const secondaryCardsTimer =
                setTimeout(
                    () => {
                        if (
                            total <=
                            1
                        ) {
                            return;
                        }

                        NativeAnimated.timing(
                            introSecondaryCardsOpacity,
                            {
                                toValue:
                                    1,

                                duration:
                                    380,

                                easing:
                                    Easing.out(
                                        Easing.cubic,
                                    ),

                                useNativeDriver:
                                    true,
                            },
                        ).start();
                    },
                    2840,
                );

            const controlsTimer =
                setTimeout(
                    () => {
                        NativeAnimated.timing(
                            introControlsOpacity,
                            {
                                toValue:
                                    1,

                                duration:
                                    340,

                                easing:
                                    Easing.out(
                                        Easing.cubic,
                                    ),

                                useNativeDriver:
                                    true,
                            },
                        ).start(
                            ({
                                finished,
                            }) => {
                                if (
                                    finished
                                ) {
                                    setEntranceReady(
                                        true,
                                    );
                                }
                            },
                        );
                    },
                    2920,
                );

            entranceTimersRef.current = [
                brandTimer,
                metaTimer,
                cardTimer,
                secondaryCardsTimer,
                controlsTimer,
            ];

            return () => {
                entranceTimersRef.current.forEach(
                    (
                        timer,
                    ) => {
                        clearTimeout(
                            timer,
                        );
                    },
                );

                entranceTimersRef.current =
                    [];
            };
        },
        [
            completed,
            introBrandOpacity,
            introControlsOpacity,
            introFinished,
            introFirstCardScale,
            introMetaOpacity,
            introMetaY,
            introPopGlowOpacity,
            introPopGlowScale,
            introSecondaryCardsOpacity,
            introTitleOffset,
            introTitleOpacity,
            introTitleY,
            session,
            total,
        ],
    );

    /*
     * PULSAZIONE
     */
    useEffect(
        () => {
            const loop =
                NativeAnimated.loop(
                    NativeAnimated.sequence([
                        NativeAnimated.timing(
                            pulse,
                            {
                                toValue:
                                    1,

                                duration:
                                    1050,

                                easing:
                                    Easing.inOut(
                                        Easing.cubic,
                                    ),

                                useNativeDriver:
                                    true,
                            },
                        ),

                        NativeAnimated.timing(
                            pulse,
                            {
                                toValue:
                                    0,

                                duration:
                                    1050,

                                easing:
                                    Easing.inOut(
                                        Easing.cubic,
                                    ),

                                useNativeDriver:
                                    true,
                            },
                        ),
                    ]),
                );

            loop.start();

            return () => {
                loop.stop();
            };
        },
        [
            pulse,
        ],
    );

    /*
     * FRECCIA →
     *
     * Entra con fade + piccolo movimento verticale.
     * Poi fa avanti/indietro rapidamente.
     */
    useEffect(
        () => {
            if (
                !entranceReady ||
                finishing ||
                completed
            ) {
                hintEntranceOpacity.setValue(
                    0,
                );

                hintEntranceY.setValue(
                    4,
                );

                hintX.setValue(
                    0,
                );

                return;
            }

            const entrance =
                NativeAnimated.parallel([
                    NativeAnimated.timing(
                        hintEntranceOpacity,
                        {
                            toValue:
                                1,

                            duration:
                                230,

                            easing:
                                Easing.out(
                                    Easing.cubic,
                                ),

                            useNativeDriver:
                                true,
                        },
                    ),

                    NativeAnimated.timing(
                        hintEntranceY,
                        {
                            toValue:
                                0,

                            duration:
                                280,

                            easing:
                                Easing.out(
                                    Easing.cubic,
                                ),

                            useNativeDriver:
                                true,
                        },
                    ),
                ]);

            const loop =
                NativeAnimated.loop(
                    NativeAnimated.sequence([
                        NativeAnimated.delay(
                            360,
                        ),

                        NativeAnimated.timing(
                            hintX,
                            {
                                toValue:
                                    7,

                                duration:
                                    220,

                                easing:
                                    Easing.inOut(
                                        Easing.quad,
                                    ),

                                useNativeDriver:
                                    true,
                            },
                        ),

                        NativeAnimated.timing(
                            hintX,
                            {
                                toValue:
                                    0,

                                duration:
                                    250,

                                easing:
                                    Easing.inOut(
                                        Easing.quad,
                                    ),

                                useNativeDriver:
                                    true,
                            },
                        ),

                        NativeAnimated.delay(
                            430,
                        ),
                    ]),
                );

            entrance.start(
                ({
                    finished,
                }) => {
                    if (
                        finished
                    ) {
                        loop.start();
                    }
                },
            );

            return () => {
                entrance.stop();
                loop.stop();
            };
        },
        [
            completed,
            entranceReady,
            finishing,
            hintEntranceOpacity,
            hintEntranceY,
            hintX,
        ],
    );

    function handleScrollProgress(
        offsetX: number,
    ) {
        if (
            finishing ||
            completed ||
            transitionLockedRef.current ||
            total <= 0
        ) {
            return;
        }

        const progress =
            Math.max(
                0,
                offsetX /
                    snapInterval,
            );

        /*
         * Un bando viene considerato visto appena l'utente ha
         * realmente iniziato a superarlo, senza richiedere che
         * la FlatList si fermi perfettamente al centro della card.
         *
         * Con soglia 0.28, dopo il 28% del tragitto verso la
         * card successiva quella card è già considerata attraversata.
         * Un flick veloce può quindi segnare correttamente anche le
         * card oltrepassate durante l'inerzia.
         */
        const furthestPassedIndex =
            Math.min(
                total - 1,
                Math.max(
                    0,
                    Math.floor(
                        progress +
                            (
                                1 -
                                REVIEW_PASS_THRESHOLD
                            ),
                    ),
                ),
            );

        for (
            let index = 1;
            index <=
            furthestPassedIndex;
            index += 1
        ) {
            markReviewedOnce(
                session[index],
            );
        }

        /*
         * La pagina finale non dipende più da onMomentumScrollEnd.
         * Per la schermata finale chiediamo volutamente un gesto più
         * deciso rispetto alla semplice marcatura di un bando come visto.
         * Questo elimina il caso in cui il footer bianco rimaneva
         * visibile perché currentIndexRef era rimasto indietro di un
         * evento durante il primo ingresso o durante swipe molto rapidi.
         */
        const completionThreshold =
            (
                total - 1 +
                COMPLETION_PASS_THRESHOLD
            ) *
            snapInterval;

        if (
            offsetX >=
            completionThreshold
        ) {
            markReviewedOnce(
                session[
                    total - 1
                ],
            );

            startCompletionTransition();
        }
    }

    /*
     * Lo snapping è lasciato a React Native.
     *
     * La versione precedente chiamava scrollToOffset()
     * dentro onScrollEndDrag mentre la FlatList stava ancora
     * iniziando la propria inerzia. Le due animazioni si
     * combattevano e la card poteva fermarsi a metà.
     *
     * Con snapToInterval + disableIntervalMomentum la lista
     * fa un solo snap per gesto senza interventi programmatici
     * durante il trascinamento.
     */
    function handleScrollEndDrag(
        event:
            NativeSyntheticEvent<
                NativeScrollEvent
            >,
    ) {
        handleScrollProgress(
            event.nativeEvent
                .contentOffset.x,
        );
    }

    function handleMomentumEnd(
        event:
            NativeSyntheticEvent<
                NativeScrollEvent
            >,
    ) {
        if (
            finishing ||
            completed ||
            transitionLockedRef.current
        ) {
            return;
        }

        const rawIndex =
            Math.round(
                event.nativeEvent
                    .contentOffset.x /
                    snapInterval,
            );

        const nextIndex =
            Math.max(
                0,
                Math.min(
                    total,
                    rawIndex,
                ),
            );

        const previousIndex =
            currentIndexRef.current;

        if (
            nextIndex ===
            total
        ) {
            markReviewedOnce(
                session[
                    total - 1
                ],
            );

            startCompletionTransition();

            return;
        }

        if (
            nextIndex ===
            previousIndex
        ) {
            return;
        }

        /*
         * disableIntervalMomentum impedisce normalmente
         * di saltare più card con un flick molto forte.
         * Qui manteniamo comunque lo stato coerente con
         * la card sulla quale la lista è realmente atterrata.
         */
        currentIndexRef.current =
            nextIndex;

        /*
         * Appena una card diventa quella selezionata è vista.
         * Non esiste alcun tempo minimo di permanenza.
         */
        markReviewedOnce(
            session[
                nextIndex
            ],
        );
    }

    function renderBando({
        item,
        index,
    }: {
        item: Bando;
        index: number;
    }) {
        const center =
            index *
            snapInterval;

        const inputRange = [
            center -
                snapInterval,
            center,
            center +
                snapInterval,
        ];

        const swipeY =
            scrollX.interpolate({
                inputRange,

                outputRange: [
                    2,
                    0,
                    2,
                ],

                extrapolate:
                    'clamp',
            });

        const swipeOpacity =
            scrollX.interpolate({
                inputRange,

                outputRange: [
                    0.86,
                    1,
                    0.86,
                ],

                extrapolate:
                    'clamp',
            });

        return (
            <NativeAnimated.View
                style={[
                    styles.cardStage,

                    {
                        width:
                            cardWidth,

                        height:
                            cardStageHeight,

                        opacity:
                            swipeOpacity,

                        transform: [
                            {
                                translateY:
                                    swipeY,
                            },
                        ],
                    },
                ]}
            >
                <NativeAnimated.View
                    style={[
                        styles.cardVisual,

                        index === 0
                            ? {
                                  transform: [
                                      {
                                          scale:
                                              introFirstCardScale,
                                      },
                                  ],
                              }
                            : {
                                  opacity:
                                      introSecondaryCardsOpacity,
                              },
                    ]}
                >
                    {index ===
                    0 ? (
                        <NativeAnimated.View
                            pointerEvents="none"
                            style={[
                                styles.introPopHalo,

                                {
                                    opacity:
                                        introPopGlowOpacity,

                                    transform: [
                                        {
                                            scale:
                                                introPopGlowScale,
                                        },
                                    ],
                                },
                            ]}
                        />
                    ) : null}

                    <NativeAnimated.View
                        pointerEvents="none"
                        style={[
                            styles.pulseAura,

                            {
                                opacity:
                                    auraOpacity,

                                transform: [
                                    {
                                        scale:
                                            auraScale,
                                    },
                                ],
                            },
                        ]}
                    />

                    <NativeAnimated.View
                        style={[
                            styles.cardShell,

                            {
                                height:
                                    cardHeight,

                                transform: [
                                    {
                                        translateY:
                                            pulseY,
                                    },
                                ],
                            },
                        ]}
                    >
                        <ReviewBandoCard
                            bando={
                                item
                            }
                            saved={
                                savedIds.has(
                                    item.id,
                                )
                            }
                            cardHeight={
                                cardHeight
                            }
                            hasNext={
                                index <
                                total - 1
                            }
                            onToggleSaved={
                                onToggleSaved
                            }
                            onOpen={
                                onOpenBando
                            }
                        />
                    </NativeAnimated.View>
                </NativeAnimated.View>
            </NativeAnimated.View>
        );
    }

    return (
        <Reanimated.View
            entering={
                FadeIn.duration(
                    240,
                )
            }
            exiting={
                FadeOut.duration(
                    200,
                )
            }
            style={
                styles.overlay
            }
        >
            <LinearGradient
                colors={[
                    '#FFFFFF',
                    '#FAFBFD',
                    '#F3F6FA',
                ]}
                locations={[
                    0,
                    0.56,
                    1,
                ]}
                style={
                    StyleSheet.absoluteFill
                }
            />

            <SafeAreaView
                pointerEvents="box-none"
                style={
                    styles.chrome
                }
                edges={[
                    'top',
                    'bottom',
                ]}
            >
                <NativeAnimated.View
                    pointerEvents="box-none"
                    style={[
                        styles.chromeContent,

                        {
                            opacity:
                                reviewOpacity,

                            transform: [
                                {
                                    translateY:
                                        reviewY,
                                },
                            ],
                        },
                    ]}
                >
                    <View
                        pointerEvents="box-none"
                        style={
                            styles.headerArea
                        }
                    >
                        <NativeAnimated.View
                            pointerEvents="none"
                            style={[
                                styles.brand,

                                {
                                    opacity:
                                        introBrandOpacity,
                                },
                            ]}
                        >
                            <ConfindustriaLogo
                                tone="aidit"
                                style={
                                    styles.brandLogo
                                }
                            />

                            <Text
                                style={
                                    styles.brandText
                                }
                            >
                                CONFINDUSTRIA
                            </Text>
                        </NativeAnimated.View>

                        <View
                            style={
                                styles.heading
                            }
                        >
                            <NativeAnimated.View
                                pointerEvents="none"
                                style={{
                                    opacity:
                                        introTitleOpacity,

                                    transform: [
                                        {
                                            translateY:
                                                introTitleY,
                                        },
                                    ],
                                }}
                            >
                                <Text
                                    style={
                                        styles.headingTitle
                                    }
                                >
                                    Nuovi bandi per{'\n'}la tua azienda!
                                </Text>
                            </NativeAnimated.View>

                            <NativeAnimated.View
                                pointerEvents="none"
                                style={[
                                    styles.headingMeta,

                                    {
                                        opacity:
                                            introMetaOpacity,

                                        transform: [
                                            {
                                                translateY:
                                                    introMetaY,
                                            },
                                        ],
                                    },
                                ]}
                            >
                                <Text
                                    style={
                                        styles.bandiCount
                                    }
                                >
                                    {newBandiLabel}
                                </Text>

                                <View
                                    style={
                                        styles.progressTrack
                                    }
                                >
                                    <NativeAnimated.View
                                        style={[
                                            styles.progressFill,

                                            {
                                                width:
                                                    liveProgressWidth,
                                            },
                                        ]}
                                    />
                                </View>

                                <Text
                                    style={
                                        styles.headingSubtitle
                                    }
                                >
                                    Scorri per vederli tutti.
                                </Text>
                            </NativeAnimated.View>
                        </View>
                    </View>

                    <NativeAnimated.View
                        pointerEvents={
                            entranceReady
                                ? 'box-none'
                                : 'none'
                        }
                        style={[
                            styles.backArea,

                            {
                                opacity:
                                    introControlsOpacity,
                            },
                        ]}
                    >
                        <Pressable
                            onPress={
                                onBackHome
                            }
                            style={({
                                pressed,
                            }) => [
                                styles.backButton,

                                pressed &&
                                    styles.backButtonPressed,
                            ]}
                        >
                            <Text
                                style={
                                    styles.backButtonText
                                }
                            >
                                Torna alla home
                            </Text>
                        </Pressable>
                    </NativeAnimated.View>
                </NativeAnimated.View>
            </SafeAreaView>

            {!completed &&
            showCards ? (
                <NativeAnimated.View
                    style={[
                        styles.carouselArea,

                        {
                            top:
                                cardStageTop,

                            height:
                                cardStageHeight,

                            opacity:
                                reviewOpacity,

                            transform: [
                                {
                                    translateY:
                                        reviewY,
                                },
                            ],
                        },
                    ]}
                >
                    <View
                        pointerEvents={
                            entranceReady &&
                            !finishing
                                ? 'auto'
                                : 'none'
                        }
                        style={
                            styles.carouselReveal
                        }
                    >
                        <FlatList
                            ref={
                                listRef
                            }
                            data={
                                session
                            }
                            horizontal
                            bounces={
                                false
                            }
                            overScrollMode="never"
                            showsHorizontalScrollIndicator={
                                false
                            }
                            removeClippedSubviews={
                                false
                            }
                            decelerationRate="fast"
                            snapToInterval={
                                snapInterval
                            }
                            snapToAlignment="start"
                            disableIntervalMomentum
                            directionalLockEnabled
                            keyExtractor={(
                                item,
                            ) =>
                                String(
                                    item.id,
                                )
                            }
                            style={
                                styles.pager
                            }
                            contentContainerStyle={[
                                styles.pagerContent,

                                {
                                    paddingLeft:
                                        sidePadding,

                                    paddingRight:
                                        sidePadding,
                                },
                            ]}
                            ItemSeparatorComponent={() => (
                                <View
                                    style={{
                                        width:
                                            cardGap,
                                    }}
                                />
                            )}
                            getItemLayout={(
                                _,
                                index,
                            ) => ({
                                length:
                                    snapInterval,

                                offset:
                                    snapInterval *
                                    index,

                                index,
                            })}
                            onScroll={(
                                event,
                            ) => {
                                const offsetX =
                                    event.nativeEvent
                                        .contentOffset.x;

                                scrollX.setValue(
                                    offsetX,
                                );

                                handleScrollProgress(
                                    offsetX,
                                );
                            }}
                            scrollEventThrottle={
                                16
                            }
                            onScrollEndDrag={
                                handleScrollEndDrag
                            }
                            onMomentumScrollEnd={
                                handleMomentumEnd
                            }
                            renderItem={
                                renderBando
                            }
                            ListFooterComponent={
                                total >
                                0 ? (
                                    <View
                                        style={{
                                            width:
                                                snapInterval,

                                            height:
                                                cardStageHeight,
                                        }}
                                    />
                                ) : null
                            }
                        />

                        {entranceReady &&
                        !finishing ? (
                            <NativeAnimated.View
                                pointerEvents="none"
                                style={[
                                    styles.swipeHint,

                                    {
                                        right:
                                            swipeHintRight,

                                        opacity:
                                            hintEntranceOpacity,

                                        transform: [
                                            {
                                                translateX:
                                                    hintX,
                                            },

                                            {
                                                translateY:
                                                    hintEntranceY,
                                            },
                                        ],
                                    },
                                ]}
                            >
                                <SymbolView
                                    name={{
                                        ios:
                                            'arrow.right',

                                        android:
                                            'arrow_forward',

                                        web:
                                            'arrow_forward',
                                    }}
                                    tintColor="#111111"
                                    size={
                                        18
                                    }
                                />
                            </NativeAnimated.View>
                        ) : null}
                    </View>
                </NativeAnimated.View>
            ) : null}

            {finishing ||
            completed ? (
                <NativeAnimated.View
                    pointerEvents={
                        completed
                            ? 'auto'
                            : 'none'
                    }
                    style={[
                        styles.completion,

                        {
                            opacity:
                                completionOpacity,

                            transform: [
                                {
                                    scale:
                                        completionScale,
                                },

                                {
                                    translateY:
                                        completionY,
                                },
                            ],
                        },
                    ]}
                >
                    <ReviewCompletionPage
                        onContinue={
                            onFinished
                        }
                    />
                </NativeAnimated.View>
            ) : null}
        </Reanimated.View>
    );
}

const styles =
    StyleSheet.create({
        backArea: {
            alignItems:
                'center',

            justifyContent:
                'flex-end',

            paddingBottom:
                7,
        },

        backButton: {
            minHeight:
                40,

            alignItems:
                'center',

            justifyContent:
                'center',

            paddingHorizontal:
                20,

            borderRadius:
                12,
        },

        backButtonPressed: {
            opacity:
                0.5,

            transform: [
                {
                    scale:
                        0.98,
                },
            ],
        },

        backButtonText: {
            color:
                '#72839A',

            fontSize:
                8.8,

            fontWeight:
                '800',
        },

        bandiCount: {
            color:
                ELECTRIC,

            fontSize:
                8.4,

            lineHeight:
                11,

            fontWeight:
                '900',

            textAlign:
                'center',

            letterSpacing:
                0.15,
        },

        brand: {
            minHeight:
                42,

            flexDirection:
                'row',

            alignItems:
                'center',

            justifyContent:
                'center',

            gap:
                7,

            paddingTop:
                7,
        },

        brandLogo: {
            width:
                22,

            height:
                22,
        },

        brandText: {
            color:
                CONFINDUSTRIA_BLUE,

            fontSize:
                8.2,

            fontWeight:
                '900',

            letterSpacing:
                1.75,
        },

        cardShell: {
            position:
                'absolute',

            left:
                0,

            right:
                0,

            top:
                18,

            zIndex:
                2,
        },

        cardStage: {
            position:
                'relative',

            overflow:
                'visible',

            justifyContent:
                'center',
        },

        cardVisual: {
            width:
                '100%',

            height:
                '100%',

            position:
                'relative',

            overflow:
                'visible',
        },

        carouselArea: {
            position:
                'absolute',

            left:
                0,

            right:
                0,

            zIndex:
                10,

            overflow:
                'visible',
        },

        carouselReveal: {
            flex:
                1,

            overflow:
                'visible',
        },

        chrome: {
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

            zIndex:
                20,
        },

        chromeContent: {
            flex:
                1,

            justifyContent:
                'space-between',
        },

        completion: {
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

            zIndex:
                40,

            alignItems:
                'center',

            justifyContent:
                'center',

            paddingHorizontal:
                28,
        },

        headerArea: {
            alignItems:
                'stretch',
        },

        heading: {
            alignItems:
                'center',

            paddingHorizontal:
                24,

            paddingTop:
                10,
        },

        headingMeta: {
            alignItems:
                'center',

            marginTop:
                11,
        },

        headingSubtitle: {
            marginTop:
                8,

            color:
                '#7488A4',

            fontSize:
                9.5,

            fontWeight:
                '700',

            textAlign:
                'center',
        },

        headingTitle: {
            color:
                CONFINDUSTRIA_BLUE,

            fontSize:
                30,

            lineHeight:
                33,

            fontWeight:
                '900',

            letterSpacing:
                -0.9,

            textAlign:
                'center',
        },

        introPopHalo: {
            position:
                'absolute',

            top:
                8,

            right:
                -10,

            bottom:
                8,

            left:
                -10,

            zIndex:
                0,

            borderRadius:
                34,

            backgroundColor:
                ELECTRIC,
        },

        overlay: {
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

            zIndex:
                500,

            elevation:
                500,

            overflow:
                'hidden',

            backgroundColor:
                '#F8FAFD',
        },

        pager: {
            overflow:
                'visible',
        },

        pagerContent: {
            alignItems:
                'center',
        },

        progressFill: {
            height:
                '100%',

            borderRadius:
                99,

            backgroundColor:
                ELECTRIC,
        },

        progressTrack: {
            width:
                PROGRESS_WIDTH,

            height:
                3,

            overflow:
                'hidden',

            marginTop:
                5,

            borderRadius:
                99,

            backgroundColor:
                '#DCE5EF',
        },

        pulseAura: {
            position:
                'absolute',

            top:
                11,

            right:
                -6,

            bottom:
                11,

            left:
                -6,

            zIndex:
                1,

            borderRadius:
                30,

            backgroundColor:
                ELECTRIC,
        },

        /*
         * Solo freccia.
         * Nessun riquadro.
         * Nessun bordo.
         * Nessuno sfondo.
         */
        swipeHint: {
            position:
                'absolute',

            top:
                '50%',

            width:
                22,

            height:
                32,

            marginTop:
                -16,

            alignItems:
                'center',

            justifyContent:
                'center',

            zIndex:
                30,
        },
    });