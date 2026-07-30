import {
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import {
    SymbolView,
} from 'expo-symbols';

import {
    AiditAgent,
} from '@/components/aidit/AiditAgent';

import {
    ConfindustriaLogo,
} from '@/components/branding/ConfindustriaLogo';

import {
    CONFINDUSTRIA_BLUE,
    ELECTRIC,
    MID_BLUE,
} from './bandi-utils';

export function HomeHeader({
    unreadCount,
    onNotifications,
}: {
    unreadCount:
        number;

    onNotifications:
        () => void;
}) {
    return (
        <View style={styles.header}>
            <View style={styles.brand}>
                <View style={styles.agentGlow}>
                    <AiditAgent
                        size={44}
                    />
                </View>

                <View style={styles.brandCopy}>
                    <Text style={styles.brandName}>
                        AIDIT
                    </Text>

                    <View
                        style={
                            styles.confindustriaSignature
                        }
                    >
                        <ConfindustriaLogo
                            tone="aidit"
                            style={
                                styles.confindustriaLogo
                            }
                        />

                        <Text
                            style={
                                styles.confindustriaText
                            }
                        >
                            CONFINDUSTRIA
                        </Text>
                    </View>
                </View>
            </View>

            <Pressable
                accessibilityRole="button"
                accessibilityLabel="Notifiche"
                onPress={
                    onNotifications
                }
                style={({
                    pressed,
                }) => [
                    styles.bell,

                    pressed &&
                        styles.pressed,
                ]}
            >
                <SymbolView
                    name={{
                        ios:
                            'bell',

                        android:
                            'notifications',

                        web:
                            'notifications',
                    }}
                    tintColor={
                        CONFINDUSTRIA_BLUE
                    }
                    size={19}
                />

                {unreadCount >
                0 ? (
                    <View
                        style={
                            styles.badge
                        }
                    >
                        <Text
                            style={
                                styles.badgeText
                            }
                        >
                            {unreadCount}
                        </Text>
                    </View>
                ) : null}
            </Pressable>
        </View>
    );
}

const styles =
    StyleSheet.create({
        agentGlow: {
            shadowColor:
                ELECTRIC,

            shadowOpacity:
                0.18,

            shadowRadius:
                12,

            shadowOffset: {
                width:
                    0,

                height:
                    2,
            },
        },

        badge: {
            position:
                'absolute',

            top:
                3,

            right:
                3,

            minWidth:
                17,

            height:
                17,

            alignItems:
                'center',

            justifyContent:
                'center',

            paddingHorizontal:
                4,

            borderRadius:
                9,

            backgroundColor:
                ELECTRIC,

            borderWidth:
                1.5,

            borderColor:
                '#FFFFFF',
        },

        badgeText: {
            color:
                '#FFFFFF',

            fontSize:
                7.5,

            lineHeight:
                9,

            fontWeight:
                '900',
        },

        bell: {
            width:
                42,

            height:
                42,

            alignItems:
                'center',

            justifyContent:
                'center',

            borderRadius:
                15,

            backgroundColor:
                'rgba(251,251,253,0.94)',

            borderWidth:
                1,

            borderColor:
                '#D5E1F1',

            shadowColor:
                MID_BLUE,

            shadowOpacity:
                0.13,

            shadowRadius:
                10,

            shadowOffset: {
                width:
                    0,

                height:
                    4,
            },
        },

        brand: {
            flex:
                1,

            flexDirection:
                'row',

            alignItems:
                'center',
        },

        brandCopy: {
            marginLeft:
                8,
        },

        brandName: {
            color:
                CONFINDUSTRIA_BLUE,

            fontSize:
                12,

            lineHeight:
                14,

            fontWeight:
                '900',

            letterSpacing:
                0.8,
        },

        confindustriaLogo: {
            width:
                13,

            height:
                13,

            marginRight:
                4,
        },

        confindustriaSignature: {
            flexDirection:
                'row',

            alignItems:
                'center',

            marginTop:
                2,
        },

        confindustriaText: {
            color:
                '#5876A5',

            fontSize:
                6.6,

            lineHeight:
                8,

            fontWeight:
                '900',

            letterSpacing:
                1.05,
        },

        header: {
            minHeight:
                66,

            flexDirection:
                'row',

            alignItems:
                'center',

            justifyContent:
                'space-between',

            paddingHorizontal:
                18,

            paddingTop:
                8,
        },

        pressed: {
            opacity:
                0.7,

            transform: [
                {
                    scale:
                        0.98,
                },
            ],
        },
    });