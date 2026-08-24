import { SelectionDropdown, } from '@/components/forms/SelectionDropdown';
import { AiditSecondaryHeader, } from '@/components/navigation/AiditSecondaryHeader';
import { AiditColors, } from '@/constants/aidit-theme';
import { useAuth, type CompanySize, } from '@/context/AuthContext';
import { db, } from '@/lib/firebase';
import { LinearGradient, } from 'expo-linear-gradient';
import { Redirect, } from 'expo-router';
import { SymbolView, } from 'expo-symbols';
import { EmailAuthProvider, deleteUser, reauthenticateWithCredential, updateProfile, } from 'firebase/auth';
import { collection, doc, onSnapshot, serverTimestamp, updateDoc, writeBatch, } from 'firebase/firestore';
import { useCallback, useEffect, useMemo, useState, } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, } from 'react-native';
import Animated, { Easing, FadeInDown, FadeInRight, } from 'react-native-reanimated';
import { SafeAreaView, } from 'react-native-safe-area-context';

type Option = {
id: string;
label: string;
};

type MatchingProfile = {
operatingRegions: string[];
companySize: CompanySize;
sectors: string[];
interests: string[];
opportunityRegions: string[];
useOperatingRegions: boolean;
};

type OrganizationData = {
name: string;
vatNumber: string;
matchingProfile: MatchingProfile;
};

type Panel = 'account' | 'company' | 'access' | null;

type DestructiveAction = 'account' | 'company' | null;

const entranceEasing = Easing.bezier(0.22, 1, 0.36, 1);

const REGIONS: Option[] = [
{ id: 'abruzzo', label: 'Abruzzo' },
{ id: 'basilicata', label: 'Basilicata' },
{ id: 'calabria', label: 'Calabria' },
{ id: 'campania', label: 'Campania' },
{ id: 'emilia-romagna', label: 'Emilia-Romagna' },
{ id: 'friuli-venezia-giulia', label: 'Friuli-Venezia Giulia' },
{ id: 'lazio', label: 'Lazio' },
{ id: 'liguria', label: 'Liguria' },
{ id: 'lombardia', label: 'Lombardia' },
{ id: 'marche', label: 'Marche' },
{ id: 'molise', label: 'Molise' },
{ id: 'piemonte', label: 'Piemonte' },
{ id: 'puglia', label: 'Puglia' },
{ id: 'sardegna', label: 'Sardegna' },
{ id: 'sicilia', label: 'Sicilia' },
{ id: 'toscana', label: 'Toscana' },
{ id: 'trentino-alto-adige', label: 'Trentino-Alto Adige' },
{ id: 'umbria', label: 'Umbria' },
{ id: 'valle-d-aosta', label: "Valle d'Aosta" },
{ id: 'veneto', label: 'Veneto' },
];

const COMPANY_SIZES: {
id: CompanySize;
label: string;
}[] = [
{ id: 'micro', label: 'Micro' },
{ id: 'small', label: 'Piccola' },
{ id: 'medium', label: 'Media' },
{ id: 'large', label: 'Grande' },
];

const SECTORS: Option[] = [
{ id: 'manufacturing', label: 'Manifattura' },
{ id: 'steel-metals', label: 'Siderurgia e metalli' },
{ id: 'mechanics', label: 'Meccanica' },
{ id: 'automotive', label: 'Automotive' },
{ id: 'chemicals-pharma', label: 'Chimica e farmaceutica' },
{ id: 'food', label: 'Alimentare' },
{ id: 'fashion-furniture', label: 'Moda, tessile e arredo' },
{ id: 'construction-materials', label: 'Costruzioni e materiali' },
{ id: 'energy-utilities', label: 'Energia e utilities' },
{ id: 'ict-digital', label: 'ICT e digitale' },
{ id: 'logistics', label: 'Logistica e trasporti' },
{ id: 'business-services', label: 'Servizi alle imprese' },
{ id: 'other', label: 'Altro' },
];

const INTERESTS: Option[] = [
{ id: 'all', label: 'Tutte le opportunità' },
{ id: 'investments', label: 'Investimenti e macchinari' },
{ id: 'digitalization', label: 'Digitalizzazione' },
{ id: 'energy', label: 'Energia' },
{ id: 'sustainability', label: 'Sostenibilità' },
{ id: 'innovation-rd', label: 'Innovazione e R&S' },
{ id: 'training', label: 'Formazione' },
{ id: 'hiring', label: 'Assunzioni' },
{ id: 'internationalization', label: 'Internazionalizzazione' },
];

const HOW_FLOW = [
{
icon: 'magnifyingglass',
label: 'Cerca',
},
{
icon: 'line.3.horizontal.decrease',
label: 'Seleziona',
},
{
icon: 'bell.fill',
label: 'Avvisa',
},
] as const;

function cleanStringArray(values: string[]) {
return [
...new Set(values
.map((value) => value.trim())
.filter(Boolean)),
];
}

function getLabel(options: Option[], id: string) {
return (options.find((option) => option.id === id)?.label ?? id);
}

function getLabels(options: Option[], ids: string[]) {
return ids.map((id) => getLabel(options, id));
}

function getCompanySizeLabel(value: CompanySize) {
return (COMPANY_SIZES.find((option) => option.id === value)?.label ?? value);
}

function toggleValue(values: string[], value: string) {
if (values.includes(value)) {
return values.filter((item) => item !== value);
}

return [
    ...values,
    value,
];

}

function getErrorMessage(error: unknown) {
const code = (error as {
code?: string;
})?.code;

switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
        return 'La password inserita non è corretta.';

    case 'auth/too-many-requests':
        return 'Troppi tentativi. Riprova tra qualche minuto.';

    case 'auth/network-request-failed':
        return 'Controlla la connessione e riprova.';

    case 'auth/requires-recent-login':
        return 'Per sicurezza, esci e accedi di nuovo prima di riprovare.';

    case 'permission-denied':
    case 'firestore/permission-denied':
        return 'AIDIT non ha il permesso di completare questa operazione.';

    default:
        return 'Qualcosa non ha funzionato. Riprova tra poco.';
}

}

type CategoryCardProps = {
icon: string;
title: string;
description: string;
onPress: () => void;
featured?: boolean;
last?: boolean;
};

function CategoryCard({
icon,
title,
description,
onPress,
featured = false,
last = false,
}: CategoryCardProps) {
return (
<Pressable
accessibilityRole="button"
onPress={onPress}
style={({ pressed }) => [
styles.categoryCard,
featured && styles.categoryCardFeatured,
!last && styles.categoryCardBorder,
pressed && styles.pressed,
]}
>
<View
style={[
styles.categoryIcon,
featured && styles.categoryIconFeatured,
]}
>
<SymbolView
name={{
ios: icon,
android: icon,
web: icon,
} as any}
tintColor={
featured
? '#173E73'
: AiditColors.blue
}
size={17}
/>
</View>

        <View style={styles.categoryBody}>
            <Text
                style={[
                    styles.categoryTitle,
                    featured && styles.categoryTitleFeatured,
                ]}
            >
                {title}
            </Text>

            <Text
                style={[
                    styles.categoryDescription,
                    featured && styles.categoryDescriptionFeatured,
                ]}
            >
                {description}
            </Text>
        </View>

        <View
            style={[
                styles.categoryChevron,
                featured && styles.categoryChevronFeatured,
            ]}
        >
            <SymbolView
                name={{
                    ios: 'chevron.right',
                    android: 'chevron_right',
                    web: 'chevron_right',
                }}
                tintColor={
                    featured
                        ? '#173E73'
                        : '#879CB3'
                }
                size={12}
            />
        </View>
    </Pressable>
);

}

type InfoRowProps = {
label: string;
value: string;
last?: boolean;
};

function InfoRow({
label,
value,
last = false,
}: InfoRowProps) {
return (
<View
style={[
styles.infoRow,
!last && styles.infoRowBorder,
]}
>
<Text style={styles.infoLabel}>
{label}
</Text>

        <Text style={styles.infoValue}>
            {value}
        </Text>
    </View>
);

}

type ChoiceChipProps = {
label: string;
selected: boolean;
onPress: () => void;
};

function ChoiceChip({
label,
selected,
onPress,
}: ChoiceChipProps) {
return (
<Pressable
accessibilityRole="button"
accessibilityState={{
selected,
}}
onPress={onPress}
style={({ pressed }) => [
styles.choiceChip,
selected && styles.choiceChipSelected,
pressed && styles.pressed,
]}
>
{selected ? (
<SymbolView
name={{
ios: 'checkmark',
android: 'check',
web: 'check',
}}
tintColor={AiditColors.blue}
size={12}
/>
) : null}

        <Text
            style={[
                styles.choiceChipText,
                selected && styles.choiceChipTextSelected,
            ]}
        >
            {label}
        </Text>
    </Pressable>
);

}

export default function ProfileScreen() {
const {
user,
profile,
ready,
profileReady,
logout,
resetPassword,
} = useAuth();

const organizationId =
    profile?.organizationId ?? '';

const [
    organization,
    setOrganization,
] = useState<OrganizationData | null>(null);

const [
    organizationReady,
    setOrganizationReady,
] = useState(false);

const [
    memberCount,
    setMemberCount,
] = useState(0);

const [
    activePanel,
    setActivePanel,
] = useState<Panel>(null);

const [
    howModalVisible,
    setHowModalVisible,
] = useState(false);

const [
    savingName,
    setSavingName,
] = useState(false);

const [
    nameDraft,
    setNameDraft,
] = useState('');

const [
    companyEditing,
    setCompanyEditing,
] = useState(false);

const [
    savingConfig,
    setSavingConfig,
] = useState(false);

const [
    companyNameDraft,
    setCompanyNameDraft,
] = useState('');

const [
    operatingRegionsDraft,
    setOperatingRegionsDraft,
] = useState<string[]>([]);

const [
    companySizeDraft,
    setCompanySizeDraft,
] = useState<CompanySize>('micro');

const [
    sectorsDraft,
    setSectorsDraft,
] = useState<string[]>([]);

const [
    interestsDraft,
    setInterestsDraft,
] = useState<string[]>([
    'all',
]);

const [
    opportunityRegionsDraft,
    setOpportunityRegionsDraft,
] = useState<string[]>([]);

const [
    useOperatingRegionsDraft,
    setUseOperatingRegionsDraft,
] = useState(true);

const [
    destructiveAction,
    setDestructiveAction,
] = useState<DestructiveAction>(null);

const [
    destructivePassword,
    setDestructivePassword,
] = useState('');

const [
    deleteConfirmation,
    setDeleteConfirmation,
] = useState('');

const [
    destructiveBusy,
    setDestructiveBusy,
] = useState(false);

useEffect(() => {
    if (!organizationId) {
        setOrganization(null);
        setOrganizationReady(true);
        setMemberCount(0);
        return;
    }

    setOrganizationReady(false);

    const organizationRef =
        doc(
            db,
            'organizations',
            organizationId,
        );

    const membersRef =
        collection(
            db,
            'organizations',
            organizationId,
            'members',
        );

    const unsubscribeOrganization =
        onSnapshot(
            organizationRef,
            (snapshot) => {
                if (!snapshot.exists()) {
                    setOrganization(null);
                    setOrganizationReady(true);
                    return;
                }

                const data =
                    snapshot.data();

                const rawMatchingProfile =
                    data.matchingProfile ?? {};

                let companySize: CompanySize =
                    'micro';

                if (
                    rawMatchingProfile.companySize === 'small' ||
                    rawMatchingProfile.companySize === 'medium' ||
                    rawMatchingProfile.companySize === 'large'
                ) {
                    companySize =
                        rawMatchingProfile.companySize;
                }

                setOrganization({
                    name:
                        typeof data.name === 'string'
                            ? data.name
                            : '',

                    vatNumber:
                        typeof data.vatNumber === 'string'
                            ? data.vatNumber
                            : organizationId,

                    matchingProfile: {
                        operatingRegions:
                            Array.isArray(
                                rawMatchingProfile.operatingRegions,
                            )
                                ? rawMatchingProfile.operatingRegions.filter(
                                      (
                                          item: unknown,
                                      ): item is string =>
                                          typeof item === 'string',
                                  )
                                : [],

                        companySize,

                        sectors:
                            Array.isArray(
                                rawMatchingProfile.sectors,
                            )
                                ? rawMatchingProfile.sectors.filter(
                                      (
                                          item: unknown,
                                      ): item is string =>
                                          typeof item === 'string',
                                  )
                                : [],

                        interests:
                            Array.isArray(
                                rawMatchingProfile.interests,
                            )
                                ? rawMatchingProfile.interests.filter(
                                      (
                                          item: unknown,
                                      ): item is string =>
                                          typeof item === 'string',
                                  )
                                : [
                                      'all',
                                  ],

                        opportunityRegions:
                            Array.isArray(
                                rawMatchingProfile.opportunityRegions,
                            )
                                ? rawMatchingProfile.opportunityRegions.filter(
                                      (
                                          item: unknown,
                                      ): item is string =>
                                          typeof item === 'string',
                                  )
                                : [],

                        useOperatingRegions:
                            rawMatchingProfile.useOperatingRegions !==
                            false,
                    },
                });

                setOrganizationReady(true);
            },
            () => {
                setOrganization(null);
                setOrganizationReady(true);
            },
        );

    const unsubscribeMembers =
        onSnapshot(
            membersRef,
            (snapshot) => {
                setMemberCount(snapshot.size);
            },
            () => {
                setMemberCount(0);
            },
        );

    return () => {
        unsubscribeOrganization();
        unsubscribeMembers();
    };
}, [
    organizationId,
]);

const displayName =
    profile?.displayName ||
    user?.displayName ||
    'Utente AIDIT';

const email =
    profile?.email ||
    user?.email ||
    '';

const operatingRegionsText =
    useMemo(() => {
        if (!organization) {
            return '—';
        }

        return (
            getLabels(
                REGIONS,
                organization.matchingProfile.operatingRegions,
            ).join(', ') ||
            '—'
        );
    }, [
        organization,
    ]);

const sectorsText =
    useMemo(() => {
        if (!organization) {
            return '—';
        }

        return (
            getLabels(
                SECTORS,
                organization.matchingProfile.sectors,
            ).join(', ') ||
            '—'
        );
    }, [
        organization,
    ]);

const interestsText =
    useMemo(() => {
        if (!organization) {
            return '—';
        }

        return (
            getLabels(
                INTERESTS,
                organization.matchingProfile.interests,
            ).join(', ') ||
            '—'
        );
    }, [
        organization,
    ]);

const opportunityRegionsText =
    useMemo(() => {
        if (!organization) {
            return '—';
        }

        if (
            organization.matchingProfile.useOperatingRegions
        ) {
            return 'Dove opera l’azienda';
        }

        return (
            getLabels(
                REGIONS,
                organization.matchingProfile.opportunityRegions,
            ).join(', ') ||
            '—'
        );
    }, [
        organization,
    ]);

const openAccountPanel =
    useCallback(() => {
        setNameDraft(displayName);
        setActivePanel('account');
    }, [
        displayName,
    ]);

const startCompanyEditing =
    useCallback(() => {
        setActivePanel('company');

        if (!organization) {
            setCompanyEditing(false);
            return;
        }

        setCompanyNameDraft(
            organization.name,
        );

        setOperatingRegionsDraft([
            ...organization.matchingProfile.operatingRegions,
        ]);

        setCompanySizeDraft(
            organization.matchingProfile.companySize,
        );

        setSectorsDraft([
            ...organization.matchingProfile.sectors,
        ]);

        setInterestsDraft(
            organization.matchingProfile.interests.length > 0
                ? [
                      ...organization.matchingProfile.interests,
                  ]
                : [
                      'all',
                  ],
        );

        setOpportunityRegionsDraft([
            ...organization.matchingProfile.opportunityRegions,
        ]);

        setUseOperatingRegionsDraft(
            organization.matchingProfile.useOperatingRegions,
        );

        setCompanyEditing(true);
    }, [
        organization,
    ]);

const closePanel =
    useCallback(() => {
        if (
            savingName ||
            savingConfig
        ) {
            return;
        }

        setCompanyEditing(false);
        setActivePanel(null);
    }, [
        savingConfig,
        savingName,
    ]);

const saveDisplayName =
    useCallback(async () => {
        const cleanName =
            nameDraft.trim();

        if (
            cleanName.length < 2
        ) {
            Alert.alert(
                'Nome non valido',
                'Inserisci nome e cognome.',
            );
            return;
        }

        if (
            !user ||
            !organizationId
        ) {
            return;
        }

        setSavingName(true);

        try {
            const batch =
                writeBatch(db);

            batch.update(
                doc(
                    db,
                    'users',
                    user.uid,
                ),
                {
                    displayName:
                        cleanName,
                },
            );

            batch.update(
                doc(
                    db,
                    'organizations',
                    organizationId,
                    'members',
                    user.uid,
                ),
                {
                    displayName:
                        cleanName,
                },
            );

            await batch.commit();

            await updateProfile(
                user,
                {
                    displayName:
                        cleanName,
                },
            );

            Alert.alert(
                'Salvato',
                'Nome aggiornato.',
            );
        } catch (error) {
            Alert.alert(
                'Non siamo riusciti a salvare',
                getErrorMessage(error),
            );
        } finally {
            setSavingName(false);
        }
    }, [
        nameDraft,
        organizationId,
        user,
    ]);

const sendPasswordReset =
    useCallback(async () => {
        if (!email) {
            return;
        }

        try {
            await resetPassword(email);

            Alert.alert(
                'Email inviata',
                `Abbiamo inviato il link a ${email}.`,
            );
        } catch (error) {
            Alert.alert(
                'Invio non riuscito',
                getErrorMessage(error),
            );
        }
    }, [
        email,
        resetPassword,
    ]);

const toggleInterest =
    useCallback(
        (
            id: string,
        ) => {
            setInterestsDraft(
                (current) => {
                    if (
                        id === 'all'
                    ) {
                        return [
                            'all',
                        ];
                    }

                    const withoutAll =
                        current.filter(
                            (item) =>
                                item !== 'all',
                        );

                    const next =
                        toggleValue(
                            withoutAll,
                            id,
                        );

                    return next.length > 0
                        ? next
                        : [
                              'all',
                          ];
                },
            );
        },
        [],
    );

const saveConfiguration =
    useCallback(async () => {
        const cleanCompanyName =
            companyNameDraft.trim();

        const cleanOperatingRegions =
            cleanStringArray(
                operatingRegionsDraft,
            );

        const cleanSectors =
            cleanStringArray(
                sectorsDraft,
            );

        const cleanInterests =
            cleanStringArray(
                interestsDraft,
            );

        const cleanOpportunityRegions =
            cleanStringArray(
                useOperatingRegionsDraft
                    ? cleanOperatingRegions
                    : opportunityRegionsDraft,
            );

        if (
            cleanCompanyName.length < 2
        ) {
            Alert.alert(
                'Nome azienda',
                'Inserisci il nome dell’azienda.',
            );
            return;
        }

        if (
            cleanOperatingRegions.length < 1
        ) {
            Alert.alert(
                'Regioni operative',
                'Seleziona almeno una regione.',
            );
            return;
        }

        if (
            cleanSectors.length < 1
        ) {
            Alert.alert(
                'Settori',
                'Seleziona almeno un settore.',
            );
            return;
        }

        if (
            cleanInterests.length < 1
        ) {
            Alert.alert(
                'Bandi',
                'Seleziona almeno una tipologia.',
            );
            return;
        }

        if (
            cleanOpportunityRegions.length < 1
        ) {
            Alert.alert(
                'Territorio',
                'Seleziona almeno un territorio.',
            );
            return;
        }

        if (!organizationId) {
            return;
        }

        setSavingConfig(true);

        try {
            await updateDoc(
                doc(
                    db,
                    'organizations',
                    organizationId,
                ),
                {
                    name:
                        cleanCompanyName,

                    matchingProfile: {
                        operatingRegions:
                            cleanOperatingRegions,

                        companySize:
                            companySizeDraft,

                        sectors:
                            cleanSectors,

                        interests:
                            cleanInterests,

                        opportunityRegions:
                            cleanOpportunityRegions,

                        useOperatingRegions:
                            useOperatingRegionsDraft,
                    },

                    updatedAt:
                        serverTimestamp(),
                },
            );

            setCompanyEditing(false);
        } catch (error) {
            Alert.alert(
                'Non siamo riusciti a salvare',
                getErrorMessage(error),
            );
        } finally {
            setSavingConfig(false);
        }
    }, [
        companyNameDraft,
        companySizeDraft,
        interestsDraft,
        operatingRegionsDraft,
        opportunityRegionsDraft,
        organizationId,
        sectorsDraft,
        useOperatingRegionsDraft,
    ]);

const handleLogout =
    useCallback(() => {
        Alert.alert(
            'Esci da AIDIT',
            'Vuoi uscire dal tuo account?',
            [
                {
                    text:
                        'Annulla',
                    style:
                        'cancel',
                },
                {
                    text:
                        'Esci',
                    onPress: () => {
                        void logout();
                    },
                },
            ],
        );
    }, [
        logout,
    ]);

const openDestructiveAction =
    useCallback(
        (
            action:
                Exclude<
                    DestructiveAction,
                    null
                >,
        ) => {
            if (
                action === 'account' &&
                memberCount <= 1
            ) {
                Alert.alert(
                    'Sei l’unico utente dell’azienda',
                    'Per non lasciare l’azienda senza accessi, elimina direttamente azienda e account.',
                    [
                        {
                            text:
                                'Annulla',
                            style:
                                'cancel',
                        },
                        {
                            text:
                                'Elimina azienda',
                            style:
                                'destructive',
                            onPress: () => {
                                setActivePanel(null);
                                setDestructivePassword('');
                                setDeleteConfirmation('');
                                setDestructiveAction('company');
                            },
                        },
                    ],
                );
                return;
            }

            if (
                action === 'company' &&
                memberCount > 1
            ) {
                Alert.alert(
                    'Ci sono altri colleghi',
                    'Completeremo questa cancellazione quando collegheremo gli inviti reali, così da rimuovere correttamente tutti gli accessi.',
                );
                return;
            }

            setActivePanel(null);
            setDestructivePassword('');
            setDeleteConfirmation('');
            setDestructiveAction(action);
        },
        [
            memberCount,
        ],
    );

const closeDestructiveModal =
    useCallback(() => {
        if (destructiveBusy) {
            return;
        }

        setDestructiveAction(null);
        setDestructivePassword('');
        setDeleteConfirmation('');
    }, [
        destructiveBusy,
    ]);

const reauthenticate =
    useCallback(async () => {
        if (!user?.email) {
            throw new Error(
                'auth/missing-email',
            );
        }

        const credential =
            EmailAuthProvider.credential(
                user.email,
                destructivePassword,
            );

        await reauthenticateWithCredential(
            user,
            credential,
        );
    }, [
        destructivePassword,
        user,
    ]);

const deleteCurrentAccount =
    useCallback(async () => {
        if (
            !user ||
            !organizationId
        ) {
            return;
        }

        setDestructiveBusy(true);

        try {
            await reauthenticate();

            const batch =
                writeBatch(db);

            batch.delete(
                doc(
                    db,
                    'organizations',
                    organizationId,
                    'members',
                    user.uid,
                ),
            );

            batch.delete(
                doc(
                    db,
                    'users',
                    user.uid,
                ),
            );

            await batch.commit();
            await deleteUser(user);
            setDestructiveAction(null);
        } catch (error) {
            Alert.alert(
                'Account non eliminato',
                getErrorMessage(error),
            );
        } finally {
            setDestructiveBusy(false);
        }
    }, [
        organizationId,
        reauthenticate,
        user,
    ]);

const deleteCurrentCompany =
    useCallback(async () => {
        if (
            !user ||
            !organizationId
        ) {
            return;
        }

        if (
            deleteConfirmation
                .trim()
                .toUpperCase() !== 'ELIMINA'
        ) {
            Alert.alert(
                'Conferma richiesta',
                'Scrivi ELIMINA per confermare.',
            );
            return;
        }

        setDestructiveBusy(true);

        try {
            await reauthenticate();

            const batch =
                writeBatch(db);

            batch.delete(
                doc(
                    db,
                    'organizationActivations',
                    organizationId,
                ),
            );

            batch.delete(
                doc(
                    db,
                    'organizations',
                    organizationId,
                    'members',
                    user.uid,
                ),
            );

            batch.delete(
                doc(
                    db,
                    'users',
                    user.uid,
                ),
            );

            batch.delete(
                doc(
                    db,
                    'organizations',
                    organizationId,
                ),
            );

            await batch.commit();
            await deleteUser(user);
            setDestructiveAction(null);
        } catch (error) {
            Alert.alert(
                'Azienda non eliminata',
                getErrorMessage(error),
            );
        } finally {
            setDestructiveBusy(false);
        }
    }, [
        deleteConfirmation,
        organizationId,
        reauthenticate,
        user,
    ]);

if (
    ready &&
    !user
) {
    return (
        <Redirect
            href="/welcome"
        />
    );
}

if (
    ready &&
    user &&
    profileReady &&
    !profile?.organizationId
) {
    return (
        <Redirect
            href="/access"
        />
    );
}

if (
    !ready ||
    (
        user &&
        !profileReady
    )
) {
    return (
        <View style={styles.loadingPage}>
            <ActivityIndicator
                size="small"
                color={AiditColors.blue}
            />
        </View>
    );
}

return (
    <View style={styles.root}>
        <LinearGradient
            colors={[
                '#FBFCFE',
                '#F5F9FE',
                '#ECF4FE',
            ]}
            locations={[
                0,
                0.54,
                1,
            ]}
            start={{
                x: 0,
                y: 0.45,
            }}
            end={{
                x: 1,
                y: 0.45,
            }}
            style={StyleSheet.absoluteFill}
        />

        <View
            pointerEvents="none"
            style={styles.rightAmbient}
        />

        <SafeAreaView
            style={styles.safeArea}
            edges={[
                'top',
            ]}
        >
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.mainContent}
            >
                <Animated.View
                    entering={
                        FadeInRight
                            .duration(430)
                            .delay(35)
                            .easing(entranceEasing)
                    }
                >
                    <AiditSecondaryHeader
                        current="profile"
                        title="Profilo"
                        description="Account, azienda e accessi in un unico posto."
                    />
                </Animated.View>

                <Animated.View
                    entering={
                        FadeInDown
                            .duration(470)
                            .delay(120)
                            .easing(entranceEasing)
                    }
                    style={styles.summary}
                >
                    <View style={styles.summaryIcon}>
                        <SymbolView
                            name={{
                                ios:
                                    'building.2.fill',
                                android:
                                    'business',
                                web:
                                    'business',
                            }}
                            tintColor={AiditColors.blue}
                            size={17}
                        />
                    </View>

                    <View style={styles.summaryBody}>
                        <Text style={styles.summaryKicker}>
                            AZIENDA
                        </Text>

                        <Text
                            numberOfLines={1}
                            style={styles.summaryName}
                        >
                            {organization?.name ??
                                'La tua azienda'}
                        </Text>

                        <Text
                            numberOfLines={1}
                            style={styles.summaryUser}
                        >
                            {displayName}
                        </Text>
                    </View>

                    <View style={styles.summaryStatus}>
                        <View style={styles.summaryStatusDot} />

                        <Text style={styles.summaryStatusText}>
                            Attivo
                        </Text>
                    </View>
                </Animated.View>

                <Animated.View
                    entering={
                        FadeInDown
                            .duration(470)
                            .delay(220)
                            .easing(entranceEasing)
                    }
                >
                    <Text style={styles.settingsKicker}>
                        IMPOSTAZIONI
                    </Text>

                    <View style={styles.categories}>
                        <CategoryCard
                            icon="person.fill"
                            title="Account"
                            description="Nome, email e password"
                            onPress={openAccountPanel}
                        />

                        <CategoryCard
                            icon="slider.horizontal.3"
                            title="Modifica dati aziendali"
                            description="Aggiorna azienda e criteri dei bandi"
                            onPress={startCompanyEditing}
                            featured
                        />

                        <CategoryCard
                            icon="lock.shield.fill"
                            title="Accesso e dati"
                            description="Logout ed eliminazione"
                            onPress={() => {
                                setActivePanel(
                                    'access',
                                );
                            }}
                            last
                        />
                    </View>
                </Animated.View>

                <Animated.View
                    entering={
                        FadeInDown
                            .duration(450)
                            .delay(325)
                            .easing(entranceEasing)
                    }
                >
                    <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                            setHowModalVisible(true);
                        }}
                        style={({ pressed }) => [
                            styles.helpRow,
                            pressed && styles.pressed,
                        ]}
                    >
                        <View style={styles.helpIcon}>
                            <SymbolView
                                name={{
                                    ios:
                                        'questionmark',
                                    android:
                                        'help',
                                    web:
                                        'help',
                                }}
                                tintColor={AiditColors.blue}
                                size={13}
                            />
                        </View>

                        <View style={styles.helpBody}>
                            <Text style={styles.helpTitle}>
                                Come funziona AIDIT?
                            </Text>

                            <Text style={styles.helpText}>
                                Rivedi in pochi passaggi cosa fa per la tua azienda.
                            </Text>
                        </View>

                        <SymbolView
                            name={{
                                ios:
                                    'chevron.right',
                                android:
                                    'chevron_right',
                                web:
                                    'chevron_right',
                            }}
                            tintColor="#879CB3"
                            size={12}
                        />
                    </Pressable>
                </Animated.View>
            </ScrollView>
        </SafeAreaView>

        <Modal
            visible={howModalVisible}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={() => {
                setHowModalVisible(false);
            }}
        >
            <View style={styles.howModalRoot}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Chiudi Come funziona AIDIT"
                    onPress={() => {
                        setHowModalVisible(false);
                    }}
                    style={StyleSheet.absoluteFill}
                />

                <Animated.View
                    entering={
                        FadeInDown
                            .duration(320)
                            .easing(entranceEasing)
                    }
                    style={styles.howModalCard}
                >
                    <View style={styles.howModalHeader}>
                        <View>
                            <Text style={styles.howModalKicker}>
                                COME FUNZIONA
                            </Text>

                            <Text style={styles.howModalTitle}>
                                AIDIT lavora per te
                            </Text>
                        </View>

                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Chiudi"
                            onPress={() => {
                                setHowModalVisible(false);
                            }}
                            style={({ pressed }) => [
                                styles.howModalClose,
                                pressed && styles.pressed,
                            ]}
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
                                tintColor="#59718C"
                                size={13}
                            />
                        </Pressable>
                    </View>

                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        bounces={false}
                        contentContainerStyle={styles.howModalContent}
                    >
                        <View style={styles.howMainCard}>
                            <View style={styles.howCheckCircle}>
                                <SymbolView
                                    name={{
                                        ios:
                                            'checkmark',
                                        android:
                                            'check',
                                        web:
                                            'check',
                                    }}
                                    tintColor={AiditColors.blue}
                                    size={18}
                                />
                            </View>

                            <Text style={styles.howMainTitle}>
                                Da adesso non devi più cercare i bandi.
                            </Text>

                            <Text style={styles.howMainText}>
                                AIDIT controlla le opportunità e ti avvisa quando trova qualcosa adatto alla tua azienda.
                            </Text>
                        </View>

                        <View style={styles.howFlow}>
                            {HOW_FLOW.map(
                                (
                                    item,
                                    index,
                                ) => (
                                    <View
                                        key={item.label}
                                        style={styles.howFlowGroup}
                                    >
                                        <View style={styles.howFlowItem}>
                                            <View style={styles.howFlowIcon}>
                                                <SymbolView
                                                    name={{
                                                        ios:
                                                            item.icon,
                                                        android:
                                                            item.icon,
                                                        web:
                                                            item.icon,
                                                    } as any}
                                                    tintColor={AiditColors.blue}
                                                    size={16}
                                                />
                                            </View>

                                            <Text style={styles.howFlowText}>
                                                {item.label}
                                            </Text>
                                        </View>

                                        {index !== HOW_FLOW.length - 1 ? (
                                            <SymbolView
                                                name={{
                                                    ios:
                                                        'chevron.right',
                                                    android:
                                                        'chevron_right',
                                                    web:
                                                        'chevron_right',
                                                }}
                                                tintColor="#A1AFBE"
                                                size={12}
                                            />
                                        ) : null}
                                    </View>
                                ),
                            )}
                        </View>

                        <Pressable
                            accessibilityRole="button"
                            onPress={() => {
                                setHowModalVisible(false);
                                startCompanyEditing();
                            }}
                            style={({ pressed }) => [
                                styles.howConfigCard,
                                pressed && styles.pressed,
                            ]}
                        >
                            <View style={styles.howConfigIcon}>
                                <SymbolView
                                    name={{
                                        ios:
                                            'slider.horizontal.3',
                                        android:
                                            'tune',
                                        web:
                                            'tune',
                                    }}
                                    tintColor="#264E7E"
                                    size={16}
                                />
                            </View>

                            <View style={styles.howConfigBody}>
                                <Text style={styles.howConfigTitle}>
                                    Vuoi cambiare cosa cerca?
                                </Text>

                                <Text style={styles.howConfigText}>
                                    Modifica dati aziendali
                                </Text>
                            </View>

                            <SymbolView
                                name={{
                                    ios:
                                        'chevron.right',
                                    android:
                                        'chevron_right',
                                    web:
                                        'chevron_right',
                                }}
                                tintColor="#66809D"
                                size={13}
                            />
                        </Pressable>
                    </ScrollView>
                </Animated.View>
            </View>
        </Modal>

        <Modal
            visible={activePanel !== null}
            animationType="slide"
            presentationStyle="pageSheet"
            onRequestClose={closePanel}
        >
            <View style={styles.panelRoot}>
                <SafeAreaView style={styles.panelSafeArea}>
                    <View style={styles.panelHeader}>
                        <Pressable
                            onPress={closePanel}
                            style={({ pressed }) => [
                                styles.panelClose,
                                pressed && styles.pressed,
                            ]}
                        >
                            <Text style={styles.panelCloseText}>
                                Chiudi
                            </Text>
                        </Pressable>

                        <Text style={styles.panelHeaderTitle}>
                            {activePanel === 'account'
                                ? 'Account'
                                : activePanel === 'company'
                                  ? companyEditing
                                      ? 'Modifica configurazione'
                                      : 'Azienda e bandi'
                                  : 'Accesso e dati'}
                        </Text>

                        <View style={styles.panelHeaderSpacer} />
                    </View>

                    {activePanel === 'account' ? (
                        <ScrollView
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={styles.panelContent}
                        >
                            <Text style={styles.panelTitle}>
                                Account
                            </Text>

                            <Text style={styles.panelSubtitle}>
                                Dati del tuo accesso personale.
                            </Text>

                            <Text style={styles.fieldLabel}>
                                Nome e cognome
                            </Text>

                            <TextInput
                                value={nameDraft}
                                onChangeText={setNameDraft}
                                autoCapitalize="words"
                                autoCorrect={false}
                                placeholder="Nome e cognome"
                                placeholderTextColor="#9CA9B8"
                                style={styles.textInput}
                            />

                            <Pressable
                                disabled={savingName}
                                onPress={saveDisplayName}
                                style={({ pressed }) => [
                                    styles.smallPrimaryButton,
                                    pressed && styles.pressed,
                                ]}
                            >
                                {savingName ? (
                                    <ActivityIndicator
                                        color="#FFFFFF"
                                    />
                                ) : (
                                    <Text style={styles.primaryButtonText}>
                                        Salva
                                    </Text>
                                )}
                            </Pressable>

                            <Text
                                style={[
                                    styles.fieldLabel,
                                    styles.fieldTopSpace,
                                ]}
                            >
                                Email
                            </Text>

                            <View style={styles.readonlyBox}>
                                <Text style={styles.readonlyText}>
                                    {email}
                                </Text>
                            </View>

                            <Pressable
                                onPress={sendPasswordReset}
                                style={({ pressed }) => [
                                    styles.actionRow,
                                    pressed && styles.pressed,
                                ]}
                            >
                                <View style={styles.actionIcon}>
                                    <SymbolView
                                        name={{
                                            ios:
                                                'key.fill',
                                            android:
                                                'key',
                                            web:
                                                'key',
                                        }}
                                        tintColor={AiditColors.blue}
                                        size={15}
                                    />
                                </View>

                                <Text style={styles.actionRowText}>
                                    Cambia password
                                </Text>

                                <SymbolView
                                    name={{
                                        ios:
                                            'chevron.right',
                                        android:
                                            'chevron_right',
                                        web:
                                            'chevron_right',
                                    }}
                                    tintColor="#9EABBA"
                                    size={13}
                                />
                            </Pressable>
                        </ScrollView>
                    ) : null}

                    {activePanel === 'company' &&
                    !companyEditing ? (
                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={styles.panelContent}
                        >
                            {!organizationReady ? (
                                <View style={styles.loader}>
                                    <ActivityIndicator
                                        color={AiditColors.blue}
                                    />
                                </View>
                            ) : organization ? (
                                <>
                                    <Text style={styles.panelTitle}>
                                        Azienda e bandi
                                    </Text>

                                    <Text style={styles.panelSubtitle}>
                                        Configurazione condivisa con i colleghi.
                                    </Text>

                                    <Text style={styles.infoGroupTitle}>
                                        AZIENDA
                                    </Text>

                                    <View style={styles.infoCard}>
                                        <InfoRow
                                            label="Nome"
                                            value={organization.name}
                                        />

                                        <InfoRow
                                            label="Partita IVA"
                                            value={organization.vatNumber}
                                        />

                                        <InfoRow
                                            label="Regioni operative"
                                            value={operatingRegionsText}
                                        />

                                        <InfoRow
                                            label="Dimensione"
                                            value={
                                                getCompanySizeLabel(
                                                    organization.matchingProfile.companySize,
                                                )
                                            }
                                        />

                                        <InfoRow
                                            label="Settori"
                                            value={sectorsText}
                                            last
                                        />
                                    </View>

                                    <Text style={styles.infoGroupTitle}>
                                        BANDI
                                    </Text>

                                    <View style={styles.infoCard}>
                                        <InfoRow
                                            label="Interessi"
                                            value={interestsText}
                                        />

                                        <InfoRow
                                            label="Territorio"
                                            value={opportunityRegionsText}
                                            last
                                        />
                                    </View>

                                    <Pressable
                                        onPress={startCompanyEditing}
                                        style={({ pressed }) => [
                                            styles.primaryButton,
                                            pressed && styles.pressed,
                                        ]}
                                    >
                                        <SymbolView
                                            name={{
                                                ios:
                                                    'slider.horizontal.3',
                                                android:
                                                    'tune',
                                                web:
                                                    'tune',
                                            }}
                                            tintColor="#FFFFFF"
                                            size={15}
                                        />

                                        <Text style={styles.primaryButtonText}>
                                            Modifica configurazione
                                        </Text>
                                    </Pressable>
                                </>
                            ) : (
                                <Text style={styles.emptyText}>
                                    Azienda non disponibile.
                                </Text>
                            )}
                        </ScrollView>
                    ) : null}

                    {activePanel === 'company' &&
                    companyEditing ? (
                        <ScrollView
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={styles.panelContent}
                        >
                            <View style={styles.editActions}>
                                <Pressable
                                    disabled={savingConfig}
                                    onPress={() => {
                                        setCompanyEditing(false);
                                    }}
                                    style={({ pressed }) => [
                                        styles.secondaryButton,
                                        pressed && styles.pressed,
                                    ]}
                                >
                                    <Text style={styles.secondaryButtonText}>
                                        Indietro
                                    </Text>
                                </Pressable>

                                <Pressable
                                    disabled={savingConfig}
                                    onPress={saveConfiguration}
                                    style={({ pressed }) => [
                                        styles.primaryButton,
                                        styles.saveTopButton,
                                        pressed && styles.pressed,
                                    ]}
                                >
                                    {savingConfig ? (
                                        <ActivityIndicator
                                            color="#FFFFFF"
                                        />
                                    ) : (
                                        <Text style={styles.primaryButtonText}>
                                            Salva
                                        </Text>
                                    )}
                                </Pressable>
                            </View>

                            <Text style={styles.editStep}>
                                AZIENDA
                            </Text>

                            <Text style={styles.editTitle}>
                                Dati aziendali
                            </Text>

                            <Text style={styles.fieldLabel}>
                                Nome azienda
                            </Text>

                            <TextInput
                                value={companyNameDraft}
                                onChangeText={setCompanyNameDraft}
                                placeholder="Nome azienda"
                                placeholderTextColor="#9CA9B8"
                                style={styles.textInput}
                            />

                            <Text
                                style={[
                                    styles.fieldLabel,
                                    styles.fieldTopSpace,
                                ]}
                            >
                                Partita IVA
                            </Text>

                            <View style={styles.readonlyBox}>
                                <Text style={styles.readonlyText}>
                                    {organization?.vatNumber ?? '—'}
                                </Text>

                                <SymbolView
                                    name={{
                                        ios:
                                            'lock.fill',
                                        android:
                                            'lock',
                                        web:
                                            'lock',
                                    }}
                                    tintColor="#9CA9B8"
                                    size={12}
                                />
                            </View>

                            <Text style={styles.formTitle}>
                                Regioni operative
                            </Text>

                            <SelectionDropdown
                                options={REGIONS}
                                selectedIds={operatingRegionsDraft}
                                placeholder="Seleziona le regioni operative"
                                onSelect={(optionId) => {
                                    setOperatingRegionsDraft(
                                        (current) =>
                                            toggleValue(
                                                current,
                                                optionId,
                                            ),
                                    );
                                }}
                            />

                            <Text style={styles.formTitle}>
                                Dimensione
                            </Text>

                            <View style={styles.chips}>
                                {COMPANY_SIZES.map(
                                    (option) => (
                                        <ChoiceChip
                                            key={option.id}
                                            label={option.label}
                                            selected={
                                                companySizeDraft ===
                                                option.id
                                            }
                                            onPress={() => {
                                                setCompanySizeDraft(
                                                    option.id,
                                                );
                                            }}
                                        />
                                    ),
                                )}
                            </View>

                            <Text style={styles.formTitle}>
                                Settori
                            </Text>

                            <SelectionDropdown
                                options={SECTORS}
                                selectedIds={sectorsDraft}
                                placeholder="Seleziona i settori"
                                onSelect={(optionId) => {
                                    setSectorsDraft(
                                        (current) =>
                                            toggleValue(
                                                current,
                                                optionId,
                                            ),
                                    );
                                }}
                            />

                            <View style={styles.formDivider} />

                            <Text style={styles.editStep}>
                                BANDI
                            </Text>

                            <Text style={styles.editTitle}>
                                Cosa deve cercare AIDIT
                            </Text>

                            <Text style={styles.formTitleNoTop}>
                                Interessi
                            </Text>

                            <SelectionDropdown
                                options={INTERESTS}
                                selectedIds={interestsDraft}
                                placeholder="Scegli cosa deve cercare AIDIT"
                                onSelect={toggleInterest}
                            />

                            <Text style={styles.formTitle}>
                                Territorio
                            </Text>

                            <SelectionDropdown
                                options={[
                                    {
                                        id:
                                            'operating',
                                        label:
                                            'Dove opera l’azienda',
                                        description:
                                            'Usa le regioni operative impostate sopra.',
                                    },
                                    {
                                        id:
                                            'custom',
                                        label:
                                            'Territori specifici',
                                        description:
                                            'Scegli manualmente le regioni dei bandi.',
                                    },
                                ]}
                                selectedIds={[
                                    useOperatingRegionsDraft
                                        ? 'operating'
                                        : 'custom',
                                ]}
                                multiple={false}
                                onSelect={(optionId) => {
                                    if (
                                        optionId === 'operating'
                                    ) {
                                        setUseOperatingRegionsDraft(true);
                                        return;
                                    }

                                    setUseOperatingRegionsDraft(false);

                                    if (
                                        opportunityRegionsDraft.length === 0
                                    ) {
                                        setOpportunityRegionsDraft([
                                            ...operatingRegionsDraft,
                                        ]);
                                    }
                                }}
                            />

                            {!useOperatingRegionsDraft ? (
                                <View style={styles.dropdownFollowup}>
                                    <Text style={styles.fieldLabel}>
                                        Territori specifici
                                    </Text>

                                    <SelectionDropdown
                                        options={REGIONS}
                                        selectedIds={opportunityRegionsDraft}
                                        placeholder="Seleziona le regioni"
                                        onSelect={(optionId) => {
                                            setOpportunityRegionsDraft(
                                                (current) =>
                                                    toggleValue(
                                                        current,
                                                        optionId,
                                                    ),
                                            );
                                        }}
                                    />
                                </View>
                            ) : null}

                            <Pressable
                                disabled={savingConfig}
                                onPress={saveConfiguration}
                                style={({ pressed }) => [
                                    styles.primaryButton,
                                    styles.finalSaveButton,
                                    pressed && styles.pressed,
                                ]}
                            >
                                {savingConfig ? (
                                    <ActivityIndicator
                                        color="#FFFFFF"
                                    />
                                ) : (
                                    <Text style={styles.primaryButtonText}>
                                        Salva configurazione
                                    </Text>
                                )}
                            </Pressable>
                        </ScrollView>
                    ) : null}

                    {activePanel === 'access' ? (
                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={styles.panelContent}
                        >
                            <Text style={styles.panelTitle}>
                                Accesso e dati
                            </Text>

                            <Text style={styles.panelSubtitle}>
                                Sessione e cancellazione.
                            </Text>

                            <Pressable
                                onPress={handleLogout}
                                style={({ pressed }) => [
                                    styles.actionRow,
                                    pressed && styles.pressed,
                                ]}
                            >
                                <View style={styles.actionIcon}>
                                    <SymbolView
                                        name={{
                                            ios:
                                                'rectangle.portrait.and.arrow.right',
                                            android:
                                                'logout',
                                            web:
                                                'logout',
                                        }}
                                        tintColor={AiditColors.blue}
                                        size={15}
                                    />
                                </View>

                                <Text style={styles.actionRowText}>
                                    Esci da AIDIT
                                </Text>

                                <SymbolView
                                    name={{
                                        ios:
                                            'chevron.right',
                                        android:
                                            'chevron_right',
                                        web:
                                            'chevron_right',
                                    }}
                                    tintColor="#9EABBA"
                                    size={13}
                                />
                            </Pressable>

                            <Text style={styles.dangerLabel}>
                                ZONA CRITICA
                            </Text>

                            <Pressable
                                onPress={() => {
                                    openDestructiveAction(
                                        'account',
                                    );
                                }}
                                style={({ pressed }) => [
                                    styles.dangerRow,
                                    pressed && styles.pressed,
                                ]}
                            >
                                <Text style={styles.dangerTitle}>
                                    Elimina il mio account
                                </Text>

                                <SymbolView
                                    name={{
                                        ios:
                                            'trash',
                                        android:
                                            'delete',
                                        web:
                                            'delete',
                                    }}
                                    tintColor={AiditColors.red}
                                    size={15}
                                />
                            </Pressable>

                            <Pressable
                                onPress={() => {
                                    openDestructiveAction(
                                        'company',
                                    );
                                }}
                                style={({ pressed }) => [
                                    styles.dangerRow,
                                    pressed && styles.pressed,
                                ]}
                            >
                                <Text style={styles.dangerTitle}>
                                    Elimina azienda da AIDIT
                                </Text>

                                <SymbolView
                                    name={{
                                        ios:
                                            'exclamationmark.triangle',
                                        android:
                                            'warning',
                                        web:
                                            'warning',
                                    }}
                                    tintColor={AiditColors.red}
                                    size={15}
                                />
                            </Pressable>
                        </ScrollView>
                    ) : null}
                </SafeAreaView>
            </View>
        </Modal>

        <Modal
            visible={destructiveAction !== null}
            transparent
            animationType="fade"
            onRequestClose={closeDestructiveModal}
        >
            <KeyboardAvoidingView
                behavior={
                    Platform.OS === 'ios'
                        ? 'padding'
                        : undefined
                }
                style={styles.modalBackdrop}
            >
                <Pressable
                    style={StyleSheet.absoluteFill}
                    onPress={closeDestructiveModal}
                />

                <View style={styles.confirmModal}>
                    <Text style={styles.confirmTitle}>
                        {destructiveAction === 'company'
                            ? 'Elimina azienda'
                            : 'Elimina account'}
                    </Text>

                    <Text style={styles.confirmText}>
                        {destructiveAction === 'company'
                            ? 'Verranno eliminati azienda, configurazione e account. Non può essere annullato.'
                            : 'Il tuo accesso personale verrà eliminato.'}
                    </Text>

                    {destructiveAction === 'company' ? (
                        <>
                            <Text style={styles.confirmLabel}>
                                Scrivi ELIMINA
                            </Text>

                            <TextInput
                                value={deleteConfirmation}
                                onChangeText={setDeleteConfirmation}
                                autoCapitalize="characters"
                                autoCorrect={false}
                                placeholder="ELIMINA"
                                placeholderTextColor="#AAA2A5"
                                style={[
                                    styles.textInput,
                                    styles.dangerInput,
                                ]}
                            />
                        </>
                    ) : null}

                    <Text style={styles.confirmLabel}>
                        Password
                    </Text>

                    <TextInput
                        value={destructivePassword}
                        onChangeText={setDestructivePassword}
                        secureTextEntry
                        autoCapitalize="none"
                        autoCorrect={false}
                        placeholder="Password"
                        placeholderTextColor="#AAA2A5"
                        style={[
                            styles.textInput,
                            styles.dangerInput,
                        ]}
                    />

                    <View style={styles.confirmActions}>
                        <Pressable
                            disabled={destructiveBusy}
                            onPress={closeDestructiveModal}
                            style={({ pressed }) => [
                                styles.secondaryButton,
                                styles.confirmButton,
                                pressed && styles.pressed,
                            ]}
                        >
                            <Text style={styles.secondaryButtonText}>
                                Annulla
                            </Text>
                        </Pressable>

                        <Pressable
                            disabled={destructiveBusy}
                            onPress={() => {
                                if (
                                    destructiveAction === 'company'
                                ) {
                                    void deleteCurrentCompany();
                                } else {
                                    void deleteCurrentAccount();
                                }
                            }}
                            style={({ pressed }) => [
                                styles.deleteButton,
                                pressed && styles.pressed,
                            ]}
                        >
                            {destructiveBusy ? (
                                <ActivityIndicator
                                    color="#FFFFFF"
                                />
                            ) : (
                                <Text style={styles.deleteButtonText}>
                                    Elimina
                                </Text>
                            )}
                        </Pressable>
                    </View>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    </View>
);

}

const styles =
StyleSheet.create({
root: {
flex:
1,
backgroundColor:
AiditColors.background,
},

    safeArea: {
        flex:
            1,
    },

    loadingPage: {
        flex:
            1,
        alignItems:
            'center',
        justifyContent:
            'center',
        backgroundColor:
            AiditColors.background,
    },

    rightAmbient: {
        position:
            'absolute',
        right:
            -120,
        top:
            90,
        width:
            260,
        height:
            370,
        borderRadius:
            140,
        backgroundColor:
            'rgba(75,144,241,0.055)',
    },

    mainContent: {
        paddingHorizontal:
            18,
        paddingTop:
            13,
        paddingBottom:
            126,
    },

    summary: {
        minHeight:
            82,
        flexDirection:
            'row',
        alignItems:
            'center',
        marginBottom:
            18,
        paddingHorizontal:
            14,
        borderRadius:
            20,
        backgroundColor:
            '#DDEEFF',
        borderWidth:
            1,
        borderColor:
            '#BDD7F2',
        shadowColor:
            '#31567C',
        shadowOpacity:
            0.07,
        shadowRadius:
            18,
        shadowOffset: {
            width:
                0,
            height:
                7,
        },
        elevation:
            3,
    },

    summaryIcon: {
        width:
            44,
        height:
            44,
        alignItems:
            'center',
        justifyContent:
            'center',
        marginRight:
            12,
        borderRadius:
            14,
        backgroundColor:
            'rgba(255,255,255,0.76)',
        borderWidth:
            1,
        borderColor:
            'rgba(54,119,195,0.14)',
    },

    summaryBody: {
        flex:
            1,
        minWidth:
            0,
    },

    summaryKicker: {
        marginBottom:
            2,
        color:
            '#527BA6',
        fontSize:
            6.8,
        lineHeight:
            9,
        fontWeight:
            '900',
        letterSpacing:
            1.05,
    },

    summaryName: {
        color:
            '#173E6B',
        fontSize:
            13,
        lineHeight:
            17,
        fontWeight:
            '900',
    },

    summaryUser: {
        marginTop:
            2,
        color:
            '#5F7C9B',
        fontSize:
            9,
        lineHeight:
            12,
        fontWeight:
            '600',
    },

    summaryStatus: {
        flexDirection:
            'row',
        alignItems:
            'center',
        gap:
            5,
        marginLeft:
            10,
        paddingHorizontal:
            8,
        paddingVertical:
            6,
        borderRadius:
            10,
        backgroundColor:
            'rgba(229,246,239,0.78)',
    },

    summaryStatusDot: {
        width:
            6,
        height:
            6,
        borderRadius:
            3,
        backgroundColor:
            '#46BC84',
    },

    summaryStatusText: {
        color:
            '#478264',
        fontSize:
            7.5,
        lineHeight:
            10,
        fontWeight:
            '900',
    },

    settingsKicker: {
        marginBottom:
            8,
        marginLeft:
            2,
        color:
            '#8293A6',
        fontSize:
            6.8,
        lineHeight:
            9,
        fontWeight:
            '900',
        letterSpacing:
            1.05,
    },

    categories: {
        overflow:
            'hidden',
        borderRadius:
            19,
        backgroundColor:
            'rgba(247,250,253,0.84)',
        borderWidth:
            1,
        borderColor:
            'rgba(102,139,181,0.14)',
    },

    categoryCard: {
        minHeight:
            73,
        flexDirection:
            'row',
        alignItems:
            'center',
        paddingHorizontal:
            13,
        paddingVertical:
            11,
        backgroundColor:
            'rgba(255,255,255,0.46)',
    },

    categoryCardFeatured: {
        backgroundColor:
            '#D1DEEF',
    },

    categoryCardBorder: {
        borderBottomWidth:
            StyleSheet.hairlineWidth,
        borderBottomColor:
            'rgba(108,141,178,0.16)',
    },

    categoryIcon: {
        width:
            39,
        height:
            39,
        alignItems:
            'center',
        justifyContent:
            'center',
        marginRight:
            11,
        borderRadius:
            12,
        backgroundColor:
            '#E8F1FE',
    },

    categoryIconFeatured: {
        backgroundColor:
            'rgba(255,255,255,0.64)',
        borderWidth:
            1,
        borderColor:
            'rgba(55,94,145,0.12)',
    },

    categoryBody: {
        flex:
            1,
        minWidth:
            0,
    },

    categoryTitle: {
        color:
            '#36516D',
        fontSize:
            11.5,
        lineHeight:
            15,
        fontWeight:
            '900',
    },

    categoryTitleFeatured: {
        color:
            '#173E6B',
    },

    categoryDescription: {
        marginTop:
            3,
        color:
            '#7B8DA0',
        fontSize:
            8.8,
        lineHeight:
            12,
        fontWeight:
            '600',
    },

    categoryDescriptionFeatured: {
        color:
            '#5D7590',
    },

    categoryChevron: {
        width:
            28,
        height:
            28,
        alignItems:
            'center',
        justifyContent:
            'center',
        marginLeft:
            7,
        borderRadius:
            10,
        backgroundColor:
            'rgba(229,237,247,0.72)',
    },

    categoryChevronFeatured: {
        backgroundColor:
            'rgba(255,255,255,0.56)',
    },

    helpRow: {
        minHeight:
            66,
        flexDirection:
            'row',
        alignItems:
            'center',
        gap:
            10,
        marginTop:
            14,
        paddingHorizontal:
            12,
        borderRadius:
            17,
        backgroundColor:
            'rgba(229,240,255,0.72)',
        borderWidth:
            1,
        borderColor:
            'rgba(13,99,243,0.09)',
    },

    helpIcon: {
        width:
            34,
        height:
            34,
        alignItems:
            'center',
        justifyContent:
            'center',
        flexShrink:
            0,
        borderRadius:
            11,
        backgroundColor:
            'rgba(255,255,255,0.74)',
    },

    helpBody: {
        flex:
            1,
        minWidth:
            0,
    },

    helpTitle: {
        color:
            '#45637F',
        fontSize:
            10,
        lineHeight:
            13,
        fontWeight:
            '900',
    },

    helpText: {
        marginTop:
            2,
        color:
            '#7890A7',
        fontSize:
            8.3,
        lineHeight:
            11.5,
        fontWeight:
            '600',
    },

    howModalRoot: {
        flex:
            1,
        justifyContent:
            'center',
        paddingHorizontal:
            18,
        paddingVertical:
            28,
        backgroundColor:
            'rgba(14,31,52,0.42)',
    },

    howModalCard: {
        width:
            '100%',
        maxWidth:
            430,
        maxHeight:
            '86%',
        alignSelf:
            'center',
        overflow:
            'hidden',
        borderRadius:
            26,
        backgroundColor:
            '#F7FAFE',
        borderWidth:
            1,
        borderColor:
            'rgba(255,255,255,0.88)',
        shadowColor:
            '#0C2440',
        shadowOpacity:
            0.24,
        shadowRadius:
            34,
        shadowOffset: {
            width:
                0,
            height:
                18,
        },
        elevation:
            18,
    },

    howModalHeader: {
        minHeight:
            70,
        flexDirection:
            'row',
        alignItems:
            'center',
        justifyContent:
            'space-between',
        paddingHorizontal:
            18,
        borderBottomWidth:
            StyleSheet.hairlineWidth,
        borderBottomColor:
            'rgba(94,126,161,0.18)',
        backgroundColor:
            'rgba(255,255,255,0.74)',
    },

    howModalKicker: {
        marginBottom:
            3,
        color:
            '#6B84A0',
        fontSize:
            6.8,
        lineHeight:
            9,
        fontWeight:
            '900',
        letterSpacing:
            1.05,
    },

    howModalTitle: {
        color:
            AiditColors.navy,
        fontSize:
            15,
        lineHeight:
            19,
        fontWeight:
            '900',
        letterSpacing:
            -0.3,
    },

    howModalClose: {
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
            '#E9F0F8',
        borderWidth:
            1,
        borderColor:
            'rgba(92,122,156,0.12)',
    },

    howModalContent: {
        padding:
            16,
        paddingBottom:
            18,
    },

    howMainCard: {
        alignItems:
            'center',
        paddingHorizontal:
            22,
        paddingVertical:
            22,
        borderRadius:
            21,
        backgroundColor:
            '#FFFFFF',
        borderWidth:
            1,
        borderColor:
            'rgba(104,141,183,0.15)',
    },

    howCheckCircle: {
        width:
            43,
        height:
            43,
        alignItems:
            'center',
        justifyContent:
            'center',
        marginBottom:
            11,
        borderRadius:
            14,
        backgroundColor:
            '#EAF2FF',
    },

    howMainTitle: {
        color:
            AiditColors.navy,
        fontSize:
            18,
        lineHeight:
            22,
        fontWeight:
            '900',
        letterSpacing:
            -0.35,
        textAlign:
            'center',
    },

    howMainText: {
        maxWidth:
            280,
        marginTop:
            7,
        color:
            '#657A91',
        fontSize:
            10.5,
        lineHeight:
            15.5,
        fontWeight:
            '600',
        textAlign:
            'center',
    },

    howFlow: {
        flexDirection:
            'row',
        alignItems:
            'center',
        justifyContent:
            'center',
        marginTop:
            14,
        paddingHorizontal:
            8,
        paddingVertical:
            15,
        borderRadius:
            18,
        backgroundColor:
            '#EAF0F7',
    },

    howFlowGroup: {
        flexDirection:
            'row',
        alignItems:
            'center',
    },

    howFlowItem: {
        width:
            76,
        alignItems:
            'center',
    },

    howFlowIcon: {
        width:
            34,
        height:
            34,
        alignItems:
            'center',
        justifyContent:
            'center',
        marginBottom:
            5,
        borderRadius:
            11,
        backgroundColor:
            '#FFFFFF',
    },

    howFlowText: {
        color:
            '#536B83',
        fontSize:
            8.5,
        lineHeight:
            11,
        fontWeight:
            '900',
    },

    howConfigCard: {
        minHeight:
            66,
        flexDirection:
            'row',
        alignItems:
            'center',
        gap:
            10,
        marginTop:
            14,
        paddingHorizontal:
            13,
        borderRadius:
            17,
        backgroundColor:
            '#D7E4F4',
        borderWidth:
            1,
        borderColor:
            '#BCCFE6',
    },

    howConfigIcon: {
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
            'rgba(255,255,255,0.66)',
    },

    howConfigBody: {
        flex:
            1,
    },

    howConfigTitle: {
        color:
            '#294B72',
        fontSize:
            10.5,
        lineHeight:
            14,
        fontWeight:
            '900',
    },

    howConfigText: {
        marginTop:
            2,
        color:
            AiditColors.blue,
        fontSize:
            8.5,
        lineHeight:
            11,
        fontWeight:
            '800',
    },

    panelRoot: {
        flex:
            1,
        backgroundColor:
            '#F4F7FA',
    },

    panelSafeArea: {
        flex:
            1,
    },

    panelHeader: {
        height:
            53,
        flexDirection:
            'row',
        alignItems:
            'center',
        backgroundColor:
            '#FFFFFF',
        borderBottomWidth:
            StyleSheet.hairlineWidth,
        borderBottomColor:
            '#DFE6ED',
    },

    panelClose: {
        width:
            78,
        height:
            53,
        justifyContent:
            'center',
        paddingLeft:
            16,
    },

    panelCloseText: {
        color:
            AiditColors.blue,
        fontSize:
            10.5,
        lineHeight:
            14,
        fontWeight:
            '900',
    },

    panelHeaderTitle: {
        flex:
            1,
        color:
            AiditColors.navy,
        fontSize:
            13,
        lineHeight:
            17,
        fontWeight:
            '900',
        textAlign:
            'center',
    },

    panelHeaderSpacer: {
        width:
            78,
    },

    panelContent: {
        paddingHorizontal:
            18,
        paddingTop:
            22,
        paddingBottom:
            46,
    },

    panelTitle: {
        color:
            AiditColors.navy,
        fontSize:
            22,
        lineHeight:
            27,
        fontWeight:
            '900',
        letterSpacing:
            -0.5,
    },

    panelSubtitle: {
        marginTop:
            4,
        marginBottom:
            22,
        color:
            '#728398',
        fontSize:
            9.8,
        lineHeight:
            14,
        fontWeight:
            '600',
    },

    fieldLabel: {
        marginLeft:
            2,
        marginBottom:
            7,
        color:
            '#61758B',
        fontSize:
            9.5,
        lineHeight:
            12,
        fontWeight:
            '800',
    },

    fieldTopSpace: {
        marginTop:
            22,
    },

    textInput: {
        minHeight:
            50,
        paddingHorizontal:
            14,
        borderRadius:
            14,
        color:
            AiditColors.text,
        fontSize:
            13,
        backgroundColor:
            '#FFFFFF',
        borderWidth:
            1,
        borderColor:
            '#DDE6EE',
    },

    readonlyBox: {
        minHeight:
            50,
        flexDirection:
            'row',
        alignItems:
            'center',
        justifyContent:
            'space-between',
        paddingHorizontal:
            14,
        borderRadius:
            14,
        backgroundColor:
            '#E9EFF5',
    },

    readonlyText: {
        flex:
            1,
        color:
            '#657A90',
        fontSize:
            12,
        lineHeight:
            16,
        fontWeight:
            '700',
    },

    smallPrimaryButton: {
        alignSelf:
            'flex-start',
        minWidth:
            93,
        minHeight:
            40,
        alignItems:
            'center',
        justifyContent:
            'center',
        marginTop:
            9,
        paddingHorizontal:
            16,
        borderRadius:
            12,
        backgroundColor:
            AiditColors.blue,
    },

    actionRow: {
        minHeight:
            59,
        flexDirection:
            'row',
        alignItems:
            'center',
        gap:
            10,
        marginTop:
            13,
        paddingHorizontal:
            12,
        borderRadius:
            15,
        backgroundColor:
            '#FFFFFF',
        borderWidth:
            1,
        borderColor:
            '#DFE7EF',
    },

    actionIcon: {
        width:
            33,
        height:
            33,
        alignItems:
            'center',
        justifyContent:
            'center',
        borderRadius:
            10,
        backgroundColor:
            '#EAF2FF',
    },

    actionRowText: {
        flex:
            1,
        color:
            '#405972',
        fontSize:
            10.5,
        lineHeight:
            14,
        fontWeight:
            '900',
    },

    primaryButton: {
        minHeight:
            46,
        flexDirection:
            'row',
        alignItems:
            'center',
        justifyContent:
            'center',
        gap:
            7,
        borderRadius:
            13,
        backgroundColor:
            AiditColors.blue,
    },

    primaryButtonText: {
        color:
            '#FFFFFF',
        fontSize:
            10.5,
        lineHeight:
            13,
        fontWeight:
            '900',
    },

    loader: {
        minHeight:
            150,
        alignItems:
            'center',
        justifyContent:
            'center',
    },

    infoGroupTitle: {
        marginBottom:
            7,
        marginLeft:
            2,
        color:
            '#8392A3',
        fontSize:
            7.5,
        lineHeight:
            10,
        fontWeight:
            '900',
        letterSpacing:
            0.9,
    },

    infoCard: {
        overflow:
            'hidden',
        marginBottom:
            19,
        borderRadius:
            16,
        backgroundColor:
            '#FFFFFF',
        borderWidth:
            1,
        borderColor:
            '#DFE7EF',
    },

    infoRow: {
        paddingHorizontal:
            13,
        paddingVertical:
            11,
    },

    infoRowBorder: {
        borderBottomWidth:
            StyleSheet.hairlineWidth,
        borderBottomColor:
            '#E2E8EE',
    },

    infoLabel: {
        color:
            '#8493A4',
        fontSize:
            8.5,
        lineHeight:
            11,
        fontWeight:
            '700',
    },

    infoValue: {
        marginTop:
            2,
        color:
            '#3D566F',
        fontSize:
            10.5,
        lineHeight:
            15,
        fontWeight:
            '800',
    },

    emptyText: {
        color:
            '#79899B',
        fontSize:
            10,
        textAlign:
            'center',
    },

    editActions: {
        flexDirection:
            'row',
        gap:
            8,
        marginBottom:
            24,
    },

    secondaryButton: {
        minHeight:
            44,
        alignItems:
            'center',
        justifyContent:
            'center',
        paddingHorizontal:
            15,
        borderRadius:
            12,
        backgroundColor:
            '#E5ECF3',
    },

    secondaryButtonText: {
        color:
            '#687B90',
        fontSize:
            10,
        fontWeight:
            '800',
    },

    saveTopButton: {
        flex:
            1,
    },

    editStep: {
        marginBottom:
            4,
        color:
            AiditColors.blue,
        fontSize:
            7.5,
        lineHeight:
            10,
        fontWeight:
            '900',
        letterSpacing:
            1,
    },

    editTitle: {
        marginBottom:
            18,
        color:
            AiditColors.navy,
        fontSize:
            18,
        lineHeight:
            22,
        fontWeight:
            '900',
    },

    formTitle: {
        marginTop:
            24,
        color:
            '#405972',
        fontSize:
            12.5,
        lineHeight:
            16,
        fontWeight:
            '900',
    },

    formTitleNoTop: {
        color:
            '#405972',
        fontSize:
            12.5,
        lineHeight:
            16,
        fontWeight:
            '900',
    },

    formDivider: {
        height:
            1,
        marginVertical:
            27,
        backgroundColor:
            '#DBE5EE',
    },

    chips: {
        flexDirection:
            'row',
        flexWrap:
            'wrap',
        gap:
            7,
        marginTop:
            9,
    },

    bottomChips: {
        marginTop:
            12,
    },

    choiceChip: {
        minHeight:
            34,
        flexDirection:
            'row',
        alignItems:
            'center',
        gap:
            5,
        paddingHorizontal:
            10,
        paddingVertical:
            7,
        borderRadius:
            11,
        backgroundColor:
            '#FFFFFF',
        borderWidth:
            1,
        borderColor:
            '#DCE6EF',
    },

    choiceChipSelected: {
        backgroundColor:
            '#EAF2FF',
        borderColor:
            '#B5CFF1',
    },

    choiceChipText: {
        color:
            '#60768D',
        fontSize:
            9.5,
        lineHeight:
            12,
        fontWeight:
            '700',
    },

    choiceChipTextSelected: {
        color:
            AiditColors.blue,
        fontWeight:
            '900',
    },

    radioCard: {
        minHeight:
            49,
        flexDirection:
            'row',
        alignItems:
            'center',
        marginTop:
            8,
        paddingHorizontal:
            12,
        borderRadius:
            13,
        backgroundColor:
            '#FFFFFF',
        borderWidth:
            1,
        borderColor:
            '#DCE6EF',
    },

    radioCardSelected: {
        backgroundColor:
            '#EAF2FF',
        borderColor:
            '#B5CFF1',
    },

    radio: {
        width:
            18,
        height:
            18,
        alignItems:
            'center',
        justifyContent:
            'center',
        marginRight:
            9,
        borderRadius:
            9,
        borderWidth:
            1.5,
        borderColor:
            '#A4B4C5',
    },

    radioSelected: {
        borderColor:
            AiditColors.blue,
    },

    radioInner: {
        width:
            8,
        height:
            8,
        borderRadius:
            4,
        backgroundColor:
            AiditColors.blue,
    },

    radioTitle: {
        flex:
            1,
        color:
            '#465E77',
        fontSize:
            9.5,
        lineHeight:
            13,
        fontWeight:
            '800',
    },

    dropdownFollowup: {
        marginTop:
            14,
    },

    finalSaveButton: {
        width:
            '100%',
        marginTop:
            26,
    },

    dangerLabel: {
        marginTop:
            27,
        marginBottom:
            8,
        marginLeft:
            2,
        color:
            '#B56D74',
        fontSize:
            7.5,
        lineHeight:
            10,
        fontWeight:
            '900',
        letterSpacing:
            0.9,
    },

    dangerRow: {
        minHeight:
            58,
        flexDirection:
            'row',
        alignItems:
            'center',
        justifyContent:
            'space-between',
        marginBottom:
            8,
        paddingHorizontal:
            13,
        borderRadius:
            14,
        backgroundColor:
            '#FFFFFF',
        borderWidth:
            1,
        borderColor:
            '#E9D9DC',
    },

    dangerTitle: {
        color:
            '#B84550',
        fontSize:
            10.5,
        lineHeight:
            14,
        fontWeight:
            '900',
    },

    modalBackdrop: {
        flex:
            1,
        justifyContent:
            'flex-end',
        padding:
            14,
        backgroundColor:
            'rgba(4,18,38,0.42)',
    },

    confirmModal: {
        width:
            '100%',
        padding:
            18,
        borderRadius:
            23,
        backgroundColor:
            '#FFFFFF',
    },

    confirmTitle: {
        color:
            AiditColors.navy,
        fontSize:
            19,
        lineHeight:
            24,
        fontWeight:
            '900',
    },

    confirmText: {
        marginTop:
            6,
        marginBottom:
            15,
        color:
            '#6F8093',
        fontSize:
            10,
        lineHeight:
            15,
    },

    confirmLabel: {
        marginTop:
            7,
        marginBottom:
            6,
        color:
            '#8A6166',
        fontSize:
            9,
        fontWeight:
            '800',
    },

    dangerInput: {
        backgroundColor:
            '#FFF9FA',
        borderColor:
            '#E9D2D5',
    },

    confirmActions: {
        flexDirection:
            'row',
        gap:
            8,
        marginTop:
            15,
    },

    confirmButton: {
        flex:
            1,
    },

    deleteButton: {
        flex:
            1,
        minHeight:
            44,
        alignItems:
            'center',
        justifyContent:
            'center',
        borderRadius:
            12,
        backgroundColor:
            AiditColors.red,
    },

    deleteButtonText: {
        color:
            '#FFFFFF',
        fontSize:
            10.5,
        fontWeight:
            '900',
    },

    pressed: {
        opacity:
            0.62,
        transform: [
            {
                scale:
                    0.985,
            },
        ],
    },
});