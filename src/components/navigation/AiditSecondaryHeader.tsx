import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';

import {
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import {
    AiditColors,
} from '@/constants/aidit-theme';


type SecondaryPage =
  | 'invite'
  | 'profile'
  | 'how';


type Props = {
  current: SecondaryPage;
  title: string;
  description?: string;
  backTo?: 'bandi' | 'profile';
};


function getSectionMeta(
  current: SecondaryPage,
) {
  if (current === 'invite') {
    return {
      label: 'COLLEGHI',
      icon: 'person.2.fill',
    };
  }

  if (current === 'profile') {
    return {
      label: 'PROFILO',
      icon: 'person.crop.circle.fill',
    };
  }

  return {
    label: 'GUIDA',
    icon: 'questionmark.circle.fill',
  };
}


export function AiditSecondaryHeader({
  current,
  title,
  description,
  backTo = 'bandi',
}: Props) {
  const router = useRouter();

  const isInvite =
    current === 'invite';

  const isProfile =
    current === 'profile';

  const sectionMeta =
    getSectionMeta(current);

  function goBack() {
    if (backTo === 'profile') {
      router.replace({
        pathname: '/profile',
        params: {
          from: 'how',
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

  const backButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        backTo === 'profile'
          ? 'Torna al profilo'
          : 'Torna ai bandi'
      }
      onPress={goBack}
      style={({ pressed }) => [
        styles.backButton,
        pressed && styles.pressed,
      ]}
    >
      {!isInvite ? (
        <SymbolView
          name={{
            ios: 'chevron.left',
            android: 'chevron_left',
            web: 'chevron_left',
          }}
          tintColor={AiditColors.blue}
          size={12}
        />
      ) : null}

      <Text style={styles.backText}>
        {backTo === 'profile'
          ? 'Profilo'
          : 'Bandi'}
      </Text>

      {isInvite ? (
        <SymbolView
          name={{
            ios: 'chevron.right',
            android: 'chevron_right',
            web: 'chevron_right',
          }}
          tintColor={AiditColors.blue}
          size={12}
        />
      ) : null}
    </Pressable>
  );

  const sectionBadge = (
    <View style={styles.sectionBadge}>
      <SymbolView
        name={{
          ios: sectionMeta.icon,
          android:
            current === 'invite'
              ? 'group'
              : current === 'profile'
                ? 'person'
                : 'help',
          web:
            current === 'invite'
              ? 'group'
              : current === 'profile'
                ? 'person'
                : 'help',
        } as any}
        tintColor="#6D84A0"
        size={11}
      />

      <Text style={styles.sectionBadgeText}>
        {sectionMeta.label}
      </Text>
    </View>
  );

  return (
    <View style={styles.root}>
      <View style={styles.topRow}>
        {isInvite ? (
          <>
            {sectionBadge}
            {backButton}
          </>
        ) : (
          <>
            {backButton}
            {sectionBadge}
          </>
        )}
      </View>

      <View
        style={[
          styles.directionRail,
          isInvite
            ? styles.directionRailLeft
            : isProfile
              ? styles.directionRailRight
              : styles.directionRailCenter,
        ]}
      >
        <View style={styles.directionRailActive} />
      </View>

      <Text style={styles.title}>
        {title}
      </Text>

      {description ? (
        <Text style={styles.description}>
          {description}
        </Text>
      ) : null}
    </View>
  );
}


const styles = StyleSheet.create({
  root: {
    marginBottom: 20,
  },

  topRow: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  backButton: {
    minHeight: 31,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.58)',
    borderWidth: 1,
    borderColor: 'rgba(90,123,162,0.13)',
  },

  backText: {
    color: AiditColors.blue,
    fontSize: 9.5,
    lineHeight: 12,
    fontWeight: '900',
  },

  sectionBadge: {
    minHeight: 29,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    borderRadius: 10,
    backgroundColor: 'rgba(232,240,249,0.76)',
    borderWidth: 1,
    borderColor: 'rgba(107,137,172,0.10)',
  },

  sectionBadgeText: {
    color: '#6D8198',
    fontSize: 7.4,
    lineHeight: 10,
    fontWeight: '900',
    letterSpacing: 1.05,
  },

  directionRail: {
    width: 60,
    height: 3,
    marginTop: 13,
    marginBottom: 12,
    overflow: 'hidden',
    borderRadius: 99,
    backgroundColor: 'rgba(78,112,150,0.10)',
  },

  directionRailLeft: {
    alignSelf: 'flex-start',
  },

  directionRailRight: {
    alignSelf: 'flex-end',
  },

  directionRailCenter: {
    alignSelf: 'center',
  },

  directionRailActive: {
    width: 29,
    height: 3,
    borderRadius: 99,
    backgroundColor: AiditColors.blue,
  },

  title: {
    maxWidth: 330,
    color: AiditColors.navy,
    fontSize: 26,
    lineHeight: 30,
    fontWeight: '900',
    letterSpacing: -0.78,
  },

  description: {
    maxWidth: 325,
    marginTop: 5,
    color: '#6D8198',
    fontSize: 10.5,
    lineHeight: 15.5,
    fontWeight: '600',
  },

  pressed: {
    opacity: 0.62,
    transform: [
      {
        scale: 0.98,
      },
    ],
  },
});