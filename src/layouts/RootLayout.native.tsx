import {
    useEventListener,
} from 'expo';

import {
    Stack,
    usePathname,
} from 'expo-router';

import * as SplashScreen from 'expo-splash-screen';

import {
    VideoView,
    useVideoPlayer,
} from 'expo-video';

import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';

import {
    Animated,
    AppState,
    Easing,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import {
    ConfindustriaLogoProvider,
} from '@/components/branding/ConfindustriaLogo';

import {
    AiditBottomNav,
    type AiditNavItem,
} from '@/components/navigation/AiditBottomNav';

import {
    AiditColors,
} from '@/constants/aidit-theme';

import {
    AuthProvider,
    useAuth,
} from '@/context/AuthContext';

import {
    setAiditIntroFinished,
    useAiditSetupCompletionPending,
} from '@/lib/aidit-ui-state';

void SplashScreen
    .preventAutoHideAsync()
    .catch(
        () => {},
    );

SplashScreen.setOptions({
    duration:
        320,

    fade:
        true,
});

const INTRO_VIDEO_SOURCE =
    require(
        '../../assets/aidit-intro.mp4',
    );

const INTRO_FALLBACK_MS =
    8000;

const INTRO_FIRST_FRAME_FALLBACK_MS =
    2500;

const INTRO_VIDEO_FADE_IN_MS =
    260;

const INTRO_END_HOLD_MS =
    180;

const INTRO_EXIT_DURATION_MS =
    760;

type AiditRouteFrom =
    | AiditNavItem
    | 'setup';

function getFrom(
    params:
        object |
        undefined,
):
    | AiditRouteFrom
    | undefined {
    const raw =
        (
            params as
                | {
                      from?: unknown;
                  }
                | undefined
        )?.from;

    const value =
        Array.isArray(
            raw,
        )
            ? raw[0]
            : raw;

    if (
        value === 'how' ||
        value === 'bandi' ||
        value === 'invite' ||
        value === 'profile' ||
        value === 'setup'
    ) {
        return value;
    }

    return undefined;
}

function getCurrentNavItem(
    pathname: string,
): AiditNavItem {
    if (
        pathname ===
        '/how-it-works'
    ) {
        return 'how';
    }

    if (
        pathname ===
        '/invite'
    ) {
        return 'invite';
    }

    if (
        pathname ===
        '/profile'
    ) {
        return 'profile';
    }

    return 'bandi';
}

type AiditIntroVideoProps = {
    onEnd:
        () => void;

    onFirstFrameReady:
        () => void;
};

function AiditIntroVideo({
    onEnd,
    onFirstFrameReady,
}: AiditIntroVideoProps) {
    const finishedRef =
        useRef(false);

    const firstFrameHandledRef =
        useRef(false);

    const player =
        useVideoPlayer(
            INTRO_VIDEO_SOURCE,

            (
                videoPlayer,
            ) => {
                videoPlayer.loop =
                    false;

                videoPlayer.muted =
                    false;

                videoPlayer.volume =
                    1;
            },
        );

    const finishOnce =
        useCallback(
            () => {
                if (
                    finishedRef.current
                ) {
                    return;
                }

                finishedRef.current =
                    true;

                onEnd();
            },
            [
                onEnd,
            ],
        );

    const handleFirstFrameRender =
        useCallback(
            () => {
                if (
                    firstFrameHandledRef.current
                ) {
                    return;
                }

                firstFrameHandledRef.current =
                    true;

                player.play();

                onFirstFrameReady();
            },
            [
                player,
                onFirstFrameReady,
            ],
        );

    useEventListener(
        player,
        'playToEnd',
        finishOnce,
    );

    useEffect(
        () => {
            const fallbackTimer =
                setTimeout(
                    finishOnce,
                    INTRO_FALLBACK_MS,
                );

            return () => {
                clearTimeout(
                    fallbackTimer,
                );
            };
        },
        [
            finishOnce,
        ],
    );

    useEffect(
        () => {
            const fallbackTimer =
                setTimeout(
                    () => {
                        if (
                            firstFrameHandledRef.current
                        ) {
                            return;
                        }

                        firstFrameHandledRef.current =
                            true;

                        player.play();

                        onFirstFrameReady();
                    },
                    INTRO_FIRST_FRAME_FALLBACK_MS,
                );

            return () => {
                clearTimeout(
                    fallbackTimer,
                );
            };
        },
        [
            player,
            onFirstFrameReady,
        ],
    );

    useEffect(
        () => {
            const subscription =
                AppState.addEventListener(
                    'change',

                    (
                        nextState,
                    ) => {
                        if (
                            finishedRef.current ||
                            !firstFrameHandledRef.current
                        ) {
                            return;
                        }

                        if (
                            nextState ===
                            'active'
                        ) {
                            player.play();
                        } else {
                            player.pause();
                        }
                    },
                );

            return () => {
                subscription.remove();
            };
        },
        [
            player,
        ],
    );

    const handleSkip =
        useCallback(
            () => {
                player.pause();

                finishOnce();
            },
            [
                player,
                finishOnce,
            ],
        );

    return (
        <View
            style={
                styles.introVideoWrapper
            }
        >
            <VideoView
                player={
                    player
                }
                style={
                    styles.introVideo
                }
                contentFit="cover"
                nativeControls={
                    false
                }
                allowsPictureInPicture={
                    false
                }
                allowsVideoFrameAnalysis={
                    false
                }
                onFirstFrameRender={
                    handleFirstFrameRender
                }
            />

            <Pressable
                accessibilityRole="button"
                accessibilityLabel="Salta introduzione"
                hitSlop={
                    12
                }
                onPress={
                    handleSkip
                }
                style={({
                    pressed,
                }) => [
                    styles.skipButton,

                    pressed &&
                        styles.skipButtonPressed,
                ]}
            >
                <Text
                    style={
                        styles.skipButtonText
                    }
                >
                    Salta
                </Text>
            </Pressable>
        </View>
    );
}

function RootLayoutContent() {
    const pathname =
        usePathname();

    const {
        user,

        ready:
            authReady,

        profile,

        profileReady,
    } =
        useAuth();

    const authStateReady =
        authReady &&
        (
            !user ||
            profileReady
        );

    const hasOrganization =
        Boolean(
            user &&
            profile?.organizationId,
        );

    const setupCompletionPending =
        useAiditSetupCompletionPending();

    const currentNavItem =
        getCurrentNavItem(
            pathname,
        );

    const [
        showIntro,
        setShowIntro,
    ] =
        useState(true);

    const [
        introVideoEnded,
        setIntroVideoEnded,
    ] =
        useState(false);

    const [
        confindustriaLogosReady,
        setConfindustriaLogosReady,
    ] =
        useState(false);

    const transitionStartedRef =
        useRef(false);

    const nativeSplashHiddenRef =
        useRef(false);

    const introFinishedFrameRef =
        useRef<
            number |
            null
        >(null);

    const introOpacity =
        useRef(
            new Animated.Value(
                1,
            ),
        ).current;

    const introVideoOpacity =
        useRef(
            new Animated.Value(
                0,
            ),
        ).current;

    /*
     * Ogni nuovo avvio parte con l'intro
     * considerata non ancora conclusa.
     */
    useEffect(
        () => {
            setAiditIntroFinished(
                false,
            );

            return () => {
                if (
                    introFinishedFrameRef.current !==
                    null
                ) {
                    cancelAnimationFrame(
                        introFinishedFrameRef.current,
                    );
                }

                setAiditIntroFinished(
                    false,
                );
            };
        },
        [],
    );

    const handleConfindustriaLogosReady =
        useCallback(
            () => {
                setConfindustriaLogosReady(
                    true,
                );
            },
            [],
        );

    const handleFirstFrameReady =
        useCallback(
            () => {
                if (
                    nativeSplashHiddenRef.current
                ) {
                    return;
                }

                nativeSplashHiddenRef.current =
                    true;

                Animated.timing(
                    introVideoOpacity,
                    {
                        toValue:
                            1,

                        duration:
                            INTRO_VIDEO_FADE_IN_MS,

                        easing:
                            Easing.out(
                                Easing.cubic,
                            ),

                        useNativeDriver:
                            true,
                    },
                ).start();

                void SplashScreen
                    .hideAsync()
                    .catch(
                        () => {},
                    );
            },
            [
                introVideoOpacity,
            ],
        );

    const handleIntroVideoEnd =
        useCallback(
            () => {
                setIntroVideoEnded(
                    true,
                );
            },
            [],
        );

    /*
     * VIDEO → APP
     *
     * L'app è già pronta sotto il video.
     * Facciamo dissolvere soltanto il layer video.
     *
     * Soltanto DOPO che quel layer è stato rimosso
     * notifichiamo la review dei bandi.
     */
    useEffect(
        () => {
            if (
                !showIntro ||
                !introVideoEnded ||
                !confindustriaLogosReady ||
                !authStateReady ||
                transitionStartedRef.current
            ) {
                return;
            }

            transitionStartedRef.current =
                true;

            const transitionTimer =
                setTimeout(
                    () => {
                        Animated.timing(
                            introOpacity,
                            {
                                toValue:
                                    0,

                                duration:
                                    INTRO_EXIT_DURATION_MS,

                                easing:
                                    Easing.bezier(
                                        0.22,
                                        1,
                                        0.36,
                                        1,
                                    ),

                                useNativeDriver:
                                    true,
                            },
                        ).start(
                            ({
                                finished,
                            }) => {
                                if (
                                    !finished
                                ) {
                                    return;
                                }

                                /*
                                 * Prepariamo PRIMA la schermata sottostante.
                                 *
                                 * In precedenza rimuovevamo il video e soltanto
                                 * al frame successivo montavamo l'animazione della
                                 * schermata sottostante. Quel singolo frame poteva
                                 * mostrare il background / contenuto intermedio e
                                 * sembrare un glitch.
                                 *
                                 * Ora rendiamo pronta la UI mentre il layer video
                                 * è già completamente trasparente, poi rimuoviamo
                                 * fisicamente l'overlay al frame successivo.
                                 */
                                setAiditIntroFinished(
                                    true,
                                );

                                introFinishedFrameRef.current =
                                    requestAnimationFrame(
                                        () => {
                                            introFinishedFrameRef.current =
                                                null;

                                            setShowIntro(
                                                false,
                                            );
                                        },
                                    );
                            },
                        );
                    },
                    INTRO_END_HOLD_MS,
                );

            return () => {
                clearTimeout(
                    transitionTimer,
                );
            };
        },
        [
            showIntro,
            introVideoEnded,
            confindustriaLogosReady,
            authStateReady,
            introOpacity,
        ],
    );

    return (
        <ConfindustriaLogoProvider
            onReady={
                handleConfindustriaLogosReady
            }
        >
            <View
                style={
                    styles.root
                }
            >
                <View
                    style={
                        styles.appContent
                    }
                >
                    <Stack
                        screenOptions={{
                            headerShown:
                                false,

                            animation:
                                'simple_push',

                            animationDuration:
                                300,

                            contentStyle: {
                                backgroundColor:
                                    AiditColors.background,
                            },
                        }}
                    >
                        <Stack.Protected
                            guard={
                                !user
                            }
                        >
                            <Stack.Screen
                                name="welcome"
                                options={{
                                    animation:
                                        'fade',
                                }}
                            />
                        </Stack.Protected>

                        <Stack.Protected
                            guard={
                                !hasOrganization ||
                                setupCompletionPending
                            }
                        >
                            <Stack.Screen
                                name="access"
                                options={{
                                    /*
                                     * L'onboarding possiede già le proprie
                                     * animazioni interne.
                                     *
                                     * Una seconda animazione dello Stack
                                     * mostrava per alcuni frame la schermata
                                     * precedente sotto quella nuova.
                                     */
                                    animation:
                                        'none',
                                }}
                            />

                            <Stack.Screen
                                name={
                                    'join' as any
                                }
                                options={{
                                    /*
                                     * Anche l'ingresso tramite codice collega
                                     * gestisce internamente i propri passaggi.
                                     */
                                    animation:
                                        'none',
                                }}
                            />
                        </Stack.Protected>

                        <Stack.Protected
                            guard={
                                hasOrganization
                            }
                        >
                            <Stack.Screen
                                name="index"
                                options={({
                                    route,
                                }) => {
                                    const from =
                                        getFrom(
                                            route.params,
                                        );

                                    if (
                                        from ===
                                        'setup'
                                    ) {
                                        return {
                                            animation:
                                                'none',
                                        };
                                    }

                                    if (
                                        from ===
                                        'invite'
                                    ) {
                                        /*
                                         * Invita è la pagina a sinistra di Bandi:
                                         * tornando al centro Bandi entra da destra.
                                         */
                                        return {
                                            animation:
                                                'slide_from_right',
                                        };
                                    }

                                    if (
                                        from ===
                                        'profile'
                                    ) {
                                        /*
                                         * Profilo è la pagina a destra di Bandi:
                                         * tornando al centro Bandi entra da sinistra.
                                         */
                                        return {
                                            animation:
                                                'slide_from_left',
                                        };
                                    }

                                    return {
                                        animation:
                                            'simple_push',
                                    };
                                }}
                            />

                            <Stack.Screen
                                name="how-it-works"
                                options={{
                                    animation:
                                        'slide_from_right',
                                }}
                            />

                            <Stack.Screen
                                name="invite"
                                options={{
                                    /*
                                     * Mappa mentale:
                                     * Invita ← Bandi → Profilo
                                     */
                                    animation:
                                        'slide_from_left',
                                }}
                            />

                            <Stack.Screen
                                name="profile"
                                options={({
                                    route,
                                }) => {
                                    const from =
                                        getFrom(
                                            route.params,
                                        );

                                    return {
                                        animation:
                                            from ===
                                            'how'
                                                ? 'slide_from_left'
                                                : 'slide_from_right',
                                    };
                                }}
                            />
                        </Stack.Protected>
                    </Stack>

                    {authStateReady &&
                    hasOrganization &&
                    !setupCompletionPending ? (
                        <AiditBottomNav
                            current={
                                currentNavItem
                            }
                        />
                    ) : null}
                </View>

                {showIntro ? (
                    <Animated.View
                        pointerEvents="auto"
                        style={[
                            styles.introOverlay,

                            {
                                opacity:
                                    introOpacity,
                            },
                        ]}
                    >
                        <Animated.View
                            style={[
                                styles.introVideoContainer,

                                {
                                    opacity:
                                        introVideoOpacity,
                                },
                            ]}
                        >
                            <AiditIntroVideo
                                onEnd={
                                    handleIntroVideoEnd
                                }
                                onFirstFrameReady={
                                    handleFirstFrameReady
                                }
                            />
                        </Animated.View>
                    </Animated.View>
                ) : null}
            </View>
        </ConfindustriaLogoProvider>
    );
}

export default function RootLayout() {
    return (
        <AuthProvider>
            <RootLayoutContent />
        </AuthProvider>
    );
}

const styles =
    StyleSheet.create({
        appContent: {
            flex:
                1,

            backgroundColor:
                AiditColors.background,
        },

        introOverlay: {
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
                1000,

            elevation:
                1000,

            backgroundColor:
                '#000000',
        },

        introVideo: {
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
        },

        introVideoContainer: {
            flex:
                1,
        },

        introVideoWrapper: {
            flex:
                1,

            overflow:
                'hidden',
        },

        root: {
            flex:
                1,

            backgroundColor:
                AiditColors.background,
        },

        skipButton: {
            position:
                'absolute',

            alignSelf:
                'center',

            bottom:
                38,

            paddingHorizontal:
                16,

            paddingVertical:
                7,

            borderRadius:
                18,

            borderWidth:
                1,

            borderColor:
                'rgba(25,47,73,0.12)',

            backgroundColor:
                'rgba(255,255,255,0.26)',
        },

        skipButtonPressed: {
            opacity:
                0.55,
        },

        skipButtonText: {
            color:
                'rgba(27,48,72,0.58)',

            fontSize:
                12,

            lineHeight:
                16,

            fontWeight:
                '600',

            letterSpacing:
                0.15,
        },
    });