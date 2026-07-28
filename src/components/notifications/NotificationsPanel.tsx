import {
    useEffect,
    useRef,
    useState,
} from 'react';

import {
    Animated,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import {
    SymbolView,
} from 'expo-symbols';

import {
    useSafeAreaInsets,
} from 'react-native-safe-area-context';

import {
    AiditColors,
} from '@/constants/aidit-theme';

import {
    AiditNotification,
    AiditNotificationDestination,
} from '@/data/demo-notifications';

type Props = {
  visible: boolean;

  notifications:
    AiditNotification[];

  onClose: () => void;

  onMarkRead: (
    notificationId: string,
  ) => void;

  onMarkAllRead:
    () => void;

  onAction: (
    notificationId: string,

    destination:
      AiditNotificationDestination,
  ) => void;
};

function formatNotificationDate(
  value: string,
) {
  return new Intl.DateTimeFormat(
    'it-IT',

    {
      day:
        '2-digit',

      month:
        'short',

      year:
        'numeric',

      hour:
        '2-digit',

      minute:
        '2-digit',
    },
  ).format(
    new Date(
      value,
    ),
  );
}

export function NotificationsPanel({
  visible,

  notifications,

  onClose,

  onMarkRead,

  onMarkAllRead,

  onAction,
}: Props) {
  const insets =
    useSafeAreaInsets();

  const [
    mounted,

    setMounted,
  ] =
    useState(
      visible,
    );

  const translateX =
    useRef(
      new Animated.Value(
        460,
      ),
    ).current;

  const panelScale =
    useRef(
      new Animated.Value(
        0.985,
      ),
    ).current;

  const backdropOpacity =
    useRef(
      new Animated.Value(
        0,
      ),
    ).current;

  const contentOpacity =
    useRef(
      new Animated.Value(
        0,
      ),
    ).current;

  useEffect(() => {
    let frame:
      | number
      | undefined;

    if (visible) {
      setMounted(
        true,
      );

      translateX.setValue(
        460,
      );

      panelScale.setValue(
        0.985,
      );

      backdropOpacity.setValue(
        0,
      );

      contentOpacity.setValue(
        0,
      );

      frame =
        requestAnimationFrame(
          () => {
            Animated.parallel([
              Animated.spring(
                translateX,

                {
                  toValue: 0,

                  stiffness: 255,

                  damping: 27,

                  mass: 0.88,

                  useNativeDriver:
                    true,
                },
              ),

              Animated.spring(
                panelScale,

                {
                  toValue: 1,

                  stiffness: 230,

                  damping: 26,

                  mass: 0.9,

                  useNativeDriver:
                    true,
                },
              ),

              Animated.timing(
                backdropOpacity,

                {
                  toValue: 1,

                  duration: 260,

                  useNativeDriver:
                    true,
                },
              ),

              Animated.timing(
                contentOpacity,

                {
                  toValue: 1,

                  duration: 250,

                  delay: 70,

                  useNativeDriver:
                    true,
                },
              ),
            ]).start();
          },
        );
    } else if (
      mounted
    ) {
      Animated.parallel([
        Animated.timing(
          translateX,

          {
            toValue: 460,

            duration: 220,

            useNativeDriver:
              true,
          },
        ),

        Animated.timing(
          panelScale,

          {
            toValue:
              0.99,

            duration: 220,

            useNativeDriver:
              true,
          },
        ),

        Animated.timing(
          backdropOpacity,

          {
            toValue: 0,

            duration: 190,

            useNativeDriver:
              true,
          },
        ),

        Animated.timing(
          contentOpacity,

          {
            toValue: 0,

            duration: 130,

            useNativeDriver:
              true,
          },
        ),
      ]).start(
        ({
          finished,
        }) => {
          if (
            finished
          ) {
            setMounted(
              false,
            );
          }
        },
      );
    }

    return () => {
      if (
        frame !==
        undefined
      ) {
        cancelAnimationFrame(
          frame,
        );
      }
    };
  }, [
    visible,
    mounted,
    translateX,
    panelScale,
    backdropOpacity,
    contentOpacity,
  ]);

  if (
    !mounted
  ) {
    return null;
  }

  const unreadCount =
    notifications.filter(
      (
        notification,
      ) =>
        !notification.read,
    ).length;

  return (
    <Modal
      visible={
        mounted
      }

      transparent

      animationType="none"

      presentationStyle="overFullScreen"

      onRequestClose={
        onClose
      }>

      <View
        style={
          styles.modalRoot
        }>

        <Animated.View
          style={[
            styles.backdrop,

            {
              opacity:
                backdropOpacity,
            },
          ]}>

          <Pressable
            style={
              StyleSheet.absoluteFill
            }

            onPress={
              onClose
            }
          />

        </Animated.View>

        <Animated.View
          style={[
            styles.panel,

            {
              paddingTop:
                Math.max(
                  insets.top +
                    12,

                  24,
                ),

              paddingBottom:
                Math.max(
                  insets.bottom +
                    8,

                  18,
                ),

              transform: [
                {
                  translateX,
                },

                {
                  scale:
                    panelScale,
                },
              ],
            },
          ]}>

          <Animated.View
            style={[
              styles.content,

              {
                opacity:
                  contentOpacity,
              },
            ]}>

            <View
              style={
                styles.header
              }>

              <View>
                <Text
                  style={
                    styles.title
                  }>
                  Notifiche
                </Text>

                <Text
                  style={
                    styles.subtitle
                  }>
                  {unreadCount >
                  0
                    ? `${unreadCount} da leggere`
                    : 'Tutto letto'}
                </Text>
              </View>

              <Pressable
                style={({
                  pressed,
                }) => [
                  styles.closeButton,

                  pressed &&
                    styles.pressed,
                ]}

                onPress={
                  onClose
                }>

                <Text
                  style={
                    styles.closeText
                  }>
                  ×
                </Text>

              </Pressable>

            </View>

            {unreadCount >
              0 && (
              <Pressable
                style={({
                  pressed,
                }) => [
                  styles.markAllButton,

                  pressed &&
                    styles.pressed,
                ]}

                onPress={
                  onMarkAllRead
                }>

                <SymbolView
                  name={{
                    ios:
                      'checkmark.circle',

                    android:
                      'done_all',

                    web:
                      'done_all',
                  }}

                  tintColor={
                    AiditColors.blue
                  }

                  size={15}
                />

                <Text
                  style={
                    styles.markAllText
                  }>
                  Segna tutte come lette
                </Text>

              </Pressable>
            )}

            <ScrollView
              showsVerticalScrollIndicator={
                false
              }

              contentContainerStyle={
                styles.list
              }>

              {notifications.length ===
              0 ? (
                <View
                  style={
                    styles.empty
                  }>

                  <SymbolView
                    name={{
                      ios:
                        'bell.slash',

                      android:
                        'notifications_off',

                      web:
                        'notifications_off',
                    }}

                    tintColor="#9AABBF"

                    size={28}
                  />

                  <Text
                    style={
                      styles.emptyTitle
                    }>
                    Nessuna notifica
                  </Text>

                  <Text
                    style={
                      styles.emptyText
                    }>
                    Quando AIDIT troverà qualcosa di rilevante, apparirà qui.
                  </Text>

                </View>
              ) : (
                notifications.map(
                  (
                    notification,
                  ) => (
                    <Pressable
                      key={
                        notification.id
                      }

                      style={({
                        pressed,
                      }) => [
                        styles.notification,

                        !notification.read &&
                          styles.notificationUnread,

                        pressed &&
                          styles.notificationPressed,
                      ]}

                      onPress={() => {
                        onMarkRead(
                          notification.id,
                        );
                      }}>

                      <View
                        style={
                          styles.notificationTop
                        }>

                        <View
                          style={[
                            styles.iconBox,

                            notification.type ===
                              'system' &&
                              styles.systemIconBox,
                          ]}>

                          <SymbolView
                            name={
                              notification.type ===
                              'bando'
                                ? {
                                    ios:
                                      'sparkles',

                                    android:
                                      'auto_awesome',

                                    web:
                                      'auto_awesome',
                                  }
                                : {
                                    ios:
                                      'gearshape',

                                    android:
                                      'settings',

                                    web:
                                      'settings',
                                  }
                            }

                            tintColor={
                              notification.type ===
                              'bando'
                                ? AiditColors.blue
                                : '#68798F'
                            }

                            size={18}
                          />

                        </View>

                        <View
                          style={
                            styles.notificationBody
                          }>

                          <View
                            style={
                              styles.notificationTitleRow
                            }>

                            <Text
                              style={
                                styles.notificationTitle
                              }>
                              {
                                notification.title
                              }
                            </Text>

                            {!notification.read && (
                              <View
                                style={
                                  styles.unreadDot
                                }
                              />
                            )}

                          </View>

                          <Text
                            style={
                              styles.notificationMessage
                            }>
                            {
                              notification.message
                            }
                          </Text>

                          <View
                            style={
                              styles.dateRow
                            }>

                            <SymbolView
                              name={{
                                ios:
                                  'clock',

                                android:
                                  'schedule',

                                web:
                                  'schedule',
                              }}

                              tintColor="#98A4B4"

                              size={11}
                            />

                            <Text
                              style={
                                styles.notificationDate
                              }>
                              {formatNotificationDate(
                                notification.createdAt,
                              )}
                            </Text>

                          </View>

                        </View>

                      </View>

                      {notification.action && (
                        <Pressable
                          style={({
                            pressed,
                          }) => [
                            styles.actionButton,

                            pressed &&
                              styles.actionButtonPressed,
                          ]}

                          onPress={() => {
                            onAction(
                              notification.id,

                              notification.action!
                                .destination,
                            );
                          }}>

                          <Text
                            style={
                              styles.actionText
                            }>
                            {
                              notification.action
                                .label
                            }
                          </Text>

                          <SymbolView
                            name={{
                              ios:
                                'arrow.right',

                              android:
                                'arrow_forward',

                              web:
                                'arrow_forward',
                            }}

                            tintColor={
                              AiditColors.blue
                            }

                            size={13}
                          />

                        </Pressable>
                      )}

                    </Pressable>
                  ),
                )
              )}

            </ScrollView>

          </Animated.View>

        </Animated.View>

      </View>

    </Modal>
  );
}

const styles =
  StyleSheet.create({
    modalRoot: {
      flex: 1,

      alignItems:
        'flex-end',
    },

    backdrop: {
      position:
        'absolute',

      top: 0,

      right: 0,

      bottom: 0,

      left: 0,

      backgroundColor:
        'rgba(5,16,34,0.30)',
    },

    panel: {
      width:
        '88%',

      maxWidth:
        410,

      height:
        '100%',

      backgroundColor:
        '#F7F9FC',

      paddingHorizontal:
        14,

      shadowColor:
        '#0F274B',

      shadowOpacity:
        0.18,

      shadowRadius:
        24,

      shadowOffset: {
        width: -10,

        height: 0,
      },

      elevation: 14,
    },

    content: {
      flex: 1,
    },

    header: {
      flexDirection:
        'row',

      alignItems:
        'center',

      justifyContent:
        'space-between',

      paddingHorizontal:
        4,

      paddingBottom:
        14,
    },

    title: {
      color:
        AiditColors.navy,

      fontSize: 25,

      fontWeight:
        '900',

      letterSpacing:
        -0.5,
    },

    subtitle: {
      color:
        AiditColors.muted,

      fontSize: 11,

      marginTop: 3,
    },

    closeButton: {
      width: 36,

      height: 36,

      borderRadius:
        12,

      backgroundColor:
        '#FFFFFF',

      alignItems:
        'center',

      justifyContent:
        'center',

      borderWidth: 1,

      borderColor:
        AiditColors.line,
    },

    closeText: {
      color:
        '#5F6E81',

      fontSize: 24,

      lineHeight: 26,
    },

    markAllButton: {
      marginHorizontal:
        4,

      marginBottom: 10,

      alignSelf:
        'flex-start',

      flexDirection:
        'row',

      alignItems:
        'center',

      gap: 6,

      backgroundColor:
        '#EAF2FF',

      borderRadius: 11,

      paddingHorizontal:
        10,

      paddingVertical:
        8,
    },

    markAllText: {
      color:
        AiditColors.blue,

      fontSize: 11,

      fontWeight:
        '800',
    },

    list: {
      paddingBottom:
        20,

      gap: 10,
    },

    notification: {
      backgroundColor:
        '#FFFFFF',

      borderRadius: 18,

      padding: 14,

      borderWidth: 1,

      borderColor:
        AiditColors.line,

      shadowColor:
        '#0F2C52',

      shadowOpacity:
        0.035,

      shadowRadius: 10,

      shadowOffset: {
        width: 0,

        height: 5,
      },
    },

    notificationUnread: {
      borderColor:
        '#C8DCFF',

      backgroundColor:
        '#FCFDFF',
    },

    notificationPressed: {
      transform: [
        {
          scale: 0.985,
        },
      ],

      opacity: 0.88,
    },

    notificationTop: {
      flexDirection:
        'row',

      gap: 11,
    },

    iconBox: {
      width: 38,

      height: 38,

      borderRadius:
        12,

      backgroundColor:
        '#EAF2FF',

      alignItems:
        'center',

      justifyContent:
        'center',

      flexShrink: 0,
    },

    systemIconBox: {
      backgroundColor:
        '#F0F3F7',
    },

    notificationBody: {
      flex: 1,

      minWidth: 0,
    },

    notificationTitleRow: {
      flexDirection:
        'row',

      alignItems:
        'center',

      gap: 6,
    },

    notificationTitle: {
      flex: 1,

      color:
        AiditColors.navy,

      fontSize: 12,

      fontWeight:
        '800',

      lineHeight: 16,
    },

    unreadDot: {
      width: 7,

      height: 7,

      borderRadius:
        7,

      backgroundColor:
        AiditColors.blue,
    },

    notificationMessage: {
      marginTop: 4,

      color:
        '#607086',

      fontSize: 11,

      lineHeight: 16,
    },

    dateRow: {
      flexDirection:
        'row',

      alignItems:
        'center',

      gap: 4,

      marginTop: 7,
    },

    notificationDate: {
      color:
        '#98A4B4',

      fontSize: 9,
    },

    actionButton: {
      alignSelf:
        'flex-start',

      flexDirection:
        'row',

      alignItems:
        'center',

      gap: 5,

      marginTop: 11,

      backgroundColor:
        '#EEF4FF',

      borderRadius:
        10,

      paddingHorizontal:
        10,

      paddingVertical:
        8,
    },

    actionButtonPressed: {
      transform: [
        {
          scale: 0.96,
        },
      ],

      backgroundColor:
        '#DFEBFF',
    },

    actionText: {
      color:
        AiditColors.blue,

      fontSize: 10,

      fontWeight:
        '800',
    },

    empty: {
      paddingVertical:
        60,

      paddingHorizontal:
        30,

      alignItems:
        'center',
    },

    emptyTitle: {
      color:
        AiditColors.navy,

      fontSize: 15,

      fontWeight:
        '800',

      marginTop: 12,
    },

    emptyText: {
      color:
        AiditColors.muted,

      fontSize: 11,

      lineHeight: 17,

      textAlign:
        'center',

      marginTop: 5,
    },

    pressed: {
      transform: [
        {
          scale: 0.96,
        },
      ],

      opacity: 0.82,
    },
  });