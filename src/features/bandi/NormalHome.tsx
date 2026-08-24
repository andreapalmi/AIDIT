import {
    memo,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import {
    LinearGradient,
} from "expo-linear-gradient";

import {
    SymbolView,
} from "expo-symbols";

import Animated, {
    cancelAnimation,
    Easing,
    FadeIn,
    FadeInDown,
    FadeOut,
    FadeOutUp,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withRepeat,
    withSequence,
    withTiming,
} from "react-native-reanimated";

import {
    ConfindustriaCardWatermark,
} from "@/components/branding/ConfindustriaCardWatermark";

import {
    ConfindustriaLogo,
} from "@/components/branding/ConfindustriaLogo";

import {
    Bando,
} from "@/data/demo-bandi";

import {
    ArchiveBandoRow,
} from "./ArchiveBandoRow";

import {
    FilterChip,
} from "./FilterChip";

import {
    ArchiveTab,
    CONFINDUSTRIA_BLUE,
    ELECTRIC,
    getMatchScore,
    getMatchSortScore,
    matchesSearch,
    MatchFilter,
    MUTED_BLUE,
    SortMode,
} from "./bandi-utils";

type HomeSection =
    | "recent"
    | "archive"
    | null;

const LIST_PAGE_SIZE = 20;
const LIST_PREFETCH_DISTANCE = 520;
const LIST_LOAD_THROTTLE_MS = 180;

const MemoizedArchiveBandoRow =
    memo(ArchiveBandoRow);

export function NormalHome({
    width,
    bandi,
    unseen,
    recentlyViewed,
    savedIds,
    onOpenBando,
    onToggleSaved,
    onOpenReview,
}: {
    width: number;
    bandi: Bando[];
    unseen: Bando[];
    recentlyViewed: Bando[];
    savedIds: Set<number>;

    onOpenBando:
        (bando: Bando) => void;

    onToggleSaved:
        (bandoId: number) => void;

    onOpenReview:
        () => void;
}) {
    const [
        openSection,
        setOpenSection,
    ] = useState<HomeSection>(null);

    const newOpportunityPulse =
        useSharedValue(1);

    const filtersPanelProgress =
        useSharedValue(0);

    const [
        tab,
        setTab,
    ] = useState<ArchiveTab>(
        "active",
    );

    const [
        query,
        setQuery,
    ] = useState("");

    const [
        filtersOpen,
        setFiltersOpen,
    ] = useState(false);

    const [
        matchFilter,
        setMatchFilter,
    ] = useState<MatchFilter>(
        "all",
    );

    const [
        sort,
        setSort,
    ] = useState<SortMode>(
        "relevance",
    );

    const [
        savedOnly,
        setSavedOnly,
    ] = useState(false);

    const [
        recentVisibleCount,
        setRecentVisibleCount,
    ] = useState(
        LIST_PAGE_SIZE,
    );

    const [
        archiveVisibleCount,
        setArchiveVisibleCount,
    ] = useState(
        LIST_PAGE_SIZE,
    );

    const scrollYRef =
        useRef(0);

    const lastProgressiveLoadAtRef =
        useRef(0);

    const scrollViewportHeightRef =
        useRef(0);

    const [
        scrollContentFloor,
        setScrollContentFloor,
    ] = useState(0);

    const horizontalPadding =
        width < 380
            ? 15
            : 18;

    const unseenIds =
        useMemo(
            () =>
                new Set(
                    unseen.map(
                        (bando) =>
                            bando.id,
                    ),
                ),
            [unseen],
        );

    const activeSeen =
        useMemo(
            () =>
                bandi.filter(
                    (bando) =>
                        bando.status ===
                            "active" &&
                        !unseenIds.has(
                            bando.id,
                        ),
                ),
            [
                bandi,
                unseenIds,
            ],
        );

    const expiredSeen =
        useMemo(
            () =>
                bandi.filter(
                    (bando) =>
                        bando.status ===
                        "expired",
                ),
            [bandi],
        );

    const archiveItems =
        useMemo(() => {
            const source =
                tab === "active"
                    ? activeSeen
                    : expiredSeen;

            let items =
                source.filter(
                    (bando) =>
                        matchesSearch(
                            bando,
                            query,
                        ),
                );

            if (savedOnly) {
                items =
                    items.filter(
                        (bando) =>
                            savedIds.has(
                                bando.id,
                            ),
                    );
            }

            items =
                items.filter(
                    (bando) => {
                        const score =
                            getMatchScore(
                                bando,
                            );

                        if (
                            matchFilter ===
                            "high"
                        ) {
                            return (
                                score !== null &&
                                score >= 90
                            );
                        }

                        if (
                            matchFilter ===
                            "medium"
                        ) {
                            return (
                                score !== null &&
                                score >= 80 &&
                                score < 90
                            );
                        }

                        if (
                            matchFilter ===
                            "possible"
                        ) {
                            return (
                                score === null ||
                                score < 80
                            );
                        }

                        return true;
                    },
                );

            if (
                sort === "relevance"
            ) {
                return [
                    ...items,
                ].sort(
                    (a, b) =>
                        getMatchSortScore(
                            b,
                        ) -
                        getMatchSortScore(
                            a,
                        ),
                );
            }

            if (
                sort ===
                "relevanceAsc"
            ) {
                return [
                    ...items,
                ].sort(
                    (a, b) =>
                        getMatchSortScore(
                            a,
                        ) -
                        getMatchSortScore(
                            b,
                        ),
                );
            }

            if (
                sort === "deadline"
            ) {
                return [
                    ...items,
                ].sort(
                    (a, b) =>
                        a.deadlineValue.localeCompare(
                            b.deadlineValue,
                        ),
                );
            }

            return [
                ...items,
            ].sort(
                (a, b) =>
                    b.id - a.id,
            );
        }, [
            activeSeen,
            expiredSeen,
            matchFilter,
            query,
            savedIds,
            savedOnly,
            sort,
            tab,
        ]);

    const visibleRecentlyViewed =
        useMemo(
            () =>
                recentlyViewed.slice(
                    0,
                    recentVisibleCount,
                ),
            [
                recentVisibleCount,
                recentlyViewed,
            ],
        );

    const visibleArchiveItems =
        useMemo(
            () =>
                archiveItems.slice(
                    0,
                    archiveVisibleCount,
                ),
            [
                archiveItems,
                archiveVisibleCount,
            ],
        );

    const hasMoreRecent =
        visibleRecentlyViewed.length <
        recentlyViewed.length;

    const hasMoreArchive =
        visibleArchiveItems.length <
        archiveItems.length;

    const hasNew =
        unseen.length > 0;

    const newLabel =
        unseen.length === 1
            ? "1 nuovo bando"
            : `${unseen.length} nuovi bandi`;

    const archiveCount =
        activeSeen.length +
        expiredSeen.length;

    const activeFilterCount =
        Number(
            matchFilter !== "all",
        ) +
        Number(
            sort !== "relevance",
        ) +
        Number(savedOnly);

    function toggleSection(
        section:
            Exclude<
                HomeSection,
                null
            >,
    ) {
        const nextSection =
            openSection === section
                ? null
                : section;

        if (
            nextSection !== "archive"
        ) {
            setScrollContentFloor(0);
        }

        if (
            nextSection === "recent"
        ) {
            setRecentVisibleCount(
                LIST_PAGE_SIZE,
            );
        }

        if (
            nextSection === "archive"
        ) {
            setArchiveVisibleCount(
                LIST_PAGE_SIZE,
            );
        }

        setOpenSection(
            nextSection,
        );
    }

    function selectArchiveTab(
        nextTab: ArchiveTab,
    ) {
        if (nextTab === tab) {
            return;
        }

        /*
         * Quando la nuova scheda contiene molti meno elementi, iOS riduce
         * immediatamente l'altezza della ScrollView e forza l'offset verso
         * l'alto. Manteniamo temporaneamente l'altezza minima necessaria a
         * conservare esattamente la posizione visibile durante il cambio.
         */
        const minimumContentHeight =
            Math.ceil(
                scrollYRef.current +
                    scrollViewportHeightRef.current +
                    2,
            );

        if (
            minimumContentHeight > 2
        ) {
            setScrollContentFloor(
                minimumContentHeight,
            );
        }

        setTab(nextTab);
    }

    useEffect(() => {
        setArchiveVisibleCount(
            LIST_PAGE_SIZE,
        );
    }, [
        matchFilter,
        query,
        savedOnly,
        sort,
        tab,
    ]);

    useEffect(() => {
        cancelAnimation(
            newOpportunityPulse,
        );

        newOpportunityPulse.value = 1;

        if (!hasNew) {
            return;
        }

        /*
         * Richiamo leggero all'azione, non un lampeggio:
         * la card respira appena e poi resta ferma prima
         * del ciclo successivo.
         */
        newOpportunityPulse.value =
            withRepeat(
                withSequence(
                    withDelay(
                        1350,
                        withTiming(
                            1.018,
                            {
                                duration:
                                    300,

                                easing:
                                    Easing.out(
                                        Easing.cubic,
                                    ),
                            },
                        ),
                    ),

                    withTiming(
                        1,
                        {
                            duration:
                                520,

                            easing:
                                Easing.out(
                                    Easing.cubic,
                                ),
                        },
                    ),
                ),
                -1,
                false,
            );

        return () => {
            cancelAnimation(
                newOpportunityPulse,
            );
        };
    }, [
        hasNew,
        newOpportunityPulse,
    ]);

    const newOpportunityPulseStyle =
        useAnimatedStyle(() => ({
            transform: [
                {
                    scale:
                        newOpportunityPulse.value,
                },
            ],
        }));

    useEffect(() => {
        filtersPanelProgress.value =
            withTiming(
                filtersOpen
                    ? 1
                    : 0,
                {
                    duration:
                        filtersOpen
                            ? 260
                            : 300,

                    easing:
                        Easing.bezier(
                            0.22,
                            1,
                            0.36,
                            1,
                        ),
                },
            );
    }, [
        filtersOpen,
        filtersPanelProgress,
    ]);

    const filtersPanelAnimatedStyle =
        useAnimatedStyle(() => {
            const progress =
                filtersPanelProgress.value;

            return {
                maxHeight:
                    460 * progress,

                marginTop:
                    8 * progress,

                opacity:
                    progress,

                transform: [
                    {
                        translateY:
                            -6 *
                            (
                                1 -
                                progress
                            ),
                    },
                ],
            };
        });

    function resetFilters() {
        setMatchFilter("all");
        setSort("relevance");
        setSavedOnly(false);
    }

    return (
        <ScrollView
            showsVerticalScrollIndicator={
                false
            }
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
            onLayout={(event) => {
                scrollViewportHeightRef.current =
                    event.nativeEvent.layout.height;
            }}
            onScroll={(event) => {
                const {
                    contentOffset,
                    contentSize,
                    layoutMeasurement,
                } = event.nativeEvent;

                scrollYRef.current =
                    contentOffset.y;

                const distanceFromBottom =
                    contentSize.height -
                    (
                        contentOffset.y +
                        layoutMeasurement.height
                    );

                if (
                    distanceFromBottom >
                    LIST_PREFETCH_DISTANCE
                ) {
                    return;
                }

                const now = Date.now();

                if (
                    now -
                        lastProgressiveLoadAtRef.current <
                    LIST_LOAD_THROTTLE_MS
                ) {
                    return;
                }

                if (
                    openSection ===
                        "recent" &&
                    hasMoreRecent
                ) {
                    lastProgressiveLoadAtRef.current =
                        now;

                    setRecentVisibleCount(
                        (current) =>
                            Math.min(
                                current +
                                    LIST_PAGE_SIZE,

                                recentlyViewed.length,
                            ),
                    );

                    return;
                }

                if (
                    openSection ===
                        "archive" &&
                    hasMoreArchive
                ) {
                    lastProgressiveLoadAtRef.current =
                        now;

                    setArchiveVisibleCount(
                        (current) =>
                            Math.min(
                                current +
                                    LIST_PAGE_SIZE,

                                archiveItems.length,
                            ),
                    );
                }
            }}
            contentContainerStyle={[
                styles.content,

                {
                    paddingHorizontal:
                        horizontalPadding,
                },

                scrollContentFloor >
                    0 && {
                    minHeight:
                        scrollContentFloor,
                },
            ]}
        >
            <View
                style={
                    styles.homeHero
                }
            >
                <View
                    pointerEvents="none"
                    style={
                        styles.heroAmbient
                    }
                >
                    <ConfindustriaCardWatermark
                        seed={7319}
                        variant="home"
                    />
                </View>

                <Animated.View
                    entering={
                        FadeInDown
                            .duration(
                                430,
                            )
                            .delay(105)
                            .easing(
                                Easing.bezier(
                                    0.22,
                                    1,
                                    0.36,
                                    1,
                                ),
                            )
                    }
                    style={
                        styles.heroMessageWrap
                    }
                >
                    {hasNew ? (
                        <Animated.View
                            style={[
                                styles.newOpportunityPulseWrap,
                                newOpportunityPulseStyle,
                            ]}
                        >
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Apri ${newLabel}`}
                                onPress={
                                    onOpenReview
                                }
                                style={({
                                    pressed,
                                }) => [
                                    styles.newOpportunityCard,

                                    pressed &&
                                        styles.cardPressed,
                                ]}
                            >
                                <LinearGradient
                                    colors={[
                                        "#143A8D",
                                        "#0A67EF",
                                    ]}
                                    start={{
                                        x: 0,
                                        y: 0,
                                    }}
                                    end={{
                                        x: 1,
                                        y: 1,
                                    }}
                                    style={
                                        StyleSheet.absoluteFill
                                    }
                                />

                                <View
                                    pointerEvents="none"
                                    style={
                                        styles.newGlow
                                    }
                                />

                                <View
                                    style={
                                        styles.newBrandTile
                                    }
                                >
                                    <ConfindustriaLogo
                                        tone="standard"
                                        style={
                                            styles.newBrandLogo
                                        }
                                    />
                                </View>

                                <View
                                    style={
                                        styles.newCopy
                                    }
                                >
                                    <Text
                                        style={
                                            styles.newTitle
                                        }
                                    >
                                        {newLabel}
                                    </Text>

                                    <Text
                                        style={
                                            styles.newSubtitle
                                        }
                                    >
                                        Apri le nuove opportunità
                                    </Text>
                                </View>

                                <SymbolView
                                    name={{
                                        ios:
                                            "arrow.right",

                                        android:
                                            "arrow_forward",

                                        web:
                                            "arrow_forward",
                                    }}
                                    tintColor="#FFFFFF"
                                    size={18}
                                />
                            </Pressable>
                        </Animated.View>
                    ) : (
                        <View
                            style={
                                styles.emptyHero
                            }
                        >
                            <View
                                style={
                                    styles.clearIcon
                                }
                            >
                                <SymbolView
                                    name={{
                                        ios:
                                            "checkmark",

                                        android:
                                            "check",

                                        web:
                                            "check",
                                    }}
                                    tintColor={
                                        ELECTRIC
                                    }
                                    size={17}
                                />
                            </View>

                            <Text
                                style={
                                    styles.emptyHeroTitle
                                }
                            >
                                Nessun nuovo bando al momento.
                            </Text>

                            <Text
                                style={
                                    styles.emptyHeroSubtitle
                                }
                            >
                                Puoi rivedere quelli dell’ultima settimana o consultare l’archivio completo.
                            </Text>
                        </View>
                    )}
                </Animated.View>

                <Animated.View
                    entering={
                        FadeInDown
                            .duration(
                                440,
                            )
                            .delay(245)
                            .easing(
                                Easing.bezier(
                                    0.22,
                                    1,
                                    0.36,
                                    1,
                                ),
                            )
                    }
                    style={
                        styles.shortcuts
                    }
                >
                    <Pressable
                        onPress={() =>
                            toggleSection(
                                "recent",
                            )
                        }
                        style={({
                            pressed,
                        }) => [
                            styles.shortcut,
                            styles.recentShortcut,

                            openSection ===
                                "recent" &&
                                styles.recentShortcutActive,

                            pressed &&
                                styles.shortcutPressed,
                        ]}
                    >
                        <LinearGradient
                            colors={[
                                "#E5F5FA",
                                "#CFEAF4",
                            ]}
                            start={{
                                x: 0,
                                y: 0,
                            }}
                            end={{
                                x: 1,
                                y: 1,
                            }}
                            style={
                                StyleSheet.absoluteFill
                            }
                        />

                        <View
                            style={
                                styles.recentShortcutIcon
                            }
                        >
                            <SymbolView
                                name={{
                                    ios:
                                        "clock.fill",

                                    android:
                                        "history",

                                    web:
                                        "history",
                                }}
                                tintColor="#287FA2"
                                size={16}
                            />
                        </View>

                        <Text
                            style={
                                styles.shortcutTitle
                            }
                        >
                            Visti di recente
                        </Text>

                        <Text
                            style={[
                                styles.shortcutSubtitle,
                                styles.recentShortcutSubtitle,
                            ]}
                        >
                            Ultimi 7 giorni
                        </Text>

                        <View
                            style={
                                styles.shortcutFooter
                            }
                        >
                            <Text
                                style={
                                    styles.recentCount
                                }
                            >
                                {recentlyViewed.length}
                            </Text>

                            <SymbolView
                                name={{
                                    ios:
                                        openSection ===
                                        "recent"
                                            ? "chevron.up"
                                            : "chevron.down",

                                    android:
                                        openSection ===
                                        "recent"
                                            ? "expand_less"
                                            : "expand_more",

                                    web:
                                        openSection ===
                                        "recent"
                                            ? "expand_less"
                                            : "expand_more",
                                }}
                                tintColor="#287FA2"
                                size={13}
                            />
                        </View>
                    </Pressable>

                    <Pressable
                        onPress={() =>
                            toggleSection(
                                "archive",
                            )
                        }
                        style={({
                            pressed,
                        }) => [
                            styles.shortcut,
                            styles.archiveShortcut,

                            openSection ===
                                "archive" &&
                                styles.archiveShortcutActive,

                            pressed &&
                                styles.shortcutPressed,
                        ]}
                    >
                        <LinearGradient
                            colors={[
                                "#E3EBFA",
                                "#CCD9F2",
                            ]}
                            start={{
                                x: 0,
                                y: 0,
                            }}
                            end={{
                                x: 1,
                                y: 1,
                            }}
                            style={
                                StyleSheet.absoluteFill
                            }
                        />

                        <View
                            style={
                                styles.archiveShortcutIcon
                            }
                        >
                            <SymbolView
                                name={{
                                    ios:
                                        "archivebox.fill",

                                    android:
                                        "inventory_2",

                                    web:
                                        "inventory_2",
                                }}
                                tintColor={
                                    CONFINDUSTRIA_BLUE
                                }
                                size={16}
                            />
                        </View>

                        <Text
                            style={[
                                styles.shortcutTitle,
                                styles.archiveShortcutTitle,
                            ]}
                        >
                            Archivio completo
                        </Text>

                        <Text
                            style={[
                                styles.shortcutSubtitle,
                                styles.archiveShortcutSubtitle,
                            ]}
                        >
                            Tutti i bandi visti
                        </Text>

                        <View
                            style={
                                styles.shortcutFooter
                            }
                        >
                            <Text
                                style={
                                    styles.archiveCount
                                }
                            >
                                {archiveCount}
                            </Text>

                            <SymbolView
                                name={{
                                    ios:
                                        openSection ===
                                        "archive"
                                            ? "chevron.up"
                                            : "chevron.down",

                                    android:
                                        openSection ===
                                        "archive"
                                            ? "expand_less"
                                            : "expand_more",

                                    web:
                                        openSection ===
                                        "archive"
                                            ? "expand_less"
                                            : "expand_more",
                                }}
                                tintColor={
                                    CONFINDUSTRIA_BLUE
                                }
                                size={13}
                            />
                        </View>
                    </Pressable>
                </Animated.View>
            </View>

            {openSection ===
            "recent" ? (
                <Animated.View
                    entering={
                        FadeInDown.duration(
                            260,
                        )
                    }
                    exiting={
                        FadeOutUp.duration(
                            170,
                        )
                    }
                    style={
                        styles.recentSection
                    }
                >
                    <View
                        style={
                            styles.sectionHeading
                        }
                    >
                        <View>
                            <Text
                                style={
                                    styles.recentSectionEyebrow
                                }
                            >
                                ULTIMI 7 GIORNI
                            </Text>

                            <Text
                                style={
                                    styles.sectionTitle
                                }
                            >
                                Visti di recente
                            </Text>
                        </View>

                        <View
                            style={
                                styles.recentSectionCount
                            }
                        >
                            <Text
                                style={
                                    styles.recentSectionCountText
                                }
                            >
                                {recentlyViewed.length}
                            </Text>
                        </View>
                    </View>

                    {recentlyViewed.length >
                    0 ? (
                        <View
                            style={
                                styles.list
                            }
                        >
                            {visibleRecentlyViewed.map(
                                (bando) => (
                                    <MemoizedArchiveBandoRow
                                        key={
                                            bando.id
                                        }
                                        bando={
                                            bando
                                        }
                                        saved={
                                            savedIds.has(
                                                bando.id,
                                            )
                                        }
                                        onOpen={
                                            onOpenBando
                                        }
                                        onToggleSaved={
                                            onToggleSaved
                                        }
                                    />
                                ),
                            )}

                            {hasMoreRecent ? (
                                <View
                                    style={
                                        styles.progressiveFooter
                                    }
                                >
                                    <Text
                                        style={
                                            styles.progressiveFooterText
                                        }
                                    >
                                        {visibleRecentlyViewed.length} di {recentlyViewed.length} · scorri per continuare
                                    </Text>
                                </View>
                            ) : null}
                        </View>
                    ) : (
                        <View
                            style={
                                styles.sectionEmpty
                            }
                        >
                            <Text
                                style={
                                    styles.sectionEmptyTitle
                                }
                            >
                                Ancora nessun bando recente
                            </Text>

                            <Text
                                style={
                                    styles.sectionEmptyText
                                }
                            >
                                Qui compariranno i bandi che visualizzi durante gli ultimi 7 giorni.
                            </Text>
                        </View>
                    )}
                </Animated.View>
            ) : null}

            {openSection ===
            "archive" ? (
                <Animated.View
                    entering={
                        FadeInDown.duration(
                            260,
                        )
                    }
                    exiting={
                        FadeOutUp.duration(
                            170,
                        )
                    }
                    style={
                        styles.archiveSection
                    }
                >
                    <View
                        pointerEvents="none"
                        style={
                            styles.archiveAmbient
                        }
                    >
                        <ConfindustriaCardWatermark
                            seed={9147}
                            variant="compact"
                        />
                    </View>

                    <View
                        style={
                            styles.sectionHeading
                        }
                    >
                        <View>
                            <Text
                                style={
                                    styles.archiveSectionEyebrow
                                }
                            >
                                TUTTI I BANDI VISTI
                            </Text>

                            <Text
                                style={
                                    styles.sectionTitle
                                }
                            >
                                Archivio completo
                            </Text>
                        </View>
                    </View>

                    <View
                        style={
                            styles.tabs
                        }
                    >
                        <Pressable
                            onPress={() =>
                                selectArchiveTab(
                                    "active",
                                )
                            }
                            style={[
                                styles.tab,

                                tab ===
                                    "active" &&
                                    styles.tabActive,
                            ]}
                        >
                            <Text
                                style={[
                                    styles.tabText,

                                    tab ===
                                        "active" &&
                                        styles.tabTextActive,
                                ]}
                            >
                                Attivi
                            </Text>

                            <Text
                                style={[
                                    styles.tabCount,

                                    tab ===
                                        "active" &&
                                        styles.tabCountActive,
                                ]}
                            >
                                {activeSeen.length}
                            </Text>
                        </Pressable>

                        <Pressable
                            onPress={() =>
                                selectArchiveTab(
                                    "expired",
                                )
                            }
                            style={[
                                styles.tab,

                                tab ===
                                    "expired" &&
                                    styles.tabActive,
                            ]}
                        >
                            <Text
                                style={[
                                    styles.tabText,

                                    tab ===
                                        "expired" &&
                                        styles.tabTextActive,
                                ]}
                            >
                                Scaduti
                            </Text>

                            <Text
                                style={[
                                    styles.tabCount,

                                    tab ===
                                        "expired" &&
                                        styles.tabCountActive,
                                ]}
                            >
                                {expiredSeen.length}
                            </Text>
                        </Pressable>
                    </View>

                    <View
                        style={
                            styles.searchRow
                        }
                    >
                        <View
                            style={
                                styles.searchBar
                            }
                        >
                            <SymbolView
                                name={{
                                    ios:
                                        "magnifyingglass",

                                    android:
                                        "search",

                                    web:
                                        "search",
                                }}
                                tintColor={
                                    CONFINDUSTRIA_BLUE
                                }
                                size={14}
                            />

                            <TextInput
                                value={query}
                                onChangeText={
                                    setQuery
                                }
                                placeholder="Cerca"
                                placeholderTextColor="#667F9F"
                                selectionColor={
                                    ELECTRIC
                                }
                                autoCorrect={
                                    false
                                }
                                returnKeyType="search"
                                clearButtonMode="while-editing"
                                style={
                                    styles.searchInput
                                }
                            />
                        </View>

                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Filtri"
                            onPress={() =>
                                setFiltersOpen(
                                    (current) =>
                                        !current,
                                )
                            }
                            style={({
                                pressed,
                            }) => [
                                styles.filterButton,

                                (
                                    filtersOpen ||
                                    activeFilterCount >
                                        0
                                ) &&
                                    styles.filterButtonActive,

                                pressed &&
                                    styles.filterButtonPressed,
                            ]}
                        >
                            <SymbolView
                                name={{
                                    ios:
                                        "line.3.horizontal.decrease",

                                    android:
                                        "tune",

                                    web:
                                        "tune",
                                }}
                                tintColor={
                                    filtersOpen ||
                                    activeFilterCount >
                                        0
                                        ? "#FFFFFF"
                                        : CONFINDUSTRIA_BLUE
                                }
                                size={14}
                            />

                            <Text
                                style={[
                                    styles.filterButtonText,

                                    (
                                        filtersOpen ||
                                        activeFilterCount >
                                            0
                                    ) &&
                                        styles.filterButtonTextActive,
                                ]}
                            >
                                Filtri
                            </Text>

                            {activeFilterCount >
                            0 ? (
                                <View
                                    style={
                                        styles.filterCount
                                    }
                                >
                                    <Text
                                        style={
                                            styles.filterCountText
                                        }
                                    >
                                        {activeFilterCount}
                                    </Text>
                                </View>
                            ) : null}
                        </Pressable>
                    </View>

                    <Animated.View
                        pointerEvents={
                            filtersOpen
                                ? "auto"
                                : "none"
                        }
                        style={[
                            styles.filtersClip,
                            filtersPanelAnimatedStyle,
                        ]}
                    >
                        <View
                            style={
                                styles.filtersPanel
                            }
                        >
                            <View
                                style={
                                    styles.filtersTopRow
                                }
                            >
                                <Text
                                    style={
                                        styles.filterSectionTitle
                                    }
                                >
                                    Affinità
                                </Text>

                                {activeFilterCount >
                                0 ? (
                                    <Pressable
                                        onPress={
                                            resetFilters
                                        }
                                    >
                                        <Text
                                            style={
                                                styles.resetText
                                            }
                                        >
                                            Azzera
                                        </Text>
                                    </Pressable>
                                ) : null}
                            </View>

                            <View
                                style={
                                    styles.filterChips
                                }
                            >
                                <FilterChip
                                    label="Tutti"
                                    selected={
                                        matchFilter ===
                                        "all"
                                    }
                                    onPress={() =>
                                        setMatchFilter(
                                            "all",
                                        )
                                    }
                                />

                                <FilterChip
                                    label="Molto adatti"
                                    selected={
                                        matchFilter ===
                                        "high"
                                    }
                                    onPress={() =>
                                        setMatchFilter(
                                            "high",
                                        )
                                    }
                                />

                                <FilterChip
                                    label="Adatti"
                                    selected={
                                        matchFilter ===
                                        "medium"
                                    }
                                    onPress={() =>
                                        setMatchFilter(
                                            "medium",
                                        )
                                    }
                                />

                                <FilterChip
                                    label="Da valutare"
                                    selected={
                                        matchFilter ===
                                        "possible"
                                    }
                                    onPress={() =>
                                        setMatchFilter(
                                            "possible",
                                        )
                                    }
                                />
                            </View>

                            <Text
                                style={
                                    styles.filterSectionTitle
                                }
                            >
                                Ordina
                            </Text>

                            <View
                                style={
                                    styles.filterChips
                                }
                            >
                                <FilterChip
                                    label="Più adatti"
                                    selected={
                                        sort ===
                                        "relevance"
                                    }
                                    onPress={() =>
                                        setSort(
                                            "relevance",
                                        )
                                    }
                                />

                                <FilterChip
                                    label="Meno adatti"
                                    selected={
                                        sort ===
                                        "relevanceAsc"
                                    }
                                    onPress={() =>
                                        setSort(
                                            "relevanceAsc",
                                        )
                                    }
                                />

                                <FilterChip
                                    label="Scadenza"
                                    selected={
                                        sort ===
                                        "deadline"
                                    }
                                    onPress={() =>
                                        setSort(
                                            "deadline",
                                        )
                                    }
                                />

                                <FilterChip
                                    label="Più recenti"
                                    selected={
                                        sort ===
                                        "newest"
                                    }
                                    onPress={() =>
                                        setSort(
                                            "newest",
                                        )
                                    }
                                />
                            </View>

                            <Pressable
                                onPress={() =>
                                    setSavedOnly(
                                        (current) =>
                                            !current,
                                    )
                                }
                                style={[
                                    styles.savedFilter,

                                    savedOnly &&
                                        styles.savedFilterActive,
                                ]}
                            >
                                <SymbolView
                                    name={{
                                        ios:
                                            savedOnly
                                                ? "bookmark.fill"
                                                : "bookmark",

                                        android:
                                            "bookmark",

                                        web:
                                            "bookmark",
                                    }}
                                    tintColor={
                                        savedOnly
                                            ? "#FFFFFF"
                                            : ELECTRIC
                                    }
                                    size={13}
                                />

                                <Text
                                    style={[
                                        styles.savedFilterText,

                                        savedOnly &&
                                            styles.savedFilterTextActive,
                                    ]}
                                >
                                    Solo salvati
                                </Text>
                            </Pressable>
                        </View>
                    </Animated.View>

                    <Animated.View
                        key={`archive-results-${tab}`}
                        entering={
                            FadeIn
                                .duration(
                                    240,
                                )
                                .easing(
                                    Easing.bezier(
                                        0.22,
                                        1,
                                        0.36,
                                        1,
                                    ),
                                )
                        }
                        exiting={
                            FadeOut.duration(
                                130,
                            )
                        }
                        style={
                            styles.archiveResults
                        }
                    >
                        {archiveItems.length >
                        0 ? (
                            <View
                                style={
                                    styles.list
                                }
                            >
                                {visibleArchiveItems.map(
                                    (bando) => (
                                        <MemoizedArchiveBandoRow
                                            key={
                                                bando.id
                                            }
                                            bando={
                                                bando
                                            }
                                            saved={
                                                savedIds.has(
                                                    bando.id,
                                                )
                                            }
                                            onOpen={
                                                onOpenBando
                                            }
                                            onToggleSaved={
                                                onToggleSaved
                                            }
                                        />
                                    ),
                                )}

                                {hasMoreArchive ? (
                                    <View
                                        style={
                                            styles.progressiveFooter
                                        }
                                    >
                                        <Text
                                            style={
                                                styles.progressiveFooterText
                                            }
                                        >
                                            {visibleArchiveItems.length} di {archiveItems.length} · scorri per continuare
                                        </Text>
                                    </View>
                                ) : null}
                            </View>
                        ) : (
                            <View
                                style={
                                    styles.sectionEmpty
                                }
                            >
                                <Text
                                    style={
                                        styles.sectionEmptyTitle
                                    }
                                >
                                    {query
                                        ? "Nessun risultato"
                                        : "Nessun bando"}
                                </Text>

                                {query ? (
                                    <Text
                                        style={
                                            styles.sectionEmptyText
                                        }
                                    >
                                        Prova un altro termine.
                                    </Text>
                                ) : null}
                            </View>
                        )}
                    </Animated.View>
                </Animated.View>
            ) : null}
        </ScrollView>
    );
}

const styles =
    StyleSheet.create({
        content: {
            flexGrow: 1,
            paddingTop: 4,
            paddingBottom: 128,
        },

        heroMessageWrap: {
            width: "100%",
        },

        homeHero: {
            position: "relative",
            minHeight: 390,
            justifyContent: "center",
            paddingTop: 20,
            paddingBottom: 22,
        },

        heroAmbient: {
            position: "absolute",
            top: 0,
            right: -18,
            bottom: 0,
            left: -18,
            opacity: 0.68,
        },

        newOpportunityPulseWrap: {
            width: "100%",
            maxWidth: 390,
            alignSelf: "center",
        },

        newOpportunityCard: {
            position: "relative",
            overflow: "hidden",
            width: "100%",
            maxWidth: 390,
            minHeight: 94,
            alignSelf: "center",
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingHorizontal: 15,
            borderRadius: 25,
            borderWidth: 1,

            borderColor:
                "rgba(50,117,215,0.92)",

            shadowColor:
                "#143A8D",

            shadowOffset: {
                width: 0,
                height: 10,
            },

            shadowOpacity: 0.18,
            shadowRadius: 24,
            elevation: 6,
        },

        newGlow: {
            position: "absolute",
            top: -80,
            right: -35,
            width: 190,
            height: 190,
            borderRadius: 95,

            backgroundColor:
                "rgba(255,255,255,0.10)",
        },

        newBrandTile: {
            width: 48,
            height: 48,
            flexShrink: 0,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 16,

            backgroundColor:
                "rgba(255,255,255,0.95)",
        },

        newBrandLogo: {
            width: 29,
            height: 29,
        },

        newCopy: {
            flex: 1,
            minWidth: 0,
        },

        newTitle: {
            color: "#FFFFFF",
            fontSize: 19,
            lineHeight: 23,
            fontWeight: "900",
            letterSpacing: -0.45,
        },

        newSubtitle: {
            marginTop: 3,
            color: "#D9E8FF",
            fontSize: 10.5,
            lineHeight: 15,
            fontWeight: "600",
        },

        emptyHero: {
            width: "100%",
            maxWidth: 370,
            alignSelf: "center",
            alignItems: "center",
            paddingHorizontal: 14,
            paddingVertical: 12,
        },

        clearIcon: {
            width: 42,
            height: 42,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 15,
            borderRadius: 14,
            backgroundColor: "#D7E8FC",
            borderWidth: 1,
            borderColor: "#BDD4F0",
        },

        emptyHeroTitle: {
            maxWidth: 330,
            color: CONFINDUSTRIA_BLUE,
            fontSize: 24,
            lineHeight: 29,
            fontWeight: "900",
            letterSpacing: -0.7,
            textAlign: "center",
        },

        emptyHeroSubtitle: {
            maxWidth: 330,
            marginTop: 9,
            color: MUTED_BLUE,
            fontSize: 12,
            lineHeight: 18,
            fontWeight: "500",
            textAlign: "center",
        },

        shortcuts: {
            position: "relative",
            zIndex: 2,
            flexDirection: "row",
            gap: 9,
            marginTop: 24,
        },

        shortcut: {
            position: "relative",
            overflow: "hidden",
            flex: 1,
            minHeight: 145,
            padding: 13,
            borderRadius: 21,
            borderWidth: 1,
        },

        recentShortcut: {
            borderColor: "#B6DCE9",
        },

        recentShortcutActive: {
            borderColor: "#4D9DBB",
            borderWidth: 1.5,
        },

        archiveShortcut: {
            borderColor: "#B8C9E7",
        },

        archiveShortcutActive: {
            borderColor:
                CONFINDUSTRIA_BLUE,

            borderWidth: 1.5,
        },

        shortcutPressed: {
            opacity: 0.84,

            transform: [
                {
                    scale: 0.985,
                },
            ],
        },

        recentShortcutIcon: {
            width: 34,
            height: 34,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 12,
            borderRadius: 11,

            backgroundColor:
                "rgba(255,255,255,0.58)",
        },

        archiveShortcutIcon: {
            width: 34,
            height: 34,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 12,
            borderRadius: 11,

            backgroundColor:
                "rgba(255,255,255,0.58)",
        },

        shortcutTitle: {
            color: "#235F78",
            fontSize: 13,
            lineHeight: 16,
            fontWeight: "900",
            letterSpacing: -0.25,
        },

        archiveShortcutTitle: {
            color:
                CONFINDUSTRIA_BLUE,
        },

        shortcutSubtitle: {
            marginTop: 3,
            fontSize: 8.7,
            lineHeight: 12,
            fontWeight: "700",
        },

        recentShortcutSubtitle: {
            color: "#4C8297",
        },

        archiveShortcutSubtitle: {
            color: "#5C7398",
        },

        shortcutFooter: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent:
                "space-between",

            marginTop: "auto",
            paddingTop: 11,
        },

        recentCount: {
            color: "#287FA2",
            fontSize: 10,
            fontWeight: "900",
        },

        archiveCount: {
            color:
                CONFINDUSTRIA_BLUE,

            fontSize: 10,
            fontWeight: "900",
        },

        recentSection: {
            marginTop: 3,
            paddingTop: 22,
            paddingBottom: 7,
            borderTopWidth: 1,
            borderTopColor: "#BFDDE8",
        },

        archiveSection: {
            position: "relative",
            overflow: "hidden",
            marginTop: 3,
            paddingTop: 22,
            paddingBottom: 7,
            borderTopWidth: 1,
            borderTopColor: "#B8CAE6",
        },

        archiveAmbient: {
            position: "absolute",
            top: 0,
            right: -18,
            left: -18,
            height: 210,
            opacity: 0.35,
        },

        sectionHeading: {
            position: "relative",
            zIndex: 2,
            flexDirection: "row",
            alignItems: "center",
            justifyContent:
                "space-between",

            minHeight: 54,
            marginBottom: 8,
        },

        recentSectionEyebrow: {
            marginBottom: 4,
            color: "#3785A3",
            fontSize: 7.3,
            lineHeight: 10,
            fontWeight: "900",
            letterSpacing: 1.2,
        },

        archiveSectionEyebrow: {
            marginBottom: 4,
            color: "#58749F",
            fontSize: 7.3,
            lineHeight: 10,
            fontWeight: "900",
            letterSpacing: 1.2,
        },

        sectionTitle: {
            color:
                CONFINDUSTRIA_BLUE,

            fontSize: 23,
            lineHeight: 28,
            fontWeight: "900",
            letterSpacing: -0.62,
        },

        recentSectionCount: {
            minWidth: 30,
            height: 30,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 8,
            borderRadius: 10,
            backgroundColor: "#D4EDF5",
            borderWidth: 1,
            borderColor: "#B6DCE9",
        },

        recentSectionCountText: {
            color: "#287FA2",
            fontSize: 9,
            fontWeight: "900",
        },

        archiveResults: {
            position: "relative",
            zIndex: 2,
        },

        list: {
            position: "relative",
            zIndex: 2,
            gap: 9,
            marginTop: 9,
        },

        sectionEmpty: {
            minHeight: 150,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 30,
        },

        sectionEmptyTitle: {
            color:
                CONFINDUSTRIA_BLUE,

            fontSize: 11,
            fontWeight: "900",
            textAlign: "center",
        },

        sectionEmptyText: {
            maxWidth: 280,
            marginTop: 5,
            color: MUTED_BLUE,
            fontSize: 8.8,
            lineHeight: 13,
            fontWeight: "600",
            textAlign: "center",
        },

        tabs: {
            position: "relative",
            zIndex: 2,
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            alignSelf: "flex-start",
            marginTop: 3,
        },

        tab: {
            minHeight: 38,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingHorizontal: 13,
            borderRadius: 13,

            backgroundColor:
                "rgba(207,224,245,0.72)",
        },

        tabActive: {
            backgroundColor:
                CONFINDUSTRIA_BLUE,
        },

        tabText: {
            color: "#365B88",
            fontSize: 9,
            fontWeight: "900",
        },

        tabTextActive: {
            color: "#FFFFFF",
        },

        tabCount: {
            color: "#45688F",
            fontSize: 7.4,
            fontWeight: "900",
        },

        tabCountActive: {
            color: "#DDEAFF",
        },

        searchRow: {
            position: "relative",
            zIndex: 3,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            marginTop: 11,
        },

        searchBar: {
            flex: 1,
            minWidth: 0,
            minHeight: 48,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingHorizontal: 13,
            borderRadius: 16,
            backgroundColor: "#D4E4F7",
            borderWidth: 1,
            borderColor: "#B8CEE9",
        },

        searchInput: {
            flex: 1,
            minWidth: 0,
            height: 46,
            paddingVertical: 0,

            color:
                CONFINDUSTRIA_BLUE,

            fontSize: 9.6,
            fontWeight: "700",
        },

        filterButton: {
            minWidth: 84,
            minHeight: 48,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingHorizontal: 11,
            borderRadius: 16,
            backgroundColor: "#C6DAF1",
            borderWidth: 1,
            borderColor: "#AAC7E8",
        },

        filterButtonActive: {
            backgroundColor:
                CONFINDUSTRIA_BLUE,

            borderColor:
                CONFINDUSTRIA_BLUE,
        },

        filterButtonPressed: {
            opacity: 0.76,

            transform: [
                {
                    scale: 0.98,
                },
            ],
        },

        filterButtonText: {
            color:
                CONFINDUSTRIA_BLUE,

            fontSize: 8.5,
            fontWeight: "900",
        },

        filterButtonTextActive: {
            color: "#FFFFFF",
        },

        filterCount: {
            minWidth: 17,
            height: 17,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 4,
            borderRadius: 9,
            backgroundColor: "#FFFFFF",
        },

        filterCountText: {
            color: ELECTRIC,
            fontSize: 7.2,
            fontWeight: "900",
        },

        filtersClip: {
            position: "relative",
            zIndex: 2,
            overflow: "hidden",
        },

        filtersPanel: {
            position: "relative",
            padding: 13,
            borderRadius: 18,
            backgroundColor: "#CADCF3",
            borderWidth: 1,
            borderColor: "#AEC8E8",
        },

        filtersTopRow: {
            minHeight: 24,
            flexDirection: "row",
            alignItems: "center",
            justifyContent:
                "space-between",

            marginBottom: 7,
        },

        filterSectionTitle: {
            marginBottom: 7,
            color: "#365B88",
            fontSize: 7.4,
            fontWeight: "900",
            letterSpacing: 0.5,
        },

        filterChips: {
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 6,
            marginBottom: 13,
        },

        resetText: {
            color: ELECTRIC,
            fontSize: 7.8,
            fontWeight: "900",
        },

        savedFilter: {
            minHeight: 34,
            flexDirection: "row",
            alignItems: "center",
            gap: 7,
            alignSelf: "flex-start",
            paddingHorizontal: 10,
            borderRadius: 11,
            backgroundColor: "#E3EEFB",
            borderWidth: 1,
            borderColor: "#B6CCE8",
        },

        savedFilterActive: {
            backgroundColor:
                ELECTRIC,

            borderColor:
                ELECTRIC,
        },

        savedFilterText: {
            color: "#365B88",
            fontSize: 8.2,
            fontWeight: "900",
        },

        savedFilterTextActive: {
            color: "#FFFFFF",
        },

        progressiveFooter: {
            minHeight: 42,
            alignItems: "center",
            justifyContent: "center",
            paddingTop: 6,
        },

        progressiveFooterText: {
            color: "#6F86A5",
            fontSize: 8.2,
            fontWeight: "800",
            letterSpacing: 0.15,
        },

        cardPressed: {
            opacity: 0.84,

            transform: [
                {
                    scale: 0.992,
                },
            ],
        },
    });