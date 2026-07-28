import {
    createContext,
    useContext,
    useEffect,
    type ReactNode,
} from 'react';

import {
    Image,
    useImage,
} from 'expo-image';

import {
    StyleSheet,
    View,
    type StyleProp,
    type ViewStyle,
} from 'react-native';

import {
    AiditColors,
} from '@/constants/aidit-theme';

const LOGO_SOURCE = require(
  '../../../assets/confindustria-logo-transparent.png',
);

const STANDARD_TINT =
  '#0868F7';

const EXPIRED_TINT =
  '#7B8794';

const DECODE_SIZE =
  256;

type LoadedLogo =
  ReturnType<
    typeof useImage
  >;

type LogoContextValue = {
  standard:
    LoadedLogo;

  aidit:
    LoadedLogo;

  expired:
    LoadedLogo;
};

const LogoContext =
  createContext<
    LogoContextValue | null
  >(
    null,
  );

type ProviderProps = {
  children:
    ReactNode;

  onReady?:
    () => void;
};

export function ConfindustriaLogoProvider({
  children,
  onReady,
}: ProviderProps) {
  const standard =
    useImage(
      LOGO_SOURCE,
      {
        maxWidth:
          DECODE_SIZE,

        maxHeight:
          DECODE_SIZE,

        tintColor:
          STANDARD_TINT,
      },
    );

  const aidit =
    useImage(
      LOGO_SOURCE,
      {
        maxWidth:
          DECODE_SIZE,

        maxHeight:
          DECODE_SIZE,

        tintColor:
          AiditColors.blue,
      },
    );

  const expired =
    useImage(
      LOGO_SOURCE,
      {
        maxWidth:
          DECODE_SIZE,

        maxHeight:
          DECODE_SIZE,

        tintColor:
          EXPIRED_TINT,
      },
    );

  useEffect(() => {
    if (
      standard &&
      aidit &&
      expired
    ) {
      onReady?.();
    }
  }, [
    standard,
    aidit,
    expired,
    onReady,
  ]);

  return (
    <LogoContext.Provider
      value={{
        standard,
        aidit,
        expired,
      }}>
      {children}
    </LogoContext.Provider>
  );
}

type LogoProps = {
  tone?:
    | 'standard'
    | 'aidit'
    | 'expired';

  style?:
    StyleProp<ViewStyle>;

  accessibilityLabel?:
    string;
};

export function ConfindustriaLogo({
  tone = 'standard',
  style,
  accessibilityLabel = 'Confindustria',
}: LogoProps) {
  const logos =
    useContext(
      LogoContext,
    );

  const loadedLogo =
    tone === 'aidit'
      ? logos?.aidit
      : tone === 'expired'
        ? logos?.expired
        : logos?.standard;

  if (
    !loadedLogo
  ) {
    return (
      <View
        style={[
          styles.frame,
          style,
        ]}
      />
    );
  }

  return (
    <View
      style={[
        styles.frame,
        style,
      ]}>
      <Image
        source={
          loadedLogo
        }
        style={
          styles.image
        }
        contentFit="fill"
        contentPosition="center"
        transition={0}
        accessible
        accessibilityLabel={
          accessibilityLabel
        }
      />
    </View>
  );
}

const styles =
  StyleSheet.create({
    frame: {
      alignItems:
        'center',

      justifyContent:
        'center',

      overflow:
        'hidden',
    },

    image: {
      height:
        '100%',

      aspectRatio:
        1,

      flexShrink:
        0,
    },
  });