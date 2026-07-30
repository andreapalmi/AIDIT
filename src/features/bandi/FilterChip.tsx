import {
    Pressable,
    StyleSheet,
    Text,
} from 'react-native';

import { SymbolView } from 'expo-symbols';

import {
    CONFINDUSTRIA_BLUE,
} from './bandi-utils';

export function FilterChip({
    label,
    selected,
    onPress,
}: {
    label: string;
    selected: boolean;
    onPress: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{
                selected,
            }}
            onPress={
                onPress
            }
            style={({
                pressed,
            }) => [
                styles.filterChip,

                selected &&
                    styles.filterChipSelected,

                pressed &&
                    styles.filterChipPressed,
            ]}
        >
            {selected ? (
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
                        9
                    }
                />
            ) : null}

            <Text
                style={[
                    styles.filterChipText,

                    selected &&
                        styles.filterChipTextSelected,
                ]}
            >
                {label}
            </Text>
        </Pressable>
    );
}

const styles =
    StyleSheet.create({
        filterChip: {
            minHeight:
                31,

            flexDirection:
                'row',

            alignItems:
                'center',

            gap:
                5,

            paddingHorizontal:
                10,

            paddingVertical:
                6,

            borderRadius:
                11,

            backgroundColor:
                'rgba(232,241,252,0.88)',

            borderWidth:
                1,

            borderColor:
                '#B8CDE7',
        },

        filterChipPressed: {
            opacity:
                0.72,

            transform: [
                {
                    scale:
                        0.98,
                },
            ],
        },

        filterChipSelected: {
            backgroundColor:
                CONFINDUSTRIA_BLUE,

            borderColor:
                CONFINDUSTRIA_BLUE,
        },

        filterChipText: {
            color:
                '#3D628E',

            fontSize:
                8,

            fontWeight:
                '800',
        },

        filterChipTextSelected: {
            color:
                '#FFFFFF',

            fontWeight:
                '900',
        },
    });