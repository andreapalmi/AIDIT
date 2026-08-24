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

type FormattedFact = {
    label: string;
    value: string;
};

function compactDecimal(
    value:
        string,
) {
    return value
        .replace(
            '.',
            ',',
        )
        .replace(
            /,0+$/,
            '',
        );
}

function formatLargeInteger(
    rawValue:
        string,
) {
    const numeric =
        Number(
            rawValue.replace(
                /[.\s]/g,
                '',
            ),
        );

    if (
        !Number.isFinite(
            numeric,
        )
    ) {
        return rawValue;
    }

    if (
        numeric >=
        1_000_000
    ) {
        const millions =
            numeric /
            1_000_000;

        const compact =
            Number.isInteger(
                millions,
            )
                ? String(
                      millions,
                  )
                : millions.toFixed(
                      1,
                  );

        return `${compactDecimal(
            compact,
        )} mln`;
    }

    if (
        numeric >=
        1_000
    ) {
        const thousands =
            numeric /
            1_000;

        const compact =
            Number.isInteger(
                thousands,
            )
                ? String(
                      thousands,
                  )
                : thousands.toFixed(
                      1,
                  );

        return `${compactDecimal(
            compact,
        )}k`;
    }

    return rawValue;
}

function formatAmountForCard(
    value:
        string,
): FormattedFact {
    const cleaned =
        value
            .replace(
                /\s+/g,
                ' ',
            )
            .trim();

    if (
        !cleaned ||
        /non specificat/i.test(
            cleaned,
        )
    ) {
        return {
            label:
                'AGEVOLAZIONE',

            value:
                'Non specificato',
        };
    }

    const lower =
        cleaned.toLocaleLowerCase(
            'it-IT',
        );

    let label =
        'AGEVOLAZIONE';

    if (
        lower.startsWith(
            'budget complessivo:',
        ) ||
        lower.startsWith(
            'budget:',
        )
    ) {
        label =
            'BUDGET';
    } else if (
        lower.startsWith(
            'massimo per progetto:',
        ) ||
        lower.startsWith(
            'max progetto:',
        )
    ) {
        label =
            'MAX PROGETTO';
    } else if (
        lower.startsWith(
            'per progetto:',
        )
    ) {
        label =
            'PER PROGETTO';
    }

    /*
     * 2 a 10 milioni di euro
     * → €2–10 mln
     */
    const rangeMillions =
        cleaned.match(
            /(\d+(?:[,.]\d+)?)\s*(?:a|–|-|—)\s*(\d+(?:[,.]\d+)?)\s*milion[ei]?/i,
        );

    if (
        rangeMillions
    ) {
        return {
            label,

            value:
                `€${compactDecimal(
                    rangeMillions[
                        1
                    ],
                )}–${compactDecimal(
                    rangeMillions[
                        2
                    ],
                )} mln`,
        };
    }

    /*
     * 85,5 milioni di euro
     * → €85,5 mln
     */
    const singleMillions =
        cleaned.match(
            /(\d+(?:[,.]\d+)?)\s*milion[ei]?/i,
        );

    if (
        singleMillions
    ) {
        return {
            label,

            value:
                `€${compactDecimal(
                    singleMillions[
                        1
                    ],
                )} mln`,
        };
    }

    /*
     * 60%
     * → 60%
     */
    const percentage =
        cleaned.match(
            /(\d{1,3}(?:[,.]\d+)?)\s*%/,
        );

    if (
        percentage
    ) {
        const amount =
            compactDecimal(
                percentage[
                    1
                ],
            );

        return {
            label,

            value:
                /fino a|fino al|massim/i.test(
                    cleaned,
                )
                    ? `Fino al ${amount}%`
                    : `${amount}%`,
        };
    }

    /*
     * 85 500 000
     * → €85,5 mln
     *
     * 60 000 000
     * → €60 mln
     *
     * Qui mettiamo esplicitamente € anche quando
     * la pagina sorgente omette la parola "euro",
     * perché siamo nel campo economico AGEVOLAZIONE.
     */
    const largeInteger =
        cleaned.match(
            /(?:€\s*)?(\d{1,3}(?:[.\s]\d{3}){1,}(?:,\d+)?)/,
        );

    if (
        largeInteger
    ) {
        return {
            label,

            value:
                `€${formatLargeInteger(
                    largeInteger[
                        1
                    ],
                )}`,
        };
    }

    /*
     * €80.000
     */
    const euroValue =
        cleaned.match(
            /€\s*([\d.,]+)/,
        );

    if (
        euroValue
    ) {
        return {
            label,

            value:
                `€${euroValue[1]}`,
        };
    }

    return {
        label,

        value:
            cleaned,
    };
}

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
    const formatted =
        icon ===
        'eurosign'
            ? formatAmountForCard(
                  value,
              )
            : {
                  label,
                  value,
              };

    return (
        <View
            style={
                styles.bandoFact
            }
        >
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
                    size={
                        12
                    }
                />
            </View>

            <View
                style={
                    styles.bandoFactBody
                }
            >
                <Text
                    numberOfLines={
                        1
                    }
                    style={
                        styles.bandoFactLabel
                    }
                >
                    {formatted.label}
                </Text>

                <Text
                    numberOfLines={
                        1
                    }
                    adjustsFontSizeToFit
                    minimumFontScale={
                        0.76
                    }
                    style={
                        styles.bandoFactValue
                    }
                >
                    {formatted.value}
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
                8.8,

            lineHeight:
                10.5,

            fontWeight:
                '900',
        },
    });