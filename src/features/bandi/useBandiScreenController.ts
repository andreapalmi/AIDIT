import { useAuth } from '@/context/AuthContext';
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
import { setBandiReviewImmersive } from '@/lib/aidit-ui-state';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { Alert, useWindowDimensions } from 'react-native';
import {
    getDefaultSeenIds,
    getUnseenSignature,
} from './bandi-utils';

const initialBandoIds = new Set(
  initialBandi.map((bando) => bando.id),
);

/*
 * Stato solo di sessione.
 * Si azzera con un vero reload/riavvio dell'app, ma non quando l'utente
 * cambia tab e torna su Bandi nello stesso runtime JS.
 */
const autoReviewPresentedUsersThisRuntime = new Set<string>();

const RECENTLY_VIEWED_WINDOW_MS =
  7 * 24 * 60 * 60 * 1000;

type ViewedAtById = Record<string, number>;
const dismissedReviewSignaturesThisRuntime =
  new Map<string, string>();

function isStoredBando(
  value: unknown,
): value is Bando {
  if (
    !value ||
    typeof value !== 'object'
  ) {
    return false;
  }

  const candidate =
    value as Partial<Bando>;

  return (
    typeof candidate.id === 'number' &&
    (
      candidate.status === 'active' ||
      candidate.status === 'expired'
    ) &&
    typeof candidate.category === 'string' &&
    typeof candidate.isNew === 'boolean' &&
    typeof candidate.title === 'string' &&
    typeof candidate.amount === 'string' &&
    typeof candidate.deadline === 'string' &&
    typeof candidate.deadlineValue === 'string' &&
    typeof candidate.source === 'string' &&
    typeof candidate.description === 'string'
  );
}

function mergeStoredBandi(
  stored: Bando[],
) {
  const byId =
    new Map<number, Bando>();

  initialBandi.forEach(
    (bando) =>
      byId.set(
        bando.id,
        bando,
      ),
  );

  stored.forEach((bando) => {
    if (
      !initialBandoIds.has(
        bando.id,
      )
    ) {
      byId.set(
        bando.id,
        bando,
      );
    }
  });

  return [...byId.values()].sort(
    (a, b) =>
      b.id - a.id,
  );
}

export function useBandiScreenController({
  skipInitialReview = false,
}: {
  skipInitialReview?: boolean;
} = {}) {
  const { user } =
    useAuth();

  const {
    width,
    height,
  } =
    useWindowDimensions();

  const userKey =
    user?.uid ?? 'guest';

  const [
    bandi,
    setBandi,
  ] =
    useState(
      initialBandi,
    );

  const [
    seenIds,
    setSeenIds,
  ] =
    useState<Set<number>>(
      getDefaultSeenIds,
    );

  const [
    viewedAtById,
    setViewedAtById,
  ] =
    useState<ViewedAtById>(
      {},
    );

  const [
    stateReady,
    setStateReady,
  ] =
    useState(false);

  /*
   * Diventa true soltanto quando abbiamo deciso se, al primo
   * ingresso, dobbiamo aprire la review oppure mostrare la Home.
   *
   * Serve a evitare un frame di Home / loading tra onboarding
   * e review dei nuovi bandi.
   */
  const [
    initialReviewResolved,
    setInitialReviewResolved,
  ] =
    useState(false);

  const [
    dismissedReviewSignature,
    setDismissedReviewSignature,
  ] =
    useState('');

  const [
    savedIds,
    setSavedIds,
  ] =
    useState<Set<number>>(
      new Set(),
    );

  const [
    selected,
    setSelected,
  ] =
    useState<Bando | null>(
      null,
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
    useState(false);

  const [
    reviewOpen,
    setReviewOpen,
  ] =
    useState(false);

  const [
    homeEntranceVersion,
    setHomeEntranceVersion,
  ] =
    useState(0);

  const [
    reviewFocusId,
    setReviewFocusId,
  ] =
    useState<number | null>(
      null,
    );

  const [
    simIndex,
    setSimIndex,
  ] =
    useState(0);

  const [
    toast,
    setToast,
  ] =
    useState(false);

  const [
    toastKey,
    setToastKey,
  ] =
    useState(0);

  const autoReviewHandledRef =
    useRef(false);

  const seenStorageKey =
    useMemo(
      () =>
        `aidit-seen-bandi:${userKey}`,
      [userKey],
    );

  const viewedAtStorageKey =
    useMemo(
      () =>
        `aidit-viewed-bandi:${userKey}`,
      [userKey],
    );

  const demoBandiStorageKey =
    useMemo(
      () =>
        `aidit-demo-bandi:${userKey}`,
      [userKey],
    );

  const persistDemoBandi =
    useCallback(
      (
        items: Bando[],
      ) => {
        const dynamicItems =
          items
            .filter(
              (bando) =>
                !initialBandoIds.has(
                  bando.id,
                ),
            )
            .slice(0, 30);

        void AsyncStorage.setItem(
          demoBandiStorageKey,
          JSON.stringify(
            dynamicItems,
          ),
        );
      },
      [
        demoBandiStorageKey,
      ],
    );

  useEffect(
    () => {
      let mounted =
        true;

      autoReviewHandledRef.current =
        false;

      setStateReady(
        false,
      );

      setInitialReviewResolved(
        false,
      );

      setBandi(
        initialBandi,
      );

      setSeenIds(
        getDefaultSeenIds(),
      );

      setViewedAtById(
        {},
      );

      setDismissedReviewSignature(
        dismissedReviewSignaturesThisRuntime.get(
          userKey,
        ) ?? '',
      );

      void (
        async () => {
          try {
            const [
              rawSeen,
              rawViewedAt,
              rawStoredBandi,
            ] =
              await Promise.all([
                AsyncStorage.getItem(
                  seenStorageKey,
                ),

                AsyncStorage.getItem(
                  viewedAtStorageKey,
                ),

                AsyncStorage.getItem(
                  demoBandiStorageKey,
                ),
              ]);

            const mergedSeen =
              getDefaultSeenIds();

            const parsedSeen:
              unknown =
                rawSeen
                  ? JSON.parse(
                      rawSeen,
                    )
                  : [];

            if (
              Array.isArray(
                parsedSeen,
              )
            ) {
              parsedSeen.forEach(
                (value) => {
                  if (
                    typeof value ===
                    'number'
                  ) {
                    mergedSeen.add(
                      value,
                    );
                  }
                },
              );
            }

            const parsedViewedAt: ViewedAtById = {};

            if (
              rawViewedAt
            ) {
              const value: unknown =
                JSON.parse(
                  rawViewedAt,
                );

              if (
                value &&
                typeof value ===
                  'object' &&
                !Array.isArray(
                  value,
                )
              ) {
                Object.entries(
                  value,
                ).forEach(
                  ([
                    key,
                    timestamp,
                  ]) => {
                    if (
                      Number.isFinite(
                        Number(
                          key,
                        ),
                      ) &&
                      typeof timestamp ===
                        'number' &&
                      Number.isFinite(
                        timestamp,
                      )
                    ) {
                      parsedViewedAt[
                        key
                      ] =
                        timestamp;
                    }
                  },
                );
              }
            }

            let storedBandi:
              Bando[] = [];

            if (
              rawStoredBandi
            ) {
              const parsedBandi:
                unknown =
                  JSON.parse(
                    rawStoredBandi,
                  );

              if (
                Array.isArray(
                  parsedBandi,
                )
              ) {
                storedBandi =
                  parsedBandi.filter(
                    isStoredBando,
                  );
              }
            }

            if (
              !mounted
            ) {
              return;
            }

            setBandi(
              mergeStoredBandi(
                storedBandi,
              ),
            );

            setSeenIds(
              mergedSeen,
            );

            setViewedAtById(
              parsedViewedAt,
            );

            setDismissedReviewSignature(
              dismissedReviewSignaturesThisRuntime.get(
                userKey,
              ) ?? '',
            );
          } catch {
            if (
              !mounted
            ) {
              return;
            }

            const fallbackSeen =
              getDefaultSeenIds();

            setBandi(
              initialBandi,
            );

            setSeenIds(
              fallbackSeen,
            );

            setViewedAtById(
              {},
            );

            setDismissedReviewSignature(
              dismissedReviewSignaturesThisRuntime.get(
                userKey,
              ) ?? '',
            );
          } finally {
            if (
              mounted
            ) {
              setStateReady(
                true,
              );
            }
          }
        }
      )();

      return () => {
        mounted =
          false;
      };
    },
    [
      demoBandiStorageKey,
      seenStorageKey,
      userKey,
      viewedAtStorageKey,
    ],
  );

  const markViewed =
    useCallback(
      (
        bandoId:
          number,
      ) => {
        const viewedAt =
          Date.now();

        setViewedAtById(
          (current) => {
            const next = {
              ...current,

              [bandoId]:
                viewedAt,
            };

            void AsyncStorage.setItem(
              viewedAtStorageKey,
              JSON.stringify(
                next,
              ),
            );

            return next;
          },
        );
      },
      [
        viewedAtStorageKey,
      ],
    );

  const markSeen =
    useCallback(
      (
        bandoId:
          number,
      ) => {
        markViewed(
          bandoId,
        );

        setSeenIds(
          (current) => {
            if (
              current.has(
                bandoId,
              )
            ) {
              return current;
            }

            const next =
              new Set(
                current,
              );

            next.add(
              bandoId,
            );

            void AsyncStorage.setItem(
              seenStorageKey,
              JSON.stringify([
                ...next,
              ]),
            );

            return next;
          },
        );
      },
      [
        markViewed,
        seenStorageKey,
      ],
    );

  const toggleSaved =
    useCallback(
      (
        bandoId:
          number,
      ) => {
        setSavedIds(
          (current) => {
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
      },
      [],
    );

  const unseen =
    useMemo(
      () =>
        bandi
          .filter(
            (bando) =>
              bando.status ===
                'active' &&
              bando.isNew &&
              !seenIds.has(
                bando.id,
              ),
          )
          .sort(
            (a, b) =>
              b.id -
              a.id,
          ),
      [
        bandi,
        seenIds,
      ],
    );

  const recentlyViewed =
    useMemo(
      () => {
        const cutoff =
          Date.now() -
          RECENTLY_VIEWED_WINDOW_MS;

        return bandi
          .filter(
            (bando) =>
              (
                viewedAtById[
                  bando.id
                ] ??
                0
              ) >=
              cutoff,
          )
          .sort(
            (a, b) =>
              (
                viewedAtById[
                  b.id
                ] ??
                0
              ) -
              (
                viewedAtById[
                  a.id
                ] ??
                0
              ),
          );
      },
      [
        bandi,
        viewedAtById,
      ],
    );

  const unseenSignature =
    useMemo(
      () =>
        getUnseenSignature(
          unseen,
        ),
      [
        unseen,
      ],
    );

  const reviewQueue =
    useMemo(
      () => {
        if (
          !reviewFocusId
        ) {
          return unseen;
        }

        const focused =
          unseen.find(
            (bando) =>
              bando.id ===
              reviewFocusId,
          );

        if (
          !focused
        ) {
          return unseen;
        }

        return [
          focused,
          ...unseen.filter(
            (bando) =>
              bando.id !==
              reviewFocusId,
          ),
        ];
      },
      [
        reviewFocusId,
        unseen,
      ],
    );

  useEffect(
    () => {
      setBandiReviewImmersive(
        reviewOpen,
      );

      return () => {
        setBandiReviewImmersive(
          false,
        );
      };
    },
    [
      reviewOpen,
    ],
  );

  useEffect(
    () => {
      if (
        !stateReady ||
        autoReviewHandledRef.current
      ) {
        return;
      }

      autoReviewHandledRef.current =
        true;

      /*
       * Subito dopo la prima configurazione entriamo SEMPRE in Home.
       * I nuovi bandi restano nel CTA centrale: la review si apre solo
       * se l'utente lo tocca. Se chiude l'app senza aprirli, al successivo
       * vero avvio la review automatica torna disponibile.
       */
      if (
        skipInitialReview
      ) {
        autoReviewPresentedUsersThisRuntime.add(
          userKey,
        );

        setInitialReviewResolved(
          true,
        );

        return;
      }

      /*
       * La review automatica appare una volta per vero avvio/sessione.
       * Un bando che arriva mentre l'utente è già dentro resta invece nella
       * sezione alta della Home e non interrompe la navigazione.
       */
      if (
        autoReviewPresentedUsersThisRuntime.has(
          userKey,
        )
      ) {
        setInitialReviewResolved(
          true,
        );

        return;
      }

      autoReviewPresentedUsersThisRuntime.add(
        userKey,
      );

      if (
        unseen.length >
          0 &&
        unseenSignature !==
          dismissedReviewSignature
      ) {
        setReviewFocusId(
          null,
        );

        setReviewOpen(
          true,
        );
      }

      /*
       * reviewOpen e questo flag vengono aggiornati nello stesso
       * ciclo React. L'Index può quindi montare la Home e l'overlay
       * della review insieme, senza mostrare prima una schermata
       * intermedia per un frame.
       */
      setInitialReviewResolved(
        true,
      );
    },
    [
      dismissedReviewSignature,
      skipInitialReview,
      stateReady,
      unseen.length,
      unseenSignature,
      userKey,
    ],
  );

  const markBandoNotificationRead =
    useCallback(
      (
        bandoId:
          number,
      ) => {
        setNotifications(
          (current) =>
            current.map(
              (notification) =>
                notification
                  .action
                  ?.destination
                  .bandoId ===
                bandoId
                  ? {
                      ...notification,
                      read:
                        true,
                    }
                  : notification,
            ),
        );
      },
      [],
    );

  const reviewBando =
    useCallback(
      (
        bando:
          Bando,
      ) => {
        markSeen(
          bando.id,
        );

        markBandoNotificationRead(
          bando.id,
        );
      },
      [
        markBandoNotificationRead,
        markSeen,
      ],
    );

  const openBando =
    useCallback(
      (
        bando:
          Bando,
      ) => {
        const isStillNew =
          bando.status ===
            'active' &&
          bando.isNew &&
          !seenIds.has(
            bando.id,
          );

        if (
          isStillNew
        ) {
          setReviewFocusId(
            bando.id,
          );

          setReviewOpen(
            true,
          );

          return;
        }

        setSelected(
          bando,
        );
      },
      [
        markViewed,
        seenIds,
      ],
    );

  const openBandoFromReview =
    useCallback(
      (
        bando:
          Bando,
      ) => {
        /*
         * Il dettaglio resta sopra la review: non chiudiamo reviewOpen.
         * Lo stato visto viene gestito dalla review mentre l'utente attraversa
         * le card, quindi qui ci limitiamo a registrare apertura e notifica.
         */
        markBandoNotificationRead(
          bando.id,
        );

        markViewed(
          bando.id,
        );

        setSelected(
          bando,
        );
      },
      [
        markBandoNotificationRead,
        markViewed,
      ],
    );

  function closeDetail() {
    setSelected(
      null,
    );
  }

  function openReviewFromHome() {
    if (
      unseen.length ===
      0
    ) {
      return;
    }

    setReviewFocusId(
      null,
    );

    setReviewOpen(
      true,
    );
  }

  function dismissReviewToHome() {
    const signature =
      getUnseenSignature(
        unseen,
      );

    dismissedReviewSignaturesThisRuntime.set(
      userKey,
      signature,
    );

    setDismissedReviewSignature(
      signature,
    );

    setReviewOpen(
      false,
    );

    setReviewFocusId(
      null,
    );

    setHomeEntranceVersion(
      (current) =>
        current + 1,
    );
  }

  function finishReview() {
    dismissedReviewSignaturesThisRuntime.delete(
      userKey,
    );

    setDismissedReviewSignature(
      '',
    );

    setReviewOpen(
      false,
    );

    setReviewFocusId(
      null,
    );

    setHomeEntranceVersion(
      (current) =>
        current + 1,
    );
  }

  function simulateBando() {
    const source =
      simulatedBandi[
        simIndex %
          simulatedBandi.length
      ];

    const id =
      Date.now();

    const item:
      Bando = {
      ...source,

      id,

      status:
        'active',

      isNew:
        true,
    };

    const notification:
      AiditNotification = {
      id:
        `notification-${id}`,

      type:
        'bando',

      title:
        'Nuovo bando trovato',

      message:
        `${item.title} potrebbe essere adatto alla tua azienda.`,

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
            id,
        },
      },
    };

    setBandi(
      (current) => {
        const next = [
          item,
          ...current,
        ];

        persistDemoBandi(
          next,
        );

        return next;
      },
    );

    setNotifications(
      (current) => [
        notification,
        ...current,
      ],
    );

    setSimIndex(
      (current) =>
        current + 1,
    );

    setToastKey(
      (current) =>
        current + 1,
    );

    setToast(
      true,
    );

    setTimeout(
      () =>
        setToast(
          false,
        ),
      2600,
    );
  }

  function markNotificationRead(
    notificationId:
      string,
  ) {
    setNotifications(
      (current) =>
        current.map(
          (notification) =>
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
      (current) =>
        current.map(
          (notification) => ({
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

    const bando =
      bandi.find(
        (item) =>
          item.id ===
          destination.bandoId,
      );

    setNotificationsOpen(
      false,
    );

    if (
      !bando
    ) {
      setTimeout(
        () =>
          Alert.alert(
            'Bando non disponibile',
            'Questo bando non è più disponibile nella demo.',
          ),
        260,
      );

      return;
    }

    /*
     * La campanella è uno storico notifiche: toccando una notifica
     * relativa a un bando apriamo direttamente quel bando.
     * Chiuderla e aspettare la fine della sua animazione evita che
     * dettaglio/review compaiano sotto al pannello ancora in uscita.
     */
    setTimeout(
      () => {
        markSeen(
          bando.id,
        );

        markBandoNotificationRead(
          bando.id,
        );

        markViewed(
          bando.id,
        );

        setSelected(
          bando,
        );
      },
      270,
    );
  }

  const unreadCount =
    notifications.filter(
      (notification) =>
        !notification.read,
    ).length;

  return {
    width,
    height,

    bandi,
    unseen,
    recentlyViewed,
    savedIds,

    selected,

    notifications,
    notificationsOpen,

    reviewOpen,
    reviewQueue,
    homeEntranceVersion,

    stateReady,
    initialReviewResolved,

    toast,
    toastKey,

    unreadCount,

    setNotificationsOpen,

    openBando,
    toggleSaved,
    openReviewFromHome,
    simulateBando,

    reviewBando,
    openBandoFromReview,
    dismissReviewToHome,
    finishReview,

    closeDetail,

    markNotificationRead,
    markAllNotificationsRead,
    handleNotificationAction,
  };
}