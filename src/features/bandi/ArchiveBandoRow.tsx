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
    Bando,
} from '@/data/demo-bandi';

import {
    CONFINDUSTRIA_BLUE,
    ELECTRIC,
    formatCompactDate,
    getBandoSymbol,
    getMatchLabel,
    getMatchScore,
    isSemanticDeadlineValue,
} from './bandi-utils';

export function ArchiveBandoRow({
    bando,
    saved,
    onOpen,
    onToggleSaved,
}: {
    bando: Bando;
    saved: boolean;
    onOpen: (bando: Bando) => void;
    onToggleSaved: (bandoId: number) => void;
}) {
    const expired =
        bando.status ===
        'expired';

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
                styles.card,

                pressed &&
                    styles.cardPressed,
            ]}
        >
            <LinearGradient
                colors={
                    expired
                        ? [
                              '#E5EAF1',
                              '#D7DFE9',
                          ]
                        : [
                              '#DDEBFC',
                              '#C8DCF6',
                          ]
                }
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
                style={[
                    styles.accent,

                    expired &&
                        styles.accentExpired,
                ]}
            />

            <View
                style={[
                    styles.sectorIcon,

                    expired &&
                        styles.sectorIconExpired,
                ]}
            >
                <SymbolView
                    name={
                        getBandoSymbol(
                            bando.category,
                        )
                    }
                    tintColor={
                        expired
                            ? '#687789'
                            : ELECTRIC
                    }
                    size={
                        16
                    }
                />
            </View>

            <View
                style={
                    styles.body
                }
            >
                <Text
                    numberOfLines={
                        1
                    }
                    style={[
                        styles.category,

                        expired &&
                            styles.categoryExpired,
                    ]}
                >
                    {bando.category.toUpperCase()}
                </Text>

                <Text
                    numberOfLines={
                        2
                    }
                    style={[
                        styles.title,

                        expired &&
                            styles.titleExpired,
                    ]}
                >
                    {bando.title}
                </Text>

                <View
                    style={
                        styles.metaRow
                    }
                >
                    <View
                        style={[
                            styles.matchBadge,

                            expired &&
                                styles.matchBadgeExpired,
                        ]}
                    >
                        <Text
                            style={[
                                styles.matchText,

                                expired &&
                                    styles.metaExpired,
                            ]}
                        >
                            {score === null
                                ? 'Da valutare'
                                : `${score}% · ${getMatchLabel(score)}`}
                        </Text>
                    </View>

                    <Text
                        numberOfLines={
                            1
                        }
                        style={[
                            styles.deadline,

                            expired &&
                                styles.metaExpired,
                        ]}
                    >
                        {expired
                            ? 'Scaduto'
                            : isSemanticDeadlineValue(
                                  bando.deadlineValue,
                              )
                              ? bando.deadline
                              : `Scade ${formatCompactDate(
                                    bando.deadlineValue,
                                )}`}
                    </Text>
                </View>
            </View>

            <View
                style={
                    styles.actions
                }
            >
                <Pressable
                    hitSlop={
                        8
                    }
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

                        expired &&
                            styles.saveButtonExpired,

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
                                : expired
                                  ? '#657485'
                                  : CONFINDUSTRIA_BLUE
                        }
                        size={
                            13
                        }
                    />
                </Pressable>

                <SymbolView
                    name={{
                        ios:
                            'chevron.right',

                        android:
                            'chevron_right',

                        web:
                            'chevron_right',
                    }}
                    tintColor={
                        expired
                            ? '#7E8A98'
                            : '#5175A5'
                    }
                    size={
                        13
                    }
                />
            </View>
        </Pressable>
    );
}

const styles =
    StyleSheet.create({
        accent: {
            position:
                'absolute',

            top:
                15,

            bottom:
                15,

            left:
                0,

            width:
                4,

            borderTopRightRadius:
                4,

            borderBottomRightRadius:
                4,

            backgroundColor:
                ELECTRIC,
        },

        accentExpired: {
            backgroundColor:
                '#8391A2',
        },

        actions: {
            flexDirection:
                'row',

            alignItems:
                'center',

            gap:
                5,

            marginLeft:
                7,
        },

        body: {
            flex:
                1,

            minWidth:
                0,
        },

        card: {
            minHeight:
                104,

            overflow:
                'hidden',

            flexDirection:
                'row',

            alignItems:
                'center',

            paddingHorizontal:
                12,

            paddingVertical:
                11,

            paddingLeft:
                14,

            borderRadius:
                20,

            borderWidth:
                1,

            borderColor:
                'rgba(143,174,212,0.58)',
        },

        cardPressed: {
            opacity:
                0.82,

            transform: [
                {
                    scale:
                        0.993,
                },
            ],
        },

        category: {
            color:
                ELECTRIC,

            fontSize:
                6.4,

            lineHeight:
                8,

            fontWeight:
                '900',

            letterSpacing:
                0.82,
        },

        categoryExpired: {
            color:
                '#69798B',
        },

        deadline: {
            flexShrink:
                1,

            color:
                '#365B8A',

            fontSize:
                7.1,

            fontWeight:
                '900',
        },

        matchBadge: {
            minHeight:
                22,

            alignItems:
                'center',

            justifyContent:
                'center',

            paddingHorizontal:
                7,

            borderRadius:
                8,

            backgroundColor:
                'rgba(230,248,239,0.88)',

            borderWidth:
                1,

            borderColor:
                'rgba(185,226,204,0.86)',
        },

        matchBadgeExpired: {
            backgroundColor:
                'rgba(236,239,243,0.72)',

            borderColor:
                'rgba(197,205,214,0.82)',
        },

        matchText: {
            color:
                '#2A7653',

            fontSize:
                6.9,

            fontWeight:
                '900',
        },

        metaExpired: {
            color:
                '#6E7A88',
        },

        metaRow: {
            flexDirection:
                'row',

            alignItems:
                'center',

            flexWrap:
                'wrap',

            gap:
                7,

            marginTop:
                8,
        },

        saveButton: {
            width:
                30,

            height:
                30,

            alignItems:
                'center',

            justifyContent:
                'center',

            borderRadius:
                10,

            backgroundColor:
                'rgba(255,255,255,0.46)',

            borderWidth:
                1,

            borderColor:
                'rgba(134,168,210,0.54)',
        },

        saveButtonActive: {
            backgroundColor:
                ELECTRIC,

            borderColor:
                ELECTRIC,
        },

        saveButtonExpired: {
            backgroundColor:
                'rgba(255,255,255,0.34)',

            borderColor:
                'rgba(157,169,183,0.50)',
        },

        sectorIcon: {
            width:
                40,

            height:
                40,

            alignItems:
                'center',

            justifyContent:
                'center',

            flexShrink:
                0,

            marginRight:
                11,

            borderRadius:
                13,

            backgroundColor:
                'rgba(255,255,255,0.48)',

            borderWidth:
                1,

            borderColor:
                'rgba(140,177,222,0.60)',
        },

        sectorIconExpired: {
            backgroundColor:
                'rgba(255,255,255,0.35)',

            borderColor:
                'rgba(165,176,190,0.55)',
        },

        title: {
            marginTop:
                4,

            color:
                CONFINDUSTRIA_BLUE,

            fontSize:
                12.2,

            lineHeight:
                15.3,

            fontWeight:
                '900',

            letterSpacing:
                -0.18,
        },

        titleExpired: {
            color:
                '#4F5D6D',
        },
    });