import { useMemo, useState } from 'react';

import {
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from 'react-native';

import { SymbolView } from 'expo-symbols';

import { AiditColors } from '@/constants/aidit-theme';

export type SelectionDropdownOption = {
    id: string;
    label: string;
    description?: string;
};

type Props = {
    options: SelectionDropdownOption[];
    selectedIds: string[];
    onSelect: (id: string) => void;
    placeholder?: string;
    multiple?: boolean;
    maxVisibleLabels?: number;
};

export function SelectionDropdown({
    options,
    selectedIds,
    onSelect,
    placeholder = 'Seleziona',
    multiple = true,
    maxVisibleLabels = 2,
}: Props) {
    const [open, setOpen] = useState(false);
    const { height } = useWindowDimensions();

    const selectedLabels = useMemo(
        () =>
            options
                .filter((option) =>
                    selectedIds.includes(option.id),
                )
                .map((option) => option.label),
        [options, selectedIds],
    );

    const summary = useMemo(() => {
        if (selectedLabels.length === 0) {
            return placeholder;
        }

        if (selectedLabels.length <= maxVisibleLabels) {
            return selectedLabels.join(', ');
        }

        return `${selectedLabels.length} selezionati`;
    }, [
        maxVisibleLabels,
        placeholder,
        selectedLabels,
    ]);

    const panelHeight = Math.min(
        520,
        Math.max(
            360,
            height * 0.58,
        ),
    );

    function handleSelect(id: string) {
        onSelect(id);
    }

    return (
        <View style={styles.root}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={placeholder}
                onPress={() => setOpen(true)}
                style={({ pressed }) => [
                    styles.trigger,

                    selectedIds.length > 0 &&
                        styles.triggerSelected,

                    open &&
                        styles.triggerOpen,

                    pressed &&
                        styles.pressed,
                ]}
            >
                <Text
                    numberOfLines={1}
                    style={[
                        styles.triggerText,

                        selectedIds.length > 0 &&
                            styles.triggerTextSelected,
                    ]}
                >
                    {summary}
                </Text>

                <View style={styles.chevronBox}>
                    <SymbolView
                        name={{
                            ios: 'chevron.down',
                            android: 'expand_more',
                            web: 'expand_more',
                        }}
                        tintColor={
                            selectedIds.length > 0
                                ? AiditColors.blue
                                : '#6F839B'
                        }
                        size={14}
                    />
                </View>
            </Pressable>

            <Modal
                visible={open}
                transparent
                statusBarTranslucent
                animationType="fade"
                presentationStyle="overFullScreen"
                onRequestClose={() => setOpen(false)}
            >
                <View style={styles.modalRoot}>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Chiudi selezione"
                        onPress={() => setOpen(false)}
                        style={styles.backdrop}
                    />

                    <View
                        style={[
                            styles.panel,

                            {
                                height: panelHeight,
                            },
                        ]}
                    >
                        <View style={styles.panelHandle} />

                        <View style={styles.panelHeader}>
                            <View style={styles.panelHeaderCopy}>
                                <Text
                                    numberOfLines={1}
                                    style={styles.panelTitle}
                                >
                                    {placeholder}
                                </Text>

                                <Text style={styles.panelMeta}>
                                    {multiple
                                        ? selectedIds.length === 1
                                            ? '1 selezionato'
                                            : `${selectedIds.length} selezionati`
                                        : 'Scegli una voce'}
                                </Text>
                            </View>
                        </View>

                        <ScrollView
                            style={styles.optionsScroll}
                            contentContainerStyle={
                                styles.optionsContent
                            }
                            showsVerticalScrollIndicator
                            nestedScrollEnabled
                        >
                            {options.map((option, index) => {
                                const selected =
                                    selectedIds.includes(
                                        option.id,
                                    );

                                return (
                                    <Pressable
                                        key={option.id}
                                        onPress={() =>
                                            handleSelect(
                                                option.id,
                                            )
                                        }
                                        style={({ pressed }) => [
                                            styles.optionRow,

                                            index > 0 &&
                                                styles.optionRowBorder,

                                            selected &&
                                                styles.optionRowSelected,

                                            pressed &&
                                                styles.optionPressed,
                                        ]}
                                    >
                                        <View
                                            style={
                                                styles.optionCopy
                                            }
                                        >
                                            <Text
                                                style={[
                                                    styles.optionLabel,

                                                    selected &&
                                                        styles.optionLabelSelected,
                                                ]}
                                            >
                                                {option.label}
                                            </Text>

                                            {option.description ? (
                                                <Text
                                                    style={
                                                        styles.optionDescription
                                                    }
                                                >
                                                    {
                                                        option.description
                                                    }
                                                </Text>
                                            ) : null}
                                        </View>

                                        <View
                                            style={[
                                                styles.selectionMark,

                                                !multiple &&
                                                    styles.selectionMarkRadio,

                                                selected &&
                                                    styles.selectionMarkSelected,
                                            ]}
                                        >
                                            {selected ? (
                                                multiple ? (
                                                    <Text
                                                        style={
                                                            styles.checkText
                                                        }
                                                    >
                                                        ✓
                                                    </Text>
                                                ) : (
                                                    <View
                                                        style={
                                                            styles.radioInner
                                                        }
                                                    />
                                                )
                                            ) : null}
                                        </View>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>

                        <View style={styles.panelFooter}>
                            <Pressable
                                accessibilityRole="button"
                                onPress={() => setOpen(false)}
                                style={({ pressed }) => [
                                    styles.confirmButton,

                                    pressed &&
                                        styles.confirmButtonPressed,
                                ]}
                            >
                                <Text
                                    style={
                                        styles.confirmButtonText
                                    }
                                >
                                    OK
                                </Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        width: '100%',
    },

    trigger: {
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 14,
        borderRadius: 15,
        borderWidth: 1,
        borderColor: '#D8E3EF',
        backgroundColor: 'rgba(255,255,255,0.86)',
    },

    triggerSelected: {
        borderColor: 'rgba(13,99,243,0.25)',
        backgroundColor: 'rgba(247,251,255,0.97)',
    },

    triggerOpen: {
        borderColor: 'rgba(13,99,243,0.38)',
    },

    triggerText: {
        flex: 1,
        minWidth: 0,
        color: '#8A9AAF',
        fontSize: 13,
        lineHeight: 18,
        fontWeight: '600',
    },

    triggerTextSelected: {
        color: AiditColors.navy,
        fontWeight: '700',
    },

    chevronBox: {
        width: 26,
        height: 26,
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        borderRadius: 9,
        backgroundColor: 'rgba(13,99,243,0.065)',
    },

    modalRoot: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(5,19,39,0.28)',
    },

    /*
     * Prima usava StyleSheet.absoluteFillObject.
     * Le coordinate esplicite fanno la stessa cosa
     * senza il problema TypeScript evidenziato.
     */
    backdrop: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
    },

    panel: {
        width: '100%',
        overflow: 'hidden',
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        backgroundColor: '#F8FBFF',
        borderTopWidth: 1,
        borderColor: 'rgba(127,161,202,0.24)',
        shadowColor: '#081D3C',
        shadowOffset: {
            width: 0,
            height: -8,
        },
        shadowOpacity: 0.13,
        shadowRadius: 26,
        elevation: 18,
    },

    panelHandle: {
        width: 38,
        height: 4,
        alignSelf: 'center',
        marginTop: 9,
        borderRadius: 99,
        backgroundColor: '#CBD7E5',
    },

    panelHeader: {
        minHeight: 68,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 8,
        paddingBottom: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: '#DDE7F2',
    },

    panelHeaderCopy: {
        flex: 1,
        minWidth: 0,
    },

    panelTitle: {
        color: AiditColors.navy,
        fontSize: 18,
        lineHeight: 23,
        fontWeight: '900',
        letterSpacing: -0.35,
    },

    panelMeta: {
        marginTop: 3,
        color: '#7890AB',
        fontSize: 10,
        lineHeight: 14,
        fontWeight: '600',
    },

    optionsScroll: {
        flex: 1,
    },

    optionsContent: {
        paddingHorizontal: 16,
        paddingVertical: 8,
    },

    optionRow: {
        minHeight: 54,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 10,
        paddingVertical: 10,
        borderRadius: 13,
    },

    optionRowBorder: {
        marginTop: 2,
    },

    optionRowSelected: {
        backgroundColor: '#EAF3FF',
    },

    optionPressed: {
        opacity: 0.72,
    },

    optionCopy: {
        flex: 1,
        minWidth: 0,
    },

    optionLabel: {
        color: '#536A83',
        fontSize: 12.5,
        lineHeight: 17,
        fontWeight: '700',
    },

    optionLabelSelected: {
        color: AiditColors.blue,
        fontWeight: '900',
    },

    optionDescription: {
        marginTop: 3,
        color: '#8595A8',
        fontSize: 9.5,
        lineHeight: 13,
        fontWeight: '500',
    },

    selectionMark: {
        width: 23,
        height: 23,
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        borderRadius: 7,
        borderWidth: 1.4,
        borderColor: '#B9C8D8',
        backgroundColor: '#FFFFFF',
    },

    selectionMarkRadio: {
        borderRadius: 12,
    },

    selectionMarkSelected: {
        borderColor: AiditColors.blue,
        backgroundColor: '#FFFFFF',
    },

    checkText: {
        color: AiditColors.blue,
        fontSize: 12,
        lineHeight: 14,
        fontWeight: '900',
    },

    radioInner: {
        width: 9,
        height: 9,
        borderRadius: 5,
        backgroundColor: AiditColors.blue,
    },

    panelFooter: {
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: 18,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: '#DDE7F2',
        backgroundColor: '#F8FBFF',
    },

    confirmButton: {
        height: 50,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 16,
        backgroundColor: AiditColors.blue,
        shadowColor: AiditColors.blue,
        shadowOffset: {
            width: 0,
            height: 7,
        },
        shadowOpacity: 0.14,
        shadowRadius: 14,
        elevation: 4,
    },

    confirmButtonPressed: {
        opacity: 0.82,
        transform: [
            {
                scale: 0.992,
            },
        ],
    },

    confirmButtonText: {
        color: '#FFFFFF',
        fontSize: 15,
        lineHeight: 19,
        fontWeight: '900',
    },

    pressed: {
        opacity: 0.76,
    },
});