import {
    StyleSheet,
    Text,
    View,
} from 'react-native';

import {
    SymbolView,
} from 'expo-symbols';

import {
    ELECTRIC,
    TEXT_BLUE,
} from './bandi-utils';

export function BandoFact({
    icon,
    label,
    value,
}: {
    icon:
        | 'eurosign'
        | 'calendar';

    label:
        string;

    value:
        string;
}) {
    return (
        <View style={styles.bandoFact}>
            <View
                style={
                    styles.bandoFactIcon
                }
            >
                <SymbolView
                    name={{
                        ios:
                            icon,

                        android:
                            icon ===
                            'eurosign'
                                ? 'euro'
                                : 'calendar_month',

                        web:
                            icon ===
                            'eurosign'
                                ? 'euro'
                                : 'calendar_month',
                    }}
                    tintColor={
                        ELECTRIC
                    }
                    size={12}
                />
            </View>

            <View
                style={
                    styles.bandoFactBody
                }
            >
                <Text
                    style={
                        styles.bandoFactLabel
                    }
                >
                    {label}
                </Text>

                <Text
                    numberOfLines={2}
                    style={
                        styles.bandoFactValue
                    }
                >
                    {value}
                </Text>
            </View>
        </View>
    );
}

const styles =
    StyleSheet.create({
        bandoFact: {
            flex:
                1,

            minHeight:
                55,

            flexDirection:
                'row',

            alignItems:
                'center',

            gap:
                7,

            padding:
                8,

            borderRadius:
                14,

            backgroundColor:
                'rgba(229,239,253,0.82)',

            borderWidth:
                1,

            borderColor:
                '#D3E2F5',
        },

        bandoFactBody: {
            flex:
                1,

            minWidth:
                0,
        },

        bandoFactIcon: {
            width:
                27,

            height:
                27,

            alignItems:
                'center',

            justifyContent:
                'center',

            borderRadius:
                9,

            backgroundColor:
                '#FFFFFF',
        },

        bandoFactLabel: {
            color:
                '#7A91AE',

            fontSize:
                5.8,

            fontWeight:
                '900',

            letterSpacing:
                0.62,
        },

        bandoFactValue: {
            marginTop:
                2,

            color:
                TEXT_BLUE,

            fontSize:
                7.9,

            lineHeight:
                10.5,

            fontWeight:
                '800',
        },
    });