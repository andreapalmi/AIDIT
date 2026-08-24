import {
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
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

import {
  LinearGradient,
} from 'expo-linear-gradient';

import {
  useLocalSearchParams,
  useRouter,
} from 'expo-router';

import {
  SafeAreaView,
} from 'react-native-safe-area-context';

import Animated, {
  Easing,
  FadeInDown,
} from 'react-native-reanimated';

import {
  AiditAgent,
} from '@/components/aidit/AiditAgent';

import {
  SelectionDropdown,
} from '@/components/forms/SelectionDropdown';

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
  setAiditSetupCompletionPending,
} from '@/lib/aidit-ui-state';

import {
  useAuth,
  type CompanySize,
} from '@/context/AuthContext';

type OnboardingStep =
  | 1
  | 2
  | 3;

type Option = {
  id: string;

  label: string;
};

const REGIONS: Option[] = [
  {
    id: 'abruzzo',
    label: 'Abruzzo',
  },
  {
    id: 'basilicata',
    label: 'Basilicata',
  },
  {
    id: 'calabria',
    label: 'Calabria',
  },
  {
    id: 'campania',
    label: 'Campania',
  },
  {
    id: 'emilia-romagna',
    label: 'Emilia-Romagna',
  },
  {
    id: 'friuli-venezia-giulia',
    label: 'Friuli-Venezia Giulia',
  },
  {
    id: 'lazio',
    label: 'Lazio',
  },
  {
    id: 'liguria',
    label: 'Liguria',
  },
  {
    id: 'lombardia',
    label: 'Lombardia',
  },
  {
    id: 'marche',
    label: 'Marche',
  },
  {
    id: 'molise',
    label: 'Molise',
  },
  {
    id: 'piemonte',
    label: 'Piemonte',
  },
  {
    id: 'puglia',
    label: 'Puglia',
  },
  {
    id: 'sardegna',
    label: 'Sardegna',
  },
  {
    id: 'sicilia',
    label: 'Sicilia',
  },
  {
    id: 'toscana',
    label: 'Toscana',
  },
  {
    id: 'trentino-alto-adige',
    label: 'Trentino-Alto Adige',
  },
  {
    id: 'umbria',
    label: 'Umbria',
  },
  {
    id: 'valle-d-aosta',
    label: "Valle d'Aosta",
  },
  {
    id: 'veneto',
    label: 'Veneto',
  },
];

const COMPANY_SIZES: {
  id: CompanySize;

  label: string;
}[] = [
  {
    id: 'micro',
    label: 'Micro',
  },
  {
    id: 'small',
    label: 'Piccola',
  },
  {
    id: 'medium',
    label: 'Media',
  },
  {
    id: 'large',
    label: 'Grande',
  },
];

const SECTORS: Option[] = [
  {
    id: 'manufacturing',
    label: 'Manifattura',
  },
  {
    id: 'steel-metals',
    label: 'Siderurgia e metalli',
  },
  {
    id: 'mechanics',
    label: 'Meccanica',
  },
  {
    id: 'automotive',
    label: 'Automotive',
  },
  {
    id: 'chemicals-pharma',
    label: 'Chimica e farmaceutica',
  },
  {
    id: 'food',
    label: 'Alimentare',
  },
  {
    id: 'fashion-furniture',
    label: 'Moda, tessile e arredo',
  },
  {
    id: 'construction-materials',
    label: 'Costruzioni e materiali',
  },
  {
    id: 'energy-utilities',
    label: 'Energia e utilities',
  },
  {
    id: 'ict-digital',
    label: 'ICT e digitale',
  },
  {
    id: 'logistics',
    label: 'Logistica e trasporti',
  },
  {
    id: 'business-services',
    label: 'Servizi alle imprese',
  },
  {
    id: 'other',
    label: 'Altro',
  },
];

const INTERESTS: Option[] = [
  {
    id: 'all',
    label: 'Tutte le opportunità',
  },
  {
    id: 'investments',
    label: 'Investimenti e macchinari',
  },
  {
    id: 'digitalization',
    label: 'Digitalizzazione',
  },
  {
    id: 'energy',
    label: 'Energia',
  },
  {
    id: 'sustainability',
    label: 'Sostenibilità',
  },
  {
    id: 'innovation-rd',
    label: 'Innovazione e R&S',
  },
  {
    id: 'training',
    label: 'Formazione',
  },
  {
    id: 'hiring',
    label: 'Assunzioni',
  },
  {
    id: 'internationalization',
    label: 'Internazionalizzazione',
  },
];

function getErrorMessage(
  error: unknown,
) {
  const code =
    (
      error as {
        code?: string;
      }
    )?.code;

  switch (
    code
  ) {
    case 'aidit/invalid-invite-code':
      return 'Il codice non è valido oppure è scaduto.';

    case 'aidit/invalid-company-name':
      return 'Inserisci il nome dell’azienda.';

    case 'aidit/invalid-vat-number':
      return 'Inserisci una Partita IVA valida di 11 cifre.';

    case 'aidit/missing-operating-regions':
      return 'Seleziona almeno una regione in cui opera l’azienda.';

    case 'aidit/missing-company-size':
      return 'Seleziona la dimensione dell’azienda.';

    case 'aidit/missing-sectors':
      return 'Seleziona almeno un settore.';

    case 'aidit/missing-interests':
      return 'Seleziona almeno una preferenza.';

    case 'aidit/missing-opportunity-regions':
      return 'Seleziona almeno un territorio di interesse.';

    case 'aidit/invalid-display-name':
      return 'Inserisci nome e cognome.';

    case 'aidit/weak-password':
      return 'Usa almeno 8 caratteri per la password.';

    case 'auth/invalid-email':
      return 'Inserisci un indirizzo email valido.';

    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Email o password non corretti.';

    case 'auth/email-already-in-use':
      return 'Esiste già un account associato a questa email.';

    case 'auth/weak-password':
      return 'La password scelta è troppo debole.';

    case 'auth/network-request-failed':
      return 'Controlla la connessione internet e riprova.';

    case 'auth/too-many-requests':
      return 'Troppi tentativi consecutivi. Riprova tra qualche minuto.';

    case 'permission-denied':
      return 'Non è stato possibile completare la registrazione. Il codice potrebbe essere scaduto oppure l’azienda potrebbe essere già registrata.';

    default:
      return 'Si è verificato un problema. Riprova.';
  }
}

function toggleValue(
  values: string[],
  value: string,
) {
  if (
    values.includes(
      value,
    )
  ) {
    return values.filter(
      (
        current,
      ) =>
        current !==
        value,
    );
  }

  return [
    ...values,
    value,
  ];
}

function getRegionSummary(
  values: string[],
) {
  if (
    values.length ===
    0
  ) {
    return 'Seleziona';
  }

  if (
    values.length ===
    1
  ) {
    return REGIONS.find(
      (
        region,
      ) =>
        region.id ===
        values[0],
    )?.label ?? '1 regione';
  }

  return `${values.length} regioni selezionate`;
}

type ProgressProps = {
  step:
    OnboardingStep;
};

function isColleagueInvitationCodeFormat(
  value: string,
) {
  return /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(
    value.trim(),
  );
}

function OnboardingProgress({
  step,
}: ProgressProps) {
  const labels = [
    'Codice',
    'Azienda',
    'Account',
  ];

  return (
    <Animated.View
      entering={
        FadeInDown
          .duration(
            380,
          )
          .delay(
            110,
          )
          .easing(
            Easing.out(
              Easing.cubic,
            ),
          )
      }
      style={
        styles.progressRoot
      }>

      {labels.map(
        (
          label,
          index,
        ) => {
          const number =
            index +
            1;

          const active =
            number <=
            step;

          const completed =
            number <
            step;

          return (
            <View
              key={
                label
              }
              style={
                styles.progressItem
              }>

              {index >
              0 ? (
                <View
                  style={[
                    styles.progressLine,

                    number <=
                      step &&
                      styles.progressLineActive,
                  ]}
                />
              ) : null}

              <View
                style={[
                  styles.progressDot,

                  active &&
                    styles.progressDotActive,
                ]}>

                <Text
                  style={[
                    styles.progressNumber,

                    active &&
                      styles.progressNumberActive,
                  ]}>
                  {completed
                    ? '✓'
                    : number}
                </Text>

              </View>

              <Text
                style={[
                  styles.progressLabel,

                  active &&
                    styles.progressLabelActive,
                ]}>
                {label}
              </Text>

            </View>
          );
        },
      )}

    </Animated.View>
  );
}

type ChipProps = {
  label: string;

  selected: boolean;

  onPress: () => void;
};

function ChoiceChip({
  label,
  selected,
  onPress,
}: ChipProps) {
  return (
    <Pressable
      onPress={
        onPress
      }
      style={({
        pressed,
      }) => [
        styles.chip,

        selected &&
          styles.chipSelected,

        pressed &&
          styles.pressed,
      ]}>

      {selected ? (
        <Text
          style={
            styles.chipCheck
          }>
          ✓
        </Text>
      ) : null}

      <Text
        style={[
          styles.chipText,

          selected &&
            styles.chipTextSelected,
        ]}>
        {label}
      </Text>

    </Pressable>
  );
}

type RegionModalProps = {
  visible: boolean;

  title: string;

  values: string[];

  onChange: (
    values: string[],
  ) => void;

  onClose:
    () => void;
};

function RegionModal({
  visible,
  title,
  values,
  onChange,
  onClose,
}: RegionModalProps) {
  return (
    <Modal
      visible={
        visible
      }
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={
        onClose
      }>

      <SafeAreaView
        style={
          styles.modalRoot
        }>

        <View
          style={
            styles.modalHeader
          }>

          <View>
            <Text
              style={
                styles.modalTitle
              }>
              {title}
            </Text>

            <Text
              style={
                styles.modalSubtitle
              }>
              Puoi sceglierne più di una.
            </Text>
          </View>

          <Pressable
            hitSlop={
              10
            }
            onPress={
              onClose
            }>

            <Text
              style={
                styles.modalDone
              }>
              Fatto
            </Text>

          </Pressable>

        </View>

        <ScrollView
          showsVerticalScrollIndicator={
            false
          }
          contentContainerStyle={
            styles.modalList
          }>

          {REGIONS.map(
            (
              region,
            ) => {
              const selected =
                values.includes(
                  region.id,
                );

              return (
                <Pressable
                  key={
                    region.id
                  }
                  onPress={() =>
                    onChange(
                      toggleValue(
                        values,
                        region.id,
                      ),
                    )
                  }
                  style={({
                    pressed,
                  }) => [
                    styles.regionRow,

                    pressed &&
                      styles.pressed,
                  ]}>

                  <Text
                    style={
                      styles.regionLabel
                    }>
                    {region.label}
                  </Text>

                  <View
                    style={[
                      styles.regionCheck,

                      selected &&
                        styles.regionCheckSelected,
                    ]}>

                    {selected ? (
                      <Text
                        style={
                          styles.regionCheckText
                        }>
                        ✓
                      </Text>
                    ) : null}

                  </View>

                </Pressable>
              );
            },
          )}

        </ScrollView>

      </SafeAreaView>

    </Modal>
  );
}

function SetupCompleteScreen({
  ready,
  onContinue,
}: {
  ready: boolean;
  onContinue: () => void;
}) {
  const [leaving, setLeaving] =
    useState(false);

  const foregroundOpacity =
    useRef(
      new NativeAnimated.Value(
        1,
      ),
    ).current;

  const foregroundY =
    useRef(
      new NativeAnimated.Value(
        0,
      ),
    ).current;

  function handleContinue() {
    if (
      !ready ||
      leaving
    ) {
      return;
    }

    setLeaving(
      true,
    );

    /*
     * Muoviamo soltanto il contenuto. Il background rimane
     * opaco per tutta la transizione: così non può comparire
     * la Home / review sottostante durante il fade.
     */
    NativeAnimated.parallel([
      NativeAnimated.timing(
        foregroundOpacity,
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
        foregroundY,
        {
          toValue:
            -8,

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
    ]).start(
      ({ finished }) => {
        if (
          finished
        ) {
          onContinue();
        } else {
          setLeaving(
            false,
          );
        }
      },
    );
  }

  return (
    <View
      style={
        styles.root
      }>

      <LinearGradient
        colors={[
          '#FFFFFF',
          '#F5F9FF',
          '#EDF4FD',
        ]}
        style={
          StyleSheet.absoluteFill
        }
      />

      <SafeAreaView
        style={
          styles.completionSafeArea
        }>

        <NativeAnimated.View
          style={[
            styles.completionForeground,

            {
              opacity:
                foregroundOpacity,

              transform: [
                {
                  translateY:
                    foregroundY,
                },
              ],
            },
          ]}>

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
          }>

          <ConfindustriaLogo
            tone="aidit"
            style={
              styles.completionBrandLogo
            }
          />

          <Text
            style={
              styles.completionBrandText
            }>
            CONFINDUSTRIA
          </Text>

        </Animated.View>

        <View
          style={
            styles.completionMain
          }>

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
            }>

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
            }>

            <Text
              style={
                styles.completionKicker
              }>
              ✓ CONFIGURAZIONE COMPLETATA
            </Text>

            <Text
              style={
                styles.completionTitle
              }>
              AIDIT è pronto.
            </Text>

            <Text
              style={
                styles.completionSubtitle
              }>
              Da ora lavora per la tua azienda.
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
          }>

          <Pressable
            accessibilityRole="button"
            disabled={
              !ready ||
              leaving
            }
            onPress={
              handleContinue
            }
            style={({
              pressed,
            }) => [
              styles.completionButtonOuter,

              (
                !ready ||
                leaving
              ) &&
                styles.completionButtonDisabled,

              pressed &&
              ready &&
              !leaving &&
                styles.pressed,
            ]}>

            <LinearGradient
              colors={[
                AiditColors.blue,
                AiditColors.blue2,
              ]}
              start={{
                x: 0,
                y: 0,
              }}
              end={{
                x: 1,
                y: 1,
              }}
              style={
                styles.completionButton
              }>

              {ready ? (
                <Text
                  style={
                    styles.completionButtonText
                  }>
                  Continua
                </Text>
              ) : (
                <ActivityIndicator
                  size="small"
                  color="#FFFFFF"
                />
              )}

            </LinearGradient>

          </Pressable>

        </Animated.View>

        </NativeAnimated.View>

      </SafeAreaView>

    </View>
  );
}

export default function AccessScreen() {
  const router =
    useRouter();

  const params =
    useLocalSearchParams<{
      mode?:
        | string
        | string[];

      code?:
        | string
        | string[];
    }>();

  const rawMode =
    Array.isArray(
      params.mode,
    )
      ? params.mode[0]
      : params.mode;

  const rawCodeParam =
    Array.isArray(
      params.code,
    )
      ? params.code[0]
      : params.code;

  const isLogin =
    rawMode ===
    'login';

  const {
    user,
    profile,
    profileReady,
    login,
    registerCompany,
    validateRegistrationCode,
    logout,
    resetPassword,
  } =
    useAuth();

  /*
   * ==========================================
   * ONBOARDING
   * ==========================================
   */
  const [
    step,
    setStep,
  ] =
    useState<OnboardingStep>(
      1,
    );


  const [
    stepTransitioning,
    setStepTransitioning,
  ] =
    useState(
      false,
    );

  const [
    registrationComplete,
    setRegistrationComplete,
  ] =
    useState(
      false,
    );

  const onboardingScrollRef =
    useRef<ScrollView>(
      null,
    );

  const onboardingPageOpacity =
    useRef(
      new NativeAnimated.Value(
        1,
      ),
    ).current;

  const onboardingPageY =
    useRef(
      new NativeAnimated.Value(
        0,
      ),
    ).current;

  const [
    inviteCode,
    setInviteCode,
  ] =
    useState(
      isLogin
        ? ''
        : rawCodeParam ??
          '',
    );

  const [
    colleagueCodeDetected,
    setColleagueCodeDetected,
  ] =
    useState<string | null>(
      null,
    );

  const [
    verifiedCode,
    setVerifiedCode,
  ] =
    useState<string | null>(
      null,
    );

  /*
   * ==========================================
   * AZIENDA
   * ==========================================
   */
  const [
    companyName,
    setCompanyName,
  ] =
    useState('');

  const [
    vatNumber,
    setVatNumber,
  ] =
    useState('');

  const [
    operatingRegions,
    setOperatingRegions,
  ] =
    useState<string[]>(
      [],
    );

  const [
    companySize,
    setCompanySize,
  ] =
    useState<CompanySize | null>(
      null,
    );

  const [
    sectors,
    setSectors,
  ] =
    useState<string[]>(
      [],
    );

  /*
   * "Tutte" è il default.
   *
   * Quindi non obblighiamo l'azienda
   * a restringere subito il matching.
   */
  const [
    interests,
    setInterests,
  ] =
    useState<string[]>(
      [
        'all',
      ],
    );

  const [
    useOperatingRegions,
    setUseOperatingRegions,
  ] =
    useState(
      true,
    );

  const [
    opportunityRegions,
    setOpportunityRegions,
  ] =
    useState<string[]>(
      [],
    );

  /*
   * ==========================================
   * ACCOUNT
   * ==========================================
   */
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
    useState(
      false,
    );

  /*
   * ==========================================
   * UI STATE
   * ==========================================
   */
  const [
    loading,
    setLoading,
  ] =
    useState(
      false,
    );

  const [
    checkingCode,
    setCheckingCode,
  ] =
    useState(
      false,
    );

  const [
    operatingRegionsModal,
    setOperatingRegionsModal,
  ] =
    useState(
      false,
    );

  const [
    opportunityRegionsModal,
    setOpportunityRegionsModal,
  ] =
    useState(
      false,
    );

  const normalizedVat =
    vatNumber.replace(
      /\D/g,
      '',
    );

  const effectiveOpportunityRegions =
    useOperatingRegions
      ? operatingRegions
      : opportunityRegions;

  const companyStepValid =
    useMemo(
      () =>
        companyName
          .trim()
          .length >=
          2

        && normalizedVat
          .length ===
          11

        && operatingRegions
          .length >
          0

        && companySize !==
          null

        && sectors
          .length >
          0

        && interests
          .length >
          0

        && effectiveOpportunityRegions
          .length >
          0,
      [
        companyName,
        normalizedVat,
        operatingRegions,
        companySize,
        sectors,
        interests,
        effectiveOpportunityRegions,
      ],
    );

  const accountStepValid =
    displayName
      .trim()
      .length >=
      2

    && email
      .trim()
      .length >
      0

    && password
      .length >=
      8;


  const readyToEnterApp =
    Boolean(
      user &&
      profile?.organizationId,
    );


  /*
   * ==========================================
   * TRANSIZIONE TRA GLI STEP
   * ==========================================
   *
   * Prima il cambio di step avveniva subito.
   * Se l'utente era in fondo allo Step 2, il contenuto
   * molto lungo veniva sostituito con lo Step 3 più corto:
   * la ScrollView correggeva la propria posizione e si vedeva
   * quel salto improvviso verso l'alto PRIMA dell'animazione.
   *
   * Adesso facciamo l'opposto:
   *
   * 1. il viewport attuale esce esattamente dove si trova;
   * 2. quando è invisibile cambiamo step e riportiamo lo scroll a 0;
   * 3. il nuovo step entra soltanto dopo.
   *
   * Il riposizionamento esiste ancora, ma avviene mentre la pagina
   * è invisibile e quindi non può produrre il glitch.
   */
  function transitionToStep(
    nextStep: OnboardingStep,
  ) {
    if (
      stepTransitioning ||
      nextStep ===
        step
    ) {
      return;
    }

    setStepTransitioning(
      true,
    );

    NativeAnimated.parallel([
      NativeAnimated.timing(
        onboardingPageOpacity,
        {
          toValue:
            0,

          duration:
            165,

          easing:
            NativeEasing.out(
              NativeEasing.cubic,
            ),

          useNativeDriver:
            true,
        },
      ),

      NativeAnimated.timing(
        onboardingPageY,
        {
          toValue:
            -9,

          duration:
            165,

          easing:
            NativeEasing.out(
              NativeEasing.cubic,
            ),

          useNativeDriver:
            true,
        },
      ),
    ]).start(
      ({
        finished,
      }) => {
        if (
          !finished
        ) {
          setStepTransitioning(
            false,
          );

          return;
        }

        setStep(
          nextStep,
        );

        onboardingPageY.setValue(
          10,
        );

        requestAnimationFrame(
          () => {
            onboardingScrollRef.current?.scrollTo({
              y:
                0,

              animated:
                false,
            });

            requestAnimationFrame(
              () => {
                NativeAnimated.parallel([
                  NativeAnimated.timing(
                    onboardingPageOpacity,
                    {
                      toValue:
                        1,

                      duration:
                        310,

                      easing:
                        NativeEasing.out(
                          NativeEasing.cubic,
                        ),

                      useNativeDriver:
                        true,
                    },
                  ),

                  NativeAnimated.timing(
                    onboardingPageY,
                    {
                      toValue:
                        0,

                      duration:
                        330,

                      easing:
                        NativeEasing.out(
                          NativeEasing.cubic,
                        ),

                      useNativeDriver:
                        true,
                    },
                  ),
                ]).start(
                  () => {
                    setStepTransitioning(
                      false,
                    );
                  },
                );
              },
            );
          },
        );
      },
    );
  }

  function transitionToSetupComplete() {
    return new Promise<void>(
      (
        resolve,
      ) => {
        setStepTransitioning(
          true,
        );

        NativeAnimated.parallel([
          NativeAnimated.timing(
            onboardingPageOpacity,
            {
              toValue:
                0,

              duration:
                210,

              easing:
                NativeEasing.out(
                  NativeEasing.cubic,
                ),

              useNativeDriver:
                true,
            },
          ),

          NativeAnimated.timing(
            onboardingPageY,
            {
              toValue:
                -8,

              duration:
                210,

              easing:
                NativeEasing.out(
                  NativeEasing.cubic,
                ),

              useNativeDriver:
                true,
            },
          ),
        ]).start(
          () => {
            /*
             * Il vecchio Step 3 resta invisibile fino al suo
             * smontaggio. Non riportiamo opacity a 1 prima di
             * setRegistrationComplete(): farlo poteva mostrare
             * lo Step 3 per un frame dietro la schermata finale.
             */
            setStepTransitioning(
              false,
            );

            setRegistrationComplete(
              true,
            );

            resolve();
          },
        );
      },
    );
  }

  /*
   * ==========================================
   * INVITO
   * ==========================================
   */
  function handleInviteCodeChange(
    value: string,
  ) {
    setInviteCode(
      value,
    );

    if (
      isColleagueInvitationCodeFormat(
        value,
      )
    ) {
      setColleagueCodeDetected(
        value
          .trim()
          .toUpperCase(),
      );
    }

    if (
      verifiedCode
    ) {
      setVerifiedCode(
        null,
      );
    }
  }

  async function handleInviteContinue() {
    if (
      checkingCode
    ) {
      return;
    }

    if (
      inviteCode
        .trim()
        .length ===
      0
    ) {
      Alert.alert(
        'Inserisci il codice',
        'Lo trovi nella comunicazione ricevuta da Confindustria.',
      );

      return;
    }

    if (
      isColleagueInvitationCodeFormat(
        inviteCode,
      )
    ) {
      setColleagueCodeDetected(
        inviteCode
          .trim()
          .toUpperCase(),
      );

      return;
    }

    setCheckingCode(
      true,
    );

    try {
      const code =
        await validateRegistrationCode(
          inviteCode,
        );

      setVerifiedCode(
        code,
      );

      setInviteCode(
        code,
      );

      transitionToStep(
        2,
      );
    } catch (
      error
    ) {
      setVerifiedCode(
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

  /*
   * ==========================================
   * INTERESSI
   * ==========================================
   */
  function handleInterestPress(
    value: string,
  ) {
    if (
      value ===
      'all'
    ) {
      setInterests(
        [
          'all',
        ],
      );

      return;
    }

    const withoutAll =
      interests.filter(
        (
          current,
        ) =>
          current !==
          'all',
      );

    const next =
      toggleValue(
        withoutAll,
        value,
      );

    /*
     * Se deseleziona tutto,
     * torniamo automaticamente
     * a "Tutte le opportunità".
     */
    setInterests(
      next.length >
      0
        ? next
        : [
            'all',
          ],
    );
  }

  function handleCustomTerritories() {
    if (
      opportunityRegions.length ===
      0
    ) {
      setOpportunityRegions(
        operatingRegions,
      );
    }

    setUseOperatingRegions(
      false,
    );
  }

  /*
   * ==========================================
   * STEP 2 -> STEP 3
   * ==========================================
   */
  function handleCompanyContinue() {
    if (
      companyName
        .trim()
        .length <
      2
    ) {
      Alert.alert(
        'Nome azienda',
        'Inserisci il nome dell’azienda.',
      );

      return;
    }

    if (
      normalizedVat.length !==
      11
    ) {
      Alert.alert(
        'Partita IVA',
        'Inserisci una Partita IVA di 11 cifre.',
      );

      return;
    }

    if (
      operatingRegions.length ===
      0
    ) {
      Alert.alert(
        'Dove operate?',
        'Seleziona almeno una regione.',
      );

      return;
    }

    if (
      !companySize
    ) {
      Alert.alert(
        'Dimensione',
        'Seleziona la dimensione dell’azienda.',
      );

      return;
    }

    if (
      sectors.length ===
      0
    ) {
      Alert.alert(
        'Settore',
        'Seleziona almeno un settore.',
      );

      return;
    }

    if (
      effectiveOpportunityRegions.length ===
      0
    ) {
      Alert.alert(
        'Territori di interesse',
        'Seleziona almeno una regione.',
      );

      return;
    }

    if (
      !companyStepValid
    ) {
      return;
    }

    transitionToStep(
      3,
    );
  }

  /*
   * ==========================================
   * REGISTRAZIONE FINALE
   * ==========================================
   */
  async function handleRegister() {
    if (
      loading
    ) {
      return;
    }

    if (
      !verifiedCode
    ) {
      transitionToStep(
        1,
      );

      Alert.alert(
        'Verifica il codice',
        'Il codice deve essere verificato prima di continuare.',
      );

      return;
    }

    if (
      !companySize ||
      !companyStepValid
    ) {
      transitionToStep(
        2,
      );

      return;
    }

    if (
      password.length <
      8
    ) {
      Alert.alert(
        'Password troppo corta',
        'Usa almeno 8 caratteri.',
      );

      return;
    }

    if (
      !accountStepValid
    ) {
      Alert.alert(
        'Completa i dati',
        'Inserisci nome, email e password.',
      );

      return;
    }

    /*
     * Manteniamo /access valida anche quando Firebase
     * aggiungerà organizationId al profilo.
     * In questo modo possiamo mostrare la schermata
     * di completamento prima di entrare nell'app.
     */
    setAiditSetupCompletionPending(
      true,
    );

    setLoading(
      true,
    );

    try {
      await registerCompany({
        inviteCode:
          verifiedCode,

        companyName,

        vatNumber:
          normalizedVat,

        operatingRegions,

        companySize,

        sectors,

        interests,

        opportunityRegions:
          effectiveOpportunityRegions,

        useOperatingRegions,

        displayName,

        email,

        password,
      });

      await transitionToSetupComplete();
    } catch (
      error
    ) {
      setAiditSetupCompletionPending(
        false,
      );

      Alert.alert(
        'Registrazione non riuscita',
        getErrorMessage(
          error,
        ),
      );
    } finally {
      setLoading(
        false,
      );
    }
  }

  function handleSetupCompleteContinue() {
    if (
      !readyToEnterApp
    ) {
      return;
    }

    /*
     * Prima portiamo lo stack sulla Home mentre /access
     * è ancora consentita. Nel frame successivo liberiamo
     * definitivamente l'onboarding.
     */
    router.replace({
      pathname:
        '/',

      params: {
        from:
          'setup',
      },
    });

    requestAnimationFrame(
      () => {
        setAiditSetupCompletionPending(
          false,
        );
      },
    );
  }

  /*
   * ==========================================
   * LOGIN
   * ==========================================
   */
  async function handleLogin() {
    if (
      loading
    ) {
      return;
    }

    if (
      email
        .trim()
        .length ===
        0 ||

      password.length ===
        0
    ) {
      Alert.alert(
        'Dati mancanti',
        'Inserisci email e password.',
      );

      return;
    }

    setLoading(
      true,
    );

    try {
      await login(
        email,
        password,
      );
    } catch (
      error
    ) {
      Alert.alert(
        'Accesso non riuscito',
        getErrorMessage(
          error,
        ),
      );
    } finally {
      setLoading(
        false,
      );
    }
  }

  async function handleResetPassword() {
    const cleanEmail =
      email.trim();

    if (
      cleanEmail.length ===
      0
    ) {
      Alert.alert(
        'Inserisci la tua email',
        'Scrivi prima l’email associata al tuo account.',
      );

      return;
    }

    try {
      await resetPassword(
        cleanEmail,
      );

      Alert.alert(
        'Email inviata',
        'Controlla la tua casella email.',
      );
    } catch (
      error
    ) {
      Alert.alert(
        'Impossibile inviare l’email',
        getErrorMessage(
          error,
        ),
      );
    }
  }

  function goToLogin() {
    setAiditSetupCompletionPending(
      false,
    );

    setPassword(
      '',
    );

    setShowPassword(
      false,
    );

    router.replace({
      pathname:
        '/access',

      params: {
        mode:
          'login',
      },
    });
  }

  function goToRegister() {
    setAiditSetupCompletionPending(
      false,
    );

    setStep(
      1,
    );

    setPassword(
      '',
    );

    setShowPassword(
      false,
    );

    router.replace({
      pathname:
        '/access',

      params: {
        mode:
          'register',
      },
    });
  }

  function handleBack() {
    if (
      step ===
      3
    ) {
      transitionToStep(
        2,
      );

      return;
    }

    if (
      step ===
      2
    ) {
      transitionToStep(
        1,
      );

      return;
    }

    router.back();
  }

  if (
    registrationComplete
  ) {
    return (
      <SetupCompleteScreen
        ready={
          readyToEnterApp
        }
        onContinue={
          handleSetupCompleteContinue
        }
      />
    );
  }

  /*
   * ==========================================
   * VECCHIO ACCOUNT FIREBASE SENZA AZIENDA
   * ==========================================
   */
  if (
    user &&
    profileReady &&
    !profile &&
    !loading
  ) {
    return (
      <View
        style={
          styles.root
        }>

        <LinearGradient
          colors={[
            '#FFFFFF',
            '#F5F9FF',
            '#EDF4FD',
          ]}
          style={
            StyleSheet.absoluteFill
          }
        />

        <SafeAreaView
          style={
            styles.safeArea
          }>

          <View
            style={
              styles.orphanContainer
            }>

            <AiditAgent
              size={
                58
              }
            />

            <Text
              style={
                styles.orphanTitle
              }>
              Account non collegato
            </Text>

            <Text
              style={
                styles.orphanText
              }>
              Questo account non è ancora associato a un’azienda AIDIT.
            </Text>

            <Pressable
              onPress={
                logout
              }
              style={
                styles.orphanButton
              }>

              <Text
                style={
                  styles.orphanButtonText
                }>
                Esci
              </Text>

            </Pressable>

          </View>

        </SafeAreaView>

      </View>
    );
  }

  /*
   * ==========================================
   * LOGIN
   * ==========================================
   */
  if (
    isLogin
  ) {
    return (
      <View
        style={
          styles.root
        }>

        <LinearGradient
          colors={[
            '#FFFFFF',
            '#F5F9FF',
            '#EDF4FD',
          ]}
          style={
            StyleSheet.absoluteFill
          }
        />

        <SafeAreaView
          style={
            styles.safeArea
          }>

          <KeyboardAvoidingView
            behavior={
              Platform.OS ===
              'ios'
                ? 'padding'
                : undefined
            }
            style={
              styles.keyboard
            }>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={
                false
              }
              contentContainerStyle={
                styles.loginScroll
              }>

              <BrandHeader />

              <Animated.View
                entering={
                  FadeInDown
                    .duration(
                      460,
                    )
                    .delay(
                      180,
                    )
                    .easing(
                      Easing.out(
                        Easing.cubic,
                      ),
                    )
                }
                style={
                  styles.loginCard
                }>

                <Text
                  style={
                    styles.title
                  }>
                  Bentornato
                </Text>

                <Text
                  style={
                    styles.subtitle
                  }>
                  Accedi al tuo account AIDIT.
                </Text>

                <View
                  style={
                    styles.formSpacing
                  }
                />

                <FieldLabel
                  text="Email"
                />

                <TextInput
                  value={
                    email
                  }
                  onChangeText={
                    setEmail
                  }
                  placeholder="nome@azienda.it"
                  placeholderTextColor="#A5B1C1"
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

                <FieldLabel
                  text="Password"
                />

                <PasswordInput
                  value={
                    password
                  }
                  onChange={
                    setPassword
                  }
                  visible={
                    showPassword
                  }
                  onToggle={() =>
                    setShowPassword(
                      (
                        current,
                      ) =>
                        !current,
                    )
                  }
                  newPassword={
                    false
                  }
                />

                <Pressable
                  onPress={
                    handleResetPassword
                  }
                  style={
                    styles.forgotButton
                  }>

                  <Text
                    style={
                      styles.forgotText
                    }>
                    Password dimenticata?
                  </Text>

                </Pressable>

                <PrimaryButton
                  label="Accedi"
                  loading={
                    loading
                  }
                  onPress={
                    handleLogin
                  }
                />

                <Pressable
                  onPress={
                    goToRegister
                  }
                  style={
                    styles.secondaryAction
                  }>

                  <Text
                    style={
                      styles.secondaryActionText
                    }>
                    Devi ancora registrarti?{' '}

                    <Text
                      style={
                        styles.secondaryActionLink
                      }>
                      Inizia
                    </Text>
                  </Text>

                </Pressable>

              </Animated.View>

            </ScrollView>

          </KeyboardAvoidingView>

        </SafeAreaView>

      </View>
    );
  }

  /*
   * ==========================================
   * REGISTRAZIONE A 3 STEP
   * ==========================================
   */
  return (
    <View
      style={
        styles.root
      }>

      <LinearGradient
        colors={[
          '#FFFFFF',
          '#F5F9FF',
          '#EDF4FD',
        ]}
        style={
          StyleSheet.absoluteFill
        }
      />

      <SafeAreaView
        style={
          styles.safeArea
        }>

        <KeyboardAvoidingView
          behavior={
            Platform.OS ===
            'ios'
              ? 'padding'
              : undefined
          }
          style={
            styles.keyboard
          }>

          <NativeAnimated.View
            style={[
              styles.onboardingViewport,

              {
                opacity:
                  onboardingPageOpacity,

                transform: [
                  {
                    translateY:
                      onboardingPageY,
                  },
                ],
              },
            ]}>

          <ScrollView
            ref={
              onboardingScrollRef
            }
            scrollEnabled={
              !stepTransitioning
            }
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={
              false
            }
            contentContainerStyle={
              styles.onboardingScroll
            }>

            <Animated.View
              entering={
                FadeInDown
                  .duration(
                    360,
                  )
                  .delay(
                    35,
                  )
                  .easing(
                    Easing.out(
                      Easing.cubic,
                    ),
                  )
              }
              style={
                styles.topBar
              }>

              <Pressable
                onPress={
                  handleBack
                }
                hitSlop={
                  10
                }
                style={
                  styles.backButton
                }>

                <Text
                  style={
                    styles.backText
                  }>
                  ‹
                </Text>

              </Pressable>

              <View
                style={
                  styles.smallBrand
                }>

                <ConfindustriaLogo
                  tone="aidit"
                  style={
                    styles.smallLogo
                  }
                />

                <Text
                  style={
                    styles.smallBrandText
                  }>
                  AIDIT
                </Text>

              </View>

              <View
                style={
                  styles.backPlaceholder
                }
              />

            </Animated.View>

            <OnboardingProgress
              step={
                step
              }
            />

            {step ===
            1 ? (
              <View
                style={
                  styles.stepTransition
                }>

                <StepInvite
                  inviteCode={
                    inviteCode
                  }
                  verified={
                    Boolean(
                      verifiedCode,
                    )
                  }
                  checkingCode={
                    checkingCode
                  }
                  onChange={
                    handleInviteCodeChange
                  }
                  onContinue={
                    handleInviteContinue
                  }
                  onLogin={
                    goToLogin
                  }
                />

              </View>
            ) : null}

            {step ===
            2 ? (
              <View
                style={[
                  styles.stepTransition,
                  styles.stepContent,
                ]}>

                <StepHero
                  title="La tua azienda"
                  description="Poche informazioni per capire quali opportunità possono essere più utili."
                />

                <SectionTitle
                  text="Informazioni"
                />

                <FieldLabel
                  text="Nome azienda"
                />

                <TextInput
                  value={
                    companyName
                  }
                  onChangeText={
                    setCompanyName
                  }
                  placeholder="Rossi S.p.A."
                  placeholderTextColor="#A5B1C1"
                  autoCapitalize="words"
                  style={
                    styles.input
                  }
                />

                <View
                  style={
                    styles.fieldGap
                  }
                />

                <FieldLabel
                  text="Partita IVA"
                />

                <TextInput
                  value={
                    vatNumber
                  }
                  onChangeText={
                    setVatNumber
                  }
                  placeholder="01234567890"
                  placeholderTextColor="#A5B1C1"
                  keyboardType="number-pad"
                  maxLength={
                    11
                  }
                  style={
                    styles.input
                  }
                />

                <View
                  style={
                    styles.fieldGap
                  }
                />

                <FieldLabel
                  text="Dove operate?"
                />

                <SelectionButton
                  value={
                    getRegionSummary(
                      operatingRegions,
                    )
                  }
                  selected={
                    operatingRegions.length >
                    0
                  }
                  onPress={() =>
                    setOperatingRegionsModal(
                      true,
                    )
                  }
                />

                <View
                  style={
                    styles.fieldGapLarge
                  }
                />

                <FieldLabel
                  text="Dimensione"
                />

                <View
                  style={
                    styles.chipWrap
                  }>

                  {COMPANY_SIZES.map(
                    (
                      option,
                    ) => (
                      <ChoiceChip
                        key={
                          option.id
                        }
                        label={
                          option.label
                        }
                        selected={
                          companySize ===
                          option.id
                        }
                        onPress={() =>
                          setCompanySize(
                            option.id,
                          )
                        }
                      />
                    ),
                  )}

                </View>

                <View
                  style={
                    styles.fieldGapLarge
                  }
                />

                <FieldLabel
                  text="Settori / attività"
                />

                <SelectionDropdown
                  options={
                    SECTORS
                  }
                  selectedIds={
                    sectors
                  }
                  placeholder="Seleziona i settori"
                  onSelect={(
                    optionId,
                  ) =>
                    setSectors(
                      toggleValue(
                        sectors,
                        optionId,
                      ),
                    )
                  }
                />

                <View
                  style={
                    styles.sectionDivider
                  }
                />

                <SectionTitle
                  text="Cosa vuoi ricevere"
                />

                <Text
                  style={
                    styles.questionTitle
                  }>
                  Quali opportunità vi interessano?
                </Text>

                <SelectionDropdown
                  options={
                    INTERESTS
                  }
                  selectedIds={
                    interests
                  }
                  placeholder="Scegli cosa deve cercare AIDIT"
                  onSelect={
                    handleInterestPress
                  }
                />

                <Text
                  style={
                    styles.helperText
                  }>
                  Servono a dare priorità alle opportunità più interessanti.
                </Text>

                <View
                  style={
                    styles.fieldGapLarge
                  }
                />

                <Text
                  style={
                    styles.questionTitle
                  }>
                  Da quali territori?
                </Text>

                <SelectionDropdown
                  options={[
                    {
                      id: 'operating',
                      label: 'Dove opera l’azienda',
                      description: 'Usa le regioni già selezionate.',
                    },
                    {
                      id: 'custom',
                      label: 'Territori specifici',
                      description: 'Scegli manualmente le regioni dei bandi.',
                    },
                  ]}
                  selectedIds={[
                    useOperatingRegions
                      ? 'operating'
                      : 'custom',
                  ]}
                  multiple={
                    false
                  }
                  onSelect={(
                    optionId,
                  ) => {
                    if (
                      optionId ===
                      'operating'
                    ) {
                      setUseOperatingRegions(
                        true,
                      );

                      return;
                    }

                    handleCustomTerritories();
                  }}
                />

                {!useOperatingRegions ? (
                  <View
                    style={
                      styles.customRegionBlock
                    }>

                    <FieldLabel
                      text="Territori specifici"
                    />

                    <SelectionDropdown
                      options={
                        REGIONS
                      }
                      selectedIds={
                        opportunityRegions
                      }
                      placeholder="Seleziona le regioni"
                      onSelect={(
                        optionId,
                      ) =>
                        setOpportunityRegions(
                          toggleValue(
                            opportunityRegions,
                            optionId,
                          ),
                        )
                      }
                    />

                  </View>
                ) : null}

                <View
                  style={
                    styles.bottomButtonSpacing
                  }
                />

                <PrimaryButton
                  label="Continua"
                  loading={
                    false
                  }
                  onPress={
                    handleCompanyContinue
                  }
                />

              </View>
            ) : null}

            {step ===
            3 ? (
              <View
                style={[
                  styles.stepTransition,
                  styles.stepContent,
                ]}>

                <StepHero
                  title="Ultimo passaggio"
                  description="Crea il tuo account e sei dentro."
                />

                <FieldLabel
                  text="Nome e cognome"
                />

                <TextInput
                  value={
                    displayName
                  }
                  onChangeText={
                    setDisplayName
                  }
                  placeholder="Mario Rossi"
                  placeholderTextColor="#A5B1C1"
                  autoCapitalize="words"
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

                <FieldLabel
                  text="Email"
                />

                <TextInput
                  value={
                    email
                  }
                  onChangeText={
                    setEmail
                  }
                  placeholder="nome@azienda.it"
                  placeholderTextColor="#A5B1C1"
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

                <FieldLabel
                  text="Password"
                />

                <PasswordInput
                  value={
                    password
                  }
                  onChange={
                    setPassword
                  }
                  visible={
                    showPassword
                  }
                  onToggle={() =>
                    setShowPassword(
                      (
                        current,
                      ) =>
                        !current,
                    )
                  }
                  newPassword
                />

                <Text
                  style={
                    styles.passwordHint
                  }>
                  Almeno 8 caratteri.
                </Text>

                <View
                  style={
                    styles.bottomButtonSpacing
                  }
                />

                <PrimaryButton
                  label="Entra in AIDIT"
                  loading={
                    loading
                  }
                  onPress={
                    handleRegister
                  }
                />

              </View>
            ) : null}

          </ScrollView>

          </NativeAnimated.View>

        </KeyboardAvoidingView>

      </SafeAreaView>

      <RegionModal
        visible={
          operatingRegionsModal
        }
        title="Dove operate?"
        values={
          operatingRegions
        }
        onChange={
          setOperatingRegions
        }
        onClose={() =>
          setOperatingRegionsModal(
            false,
          )
        }
      />

      <RegionModal
        visible={
          opportunityRegionsModal
        }
        title="Territori di interesse"
        values={
          opportunityRegions
        }
        onChange={
          setOpportunityRegions
        }
        onClose={() =>
          setOpportunityRegionsModal(
            false,
          )
        }
      />

      <CodeRouteHelpModal
        visible={
          Boolean(
            colleagueCodeDetected,
          )
        }
        title="Questo è un invito di un collega"
        message="Questo codice va inserito nella sezione per chi è stato invitato da un collega."
        actionLabel="Vai all’invito del collega"
        onClose={() =>
          setColleagueCodeDetected(
            null,
          )
        }
        onGoToCorrectSection={() => {
          const code =
            colleagueCodeDetected;

          setColleagueCodeDetected(
            null,
          );

          router.replace({
            pathname:
              '/join' as any,

            params: {
              code:
                code ??
                inviteCode,
            },
          });
        }}
      />

    </View>
  );
}

function BrandHeader() {
  return (
    <Animated.View
      entering={
        FadeInDown
          .duration(
            420,
          )
          .delay(
            50,
          )
          .easing(
            Easing.out(
              Easing.cubic,
            ),
          )
      }
      style={
        styles.brand
      }>

      <View
        style={
          styles.brandTop
        }>

        <ConfindustriaLogo
          tone="aidit"
          style={
            styles.brandLogo
          }
        />

        <AiditAgent
          size={
            42
          }
        />

      </View>

      <Text
        style={
          styles.brandName
        }>
        AIDIT
      </Text>

      <Text
        style={
          styles.brandDescriptor
        }>
        BANDI CONFINDUSTRIA
      </Text>

    </Animated.View>
  );
}

type StepHeroProps = {
  title: string;

  description: string;
};

function StepHero({
  title,
  description,
}: StepHeroProps) {
  return (
    <View
      style={
        styles.stepHero
      }>

      <Animated.View
        entering={
          FadeInDown
            .duration(
              360,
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
          styles.stepAgent
        }>

        <AiditAgent
          size={
            55
          }
        />

      </Animated.View>

      <Animated.View
        entering={
          FadeInDown
            .duration(
              390,
            )
            .delay(
              105,
            )
            .easing(
              Easing.out(
                Easing.cubic,
              ),
            )
        }
        style={
          styles.stepHeroCopy
        }>

        <Text
          style={
            styles.title
          }>
          {title}
        </Text>

        <Text
          style={
            styles.subtitle
          }>
          {description}
        </Text>

      </Animated.View>

    </View>
  );
}

type StepInviteProps = {
  inviteCode: string;

  verified: boolean;

  checkingCode: boolean;

  onChange: (
    value: string,
  ) => void;

  onContinue:
    () => void;

  onLogin:
    () => void;
};

function StepInvite({
  inviteCode,
  verified,
  checkingCode,
  onChange,
  onContinue,
  onLogin,
}: StepInviteProps) {
  return (
    <View
      style={
        styles.stepContent
      }>

      <StepHero
        title="Invito Confindustria"
        description="Inserisci il codice ricevuto nell’invito Confindustria per entrare in AIDIT."
      />

      <FieldLabel
        text="Codice Confindustria"
      />

      <TextInput
        value={
          inviteCode
        }
        onChangeText={
          onChange
        }
        placeholder="CF-AIDIT-XXXX-XXXX"
        placeholderTextColor="#A5B1C1"
        autoCapitalize="characters"
        autoCorrect={
          false
        }
        style={[
          styles.codeInput,

          verified &&
            styles.codeInputVerified,
        ]}
      />

      <Text
        style={
          styles.helperTextCentered
        }>
        È il codice presente nell’invito Confindustria che hai ricevuto.
      </Text>

      <View
        style={
          styles.bottomButtonSpacing
        }
      />

      <PrimaryButton
        label={
          checkingCode
            ? 'Verifica...'
            : 'Continua'
        }
        loading={
          checkingCode
        }
        onPress={
          onContinue
        }
      />

      <Pressable
        onPress={
          onLogin
        }
        style={
          styles.secondaryAction
        }>

        <Text
          style={
            styles.secondaryActionText
          }>
          Hai già un account?{' '}

          <Text
            style={
              styles.secondaryActionLink
            }>
            Accedi
          </Text>
        </Text>

      </Pressable>

    </View>
  );
}

type FieldLabelProps = {
  text: string;
};

function FieldLabel({
  text,
}: FieldLabelProps) {
  return (
    <Text
      style={
        styles.fieldLabel
      }>
      {text}
    </Text>
  );
}

type SectionTitleProps = {
  text: string;
};

function SectionTitle({
  text,
}: SectionTitleProps) {
  return (
    <Text
      style={
        styles.sectionTitle
      }>
      {text}
    </Text>
  );
}

type SelectionButtonProps = {
  value: string;

  selected: boolean;

  onPress:
    () => void;
};

function SelectionButton({
  value,
  selected,
  onPress,
}: SelectionButtonProps) {
  return (
    <Pressable
      onPress={
        onPress
      }
      style={({
        pressed,
      }) => [
        styles.selectionButton,

        selected &&
          styles.selectionButtonSelected,

        pressed &&
          styles.pressed,
      ]}>

      <Text
        style={[
          styles.selectionButtonText,

          selected &&
            styles.selectionButtonTextSelected,
        ]}>
        {value}
      </Text>

      <Text
        style={
          styles.selectionArrow
        }>
        ›
      </Text>

    </Pressable>
  );
}

type PasswordInputProps = {
  value: string;

  visible: boolean;

  onChange: (
    value: string,
  ) => void;

  onToggle:
    () => void;

  newPassword:
    boolean;
};

function PasswordInput({
  value,
  visible,
  onChange,
  onToggle,
  newPassword,
}: PasswordInputProps) {
  return (
    <View
      style={
        styles.passwordWrap
      }>

      <TextInput
        value={
          value
        }
        onChangeText={
          onChange
        }
        placeholder={
          newPassword
            ? 'Crea una password'
            : 'La tua password'
        }
        placeholderTextColor="#A5B1C1"
        secureTextEntry={
          !visible
        }
        autoCapitalize="none"
        autoCorrect={
          false
        }
        textContentType={
          newPassword
            ? 'newPassword'
            : 'password'
        }
        style={
          styles.passwordInput
        }
      />

      <Pressable
        onPress={
          onToggle
        }
        style={
          styles.passwordToggle
        }>

        <Text
          style={
            styles.passwordToggleText
          }>
          {visible
            ? 'Nascondi'
            : 'Mostra'}
        </Text>

      </Pressable>

    </View>
  );
}

type PrimaryButtonProps = {
  label: string;

  loading: boolean;

  onPress:
    () => void;
};

function PrimaryButton({
  label,
  loading,
  onPress,
}: PrimaryButtonProps) {
  return (
    <Pressable
      disabled={
        loading
      }
      onPress={
        onPress
      }
      style={({
        pressed,
      }) => [
        styles.primaryButtonOuter,

        pressed &&
        !loading &&
          styles.pressed,
      ]}>

      <LinearGradient
        colors={[
          AiditColors.blue,
          AiditColors.blue2,
        ]}
        start={{
          x: 0,
          y: 0,
        }}
        end={{
          x: 1,
          y: 1,
        }}
        style={
          styles.primaryButton
        }>

        {loading ? (
          <ActivityIndicator
            size="small"
            color="#FFFFFF"
          />
        ) : (
          <Text
            style={
              styles.primaryButtonText
            }>
            {label}
          </Text>
        )}

      </LinearGradient>

    </Pressable>
  );
}

const styles =
  StyleSheet.create({
    root: {
      flex: 1,

      backgroundColor:
        '#F5F9FF',
    },

    safeArea: {
      flex: 1,
    },

    keyboard: {
      flex: 1,
    },

    onboardingViewport: {
      flex: 1,
    },


    completionSafeArea: {
      flex: 1,

      paddingHorizontal: 24,
    },

    completionBrand: {
      minHeight: 58,

      flexDirection: 'row',

      alignItems: 'center',

      justifyContent: 'center',

      gap: 8,
    },

    completionBrandLogo: {
      width: 31,

      height: 31,
    },

    completionBrandText: {
      color: AiditColors.navy,

      fontSize: 10.5,

      lineHeight: 14,

      fontWeight: '900',

      letterSpacing: 1.55,
    },

    completionForeground: {
      flex:
        1,
    },

    completionMain: {
      flex: 1,

      alignItems: 'center',

      justifyContent: 'center',

      paddingBottom: 22,
    },

    completionAgent: {
      width: 118,

      height: 118,

      alignItems: 'center',

      justifyContent: 'center',

      marginBottom: 17,
    },

    completionCopy: {
      width: '100%',

      maxWidth: 360,

      alignItems: 'center',
    },

    completionKicker: {
      color: AiditColors.blue,

      fontSize: 8.2,

      lineHeight: 11,

      fontWeight: '900',

      letterSpacing: 1.05,

      textAlign: 'center',
    },

    completionTitle: {
      marginTop: 10,

      color: AiditColors.navy,

      fontSize: 31,

      lineHeight: 36,

      fontWeight: '900',

      letterSpacing: -0.9,

      textAlign: 'center',
    },

    completionSubtitle: {
      maxWidth: 310,

      marginTop: 8,

      color: AiditColors.muted,

      fontSize: 14,

      lineHeight: 20,

      fontWeight: '500',

      textAlign: 'center',
    },

    completionBottom: {
      width: '100%',

      paddingBottom: 18,
    },

    completionButtonOuter: {
      width: '100%',

      overflow: 'hidden',

      borderRadius: 18,

      shadowColor: AiditColors.blue,

      shadowOffset: {
        width: 0,

        height: 8,
      },

      shadowOpacity: 0.16,

      shadowRadius: 18,

      elevation: 5,
    },

    completionButtonDisabled: {
      opacity: 0.78,
    },

    completionButton: {
      height: 56,

      alignItems: 'center',

      justifyContent: 'center',

      borderRadius: 18,
    },

    completionButtonText: {
      color: '#FFFFFF',

      fontSize: 16,

      lineHeight: 20,

      fontWeight: '800',
    },

    onboardingScroll: {
      flexGrow: 1,

      paddingHorizontal: 22,

      paddingBottom: 42,
    },

    loginScroll: {
      flexGrow: 1,

      paddingHorizontal: 22,

      paddingTop: 28,

      paddingBottom: 42,

      justifyContent:
        'center',
    },

    topBar: {
      height: 64,

      flexDirection: 'row',

      alignItems: 'center',

      justifyContent:
        'space-between',
    },

    backButton: {
      width: 42,

      height: 42,

      alignItems: 'flex-start',

      justifyContent:
        'center',
    },

    backText: {
      color:
        AiditColors.navy,

      fontSize: 35,

      lineHeight: 38,

      fontWeight: '300',
    },

    backPlaceholder: {
      width: 42,

      height: 42,
    },

    smallBrand: {
      flexDirection: 'row',

      alignItems: 'center',

      gap: 7,
    },

    smallLogo: {
      width: 28,

      height: 28,
    },

    smallBrandText: {
      color:
        AiditColors.navy,

      fontSize: 14,

      fontWeight: '800',

      letterSpacing: 1,
    },

    progressRoot: {
      flexDirection: 'row',

      marginTop: 4,

      marginBottom: 28,

      paddingHorizontal: 10,
    },

    progressItem: {
      flex: 1,

      alignItems: 'center',

      position: 'relative',
    },

    progressLine: {
      position: 'absolute',

      height: 2,

      backgroundColor:
        '#DFE7F2',

      left: '-50%',

      right: '50%',

      top: 14,
    },

    progressLineActive: {
      backgroundColor:
        AiditColors.blue,
    },

    progressDot: {
      width: 30,

      height: 30,

      borderRadius: 15,

      alignItems: 'center',

      justifyContent:
        'center',

      backgroundColor:
        '#EDF2F8',

      borderWidth: 1,

      borderColor:
        '#DFE7F2',

      zIndex: 2,
    },

    progressDotActive: {
      backgroundColor:
        AiditColors.blue,

      borderColor:
        AiditColors.blue,
    },

    progressNumber: {
      color:
        AiditColors.muted,

      fontSize: 12,

      fontWeight: '800',
    },

    progressNumberActive: {
      color:
        '#FFFFFF',
    },

    progressLabel: {
      marginTop: 7,

      color:
        '#95A3B4',

      fontSize: 10,

      fontWeight: '600',
    },

    progressLabelActive: {
      color:
        AiditColors.navy,

      fontWeight: '800',
    },

    stepTransition: {
      width: '100%',
    },

    stepContent: {
      width: '100%',

      maxWidth: 520,

      alignSelf: 'center',
    },

    stepHero: {
      alignItems: 'center',

      marginBottom: 30,

      paddingHorizontal: 8,
    },

    stepHeroCopy: {
      alignItems: 'center',
    },

    stepAgent: {
      width: 76,

      height: 76,

      borderRadius: 38,

      alignItems: 'center',

      justifyContent: 'center',

      marginBottom: 18,

      backgroundColor:
        'rgba(255,255,255,0.72)',

      shadowColor:
        '#0D63F3',

      shadowOffset: {
        width: 0,

        height: 9,
      },

      shadowOpacity: 0.09,

      shadowRadius: 24,

      elevation: 4,
    },

    title: {
      color:
        AiditColors.navy,

      fontSize: 27,

      lineHeight: 33,

      fontWeight: '800',

      textAlign: 'center',

      letterSpacing: -0.35,
    },

    subtitle: {
      maxWidth: 350,

      marginTop: 8,

      color:
        AiditColors.muted,

      fontSize: 14,

      lineHeight: 21,

      textAlign: 'center',
    },

    sectionTitle: {
      color:
        AiditColors.blue,

      fontSize: 11,

      lineHeight: 15,

      fontWeight: '800',

      letterSpacing: 1,

      textTransform: 'uppercase',

      marginBottom: 15,
    },

    fieldLabel: {
      color:
        AiditColors.text,

      fontSize: 12,

      lineHeight: 16,

      fontWeight: '700',

      marginBottom: 7,
    },

    input: {
      height: 54,

      borderRadius: 15,

      borderWidth: 1,

      borderColor:
        AiditColors.line,

      backgroundColor:
        'rgba(255,255,255,0.84)',

      paddingHorizontal: 15,

      color:
        AiditColors.text,

      fontSize: 15,
    },

    codeInput: {
      height: 58,

      borderRadius: 16,

      borderWidth: 1.5,

      borderColor:
        'rgba(13,99,243,0.22)',

      backgroundColor:
        'rgba(255,255,255,0.88)',

      paddingHorizontal: 16,

      color:
        AiditColors.navy,

      fontSize: 16,

      fontWeight: '700',

      letterSpacing: 0.7,

      textAlign: 'center',
    },

    codeInputVerified: {
      borderColor:
        '#42B986',
    },

    fieldGap: {
      height: 16,
    },

    fieldGapLarge: {
      height: 24,
    },

    formSpacing: {
      height: 26,
    },

    questionTitle: {
      color:
        AiditColors.text,

      fontSize: 15,

      lineHeight: 20,

      fontWeight: '800',

      marginBottom: 12,
    },

    chipWrap: {
      flexDirection: 'row',

      flexWrap: 'wrap',

      gap: 8,
    },

    chip: {
      minHeight: 40,

      flexDirection: 'row',

      alignItems: 'center',

      paddingHorizontal: 13,

      paddingVertical: 9,

      borderRadius: 20,

      borderWidth: 1,

      borderColor:
        '#DDE6F1',

      backgroundColor:
        'rgba(255,255,255,0.78)',
    },

    chipSelected: {
      borderColor:
        'rgba(13,99,243,0.28)',

      backgroundColor:
        'rgba(13,99,243,0.09)',
    },

    chipCheck: {
      color:
        AiditColors.blue,

      fontSize: 12,

      fontWeight: '900',

      marginRight: 5,
    },

    chipText: {
      color:
        AiditColors.text,

      fontSize: 12,

      lineHeight: 16,

      fontWeight: '600',
    },

    chipTextSelected: {
      color:
        AiditColors.blue,

      fontWeight: '800',
    },

    selectionButton: {
      minHeight: 54,

      borderRadius: 15,

      borderWidth: 1,

      borderColor:
        AiditColors.line,

      backgroundColor:
        'rgba(255,255,255,0.84)',

      paddingHorizontal: 15,

      flexDirection: 'row',

      alignItems: 'center',

      justifyContent:
        'space-between',
    },

    selectionButtonSelected: {
      borderColor:
        'rgba(13,99,243,0.2)',
    },

    selectionButtonText: {
      color:
        '#9AA8B8',

      fontSize: 14,

      fontWeight: '600',
    },

    selectionButtonTextSelected: {
      color:
        AiditColors.text,
    },

    selectionArrow: {
      color:
        AiditColors.blue,

      fontSize: 24,

      fontWeight: '500',
    },

    sectionDivider: {
      height: 1,

      backgroundColor:
        'rgba(21,38,62,0.08)',

      marginVertical: 30,
    },

    helperText: {
      marginTop: 10,

      color:
        AiditColors.muted,

      fontSize: 11,

      lineHeight: 17,
    },

    helperTextCentered: {
      marginTop: 11,

      color:
        AiditColors.muted,

      fontSize: 11,

      lineHeight: 17,

      textAlign: 'center',
    },

    territoryOptions: {
      gap: 9,
    },

    territoryCard: {
      minHeight: 68,

      borderRadius: 16,

      borderWidth: 1,

      borderColor:
        '#DEE6F1',

      backgroundColor:
        'rgba(255,255,255,0.78)',

      flexDirection: 'row',

      alignItems: 'center',

      paddingHorizontal: 14,

      paddingVertical: 12,
    },

    territoryCardSelected: {
      borderColor:
        'rgba(13,99,243,0.26)',

      backgroundColor:
        'rgba(13,99,243,0.07)',
    },

    radio: {
      width: 22,

      height: 22,

      borderRadius: 11,

      borderWidth: 1.5,

      borderColor:
        '#C9D4E2',

      alignItems: 'center',

      justifyContent: 'center',

      marginRight: 12,
    },

    radioSelected: {
      borderColor:
        AiditColors.blue,
    },

    radioInner: {
      width: 10,

      height: 10,

      borderRadius: 5,

      backgroundColor:
        AiditColors.blue,
    },

    territoryContent: {
      flex: 1,
    },

    territoryTitle: {
      color:
        AiditColors.text,

      fontSize: 13,

      fontWeight: '700',
    },

    territoryTitleSelected: {
      color:
        AiditColors.blue,
    },

    territorySubtitle: {
      marginTop: 3,

      color:
        AiditColors.muted,

      fontSize: 11,

      lineHeight: 15,
    },

    customRegionBlock: {
      marginTop: 10,
    },

    bottomButtonSpacing: {
      height: 28,
    },

    primaryButtonOuter: {
      overflow: 'hidden',

      borderRadius: 17,

      shadowColor:
        '#0D63F3',

      shadowOffset: {
        width: 0,

        height: 8,
      },

      shadowOpacity: 0.14,

      shadowRadius: 18,

      elevation: 4,
    },

    primaryButton: {
      height: 56,

      borderRadius: 17,

      alignItems: 'center',

      justifyContent: 'center',
    },

    primaryButtonText: {
      color:
        '#FFFFFF',

      fontSize: 15,

      lineHeight: 20,

      fontWeight: '800',
    },

    passwordWrap: {
      height: 54,

      borderRadius: 15,

      borderWidth: 1,

      borderColor:
        AiditColors.line,

      backgroundColor:
        'rgba(255,255,255,0.84)',

      flexDirection: 'row',

      alignItems: 'center',
    },

    passwordInput: {
      flex: 1,

      height: '100%',

      paddingLeft: 15,

      paddingRight: 8,

      color:
        AiditColors.text,

      fontSize: 15,
    },

    passwordToggle: {
      height: '100%',

      justifyContent: 'center',

      paddingHorizontal: 14,
    },

    passwordToggleText: {
      color:
        AiditColors.blue,

      fontSize: 11,

      fontWeight: '800',
    },

    passwordHint: {
      marginTop: 7,

      marginLeft: 2,

      color:
        AiditColors.muted,

      fontSize: 10,

      lineHeight: 14,
    },

    secondaryAction: {
      alignSelf: 'center',

      marginTop: 17,

      padding: 6,
    },

    secondaryActionText: {
      color:
        AiditColors.muted,

      fontSize: 12,

      lineHeight: 17,

      fontWeight: '500',
    },

    secondaryActionLink: {
      color:
        AiditColors.blue,

      fontWeight: '800',
    },

    brand: {
      alignItems: 'center',

      marginBottom: 25,
    },

    brandTop: {
      flexDirection: 'row',

      alignItems: 'center',

      gap: 8,

      marginBottom: 10,
    },

    brandLogo: {
      width: 48,

      height: 48,
    },

    brandName: {
      color:
        AiditColors.navy,

      fontSize: 25,

      fontWeight: '800',

      letterSpacing: 1.2,
    },

    brandDescriptor: {
      marginTop: 4,

      color:
        AiditColors.blue,

      fontSize: 10,

      fontWeight: '700',

      letterSpacing: 1.5,
    },

    loginCard: {
      width: '100%',

      maxWidth: 480,

      alignSelf: 'center',

      padding: 20,

      borderRadius: 26,

      backgroundColor:
        'rgba(255,255,255,0.88)',

      borderWidth: 1,

      borderColor:
        'rgba(13,99,243,0.08)',
    },

    forgotButton: {
      alignSelf: 'flex-end',

      marginTop: 8,

      marginBottom: 18,

      paddingVertical: 4,
    },

    forgotText: {
      color:
        AiditColors.blue,

      fontSize: 11,

      fontWeight: '700',
    },

    modalRoot: {
      flex: 1,

      backgroundColor:
        '#F8FAFD',
    },

    modalHeader: {
      minHeight: 74,

      paddingHorizontal: 20,

      paddingVertical: 12,

      flexDirection: 'row',

      alignItems: 'center',

      justifyContent:
        'space-between',

      borderBottomWidth: 1,

      borderBottomColor:
        '#E8EDF4',
    },

    modalTitle: {
      color:
        AiditColors.navy,

      fontSize: 19,

      lineHeight: 24,

      fontWeight: '800',
    },

    modalSubtitle: {
      marginTop: 2,

      color:
        AiditColors.muted,

      fontSize: 11,
    },

    modalDone: {
      color:
        AiditColors.blue,

      fontSize: 14,

      fontWeight: '800',
    },

    modalList: {
      paddingHorizontal: 18,

      paddingTop: 10,

      paddingBottom: 30,
    },

    regionRow: {
      minHeight: 54,

      flexDirection: 'row',

      alignItems: 'center',

      justifyContent:
        'space-between',

      borderBottomWidth: 1,

      borderBottomColor:
        '#EDF1F6',
    },

    regionLabel: {
      color:
        AiditColors.text,

      fontSize: 14,

      fontWeight: '600',
    },

    regionCheck: {
      width: 24,

      height: 24,

      borderRadius: 12,

      borderWidth: 1.5,

      borderColor:
        '#D0D9E5',

      alignItems: 'center',

      justifyContent: 'center',
    },

    regionCheckSelected: {
      borderColor:
        AiditColors.blue,

      backgroundColor:
        AiditColors.blue,
    },

    regionCheckText: {
      color:
        '#FFFFFF',

      fontSize: 12,

      fontWeight: '900',
    },

    orphanContainer: {
      flex: 1,

      alignItems: 'center',

      justifyContent: 'center',

      paddingHorizontal: 30,
    },

    orphanTitle: {
      marginTop: 20,

      color:
        AiditColors.navy,

      fontSize: 23,

      fontWeight: '800',

      textAlign: 'center',
    },

    orphanText: {
      marginTop: 8,

      maxWidth: 330,

      color:
        AiditColors.muted,

      fontSize: 14,

      lineHeight: 21,

      textAlign: 'center',
    },

    orphanButton: {
      height: 48,

      marginTop: 22,

      paddingHorizontal: 28,

      borderRadius: 15,

      backgroundColor:
        AiditColors.blue,

      alignItems: 'center',

      justifyContent: 'center',
    },

    orphanButtonText: {
      color:
        '#FFFFFF',

      fontSize: 14,

      fontWeight: '800',
    },

    pressed: {
      opacity: 0.78,

      transform: [
        {
          scale: 0.985,
        },
      ],
    },
  });