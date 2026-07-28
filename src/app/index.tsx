import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  LinearGradient,
} from 'expo-linear-gradient';

import {
  SymbolView,
} from 'expo-symbols';

import {
  SafeAreaView,
} from 'react-native-safe-area-context';

import Animated, {
  Easing,
  FadeInDown,
  FadeOutUp,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import {
  AiditAgent,
} from '@/components/aidit/AiditAgent';

import {
  ConfindustriaLogo,
} from '@/components/branding/ConfindustriaLogo';

import {
  ConfindustriaWatermark,
} from '@/components/branding/ConfindustriaWatermark';

import {
  NotificationsPanel,
} from '@/components/notifications/NotificationsPanel';

import {
  AiditColors,
} from '@/constants/aidit-theme';

import {
  Bando,
  initialBandi,
  simulatedBandi,
} from '@/data/demo-bandi';

import {
  AiditNotification,
  AiditNotificationDestination,
  initialNotifications,
} from '@/data/demo-notifications';

type Tab =
  | 'active'
  | 'expired';

type SortMode =
  | 'relevance'
  | 'deadline'
  | 'newest';

export default function BandiScreen() {
  const listRef =
    useRef<
      FlatList<Bando>
    >(
      null,
    );

  const headerHeightRef =
    useRef(
      0,
    );

  const toastTimerRef =
    useRef<
      ReturnType<
        typeof setTimeout
      > | null
    >(
      null,
    );

  const [
    bandi,
    setBandi,
  ] =
    useState(
      initialBandi,
    );

  const [
    tab,
    setTab,
  ] =
    useState<Tab>(
      'active',
    );

  const [
    sort,
    setSort,
  ] =
    useState<SortMode>(
      'relevance',
    );

  const [
    selected,
    setSelected,
  ] =
    useState<
      Bando | null
    >(
      null,
    );

  const [
    focusedBandoId,
    setFocusedBandoId,
  ] =
    useState<
      number | null
    >(
      null,
    );

  const [
    pendingBandoId,
    setPendingBandoId,
  ] =
    useState<
      number | null
    >(
      null,
    );

  const [
    savedIds,
    setSavedIds,
  ] =
    useState<
      Set<number>
    >(
      new Set(),
    );

  const [
    notifications,
    setNotifications,
  ] =
    useState<
      AiditNotification[]
    >(
      initialNotifications,
    );

  const [
    notificationsOpen,
    setNotificationsOpen,
  ] =
    useState(
      false,
    );

  const [
    simIndex,
    setSimIndex,
  ] =
    useState(
      0,
    );

  const [
    toast,
    setToast,
  ] =
    useState(
      false,
    );

  const [
    toastKey,
    setToastKey,
  ] =
    useState(
      0,
    );

  const [
    listAnimationKey,
    setListAnimationKey,
  ] =
    useState(
      0,
    );

  const sortScale =
    useSharedValue(
      1,
    );

  const sortRotation =
    useSharedValue(
      0,
    );

  useEffect(() => {
    return () => {
      if (
        toastTimerRef.current
      ) {
        clearTimeout(
          toastTimerRef.current,
        );
      }
    };
  }, []);

  const sortAnimatedStyle =
    useAnimatedStyle(
      () => ({
        transform: [
          {
            scale:
              sortScale.value,
          },
        ],
      }),
    );

  const sortIconStyle =
    useAnimatedStyle(
      () => ({
        transform: [
          {
            rotateZ:
              `${sortRotation.value}deg`,
          },
        ],
      }),
    );

  const unreadCount =
    notifications.filter(
      (
        notification,
      ) =>
        !notification.read,
    ).length;

  const items =
    useMemo(() => {
      const filtered =
        bandi.filter(
          (
            bando,
          ) =>
            bando.status ===
            tab,
        );

      if (
        sort ===
        'deadline'
      ) {
        return [
          ...filtered,
        ].sort(
          (
            a,
            b,
          ) =>
            a.deadlineValue.localeCompare(
              b.deadlineValue,
            ),
        );
      }

      if (
        sort ===
        'newest'
      ) {
        return [
          ...filtered,
        ].sort(
          (
            a,
            b,
          ) =>
            b.id -
            a.id,
        );
      }

      return filtered;
    }, [
      bandi,
      sort,
      tab,
    ]);

  useEffect(() => {
    if (
      pendingBandoId ===
      null
    ) {
      return;
    }

    const targetBando =
      bandi.find(
        (
          bando,
        ) =>
          bando.id ===
          pendingBandoId,
      );

    if (
      !targetBando ||
      targetBando.status !==
        tab
    ) {
      return;
    }

    const targetIndex =
      items.findIndex(
        (
          bando,
        ) =>
          bando.id ===
          pendingBandoId,
      );

    if (
      targetIndex <
      0
    ) {
      return;
    }

    let openTimer:
      | ReturnType<
          typeof setTimeout
        >
      | undefined;

    const scrollTimer =
      setTimeout(() => {
        listRef.current
          ?.scrollToIndex({
            index:
              targetIndex,

            animated:
              true,

            viewPosition:
              0.12,

            viewOffset:
              10,
          });

        openTimer =
          setTimeout(() => {
            setSelected(
              targetBando,
            );

            setPendingBandoId(
              null,
            );
          }, 480);
      }, 170);

    return () => {
      clearTimeout(
        scrollTimer,
      );

      if (
        openTimer
      ) {
        clearTimeout(
          openTimer,
        );
      }
    };
  }, [
    pendingBandoId,
    tab,
    bandi,
    items,
  ]);

  function replayCardEntrance() {
    setListAnimationKey(
      (
        current,
      ) =>
        current + 1,
    );
  }

  function changeTab(
    nextTab: Tab,
  ) {
    if (
      nextTab ===
      tab
    ) {
      return;
    }

    setFocusedBandoId(
      null,
    );

    setSelected(
      null,
    );

    replayCardEntrance();

    setTab(
      nextTab,
    );

    setTimeout(() => {
      listRef.current
        ?.scrollToOffset({
          offset:
            0,

          animated:
            true,
        });
    }, 40);
  }

  function simulateBando() {
    const source =
      simulatedBandi[
        simIndex %
          simulatedBandi.length
      ];

    const newId =
      Date.now();

    const item:
      Bando = {
      ...source,

      id:
        newId,

      status:
        'active',

      isNew:
        true,
    };

    const notification:
      AiditNotification = {
      id:
        `notification-${newId}`,

      type:
        'bando',

      title:
        'Nuovo bando trovato',

      message:
        `${item.title} è stato aggiunto alle opportunità della tua azienda.`,

      createdAt:
        new Date().toISOString(),

      read:
        false,

      action: {
        label:
          'Apri bando',

        destination: {
          type:
            'bando',

          bandoId:
            newId,
        },
      },
    };

    setBandi(
      (
        current,
      ) => [
        item,
        ...current,
      ],
    );

    setNotifications(
      (
        current,
      ) => [
        notification,
        ...current,
      ],
    );

    setSimIndex(
      (
        current,
      ) =>
        current + 1,
    );

    setTab(
      'active',
    );

    setFocusedBandoId(
      item.id,
    );

    replayCardEntrance();

    setToastKey(
      (
        current,
      ) =>
        current + 1,
    );

    setToast(
      true,
    );

    if (
      toastTimerRef.current
    ) {
      clearTimeout(
        toastTimerRef.current,
      );
    }

    toastTimerRef.current =
      setTimeout(() => {
        setToast(
          false,
        );
      }, 2800);

    setTimeout(() => {
      listRef.current
        ?.scrollToOffset({
          offset:
            0,

          animated:
            true,
        });
    }, 80);
  }

  function cycleSort() {
    sortScale.value =
      withSequence(
        withTiming(
          0.94,
          {
            duration:
              75,
          },
        ),

        withSpring(
          1,
          {
            damping:
              14,

            stiffness:
              250,
          },
        ),
      );

    sortRotation.value =
      withTiming(
        sortRotation.value +
          180,
        {
          duration:
            300,

          easing:
            Easing.out(
              Easing.cubic,
            ),
        },
      );

    replayCardEntrance();

    setSort(
      (
        current,
      ) => {
        if (
          current ===
          'relevance'
        ) {
          return 'deadline';
        }

        if (
          current ===
          'deadline'
        ) {
          return 'newest';
        }

        return 'relevance';
      },
    );

    setFocusedBandoId(
      null,
    );
  }

  function toggleSaved(
    bandoId:
      number,
  ) {
    setSavedIds(
      (
        current,
      ) => {
        const next =
          new Set(
            current,
          );

        if (
          next.has(
            bandoId,
          )
        ) {
          next.delete(
            bandoId,
          );
        } else {
          next.add(
            bandoId,
          );
        }

        return next;
      },
    );
  }

  function markNotificationRead(
    notificationId:
      string,
  ) {
    setNotifications(
      (
        current,
      ) =>
        current.map(
          (
            notification,
          ) =>
            notification.id ===
            notificationId
              ? {
                  ...notification,

                  read:
                    true,
                }
              : notification,
        ),
    );
  }

  function markAllNotificationsRead() {
    setNotifications(
      (
        current,
      ) =>
        current.map(
          (
            notification,
          ) => ({
            ...notification,

            read:
              true,
          }),
        ),
    );
  }

  function handleNotificationAction(
    notificationId:
      string,

    destination:
      AiditNotificationDestination,
  ) {
    markNotificationRead(
      notificationId,
    );

    if (
      destination.type !==
      'bando'
    ) {
      return;
    }

    const bando =
      bandi.find(
        (
          item,
        ) =>
          item.id ===
          destination.bandoId,
      );

    if (
      !bando
    ) {
      Alert.alert(
        'Bando non disponibile',

        'Questa opportunità non è più disponibile nella demo.',
      );

      return;
    }

    setNotificationsOpen(
      false,
    );

    setSelected(
      null,
    );

    setFocusedBandoId(
      bando.id,
    );

    replayCardEntrance();

    setTab(
      bando.status,
    );

    setPendingBandoId(
      bando.id,
    );
  }

  const handleOpenBando =
    useCallback(
      (
        bando:
          Bando,
      ) => {
        setFocusedBandoId(
          bando.id,
        );

        setSelected(
          bando,
        );
      },

      [],
    );

  const sortLabel =
    sort ===
    'relevance'
      ? 'Più rilevanti'
      : sort ===
          'deadline'
        ? 'Scadenza'
        : 'Più recenti';

  const header = (
    <View
      onLayout={(
        event,
      ) => {
        headerHeightRef.current =
          event.nativeEvent
            .layout.height;
      }}>

      <View
        style={
          styles.header
        }>

        <View
          style={
            styles.brand
          }>

          <AiditAgent />

          <Text
            numberOfLines={1}
            style={
              styles.brandText
            }>

            <Text
              style={
                styles.brandName
              }>
              AIDIT
            </Text>

            <Text
              style={
                styles.brandDescriptor
              }>
              {' · Bandi Confindustria'}
            </Text>

          </Text>

        </View>

        <Pressable
          style={({
            pressed,
          }) => [
            styles.bell,

            pressed &&
              styles.pressed,
          ]}
          onPress={() => {
            setNotificationsOpen(
              true,
            );
          }}>

          <SymbolView
            name={{
              ios:
                'bell',

              android:
                'notifications',

              web:
                'notifications',
            }}
            tintColor="#52647A"
            size={20}
          />

          {unreadCount >
            0 && (
            <View
              style={
                styles.badge
              }>

              <Text
                style={
                  styles.badgeText
                }>
                {unreadCount}
              </Text>

            </View>
          )}

        </Pressable>

      </View>

      <Text
        style={
          styles.sectionTitle
        }>
        Ecco i tuoi bandi:
      </Text>

      <View
        style={
          styles.controlsRow
        }>

        <View
          style={
            styles.segmentedControl
          }>

          <Pressable
            style={({
              pressed,
            }) => [
              styles.segmentButton,

              tab ===
                'active' &&
                styles.segmentButtonActive,

              pressed &&
                styles.segmentPressed,
            ]}
            onPress={() => {
              changeTab(
                'active',
              );
            }}>

            <View
              style={[
                styles.segmentDot,

                tab ===
                  'active'
                  ? styles.segmentDotActive
                  : styles.segmentDotIdleActive,
              ]}
            />

            <Text
              style={[
                styles.segmentText,

                tab ===
                  'active' &&
                  styles.segmentTextActive,
              ]}>
              Attivi
            </Text>

          </Pressable>

          <Pressable
            style={({
              pressed,
            }) => [
              styles.segmentButton,

              tab ===
                'expired' &&
                styles.segmentButtonExpired,

              pressed &&
                styles.segmentPressed,
            ]}
            onPress={() => {
              changeTab(
                'expired',
              );
            }}>

            <View
              style={[
                styles.segmentDot,

                tab ===
                  'expired'
                  ? styles.segmentDotExpired
                  : styles.segmentDotIdleExpired,
              ]}
            />

            <Text
              style={[
                styles.segmentText,

                tab ===
                  'expired' &&
                  styles.segmentTextExpired,
              ]}>
              Scaduti
            </Text>

          </Pressable>

        </View>

        <Animated.View
          style={
            sortAnimatedStyle
          }>

          <Pressable
            style={({
              pressed,
            }) => [
              styles.sortButton,

              pressed &&
                styles.sortPressed,
            ]}
            onPress={
              cycleSort
            }>

            <Animated.View
              style={
                sortIconStyle
              }>

              <SymbolView
                name={{
                  ios:
                    'arrow.up.arrow.down',

                  android:
                    'swap_vert',

                  web:
                    'swap_vert',
                }}
                tintColor="#64778E"
                size={13}
              />

            </Animated.View>

            <Text
              numberOfLines={1}
              style={
                styles.sortText
              }>
              {sortLabel}
            </Text>

          </Pressable>

        </Animated.View>

      </View>

    </View>
  );

  const demoFooter = (
    <View
      style={
        styles.demoFooter
      }>

      <View
        style={
          styles.demoFooterHeader
        }>

        <View
          style={
            styles.demoDot
          }
        />

        <View
          style={
            styles.demoFooterTextArea
          }>

          <Text
            style={
              styles.demoFooterTitle
            }>
            Modalità demo
          </Text>

          <Text
            style={
              styles.demoFooterSubtitle
            }>
            I collegamenti ai portali sono simulati.
          </Text>

        </View>

      </View>

      <Pressable
        style={({
          pressed,
        }) => [
          styles.demoButton,

          pressed &&
            styles.buttonPressed,
        ]}
        onPress={
          simulateBando
        }>

        <Text
          style={
            styles.demoButtonText
          }>
          + Simula nuovo bando
        </Text>

      </Pressable>

    </View>
  );

  return (
    <View
      style={
        styles.root
      }>

      <LinearGradient
        colors={[
          '#ECF4FF',
          AiditColors.background,
        ]}
        style={
          styles.backgroundGlow
        }
      />

      <ConfindustriaWatermark
        variant="home"
      />

      <SafeAreaView
        style={
          styles.safeArea
        }
        edges={[
          'top',
        ]}>

        <FlatList
          ref={
            listRef
          }

          data={
            items
          }

          keyExtractor={(
            item,
          ) =>
            `${listAnimationKey}-${item.id}`
          }

          renderItem={({
            item,
            index,
          }) => (
            <Animated.View
              entering={
                listAnimationKey >
                0
                  ? FadeInDown
                      .duration(
                        280,
                      )
                      .delay(
                        Math.min(
                          index *
                            28,

                          120,
                        ),
                      )
                      .easing(
                        Easing.out(
                          Easing.cubic,
                        ),
                      )
                  : undefined
              }>

              <BandoCard
                bando={
                  item
                }
                highlighted={
                  focusedBandoId ===
                  item.id
                }
                saved={
                  savedIds.has(
                    item.id,
                  )
                }
                onOpen={
                  handleOpenBando
                }
                onToggleSaved={
                  toggleSaved
                }
              />

            </Animated.View>
          )}

          extraData={[
            focusedBandoId,
            savedIds,
            listAnimationKey,
          ]}

          ListHeaderComponent={
            header
          }

          ListFooterComponent={
            demoFooter
          }

          ItemSeparatorComponent={() => (
            <View
              style={
                styles.separator
              }
            />
          )}

          contentContainerStyle={
            styles.listContent
          }

          showsVerticalScrollIndicator={
            false
          }

          removeClippedSubviews={
            false
          }

          initialNumToRender={
            8
          }

          maxToRenderPerBatch={
            8
          }

          windowSize={
            5
          }

          onScrollToIndexFailed={(
            info,
          ) => {
            const estimatedOffset =
              headerHeightRef.current +
              info.averageItemLength *
                info.index;

            listRef.current
              ?.scrollToOffset({
                offset:
                  estimatedOffset,

                animated:
                  true,
              });

            setTimeout(() => {
              listRef.current
                ?.scrollToIndex({
                  index:
                    info.index,

                  animated:
                    true,

                  viewPosition:
                    0.12,
                });
            }, 220);
          }}
        />

      </SafeAreaView>

      {toast && (
        <Animated.View
          key={
            toastKey
          }
          entering={
            FadeInDown
              .duration(
                360,
              )
              .easing(
                Easing.out(
                  Easing.cubic,
                ),
              )
          }
          exiting={
            FadeOutUp
              .duration(
                230,
              )
          }
          style={
            styles.toast
          }>

          <AiditAgent
            size={34}
            mode="success"
          />

          <View
            style={
              styles.toastBody
            }>

            <Text
              style={
                styles.toastTitle
              }>
              Nuovo bando trovato
            </Text>

            <Text
              style={
                styles.toastSubtitle
              }>
              AIDIT lo ha aggiunto ai bandi attivi.
            </Text>

          </View>

        </Animated.View>
      )}

      <DetailModal
        bando={
          selected
        }
        onClose={() => {
          setSelected(
            null,
          );
        }}
      />

      <NotificationsPanel
        visible={
          notificationsOpen
        }
        notifications={
          notifications
        }
        onClose={() => {
          setNotificationsOpen(
            false,
          );
        }}
        onMarkRead={
          markNotificationRead
        }
        onMarkAllRead={
          markAllNotificationsRead
        }
        onAction={
          handleNotificationAction
        }
      />

    </View>
  );
}

const BandoCard =
  memo(
    function BandoCard({
      bando,
      highlighted,
      saved,
      onOpen,
      onToggleSaved,
    }: {
      bando:
        Bando;

      highlighted:
        boolean;

      saved:
        boolean;

      onOpen:
        (
          bando: Bando,
        ) => void;

      onToggleSaved:
        (
          bandoId: number,
        ) => void;
    }) {
      const expired =
        bando.status ===
        'expired';

      const heartScale =
        useSharedValue(
          1,
        );

      const heartStyle =
        useAnimatedStyle(
          () => ({
            transform: [
              {
                scale:
                  heartScale.value,
              },
            ],
          }),
        );

      function pressHeart() {
        heartScale.value =
          withSequence(
            withTiming(
              0.78,
              {
                duration:
                  70,
              },
            ),

            withSpring(
              1.18,
              {
                damping:
                  10,

                stiffness:
                  280,
              },
            ),

            withSpring(
              1,
              {
                damping:
                  14,

                stiffness:
                  220,
              },
            ),
          );

        onToggleSaved(
          bando.id,
        );
      }

      return (
        <View
          style={[
            styles.card,

            expired &&
              styles.cardExpired,

            highlighted &&
              (
                expired
                  ? styles.cardHighlightedExpired
                  : styles.cardHighlighted
              ),
          ]}>

          <View
            style={[
              styles.cardTopAccent,

              expired &&
                styles.cardTopAccentExpired,
            ]}
          />

          <View
            style={
              styles.cardLogoArea
            }>

            <ConfindustriaLogo
              tone={
                expired
                  ? 'expired'
                  : 'standard'
              }
              style={
                styles.cardLogo
              }
            />

          </View>

          <View
            style={
              styles.meta
            }>

            {bando.isNew && (
              <View
                style={[
                  styles.pill,
                  styles.newPill,
                ]}>

                <Text
                  style={[
                    styles.pillText,
                    styles.newPillText,
                  ]}>
                  NUOVO
                </Text>

              </View>
            )}

            <View
              style={[
                styles.pill,

                expired &&
                  styles.pillExpired,
              ]}>

              <Text
                style={[
                  styles.pillText,

                  expired &&
                    styles.pillTextExpired,
                ]}>
                {bando.category}
              </Text>

            </View>

          </View>

          <Text
            numberOfLines={1}
            style={[
              styles.source,

              expired &&
                styles.sourceExpired,
            ]}>
            {bando.source}
          </Text>

          <Text
            style={[
              styles.cardTitle,

              expired &&
                styles.cardTitleExpired,
            ]}>
            {bando.title}
          </Text>

          <View
            style={
              styles.fact
            }>

            <SymbolView
              name={{
                ios:
                  'eurosign.circle',

                android:
                  'euro',

                web:
                  'euro',
              }}
              tintColor={
                expired
                  ? '#77828E'
                  : AiditColors.blue
              }
              size={16}
            />

            <Text
              style={[
                styles.factText,

                expired &&
                  styles.factTextExpired,
              ]}>
              {bando.amount}
            </Text>

          </View>

          <View
            style={
              styles.fact
            }>

            <SymbolView
              name={{
                ios:
                  'calendar',

                android:
                  'calendar_month',

                web:
                  'calendar_month',
              }}
              tintColor={
                expired
                  ? '#77828E'
                  : AiditColors.blue
              }
              size={16}
            />

            <Text
              style={[
                styles.factText,

                expired &&
                  styles.factTextExpired,
              ]}>
              {bando.deadline}
            </Text>

          </View>

          <View
            style={
              styles.actions
            }>

            <Pressable
              style={({
                pressed,
              }) => [
                styles.openButton,

                pressed &&
                  styles.buttonPressed,
              ]}
              onPress={() => {
                onOpen(
                  bando,
                );
              }}>

              {expired ? (
                <View
                  style={
                    styles.openExpired
                  }>

                  <Text
                    style={
                      styles.openText
                    }>
                    Apri bando
                  </Text>

                </View>
              ) : (
                <LinearGradient
                  colors={[
                    AiditColors.blue,
                    AiditColors.blue2,
                  ]}
                  style={
                    styles.openGradient
                  }>

                  <Text
                    style={
                      styles.openText
                    }>
                    Apri bando
                  </Text>

                </LinearGradient>
              )}

            </Pressable>

            <Pressable
              style={({
                pressed,
              }) => [
                styles.saveButton,

                saved &&
                  styles.saveButtonActive,

                pressed &&
                  styles.buttonPressed,
              ]}
              onPress={
                pressHeart
              }>

              <Animated.View
                style={
                  heartStyle
                }>

                <SymbolView
                  name={{
                    ios:
                      saved
                        ? 'heart.fill'
                        : 'heart',

                    android:
                      'favorite',

                    web:
                      'favorite',
                  }}
                  tintColor={
                    saved
                      ? '#FF3158'
                      : '#73859B'
                  }
                  size={20}
                />

              </Animated.View>

            </Pressable>

          </View>

        </View>
      );
    },
  );

function DetailModal({
  bando,
  onClose,
}: {
  bando:
    Bando | null;

  onClose:
    () => void;
}) {
  const expired =
    bando?.status ===
    'expired';

  return (
    <Modal
      visible={
        Boolean(
          bando,
        )
      }
      transparent
      animationType="slide"
      presentationStyle="overFullScreen"
      onRequestClose={
        onClose
      }>

      <View
        style={
          styles.modalRoot
        }>

        <Pressable
          style={
            styles.modalBackdrop
          }
          onPress={
            onClose
          }
        />

        {bando && (
          <View
            style={
              styles.sheet
            }>

            <View
              style={
                styles.grab
              }
            />

            <View
              style={
                styles.sheetHeader
              }>

              <View
                style={
                  styles.sheetTitleArea
                }>

                <View
                  style={[
                    styles.pill,

                    expired &&
                      styles.pillExpired,
                  ]}>

                  <Text
                    style={[
                      styles.pillText,

                      expired &&
                        styles.pillTextExpired,
                    ]}>
                    {bando.category}
                  </Text>

                </View>

                <Text
                  style={[
                    styles.sheetTitle,

                    expired &&
                      styles.sheetTitleExpired,
                  ]}>
                  {bando.title}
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

            <Text
              style={
                styles.detailSource
              }>
              {bando.source}
            </Text>

            <View
              style={[
                styles.highlight,

                expired &&
                  styles.highlightExpired,
              ]}>

              <View
                style={
                  styles.kv
                }>

                <Text
                  style={
                    styles.kvLabel
                  }>
                  Agevolazione
                </Text>

                <Text
                  style={[
                    styles.kvValue,

                    expired &&
                      styles.kvValueExpired,
                  ]}>
                  {bando.amount}
                </Text>

              </View>

              <View
                style={
                  styles.kv
                }>

                <Text
                  style={
                    styles.kvLabel
                  }>
                  Scadenza
                </Text>

                <Text
                  style={[
                    styles.kvValue,

                    expired &&
                      styles.kvValueExpired,
                  ]}>
                  {bando.deadline}
                </Text>

              </View>

            </View>

            <Text
              style={
                styles.description
              }>
              {bando.description}
            </Text>

            <Pressable
              style={({
                pressed,
              }) => [
                styles.externalButton,

                expired &&
                  styles.externalButtonExpired,

                pressed &&
                  styles.buttonPressed,
              ]}
              onPress={() => {
                Alert.alert(
                  'Demo',

                  'Qui si aprirà il portale Confindustria di origine.',
                );
              }}>

              <Text
                style={
                  styles.externalText
                }>
                Apri sul portale di origine
              </Text>

            </Pressable>

          </View>
        )}

      </View>
    </Modal>
  );
}

const styles =
  StyleSheet.create({
    root: {
      flex:
        1,

      backgroundColor:
        AiditColors.background,
    },

    backgroundGlow: {
      position:
        'absolute',

      left:
        0,

      right:
        0,

      top:
        0,

      height:
        185,
    },

    safeArea: {
      flex:
        1,
    },

    listContent: {
      paddingHorizontal:
        18,

      paddingTop:
        14,

      paddingBottom:
        126,
    },

    separator: {
      height:
        18,
    },

    header: {
      flexDirection:
        'row',

      alignItems:
        'center',

      justifyContent:
        'space-between',

      marginBottom:
        13,
    },

    brand: {
      flex:
        1,

      minWidth:
        0,

      flexDirection:
        'row',

      alignItems:
        'center',

      gap:
        12,

      paddingRight:
        10,
    },

    brandText: {
      flexShrink:
        1,

      fontSize:
        15,

      lineHeight:
        20,

      letterSpacing:
        0.05,
    },

    brandName: {
      color:
        '#111827',

      fontSize:
        15,

      lineHeight:
        20,

      fontWeight:
        '900',
    },

    brandDescriptor: {
      color:
        '#526B88',

      fontSize:
        15,

      lineHeight:
        20,

      fontWeight:
        '700',
    },

    sectionTitle: {
      marginBottom:
        10,

      color:
        AiditColors.navy,

      fontSize:
        20,

      lineHeight:
        24,

      fontWeight:
        '900',

      letterSpacing:
        -0.45,
    },

    controlsRow: {
      minHeight:
        34,

      flexDirection:
        'row',

      alignItems:
        'center',

      justifyContent:
        'space-between',

      gap:
        9,

      marginBottom:
        14,
    },

    /*
     * Più leggero rispetto a prima:
     * quasi nessun bordo visivo e fondo
     * appena percettibile.
     */
    segmentedControl: {
      height:
        34,

      flexDirection:
        'row',

      alignItems:
        'center',

      padding:
        2,

      gap:
        2,

      borderRadius:
        11,

      borderWidth:
        1,

      borderColor:
        '#E6ECF3',

      backgroundColor:
        'rgba(255,255,255,0.72)',
    },

    segmentButton: {
      height:
        28,

      flexDirection:
        'row',

      alignItems:
        'center',

      justifyContent:
        'center',

      gap:
        6,

      paddingHorizontal:
        10,

      borderRadius:
        9,
    },

    /*
     * Blu più tenue e meno "blocco".
     */
    segmentButtonActive: {
      backgroundColor:
        '#EAF3FF',
    },

    /*
     * Anche Scaduti diventa più delicato,
     * mantenendo però chiarissima
     * l'identità grigia.
     */
    segmentButtonExpired: {
      backgroundColor:
        '#ECEEF1',
    },

    segmentPressed: {
      opacity:
        0.68,

      transform: [
        {
          scale:
            0.98,
        },
      ],
    },

    segmentDot: {
      width:
        5,

      height:
        5,

      borderRadius:
        3,
    },

    segmentDotActive: {
      backgroundColor:
        AiditColors.blue,
    },

    segmentDotExpired: {
      backgroundColor:
        '#66717D',
    },

    segmentDotIdleActive: {
      backgroundColor:
        '#C5D7EA',
    },

    segmentDotIdleExpired: {
      backgroundColor:
        '#C9CED4',
    },

    segmentText: {
      color:
        '#98A4B2',

      fontSize:
        10,

      lineHeight:
        13,

      fontWeight:
        '800',
    },

    segmentTextActive: {
      color:
        AiditColors.blue,
    },

    segmentTextExpired: {
      color:
        '#5F6974',
    },

    sortButton: {
      height:
        34,

      flexDirection:
        'row',

      alignItems:
        'center',

      justifyContent:
        'center',

      gap:
        5,

      paddingHorizontal:
        9,

      borderRadius:
        11,

      borderWidth:
        1,

      borderColor:
        '#D8E1EB',

      backgroundColor:
        'rgba(255,255,255,0.84)',
    },

    sortText: {
      maxWidth:
        72,

      color:
        '#64778E',

      fontSize:
        9,

      fontWeight:
        '700',
    },

    sortPressed: {
      opacity:
        0.55,
    },

    bell: {
      width:
        44,

      height:
        44,

      borderRadius:
        15,

      borderWidth:
        1,

      borderColor:
        'rgba(13,99,243,0.09)',

      backgroundColor:
        '#FFFFFF',

      alignItems:
        'center',

      justifyContent:
        'center',

      shadowColor:
        '#17375E',

      shadowOpacity:
        0.06,

      shadowRadius:
        10,

      shadowOffset: {
        width:
          0,

        height:
          4,
      },
    },

    badge: {
      position:
        'absolute',

      right:
        -4,

      top:
        -4,

      minWidth:
        20,

      height:
        20,

      paddingHorizontal:
        5,

      borderRadius:
        10,

      backgroundColor:
        AiditColors.red,

      borderWidth:
        2,

      borderColor:
        '#FFFFFF',

      alignItems:
        'center',

      justifyContent:
        'center',
    },

    badgeText: {
      color:
        '#FFFFFF',

      fontSize:
        11,

      fontWeight:
        '800',
    },

    card: {
      position:
        'relative',

      overflow:
        'hidden',

      backgroundColor:
        '#FFFFFF',

      borderRadius:
        22,

      borderWidth:
        1,

      borderColor:
        '#C9DBF0',

      padding:
        16,

      paddingTop:
        18,

      shadowColor:
        '#174E91',

      shadowOpacity:
        0.11,

      shadowRadius:
        17,

      shadowOffset: {
        width:
          0,

        height:
          9,
      },
    },

    cardExpired: {
      backgroundColor:
        '#F8F9FA',

      borderColor:
        '#D5DAE0',

      shadowColor:
        '#2E3945',

      shadowOpacity:
        0.07,

      shadowRadius:
        14,
    },

    cardTopAccent: {
      position:
        'absolute',

      top:
        0,

      left:
        0,

      right:
        0,

      height:
        4,

      backgroundColor:
        AiditColors.blue,
    },

    cardTopAccentExpired: {
      backgroundColor:
        '#77828E',
    },

    cardHighlighted: {
      borderColor:
        '#6DA6FF',

      shadowColor:
        AiditColors.blue,

      shadowOpacity:
        0.21,

      shadowRadius:
        20,
    },

    cardHighlightedExpired: {
      borderColor:
        '#929CA7',

      shadowColor:
        '#68727D',

      shadowOpacity:
        0.18,

      shadowRadius:
        18,
    },

    cardLogoArea: {
      position:
        'absolute',

      top:
        8,

      right:
        0,

      width:
        99,

      height:
        40,

      alignItems:
        'flex-end',

      justifyContent:
        'center',
    },

    cardLogo: {
      width:
        95,

      height:
        36,

      opacity:
        0.9,
    },

    meta: {
      minHeight:
        27,

      paddingRight:
        101,

      flexDirection:
        'row',

      flexWrap:
        'wrap',

      alignItems:
        'center',

      gap:
        7,

      marginBottom:
        5,
    },

    pill: {
      paddingVertical:
        5,

      paddingHorizontal:
        8,

      borderRadius:
        999,

      backgroundColor:
        '#E7F1FF',

      alignSelf:
        'flex-start',
    },

    pillExpired: {
      backgroundColor:
        '#E8EBEE',
    },

    pillText: {
      color:
        AiditColors.blue,

      fontSize:
        10,

      fontWeight:
        '800',
    },

    pillTextExpired: {
      color:
        '#68737F',
    },

    newPill: {
      backgroundColor:
        AiditColors.blue,
    },

    newPillText: {
      color:
        '#FFFFFF',
    },

    source: {
      paddingRight:
        100,

      marginBottom:
        7,

      color:
        '#718399',

      fontSize:
        10,

      fontWeight:
        '600',
    },

    sourceExpired: {
      color:
        '#848D98',
    },

    cardTitle: {
      color:
        '#091B32',

      fontSize:
        17,

      lineHeight:
        21,

      fontWeight:
        '800',

      marginBottom:
        11,
    },

    cardTitleExpired: {
      color:
        '#343C45',
    },

    fact: {
      flexDirection:
        'row',

      alignItems:
        'center',

      gap:
        8,

      marginBottom:
        7,
    },

    factText: {
      color:
        '#455970',

      fontSize:
        12,

      fontWeight:
        '500',
    },

    factTextExpired: {
      color:
        '#626D78',
    },

    actions: {
      flexDirection:
        'row',

      gap:
        9,

      marginTop:
        7,
    },

    openButton: {
      flex:
        1,

      borderRadius:
        13,

      overflow:
        'hidden',
    },

    openGradient: {
      paddingVertical:
        12,

      alignItems:
        'center',
    },

    openExpired: {
      paddingVertical:
        12,

      alignItems:
        'center',

      backgroundColor:
        '#6D7884',
    },

    openText: {
      color:
        '#FFFFFF',

      fontSize:
        12,

      fontWeight:
        '800',
    },

    saveButton: {
      width:
        44,

      borderRadius:
        13,

      borderWidth:
        1,

      borderColor:
        '#D0DDEC',

      backgroundColor:
        '#FFFFFF',

      alignItems:
        'center',

      justifyContent:
        'center',
    },

    saveButtonActive: {
      backgroundColor:
        '#FFF1F4',

      borderColor:
        '#FFD0DA',
    },

    demoFooter: {
      marginTop:
        6,

      padding:
        15,

      borderRadius:
        19,

      backgroundColor:
        '#071B37',

      borderWidth:
        1,

      borderColor:
        'rgba(137,190,255,0.16)',
    },

    demoFooterHeader: {
      flexDirection:
        'row',

      alignItems:
        'center',

      gap:
        9,
    },

    demoDot: {
      width:
        8,

      height:
        8,

      borderRadius:
        8,

      backgroundColor:
        AiditColors.green,
    },

    demoFooterTextArea: {
      flex:
        1,
    },

    demoFooterTitle: {
      color:
        '#FFFFFF',

      fontSize:
        12,

      fontWeight:
        '800',
    },

    demoFooterSubtitle: {
      marginTop:
        2,

      color:
        '#AFC0D6',

      fontSize:
        10,
    },

    demoButton: {
      marginTop:
        12,

      minHeight:
        40,

      borderRadius:
        12,

      backgroundColor:
        '#FFFFFF',

      alignItems:
        'center',

      justifyContent:
        'center',
    },

    demoButtonText: {
      color:
        AiditColors.navy,

      fontSize:
        11,

      fontWeight:
        '900',
    },

    toast: {
      position:
        'absolute',

      top:
        66,

      left:
        18,

      right:
        18,

      flexDirection:
        'row',

      alignItems:
        'center',

      gap:
        10,

      backgroundColor:
        '#071B37',

      padding:
        13,

      borderRadius:
        18,

      borderWidth:
        1,

      borderColor:
        'rgba(137,190,255,0.20)',

      shadowColor:
        '#071B37',

      shadowOpacity:
        0.24,

      shadowRadius:
        18,

      shadowOffset: {
        width:
          0,

        height:
          9,
      },

      zIndex:
        50,
    },

    toastBody: {
      flex:
        1,
    },

    toastTitle: {
      color:
        '#FFFFFF',

      fontSize:
        12,

      fontWeight:
        '800',
    },

    toastSubtitle: {
      color:
        '#C8D4E4',

      fontSize:
        10,

      marginTop:
        2,
    },

    modalRoot: {
      flex:
        1,

      justifyContent:
        'flex-end',
    },

    modalBackdrop: {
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

      backgroundColor:
        'rgba(5,16,34,0.32)',
    },

    sheet: {
      backgroundColor:
        '#FFFFFF',

      borderTopLeftRadius:
        28,

      borderTopRightRadius:
        28,

      paddingHorizontal:
        18,

      paddingBottom:
        34,

      paddingTop:
        12,
    },

    grab: {
      width:
        38,

      height:
        4,

      borderRadius:
        99,

      backgroundColor:
        '#D9E0E9',

      alignSelf:
        'center',

      marginBottom:
        18,
    },

    sheetHeader: {
      flexDirection:
        'row',

      alignItems:
        'flex-start',

      gap:
        12,
    },

    sheetTitleArea: {
      flex:
        1,
    },

    sheetTitle: {
      color:
        AiditColors.navy,

      fontSize:
        22,

      lineHeight:
        25,

      fontWeight:
        '800',

      marginTop:
        8,
    },

    sheetTitleExpired: {
      color:
        '#343C45',
    },

    closeButton: {
      width:
        34,

      height:
        34,

      borderRadius:
        11,

      backgroundColor:
        '#F1F4F8',

      alignItems:
        'center',

      justifyContent:
        'center',
    },

    closeText: {
      color:
        '#5F6E81',

      fontSize:
        23,

      lineHeight:
        25,
    },

    detailSource: {
      color:
        AiditColors.muted,

      fontSize:
        11,

      marginTop:
        8,

      marginBottom:
        16,
    },

    highlight: {
      flexDirection:
        'row',

      backgroundColor:
        '#F3F7FD',

      borderRadius:
        18,

      padding:
        13,

      gap:
        12,

      marginBottom:
        16,
    },

    highlightExpired: {
      backgroundColor:
        '#F0F1F3',
    },

    kv: {
      flex:
        1,
    },

    kvLabel: {
      fontSize:
        10,

      color:
        '#8C9AAE',

      marginBottom:
        4,
    },

    kvValue: {
      fontSize:
        13,

      fontWeight:
        '700',

      color:
        AiditColors.navy,
    },

    kvValueExpired: {
      color:
        '#505B67',
    },

    description: {
      fontSize:
        13,

      lineHeight:
        20,

      color:
        '#526177',
    },

    externalButton: {
      marginTop:
        16,

      backgroundColor:
        AiditColors.navy,

      borderRadius:
        14,

      paddingVertical:
        13,

      alignItems:
        'center',
    },

    externalButtonExpired: {
      backgroundColor:
        '#646F7B',
    },

    externalText: {
      color:
        '#FFFFFF',

      fontWeight:
        '800',

      fontSize:
        13,
    },

    pressed: {
      transform: [
        {
          scale:
            0.96,
        },
      ],

      opacity:
        0.82,
    },

    buttonPressed: {
      transform: [
        {
          scale:
            0.985,
        },
      ],

      opacity:
        0.9,
    },
  });