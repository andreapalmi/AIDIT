import {
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import {
    SymbolView,
} from 'expo-symbols';

import Animated, {
    FadeIn,
    FadeInDown,
} from 'react-native-reanimated';

import {
    CONFINDUSTRIA_BLUE,
    ELECTRIC,
    MUTED_BLUE,
} from './bandi-utils';

export function ReviewCompletionPage({
    onContinue,
}: {
    onContinue: () => void;
}) {
    return (
        <View
            style={
                styles.root
            }
        >
            <Animated.View
                entering={
                    FadeInDown
                        .duration(
                            420,
                        )
                        .delay(
                            70,
                        )
                }
                style={
                    styles.check
                }
            >
                <SymbolView
                    name={{
                        ios:
                            'checkmark',

                        android:
                            'check',

                        web:
                            'check',
                    }}
                    tintColor="#FFFFFF"
                    size={
                        25
                    }
                />
            </Animated.View>

            <Animated.View
                entering={
                    FadeIn
                        .duration(
                            430,
                        )
                        .delay(
                            150,
                        )
                }
                style={
                    styles.copy
                }
            >
                <Text
                    style={
                        styles.title
                    }
                >
                    Tutto visto!
                </Text>

                <Text
                    style={
                        styles.subtitle
                    }
                >
                    Hai controllato tutti i nuovi bandi.
                </Text>
            </Animated.View>

            <Animated.View
                entering={
                    FadeInDown
                        .duration(
                            440,
                        )
                        .delay(
                            240,
                        )
                }
                style={
                    styles.buttonWrapper
                }
            >
                <Pressable
                    accessibilityRole="button"
                    onPress={
                        onContinue
                    }
                    style={({
                        pressed,
                    }) => [
                        styles.button,

                        pressed &&
                            styles.buttonPressed,
                    ]}
                >
                    <Text
                        style={
                            styles.buttonText
                        }
                    >
                        Continua
                    </Text>

                    <SymbolView
                        name={{
                            ios:
                                'arrow.right',

                            android:
                                'arrow_forward',

                            web:
                                'arrow_forward',
                        }}
                        tintColor="#FFFFFF"
                        size={
                            15
                        }
                    />
                </Pressable>
            </Animated.View>
        </View>
    );
}

const styles =
    StyleSheet.create({
        button: {
            width:
                '100%',

            minHeight:
                52,

            flexDirection:
                'row',

            alignItems:
                'center',

            justifyContent:
                'center',

            gap:
                9,

            borderRadius:
                16,

            backgroundColor:
                ELECTRIC,

            shadowColor:
                ELECTRIC,

            shadowOpacity:
                0.16,

            shadowRadius:
                12,

            shadowOffset: {
                width:
                    0,

                height:
                    6,
            },
        },

        buttonPressed: {
            opacity:
                0.84,

            transform: [
                {
                    scale:
                        0.985,
                },
            ],
        },

        buttonText: {
            color:
                '#FFFFFF',

            fontSize:
                11,

            fontWeight:
                '900',
        },

        buttonWrapper: {
            width:
                '100%',

            maxWidth:
                300,

            marginTop:
                32,
        },

        check: {
            width:
                68,

            height:
                68,

            alignItems:
                'center',

            justifyContent:
                'center',

            marginBottom:
                23,

            borderRadius:
                21,

            backgroundColor:
                ELECTRIC,

            shadowColor:
                ELECTRIC,

            shadowOpacity:
                0.21,

            shadowRadius:
                17,

            shadowOffset: {
                width:
                    0,

                height:
                    7,
            },
        },

        copy: {
            alignItems:
                'center',
        },

        root: {
            width:
                '100%',

            alignItems:
                'center',

            justifyContent:
                'center',
        },

        subtitle: {
            marginTop:
                8,

            color:
                MUTED_BLUE,

            fontSize:
                10,

            lineHeight:
                14,

            fontWeight:
                '600',

            textAlign:
                'center',
        },

        title: {
            color:
                CONFINDUSTRIA_BLUE,

            fontSize:
                30,

            lineHeight:
                34,

            fontWeight:
                '900',

            letterSpacing:
                -0.8,

            textAlign:
                'center',
        },
    });