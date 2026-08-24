import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import Animated, {
  Easing,
  FadeInDown,
  FadeInLeft,
} from 'react-native-reanimated';

import {
  SafeAreaView,
} from 'react-native-safe-area-context';

import {
  collection,
  onSnapshot,
} from 'firebase/firestore';

import {
  getFunctions,
  httpsCallable,
} from 'firebase/functions';

import {
  AiditSecondaryHeader,
} from '@/components/navigation/AiditSecondaryHeader';

import {
  AiditColors,
} from '@/constants/aidit-theme';

import {
  useAuth,
  type UserRole,
} from '@/context/AuthContext';

import {
  db,
  firebaseApp,
} from '@/lib/firebase';

type TeamMember = {
    id: string;
    displayName: string;
    email: string;
    role: UserRole;
};

type InvitationStatus =
    | 'pending'
    | 'accepted'
    | 'revoked';

type OrganizationInvitation = {
    id: string;
    invitedName: string;
    status: InvitationStatus;
    codeLast4: string;
    createdAtMillis: number;
    expiresAtMillis: number;
    acceptedDisplayName: string;
};

type GeneratedInvitation = {
    invitationId: string;
    code: string;
    invitedName: string;
    organizationName: string;
    expiresAt: string;
};

const cloudFunctions =
    getFunctions(
        firebaseApp,
        'europe-west1',
    );

const entranceEasing =
    Easing.bezier(
        0.22,
        1,
        0.36,
        1,
    );

function getInvitationState(
    invitation:
        OrganizationInvitation,
) {
    if (
        invitation.status ===
        'accepted'
    ) {
        return {
            label:
                'Entrato',

            tone:
                'success' as const,
        };
    }

    if (
        invitation.status ===
        'revoked'
    ) {
        return {
            label:
                'Revocato',

            tone:
                'muted' as const,
        };
    }

    if (
        invitation.expiresAtMillis <=
        Date.now()
    ) {
        return {
            label:
                'Scaduto',

            tone:
                'muted' as const,
        };
    }

    return {
        label:
            'In attesa',

        tone:
            'pending' as const,
    };
}

function formatShortDate(
    value: number,
) {
    if (!value) {
        return '—';
    }

    return new Intl.DateTimeFormat(
        'it-IT',
        {
            day:
                '2-digit',

            month:
                'short',
        },
    ).format(
        new Date(value),
    );
}

function getRoleLabel(
    role: UserRole,
) {
    if (role === 'owner') {
        return 'Titolare';
    }

    if (role === 'admin') {
        return 'Admin';
    }

    return 'Membro';
}

function getCallableAiditCode(
    error: unknown,
) {
    const details =
        (
            error as {
                details?: unknown;
            }
        )?.details;

    if (
        details &&
        typeof details ===
            'object' &&
        'code' in details &&
        typeof (
            details as {
                code?: unknown;
            }
        ).code === 'string'
    ) {
        return (
            details as {
                code: string;
            }
        ).code;
    }

    return (
        error as {
            code?: string;
        }
    )?.code ?? '';
}

function getErrorMessage(
    error: unknown,
) {
    const code =
        getCallableAiditCode(
            error,
        );

    switch (code) {
        case 'aidit/invalid-invited-name':
            return 'Inserisci il nome del collega.';

        case 'aidit/invitation-not-allowed':
            return 'Non puoi creare inviti per questa azienda.';

        case 'aidit/invitation-not-pending':
            return 'Questo invito non è più attivo.';

        case 'functions/unauthenticated':
        case 'aidit/auth-required':
            return 'Accedi di nuovo ad AIDIT e riprova.';

        case 'functions/unavailable':
        case 'auth/network-request-failed':
            return 'Controlla la connessione e riprova.';

        default:
            return 'Non siamo riusciti a completare l’operazione. Riprova.';
    }
}

export default function InviteScreen() {
    const {
        profile,
    } =
        useAuth();

    const organizationId =
        profile?.organizationId ??
        '';

    const [
        invitedName,
        setInvitedName,
    ] =
        useState('');

    const [
        generating,
        setGenerating,
    ] =
        useState(false);

    const [
        generatedInvitation,
        setGeneratedInvitation,
    ] =
        useState<
            GeneratedInvitation |
            null
        >(null);

    const [
        copying,
        setCopying,
    ] =
        useState(false);

    const [
        revokingId,
        setRevokingId,
    ] =
        useState<
            string |
            null
        >(null);

    const [
        members,
        setMembers,
    ] =
        useState<
            TeamMember[]
        >([]);

    const [
        invitations,
        setInvitations,
    ] =
        useState<
            OrganizationInvitation[]
        >([]);

    const [
        loadingMembers,
        setLoadingMembers,
    ] =
        useState(true);

    const [
        loadingInvitations,
        setLoadingInvitations,
    ] =
        useState(true);

    const loadInvitations =
        useCallback(
            async () => {
                if (
                    !organizationId
                ) {
                    setInvitations(
                        [],
                    );

                    setLoadingInvitations(
                        false,
                    );

                    return;
                }

                setLoadingInvitations(
                    true,
                );

                try {
                    const callable =
                        httpsCallable<
                            Record<
                                string,
                                never
                            >,
                            {
                                invitations:
                                    OrganizationInvitation[];
                            }
                        >(
                            cloudFunctions,
                            'listOrganizationInvitations',
                        );

                    const result =
                        await callable(
                            {},
                        );

                    setInvitations(
                        result.data
                            .invitations,
                    );
                } catch (error) {
                    setInvitations(
                        [],
                    );

                    Alert.alert(
                        'Inviti non disponibili',
                        getErrorMessage(
                            error,
                        ),
                    );
                } finally {
                    setLoadingInvitations(
                        false,
                    );
                }
            },
            [
                organizationId,
            ],
        );

    useEffect(
        () => {
            if (
                !organizationId
            ) {
                setMembers(
                    [],
                );

                setLoadingMembers(
                    false,
                );

                return;
            }

            setLoadingMembers(
                true,
            );

            const membersRef =
                collection(
                    db,
                    'organizations',
                    organizationId,
                    'members',
                );

            const unsubscribeMembers =
                onSnapshot(
                    membersRef,

                    (
                        snapshot,
                    ) => {
                        const nextMembers =
                            snapshot.docs
                                .map(
                                    (
                                        memberSnapshot,
                                    ) => {
                                        const data =
                                            memberSnapshot.data();

                                        let role:
                                            UserRole =
                                            'member';

                                        if (
                                            data.role ===
                                            'owner'
                                        ) {
                                            role =
                                                'owner';
                                        } else if (
                                            data.role ===
                                            'admin'
                                        ) {
                                            role =
                                                'admin';
                                        }

                                        return {
                                            id:
                                                memberSnapshot.id,

                                            displayName:
                                                typeof data.displayName ===
                                                'string'
                                                    ? data.displayName
                                                    : 'Utente AIDIT',

                                            email:
                                                typeof data.email ===
                                                'string'
                                                    ? data.email
                                                    : '',

                                            role,
                                        };
                                    },
                                )
                                .sort(
                                    (
                                        a,
                                        b,
                                    ) => {
                                        if (
                                            a.role ===
                                            'owner'
                                        ) {
                                            return -1;
                                        }

                                        if (
                                            b.role ===
                                            'owner'
                                        ) {
                                            return 1;
                                        }

                                        return a.displayName.localeCompare(
                                            b.displayName,
                                            'it',
                                        );
                                    },
                                );

                        setMembers(
                            nextMembers,
                        );

                        setLoadingMembers(
                            false,
                        );
                    },

                    () => {
                        setMembers(
                            [],
                        );

                        setLoadingMembers(
                            false,
                        );
                    },
                );

            return unsubscribeMembers;
        },
        [
            organizationId,
        ],
    );

    useEffect(
        () => {
            void loadInvitations();
        },
        [
            loadInvitations,
        ],
    );

    const loadingData =
        loadingMembers ||
        loadingInvitations;

    const visibleInvitations =
        useMemo(
            () =>
                invitations.slice(
                    0,
                    8,
                ),
            [
                invitations,
            ],
        );

    const activeInvitationsCount =
        useMemo(
            () =>
                invitations.filter(
                    (
                        invitation,
                    ) => {
                        const state =
                            getInvitationState(
                                invitation,
                            );

                        return (
                            state.tone ===
                            'pending'
                        );
                    },
                ).length,
            [
                invitations,
            ],
        );

    const generateInvitation =
        useCallback(
            async () => {
                const cleanName =
                    invitedName
                        .trim()
                        .replace(
                            /\s+/g,
                            ' ',
                        );

                if (
                    cleanName.length <
                    2
                ) {
                    Alert.alert(
                        'Nome collega',
                        'Inserisci il nome del collega.',
                    );

                    return;
                }

                if (
                    generating
                ) {
                    return;
                }

                setGenerating(
                    true,
                );

                try {
                    const callable =
                        httpsCallable<
                            {
                                invitedName:
                                    string;
                            },
                            GeneratedInvitation
                        >(
                            cloudFunctions,
                            'createOrganizationInvitation',
                        );

                    const result =
                        await callable(
                            {
                                invitedName:
                                    cleanName,
                            },
                        );

                    setGeneratedInvitation(
                        result.data,
                    );

                    setInvitedName(
                        '',
                    );

                    await loadInvitations();
                } catch (error) {
                    Alert.alert(
                        'Invito non creato',
                        getErrorMessage(
                            error,
                        ),
                    );
                } finally {
                    setGenerating(
                        false,
                    );
                }
            },
            [
                generating,
                invitedName,
                loadInvitations,
            ],
        );

    const copyGeneratedCode =
        useCallback(
            async () => {
                if (
                    !generatedInvitation ||
                    copying
                ) {
                    return;
                }

                setCopying(
                    true,
                );

                try {
                    await Clipboard.setStringAsync(
                        generatedInvitation.code,
                    );

                    Alert.alert(
                        'Codice copiato',
                        'Invialo al collega. Potrà usarlo una sola volta.',
                    );
                } finally {
                    setCopying(
                        false,
                    );
                }
            },
            [
                copying,
                generatedInvitation,
            ],
        );

    const revokeInvitation =
        useCallback(
            (
                invitation:
                    OrganizationInvitation,
            ) => {
                const state =
                    getInvitationState(
                        invitation,
                    );

                if (
                    state.tone !==
                    'pending'
                ) {
                    return;
                }

                Alert.alert(
                    'Revoca invito',
                    `Vuoi disattivare il codice di ${invitation.invitedName}?`,
                    [
                        {
                            text:
                                'Annulla',

                            style:
                                'cancel',
                        },

                        {
                            text:
                                'Revoca',

                            style:
                                'destructive',

                            onPress:
                                async () => {
                                    setRevokingId(
                                        invitation.id,
                                    );

                                    try {
                                        const callable =
                                            httpsCallable<
                                                {
                                                    invitationId:
                                                        string;
                                                },
                                                {
                                                    revoked:
                                                        boolean;
                                                }
                                            >(
                                                cloudFunctions,
                                                'revokeOrganizationInvitation',
                                            );

                                        await callable(
                                            {
                                                invitationId:
                                                    invitation.id,
                                            },
                                        );

                                        await loadInvitations();
                                    } catch (error) {
                                        Alert.alert(
                                            'Invito non revocato',
                                            getErrorMessage(
                                                error,
                                            ),
                                        );
                                    } finally {
                                        setRevokingId(
                                            null,
                                        );
                                    }
                                },
                        },
                    ],
                );
            },
            [
                loadInvitations,
            ],
        );

    return (
        <View
            style={
                styles.root
            }
        >
            <LinearGradient
                colors={[
                    '#EAF3FE',
                    '#F5F9FE',
                    '#FBFCFE',
                ]}
                locations={[
                    0,
                    0.46,
                    1,
                ]}
                start={{
                    x:
                        0,

                    y:
                        0.45,
                }}
                end={{
                    x:
                        1,

                    y:
                        0.45,
                }}
                style={
                    StyleSheet.absoluteFill
                }
            />

            <View
                pointerEvents="none"
                style={
                    styles.leftAmbient
                }
            />

            <SafeAreaView
                style={
                    styles.safeArea
                }
                edges={[
                    'top',
                ]}
            >
                <ScrollView
                    showsVerticalScrollIndicator={
                        false
                    }
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={
                        styles.content
                    }
                >
                    <Animated.View
                        entering={
                            FadeInLeft
                                .duration(
                                    430,
                                )
                                .delay(
                                    35,
                                )
                                .easing(
                                    entranceEasing,
                                )
                        }
                    >
                        <AiditSecondaryHeader
                            current="invite"
                            title="Invita collega"
                            description="Crea un codice per farlo entrare nella tua azienda."
                        />
                    </Animated.View>

                    <Animated.View
                        entering={
                            FadeInDown
                                .duration(
                                    470,
                                )
                                .delay(
                                    120,
                                )
                                .easing(
                                    entranceEasing,
                                )
                        }
                        style={
                            styles.inviteCard
                        }
                    >
                        <View
                            style={
                                styles.inviteTop
                            }
                        >
                            <View
                                style={
                                    styles.inviteIcon
                                }
                            >
                                <SymbolView
                                    name={{
                                        ios:
                                            'person.badge.plus',

                                        android:
                                            'person_add',

                                        web:
                                            'person_add',
                                    }}
                                    tintColor={
                                        AiditColors.blue
                                    }
                                    size={
                                        19
                                    }
                                />
                            </View>

                            <View
                                style={
                                    styles.inviteTopText
                                }
                            >
                                <Text
                                    style={
                                        styles.eyebrow
                                    }
                                >
                                    NUOVO INVITO
                                </Text>

                                <Text
                                    style={
                                        styles.inviteTitle
                                    }
                                >
                                    Chi vuoi invitare?
                                </Text>

                                <Text
                                    style={
                                        styles.inviteText
                                    }
                                >
                                    Il codice vale 14 giorni e si usa una sola volta.
                                </Text>
                            </View>
                        </View>

                        <Text
                            style={
                                styles.fieldLabel
                            }
                        >
                            Nome collega
                        </Text>

                        <TextInput
                            value={
                                invitedName
                            }
                            onChangeText={
                                setInvitedName
                            }
                            placeholder="Nome e cognome"
                            placeholderTextColor="#93A3B7"
                            autoCapitalize="words"
                            autoCorrect={
                                false
                            }
                            returnKeyType="done"
                            onSubmitEditing={() => {
                                void generateInvitation();
                            }}
                            style={
                                styles.nameInput
                            }
                        />

                        <Pressable
                            accessibilityRole="button"
                            disabled={
                                generating
                            }
                            onPress={() => {
                                void generateInvitation();
                            }}
                            style={({
                                pressed,
                            }) => [
                                styles.generateButtonOuter,

                                generating &&
                                    styles.disabled,

                                pressed &&
                                    !generating &&
                                    styles.pressed,
                            ]}
                        >
                            <LinearGradient
                                colors={[
                                    AiditColors.blue,
                                    AiditColors.blue2,
                                ]}
                                start={{
                                    x:
                                        0,

                                    y:
                                        0,
                                }}
                                end={{
                                    x:
                                        1,

                                    y:
                                        1,
                                }}
                                style={
                                    styles.generateButton
                                }
                            >
                                {generating ? (
                                    <ActivityIndicator
                                        size="small"
                                        color="#FFFFFF"
                                    />
                                ) : (
                                    <>
                                        <SymbolView
                                            name={{
                                                ios:
                                                    'key.fill',

                                                android:
                                                    'key',

                                                web:
                                                    'key',
                                            }}
                                            tintColor="#FFFFFF"
                                            size={
                                                14
                                            }
                                        />

                                        <Text
                                            style={
                                                styles.generateButtonText
                                            }
                                        >
                                            Genera codice
                                        </Text>
                                    </>
                                )}
                            </LinearGradient>
                        </Pressable>
                    </Animated.View>

                    {generatedInvitation ? (
                        <Animated.View
                            entering={
                                FadeInDown
                                    .duration(
                                        390,
                                    )
                                    .easing(
                                        entranceEasing,
                                    )
                            }
                            style={
                                styles.generatedCard
                            }
                        >
                            <View
                                style={
                                    styles.generatedHeader
                                }
                            >
                                <View>
                                    <Text
                                        style={
                                            styles.generatedKicker
                                        }
                                    >
                                        CODICE PRONTO
                                    </Text>

                                    <Text
                                        style={
                                            styles.generatedName
                                        }
                                    >
                                        {generatedInvitation.invitedName}
                                    </Text>
                                </View>

                                <View
                                    style={
                                        styles.generatedStatus
                                    }
                                >
                                    <View
                                        style={
                                            styles.generatedStatusDot
                                        }
                                    />

                                    <Text
                                        style={
                                            styles.generatedStatusText
                                        }
                                    >
                                        14 giorni
                                    </Text>
                                </View>
                            </View>

                            <Text
                                selectable
                                style={
                                    styles.generatedCode
                                }
                            >
                                {generatedInvitation.code}
                            </Text>

                            <Pressable
                                accessibilityRole="button"
                                disabled={
                                    copying
                                }
                                onPress={() => {
                                    void copyGeneratedCode();
                                }}
                                style={({
                                    pressed,
                                }) => [
                                    styles.copyButton,

                                    pressed &&
                                        styles.pressed,
                                ]}
                            >
                                <SymbolView
                                    name={{
                                        ios:
                                            'doc.on.doc.fill',

                                        android:
                                            'content_copy',

                                        web:
                                            'content_copy',
                                    }}
                                    tintColor={
                                        AiditColors.blue
                                    }
                                    size={
                                        13
                                    }
                                />

                                <Text
                                    style={
                                        styles.copyButtonText
                                    }
                                >
                                    Copia codice
                                </Text>
                            </Pressable>

                            <Text
                                style={
                                    styles.generatedHint
                                }
                            >
                                Copialo ora e invialo al collega.
                            </Text>
                        </Animated.View>
                    ) : null}

                    <Animated.View
                        entering={
                            FadeInDown
                                .duration(
                                    470,
                                )
                                .delay(
                                    235,
                                )
                                .easing(
                                    entranceEasing,
                                )
                        }
                        style={
                            styles.section
                        }
                    >
                        <View
                            style={
                                styles.sectionHeader
                            }
                        >
                            <View>
                                <Text
                                    style={
                                        styles.sectionKicker
                                    }
                                >
                                    INVITI
                                </Text>

                                <Text
                                    style={
                                        styles.sectionTitle
                                    }
                                >
                                    Codici generati
                                </Text>
                            </View>

                            <View
                                style={
                                    styles.counter
                                }
                            >
                                <Text
                                    style={
                                        styles.counterText
                                    }
                                >
                                    {activeInvitationsCount}
                                </Text>
                            </View>
                        </View>

                        {loadingData ? (
                            <View
                                style={
                                    styles.loader
                                }
                            >
                                <ActivityIndicator
                                    size="small"
                                    color={
                                        AiditColors.blue
                                    }
                                />
                            </View>
                        ) : visibleInvitations.length >
                          0 ? (
                            <View
                                style={
                                    styles.rowsCard
                                }
                            >
                                {visibleInvitations.map(
                                    (
                                        invitation,
                                        index,
                                    ) => {
                                        const state =
                                            getInvitationState(
                                                invitation,
                                            );

                                        const pending =
                                            state.tone ===
                                            'pending';

                                        return (
                                            <View
                                                key={
                                                    invitation.id
                                                }
                                                style={[
                                                    styles.invitationRow,

                                                    index !==
                                                        visibleInvitations.length -
                                                            1 &&
                                                        styles.rowBorder,
                                                ]}
                                            >
                                                <View
                                                    style={
                                                        styles.rowAvatar
                                                    }
                                                >
                                                    <Text
                                                        style={
                                                            styles.rowAvatarText
                                                        }
                                                    >
                                                        {invitation.invitedName
                                                            .trim()
                                                            .charAt(
                                                                0,
                                                            )
                                                            .toUpperCase() ||
                                                            'C'}
                                                    </Text>
                                                </View>

                                                <View
                                                    style={
                                                        styles.rowBody
                                                    }
                                                >
                                                    <Text
                                                        numberOfLines={
                                                            1
                                                        }
                                                        style={
                                                            styles.rowName
                                                        }
                                                    >
                                                        {invitation.invitedName}
                                                    </Text>

                                                    <Text
                                                        style={
                                                            styles.rowMeta
                                                        }
                                                    >
                                                        {pending
                                                            ? `Scade ${formatShortDate(
                                                                  invitation.expiresAtMillis,
                                                              )} · •••• ${invitation.codeLast4}`
                                                            : state.label}
                                                    </Text>
                                                </View>

                                                <View
                                                    style={[
                                                        styles.statusBadge,

                                                        state.tone ===
                                                            'success' &&
                                                            styles.statusSuccess,

                                                        state.tone ===
                                                            'muted' &&
                                                            styles.statusMuted,
                                                    ]}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.statusText,

                                                            state.tone ===
                                                                'success' &&
                                                                styles.statusTextSuccess,

                                                            state.tone ===
                                                                'muted' &&
                                                                styles.statusTextMuted,
                                                        ]}
                                                    >
                                                        {state.label}
                                                    </Text>
                                                </View>

                                                {pending ? (
                                                    <Pressable
                                                        accessibilityRole="button"
                                                        accessibilityLabel={`Revoca invito di ${invitation.invitedName}`}
                                                        disabled={
                                                            revokingId ===
                                                            invitation.id
                                                        }
                                                        onPress={() => {
                                                            revokeInvitation(
                                                                invitation,
                                                            );
                                                        }}
                                                        style={({
                                                            pressed,
                                                        }) => [
                                                            styles.revokeButton,

                                                            pressed &&
                                                                styles.pressed,
                                                        ]}
                                                    >
                                                        {revokingId ===
                                                        invitation.id ? (
                                                            <ActivityIndicator
                                                                size="small"
                                                                color="#75889E"
                                                            />
                                                        ) : (
                                                            <SymbolView
                                                                name={{
                                                                    ios:
                                                                        'xmark',

                                                                    android:
                                                                        'close',

                                                                    web:
                                                                        'close',
                                                                }}
                                                                tintColor="#75889E"
                                                                size={
                                                                    11
                                                                }
                                                            />
                                                        )}
                                                    </Pressable>
                                                ) : null}
                                            </View>
                                        );
                                    },
                                )}
                            </View>
                        ) : (
                            <View
                                style={
                                    styles.emptyCard
                                }
                            >
                                <Text
                                    style={
                                        styles.emptyTitle
                                    }
                                >
                                    Nessun invito
                                </Text>

                                <Text
                                    style={
                                        styles.emptyText
                                    }
                                >
                                    I codici che generi compariranno qui.
                                </Text>
                            </View>
                        )}
                    </Animated.View>

                    <Animated.View
                        entering={
                            FadeInDown
                                .duration(
                                    470,
                                )
                                .delay(
                                    330,
                                )
                                .easing(
                                    entranceEasing,
                                )
                        }
                        style={
                            styles.section
                        }
                    >
                        <View
                            style={
                                styles.sectionHeader
                            }
                        >
                            <View>
                                <Text
                                    style={
                                        styles.sectionKicker
                                    }
                                >
                                    AZIENDA
                                </Text>

                                <Text
                                    style={
                                        styles.sectionTitle
                                    }
                                >
                                    Colleghi in AIDIT
                                </Text>
                            </View>

                            <View
                                style={
                                    styles.counter
                                }
                            >
                                <Text
                                    style={
                                        styles.counterText
                                    }
                                >
                                    {members.length}
                                </Text>
                            </View>
                        </View>

                        {loadingData ? (
                            <View
                                style={
                                    styles.loader
                                }
                            >
                                <ActivityIndicator
                                    size="small"
                                    color={
                                        AiditColors.blue
                                    }
                                />
                            </View>
                        ) : members.length >
                          0 ? (
                            <View
                                style={
                                    styles.rowsCard
                                }
                            >
                                {members.map(
                                    (
                                        member,
                                        index,
                                    ) => (
                                        <View
                                            key={
                                                member.id
                                            }
                                            style={[
                                                styles.memberRow,

                                                index !==
                                                    members.length -
                                                        1 &&
                                                    styles.rowBorder,
                                            ]}
                                        >
                                            <View
                                                style={
                                                    styles.memberAvatar
                                                }
                                            >
                                                <Text
                                                    style={
                                                        styles.memberAvatarText
                                                    }
                                                >
                                                    {member.displayName
                                                        .trim()
                                                        .charAt(
                                                            0,
                                                        )
                                                        .toUpperCase() ||
                                                        'A'}
                                                </Text>
                                            </View>

                                            <View
                                                style={
                                                    styles.rowBody
                                                }
                                            >
                                                <Text
                                                    numberOfLines={
                                                        1
                                                    }
                                                    style={
                                                        styles.rowName
                                                    }
                                                >
                                                    {member.displayName}
                                                </Text>

                                                <Text
                                                    numberOfLines={
                                                        1
                                                    }
                                                    style={
                                                        styles.rowMeta
                                                    }
                                                >
                                                    {member.email}
                                                </Text>
                                            </View>

                                            <Text
                                                style={
                                                    styles.roleText
                                                }
                                            >
                                                {getRoleLabel(
                                                    member.role,
                                                )}
                                            </Text>
                                        </View>
                                    ),
                                )}
                            </View>
                        ) : (
                            <View
                                style={
                                    styles.emptyCard
                                }
                            >
                                <Text
                                    style={
                                        styles.emptyTitle
                                    }
                                >
                                    Nessun collega
                                </Text>
                            </View>
                        )}
                    </Animated.View>
                </ScrollView>
            </SafeAreaView>
        </View>
    );
}

const styles =
    StyleSheet.create({
        root: {
            flex:
                1,

            backgroundColor:
                '#F5F9FE',
        },

        safeArea: {
            flex:
                1,
        },

        leftAmbient: {
            position:
                'absolute',

            left:
                -130,

            top:
                120,

            width:
                280,

            height:
                430,

            borderRadius:
                150,

            backgroundColor:
                'rgba(54,125,229,0.065)',
        },

        content: {
            paddingHorizontal:
                18,

            paddingTop:
                13,

            paddingBottom:
                126,
        },

        inviteCard: {
            overflow:
                'hidden',

            padding:
                16,

            borderRadius:
                23,

            backgroundColor:
                'rgba(255,255,255,0.86)',

            borderWidth:
                1,

            borderColor:
                'rgba(96,137,185,0.18)',

            shadowColor:
                '#31567C',

            shadowOpacity:
                0.07,

            shadowRadius:
                20,

            shadowOffset: {
                width:
                    0,

                height:
                    8,
            },

            elevation:
                3,
        },

        inviteTop: {
            flexDirection:
                'row',

            alignItems:
                'center',

            marginBottom:
                18,
        },

        inviteIcon: {
            width:
                48,

            height:
                48,

            alignItems:
                'center',

            justifyContent:
                'center',

            marginRight:
                12,

            borderRadius:
                15,

            backgroundColor:
                '#E8F2FF',

            borderWidth:
                1,

            borderColor:
                'rgba(50,111,185,0.11)',
        },

        inviteTopText: {
            flex:
                1,

            minWidth:
                0,
        },

        eyebrow: {
            marginBottom:
                3,

            color:
                '#7188A1',

            fontSize:
                6.9,

            lineHeight:
                9,

            fontWeight:
                '900',

            letterSpacing:
                1.1,
        },

        inviteTitle: {
            color:
                AiditColors.navy,

            fontSize:
                18,

            lineHeight:
                22,

            fontWeight:
                '900',

            letterSpacing:
                -0.38,
        },

        inviteText: {
            marginTop:
                4,

            color:
                '#708399',

            fontSize:
                9.4,

            lineHeight:
                13.5,

            fontWeight:
                '600',
        },

        fieldLabel: {
            marginBottom:
                7,

            marginLeft:
                2,

            color:
                '#5F748C',

            fontSize:
                9.2,

            lineHeight:
                12,

            fontWeight:
                '800',
        },

        nameInput: {
            minHeight:
                50,

            paddingHorizontal:
                14,

            borderRadius:
                15,

            color:
                AiditColors.text,

            fontSize:
                12.5,

            fontWeight:
                '700',

            backgroundColor:
                '#F0F5FB',

            borderWidth:
                1,

            borderColor:
                '#D7E3EF',
        },

        generateButtonOuter: {
            marginTop:
                11,

            borderRadius:
                15,

            shadowColor:
                AiditColors.blue,

            shadowOpacity:
                0.16,

            shadowRadius:
                14,

            shadowOffset: {
                width:
                    0,

                height:
                    6,
            },

            elevation:
                4,
        },

        generateButton: {
            minHeight:
                49,

            flexDirection:
                'row',

            alignItems:
                'center',

            justifyContent:
                'center',

            gap:
                8,

            borderRadius:
                15,
        },

        generateButtonText: {
            color:
                '#FFFFFF',

            fontSize:
                10.5,

            lineHeight:
                14,

            fontWeight:
                '900',
        },

        generatedCard: {
            marginTop:
                13,

            padding:
                16,

            borderRadius:
                22,

            backgroundColor:
                '#DDEBFC',

            borderWidth:
                1,

            borderColor:
                '#BED3EC',
        },

        generatedHeader: {
            flexDirection:
                'row',

            alignItems:
                'center',

            justifyContent:
                'space-between',
        },

        generatedKicker: {
            marginBottom:
                3,

            color:
                '#6080A4',

            fontSize:
                6.8,

            lineHeight:
                9,

            fontWeight:
                '900',

            letterSpacing:
                1.05,
        },

        generatedName: {
            color:
                '#21476F',

            fontSize:
                11,

            lineHeight:
                15,

            fontWeight:
                '900',
        },

        generatedStatus: {
            flexDirection:
                'row',

            alignItems:
                'center',

            gap:
                5,

            paddingHorizontal:
                8,

            paddingVertical:
                6,

            borderRadius:
                10,

            backgroundColor:
                'rgba(255,255,255,0.62)',
        },

        generatedStatusDot: {
            width:
                6,

            height:
                6,

            borderRadius:
                3,

            backgroundColor:
                '#3EAD78',
        },

        generatedStatusText: {
            color:
                '#477A61',

            fontSize:
                7.4,

            lineHeight:
                10,

            fontWeight:
                '900',
        },

        generatedCode: {
            marginTop:
                16,

            color:
                AiditColors.navy,

            fontSize:
                24,

            lineHeight:
                30,

            fontWeight:
                '900',

            letterSpacing:
                2.1,

            textAlign:
                'center',
        },

        copyButton: {
            minHeight:
                43,

            flexDirection:
                'row',

            alignItems:
                'center',

            justifyContent:
                'center',

            gap:
                7,

            marginTop:
                14,

            borderRadius:
                13,

            backgroundColor:
                'rgba(255,255,255,0.74)',

            borderWidth:
                1,

            borderColor:
                'rgba(74,116,167,0.13)',
        },

        copyButtonText: {
            color:
                AiditColors.blue,

            fontSize:
                9.6,

            lineHeight:
                13,

            fontWeight:
                '900',
        },

        generatedHint: {
            marginTop:
                8,

            color:
                '#6B829B',

            fontSize:
                8,

            lineHeight:
                11,

            fontWeight:
                '600',

            textAlign:
                'center',
        },

        section: {
            marginTop:
                23,
        },

        sectionHeader: {
            minHeight:
                47,

            flexDirection:
                'row',

            alignItems:
                'center',

            justifyContent:
                'space-between',

            marginBottom:
                8,
        },

        sectionKicker: {
            marginBottom:
                3,

            color:
                '#8294A8',

            fontSize:
                6.8,

            lineHeight:
                9,

            fontWeight:
                '900',

            letterSpacing:
                1.05,
        },

        sectionTitle: {
            color:
                AiditColors.navy,

            fontSize:
                17,

            lineHeight:
                21,

            fontWeight:
                '900',

            letterSpacing:
                -0.32,
        },

        counter: {
            minWidth:
                30,

            height:
                30,

            alignItems:
                'center',

            justifyContent:
                'center',

            paddingHorizontal:
                8,

            borderRadius:
                10,

            backgroundColor:
                '#DDEAF9',

            borderWidth:
                1,

            borderColor:
                '#C6D9EE',
        },

        counterText: {
            color:
                AiditColors.blue,

            fontSize:
                8.5,

            fontWeight:
                '900',
        },

        rowsCard: {
            overflow:
                'hidden',

            borderRadius:
                18,

            backgroundColor:
                'rgba(255,255,255,0.78)',

            borderWidth:
                1,

            borderColor:
                'rgba(105,139,177,0.15)',
        },

        invitationRow: {
            minHeight:
                68,

            flexDirection:
                'row',

            alignItems:
                'center',

            paddingHorizontal:
                12,

            paddingVertical:
                9,
        },

        memberRow: {
            minHeight:
                66,

            flexDirection:
                'row',

            alignItems:
                'center',

            paddingHorizontal:
                12,

            paddingVertical:
                9,
        },

        rowBorder: {
            borderBottomWidth:
                StyleSheet.hairlineWidth,

            borderBottomColor:
                'rgba(115,145,180,0.18)',
        },

        rowAvatar: {
            width:
                37,

            height:
                37,

            alignItems:
                'center',

            justifyContent:
                'center',

            marginRight:
                10,

            borderRadius:
                12,

            backgroundColor:
                '#E5EFFB',
        },

        rowAvatarText: {
            color:
                AiditColors.blue,

            fontSize:
                12,

            fontWeight:
                '900',
        },

        memberAvatar: {
            width:
                37,

            height:
                37,

            alignItems:
                'center',

            justifyContent:
                'center',

            marginRight:
                10,

            borderRadius:
                12,

            backgroundColor:
                '#E8F2FF',
        },

        memberAvatarText: {
            color:
                '#315C8A',

            fontSize:
                12,

            fontWeight:
                '900',
        },

        rowBody: {
            flex:
                1,

            minWidth:
                0,
        },

        rowName: {
            color:
                '#36516D',

            fontSize:
                10.5,

            lineHeight:
                14,

            fontWeight:
                '900',
        },

        rowMeta: {
            marginTop:
                2,

            color:
                '#8393A5',

            fontSize:
                7.8,

            lineHeight:
                11,

            fontWeight:
                '600',
        },

        statusBadge: {
            minHeight:
                25,

            alignItems:
                'center',

            justifyContent:
                'center',

            marginLeft:
                8,

            paddingHorizontal:
                8,

            borderRadius:
                9,

            backgroundColor:
                '#FFF2D9',
        },

        statusSuccess: {
            backgroundColor:
                '#E4F4EC',
        },

        statusMuted: {
            backgroundColor:
                '#EDF1F5',
        },

        statusText: {
            color:
                '#9C7738',

            fontSize:
                6.9,

            lineHeight:
                9,

            fontWeight:
                '900',
        },

        statusTextSuccess: {
            color:
                '#4A8367',
        },

        statusTextMuted: {
            color:
                '#7C8C9C',
        },

        revokeButton: {
            width:
                29,

            height:
                29,

            alignItems:
                'center',

            justifyContent:
                'center',

            marginLeft:
                5,

            borderRadius:
                10,

            backgroundColor:
                '#EDF2F7',
        },

        roleText: {
            marginLeft:
                9,

            color:
                '#6E839A',

            fontSize:
                7.5,

            lineHeight:
                10,

            fontWeight:
                '900',
        },

        loader: {
            minHeight:
                94,

            alignItems:
                'center',

            justifyContent:
                'center',

            borderRadius:
                18,

            backgroundColor:
                'rgba(255,255,255,0.72)',
        },

        emptyCard: {
            minHeight:
                96,

            alignItems:
                'center',

            justifyContent:
                'center',

            paddingHorizontal:
                24,

            borderRadius:
                18,

            backgroundColor:
                'rgba(255,255,255,0.70)',

            borderWidth:
                1,

            borderColor:
                'rgba(105,139,177,0.13)',
        },

        emptyTitle: {
            color:
                '#49637E',

            fontSize:
                10.5,

            lineHeight:
                14,

            fontWeight:
                '900',
        },

        emptyText: {
            marginTop:
                3,

            color:
                '#8797A8',

            fontSize:
                8.2,

            lineHeight:
                11.5,

            fontWeight:
                '600',

            textAlign:
                'center',
        },

        disabled: {
            opacity:
                0.58,
        },

        pressed: {
            opacity:
                0.72,

            transform: [
                {
                    scale:
                        0.987,
                },
            ],
        },
    });