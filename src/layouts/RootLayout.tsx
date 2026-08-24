import { Stack, usePathname } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import {
  Alert,
  Easing,
  Animated as NativeAnimated,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { LinearGradient } from 'expo-linear-gradient';

import {
  ConfindustriaLogo,
  ConfindustriaLogoProvider,
} from '@/components/branding/ConfindustriaLogo';

import { type AiditNavItem } from '@/components/navigation/AiditBottomNav';
import { AiditWebNav } from '@/components/navigation/AiditWebNav';

import { AiditColors } from '@/constants/aidit-theme';

import {
  AuthProvider,
  useAuth,
} from '@/context/AuthContext';

import {
  setAiditIntroFinished,
  useAiditSetupCompletionPending,
  useBandiReviewImmersive,
} from '@/lib/aidit-ui-state';

import {
  useAiditWebBandiSurfaceReady,
} from '@/lib/aidit-web-surface-state';

const DESKTOP_BREAKPOINT = 980;

/*
 * React Native Web non gestisce i pulsanti di Alert.alert
 * come iOS/Android.
 *
 * Questo adattatore esiste SOLO nel layout web:
 *
 * - alert informativi -> alert nativo del browser
 * - alert con un singolo pulsante -> alert browser + callback
 * - Annulla + Conferma -> confirm nativo del browser
 *
 * Le schermate continuano quindi a usare normalmente Alert.alert
 * e non devono conoscere nessuna differenza tra web e app.
 */
function installWebAlertCompatibility() {
  if (typeof window === 'undefined') {
    return;
  }

  const globalState =
    globalThis as typeof globalThis & {
      __aiditWebAlertCompatibilityInstalled?: boolean;
    };

  if (globalState.__aiditWebAlertCompatibilityInstalled) {
    return;
  }

  const originalAlert =
    Alert.alert.bind(Alert);

  const buildMessage = (
    title?: string,
    message?: string,
  ) =>
    [
      title,
      message,
    ]
      .filter(Boolean)
      .join('\n\n');

  Alert.alert = ((
    title,
    message,
    buttons,
    options,
  ) => {
    /*
     * ALERT INFORMATIVO
     *
     * Esempio:
     *
     * Alert.alert(
     *   'Ci sono altri colleghi',
     *   '...'
     * )
     *
     * React Native Web può non mostrarlo correttamente.
     */
    if (
      !buttons ||
      buttons.length === 0
    ) {
      window.alert(
        buildMessage(
          title,
          message,
        ),
      );

      return;
    }

    /*
     * ALERT CON UN SOLO PULSANTE.
     *
     * Mostriamo il messaggio tramite browser
     * e poi eseguiamo l'eventuale callback.
     */
    if (buttons.length === 1) {
      window.alert(
        buildMessage(
          title,
          message,
        ),
      );

      buttons[0].onPress?.();

      return;
    }

    const cancelButton =
      buttons.find(
        (button) =>
          button.style === 'cancel',
      );

    const actionButtons =
      buttons.filter(
        (button) =>
          button.style !== 'cancel',
      );

    /*
     * CLASSICA CONFERMA:
     *
     * Annulla
     * +
     * Esci / Elimina / Revoca / ecc.
     */
    if (
      cancelButton &&
      actionButtons.length === 1
    ) {
      const confirmed =
        window.confirm(
          buildMessage(
            title,
            message,
          ),
        );

      if (confirmed) {
        actionButtons[0].onPress?.();
      } else {
        cancelButton.onPress?.();
      }

      return;
    }

    /*
     * Caso non standard:
     * lasciamo il comportamento originale.
     */
    originalAlert(
      title,
      message,
      buttons,
      options,
    );
  }) as typeof Alert.alert;

  globalState.__aiditWebAlertCompatibilityInstalled = true;
}

installWebAlertCompatibility();

const useClientLayoutEffect =
  typeof window === 'undefined'
    ? useEffect
    : useLayoutEffect;

function getCurrentNavItem(
  pathname: string,
): AiditNavItem {
  if (pathname === '/how-it-works') {
    return 'how';
  }

  if (pathname === '/invite') {
    return 'invite';
  }

  if (pathname === '/profile') {
    return 'profile';
  }

  return 'bandi';
}

function RootLayoutContent() {
  const pathname =
    usePathname();

  const {
    width,
  } =
    useWindowDimensions();

  const {
    user,
    ready: authReady,
    profile,
    profileReady,
  } =
    useAuth();

  const setupCompletionPending =
    useAiditSetupCompletionPending();

  const bandiReviewImmersive =
    useBandiReviewImmersive();

  const bandiSurfaceReady =
    useAiditWebBandiSurfaceReady();

  const [
    initialBootReleased,
    setInitialBootReleased,
  ] =
    useState(false);

  const authStateReady =
    authReady &&
    (
      !user ||
      profileReady
    );

  const hasOrganization =
    Boolean(
      user &&
      profile?.organizationId,
    );

  const currentNavItem =
    getCurrentNavItem(
      pathname,
    );

  const desktopWorkspace =
    width >= DESKTOP_BREAKPOINT &&
    hasOrganization &&
    !setupCompletionPending &&
    !bandiReviewImmersive;

  /*
   * Al refresh non mostriamo nessuna route
   * provvisoria.
   *
   * Se siamo nella Home, aspettiamo anche che
   * AIDIT abbia deciso se mostrare la Home
   * oppure la review automatica.
   */
  const waitingForInitialBandiSurface =
    pathname === '/' &&
    hasOrganization &&
    !bandiSurfaceReady;

  const showInitialBootCover =
    !initialBootReleased &&
    (
      !authStateReady ||
      waitingForInitialBandiSurface
    );

  useClientLayoutEffect(
    () => {
      if (
        initialBootReleased ||
        !authStateReady ||
        waitingForInitialBandiSurface
      ) {
        return;
      }

      setInitialBootReleased(
        true,
      );
    },
    [
      authStateReady,
      initialBootReleased,
      waitingForInitialBandiSurface,
    ],
  );

  const routeContentOpacity =
    useRef(
      new NativeAnimated.Value(1),
    ).current;

  const routeVeilOpacity =
    useRef(
      new NativeAnimated.Value(0),
    ).current;

  const routeVeilScale =
    useRef(
      new NativeAnimated.Value(1),
    ).current;

  /*
   * Questo è un secondo layer separato.
   *
   * Serve specificamente quando usciamo
   * dalla review dei bandi e deve coprire
   * ANCHE la sidebar.
   */
  const reviewExitVeilOpacity =
    useRef(
      new NativeAnimated.Value(0),
    ).current;

  const reviewExitVeilScale =
    useRef(
      new NativeAnimated.Value(1),
    ).current;

  const previousPathnameRef =
    useRef<string | null>(
      null,
    );

  const previousImmersiveRef =
    useRef(
      bandiReviewImmersive,
    );

  /*
   * TRANSIZIONE TRA:
   *
   * Bandi
   * Profilo
   * Invita
   * Come funziona
   *
   * La sidebar rimane ferma.
   *
   * La pagina nuova viene montata dietro
   * un velo opaco e rivelata gradualmente.
   *
   * In questo modo non può più comparire
   * per un frame una pagina sbagliata.
   */
  useClientLayoutEffect(
    () => {
      const previousPathname =
        previousPathnameRef.current;

      previousPathnameRef.current =
        pathname;

      if (
        previousPathname === null ||
        previousPathname === pathname ||
        !initialBootReleased
      ) {
        routeContentOpacity.setValue(
          1,
        );

        routeVeilOpacity.setValue(
          0,
        );

        routeVeilScale.setValue(
          1,
        );

        return;
      }

      routeContentOpacity.stopAnimation();
      routeVeilOpacity.stopAnimation();
      routeVeilScale.stopAnimation();

      routeContentOpacity.setValue(
        0.12,
      );

      routeVeilOpacity.setValue(
        1,
      );

      routeVeilScale.setValue(
        1.008,
      );

      NativeAnimated.parallel([
        NativeAnimated.sequence([
          NativeAnimated.delay(
            85,
          ),

          NativeAnimated.timing(
            routeContentOpacity,
            {
              toValue: 1,

              duration: 470,

              easing:
                Easing.bezier(
                  0.16,
                  1,
                  0.3,
                  1,
                ),

              useNativeDriver:
                false,
            },
          ),
        ]),

        NativeAnimated.timing(
          routeVeilOpacity,
          {
            toValue: 0,

            duration: 575,

            easing:
              Easing.bezier(
                0.22,
                1,
                0.36,
                1,
              ),

            useNativeDriver:
              false,
          },
        ),

        NativeAnimated.timing(
          routeVeilScale,
          {
            toValue: 1,

            duration: 610,

            easing:
              Easing.bezier(
                0.16,
                1,
                0.3,
                1,
              ),

            useNativeDriver:
              false,
          },
        ),
      ]).start();
    },
    [
      initialBootReleased,
      pathname,
      routeContentOpacity,
      routeVeilOpacity,
      routeVeilScale,
    ],
  );

  /*
   * SINCRONIZZAZIONE REVIEW ↔ HOME.
   *
   * Questo è ciò che elimina:
   *
   * Home senza sidebar
   * →
   * sidebar che compare dopo.
   *
   * Home e sidebar vengono prima ricomposte
   * sotto un layer completamente opaco.
   */
  useClientLayoutEffect(
    () => {
      const previousImmersive =
        previousImmersiveRef.current;

      previousImmersiveRef.current =
        bandiReviewImmersive;

      if (
        !initialBootReleased
      ) {
        return;
      }

      /*
       * ENTRATA nella review.
       *
       * Annulliamo qualsiasi animazione
       * di route eventualmente ancora attiva.
       */
      if (
        bandiReviewImmersive
      ) {
        routeContentOpacity.stopAnimation();
        routeVeilOpacity.stopAnimation();
        routeVeilScale.stopAnimation();

        reviewExitVeilOpacity.stopAnimation();
        reviewExitVeilScale.stopAnimation();

        routeContentOpacity.setValue(
          1,
        );

        routeVeilOpacity.setValue(
          0,
        );

        routeVeilScale.setValue(
          1,
        );

        reviewExitVeilOpacity.setValue(
          0,
        );

        reviewExitVeilScale.setValue(
          1,
        );

        return;
      }

      /*
       * Non siamo appena usciti
       * dalla review.
       */
      if (
        !previousImmersive
      ) {
        return;
      }

      /*
       * USCITA dalla review.
       */
      reviewExitVeilOpacity.stopAnimation();
      reviewExitVeilScale.stopAnimation();

      reviewExitVeilOpacity.setValue(
        1,
      );

      reviewExitVeilScale.setValue(
        1.006,
      );

      NativeAnimated.parallel([
        NativeAnimated.sequence([
          NativeAnimated.delay(
            170,
          ),

          NativeAnimated.timing(
            reviewExitVeilOpacity,
            {
              toValue: 0,

              duration: 540,

              easing:
                Easing.bezier(
                  0.16,
                  1,
                  0.3,
                  1,
                ),

              useNativeDriver:
                false,
            },
          ),
        ]),

        NativeAnimated.timing(
          reviewExitVeilScale,
          {
            toValue: 1,

            duration: 650,

            easing:
              Easing.bezier(
                0.16,
                1,
                0.3,
                1,
              ),

            useNativeDriver:
              false,
          },
        ),
      ]).start();
    },
    [
      bandiReviewImmersive,
      initialBootReleased,
      reviewExitVeilOpacity,
      reviewExitVeilScale,
      routeContentOpacity,
      routeVeilOpacity,
      routeVeilScale,
    ],
  );

  useEffect(
    () => {
      /*
       * Web = niente video intro.
       */
      setAiditIntroFinished(
        true,
      );

      return () => {
        setAiditIntroFinished(
          false,
        );
      };
    },
    [],
  );

  return (
    <ConfindustriaLogoProvider>
      <View
        style={
          styles.root
        }
      >
        <View
          style={[
            styles.appContent,

            desktopWorkspace &&
              styles.appContentDesktop,
          ]}
        >
          <NativeAnimated.View
            style={[
              styles.screenSurface,

              {
                opacity:
                  routeContentOpacity,
              },
            ]}
          >
            <Stack
              screenOptions={{
                headerShown:
                  false,

                animation:
                  'none',

                contentStyle: {
                  backgroundColor:
                    AiditColors.background,
                },
              }}
            >
              <Stack.Protected
                guard={
                  !user
                }
              >
                <Stack.Screen
                  name="welcome"
                  options={{
                    animation:
                      'none',
                  }}
                />
              </Stack.Protected>

              <Stack.Protected
                guard={
                  !hasOrganization ||
                  setupCompletionPending
                }
              >
                <Stack.Screen
                  name="access"
                  options={{
                    animation:
                      'none',
                  }}
                />

                <Stack.Screen
                  name={
                    'join' as any
                  }
                  options={{
                    animation:
                      'none',
                  }}
                />
              </Stack.Protected>

              <Stack.Protected
                guard={
                  hasOrganization
                }
              >
                <Stack.Screen
                  name="index"
                  options={{
                    animation:
                      'none',
                  }}
                />

                <Stack.Screen
                  name="how-it-works"
                  options={{
                    animation:
                      'none',
                  }}
                />

                <Stack.Screen
                  name="invite"
                  options={{
                    animation:
                      'none',
                  }}
                />

                <Stack.Screen
                  name="profile"
                  options={{
                    animation:
                      'none',
                  }}
                />
              </Stack.Protected>
            </Stack>
          </NativeAnimated.View>

          {authStateReady &&
          hasOrganization &&
          !setupCompletionPending &&
          !bandiReviewImmersive ? (
            <AiditWebNav
              current={
                currentNavItem
              }
            />
          ) : null}

          {initialBootReleased &&
          !bandiReviewImmersive ? (
            <NativeAnimated.View
              pointerEvents="none"
              style={[
                styles.routeVeil,

                {
                  opacity:
                    routeVeilOpacity,

                  transform: [
                    {
                      scale:
                        routeVeilScale,
                    },
                  ],
                },
              ]}
            >
              <LinearGradient
                colors={[
                  '#F9FBFF',
                  '#EEF5FD',
                  '#E7F0FA',
                ]}
                locations={[
                  0,
                  0.52,
                  1,
                ]}
                style={
                  StyleSheet.absoluteFill
                }
              />
            </NativeAnimated.View>
          ) : null}
        </View>

        {/*
         * Questo layer sta SOPRA anche alla sidebar.
         * Viene usato solo uscendo da Nuovi bandi.
         */}
        {initialBootReleased ? (
          <NativeAnimated.View
            pointerEvents="none"
            style={[
              styles.reviewExitVeil,

              {
                opacity:
                  reviewExitVeilOpacity,

                transform: [
                  {
                    scale:
                      reviewExitVeilScale,
                  },
                ],
              },
            ]}
          >
            <LinearGradient
              colors={[
                '#F9FBFF',
                '#EEF5FD',
                '#E7F0FA',
              ]}
              locations={[
                0,
                0.52,
                1,
              ]}
              style={
                StyleSheet.absoluteFill
              }
            />
          </NativeAnimated.View>
        ) : null}

        {/*
         * REFRESH / RIPRISTINO SESSIONE.
         *
         * Dietro questo layer Firebase può
         * tranquillamente risolvere:
         *
         * guest
         * login
         * profile
         * organization
         * home/review
         *
         * senza mostrarne nessuno prematuramente.
         */}
        {showInitialBootCover ? (
          <View
            style={
              styles.initialBootCover
            }
          >
            <LinearGradient
              colors={[
                '#FFFFFF',
                '#F7FAFF',
                '#EDF4FD',
              ]}
              locations={[
                0,
                0.52,
                1,
              ]}
              style={
                StyleSheet.absoluteFill
              }
            />

            <View
              style={
                styles.initialBrand
              }
            >
              <ConfindustriaLogo
                tone="aidit"
                style={
                  styles.initialBrandLogo
                }
              />

              <View>
                <Text
                  style={
                    styles.initialBrandName
                  }
                >
                  AIDIT
                </Text>

                <Text
                  style={
                    styles.initialBrandSub
                  }
                >
                  CONFINDUSTRIA
                </Text>
              </View>
            </View>
          </View>
        ) : null}
      </View>
    </ConfindustriaLogoProvider>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootLayoutContent />
    </AuthProvider>
  );
}

const styles =
  StyleSheet.create({
    root: {
      flex: 1,

      backgroundColor:
        AiditColors.background,
    },

    appContent: {
      flex: 1,

      minWidth: 0,

      backgroundColor:
        AiditColors.background,
    },

    appContentDesktop: {
      paddingLeft: 252,
    },

    screenSurface: {
      flex: 1,

      minWidth: 0,

      overflow: 'hidden',
    },

    /*
     * Sotto alla sidebar:
     * usato fra le sezioni normali.
     */
    routeVeil: {
      position: 'absolute',

      top: 0,
      right: 0,
      bottom: 0,
      left: 0,

      zIndex: 80,

      overflow: 'hidden',
    },

    /*
     * Sopra alla sidebar:
     * usato uscendo dalla review.
     */
    reviewExitVeil: {
      position: 'absolute',

      top: 0,
      right: 0,
      bottom: 0,
      left: 0,

      zIndex: 900,

      overflow: 'hidden',
    },

    initialBootCover: {
      position: 'absolute',

      top: 0,
      right: 0,
      bottom: 0,
      left: 0,

      zIndex: 1000,

      alignItems: 'center',

      justifyContent: 'center',

      overflow: 'hidden',
    },

    initialBrand: {
      flexDirection: 'row',

      alignItems: 'center',

      gap: 9,

      opacity: 0.82,
    },

    initialBrandLogo: {
      width: 24,
      height: 24,
    },

    initialBrandName: {
      color: '#0A2A50',

      fontSize: 13,
      lineHeight: 15,

      fontWeight: '900',

      letterSpacing: 0.9,
    },

    initialBrandSub: {
      marginTop: 1,

      color: '#6F87A5',

      fontSize: 6.5,
      lineHeight: 8,

      fontWeight: '900',

      letterSpacing: 1.05,
    },
  });