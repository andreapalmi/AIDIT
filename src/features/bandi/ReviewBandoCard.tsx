import {
    Image,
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
    Bando,
} from '@/data/demo-bandi';

import {
    CONFINDUSTRIA_BLUE,
    ELECTRIC,
    getBandoSymbol,
    getMatchLabel,
    getMatchScore,
} from './bandi-utils';

import {
    BandoFact,
} from './BandoFact';

const CONFINDUSTRIA_WATERMARK =
    require(
        '../../../assets/confindustria-logo-transparent.png',
    );

export function ReviewBandoCard({
    bando,
    saved,
    cardHeight,
    onToggleSaved,
    onOpen,
}: {
    bando: Bando;
    saved: boolean;
    cardHeight: number;
    hasNext: boolean;
    onToggleSaved: (bandoId: number) => void;
    onOpen: (bando: Bando) => void;
}) {
    const score =
        getMatchScore(
            bando,
        );

    return (
        <View
            style={[
                styles.card,

                {
                    height:
                        cardHeight,
                },
            ]}
        >
            {/*
             * Blu più presente.
             *
             * Rimane chiaro/premium,
             * ma non sembra più quasi bianco.
             */}
            <LinearGradient
                pointerEvents="none"
                colors={[
                    '#F5FAFF',
                    '#E8F3FF',
                    '#DCEBFC',
                ]}
                locations={[
                    0,
                    0.54,
                    1,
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
                    styles.topLight
                }
            />

            <View
                pointerEvents="none"
                style={
                    styles.watermarkWrap
                }
            >
                <Image
                    source={
                        CONFINDUSTRIA_WATERMARK
                    }
                    resizeMode="contain"
                    style={
                        styles.watermarkLogo
                    }
                />
            </View>

            <View
                style={
                    styles.topRow
                }
            >
                <View
                    style={
                        styles.categoryGroup
                    }
                >
                    <View
                        style={
                            styles.categoryIcon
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
                            size={
                                18
                            }
                        />
                    </View>

                    <Text
                        numberOfLines={
                            1
                        }
                        style={
                            styles.category
                        }
                    >
                        {bando.category.toUpperCase()}
                    </Text>
                </View>

                <Pressable
                    hitSlop={
                        8
                    }
                    onPress={() => {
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
                                : CONFINDUSTRIA_BLUE
                        }
                        size={
                            14
                        }
                    />
                </Pressable>
            </View>

            <Text
                numberOfLines={
                    3
                }
                style={
                    styles.title
                }
            >
                {bando.title}
            </Text>

            <View
                style={
                    styles.matchBadge
                }
            >
                <View
                    style={
                        styles.matchDot
                    }
                />

                <Text
                    style={
                        styles.matchScore
                    }
                >
                    {score === null ? '—' : `${score}%`}
                </Text>

                <Text
                    style={
                        styles.matchText
                    }
                >
                    {`${getMatchLabel(
                        score,
                    )} · ${bando.verificationLabel}`}
                </Text>
            </View>

            <View
                style={
                    styles.divider
                }
            />

            <View
                style={
                    styles.facts
                }
            >
                <BandoFact
                    icon="eurosign"
                    label="AGEVOLAZIONE"
                    value={
                        bando.amount
                    }
                />

                <BandoFact
                    icon="calendar"
                    label="SCADENZA"
                    value={
                        bando.deadline
                    }
                />
            </View>

            <Pressable
                onPress={() => {
                    onOpen(
                        bando,
                    );
                }}
                style={({
                    pressed,
                }) => [
                    styles.openButton,

                    pressed &&
                        styles.openButtonPressed,
                ]}
            >
                <Text
                    style={
                        styles.openButtonText
                    }
                >
                    Apri bando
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
                        14
                    }
                />
            </Pressable>
        </View>
    );
}

const styles =
    StyleSheet.create({
        card: {
            width:
                '100%',

            overflow:
                'hidden',

            padding:
                16,

            borderRadius:
                24,

            backgroundColor:
                '#E8F3FF',

            borderWidth:
                1,

            borderColor:
                '#C6DBF3',
        },

        category: {
            flexShrink:
                1,

            color:
                '#607C9E',

            fontSize:
                6.8,

            fontWeight:
                '900',

            letterSpacing:
                0.9,
        },

        categoryGroup: {
            flex:
                1,

            minWidth:
                0,

            flexDirection:
                'row',

            alignItems:
                'center',

            gap:
                8,
        },

        categoryIcon: {
            width:
                36,

            height:
                36,

            alignItems:
                'center',

            justifyContent:
                'center',

            borderRadius:
                11,

            backgroundColor:
                'rgba(255,255,255,0.72)',

            borderWidth:
                1,

            borderColor:
                'rgba(199,218,241,0.9)',
        },

        divider: {
            height:
                StyleSheet.hairlineWidth,

            marginTop:
                13,

            marginBottom:
                11,

            backgroundColor:
                '#CADDEE',
        },

        facts: {
            flexDirection:
                'row',

            gap:
                7,

            marginTop:
                'auto',

            zIndex:
                3,
        },

        matchBadge: {
            alignSelf:
                'flex-start',

            minHeight:
                28,

            flexDirection:
                'row',

            alignItems:
                'center',

            gap:
                5,

            marginTop:
                10,

            paddingHorizontal:
                9,

            borderRadius:
                9,

            backgroundColor:
                'rgba(236,248,241,0.94)',

            borderWidth:
                1,

            borderColor:
                '#D2EDDD',

            zIndex:
                3,
        },

        matchDot: {
            width:
                5,

            height:
                5,

            borderRadius:
                3,

            backgroundColor:
                '#258557',
        },

        matchScore: {
            color:
                '#177249',

            fontSize:
                8.4,

            fontWeight:
                '900',
        },

        matchText: {
            color:
                '#47725E',

            fontSize:
                7.5,

            fontWeight:
                '800',
        },

        openButton: {
            minHeight:
                46,

            flexDirection:
                'row',

            alignItems:
                'center',

            justifyContent:
                'center',

            gap:
                8,

            marginTop:
                10,

            borderRadius:
                13,

            backgroundColor:
                ELECTRIC,

            zIndex:
                3,
        },

        openButtonPressed: {
            opacity:
                0.84,

            transform: [
                {
                    scale:
                        0.985,
                },
            ],
        },

        openButtonText: {
            color:
                '#FFFFFF',

            fontSize:
                9.7,

            fontWeight:
                '900',
        },

        saveButton: {
            width:
                36,

            height:
                36,

            alignItems:
                'center',

            justifyContent:
                'center',

            marginLeft:
                9,

            borderRadius:
                11,

            backgroundColor:
                'rgba(255,255,255,0.74)',

            borderWidth:
                1,

            borderColor:
                '#CADDEE',

            zIndex:
                3,
        },

        saveButtonActive: {
            backgroundColor:
                ELECTRIC,

            borderColor:
                ELECTRIC,
        },

        title: {
            maxWidth:
                '98%',

            marginTop:
                16,

            color:
                CONFINDUSTRIA_BLUE,

            fontSize:
                20,

            lineHeight:
                23,

            fontWeight:
                '900',

            letterSpacing:
                -0.48,

            zIndex:
                3,
        },

        topLight: {
            position:
                'absolute',

            top:
                0,

            left:
                0,

            right:
                0,

            height:
                '38%',

            backgroundColor:
                'rgba(255,255,255,0.15)',
        },

        topRow: {
            flexDirection:
                'row',

            alignItems:
                'center',

            justifyContent:
                'space-between',

            zIndex:
                3,
        },

        watermarkWrap: {
            position:
                'absolute',

            top:
                94,

            right:
                -14,

            width:
                142,

            height:
                142,

            alignItems:
                'center',

            justifyContent:
                'center',

            zIndex:
                1,
        },

        watermarkLogo: {
            width:
                106,

            height:
                106,

            opacity:
                0.36,

            tintColor:
                '#FFFFFF',
        },
    });