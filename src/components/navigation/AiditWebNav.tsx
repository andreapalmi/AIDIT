import {
    useRouter,
} from 'expo-router';

import {
    SymbolView,
} from 'expo-symbols';

import {
    Pressable,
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
    AiditBottomNav,
    type AiditNavItem,
} from '@/components/navigation/AiditBottomNav';

import {
    AiditColors,
} from '@/constants/aidit-theme';

import {
    useAuth,
} from '@/context/AuthContext';

import {
    useBandiReviewImmersive,
} from '@/lib/aidit-ui-state';

const DESKTOP_BREAKPOINT =
  980;

type Props = {
  current:
    AiditNavItem;
};

type Destination =
  | 'bandi'
  | 'how'
  | 'invite'
  | 'profile';

const NAV_ITEMS: {
  id:
    Destination;

  label:
    string;

  icon: {
    ios:
      string;

    android:
      string;

    web:
      string;
  };
}[] = [
  {
    id:
      'bandi',

    label:
      'Bandi',

    icon: {
      ios:
        'bookmark.fill',

      android:
        'bookmark',

      web:
        'bookmark',
    },
  },

  {
    id:
      'how',

    label:
      'Come funziona',

    icon: {
      ios:
        'info.circle.fill',

      android:
        'info',

      web:
        'info',
    },
  },

  {
    id:
      'invite',

    label:
      'Invita collega',

    icon: {
      ios:
        'person.badge.plus',

      android:
        'person_add',

      web:
        'person_add',
    },
  },

  {
    id:
      'profile',

    label:
      'Profilo',

    icon: {
      ios:
        'person.crop.circle.fill',

      android:
        'person',

      web:
        'person',
    },
  },
];

export function AiditWebNav({
  current,
}: Props) {
  const router =
    useRouter();

  const {
    width,
  } =
    useWindowDimensions();

  const {
    profile,
  } =
    useAuth();

  const immersive =
    useBandiReviewImmersive();

  /*
   * Su tablet/browser stretti non inventiamo
   * una seconda UI: riutilizziamo la bottom nav
   * già esistente e già testata.
   */
  if (
    width <
    DESKTOP_BREAKPOINT
  ) {
    return (
      <AiditBottomNav
        current={
          current
        }
      />
    );
  }

  /*
   * Durante la review immersiva dei bandi
   * non mostriamo navigazione laterale.
   */
  if (
    immersive
  ) {
    return null;
  }

  function goTo(
    destination:
      Destination,
  ) {
    if (
      destination ===
      current
    ) {
      return;
    }

    if (
      destination ===
      'bandi'
    ) {
      router.replace({
        pathname:
          '/',

        params: {
          from:
            current,
        },
      });

      return;
    }

    if (
      destination ===
      'how'
    ) {
      router.replace(
        '/how-it-works',
      );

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
        '/profile',

      params: {
        from:
          current,
      },
    });
  }

  const accountName =
    profile
      ?.displayName
      ?.trim() ||

    profile
      ?.email
      ?.trim() ||

    'Account AIDIT';

  return (
    <View
      pointerEvents="box-none"
      style={
        styles.wrapper
      }
    >
      <View
        style={
          styles.sidebar
        }
      >
        <View
          style={
            styles.brand
          }
        >
          <AiditAgent
            size={
              48
            }
          />

          <View
            style={
              styles.brandCopy
            }
          >
            <Text
              style={
                styles.aidit
              }
            >
              AIDIT
            </Text>

            <View
              style={
                styles.confindustriaRow
              }
            >
              <ConfindustriaLogo
                tone="aidit"
                style={
                  styles.confindustriaLogo
                }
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

        <View
          style={
            styles.divider
          }
        />

        <View
          style={
            styles.menu
          }
        >
          {NAV_ITEMS.map(
            (
              item,
            ) => {
              const active =
                item.id ===
                current;

              return (
                <Pressable
                  key={
                    item.id
                  }
                  accessibilityRole="button"
                  accessibilityLabel={
                    item.label
                  }
                  onPress={() =>
                    goTo(
                      item.id,
                    )
                  }
                  style={({
                    pressed,
                  }) => [
                    styles.menuItem,

                    active &&
                      styles.menuItemActive,

                    pressed &&
                      styles.pressed,
                  ]}
                >
                  <View
                    style={[
                      styles.iconBox,

                      active &&
                        styles.iconBoxActive,
                    ]}
                  >
                    <SymbolView
                      name={
                        item.icon as any
                      }
                      tintColor={
                        active
                          ? '#FFFFFF'
                          : '#6E87A8'
                      }
                      size={
                        18
                      }
                    />
                  </View>

                  <Text
                    style={[
                      styles.menuLabel,

                      active &&
                        styles.menuLabelActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            },
          )}
        </View>

        <View
          style={
            styles.accountCard
          }
        >
          <View
            style={
              styles.avatar
            }
          >
            <Text
              style={
                styles.avatarText
              }
            >
              {accountName
                .slice(
                  0,
                  1,
                )
                .toUpperCase()}
            </Text>
          </View>

          <View
            style={
              styles.accountCopy
            }
          >
            <Text
              numberOfLines={
                1
              }
              style={
                styles.accountName
              }
            >
              {accountName}
            </Text>

            <Text
              style={
                styles.accountCaption
              }
            >
              Account AIDIT
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles =
  StyleSheet.create({
    wrapper: {
      position:
        'absolute',

      top:
        0,

      bottom:
        0,

      left:
        0,

      width:
        252,

      zIndex:
        120,
    },

    sidebar: {
      flex:
        1,

      margin:
        18,

      padding:
        16,

      borderRadius:
        28,

      backgroundColor:
        '#071B37',

      borderWidth:
        1,

      borderColor:
        'rgba(137,190,255,0.16)',

      shadowColor:
        '#071B37',

      shadowOpacity:
        0.2,

      shadowRadius:
        24,

      shadowOffset: {
        width:
          0,

        height:
          10,
      },
    },

    brand: {
      flexDirection:
        'row',

      alignItems:
        'center',

      gap:
        10,

      paddingHorizontal:
        4,

      paddingVertical:
        5,
    },

    brandCopy: {
      flex:
        1,

      minWidth:
        0,
    },

    aidit: {
      color:
        '#FFFFFF',

      fontSize:
        19,

      lineHeight:
        22,

      fontWeight:
        '900',

      letterSpacing:
        0.8,
    },

    confindustriaRow: {
      marginTop:
        4,

      flexDirection:
        'row',

      alignItems:
        'center',

      gap:
        5,
    },

    confindustriaLogo: {
      width:
        18,

      height:
        18,
    },

    confindustriaText: {
      color:
        '#9AB8DE',

      fontSize:
        6.8,

      lineHeight:
        8,

      fontWeight:
        '900',

      letterSpacing:
        0.85,
    },

    divider: {
      height:
        1,

      marginTop:
        17,

      marginBottom:
        14,

      backgroundColor:
        'rgba(255,255,255,0.08)',
    },

    menu: {
      gap:
        7,
    },

    menuItem: {
      minHeight:
        52,

      flexDirection:
        'row',

      alignItems:
        'center',

      gap:
        11,

      paddingHorizontal:
        10,

      borderRadius:
        17,

      borderWidth:
        1,

      borderColor:
        'transparent',
    },

    menuItemActive: {
      backgroundColor:
        '#FFFFFF',

      borderColor:
        'rgba(13,99,243,0.10)',
    },

    iconBox: {
      width:
        31,

      height:
        31,

      alignItems:
        'center',

      justifyContent:
        'center',

      borderRadius:
        10,

      backgroundColor:
        'rgba(255,255,255,0.06)',
    },

    iconBoxActive: {
      backgroundColor:
        AiditColors.blue,
    },

    menuLabel: {
      color:
        '#DDE9F8',

      fontSize:
        12,

      lineHeight:
        16,

      fontWeight:
        '800',
    },

    menuLabelActive: {
      color:
        AiditColors.navy,
    },

    pressed: {
      opacity:
        0.76,
    },

    accountCard: {
      marginTop:
        'auto',

      minHeight:
        62,

      flexDirection:
        'row',

      alignItems:
        'center',

      gap:
        10,

      padding:
        9,

      borderRadius:
        18,

      backgroundColor:
        'rgba(255,255,255,0.06)',

      borderWidth:
        1,

      borderColor:
        'rgba(255,255,255,0.07)',
    },

    avatar: {
      width:
        36,

      height:
        36,

      alignItems:
        'center',

      justifyContent:
        'center',

      borderRadius:
        12,

      backgroundColor:
        AiditColors.blue,
    },

    avatarText: {
      color:
        '#FFFFFF',

      fontSize:
        14,

      fontWeight:
        '900',
    },

    accountCopy: {
      flex:
        1,

      minWidth:
        0,
    },

    accountName: {
      color:
        '#FFFFFF',

      fontSize:
        10.5,

      lineHeight:
        14,

      fontWeight:
        '800',
    },

    accountCaption: {
      marginTop:
        2,

      color:
        '#8FA8C9',

      fontSize:
        8,

      lineHeight:
        10,

      fontWeight:
        '700',
    },
  });