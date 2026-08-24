import { NotificationsPanel } from '@/components/notifications/NotificationsPanel';
import { DetailModal } from '@/features/bandi/DetailModal';
import { HomeHeader } from '@/features/bandi/HomeHeader';
import { NewBandiReview } from '@/features/bandi/NewBandiReview';
import { NormalHome } from '@/features/bandi/NormalHome';

import {
  ICE
} from '@/features/bandi/bandi-utils';

import { useBandiScreenController } from '@/features/bandi/useBandiScreenController';

import {
  useBandiLocalStateResetCommand,
} from '@/features/bandi/useBandiLocalStateResetCommand';

import { useAiditIntroFinished } from '@/lib/aidit-ui-state';

import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { useEffect, useRef, useState } from 'react';

import {
  Animated as NativeAnimated,
  Easing as NativeEasing,
  StyleSheet,
  View,
} from 'react-native';

import Animated, {
  Easing,
  FadeInDown,
} from 'react-native-reanimated';

import { SafeAreaView } from 'react-native-safe-area-context';

export default function BandiScreenRoute() {
    const resetVersion =
        useBandiLocalStateResetCommand();

    return (
        <BandiScreen
            key={`bandi-local-reset-${resetVersion}`}
        />
    );
}

function BandiScreen() {
    const router =
        useRouter();

    const params =
        useLocalSearchParams<{
            from?:
                | string
                | string[];
        }>();

    const rawFrom =
        Array.isArray(
            params.from,
        )
            ? params.from[0]
            : params.from;

    const fromSetup =
        rawFrom ===
        'setup';

    const introFinished =
        useAiditIntroFinished();

    const setupRevealInitialRef =
        useRef(fromSetup);

    const setupRevealOpacity =
        useRef(
            new NativeAnimated.Value(
                setupRevealInitialRef.current
                    ? 1
                    : 0,
            ),
        ).current;

    const [
        setupRevealVisible,
        setSetupRevealVisible,
    ] =
        useState(
            setupRevealInitialRef.current,
        );

    const controller =
        useBandiScreenController({
            skipInitialReview:
                fromSetup,
        });

    useEffect(
        () => {
            if (
                !fromSetup ||
                !controller.initialReviewResolved
            ) {
                return;
            }

            /*
             * Il parametro serve solo al primissimo ingresso dopo
             * la configurazione. Lo consumiamo subito: in questa sessione
             * la Home resta la destinazione iniziale, mentre a un futuro
             * vero riavvio i bandi ancora non visti potranno aprirsi da soli.
             */
            router.setParams({
                from:
                    '',
            });
        },
        [
            controller.initialReviewResolved,
            fromSetup,
            router,
        ],
    );

    useEffect(
        () => {
            if (
                !setupRevealVisible ||
                !controller.initialReviewResolved ||
                !introFinished
            ) {
                return;
            }

            const timer =
                setTimeout(
                    () => {
                        NativeAnimated.timing(
                            setupRevealOpacity,
                            {
                                toValue: 0,
                                duration: 520,
                                easing:
                                    NativeEasing.bezier(
                                        0.22,
                                        1,
                                        0.36,
                                        1,
                                    ),
                                useNativeDriver: true,
                            },
                        ).start(({ finished }) => {
                            if (finished) {
                                setSetupRevealVisible(
                                    false,
                                );
                            }
                        });
                    },
                    55,
                );

            return () => {
                clearTimeout(timer);
            };
        },
        [
            controller.initialReviewResolved,
            introFinished,
            setupRevealOpacity,
            setupRevealVisible,
        ],
    );

    return (
        <View
            style={
                styles.root
            }
        >
            <LinearGradient
                colors={[
                    '#EEF5FF',
                    '#DEEAF8',
                    '#CEDFF3',
                ]}
                locations={[
                    0,
                    0.48,
                    1,
                ]}
                style={
                    StyleSheet.absoluteFill
                }
            />

            <SafeAreaView
                style={
                    styles.safeArea
                }
                edges={[
                    'top',
                ]}
            >
                {controller.initialReviewResolved &&
                introFinished ? (
                    <View
                        key={`home-${controller.homeEntranceVersion}`}
                        style={
                            styles.homeShell
                        }
                    >
                        <Animated.View
                            entering={
                                FadeInDown
                                    .duration(390)
                                    .delay(25)
                                    .easing(
                                        Easing.bezier(
                                            0.22,
                                            1,
                                            0.36,
                                            1,
                                        ),
                                    )
                            }
                        >
                            <HomeHeader
                                unreadCount={
                                    controller.unreadCount
                                }
                                onNotifications={() =>
                                    controller.setNotificationsOpen(
                                        true,
                                    )
                                }
                            />
                        </Animated.View>

                        <NormalHome
                            width={
                                controller.width
                            }
                            bandi={
                                controller.bandi
                            }
                            unseen={
                                controller.unseen
                            }
                            recentlyViewed={
                                controller.recentlyViewed
                            }
                            savedIds={
                                controller.savedIds
                            }
                            onOpenBando={
                                controller.openBando
                            }
                            onToggleSaved={
                                controller.toggleSaved
                            }
                            onOpenReview={
                                controller.openReviewFromHome
                            }
                        />
                    </View>
                ) : null}
            </SafeAreaView>

            {!controller.initialReviewResolved ? (
                <LinearGradient
                    pointerEvents="none"
                    colors={[
                        '#FFFFFF',
                        '#F5F9FF',
                        '#EDF4FD',
                    ]}
                    style={
                        styles.handoffCover
                    }
                />
            ) : null}

            {setupRevealVisible ? (
                <NativeAnimated.View
                    pointerEvents="none"
                    style={[
                        styles.setupRevealCover,
                        {
                            opacity:
                                setupRevealOpacity,
                        },
                    ]}
                >
                    <LinearGradient
                        colors={[
                            '#FFFFFF',
                            '#F5F9FF',
                            '#EDF4FD',
                        ]}
                        style={
                            StyleSheet.absoluteFill
                        }
                    />
                </NativeAnimated.View>
            ) : null}

            {controller.reviewOpen ? (
                <NewBandiReview
                    bandi={
                        controller.reviewQueue
                    }
                    savedIds={
                        controller.savedIds
                    }
                    width={
                        controller.width
                    }
                    height={
                        controller.height
                    }
                    onToggleSaved={
                        controller.toggleSaved
                    }
                    onReviewed={
                        controller.reviewBando
                    }
                    onOpenBando={
                        controller.openBandoFromReview
                    }
                    onBackHome={
                        controller.dismissReviewToHome
                    }
                    onFinished={
                        controller.finishReview
                    }
                />
            ) : null}

            <DetailModal
                bando={
                    controller.selected
                }
                onClose={
                    controller.closeDetail
                }
            />

            <NotificationsPanel
                visible={
                    controller.notificationsOpen
                }
                notifications={
                    controller.notifications
                }
                onClose={() =>
                    controller.setNotificationsOpen(
                        false,
                    )
                }
                onMarkRead={
                    controller.markNotificationRead
                }
                onMarkAllRead={
                    controller.markAllNotificationsRead
                }
                onAction={
                    controller.handleNotificationAction
                }
            />
        </View>
    );
}

const styles =
    StyleSheet.create({
        homeShell: {
            flex:
                1,
        },

        setupRevealCover: {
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
                390,

            elevation:
                390,
        },

        handoffCover: {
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
                400,

            elevation:
                400,
        },

        root: {
            flex:
                1,

            backgroundColor:
                ICE,
        },

        safeArea: {
            flex:
                1,
        },
    });