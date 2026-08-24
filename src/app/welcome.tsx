import {
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import {
    LinearGradient,
} from 'expo-linear-gradient';

import {
    useRouter,
} from 'expo-router';

import {
    SymbolView,
} from 'expo-symbols';

import {
    SafeAreaView,
} from 'react-native-safe-area-context';

import Animated, {
    Easing,
    FadeIn,
    FadeInDown,
} from 'react-native-reanimated';

import {
    AiditAgent,
} from '@/components/aidit/AiditAgent';

import {
    ConfindustriaLogo,
} from '@/components/branding/ConfindustriaLogo';

import {
    AiditColors,
} from '@/constants/aidit-theme';

import {
    useAiditIntroFinished,
} from '@/lib/aidit-ui-state';

export default function WelcomeScreen() {
    const router =
        useRouter();

    const introFinished =
        useAiditIntroFinished();

    function handleContinue() {
        router.push({
            pathname:
                '/access',

            params: {
                mode:
                    'register',
            },
        });
    }

    function handleJoinCompany() {
        router.push({
            pathname:
                '/join' as any,
        });
    }

    function handleLogin() {
        router.push({
            pathname:
                '/access',

            params: {
                mode:
                    'login',
            },
        });
    }

    return (
        <View
            style={
                styles.root
            }
        >
            <LinearGradient
                colors={[
                    '#FFFFFF',
                    '#F7FAFF',
                    '#EEF5FE',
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
                    'bottom',
                ]}
            >
                {introFinished ? (
                    <ScrollView
                        showsVerticalScrollIndicator={
                            false
                        }
                        bounces={
                            false
                        }
                        contentContainerStyle={
                            styles.scrollContent
                        }
                    >
                        <Animated.View
                            entering={
                                FadeInDown
                                    .duration(
                                        430,
                                    )
                                    .delay(
                                        40,
                                    )
                                    .easing(
                                        Easing.out(
                                            Easing.cubic,
                                        ),
                                    )
                            }
                            style={
                                styles.brand
                            }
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
                        </Animated.View>

                        <View
                            style={
                                styles.main
                            }
                        >
                            <Animated.View
                                entering={
                                    FadeInDown
                                        .duration(
                                            470,
                                        )
                                        .delay(
                                            150,
                                        )
                                        .easing(
                                            Easing.out(
                                                Easing.cubic,
                                            ),
                                        )
                                }
                                style={
                                    styles.agentArea
                                }
                            >
                                <AiditAgent
                                    size={
                                        84
                                    }
                                />
                            </Animated.View>

                            <Animated.View
                                entering={
                                    FadeInDown
                                        .duration(
                                            460,
                                        )
                                        .delay(
                                            285,
                                        )
                                        .easing(
                                            Easing.out(
                                                Easing.cubic,
                                            ),
                                        )
                                }
                                style={
                                    styles.hero
                                }
                            >
                                <Text
                                    style={
                                        styles.title
                                    }
                                >
                                    Benvenuto in{'\n'}AIDIT
                                </Text>
                            </Animated.View>

                            <Animated.View
                                entering={
                                    FadeInDown
                                        .duration(
                                            480,
                                        )
                                        .delay(
                                            430,
                                        )
                                        .easing(
                                            Easing.out(
                                                Easing.cubic,
                                            ),
                                        )
                                }
                                style={
                                    styles.productCopy
                                }
                            >
                                <Text
                                    style={
                                        styles.productText
                                    }
                                >
                                    Monitora automaticamente i bandi Confindustria e ti avvisa quando trova quelli più adatti alla tua azienda.
                                </Text>
                            </Animated.View>

                            <Animated.View
                                entering={
                                    FadeInDown
                                        .duration(
                                            500,
                                        )
                                        .delay(
                                            590,
                                        )
                                        .easing(
                                            Easing.out(
                                                Easing.cubic,
                                            ),
                                        )
                                }
                                style={
                                    styles.promiseBlock
                                }
                            >
                                <View
                                    style={
                                        styles.accentLine
                                    }
                                />

                                <Text
                                    style={
                                        styles.promiseLineDark
                                    }
                                >
                                    Configura una volta.
                                </Text>

                                <Text
                                    style={
                                        styles.promiseLineBlue
                                    }
                                >
                                    Poi ci pensa AIDIT.
                                </Text>
                            </Animated.View>
                        </View>

                        <View
                            style={
                                styles.bottom
                            }
                        >
                            <Animated.View
                                entering={
                                    FadeInDown
                                        .duration(
                                            500,
                                        )
                                        .delay(
                                            760,
                                        )
                                        .easing(
                                            Easing.out(
                                                Easing.cubic,
                                            ),
                                        )
                                }
                                style={
                                    styles.continueAnimation
                                }
                            >
                                <Pressable
                                    accessibilityRole="button"
                                    onPress={
                                        handleContinue
                                    }
                                    style={({
                                        pressed,
                                    }) => [
                                        styles.continueWrap,

                                        pressed &&
                                            styles.continuePressed,
                                    ]}
                                >
                                    <LinearGradient
                                        colors={[
                                            AiditColors.blue,
                                            AiditColors.blue2,
                                        ]}
                                        start={{
                                            x:
                                                0,

                                            y:
                                                0,
                                        }}
                                        end={{
                                            x:
                                                1,

                                            y:
                                                1,
                                        }}
                                        style={
                                            styles.continueButton
                                        }
                                    >
                                        <Text
                                            style={
                                                styles.continueText
                                            }
                                        >
                                            Entra con invito Confindustria
                                        </Text>
                                    </LinearGradient>
                                </Pressable>
                            </Animated.View>

                            <Animated.View
                                entering={
                                    FadeInDown
                                        .duration(
                                            440,
                                        )
                                        .delay(
                                            890,
                                        )
                                        .easing(
                                            Easing.out(
                                                Easing.cubic,
                                            ),
                                        )
                                }
                            >
                                <Pressable
                                    accessibilityRole="button"
                                    onPress={
                                        handleJoinCompany
                                    }
                                    style={({
                                        pressed,
                                    }) => [
                                        styles.joinButton,

                                        pressed &&
                                            styles.continuePressed,
                                    ]}
                                >
                                    <View
                                        style={
                                            styles.joinIcon
                                        }
                                    >
                                        <SymbolView
                                            name={{
                                                ios:
                                                    'person.2.badge.gearshape.fill',

                                                android:
                                                    'group_add',

                                                web:
                                                    'group_add',
                                            } as any}
                                            tintColor={
                                                AiditColors.blue
                                            }
                                            size={
                                                16
                                            }
                                        />
                                    </View>

                                    <View
                                        style={
                                            styles.joinCopy
                                        }
                                    >
                                        <Text
                                            style={
                                                styles.joinTitle
                                            }
                                        >
                                            Entra con invito di un collega
                                        </Text>

                                        <Text
                                            style={
                                                styles.joinSubtitle
                                            }
                                        >
                                            Un collega della tua azienda ti ha invitato su AIDIT?
                                        </Text>
                                    </View>

                                    <SymbolView
                                        name={{
                                            ios:
                                                'chevron.right',

                                            android:
                                                'chevron_right',

                                            web:
                                                'chevron_right',
                                        }}
                                        tintColor="#6A82A0"
                                        size={
                                            13
                                        }
                                    />
                                </Pressable>
                            </Animated.View>

                            <Animated.View
                                entering={
                                    FadeIn
                                        .duration(
                                            400,
                                        )
                                        .delay(
                                            1030,
                                        )
                                }
                            >
                                <Pressable
                                    accessibilityRole="button"
                                    hitSlop={
                                        10
                                    }
                                    onPress={
                                        handleLogin
                                    }
                                    style={
                                        styles.loginButton
                                    }
                                >
                                    <Text
                                        style={
                                            styles.loginText
                                        }
                                    >
                                        Hai già un account?{' '}

                                        <Text
                                            style={
                                                styles.loginLink
                                            }
                                        >
                                            Accedi
                                        </Text>
                                    </Text>
                                </Pressable>
                            </Animated.View>
                        </View>
                    </ScrollView>
                ) : (
                    <View
                        style={
                            styles.preIntroPlaceholder
                        }
                    />
                )}
            </SafeAreaView>
        </View>
    );
}

const styles =
    StyleSheet.create({
        root: {
            flex:
                1,

            backgroundColor:
                '#F3F8FF',
        },

        safeArea: {
            flex:
                1,
        },

        preIntroPlaceholder: {
            flex:
                1,
        },

        scrollContent: {
            flexGrow:
                1,

            paddingHorizontal:
                24,

            paddingTop:
                8,

            paddingBottom:
                15,
        },

        brand: {
            minHeight:
                48,

            flexDirection:
                'row',

            alignItems:
                'center',

            justifyContent:
                'center',

            gap:
                8,
        },

        brandLogo: {
            width:
                32,

            height:
                32,
        },

        brandText: {
            color:
                AiditColors.navy,

            fontSize:
                11,

            lineHeight:
                14,

            fontWeight:
                '900',

            letterSpacing:
                1.65,
        },

        main: {
            flex:
                1,

            alignItems:
                'center',

            justifyContent:
                'center',

            paddingTop:
                0,

            paddingBottom:
                18,
        },

        agentArea: {
            width:
                104,

            height:
                104,

            alignItems:
                'center',

            justifyContent:
                'center',

            marginBottom:
                11,
        },

        hero: {
            width:
                '100%',

            alignItems:
                'center',
        },

        title: {
            color:
                AiditColors.navy,

            fontSize:
                31,

            lineHeight:
                35,

            fontWeight:
                '900',

            letterSpacing:
                -0.95,

            textAlign:
                'center',
        },

        productCopy: {
            width:
                '100%',

            maxWidth:
                350,

            alignItems:
                'center',

            marginTop:
                15,
        },

        productText: {
            maxWidth:
                340,

            color:
                '#627B9A',

            fontSize:
                14.4,

            lineHeight:
                20.5,

            fontWeight:
                '500',

            textAlign:
                'center',
        },

        promiseBlock: {
            width:
                '100%',

            maxWidth:
                355,

            alignItems:
                'center',

            marginTop:
                27,
        },

        accentLine: {
            width:
                34,

            height:
                3,

            marginBottom:
                17,

            borderRadius:
                99,

            backgroundColor:
                AiditColors.blue,
        },

        promiseLineDark: {
            color:
                AiditColors.navy,

            fontSize:
                25.5,

            lineHeight:
                29,

            fontWeight:
                '900',

            letterSpacing:
                -0.8,

            textAlign:
                'center',
        },

        promiseLineBlue: {
            marginTop:
                -1,

            color:
                AiditColors.blue,

            fontSize:
                25.5,

            lineHeight:
                29,

            fontWeight:
                '900',

            letterSpacing:
                -0.8,

            textAlign:
                'center',
        },

        bottom: {
            width:
                '100%',

            paddingTop:
                8,
        },

        continueAnimation: {
            width:
                '100%',
        },

        continueWrap: {
            width:
                '100%',

            overflow:
                'hidden',

            borderRadius:
                18,

            shadowColor:
                AiditColors.blue,

            shadowOffset: {
                width:
                    0,

                height:
                    8,
            },

            shadowOpacity:
                0.16,

            shadowRadius:
                18,

            elevation:
                5,
        },

        continuePressed: {
            opacity:
                0.82,

            transform: [
                {
                    scale:
                        0.992,
                },
            ],
        },

        continueButton: {
            height:
                56,

            alignItems:
                'center',

            justifyContent:
                'center',

            borderRadius:
                18,
        },

        continueText: {
            color:
                '#FFFFFF',

            fontSize:
                16,

            lineHeight:
                20,

            fontWeight:
                '800',

            letterSpacing:
                -0.05,
        },

        joinButton: {
            minHeight:
                64,

            flexDirection:
                'row',

            alignItems:
                'center',

            gap:
                10,

            marginTop:
                11,

            paddingHorizontal:
                12,

            borderRadius:
                18,

            backgroundColor:
                '#DDEBFC',

            borderWidth:
                1,

            borderColor:
                '#C0D5EF',
        },

        joinIcon: {
            width:
                38,

            height:
                38,

            alignItems:
                'center',

            justifyContent:
                'center',

            flexShrink:
                0,

            borderRadius:
                12,

            backgroundColor:
                'rgba(255,255,255,0.72)',
        },

        joinCopy: {
            flex:
                1,

            minWidth:
                0,
        },

        joinTitle: {
            color:
                '#264B75',

            fontSize:
                12.5,

            lineHeight:
                16,

            fontWeight:
                '900',
        },

        joinSubtitle: {
            marginTop:
                2,

            color:
                '#6D829A',

            fontSize:
                8.6,

            lineHeight:
                12,

            fontWeight:
                '600',
        },

        loginButton: {
            alignSelf:
                'center',

            marginTop:
                9,

            paddingHorizontal:
                12,

            paddingVertical:
                10,
        },

        loginText: {
            color:
                '#7187A2',

            fontSize:
                13,

            lineHeight:
                18,

            fontWeight:
                '500',

            textAlign:
                'center',
        },

        loginLink: {
            color:
                AiditColors.blue,

            fontWeight:
                '800',
        },
    });