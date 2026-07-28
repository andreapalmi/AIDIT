import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';

import {
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import {
    useSafeAreaInsets,
} from 'react-native-safe-area-context';

import {
    AiditColors,
} from '@/constants/aidit-theme';

export type AiditNavItem =
  | 'how'
  | 'bandi'
  | 'invite';

type Props = {
  current:
    AiditNavItem;
};

export function AiditBottomNav({
  current,
}: Props) {
  const router =
    useRouter();

  const insets =
    useSafeAreaInsets();

  function goTo(
    destination:
      AiditNavItem,
  ) {
    if (
      destination ===
      current
    ) {
      return;
    }

    if (
      destination ===
      'how'
    ) {
      router.replace({
        pathname:
          '/how-it-works',

        params: {
          from:
            current,
        },
      });

      return;
    }

    if (
      destination ===
      'invite'
    ) {
      router.replace({
        pathname:
          '/invite',

        params: {
          from:
            current,
        },
      });

      return;
    }

    router.replace({
      pathname:
        '/',

      params: {
        from:
          current,
      },
    });
  }

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,

        {
          bottom:
            Math.max(
              insets.bottom - 8,
              7,
            ),
        },
      ]}>

      <View
        style={
          styles.nav
        }>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Come funziona"
          style={({
            pressed,
          }) => [
            styles.item,
            styles.sideItem,

            current ===
              'how' &&
              styles.activeItem,

            pressed &&
              styles.pressed,
          ]}
          onPress={() => {
            goTo(
              'how',
            );
          }}>

          <SymbolView
            name={{
              ios:
                'questionmark.circle',

              android:
                'help',

              web:
                'help',
            }}
            tintColor={
              current ===
              'how'
                ? AiditColors.blue
                : '#FFFFFF'
            }
            size={18}
          />

          <Text
            numberOfLines={1}
            style={[
              styles.sideLabel,

              current ===
                'how' &&
                styles.activeText,
            ]}>
            Come funziona
          </Text>

        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Bandi"
          style={({
            pressed,
          }) => [
            styles.item,
            styles.bandiItem,

            current ===
              'bandi' &&
              styles.activeItem,

            pressed &&
              styles.pressed,
          ]}
          onPress={() => {
            goTo(
              'bandi',
            );
          }}>

          <SymbolView
            name={{
              ios:
                current ===
                'bandi'
                  ? 'bookmark.fill'
                  : 'bookmark',

              android:
                'bookmark',

              web:
                'bookmark',
            }}
            tintColor={
              current ===
              'bandi'
                ? AiditColors.blue
                : '#FFFFFF'
            }
            size={20}
          />

          <Text
            style={[
              styles.bandiLabel,

              current ===
                'bandi' &&
                styles.activeText,
            ]}>
            Bandi
          </Text>

        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Invita utente"
          style={({
            pressed,
          }) => [
            styles.item,
            styles.sideItem,

            current ===
              'invite' &&
              styles.activeItem,

            pressed &&
              styles.pressed,
          ]}
          onPress={() => {
            goTo(
              'invite',
            );
          }}>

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
              current ===
              'invite'
                ? AiditColors.blue
                : '#FFFFFF'
            }
            size={18}
          />

          <Text
            numberOfLines={1}
            style={[
              styles.sideLabel,

              current ===
                'invite' &&
                styles.activeText,
            ]}>
            Invita utente
          </Text>

        </Pressable>

      </View>

    </View>
  );
}

const styles =
  StyleSheet.create({
    wrapper: {
      position:
        'absolute',

      left:
        22,

      right:
        22,

      zIndex:
        100,

      elevation:
        100,
    },

    nav: {
      height:
        64,

      flexDirection:
        'row',

      alignItems:
        'stretch',

      padding:
        4,

      borderRadius:
        20,

      backgroundColor:
        '#071B37',

      borderWidth:
        1,

      borderColor:
        'rgba(137,190,255,0.16)',

      shadowColor:
        '#071B37',

      shadowOpacity:
        0.20,

      shadowRadius:
        16,

      shadowOffset: {
        width:
          0,

        height:
          7,
      },

      elevation:
        8,
    },

    item: {
      minWidth:
        0,

      flexDirection:
        'column',

      alignItems:
        'center',

      justifyContent:
        'center',

      gap:
        2,

      borderRadius:
        16,

      borderWidth:
        1,

      borderColor:
        'transparent',

      backgroundColor:
        'transparent',
    },

    sideItem: {
      flex:
        0.78,
    },

    bandiItem: {
      flex:
        1.5,
    },

    activeItem: {
      backgroundColor:
        '#FFFFFF',

      borderColor:
        'rgba(13,99,243,0.08)',

      shadowColor:
        '#23466F',

      shadowOpacity:
        0.07,

      shadowRadius:
        7,

      shadowOffset: {
        width:
          0,

        height:
          2,
      },

      elevation:
        2,
    },

    sideLabel: {
      color:
        '#FFFFFF',

      fontSize:
        8,

      lineHeight:
        10,

      fontWeight:
        '700',

      textAlign:
        'center',
    },

    bandiLabel: {
      color:
        '#FFFFFF',

      fontSize:
        10,

      lineHeight:
        12,

      fontWeight:
        '800',

      textAlign:
        'center',
    },

    activeText: {
      color:
        AiditColors.blue,

      fontWeight:
        '900',
    },

    pressed: {
      opacity:
        0.68,

      transform: [
        {
          scale:
            0.975,
        },
      ],
    },
  });