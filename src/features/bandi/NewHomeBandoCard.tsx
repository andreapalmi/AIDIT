import {
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import {
    LinearGradient,
} from 'expo-linear-gradient';

import {
    SymbolView,
} from 'expo-symbols';

import {
    ConfindustriaLogo,
} from '@/components/branding/ConfindustriaLogo';

import {
    Bando,
} from '@/data/demo-bandi';

import {
    CONFINDUSTRIA_BLUE,
    ELECTRIC,
    MID_BLUE,
    TEXT_BLUE,
    formatCompactDeadline,
    getBandoSymbol,
    getMatchLabel,
    getMatchScore,
} from './bandi-utils';

export function NewHomeBandoCard({
    bando,
    saved,
    onOpen,
    onToggleSaved,
}: {
    bando:
        Bando;

    saved:
        boolean;

    onOpen:
        (
            bando:
                Bando,
        ) => void;

    onToggleSaved:
        (
            bandoId:
                number,
        ) => void;
}) {
    const score =
        getMatchScore(
            bando,
        );

    return (
        <Pressable
            onPress={() => {
                onOpen(
                    bando,
                );
            }}
            style={({
                pressed,
            }) => [
                styles.newHomeCard,

                pressed &&
                    styles.cardPressed,
            ]}
        >
            <LinearGradient
                colors={[
                    '#FFFFFF',
                    '#F9FCFF',
                    '#ECF5FF',
                ]}
                locations={[
                    0,
                    0.58,
                    1,
                ]}
                style={
                    StyleSheet.absoluteFill
                }
            />

            <View
                pointerEvents="none"
                style={
                    styles.cardGlow
                }
            />

            <ConfindustriaLogo
                tone="aidit"
                style={
                    styles.newHomeWatermark
                }
            />

            <View
                style={
                    styles.newHomeCardTop
                }
            >
                <View
                    style={
                        styles.categoryIconSmall
                    }
                >
                    <SymbolView
                        name={
                            getBandoSymbol(
                                bando.category,
                            )
                        }
                        tintColor={
                            ELECTRIC
                        }
                        size={17}
                    />
                </View>

                <View
                    style={
                        styles.newMiniBadge
                    }
                >
                    <View
                        style={
                            styles.newMiniDot
                        }
                    />

                    <Text
                        numberOfLines={1}
                        style={
                            styles.newMiniText
                        }
                    >
                        {`NUOVO · ${bando.verificationLabel.toUpperCase()}`}
                    </Text>
                </View>

                <Pressable
                    hitSlop={8}
                    onPress={(
                        event,
                    ) => {
                        event.stopPropagation();

                        onToggleSaved(
                            bando.id,
                        );
                    }}
                    style={[
                        styles.saveButton,

                        saved &&
                            styles.saveButtonActive,
                    ]}
                >
                    <SymbolView
                        name={{
                            ios:
                                saved
                                    ? 'bookmark.fill'
                                    : 'bookmark',

                            android:
                                'bookmark',

                            web:
                                'bookmark',
                        }}
                        tintColor={
                            saved
                                ? '#FFFFFF'
                                : ELECTRIC
                        }
                        size={14}
                    />
                </Pressable>
            </View>

            <Text
                style={
                    styles.newHomeCategory
                }
            >
                {bando.category.toUpperCase()}
            </Text>

            <Text
                numberOfLines={3}
                style={
                    styles.newHomeTitle
                }
            >
                {bando.title}
            </Text>

            <View
                style={
                    styles.newHomeFooter
                }
            >
                <View
                    style={
                        styles.matchCompact
                    }
                >
                    <Text
                        style={
                            styles.matchCompactScore
                        }
                    >
                        {score === null ? '—' : `${score}%`}
                    </Text>

                    <Text
                        style={
                            styles.matchCompactLabel
                        }
                    >
                        {getMatchLabel(
                            score,
                        )}
                    </Text>
                </View>

                <View
                    style={
                        styles.deadlineCompact
                    }
                >
                    <SymbolView
                        name={{
                            ios:
                                'calendar',

                            android:
                                'calendar_month',

                            web:
                                'calendar_month',
                        }}
                        tintColor={
                            MID_BLUE
                        }
                        size={11}
                    />

                    <Text
                        numberOfLines={2}
                        style={
                            styles.deadlineCompactText
                        }
                    >
                        {formatCompactDeadline(
                            bando,
                        )}
                    </Text>
                </View>
            </View>
        </Pressable>
    );
}

const styles =
    StyleSheet.create({
        cardGlow: {
            position:
                'absolute',

            top:
                -46,

            left:
                68,

            width:
                175,

            height:
                120,

            borderRadius:
                70,

            backgroundColor:
                'rgba(158,192,241,0.16)',
        },

        cardPressed: {
            opacity:
                0.78,

            transform: [
                {
                    scale:
                        0.992,
                },
            ],
        },

        categoryIconSmall: {
            width:
                34,

            height:
                34,

            alignItems:
                'center',

            justifyContent:
                'center',

            borderRadius:
                12,

            backgroundColor:
                '#EEF6FF',

            borderWidth:
                1,

            borderColor:
                '#D2E4FA',
        },

        deadlineCompact: {
            maxWidth:
                '58%',

            flexDirection:
                'row',

            alignItems:
                'center',

            justifyContent:
                'flex-end',

            gap:
                4,
        },

        deadlineCompactText: {
            flexShrink:
                1,

            color:
                '#59759B',

            fontSize:
                7.4,

            lineHeight:
                9.4,

            fontWeight:
                '800',

            textAlign:
                'right',
        },

        matchCompact: {
            minHeight:
                25,

            flexDirection:
                'row',

            alignItems:
                'center',

            gap:
                5,

            paddingHorizontal:
                8,

            borderRadius:
                9,

            backgroundColor:
                '#EAF3FF',

            borderWidth:
                1,

            borderColor:
                '#D5E6FC',
        },

        matchCompactLabel: {
            color:
                TEXT_BLUE,

            fontSize:
                7.2,

            fontWeight:
                '800',
        },

        matchCompactScore: {
            color:
                ELECTRIC,

            fontSize:
                8,

            fontWeight:
                '900',
        },

        newHomeCard: {
            height:
                170,

            overflow:
                'hidden',

            padding:
                14,

            borderRadius:
                23,

            backgroundColor:
                '#FFFFFF',

            borderWidth:
                1,

            borderColor:
                '#CFDDF0',

            shadowColor:
                '#6D95CA',

            shadowOpacity:
                0.15,

            shadowRadius:
                14,

            shadowOffset: {
                width:
                    0,

                height:
                    6,
            },
        },

        newHomeCardTop: {
            flexDirection:
                'row',

            alignItems:
                'center',
        },

        newHomeCategory: {
            marginTop:
                9,

            color:
                MID_BLUE,

            fontSize:
                6.5,

            lineHeight:
                8,

            fontWeight:
                '900',

            letterSpacing:
                0.85,
        },

        newHomeFooter: {
            flexDirection:
                'row',

            alignItems:
                'center',

            justifyContent:
                'space-between',

            gap:
                8,

            marginTop:
                'auto',
        },

        newHomeTitle: {
            maxWidth:
                '88%',

            marginTop:
                4,

            color:
                CONFINDUSTRIA_BLUE,

            fontSize:
                16.5,

            lineHeight:
                20,

            fontWeight:
                '900',

            letterSpacing:
                -0.38,
        },

        newHomeWatermark: {
            position:
                'absolute',

            right:
                -14,

            bottom:
                -18,

            width:
                104,

            height:
                104,

            opacity:
                0.055,
        },

        newMiniBadge: {
            flexDirection:
                'row',

            alignItems:
                'center',

            gap:
                5,

            marginLeft:
                8,

            minHeight:
                24,

            paddingHorizontal:
                8,

            borderRadius:
                9,

            backgroundColor:
                'rgba(10,103,239,0.08)',
        },

        newMiniDot: {
            width:
                5,

            height:
                5,

            borderRadius:
                3,

            backgroundColor:
                ELECTRIC,
        },

        newMiniText: {
            color:
                ELECTRIC,

            fontSize:
                6.3,

            fontWeight:
                '900',

            letterSpacing:
                0.7,
        },

        saveButton: {
            width:
                31,

            height:
                31,

            alignItems:
                'center',

            justifyContent:
                'center',

            marginLeft:
                'auto',

            borderRadius:
                10,

            backgroundColor:
                '#F0F6FE',

            borderWidth:
                1,

            borderColor:
                '#D5E4F7',
        },

        saveButtonActive: {
            backgroundColor:
                ELECTRIC,

            borderColor:
                ELECTRIC,
        },
    });