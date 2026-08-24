import {
    useEffect,
    useLayoutEffect,
} from 'react';

import {
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from 'react-native';

import {
    AiditAgent,
} from '@/components/aidit/AiditAgent';

import {
    ConfindustriaLogo,
} from '@/components/branding/ConfindustriaLogo';

import {
    setAiditWebBandiSurfaceReady,
} from '@/lib/aidit-web-surface-state';

import {
    CONFINDUSTRIA_BLUE,
} from './bandi-utils';

const useClientLayoutEffect =
  typeof window === 'undefined'
    ? useEffect
    : useLayoutEffect;

export function HomeHeader({
  unreadCount: _unreadCount,
  onNotifications: _onNotifications,
}: {
  unreadCount: number;

  onNotifications:
    () => void;
}) {
  const {
    width,
  } =
    useWindowDimensions();

  const desktop =
    width >= 980;

  /*
   * La Home vera è montata.
   *
   * RootLayout può finalmente togliere
   * il cover iniziale.
   */
  useClientLayoutEffect(
    () => {
      setAiditWebBandiSurfaceReady(
        true,
      );
    },
    [],
  );

  return (
    <View
      style={[
        styles.header,

        desktop &&
          styles.headerDesktop,
      ]}
    >
      <View
        style={
          styles.brand
        }
      >
        <View
          style={
            styles.agentWrap
          }
        >
          <AiditAgent
            size={
              desktop
                ? 48
                : 44
            }
          />
        </View>

        <View
          style={
            styles.brandCopy
          }
        >
          <Text
            style={[
              styles.brandName,

              desktop &&
                styles.brandNameDesktop,
            ]}
          >
            AIDIT
          </Text>

          <View
            style={
              styles.confindustriaSignature
            }
          >
            <ConfindustriaLogo
              tone="aidit"
              style={[
                styles.confindustriaLogo,

                desktop &&
                  styles.confindustriaLogoDesktop,
              ]}
            />

            <Text
              style={
                styles.confindustriaText
              }
            >
              CONFINDUSTRIA
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles =
  StyleSheet.create({
    header: {
      minHeight: 66,

      flexDirection: 'row',

      alignItems: 'center',

      justifyContent:
        'space-between',

      paddingHorizontal: 18,

      paddingTop: 8,
    },

    headerDesktop: {
      minHeight: 82,

      paddingHorizontal: 32,

      paddingTop: 14,
    },

    brand: {
      flex: 1,

      flexDirection: 'row',

      alignItems: 'center',
    },

    agentWrap: {
      alignItems: 'center',

      justifyContent: 'center',
    },

    brandCopy: {
      marginLeft: 9,
    },

    brandName: {
      color:
        CONFINDUSTRIA_BLUE,

      fontSize: 12,
      lineHeight: 14,

      fontWeight: '900',

      letterSpacing: 0.8,
    },

    brandNameDesktop: {
      fontSize: 15,

      lineHeight: 18,
    },

    confindustriaSignature: {
      flexDirection: 'row',

      alignItems: 'center',

      marginTop: 2,
    },

    confindustriaLogo: {
      width: 13,
      height: 13,

      marginRight: 4,
    },

    confindustriaLogoDesktop: {
      width: 15,
      height: 15,
    },

    confindustriaText: {
      color: '#5876A5',

      fontSize: 6.6,
      lineHeight: 8,

      fontWeight: '900',

      letterSpacing: 1.05,
    },
  });