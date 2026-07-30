import * as Clipboard from 'expo-clipboard';

import {
  LinearGradient,
} from 'expo-linear-gradient';

import {
  SymbolView,
} from 'expo-symbols';

import {
  useMemo,
  useState,
} from 'react';

import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import Animated, {
  Easing,
  FadeInDown,
  FadeInLeft,
} from 'react-native-reanimated';

import {
  SafeAreaView,
} from 'react-native-safe-area-context';

import {
  AiditSecondaryHeader,
} from '@/components/navigation/AiditSecondaryHeader';

import {
  AiditColors,
} from '@/constants/aidit-theme';


type TeamUser = {
  id: number;
  name: string;
  email: string;
  status: 'Attivo';
};


const initialUsers: TeamUser[] = [
  {
    id: 1,
    name: 'Giulia Rinaldi',
    email: 'giulia@aziendademo.it',
    status: 'Attivo',
  },
  {
    id: 2,
    name: 'Marco Bellini',
    email: 'marco@aziendademo.it',
    status: 'Attivo',
  },
];


const entranceEasing =
  Easing.bezier(
    0.22,
    1,
    0.36,
    1,
  );


function makeCode() {
  const chars =
    'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  let output =
    'AID-';

  for (
    let index = 0;
    index < 6;
    index += 1
  ) {
    output +=
      chars[
        Math.floor(
          Math.random() *
            chars.length,
        )
      ];
  }

  return output;
}


export default function InviteScreen() {
  const [
    inviteCode,
    setInviteCode,
  ] =
    useState(
      'AID-7XK9Q2',
    );

  const [
    users,
    setUsers,
  ] =
    useState<TeamUser[]>(
      initialUsers,
    );

  const inviteLink =
    useMemo(
      () =>
        `https://aidit.app/invite/${inviteCode}`,
      [
        inviteCode,
      ],
    );

  async function copyLink() {
    await Clipboard.setStringAsync(
      inviteLink,
    );

    Alert.alert(
      'Link copiato',
      'Ora puoi inviarlo al collega.',
    );
  }

  function simulateJoin() {
    const next =
      users.length +
      1;

    setUsers(
      (
        current,
      ) => [
        ...current,
        {
          id:
            Date.now(),
          name:
            `Nuovo Utente ${next}`,
          email:
            `utente${next}@aziendademo.it`,
          status:
            'Attivo',
        },
      ],
    );
  }

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[
          '#EAF3FE',
          '#F5F9FE',
          '#FBFCFE',
        ]}
        locations={[
          0,
          0.46,
          1,
        ]}
        start={{
          x: 0,
          y: 0.45,
        }}
        end={{
          x: 1,
          y: 0.45,
        }}
        style={
          StyleSheet.absoluteFill
        }
      />

      <View
        pointerEvents="none"
        style={
          styles.leftAmbient
        }
      />

      <SafeAreaView
        style={
          styles.safeArea
        }
        edges={[
          'top',
        ]}
      >
        <ScrollView
          showsVerticalScrollIndicator={
            false
          }
          contentContainerStyle={
            styles.content
          }
        >
          <Animated.View
            entering={
              FadeInLeft
                .duration(
                  430,
                )
                .delay(
                  35,
                )
                .easing(
                  entranceEasing,
                )
            }
          >
            <AiditSecondaryHeader
              current="invite"
              title="Invita colleghi"
              description="Condividi AIDIT con chi lavora sui bandi della tua azienda."
            />
          </Animated.View>

          <Animated.View
            entering={
              FadeInDown
                .duration(
                  470,
                )
                .delay(
                  120,
                )
                .easing(
                  entranceEasing,
                )
            }
            style={
              styles.inviteCard
            }
          >
            <View
              style={
                styles.inviteTop
              }
            >
              <View
                style={
                  styles.inviteIcon
                }
              >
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
                    AiditColors.blue
                  }
                  size={
                    19
                  }
                />
              </View>

              <View
                style={
                  styles.inviteTopText
                }
              >
                <Text
                  style={
                    styles.eyebrow
                  }
                >
                  ACCESSO AZIENDA
                </Text>

                <Text
                  style={
                    styles.inviteTitle
                  }
                >
                  Un link, stesso AIDIT.
                </Text>

                <Text
                  style={
                    styles.inviteText
                  }
                >
                  Il collega entra nella stessa azienda e ritrova la stessa configurazione.
                </Text>
              </View>
            </View>

            <View
              style={
                styles.linkBox
              }
            >
              <View
                style={
                  styles.linkIcon
                }
              >
                <SymbolView
                  name={{
                    ios:
                      'link',
                    android:
                      'link',
                    web:
                      'link',
                  }}
                  tintColor="#6B84A0"
                  size={
                    13
                  }
                />
              </View>

              <Text
                numberOfLines={
                  1
                }
                style={
                  styles.linkText
                }
              >
                {inviteLink}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={
                copyLink
              }
              style={({
                pressed,
              }) => [
                styles.copyButton,
                pressed &&
                  styles.pressed,
              ]}
            >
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
                  styles.copyButtonGradient
                }
              >
                <SymbolView
                  name={{
                    ios:
                      'doc.on.doc.fill',
                    android:
                      'content_copy',
                    web:
                      'content_copy',
                  }}
                  tintColor="#FFFFFF"
                  size={
                    14
                  }
                />

                <Text
                  style={
                    styles.copyButtonText
                  }
                >
                  Copia link
                </Text>
              </LinearGradient>
            </Pressable>

            <View
              style={
                styles.codeRow
              }
            >
              <View
                style={
                  styles.codeBody
                }
              >
                <Text
                  style={
                    styles.codeLabel
                  }
                >
                  CODICE INVITO
                </Text>

                <Text
                  style={
                    styles.code
                  }
                >
                  {inviteCode}
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Genera nuovo codice"
                onPress={() => {
                  setInviteCode(
                    makeCode(),
                  );
                }}
                style={({
                  pressed,
                }) => [
                  styles.refreshButton,
                  pressed &&
                    styles.pressed,
                ]}
              >
                <SymbolView
                  name={{
                    ios:
                      'arrow.clockwise',
                    android:
                      'refresh',
                    web:
                      'refresh',
                  }}
                  tintColor={
                    AiditColors.blue
                  }
                  size={
                    14
                  }
                />
              </Pressable>
            </View>
          </Animated.View>

          <Animated.View
            entering={
              FadeInDown
                .duration(
                  470,
                )
                .delay(
                  235,
                )
                .easing(
                  entranceEasing,
                )
            }
            style={
              styles.peopleSection
            }
          >
            <View
              style={
                styles.peopleHeader
              }
            >
              <View>
                <Text
                  style={
                    styles.peopleKicker
                  }
                >
                  ACCESSI
                </Text>

                <Text
                  style={
                    styles.peopleTitle
                  }
                >
                  Colleghi con accesso
                </Text>
              </View>

              <View
                style={
                  styles.countBadge
                }
              >
                <Text
                  style={
                    styles.countText
                  }
                >
                  {users.length}
                </Text>
              </View>
            </View>

            <View
              style={
                styles.peopleCard
              }
            >
              {users.map(
                (
                  user,
                  index,
                ) => (
                  <View
                    key={
                      user.id
                    }
                    style={[
                      styles.userRow,
                      index !==
                        users.length -
                          1 &&
                        styles.userBorder,
                    ]}
                  >
                    <View
                      style={
                        styles.userInitials
                      }
                    >
                      <Text
                        style={
                          styles.userInitialsText
                        }
                      >
                        {user.name
                          .split(
                            ' ',
                          )
                          .map(
                            (
                              part,
                            ) =>
                              part[0],
                          )
                          .join(
                            '',
                          )
                          .slice(
                            0,
                            2,
                          )}
                      </Text>
                    </View>

                    <View
                      style={
                        styles.userBody
                      }
                    >
                      <Text
                        style={
                          styles.userName
                        }
                      >
                        {user.name}
                      </Text>

                      <Text
                        style={
                          styles.userEmail
                        }
                      >
                        {user.email}
                      </Text>
                    </View>

                    <View
                      style={
                        styles.activeStatus
                      }
                    >
                      <View
                        style={
                          styles.activeDot
                        }
                      />
                    </View>
                  </View>
                ),
              )}
            </View>
          </Animated.View>

          {__DEV__ ? (
            <Animated.View
              entering={
                FadeInDown
                  .duration(
                    440,
                  )
                  .delay(
                    335,
                  )
                  .easing(
                    entranceEasing,
                  )
              }
            >
              <Pressable
                onPress={
                  simulateJoin
                }
                style={({
                  pressed,
                }) => [
                  styles.demoButton,
                  pressed &&
                    styles.pressed,
                ]}
              >
                <Text
                  style={
                    styles.demoButtonText
                  }
                >
                  Demo · simula un nuovo accesso
                </Text>
              </Pressable>
            </Animated.View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}


const styles =
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor:
        AiditColors.background,
    },

    safeArea: {
      flex: 1,
    },

    leftAmbient: {
      position: 'absolute',
      left: -120,
      top: 95,
      width: 260,
      height: 360,
      borderRadius: 140,
      backgroundColor:
        'rgba(75,144,241,0.055)',
    },

    content: {
      paddingHorizontal: 18,
      paddingTop: 13,
      paddingBottom: 126,
    },

    inviteCard: {
      overflow: 'hidden',
      padding: 16,
      borderRadius: 22,
      backgroundColor:
        'rgba(255,255,255,0.76)',
      borderWidth: 1,
      borderColor:
        'rgba(103,145,193,0.17)',
      shadowColor:
        '#275785',
      shadowOpacity: 0.055,
      shadowRadius: 18,
      shadowOffset: {
        width: 0,
        height: 7,
      },
      elevation: 2,
    },

    inviteTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
    },

    inviteIcon: {
      width: 42,
      height: 42,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
      borderRadius: 14,
      backgroundColor:
        '#E7F1FF',
      borderWidth: 1,
      borderColor:
        'rgba(13,99,243,0.10)',
    },

    inviteTopText: {
      flex: 1,
      minWidth: 0,
      paddingTop: 1,
    },

    eyebrow: {
      marginBottom: 4,
      color: '#6D84A0',
      fontSize: 7.2,
      lineHeight: 9,
      fontWeight: '900',
      letterSpacing: 1.1,
    },

    inviteTitle: {
      color:
        AiditColors.navy,
      fontSize: 19,
      lineHeight: 23,
      fontWeight: '900',
      letterSpacing: -0.45,
    },

    inviteText: {
      maxWidth: 285,
      marginTop: 5,
      color: '#6B8097',
      fontSize: 10.5,
      lineHeight: 15.5,
      fontWeight: '600',
    },

    linkBox: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 17,
      paddingHorizontal: 12,
      borderRadius: 14,
      backgroundColor:
        'rgba(233,241,250,0.86)',
      borderWidth: 1,
      borderColor:
        'rgba(111,144,182,0.14)',
    },

    linkIcon: {
      width: 25,
      height: 25,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      borderRadius: 9,
      backgroundColor:
        'rgba(255,255,255,0.74)',
    },

    linkText: {
      flex: 1,
      minWidth: 0,
      color: '#54708F',
      fontSize: 9.5,
      lineHeight: 13,
      fontWeight: '700',
    },

    copyButton: {
      overflow: 'hidden',
      marginTop: 9,
      borderRadius: 14,
      shadowColor:
        AiditColors.blue,
      shadowOpacity: 0.12,
      shadowRadius: 12,
      shadowOffset: {
        width: 0,
        height: 5,
      },
      elevation: 3,
    },

    copyButtonGradient: {
      minHeight: 47,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      borderRadius: 14,
    },

    copyButtonText: {
      color: '#FFFFFF',
      fontSize: 10.5,
      lineHeight: 13,
      fontWeight: '900',
    },

    codeRow: {
      minHeight: 54,
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 12,
      paddingTop: 11,
      borderTopWidth:
        StyleSheet.hairlineWidth,
      borderTopColor:
        'rgba(107,140,179,0.20)',
    },

    codeBody: {
      flex: 1,
    },

    codeLabel: {
      color: '#8798AA',
      fontSize: 6.8,
      lineHeight: 9,
      fontWeight: '900',
      letterSpacing: 1.05,
    },

    code: {
      marginTop: 3,
      color: '#405E7D',
      fontSize: 13,
      lineHeight: 17,
      fontWeight: '900',
      letterSpacing: 0.8,
    },

    refreshButton: {
      width: 35,
      height: 35,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 12,
      backgroundColor:
        '#EAF2FF',
      borderWidth: 1,
      borderColor:
        'rgba(13,99,243,0.09)',
    },

    peopleSection: {
      marginTop: 20,
    },

    peopleHeader: {
      minHeight: 35,
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent:
        'space-between',
      marginBottom: 8,
      paddingHorizontal: 2,
    },

    peopleKicker: {
      marginBottom: 2,
      color: '#8293A6',
      fontSize: 6.8,
      lineHeight: 9,
      fontWeight: '900',
      letterSpacing: 1.05,
    },

    peopleTitle: {
      color: '#3B5673',
      fontSize: 12,
      lineHeight: 15,
      fontWeight: '900',
    },

    countBadge: {
      minWidth: 29,
      height: 24,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 8,
      borderRadius: 9,
      backgroundColor:
        'rgba(224,235,247,0.85)',
    },

    countText: {
      color: '#59718B',
      fontSize: 8,
      lineHeight: 10,
      fontWeight: '900',
    },

    peopleCard: {
      overflow: 'hidden',
      borderRadius: 18,
      backgroundColor:
        'rgba(246,249,253,0.82)',
      borderWidth: 1,
      borderColor:
        'rgba(104,137,174,0.13)',
    },

    userRow: {
      minHeight: 62,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 13,
    },

    userBorder: {
      borderBottomWidth:
        StyleSheet.hairlineWidth,
      borderBottomColor:
        'rgba(112,143,177,0.15)',
    },

    userInitials: {
      width: 35,
      height: 35,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
      borderRadius: 12,
      backgroundColor:
        '#E6EEF7',
    },

    userInitialsText: {
      color: '#57708B',
      fontSize: 9.5,
      lineHeight: 12,
      fontWeight: '900',
    },

    userBody: {
      flex: 1,
      minWidth: 0,
    },

    userName: {
      color: '#344B64',
      fontSize: 11,
      lineHeight: 14,
      fontWeight: '800',
    },

    userEmail: {
      marginTop: 2,
      color: '#8493A4',
      fontSize: 8.5,
      lineHeight: 11,
    },

    activeStatus: {
      width: 22,
      height: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },

    activeDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor:
        '#4DC78F',
      shadowColor:
        '#4DC78F',
      shadowOpacity: 0.22,
      shadowRadius: 4,
    },

    demoButton: {
      alignSelf: 'center',
      marginTop: 14,
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 9,
      backgroundColor:
        'rgba(224,232,241,0.72)',
    },

    demoButtonText: {
      color: '#8090A1',
      fontSize: 7.5,
      lineHeight: 10,
      fontWeight: '700',
    },

    pressed: {
      opacity: 0.64,
      transform: [
        {
          scale: 0.987,
        },
      ],
    },
  });