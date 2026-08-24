import {
    Modal,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import {
    LinearGradient,
} from 'expo-linear-gradient';

import {
    AiditColors,
} from '@/constants/aidit-theme';

type CodeRouteHelpModalProps = {
    visible: boolean;

    title: string;

    message: string;

    actionLabel: string;

    onGoToCorrectSection: () => void;

    onClose: () => void;
};

export function CodeRouteHelpModal({
    visible,
    title,
    message,
    actionLabel,
    onGoToCorrectSection,
    onClose,
}: CodeRouteHelpModalProps) {
    return (
        <Modal
            visible={
                visible
            }
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={
                onClose
            }
        >
            <View
                style={
                    styles.backdrop
                }
            >
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Chiudi"
                    onPress={
                        onClose
                    }
                    style={
                        StyleSheet.absoluteFill
                    }
                />

                <View
                    style={
                        styles.card
                    }
                >
                    <View
                        style={
                            styles.icon
                        }
                    >
                        <Text
                            style={
                                styles.iconText
                            }
                        >
                            i
                        </Text>
                    </View>

                    <Text
                        style={
                            styles.title
                        }
                    >
                        {title}
                    </Text>

                    <Text
                        style={
                            styles.message
                        }
                    >
                        {message}
                    </Text>

                    <Pressable
                        accessibilityRole="button"
                        onPress={
                            onGoToCorrectSection
                        }
                        style={({
                            pressed,
                        }) => [
                            styles.primaryWrap,

                            pressed &&
                                styles.pressed,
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
                                styles.primaryButton
                            }
                        >
                            <Text
                                style={
                                    styles.primaryText
                                }
                            >
                                {actionLabel}
                            </Text>
                        </LinearGradient>
                    </Pressable>

                    <Pressable
                        accessibilityRole="button"
                        onPress={
                            onClose
                        }
                        style={({
                            pressed,
                        }) => [
                            styles.secondaryButton,

                            pressed &&
                                styles.pressed,
                        ]}
                    >
                        <Text
                            style={
                                styles.secondaryText
                            }
                        >
                            Resta qui
                        </Text>
                    </Pressable>
                </View>
            </View>
        </Modal>
    );
}

const styles =
    StyleSheet.create({
        backdrop: {
            flex:
                1,

            alignItems:
                'center',

            justifyContent:
                'center',

            paddingHorizontal:
                24,

            backgroundColor:
                'rgba(7, 24, 49, 0.34)',
        },

        card: {
            width:
                '100%',

            maxWidth:
                370,

            alignItems:
                'center',

            paddingTop:
                26,

            paddingHorizontal:
                22,

            paddingBottom:
                18,

            borderRadius:
                24,

            backgroundColor:
                '#FFFFFF',

            borderWidth:
                1,

            borderColor:
                '#DCE8F5',

            shadowColor:
                '#0A2A55',

            shadowOpacity:
                0.16,

            shadowRadius:
                30,

            shadowOffset: {
                width:
                    0,

                height:
                    14,
            },

            elevation:
                12,
        },

        icon: {
            width:
                44,

            height:
                44,

            alignItems:
                'center',

            justifyContent:
                'center',

            marginBottom:
                14,

            borderRadius:
                14,

            backgroundColor:
                '#E7F0FF',
        },

        iconText: {
            color:
                AiditColors.blue,

            fontSize:
                20,

            lineHeight:
                24,

            fontWeight:
                '900',
        },

        title: {
            color:
                AiditColors.navy,

            fontSize:
                19,

            lineHeight:
                24,

            fontWeight:
                '900',

            letterSpacing:
                -0.35,

            textAlign:
                'center',
        },

        message: {
            maxWidth:
                305,

            marginTop:
                8,

            color:
                '#6F8297',

            fontSize:
                12,

            lineHeight:
                18,

            fontWeight:
                '600',

            textAlign:
                'center',
        },

        primaryWrap: {
            width:
                '100%',

            marginTop:
                22,

            overflow:
                'hidden',

            borderRadius:
                16,
        },

        primaryButton: {
            minHeight:
                52,

            alignItems:
                'center',

            justifyContent:
                'center',

            paddingHorizontal:
                16,

            borderRadius:
                16,
        },

        primaryText: {
            color:
                '#FFFFFF',

            fontSize:
                12,

            lineHeight:
                16,

            fontWeight:
                '900',
        },

        secondaryButton: {
            minHeight:
                42,

            alignItems:
                'center',

            justifyContent:
                'center',

            marginTop:
                6,

            paddingHorizontal:
                16,
        },

        secondaryText: {
            color:
                '#72869C',

            fontSize:
                10.5,

            lineHeight:
                14,

            fontWeight:
                '800',
        },

        pressed: {
            opacity:
                0.76,

            transform: [
                {
                    scale:
                        0.99,
                },
            ],
        },
    });