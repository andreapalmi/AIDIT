import { useEffect } from 'react';

import {
    StyleSheet,
    View,
    useWindowDimensions,
} from 'react-native';

import Animated, {
    Easing,
    cancelAnimation,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';

import {
    useSafeAreaInsets,
} from 'react-native-safe-area-context';

import {
    ConfindustriaLogo,
} from '@/components/branding/ConfindustriaLogo';

type Props = {
  variant?: 'home' | 'invite';
};

type FloatingLogoProps = {
  index: number;
  left: number;
  top: number;
};

const LOGO_SIZE = 64;
const CELL_SIZE = 88;
const ROW_STEP = 86;

const BOTTOM_CLEAR_ZONE = 150;
const MAX_MOTION = 21;

const REAL_MAX_X_MOTION = 25;
const REAL_MAX_Y_MOTION = 24;

const BOTTOM_NAV_HEIGHT = 72;
const BOTTOM_NAV_MARGIN = 10;

export function ConfindustriaWatermark({
  variant = 'home',
}: Props) {
  const {
    width,
    height,
  } =
    useWindowDimensions();

  const insets =
    useSafeAreaInsets();

  const topClearZone =
    variant === 'home'
      ? 245
      : 165;

  const oldBottomLimit =
    height -
    BOTTOM_CLEAR_ZONE;

  const centerX =
    width / 2;

  const logos:
    React.ReactNode[] = [];

  let logoIndex =
    0;

  function pushRow(
    rowKey: string,
    top: number,
    isEvenRow: boolean,
  ) {
    for (
      let slot = -5;
      slot <= 5;
      slot += 1
    ) {
      const offsetX =
        isEvenRow
          ? slot *
            CELL_SIZE *
            2
          : (
              slot * 2 +
              1
            ) *
            CELL_SIZE;

      const left =
        centerX +
        offsetX -
        LOGO_SIZE / 2;

      if (
        left <
          -LOGO_SIZE -
            REAL_MAX_X_MOTION ||
        left >
          width +
            REAL_MAX_X_MOTION
      ) {
        continue;
      }

      logos.push(
        <FloatingLogo
          key={`${rowKey}-${slot}`}
          index={
            logoIndex
          }
          left={
            left
          }
          top={
            top
          }
        />,
      );

      logoIndex +=
        1;
    }
  }

  const firstCoreRowTop =
    topClearZone +
    MAX_MOTION;

  const topExtraRowTop =
    firstCoreRowTop -
    ROW_STEP;

  const protectedTop =
    variant === 'home'
      ? insets.top +
        95
      : insets.top +
        118;

  if (
    topExtraRowTop -
      REAL_MAX_Y_MOTION >=
    protectedTop
  ) {
    pushRow(
      'extra-top',
      topExtraRowTop,
      false,
    );
  }

  let row =
    0;

  let lastCoreRowTop:
    | number
    | null = null;

  while (true) {
    const top =
      firstCoreRowTop +
      row *
        ROW_STEP;

    if (
      top +
        LOGO_SIZE +
        MAX_MOTION >
      oldBottomLimit
    ) {
      break;
    }

    pushRow(
      `core-${row}`,
      top,
      row % 2 === 0,
    );

    lastCoreRowTop =
      top;

    row +=
      1;
  }

  const bottomNavTop =
    height -
    Math.max(
      insets.bottom,
      BOTTOM_NAV_MARGIN,
    ) -
    BOTTOM_NAV_HEIGHT;

  const lowestSafeTop =
    bottomNavTop -
    10 -
    REAL_MAX_Y_MOTION -
    LOGO_SIZE;

  if (
    lastCoreRowTop !==
      null &&
    lowestSafeTop >
      lastCoreRowTop +
        28
  ) {
    pushRow(
      'extra-bottom',
      lowestSafeTop,
      row % 2 === 0,
    );
  }

  return (
    <View
      pointerEvents="none"
      style={
        styles.layer
      }>
      {logos}
    </View>
  );
}

function FloatingLogo({
  index,
  left,
  top,
}: FloatingLogoProps) {
  const radiusX =
    seededRange(
      index,
      1,
      14,
      20,
    );

  const radiusY =
    seededRange(
      index,
      2,
      13,
      19,
    );

  const secondaryX =
    seededRange(
      index,
      3,
      2.5,
      5,
    );

  const secondaryY =
    seededRange(
      index,
      4,
      2.5,
      5,
    );

  const phaseA =
    seededRange(
      index,
      5,
      0,
      Math.PI * 2,
    );

  const phaseB =
    seededRange(
      index,
      6,
      0,
      Math.PI * 2,
    );

  const phaseC =
    seededRange(
      index,
      7,
      0,
      Math.PI * 2,
    );

  const duration =
    seededRange(
      index,
      8,
      7600,
      11200,
    );

  const progress =
    useSharedValue(
      0,
    );

  useEffect(() => {
    progress.value =
      withRepeat(
        withTiming(
          1,
          {
            duration,
            easing:
              Easing.linear,
          },
        ),
        -1,
        false,
      );

    return () => {
      cancelAnimation(
        progress,
      );
    };
  }, [
    progress,
    duration,
  ]);

  const animatedStyle =
    useAnimatedStyle(
      () => {
        const theta =
          progress.value *
          Math.PI *
          2;

        const x =
          Math.sin(
            theta +
              phaseA,
          ) *
            radiusX +
          Math.sin(
            theta * 2 +
              phaseB,
          ) *
            secondaryX;

        const y =
          Math.cos(
            theta +
              phaseB,
          ) *
            radiusY +
          Math.cos(
            theta * 3 +
              phaseC,
          ) *
            secondaryY;

        const scale =
          1 +
          Math.sin(
            theta +
              phaseC,
          ) *
            0.014;

        return {
          transform: [
            {
              translateX:
                x,
            },
            {
              translateY:
                y,
            },
            {
              scale,
            },
          ],
        };
      },
    );

  return (
    <Animated.View
      style={[
        styles.logoPosition,

        {
          left,
          top,
        },

        animatedStyle,
      ]}>

      <ConfindustriaLogo
        tone="standard"
        style={
          styles.logo
        }
      />

    </Animated.View>
  );
}

function seededUnit(
  index: number,
  salt: number,
) {
  const value =
    Math.sin(
      (
        index + 1
      ) *
        12.9898 +
        salt *
          78.233,
    ) *
    43758.5453;

  return (
    value -
    Math.floor(
      value,
    )
  );
}

function seededRange(
  index: number,
  salt: number,
  min: number,
  max: number,
) {
  return (
    min +
    seededUnit(
      index,
      salt,
    ) *
      (
        max -
        min
      )
  );
}

const styles =
  StyleSheet.create({
    layer: {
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

      overflow:
        'hidden',
    },

    logoPosition: {
      position:
        'absolute',

      width:
        LOGO_SIZE,

      height:
        LOGO_SIZE,
    },

    logo: {
      width:
        LOGO_SIZE,

      height:
        LOGO_SIZE,

      /*
       * Prima: 0.23
       *
       * Ridotto di circa il 28%.
       * Rimane riconoscibile, ma diventa
       * realmente una texture di fondo.
       */
      opacity:
        0.165,
    },
  });