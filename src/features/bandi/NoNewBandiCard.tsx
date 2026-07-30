import {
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
    CONFINDUSTRIA_BLUE,
    ELECTRIC,
    MUTED_BLUE,
} from './bandi-utils';

export function NoNewBandiCard() {
    return (
        <View
            style={
                styles.noNewCard
            }
        >
            <LinearGradient
                colors={[
                    '#FFFFFF',
                    '#F2F8FF',
                ]}
                style={
                    StyleSheet.absoluteFill
                }
            />

            <View
                style={
                    styles.noNewStatusIcon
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
                    size={14}
                />
            </View>

            <View
                style={
                    styles.noNewCopy
                }
            >
                <Text
                    style={
                        styles.noNewTitle
                    }
                >
                    Nessun nuovo bando.
                </Text>

                <Text
                    style={
                        styles.noNewText
                    }
                >
                    AIDIT continua a controllare i portali Confindustria per la tua azienda.
                </Text>
            </View>
        </View>
    );
}

const styles =
    StyleSheet.create({
        noNewCard: {
            minHeight:
                142,

            overflow:
                'hidden',

            flexDirection:
                'row',

            alignItems:
                'center',

            gap:
                12,

            padding:
                16,

            borderRadius:
                23,

            backgroundColor:
                '#FFFFFF',

            borderWidth:
                1,

            borderColor:
                '#D2E0F1',

            shadowColor:
                '#6D95CA',

            shadowOpacity:
                0.09,

            shadowRadius:
                12,

            shadowOffset: {
                width:
                    0,

                height:
                    5,
            },
        },

        noNewCopy: {
            flex:
                1,

            minWidth:
                0,
        },

        noNewStatusIcon: {
            width:
                36,

            height:
                36,

            alignItems:
                'center',

            justifyContent:
                'center',

            borderRadius:
                12,

            backgroundColor:
                ELECTRIC,

            shadowColor:
                ELECTRIC,

            shadowOpacity:
                0.18,

            shadowRadius:
                7,
        },

        noNewText: {
            marginTop:
                4,

            color:
                MUTED_BLUE,

            fontSize:
                8,

            lineHeight:
                11.5,

            fontWeight:
                '600',
        },

        noNewTitle: {
            color:
                CONFINDUSTRIA_BLUE,

            fontSize:
                12.5,

            fontWeight:
                '900',
        },
    });