import {
    Alert,
    Modal,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import {
    SymbolView,
} from 'expo-symbols';

import {
    Bando,
} from '@/data/demo-bandi';

import {
    CONFINDUSTRIA_BLUE,
    ELECTRIC,
    PAPER,
    getMatchLabel,
    getMatchScore,
} from './bandi-utils';

export function DetailModal({
    bando,
    onClose,
}: {
    bando:
        Bando | null;

    onClose:
        () => void;
}) {
    const expired =
        bando?.status ===
        'expired';

    const score =
        bando
            ? getMatchScore(
                  bando,
              )
            : 0;

    return (
        <Modal
            visible={
                Boolean(
                    bando,
                )
            }
            transparent
            animationType="slide"
            presentationStyle="overFullScreen"
            onRequestClose={
                onClose
            }
        >
            <View
                style={
                    styles.modalRoot
                }
            >
                <Pressable
                    style={
                        styles.modalBackdrop
                    }
                    onPress={
                        onClose
                    }
                />

                {bando ? (
                    <View
                        style={
                            styles.sheet
                        }
                    >
                        <View
                            style={
                                styles.grab
                            }
                        />

                        <View
                            style={
                                styles.sheetTopRow
                            }
                        >
                            <View
                                style={[
                                    styles.detailStatus,

                                    expired &&
                                        styles.detailStatusExpired,
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.detailStatusText,

                                        expired &&
                                            styles.expiredText,
                                    ]}
                                >
                                    {expired
                                        ? 'SCADUTO'
                                        : `${score}% · ${getMatchLabel(
                                              score,
                                          ).toUpperCase()}`}
                                </Text>
                            </View>

                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="Chiudi"
                                onPress={
                                    onClose
                                }
                                style={
                                    styles.closeButton
                                }
                            >
                                <SymbolView
                                    name={{
                                        ios:
                                            'xmark',

                                        android:
                                            'close',

                                        web:
                                            'close',
                                    }}
                                    tintColor={
                                        CONFINDUSTRIA_BLUE
                                    }
                                    size={15}
                                />
                            </Pressable>
                        </View>

                        <Text
                            style={
                                styles.detailCategory
                            }
                        >
                            {bando.category.toUpperCase()}
                        </Text>

                        <Text
                            style={[
                                styles.sheetTitle,

                                expired &&
                                    styles.archiveBandoTitleExpired,
                            ]}
                        >
                            {bando.title}
                        </Text>

                        <Text
                            numberOfLines={
                                1
                            }
                            style={
                                styles.detailSource
                            }
                        >
                            {bando.source}
                        </Text>

                        <View
                            style={
                                styles.detailFacts
                            }
                        >
                            <View
                                style={
                                    styles.detailFact
                                }
                            >
                                <Text
                                    style={
                                        styles.detailFactLabel
                                    }
                                >
                                    Agevolazione
                                </Text>

                                <Text
                                    numberOfLines={
                                        2
                                    }
                                    style={
                                        styles.detailFactValue
                                    }
                                >
                                    {bando.amount}
                                </Text>
                            </View>

                            <View
                                style={
                                    styles.detailFact
                                }
                            >
                                <Text
                                    style={
                                        styles.detailFactLabel
                                    }
                                >
                                    Scadenza
                                </Text>

                                <Text
                                    numberOfLines={
                                        2
                                    }
                                    style={
                                        styles.detailFactValue
                                    }
                                >
                                    {bando.deadline}
                                </Text>
                            </View>
                        </View>

                        <Text
                            numberOfLines={
                                3
                            }
                            style={
                                styles.description
                            }
                        >
                            {bando.description}
                        </Text>

                        <Pressable
                            accessibilityRole="button"
                            onPress={() => {
                                Alert.alert(
                                    'Demo',

                                    'Qui si aprirà il bando sul portale Confindustria di origine.',
                                );
                            }}
                            style={({
                                pressed,
                            }) => [
                                styles.externalButton,

                                expired &&
                                    styles.externalButtonExpired,

                                pressed &&
                                    styles.pressed,
                            ]}
                        >
                            <Text
                                style={
                                    styles.externalText
                                }
                            >
                                Apri su Confindustria
                            </Text>

                            <SymbolView
                                name={{
                                    ios:
                                        'arrow.up.right',

                                    android:
                                        'open_in_new',

                                    web:
                                        'open_in_new',
                                }}
                                tintColor="#FFFFFF"
                                size={14}
                            />
                        </Pressable>
                    </View>
                ) : null}
            </View>
        </Modal>
    );
}

const styles =
    StyleSheet.create({
        archiveBandoTitleExpired: {
            color:
                '#52606F',
        },

        closeButton: {
            width:
                34,

            height:
                34,

            alignItems:
                'center',

            justifyContent:
                'center',

            borderRadius:
                11,

            backgroundColor:
                '#EAF1FA',
        },

        description: {
            marginTop:
                14,

            color:
                '#526A8A',

            fontSize:
                11,

            lineHeight:
                17,

            fontWeight:
                '600',
        },

        detailCategory: {
            marginBottom:
                5,

            color:
                ELECTRIC,

            fontSize:
                7.5,

            fontWeight:
                '900',

            letterSpacing:
                0.8,
        },

        detailFact: {
            flex:
                1,

            minHeight:
                62,

            padding:
                10,

            paddingHorizontal:
                12,

            borderRadius:
                14,

            backgroundColor:
                '#EAF2FD',

            borderWidth:
                1,

            borderColor:
                '#D4E4F7',
        },

        detailFactLabel: {
            color:
                '#7A8EAA',

            fontSize:
                8,

            fontWeight:
                '700',
        },

        detailFactValue: {
            marginTop:
                4,

            color:
                CONFINDUSTRIA_BLUE,

            fontSize:
                10.5,

            lineHeight:
                14,

            fontWeight:
                '900',
        },

        detailFacts: {
            flexDirection:
                'row',

            gap:
                8,

            marginTop:
                17,
        },

        detailSource: {
            marginTop:
                7,

            color:
                '#788CAA',

            fontSize:
                9.5,

            fontWeight:
                '600',
        },

        detailStatus: {
            minHeight:
                25,

            justifyContent:
                'center',

            paddingHorizontal:
                9,

            borderRadius:
                9,

            backgroundColor:
                '#E4EFFF',
        },

        detailStatusExpired: {
            backgroundColor:
                '#ECEFF3',
        },

        detailStatusText: {
            color:
                ELECTRIC,

            fontSize:
                7.5,

            fontWeight:
                '900',

            letterSpacing:
                0.55,
        },

        expiredText: {
            color:
                '#7D8996',
        },

        externalButton: {
            minHeight:
                50,

            flexDirection:
                'row',

            alignItems:
                'center',

            justifyContent:
                'center',

            gap:
                7,

            marginTop:
                17,

            borderRadius:
                14,

            backgroundColor:
                ELECTRIC,

            shadowColor:
                ELECTRIC,

            shadowOpacity:
                0.2,

            shadowRadius:
                8,

            shadowOffset: {
                width:
                    0,

                height:
                    4,
            },
        },

        externalButtonExpired: {
            backgroundColor:
                '#697789',

            shadowOpacity:
                0,
        },

        externalText: {
            color:
                '#FFFFFF',

            fontSize:
                11,

            fontWeight:
                '900',
        },

        grab: {
            width:
                38,

            height:
                4,

            alignSelf:
                'center',

            marginBottom:
                16,

            borderRadius:
                99,

            backgroundColor:
                '#C7D7EA',
        },

        modalBackdrop: {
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

            backgroundColor:
                'rgba(20,58,141,0.22)',
        },

        modalRoot: {
            flex:
                1,

            justifyContent:
                'flex-end',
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

        sheet: {
            paddingHorizontal:
                18,

            paddingTop:
                12,

            paddingBottom:
                34,

            borderTopLeftRadius:
                28,

            borderTopRightRadius:
                28,

            backgroundColor:
                PAPER,

            shadowColor:
                CONFINDUSTRIA_BLUE,

            shadowOpacity:
                0.14,

            shadowRadius:
                22,

            shadowOffset: {
                width:
                    0,

                height:
                    -5,
            },
        },

        sheetTitle: {
            color:
                CONFINDUSTRIA_BLUE,

            fontSize:
                22,

            lineHeight:
                26,

            fontWeight:
                '900',

            letterSpacing:
                -0.5,
        },

        sheetTopRow: {
            flexDirection:
                'row',

            alignItems:
                'center',

            justifyContent:
                'space-between',

            marginBottom:
                11,
        },
    });