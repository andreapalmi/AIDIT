import * as Clipboard from 'expo-clipboard';

import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';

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

import { SafeAreaView } from 'react-native-safe-area-context';

import Animated, {
  Easing,
  withTiming,
} from 'react-native-reanimated';

import { AiditAgent } from '@/components/aidit/AiditAgent';
import { AiditColors } from '@/constants/aidit-theme';

type TeamUser = {
  id: number;

  name: string;

  email: string;

  status:
    'Attivo';
};

const initialUsers:
  TeamUser[] = [
  {
    id: 1,

    name:
      'Giulia Rinaldi',

    email:
      'giulia@aziendademo.it',

    status:
      'Attivo',
  },

  {
    id: 2,

    name:
      'Marco Bellini',

    email:
      'marco@aziendademo.it',

    status:
      'Attivo',
  },
];

const enterInvite = () => {
  'worklet';

  return {
    initialValues: {
      transform: [
        {
          translateX:
            16,
        },
      ],
    },

    animations: {
      transform: [
        {
          translateX:
            withTiming(
              0,
              {
                duration:
                  210,

                easing:
                  Easing.out(
                    Easing.cubic,
                  ),
              },
            ),
        },
      ],
    },
  };
};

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
    useState<
      TeamUser[]
    >(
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

      'Ora puoi inviarlo al collega che vuoi invitare.',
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
    <View
      style={
        styles.root
      }>
      <Animated.View
        entering={
          enterInvite
        }
        style={
          styles.page
        }>
        <LinearGradient
          colors={[
            '#F5F8FC',
            '#EDF3FA',
          ]}
          style={
            styles.background
          }
        />

        <SafeAreaView
          style={
            styles.safeArea
          }
          edges={[
            'top',
          ]}>
          <ScrollView
            showsVerticalScrollIndicator={
              false
            }
            contentContainerStyle={
              styles.scrollContent
            }>

            {/*
             * INTRO SEMPLICISSIMA
             */}
            <View
              style={
                styles.header
              }>
              <View
                style={
                  styles.robotCircle
                }>
                <AiditAgent
                  size={50}
                />
              </View>

              <Text
                style={
                  styles.title
                }>
                Invita un collega
              </Text>

              <Text
                style={
                  styles.subtitle
                }>
                Copia il link e mandaglielo.
                Non devi fare altro.
              </Text>
            </View>

            {/*
             * TRE PASSI.
             */}
            <View
              style={
                styles.steps
              }>
              <View
                style={
                  styles.step
                }>
                <View
                  style={[
                    styles.stepNumber,

                    styles.stepNumberActive,
                  ]}>
                  <Text
                    style={
                      styles.stepNumberActiveText
                    }>
                    1
                  </Text>
                </View>

                <Text
                  style={
                    styles.stepText
                  }>
                  Copia
                </Text>
              </View>

              <View
                style={
                  styles.stepLine
                }
              />

              <View
                style={
                  styles.step
                }>
                <View
                  style={
                    styles.stepNumber
                  }>
                  <Text
                    style={
                      styles.stepNumberText
                    }>
                    2
                  </Text>
                </View>

                <Text
                  style={
                    styles.stepText
                  }>
                  Invia
                </Text>
              </View>

              <View
                style={
                  styles.stepLine
                }
              />

              <View
                style={
                  styles.step
                }>
                <View
                  style={
                    styles.stepNumber
                  }>
                  <Text
                    style={
                      styles.stepNumberText
                    }>
                    3
                  </Text>
                </View>

                <Text
                  style={
                    styles.stepText
                  }>
                  Fatto
                </Text>
              </View>
            </View>

            {/*
             * UNICA AZIONE PRINCIPALE.
             */}
            <View
              style={
                styles.inviteCard
              }>
              <View
                style={
                  styles.linkPreview
                }>
                <View
                  style={
                    styles.linkIcon
                  }>
                  <SymbolView
                    name={{
                      ios:
                        'link',

                      android:
                        'link',

                      web:
                        'link',
                    }}
                    tintColor={
                      AiditColors.blue
                    }
                    size={18}
                  />
                </View>

                <View
                  style={
                    styles.linkInfo
                  }>
                  <Text
                    style={
                      styles.linkLabel
                    }>
                    LINK PERSONALE
                  </Text>

                  <Text
                    numberOfLines={1}
                    style={
                      styles.linkText
                    }>
                    {inviteLink}
                  </Text>
                </View>
              </View>

              <Pressable
                style={({
                  pressed,
                }) => [
                  styles.copyButton,

                  pressed &&
                    styles.buttonPressed,
                ]}
                onPress={
                  copyLink
                }>
                <LinearGradient
                  colors={[
                    AiditColors.blue,
                    '#176EFF',
                  ]}
                  style={
                    styles.copyGradient
                  }>
                  <SymbolView
                    name={{
                      ios:
                        'doc.on.doc',

                      android:
                        'content_copy',

                      web:
                        'content_copy',
                    }}
                    tintColor="#FFFFFF"
                    size={18}
                  />

                  <Text
                    style={
                      styles.copyText
                    }>
                    Copia link di invito
                  </Text>
                </LinearGradient>
              </Pressable>

              <Text
                style={
                  styles.helpText
                }>
                Il collega apre il link e accede ad AIDIT con la tua azienda.
              </Text>
            </View>

            {/*
             * CODICE COME OPZIONE SECONDARIA.
             */}
            <View
              style={
                styles.codeRow
              }>
              <View>
                <Text
                  style={
                    styles.codeCaption
                  }>
                  In alternativa, usa il codice
                </Text>

                <Text
                  style={
                    styles.code
                  }>
                  {inviteCode}
                </Text>
              </View>

              <Pressable
                style={({
                  pressed,
                }) => [
                  styles.refreshButton,

                  pressed &&
                    styles.buttonPressed,
                ]}
                onPress={() => {
                  setInviteCode(
                    makeCode(),
                  );
                }}>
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
                  size={17}
                />
              </Pressable>
            </View>

            {/*
             * UTENTI
             */}
            <View
              style={
                styles.usersSection
              }>
              <View
                style={
                  styles.usersHeader
                }>
                <Text
                  style={
                    styles.usersTitle
                  }>
                  Chi ha già accesso
                </Text>

                <View
                  style={
                    styles.usersCount
                  }>
                  <Text
                    style={
                      styles.usersCountText
                    }>
                    {users.length}
                  </Text>
                </View>
              </View>

              <View
                style={
                  styles.usersBox
                }>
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

                        index ===
                          users.length -
                            1 &&
                          styles.userRowLast,
                      ]}>
                      <View
                        style={
                          styles.avatar
                        }>
                        <Text
                          style={
                            styles.avatarText
                          }>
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
                          styles.userInfo
                        }>
                        <Text
                          style={
                            styles.userName
                          }>
                          {user.name}
                        </Text>

                        <Text
                          style={
                            styles.userEmail
                          }>
                          {user.email}
                        </Text>
                      </View>

                      <View
                        style={
                          styles.statusDot
                        }
                      />
                    </View>
                  ),
                )}
              </View>
            </View>

            {/*
             * DEMO DISCRETA.
             */}
            <Pressable
              style={({
                pressed,
              }) => [
                styles.demoButton,

                pressed &&
                  styles.buttonPressed,
              ]}
              onPress={
                simulateJoin
              }>
              <Text
                style={
                  styles.demoButtonText
                }>
                Demo · Simula accesso
              </Text>
            </Pressable>

          </ScrollView>
        </SafeAreaView>
      </Animated.View>
    </View>
  );
}

const styles =
  StyleSheet.create({
    root: {
      flex:
        1,

      backgroundColor:
        '#F1F5F9',
    },

    page: {
      flex:
        1,
    },

    background: {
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

    safeArea: {
      flex:
        1,
    },

    scrollContent: {
      paddingHorizontal:
        18,

      paddingTop:
        13,

      paddingBottom:
        126,
    },

    /*
     * INTRO
     */
    header: {
      alignItems:
        'center',

      paddingTop:
        8,

      marginBottom:
        22,
    },

    robotCircle: {
      width:
        72,

      height:
        72,

      alignItems:
        'center',

      justifyContent:
        'center',

      marginBottom:
        12,
    },

    title: {
      color:
        AiditColors.navy,

      fontSize:
        27,

      lineHeight:
        31,

      fontWeight:
        '900',

      letterSpacing:
        -0.8,

      textAlign:
        'center',
    },

    subtitle: {
      marginTop:
        7,

      maxWidth:
        280,

      color:
        '#6F8094',

      fontSize:
        12,

      lineHeight:
        18,

      textAlign:
        'center',
    },

    /*
     * 1 - 2 - 3
     */
    steps: {
      flexDirection:
        'row',

      alignItems:
        'flex-start',

      justifyContent:
        'center',

      marginBottom:
        18,

      paddingHorizontal:
        20,
    },

    step: {
      width:
        52,

      alignItems:
        'center',
    },

    stepNumber: {
      width:
        28,

      height:
        28,

      borderRadius:
        14,

      backgroundColor:
        '#E2E8F0',

      alignItems:
        'center',

      justifyContent:
        'center',
    },

    stepNumberActive: {
      backgroundColor:
        AiditColors.blue,
    },

    stepNumberText: {
      color:
        '#738298',

      fontSize:
        11,

      fontWeight:
        '900',
    },

    stepNumberActiveText: {
      color:
        '#FFFFFF',

      fontSize:
        11,

      fontWeight:
        '900',
    },

    stepText: {
      marginTop:
        5,

      color:
        '#62748A',

      fontSize:
        9,

      fontWeight:
        '800',
    },

    stepLine: {
      flex:
        1,

      height:
        2,

      maxWidth:
        46,

      marginTop:
        13,

      backgroundColor:
        '#D5DEE9',
    },

    /*
     * CARD INVITO:
     * una sola azione evidente.
     */
    inviteCard: {
      padding:
        16,

      borderRadius:
        22,

      backgroundColor:
        '#FFFFFF',

      borderWidth:
        1,

      borderColor:
        '#DBE5F0',

      shadowColor:
        '#23446A',

      shadowOpacity:
        0.07,

      shadowRadius:
        14,

      shadowOffset: {
        width:
          0,

        height:
          7,
      },
    },

    linkPreview: {
      flexDirection:
        'row',

      alignItems:
        'center',

      gap:
        10,

      padding:
        11,

      borderRadius:
        14,

      backgroundColor:
        '#F3F7FC',
    },

    linkIcon: {
      width:
        37,

      height:
        37,

      borderRadius:
        11,

      backgroundColor:
        '#FFFFFF',

      alignItems:
        'center',

      justifyContent:
        'center',
    },

    linkInfo: {
      flex:
        1,

      minWidth:
        0,
    },

    linkLabel: {
      color:
        '#8B9BAD',

      fontSize:
        8,

      fontWeight:
        '900',

      letterSpacing:
        0.8,
    },

    linkText: {
      marginTop:
        3,

      color:
        '#334D6B',

      fontSize:
        10,

      fontWeight:
        '600',
    },

    copyButton: {
      marginTop:
        12,

      overflow:
        'hidden',

      borderRadius:
        14,
    },

    copyGradient: {
      minHeight:
        49,

      flexDirection:
        'row',

      alignItems:
        'center',

      justifyContent:
        'center',

      gap:
        8,
    },

    copyText: {
      color:
        '#FFFFFF',

      fontSize:
        13,

      fontWeight:
        '900',
    },

    helpText: {
      marginTop:
        10,

      color:
        '#8A98A9',

      fontSize:
        9,

      lineHeight:
        14,

      textAlign:
        'center',
    },

    /*
     * CODICE SECONDARIO
     */
    codeRow: {
      marginTop:
        12,

      minHeight:
        59,

      flexDirection:
        'row',

      alignItems:
        'center',

      justifyContent:
        'space-between',

      paddingHorizontal:
        14,

      borderRadius:
        16,

      borderWidth:
        1,

      borderColor:
        '#DEE6EF',

      backgroundColor:
        'rgba(255,255,255,0.60)',
    },

    codeCaption: {
      color:
        '#8594A6',

      fontSize:
        9,
    },

    code: {
      marginTop:
        2,

      color:
        AiditColors.navy,

      fontSize:
        14,

      fontWeight:
        '900',

      letterSpacing:
        1.1,
    },

    refreshButton: {
      width:
        37,

      height:
        37,

      borderRadius:
        11,

      backgroundColor:
        '#E7F0FF',

      alignItems:
        'center',

      justifyContent:
        'center',
    },

    /*
     * UTENTI
     */
    usersSection: {
      marginTop:
        25,
    },

    usersHeader: {
      flexDirection:
        'row',

      alignItems:
        'center',

      justifyContent:
        'space-between',

      marginBottom:
        10,

      paddingHorizontal:
        2,
    },

    usersTitle: {
      color:
        AiditColors.navy,

      fontSize:
        16,

      fontWeight:
        '900',
    },

    usersCount: {
      minWidth:
        26,

      height:
        26,

      borderRadius:
        9,

      paddingHorizontal:
        7,

      backgroundColor:
        AiditColors.navy,

      alignItems:
        'center',

      justifyContent:
        'center',
    },

    usersCountText: {
      color:
        '#FFFFFF',

      fontSize:
        10,

      fontWeight:
        '900',
    },

    usersBox: {
      overflow:
        'hidden',

      borderRadius:
        17,

      backgroundColor:
        '#FFFFFF',

      borderWidth:
        1,

      borderColor:
        '#DEE6EF',
    },

    userRow: {
      minHeight:
        61,

      flexDirection:
        'row',

      alignItems:
        'center',

      gap:
        10,

      paddingHorizontal:
        12,

      paddingVertical:
        9,

      borderBottomWidth:
        1,

      borderBottomColor:
        '#EDF1F5',
    },

    userRowLast: {
      borderBottomWidth:
        0,
    },

    avatar: {
      width:
        36,

      height:
        36,

      borderRadius:
        11,

      backgroundColor:
        '#E8F1FF',

      alignItems:
        'center',

      justifyContent:
        'center',
    },

    avatarText: {
      color:
        AiditColors.blue,

      fontSize:
        11,

      fontWeight:
        '900',
    },

    userInfo: {
      flex:
        1,

      minWidth:
        0,
    },

    userName: {
      color:
        AiditColors.navy,

      fontSize:
        11,

      fontWeight:
        '800',
    },

    userEmail: {
      marginTop:
        2,

      color:
        '#8B99AA',

      fontSize:
        9,
    },

    statusDot: {
      width:
        8,

      height:
        8,

      borderRadius:
        8,

      backgroundColor:
        '#3EB67A',
    },

    demoButton: {
      alignSelf:
        'center',

      marginTop:
        20,

      paddingHorizontal:
        13,

      paddingVertical:
        9,

      borderRadius:
        11,

      backgroundColor:
        '#E3E9F0',
    },

    demoButtonText: {
      color:
        '#748397',

      fontSize:
        9,

      fontWeight:
        '800',
    },

    buttonPressed: {
      transform: [
        {
          scale:
            0.97,
        },
      ],

      opacity:
        0.84,
    },
  });