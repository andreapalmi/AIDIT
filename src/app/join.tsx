import {
    LinearGradient,
} from 'expo-linear-gradient';

import {
    useLocalSearchParams,
    useRouter,
} from 'expo-router';

import {
    SymbolView,
} from 'expo-symbols';

import {
    useMemo,
    useRef,
    useState,
} from 'react';

import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Animated as NativeAnimated,
    Easing as NativeEasing,
    Platform,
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
} from 'react-native-reanimated';

import {
    SafeAreaView,
} from 'react-native-safe-area-context';

import {
    createUserWithEmailAndPassword,
    deleteUser,
    updateProfile,
    type User,
} from 'firebase/auth';

import {
    getFunctions,
    httpsCallable,
} from 'firebase/functions';

import {
    AiditAgent,
} from '@/components/aidit/AiditAgent';

import {
    ConfindustriaLogo,
} from '@/components/branding/ConfindustriaLogo';

import {
    CodeRouteHelpModal,
} from '@/components/onboarding/CodeRouteHelpModal';

import {
    AiditColors,
} from '@/constants/aidit-theme';

import {
    useAuth,
} from '@/context/AuthContext';

import {
    setAiditSetupCompletionPending,
} from '@/lib/aidit-ui-state';

import {
    auth,
    firebaseApp,
} from '@/lib/firebase';

type JoinStep =
    | 1
    | 2;

type OrganizationInvitationPreview = {
    invitedName: string;
    organizationName: string;
    expiresAt: string;
};

const cloudFunctions =
    getFunctions(
        firebaseApp,
        'europe-west1',
    );

const transitionEasing =
    NativeEasing.bezier(
        0.22,
        1,
        0.36,
        1,
    );

function isConfindustriaCodeFormat(
    value: string,
) {
    const normalized =
        value
            .trim()
            .toUpperCase()
            .replace(
                /[^A-Z0-9]/g,
                '',
            );

    return /^CFAIDIT[A-Z0-9]{8}$/.test(
        normalized,
    );
}

function formatInvitationCode(
    value: string,
) {
    const uppercase =
        value.toUpperCase();

    const compact =
        uppercase.replace(
            /[^A-Z0-9]/g,
            '',
        );

    if (
        'CFAIDIT'.startsWith(
            compact,
        ) ||
        compact.startsWith(
            'CFAIDIT',
        )
    ) {
        return uppercase
            .replace(
                /[^A-Z0-9-]/g,
                '',
            )
            .slice(
                0,
                18,
            );
    }

    const normalized =
        compact.slice(
            0,
            12,
        );

    return (
        normalized
            .match(
                /.{1,4}/g,
            )
            ?.join(
                '-',
            ) ??
        normalized
    );
}

async function validateOrganizationInvitation(
    rawCode: string,
) {
    const code =
        rawCode
            .trim()
            .toUpperCase()
            .replace(
                /[^A-Z0-9]/g,
                '',
            );

    if (
        code.length !==
        12
    ) {
        const error =
            new Error(
                'Codice non valido.',
            ) as Error & {
                code: string;
            };

        error.code =
            'aidit/invalid-organization-invitation';

        throw error;
    }

    const callable =
        httpsCallable<
            {
                code: string;
            },
            OrganizationInvitationPreview
        >(
            cloudFunctions,
            'validateOrganizationInvitation',
        );

    const result =
        await callable({
            code,
        });

    return result.data;
}

async function registerInvitedMember({
    inviteCode,
    displayName,
    email,
    password,
}: {
    inviteCode: string;
    displayName: string;
    email: string;
    password: string;
}) {
    const code =
        inviteCode
            .trim()
            .toUpperCase()
            .replace(
                /[^A-Z0-9]/g,
                '',
            );

    const cleanDisplayName =
        displayName.trim();

    const cleanEmail =
        email
            .trim()
            .toLowerCase();

    if (
        cleanDisplayName.length <
        2
    ) {
        const error =
            new Error(
                'Nome non valido.',
            ) as Error & {
                code: string;
            };

        error.code =
            'aidit/invalid-display-name';

        throw error;
    }

    if (
        password.length <
        8
    ) {
        const error =
            new Error(
                'Password troppo corta.',
            ) as Error & {
                code: string;
            };

        error.code =
            'aidit/weak-password';

        throw error;
    }

    await validateOrganizationInvitation(
        code,
    );

    let createdUser:
        User |
        null =
        null;

    try {
        const credential =
            await createUserWithEmailAndPassword(
                auth,
                cleanEmail,
                password,
            );

        createdUser =
            credential.user;

        await updateProfile(
            createdUser,
            {
                displayName:
                    cleanDisplayName,
            },
        );

        await createdUser.getIdToken(
            true,
        );

        const callable =
            httpsCallable<
                {
                    code: string;
                    displayName: string;
                    email: string;
                },
                {
                    organizationId: string;
                    organizationName: string;
                }
            >(
                cloudFunctions,
                'redeemOrganizationInvitation',
            );

        await callable({
            code,

            displayName:
                cleanDisplayName,

            email:
                cleanEmail,
        });
    } catch (error) {
        if (
            createdUser
        ) {
            await deleteUser(
                createdUser,
            ).catch(
                () => {},
            );
        }

        throw error;
    }
}

function getCallableAiditCode(
    error: unknown,
) {
    const directCode =
        (
            error as {
                code?: string;
            }
        )?.code;

    if (
        directCode?.startsWith(
            'aidit/',
        )
    ) {
        return directCode;
    }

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

    return directCode ?? '';
}

function getErrorMessage(
    error: unknown,
) {
    const code =
        getCallableAiditCode(
            error,
        );

    switch (code) {
        case 'aidit/invalid-organization-invitation':
            return 'Il codice non è valido.';

        case 'aidit/organization-invitation-expired':
            return 'Il codice è già stato usato oppure è scaduto.';

        case 'aidit/organization-not-available':
            return 'L’azienda collegata al codice non è disponibile.';

        case 'aidit/invalid-display-name':
            return 'Inserisci nome e cognome.';

        case 'aidit/weak-password':
            return 'Usa almeno 8 caratteri per la password.';

        case 'aidit/account-already-associated':
            return 'Questo account è già collegato a un’azienda.';

        case 'auth/invalid-email':
            return 'Inserisci un indirizzo email valido.';

        case 'auth/email-already-in-use':
            return 'Esiste già un account associato a questa email.';

        case 'auth/weak-password':
            return 'La password scelta è troppo debole.';

        case 'auth/network-request-failed':
        case 'functions/unavailable':
            return 'Controlla la connessione internet e riprova.';

        case 'auth/too-many-requests':
            return 'Troppi tentativi. Riprova tra qualche minuto.';

        default:
            return 'Non siamo riusciti a completare l’operazione. Riprova.';
    }
}

function JoinHeader({
    step,
    onBack,
}: {
    step: JoinStep;
    onBack: () => void;
}) {
    return (
        <View
            style={
                styles.header
            }
        >
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="Indietro"
                hitSlop={
                    10
                }
                onPress={
                    onBack
                }
                style={({
                    pressed,
                }) => [
                    styles.backButton,

                    pressed &&
                        styles.pressed,
                ]}
            >
                <SymbolView
                    name={{
                        ios:
                            'chevron.left',

                        android:
                            'chevron_left',

                        web:
                            'chevron_left',
                    }}
                    tintColor={
                        AiditColors.blue
                    }
                    size={
                        12
                    }
                />

                <Text
                    style={
                        styles.backText
                    }
                >
                    Indietro
                </Text>
            </Pressable>

            <View
                style={
                    styles.brandMini
                }
            >
                <ConfindustriaLogo
                    tone="aidit"
                    style={
                        styles.brandMiniLogo
                    }
                />

                <Text
                    style={
                        styles.brandMiniText
                    }
                >
                    AIDIT
                </Text>
            </View>

            <Text
                style={
                    styles.stepText
                }
            >
                {step}/2
            </Text>
        </View>
    );
}

function PrimaryButton({
    label,
    loading,
    disabled = false,
    onPress,
}: {
    label: string;
    loading: boolean;
    disabled?: boolean;
    onPress: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            disabled={
                loading ||
                disabled
            }
            onPress={
                onPress
            }
            style={({
                pressed,
            }) => [
                styles.primaryButtonOuter,

                (
                    loading ||
                    disabled
                ) &&
                    styles.disabled,

                pressed &&
                    !loading &&
                    !disabled &&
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
                    styles.primaryButton
                }
            >
                {loading ? (
                    <ActivityIndicator
                        size="small"
                        color="#FFFFFF"
                    />
                ) : (
                    <Text
                        style={
                            styles.primaryButtonText
                        }
                    >
                        {label}
                    </Text>
                )}
            </LinearGradient>
        </Pressable>
    );
}

function CompletionScreen({
    ready,
    organizationName,
    onContinue,
}: {
    ready: boolean;
    organizationName: string;
    onContinue: () => void;
}) {
    return (
        <View
            style={
                styles.completionRoot
            }
        >
            <LinearGradient
                colors={[
                    '#FFFFFF',
                    '#F6FAFF',
                    '#EAF3FE',
                ]}
                style={
                    StyleSheet.absoluteFill
                }
            />

            <SafeAreaView
                style={
                    styles.completionSafeArea
                }
                edges={[
                    'top',
                    'bottom',
                ]}
            >
                <Animated.View
                    entering={
                        FadeInDown
                            .duration(
                                380,
                            )
                            .delay(
                                40,
                            )
                            .easing(
                                Easing.out(
                                    Easing.cubic,
                                ),
                            )
                    }
                    style={
                        styles.completionBrand
                    }
                >
                    <ConfindustriaLogo
                        tone="aidit"
                        style={
                            styles.completionBrandLogo
                        }
                    />

                    <Text
                        style={
                            styles.completionBrandText
                        }
                    >
                        CONFINDUSTRIA
                    </Text>
                </Animated.View>

                <View
                    style={
                        styles.completionMain
                    }
                >
                    <Animated.View
                        entering={
                            FadeInDown
                                .duration(
                                    480,
                                )
                                .delay(
                                    150,
                                )
                                .easing(
                                    Easing.out(
                                        Easing.cubic,
                                    ),
                                )
                        }
                        style={
                            styles.completionAgent
                        }
                    >
                        <AiditAgent
                            size={
                                96
                            }
                            mode="success"
                        />
                    </Animated.View>

                    <Animated.View
                        entering={
                            FadeInDown
                                .duration(
                                    450,
                                )
                                .delay(
                                    280,
                                )
                                .easing(
                                    Easing.out(
                                        Easing.cubic,
                                    ),
                                )
                        }
                        style={
                            styles.completionCopy
                        }
                    >
                        <Text
                            style={
                                styles.completionKicker
                            }
                        >
                            ✓ ACCESSO COMPLETATO
                        </Text>

                        <Text
                            style={
                                styles.completionTitle
                            }
                        >
                            Sei dentro.
                        </Text>

                        <Text
                            style={
                                styles.completionSubtitle
                            }
                        >
                            Ora fai parte di {organizationName}.
                        </Text>
                    </Animated.View>
                </View>

                <Animated.View
                    entering={
                        FadeInDown
                            .duration(
                                460,
                            )
                            .delay(
                                430,
                            )
                            .easing(
                                Easing.out(
                                    Easing.cubic,
                                ),
                            )
                    }
                    style={
                        styles.completionBottom
                    }
                >
                    <PrimaryButton
                        label="Continua"
                        loading={
                            !ready
                        }
                        disabled={
                            !ready
                        }
                        onPress={
                            onContinue
                        }
                    />
                </Animated.View>
            </SafeAreaView>
        </View>
    );
}

export default function JoinScreen() {
    const router =
        useRouter();

    const params =
        useLocalSearchParams<{
            code?:
                | string
                | string[];
        }>();

    const rawCodeParam =
        Array.isArray(
            params.code,
        )
            ? params.code[0]
            : params.code;

    const {
        profile,
    } =
        useAuth();

    const [
        step,
        setStep,
    ] =
        useState<JoinStep>(
            1,
        );

    const [
        code,
        setCode,
    ] =
        useState(
            formatInvitationCode(
                rawCodeParam ??
                    '',
            ),
        );

    const [
        confindustriaCodeDetected,
        setConfindustriaCodeDetected,
    ] =
        useState<string | null>(
            null,
        );

    const [
        preview,
        setPreview,
    ] =
        useState<
            OrganizationInvitationPreview |
            null
        >(null);

    const [
        displayName,
        setDisplayName,
    ] =
        useState('');

    const [
        email,
        setEmail,
    ] =
        useState('');

    const [
        password,
        setPassword,
    ] =
        useState('');

    const [
        showPassword,
        setShowPassword,
    ] =
        useState(false);

    const [
        checkingCode,
        setCheckingCode,
    ] =
        useState(false);

    const [
        registering,
        setRegistering,
    ] =
        useState(false);

    const [
        registrationComplete,
        setRegistrationComplete,
    ] =
        useState(false);

    const [
        transitioning,
        setTransitioning,
    ] =
        useState(false);

    const scrollRef =
        useRef<ScrollView>(
            null,
        );

    const pageOpacity =
        useRef(
            new NativeAnimated.Value(
                1,
            ),
        ).current;

    const pageY =
        useRef(
            new NativeAnimated.Value(
                0,
            ),
        ).current;

    const normalizedCode =
        code.replace(
            /[^A-Z0-9]/g,
            '',
        );

    const accountValid =
        useMemo(
            () =>
                displayName
                    .trim()
                    .length >=
                    2 &&
                email
                    .trim()
                    .length >
                    0 &&
                password.length >=
                    8,
            [
                displayName,
                email,
                password,
            ],
        );

    function transitionToStep(
        nextStep: JoinStep,
    ) {
        if (
            transitioning ||
            nextStep === step
        ) {
            return;
        }

        setTransitioning(
            true,
        );

        NativeAnimated.parallel(
            [
                NativeAnimated.timing(
                    pageOpacity,
                    {
                        toValue:
                            0,

                        duration:
                            180,

                        easing:
                            NativeEasing.out(
                                NativeEasing.cubic,
                            ),

                        useNativeDriver:
                            true,
                    },
                ),

                NativeAnimated.timing(
                    pageY,
                    {
                        toValue:
                            -7,

                        duration:
                            180,

                        easing:
                            NativeEasing.out(
                                NativeEasing.cubic,
                            ),

                        useNativeDriver:
                            true,
                    },
                ),
            ],
        ).start(
            () => {
                setStep(
                    nextStep,
                );

                scrollRef.current?.scrollTo(
                    {
                        y:
                            0,

                        animated:
                            false,
                    },
                );

                pageY.setValue(
                    8,
                );

                NativeAnimated.parallel(
                    [
                        NativeAnimated.timing(
                            pageOpacity,
                            {
                                toValue:
                                    1,

                                duration:
                                    300,

                                easing:
                                    transitionEasing,

                                useNativeDriver:
                                    true,
                            },
                        ),

                        NativeAnimated.timing(
                            pageY,
                            {
                                toValue:
                                    0,

                                duration:
                                    330,

                                easing:
                                    transitionEasing,

                                useNativeDriver:
                                    true,
                            },
                        ),
                    ],
                ).start(
                    () => {
                        setTransitioning(
                            false,
                        );
                    },
                );
            },
        );
    }

    function handleCodeChange(
        value: string,
    ) {
        if (
            isConfindustriaCodeFormat(
                value,
            )
        ) {
            setConfindustriaCodeDetected(
                value
                    .trim()
                    .toUpperCase(),
            );

            setPreview(
                null,
            );

            return;
        }

        setCode(
            formatInvitationCode(
                value,
            ),
        );

        setPreview(
            null,
        );
    }

    async function handleCodeContinue() {
        if (
            checkingCode
        ) {
            return;
        }

        if (
            isConfindustriaCodeFormat(
                code,
            )
        ) {
            setConfindustriaCodeDetected(
                code
                    .trim()
                    .toUpperCase(),
            );

            return;
        }

        if (
            normalizedCode.length !==
            12
        ) {
            Alert.alert(
                'Codice invito',
                'Inserisci il codice ricevuto dal collega.',
            );

            return;
        }

        setCheckingCode(
            true,
        );

        try {
            const result =
                await validateOrganizationInvitation(
                    code,
                );

            setPreview(
                result,
            );

            if (
                !displayName.trim()
            ) {
                setDisplayName(
                    result.invitedName,
                );
            }

            transitionToStep(
                2,
            );
        } catch (error) {
            setPreview(
                null,
            );

            Alert.alert(
                'Codice non valido',
                getErrorMessage(
                    error,
                ),
            );
        } finally {
            setCheckingCode(
                false,
            );
        }
    }

    async function handleRegister() {
        if (
            registering ||
            !accountValid ||
            !preview
        ) {
            return;
        }

        setRegistering(
            true,
        );

        setAiditSetupCompletionPending(
            true,
        );

        try {
            await registerInvitedMember(
                {
                    inviteCode:
                        code,

                    displayName,
                    email,
                    password,
                },
            );

            setRegistrationComplete(
                true,
            );
        } catch (error) {
            setAiditSetupCompletionPending(
                false,
            );

            Alert.alert(
                'Accesso non completato',
                getErrorMessage(
                    error,
                ),
            );
        } finally {
            setRegistering(
                false,
            );
        }
    }

    function handleBack() {
        if (
            transitioning ||
            registering
        ) {
            return;
        }

        if (
            step === 2
        ) {
            transitionToStep(
                1,
            );

            return;
        }

        router.back();
    }

    function handleContinueToApp() {
        if (
            !profile?.organizationId
        ) {
            return;
        }

        setAiditSetupCompletionPending(
            false,
        );

        router.replace(
            '/',
        );
    }

    if (
        registrationComplete
    ) {
        return (
            <CompletionScreen
                ready={
                    Boolean(
                        profile?.organizationId,
                    )
                }
                organizationName={
                    preview?.organizationName ??
                    'questa azienda'
                }
                onContinue={
                    handleContinueToApp
                }
            />
        );
    }

    return (
        <View
            style={
                styles.root
            }
        >
            <LinearGradient
                colors={[
                    '#FFFFFF',
                    '#F7FAFF',
                    '#EDF5FE',
                ]}
                locations={[
                    0,
                    0.48,
                    1,
                ]}
                style={
                    StyleSheet.absoluteFill
                }
            />

            <View
                pointerEvents="none"
                style={
                    styles.ambient
                }
            />

            <SafeAreaView
                style={
                    styles.safeArea
                }
                edges={[
                    'top',
                    'bottom',
                ]}
            >
                <JoinHeader
                    step={
                        step
                    }
                    onBack={
                        handleBack
                    }
                />

                <KeyboardAvoidingView
                    style={
                        styles.keyboardArea
                    }
                    behavior={
                        Platform.OS ===
                        'ios'
                            ? 'padding'
                            : undefined
                    }
                >
                    <NativeAnimated.View
                        style={[
                            styles.page,

                            {
                                opacity:
                                    pageOpacity,

                                transform: [
                                    {
                                        translateY:
                                            pageY,
                                    },
                                ],
                            },
                        ]}
                    >
                        <ScrollView
                            ref={
                                scrollRef
                            }
                            showsVerticalScrollIndicator={
                                false
                            }
                            keyboardShouldPersistTaps="handled"
                            contentContainerStyle={
                                styles.content
                            }
                        >
                            {step ===
                            1 ? (
                                <View
                                    style={
                                        styles.stepContent
                                    }
                                >
                                    <Animated.View
                                        entering={
                                            FadeInDown
                                                .duration(
                                                    420,
                                                )
                                                .delay(
                                                    70,
                                                )
                                                .easing(
                                                    Easing.out(
                                                        Easing.cubic,
                                                    ),
                                                )
                                        }
                                        style={
                                            styles.hero
                                        }
                                    >
                                        <View
                                            style={
                                                styles.heroIcon
                                            }
                                        >
                                            <SymbolView
                                                name={{
                                                    ios:
                                                        'person.2.badge.gearshape.fill',

                                                    android:
                                                        'group_add',

                                                    web:
                                                        'group_add',
                                                } as any}
                                                tintColor={
                                                    AiditColors.blue
                                                }
                                                size={
                                                    22
                                                }
                                            />
                                        </View>

                                        <Text
                                            style={
                                                styles.title
                                            }
                                        >
                                            Invito da un collega
                                        </Text>

                                        <Text
                                            style={
                                                styles.subtitle
                                            }
                                        >
                                            Inserisci il codice che ti ha inviato un collega della tua azienda.
                                        </Text>
                                    </Animated.View>

                                    <Animated.View
                                        entering={
                                            FadeInDown
                                                .duration(
                                                    430,
                                                )
                                                .delay(
                                                    190,
                                                )
                                                .easing(
                                                    Easing.out(
                                                        Easing.cubic,
                                                    ),
                                                )
                                        }
                                    >
                                        <Text
                                            style={
                                                styles.fieldLabel
                                            }
                                        >
                                            Codice collega
                                        </Text>

                                        <TextInput
                                            value={
                                                code
                                            }
                                            onChangeText={
                                                handleCodeChange
                                            }
                                            placeholder="ABCD-EFGH-IJKL"
                                            placeholderTextColor="#9EACBC"
                                            autoCapitalize="characters"
                                            autoCorrect={
                                                false
                                            }
                                            returnKeyType="done"
                                            onSubmitEditing={() => {
                                                void handleCodeContinue();
                                            }}
                                            style={
                                                styles.codeInput
                                            }
                                        />

                                        <Text
                                            style={
                                                styles.helperText
                                            }
                                        >
                                            È il codice che hai ricevuto dal collega che ti ha invitato.
                                        </Text>

                                        <PrimaryButton
                                            label="Continua"
                                            loading={
                                                checkingCode
                                            }
                                            disabled={
                                                normalizedCode.length !==
                                                12
                                            }
                                            onPress={() => {
                                                void handleCodeContinue();
                                            }}
                                        />

                                        <Pressable
                                            accessibilityRole="button"
                                            hitSlop={
                                                10
                                            }
                                            onPress={() => {
                                                router.replace(
                                                    {
                                                        pathname:
                                                            '/access',

                                                        params: {
                                                            mode:
                                                                'login',
                                                        },
                                                    },
                                                );
                                            }}
                                            style={({
                                                pressed,
                                            }) => [
                                                styles.loginAction,

                                                pressed &&
                                                    styles.pressed,
                                            ]}
                                        >
                                            <Text
                                                style={
                                                    styles.loginActionText
                                                }
                                            >
                                                Hai già un account?{' '}

                                                <Text
                                                    style={
                                                        styles.loginActionLink
                                                    }
                                                >
                                                    Accedi
                                                </Text>
                                            </Text>
                                        </Pressable>
                                    </Animated.View>
                                </View>
                            ) : null}

                            {step ===
                            2 ? (
                                <View
                                    style={
                                        styles.stepContent
                                    }
                                >
                                    <Animated.View
                                        entering={
                                            FadeInDown
                                                .duration(
                                                    410,
                                                )
                                                .delay(
                                                    60,
                                                )
                                                .easing(
                                                    Easing.out(
                                                        Easing.cubic,
                                                    ),
                                                )
                                        }
                                        style={
                                            styles.heroCompact
                                        }
                                    >
                                        <View
                                            style={
                                                styles.companyBadge
                                            }
                                        >
                                            <SymbolView
                                                name={{
                                                    ios:
                                                        'building.2.fill',

                                                    android:
                                                        'business',

                                                    web:
                                                        'business',
                                                }}
                                                tintColor={
                                                    AiditColors.blue
                                                }
                                                size={
                                                    14
                                                }
                                            />

                                            <Text
                                                numberOfLines={
                                                    1
                                                }
                                                style={
                                                    styles.companyBadgeText
                                                }
                                            >
                                                {preview?.organizationName}
                                            </Text>
                                        </View>

                                        <Text
                                            style={
                                                styles.title
                                            }
                                        >
                                            Crea il tuo account
                                        </Text>

                                        <Text
                                            style={
                                                styles.subtitle
                                            }
                                        >
                                            Mancano solo nome, email e password.
                                        </Text>
                                    </Animated.View>

                                    <Animated.View
                                        entering={
                                            FadeInDown
                                                .duration(
                                                    430,
                                                )
                                                .delay(
                                                    175,
                                                )
                                                .easing(
                                                    Easing.out(
                                                        Easing.cubic,
                                                    ),
                                                )
                                        }
                                    >
                                        <Text
                                            style={
                                                styles.fieldLabel
                                            }
                                        >
                                            Nome e cognome
                                        </Text>

                                        <TextInput
                                            value={
                                                displayName
                                            }
                                            onChangeText={
                                                setDisplayName
                                            }
                                            placeholder="Mario Rossi"
                                            placeholderTextColor="#9EACBC"
                                            autoCapitalize="words"
                                            autoCorrect={
                                                false
                                            }
                                            textContentType="name"
                                            style={
                                                styles.input
                                            }
                                        />

                                        <View
                                            style={
                                                styles.fieldGap
                                            }
                                        />

                                        <Text
                                            style={
                                                styles.fieldLabel
                                            }
                                        >
                                            Email
                                        </Text>

                                        <TextInput
                                            value={
                                                email
                                            }
                                            onChangeText={
                                                setEmail
                                            }
                                            placeholder="nome@azienda.it"
                                            placeholderTextColor="#9EACBC"
                                            keyboardType="email-address"
                                            autoCapitalize="none"
                                            autoCorrect={
                                                false
                                            }
                                            textContentType="emailAddress"
                                            style={
                                                styles.input
                                            }
                                        />

                                        <View
                                            style={
                                                styles.fieldGap
                                            }
                                        />

                                        <Text
                                            style={
                                                styles.fieldLabel
                                            }
                                        >
                                            Password
                                        </Text>

                                        <View
                                            style={
                                                styles.passwordWrap
                                            }
                                        >
                                            <TextInput
                                                value={
                                                    password
                                                }
                                                onChangeText={
                                                    setPassword
                                                }
                                                placeholder="Almeno 8 caratteri"
                                                placeholderTextColor="#9EACBC"
                                                secureTextEntry={
                                                    !showPassword
                                                }
                                                autoCapitalize="none"
                                                autoCorrect={
                                                    false
                                                }
                                                textContentType="newPassword"
                                                style={
                                                    styles.passwordInput
                                                }
                                            />

                                            <Pressable
                                                accessibilityRole="button"
                                                accessibilityLabel={
                                                    showPassword
                                                        ? 'Nascondi password'
                                                        : 'Mostra password'
                                                }
                                                hitSlop={
                                                    8
                                                }
                                                onPress={() => {
                                                    setShowPassword(
                                                        (
                                                            current,
                                                        ) =>
                                                            !current,
                                                    );
                                                }}
                                                style={({
                                                    pressed,
                                                }) => [
                                                    styles.passwordToggle,

                                                    pressed &&
                                                        styles.pressed,
                                                ]}
                                            >
                                                <SymbolView
                                                    name={{
                                                        ios:
                                                            showPassword
                                                                ? 'eye.slash.fill'
                                                                : 'eye.fill',

                                                        android:
                                                            showPassword
                                                                ? 'visibility_off'
                                                                : 'visibility',

                                                        web:
                                                            showPassword
                                                                ? 'visibility_off'
                                                                : 'visibility',
                                                    }}
                                                    tintColor="#788CA3"
                                                    size={
                                                        14
                                                    }
                                                />
                                            </Pressable>
                                        </View>

                                        <Text
                                            style={
                                                styles.passwordHint
                                            }
                                        >
                                            Almeno 8 caratteri.
                                        </Text>

                                        <PrimaryButton
                                            label="Entra in AIDIT"
                                            loading={
                                                registering
                                            }
                                            disabled={
                                                !accountValid
                                            }
                                            onPress={() => {
                                                void handleRegister();
                                            }}
                                        />
                                    </Animated.View>
                                </View>
                            ) : null}
                        </ScrollView>
                    </NativeAnimated.View>
                </KeyboardAvoidingView>
            </SafeAreaView>

            <CodeRouteHelpModal
                visible={
                    Boolean(
                        confindustriaCodeDetected,
                    )
                }
                title="Questo è un invito Confindustria"
                message="Questo codice va inserito nella sezione per chi ha ricevuto l’invito da Confindustria."
                actionLabel="Vai all’invito Confindustria"
                onClose={() =>
                    setConfindustriaCodeDetected(
                        null,
                    )
                }
                onGoToCorrectSection={() => {
                    const detectedCode =
                        confindustriaCodeDetected;

                    setConfindustriaCodeDetected(
                        null,
                    );

                    router.replace({
                        pathname:
                            '/access',

                        params: {
                            mode:
                                'register',

                            code:
                                detectedCode ??
                                code,
                        },
                    });
                }}
            />
        </View>
    );
}

const styles =
    StyleSheet.create({
        root: {
            flex:
                1,

            backgroundColor:
                '#F3F8FF',
        },

        safeArea: {
            flex:
                1,
        },

        ambient: {
            position:
                'absolute',

            right:
                -120,

            top:
                150,

            width:
                270,

            height:
                430,

            borderRadius:
                150,

            backgroundColor:
                'rgba(56,132,235,0.06)',
        },

        header: {
            minHeight:
                58,

            flexDirection:
                'row',

            alignItems:
                'center',

            justifyContent:
                'space-between',

            paddingHorizontal:
                18,
        },

        backButton: {
            minWidth:
                72,

            minHeight:
                34,

            flexDirection:
                'row',

            alignItems:
                'center',

            gap:
                4,

            paddingHorizontal:
                9,

            borderRadius:
                11,

            backgroundColor:
                'rgba(255,255,255,0.62)',

            borderWidth:
                1,

            borderColor:
                'rgba(89,124,165,0.13)',
        },

        backText: {
            color:
                AiditColors.blue,

            fontSize:
                9.2,

            lineHeight:
                12,

            fontWeight:
                '900',
        },

        brandMini: {
            flexDirection:
                'row',

            alignItems:
                'center',

            gap:
                6,
        },

        brandMiniLogo: {
            width:
                26,

            height:
                26,
        },

        brandMiniText: {
            color:
                AiditColors.navy,

            fontSize:
                9.5,

            lineHeight:
                12,

            fontWeight:
                '900',

            letterSpacing:
                1.25,
        },

        stepText: {
            minWidth:
                72,

            color:
                '#7B8EA4',

            fontSize:
                8.5,

            lineHeight:
                11,

            fontWeight:
                '900',

            textAlign:
                'right',
        },

        keyboardArea: {
            flex:
                1,
        },

        page: {
            flex:
                1,
        },

        content: {
            flexGrow:
                1,

            paddingHorizontal:
                22,

            paddingTop:
                16,

            paddingBottom:
                32,
        },

        stepContent: {
            flex:
                1,

            justifyContent:
                'center',

            maxWidth:
                430,

            width:
                '100%',

            alignSelf:
                'center',
        },

        hero: {
            alignItems:
                'center',

            marginBottom:
                34,
        },

        heroCompact: {
            alignItems:
                'center',

            marginBottom:
                27,
        },

        heroIcon: {
            width:
                58,

            height:
                58,

            alignItems:
                'center',

            justifyContent:
                'center',

            marginBottom:
                16,

            borderRadius:
                19,

            backgroundColor:
                '#E6F0FD',

            borderWidth:
                1,

            borderColor:
                'rgba(57,116,189,0.10)',
        },

        title: {
            color:
                AiditColors.navy,

            fontSize:
                27,

            lineHeight:
                32,

            fontWeight:
                '900',

            letterSpacing:
                -0.82,

            textAlign:
                'center',
        },

        subtitle: {
            maxWidth:
                310,

            marginTop:
                7,

            color:
                '#708398',

            fontSize:
                10.5,

            lineHeight:
                15.5,

            fontWeight:
                '600',

            textAlign:
                'center',
        },

        companyBadge: {
            maxWidth:
                '100%',

            minHeight:
                37,

            flexDirection:
                'row',

            alignItems:
                'center',

            gap:
                7,

            marginBottom:
                15,

            paddingHorizontal:
                11,

            borderRadius:
                12,

            backgroundColor:
                '#E3EEFC',

            borderWidth:
                1,

            borderColor:
                '#C8DAEF',
        },

        companyBadgeText: {
            flexShrink:
                1,

            color:
                '#31577F',

            fontSize:
                9.2,

            lineHeight:
                12,

            fontWeight:
                '900',
        },

        fieldLabel: {
            marginBottom:
                7,

            marginLeft:
                2,

            color:
                '#5F748C',

            fontSize:
                9.5,

            lineHeight:
                12,

            fontWeight:
                '800',
        },

        codeInput: {
            minHeight:
                58,

            paddingHorizontal:
                15,

            borderRadius:
                17,

            color:
                AiditColors.navy,

            fontSize:
                20,

            lineHeight:
                25,

            fontWeight:
                '900',

            letterSpacing:
                1.65,

            textAlign:
                'center',

            backgroundColor:
                '#FFFFFF',

            borderWidth:
                1,

            borderColor:
                '#D5E2EF',
        },

        input: {
            minHeight:
                52,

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
                '#FFFFFF',

            borderWidth:
                1,

            borderColor:
                '#D8E3EE',
        },

        fieldGap: {
            height:
                18,
        },

        helperText: {
            marginTop:
                8,

            color:
                '#8393A5',

            fontSize:
                8.4,

            lineHeight:
                12,

            fontWeight:
                '600',

            textAlign:
                'center',
        },

        passwordWrap: {
            minHeight:
                52,

            flexDirection:
                'row',

            alignItems:
                'center',

            borderRadius:
                15,

            backgroundColor:
                '#FFFFFF',

            borderWidth:
                1,

            borderColor:
                '#D8E3EE',
        },

        passwordInput: {
            flex:
                1,

            minWidth:
                0,

            height:
                50,

            paddingLeft:
                14,

            paddingRight:
                8,

            color:
                AiditColors.text,

            fontSize:
                12.5,

            fontWeight:
                '700',
        },

        passwordToggle: {
            width:
                44,

            height:
                50,

            alignItems:
                'center',

            justifyContent:
                'center',
        },

        passwordHint: {
            marginTop:
                7,

            color:
                '#8393A5',

            fontSize:
                8.3,

            lineHeight:
                11,

            fontWeight:
                '600',
        },

        primaryButtonOuter: {
            marginTop:
                24,

            borderRadius:
                16,

            shadowColor:
                AiditColors.blue,

            shadowOpacity:
                0.17,

            shadowRadius:
                16,

            shadowOffset: {
                width:
                    0,

                height:
                    7,
            },

            elevation:
                4,
        },

        primaryButton: {
            minHeight:
                53,

            alignItems:
                'center',

            justifyContent:
                'center',

            borderRadius:
                16,
        },

        primaryButtonText: {
            color:
                '#FFFFFF',

            fontSize:
                11,

            lineHeight:
                14,

            fontWeight:
                '900',
        },

        loginAction: {
            minHeight:
                44,

            alignItems:
                'center',

            justifyContent:
                'center',

            marginTop:
                10,
        },

        loginActionText: {
            color:
                '#7A8B9E',

            fontSize:
                9.4,

            lineHeight:
                13,

            fontWeight:
                '600',
        },

        loginActionLink: {
            color:
                AiditColors.blue,

            fontWeight:
                '900',
        },

        completionRoot: {
            flex:
                1,

            backgroundColor:
                '#F3F8FF',
        },

        completionSafeArea: {
            flex:
                1,

            paddingHorizontal:
                24,
        },

        completionBrand: {
            minHeight:
                58,

            flexDirection:
                'row',

            alignItems:
                'center',

            justifyContent:
                'center',

            gap:
                8,
        },

        completionBrandLogo: {
            width:
                32,

            height:
                32,
        },

        completionBrandText: {
            color:
                AiditColors.navy,

            fontSize:
                11,

            lineHeight:
                14,

            fontWeight:
                '900',

            letterSpacing:
                1.65,
        },

        completionMain: {
            flex:
                1,

            alignItems:
                'center',

            justifyContent:
                'center',

            paddingBottom:
                18,
        },

        completionAgent: {
            width:
                116,

            height:
                116,

            alignItems:
                'center',

            justifyContent:
                'center',

            marginBottom:
                16,
        },

        completionCopy: {
            alignItems:
                'center',
        },

        completionKicker: {
            marginBottom:
                9,

            color:
                AiditColors.blue,

            fontSize:
                7.2,

            lineHeight:
                10,

            fontWeight:
                '900',

            letterSpacing:
                1.15,
        },

        completionTitle: {
            color:
                AiditColors.navy,

            fontSize:
                31,

            lineHeight:
                36,

            fontWeight:
                '900',

            letterSpacing:
                -1,

            textAlign:
                'center',
        },

        completionSubtitle: {
            maxWidth:
                310,

            marginTop:
                8,

            color:
                '#6F8297',

            fontSize:
                11,

            lineHeight:
                16,

            fontWeight:
                '600',

            textAlign:
                'center',
        },

        completionBottom: {
            paddingBottom:
                9,
        },

        disabled: {
            opacity:
                0.52,
        },

        pressed: {
            opacity:
                0.72,

            transform: [
                {
                    scale:
                        0.986,
                },
            ],
        },
    });