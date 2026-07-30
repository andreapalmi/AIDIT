import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';

import Animated, {
    Easing,
    FadeInDown,
} from 'react-native-reanimated';

import {
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AiditColors } from '@/constants/aidit-theme';
import {
    useAiditIntroFinished,
    useBandiReviewImmersive,
} from '@/lib/aidit-ui-state';


export type AiditNavItem =
  | 'how'
  | 'invite'
  | 'bandi'
  | 'profile';


type Props = {
  current: AiditNavItem;
};


export function AiditBottomNav({
  current,
}: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bandiReviewImmersive = useBandiReviewImmersive();
  const introFinished = useAiditIntroFinished();

  if (bandiReviewImmersive || !introFinished) {
    return null;
  }

  function goTo(
    destination: 'invite' | 'bandi' | 'profile',
  ) {
    if (destination === current) {
      return;
    }

    if (destination === 'invite') {
      router.replace({
        pathname: '/invite',
        params: {
          from: current,
        },
      });

      return;
    }

    if (destination === 'profile') {
      router.replace({
        pathname: '/profile',
        params: {
          from: current,
        },
      });

      return;
    }

    router.replace({
      pathname: '/',
      params: {
        from: current,
      },
    });
  }

  const inviteActive = current === 'invite';
  const bandiActive = current === 'bandi';
  const profileActive = current === 'profile';

  return (
    <Animated.View
      entering={
        FadeInDown
          .duration(440)
          .delay(520)
          .easing(
            Easing.bezier(
              0.22,
              1,
              0.36,
              1,
            ),
          )
      }
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          bottom: Math.max(insets.bottom - 8, 7),
        },
      ]}>
      <View style={styles.nav}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Invita un collega"
          onPress={() => {
            goTo('invite');
          }}
          style={({ pressed }) => [
            styles.item,
            styles.sideItem,
            inviteActive && styles.activeItem,
            pressed && styles.pressed,
          ]}>
          <SymbolView
            name={{
              ios: 'person.badge.plus',
              android: 'person_add',
              web: 'person_add',
            }}
            tintColor={
              inviteActive
                ? AiditColors.blue
                : '#FFFFFF'
            }
            size={18}
          />

          <Text
            numberOfLines={2}
            style={[
              styles.sideLabel,
              inviteActive && styles.activeLabel,
            ]}>
            Invita collega
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Bandi"
          onPress={() => {
            goTo('bandi');
          }}
          style={({ pressed }) => [
            styles.item,
            styles.bandiItem,
            !bandiActive && styles.bandiInactive,
            bandiActive && styles.activeItem,
            pressed && styles.pressed,
          ]}>
          <SymbolView
            name={{
              ios: bandiActive
                ? 'bookmark.fill'
                : 'bookmark',
              android: 'bookmark',
              web: 'bookmark',
            }}
            tintColor={
              bandiActive
                ? AiditColors.blue
                : '#FFFFFF'
            }
            size={20}
          />

          <Text
            style={[
              styles.bandiLabel,
              bandiActive && styles.activeLabel,
            ]}>
            Bandi
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Profilo"
          onPress={() => {
            goTo('profile');
          }}
          style={({ pressed }) => [
            styles.item,
            styles.sideItem,
            profileActive && styles.activeItem,
            pressed && styles.pressed,
          ]}>
          <SymbolView
            name={{
              ios: profileActive
                ? 'person.crop.circle.fill'
                : 'person.crop.circle',
              android: 'person',
              web: 'person',
            }}
            tintColor={
              profileActive
                ? AiditColors.blue
                : '#FFFFFF'
            }
            size={19}
          />

          <Text
            style={[
              styles.sideLabel,
              profileActive && styles.activeLabel,
            ]}>
            Profilo
          </Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}


const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 22,
    right: 22,
    zIndex: 100,
    elevation: 100,
  },

  nav: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 3,
    padding: 4,
    borderRadius: 20,
    backgroundColor: '#071B37',
    borderWidth: 1,
    borderColor: 'rgba(137,190,255,0.16)',
    shadowColor: '#071B37',
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: {
      width: 0,
      height: 7,
    },
    elevation: 8,
  },

  item: {
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'transparent',
  },

  sideItem: {
    flex: 1,
  },

  bandiItem: {
    flex: 1.35,
  },

  bandiInactive: {
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderColor: 'rgba(255,255,255,0.04)',
  },

  activeItem: {
    backgroundColor: '#FFFFFF',
    borderColor: 'rgba(13,99,243,0.10)',
    shadowColor: '#1B4375',
    shadowOpacity: 0.08,
    shadowRadius: 7,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    elevation: 2,
  },

  sideLabel: {
    maxWidth: 74,
    color: '#FFFFFF',
    fontSize: 8.5,
    lineHeight: 10,
    fontWeight: '800',
    textAlign: 'center',
  },

  bandiLabel: {
    color: '#FFFFFF',
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '900',
  },

  activeLabel: {
    color: AiditColors.blue,
  },

  pressed: {
    opacity: 0.72,
    transform: [
      {
        scale: 0.985,
      },
    ],
  },
});