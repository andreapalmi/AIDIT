import { useEventListener } from 'expo';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import {
  VideoView,
  useVideoPlayer,
} from 'expo-video';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  Animated,
  AppState,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  ConfindustriaLogoProvider,
} from '@/components/branding/ConfindustriaLogo';

import {
  AiditBottomNav,
  type AiditNavItem,
} from '@/components/navigation/AiditBottomNav';

import {
  AiditColors,
} from '@/constants/aidit-theme';

import {
  AuthProvider,
  useAuth,
} from '@/context/AuthContext';


void SplashScreen
  .preventAutoHideAsync()
  .catch(() => {});


SplashScreen.setOptions({
  duration: 320,
  fade: true,
});


const INTRO_VIDEO_SOURCE =
  require('../../assets/aidit-intro.mp4');


const INTRO_FALLBACK_MS =
  8000;


const INTRO_FIRST_FRAME_FALLBACK_MS =
  2500;


const INTRO_VIDEO_FADE_IN_MS =
  260;


const INTRO_END_HOLD_MS =
  90;


const INTRO_EXIT_DURATION_MS =
  650;


function getFrom(
  params: object | undefined,
): AiditNavItem | undefined {
  const raw = (
    params as
      | {
          from?: unknown;
        }
      | undefined
  )?.from;


  const value =
    Array.isArray(
      raw,
    )
      ? raw[0]
      : raw;


  if (
    value === 'how' ||
    value === 'bandi' ||
    value === 'invite'
  ) {
    return value;
  }


  return undefined;
}


function getCurrentNavItem(
  pathname: string,
): AiditNavItem {
  if (
    pathname ===
    '/how-it-works'
  ) {
    return 'how';
  }


  if (
    pathname ===
    '/invite'
  ) {
    return 'invite';
  }


  return 'bandi';
}


type AiditIntroVideoProps = {
  onEnd: () => void;
  onFirstFrameReady: () => void;
};


function AiditIntroVideo({
  onEnd,
  onFirstFrameReady,
}: AiditIntroVideoProps) {
  const finishedRef =
    useRef(false);


  const firstFrameHandledRef =
    useRef(false);


  const player =
    useVideoPlayer(
      INTRO_VIDEO_SOURCE,
      (
        videoPlayer,
      ) => {
        videoPlayer.loop =
          false;

        videoPlayer.muted =
          false;

        videoPlayer.volume =
          1;
      },
    );


  const finishOnce =
    useCallback(() => {
      if (
        finishedRef.current
      ) {
        return;
      }


      finishedRef.current =
        true;


      onEnd();
    }, [
      onEnd,
    ]);


  const handleFirstFrameRender =
    useCallback(() => {
      if (
        firstFrameHandledRef.current
      ) {
        return;
      }


      firstFrameHandledRef.current =
        true;


      player.play();


      onFirstFrameReady();
    }, [
      player,
      onFirstFrameReady,
    ]);


  useEventListener(
    player,
    'playToEnd',
    finishOnce,
  );


  useEffect(() => {
    const fallbackTimer =
      setTimeout(
        finishOnce,
        INTRO_FALLBACK_MS,
      );


    return () => {
      clearTimeout(
        fallbackTimer,
      );
    };
  }, [
    finishOnce,
  ]);


  useEffect(() => {
    const fallbackTimer =
      setTimeout(() => {
        if (
          firstFrameHandledRef.current
        ) {
          return;
        }


        firstFrameHandledRef.current =
          true;


        player.play();


        onFirstFrameReady();
      }, INTRO_FIRST_FRAME_FALLBACK_MS);


    return () => {
      clearTimeout(
        fallbackTimer,
      );
    };
  }, [
    player,
    onFirstFrameReady,
  ]);


  useEffect(() => {
    const subscription =
      AppState.addEventListener(
        'change',
        (
          nextState,
        ) => {
          if (
            finishedRef.current ||
            !firstFrameHandledRef.current
          ) {
            return;
          }


          if (
            nextState ===
            'active'
          ) {
            player.play();
          } else {
            player.pause();
          }
        },
      );


    return () => {
      subscription.remove();
    };
  }, [
    player,
  ]);


  const handleSkip =
    useCallback(() => {
      player.pause();


      finishOnce();
    }, [
      player,
      finishOnce,
    ]);


  return (
    <View
      style={
        styles.introVideoWrapper
      }>


      <VideoView
        player={
          player
        }
        style={
          styles.introVideo
        }
        contentFit="cover"
        nativeControls={
          false
        }
        allowsPictureInPicture={
          false
        }
        allowsVideoFrameAnalysis={
          false
        }
        onFirstFrameRender={
          handleFirstFrameRender
        }
      />


      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Salta introduzione"
        hitSlop={
          12
        }
        onPress={
          handleSkip
        }
        style={({
          pressed,
        }) => [
          styles.skipButton,

          pressed &&
            styles.skipButtonPressed,
        ]}>


        <Text
          style={
            styles.skipButtonText
          }>
          Salta
        </Text>


      </Pressable>


    </View>
  );
}


function RootLayoutContent() {
  const pathname =
    usePathname();


  const {
    user,

    ready:
      authReady,

    profile,

    profileReady,
  } =
    useAuth();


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


  const [
    showIntro,
    setShowIntro,
  ] =
    useState(true);


  const [
    introVideoEnded,
    setIntroVideoEnded,
  ] =
    useState(false);


  const [
    confindustriaLogosReady,
    setConfindustriaLogosReady,
  ] =
    useState(false);


  const transitionStartedRef =
    useRef(false);


  const nativeSplashHiddenRef =
    useRef(false);


  const introOpacity =
    useRef(
      new Animated.Value(
        1,
      ),
    ).current;


  const introVideoOpacity =
    useRef(
      new Animated.Value(
        0,
      ),
    ).current;


  const appOpacity =
    useRef(
      new Animated.Value(
        0.82,
      ),
    ).current;


  const appScale =
    useRef(
      new Animated.Value(
        0.985,
      ),
    ).current;


  const handleConfindustriaLogosReady =
    useCallback(() => {
      setConfindustriaLogosReady(
        true,
      );
    }, []);


  const handleFirstFrameReady =
    useCallback(() => {
      if (
        nativeSplashHiddenRef.current
      ) {
        return;
      }


      nativeSplashHiddenRef.current =
        true;


      Animated.timing(
        introVideoOpacity,
        {
          toValue:
            1,

          duration:
            INTRO_VIDEO_FADE_IN_MS,

          easing:
            Easing.out(
              Easing.cubic,
            ),

          useNativeDriver:
            true,
        },
      ).start();


      void SplashScreen
        .hideAsync()
        .catch(
          () => {},
        );
    }, [
      introVideoOpacity,
    ]);


  const handleIntroVideoEnd =
    useCallback(() => {
      setIntroVideoEnded(
        true,
      );
    }, []);


  useEffect(() => {
    if (
      !showIntro ||
      !introVideoEnded ||
      !confindustriaLogosReady ||
      !authStateReady ||
      transitionStartedRef.current
    ) {
      return;
    }


    transitionStartedRef.current =
      true;


    const transitionTimer =
      setTimeout(() => {
        Animated.parallel([

          Animated.timing(
            introOpacity,
            {
              toValue:
                0,

              duration:
                INTRO_EXIT_DURATION_MS,

              easing:
                Easing.out(
                  Easing.cubic,
                ),

              useNativeDriver:
                true,
            },
          ),


          Animated.timing(
            appOpacity,
            {
              toValue:
                1,

              duration:
                INTRO_EXIT_DURATION_MS,

              easing:
                Easing.out(
                  Easing.cubic,
                ),

              useNativeDriver:
                true,
            },
          ),


          Animated.timing(
            appScale,
            {
              toValue:
                1,

              duration:
                INTRO_EXIT_DURATION_MS,

              easing:
                Easing.out(
                  Easing.cubic,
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
              return;
            }


            setShowIntro(
              false,
            );
          },
        );
      }, INTRO_END_HOLD_MS);


    return () => {
      clearTimeout(
        transitionTimer,
      );
    };
  }, [
    showIntro,
    introVideoEnded,
    confindustriaLogosReady,
    authStateReady,
    introOpacity,
    appOpacity,
    appScale,
  ]);


  return (
    <ConfindustriaLogoProvider
      onReady={
        handleConfindustriaLogosReady
      }>


      <View
        style={
          styles.root
        }>


        <Animated.View
          style={[
            styles.appContent,

            {
              opacity:
                appOpacity,

              transform: [
                {
                  scale:
                    appScale,
                },
              ],
            },
          ]}>


          <Stack
            screenOptions={{
              headerShown:
                false,

              animation:
                'simple_push',

              animationDuration:
                260,

              contentStyle: {
                backgroundColor:
                  AiditColors.background,
              },
            }}>


            {/*
             * Nessuna sessione Firebase.
             *
             * Questa è la prima schermata
             * mostrata dopo il video.
             */}
            <Stack.Protected
              guard={
                !user
              }>


              <Stack.Screen
                name="welcome"
                options={{
                  animation:
                    'fade',
                }}
              />


            </Stack.Protected>


            {/*
             * ACCESS
             *
             * Disponibile:
             *
             * - durante registrazione;
             * - durante login;
             * - per eventuale account
             *   Firebase senza azienda.
             */}
            <Stack.Protected
              guard={
                !hasOrganization
              }>


              <Stack.Screen
                name="access"
                options={{
                  animation:
                    'simple_push',
                }}
              />


            </Stack.Protected>


            {/*
             * AIDIT VERA.
             *
             * Serve:
             *
             * sessione Firebase
             * +
             * organizzazione.
             */}
            <Stack.Protected
              guard={
                hasOrganization
              }>


              <Stack.Screen
                name="index"
                options={({
                  route,
                }) => {
                  const from =
                    getFrom(
                      route.params,
                    );


                  return {
                    animationTypeForReplace:
                      from ===
                      'invite'
                        ? 'pop'
                        : 'push',
                  };
                }}
              />


              <Stack.Screen
                name="how-it-works"
                options={{
                  animationTypeForReplace:
                    'pop',
                }}
              />


              <Stack.Screen
                name="invite"
                options={{
                  animationTypeForReplace:
                    'push',
                }}
              />


            </Stack.Protected>


          </Stack>


          {authStateReady &&
          hasOrganization ? (
            <AiditBottomNav
              current={
                currentNavItem
              }
            />
          ) : null}


        </Animated.View>


        {showIntro ? (
          <Animated.View
            pointerEvents="auto"
            style={[
              styles.introOverlay,

              {
                opacity:
                  introOpacity,
              },
            ]}>


            <Animated.View
              style={[
                styles.introVideoContainer,

                {
                  opacity:
                    introVideoOpacity,
                },
              ]}>


              <AiditIntroVideo
                onEnd={
                  handleIntroVideoEnd
                }
                onFirstFrameReady={
                  handleFirstFrameReady
                }
              />


            </Animated.View>


          </Animated.View>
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
      flex:
        1,

      backgroundColor:
        AiditColors.background,
    },


    appContent: {
      flex:
        1,

      backgroundColor:
        AiditColors.background,
    },


    introOverlay: {
      position:
        'absolute',

      top:
        0,

      right:
        0,

      bottom:
        0,

      left:
        0,

      zIndex:
        1000,

      elevation:
        1000,

      backgroundColor:
        '#000000',
    },


    introVideoContainer: {
      flex:
        1,
    },


    introVideoWrapper: {
      flex:
        1,

      overflow:
        'hidden',
    },


    introVideo: {
      position:
        'absolute',

      top:
        0,

      right:
        0,

      bottom:
        0,

      left:
        0,
    },


    skipButton: {
      position:
        'absolute',

      alignSelf:
        'center',

      bottom:
        38,

      paddingHorizontal:
        16,

      paddingVertical:
        7,

      borderRadius:
        18,

      borderWidth:
        1,

      borderColor:
        'rgba(25, 47, 73, 0.12)',

      backgroundColor:
        'rgba(255, 255, 255, 0.26)',
    },


    skipButtonPressed: {
      opacity:
        0.55,
    },


    skipButtonText: {
      color:
        'rgba(27, 48, 72, 0.58)',

      fontSize:
        12,

      lineHeight:
        16,

      fontWeight:
        '600',

      letterSpacing:
        0.15,
    },
  });