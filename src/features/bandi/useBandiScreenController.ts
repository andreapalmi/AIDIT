import { useAuth } from '@/context/AuthContext';
import {
    Bando,
} from '@/data/demo-bandi';
import {
    AiditNotification,
    AiditNotificationDestination,
} from '@/data/demo-notifications';
import { setBandiReviewImmersive } from '@/lib/aidit-ui-state';
import { db } from '@/lib/firebase';
import { subscribeToOpportunities } from '@/services/opportunities';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    arrayUnion,
    doc,
    getDoc,
    onSnapshot,
    serverTimestamp,
    setDoc,
} from 'firebase/firestore';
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

/*
 * Stato solo di sessione.
 *
 * Si azzera con un vero reload/riavvio del runtime JS,
 * ma non quando l'utente cambia tab e torna su Bandi.
 */
const autoReviewPresentedUsersThisRuntime =
    new Set<string>();

const RECENTLY_VIEWED_WINDOW_MS =
    7 *
    24 *
    60 *
    60 *
    1000;

type ViewedAtById =
    Record<
        string,
        number
    >;

function parseSeenIds(
    value: unknown,
) {
    const result =
        new Set<number>();

    if (!Array.isArray(value)) {
        return result;
    }

    value.forEach(
        (item) => {
            if (
                typeof item ===
                    'number' &&
                Number.isFinite(item)
            ) {
                result.add(item);
            }
        },
    );

    return result;
}

function parseViewedAtById(
    value: unknown,
): ViewedAtById {
    const result:
        ViewedAtById =
            {};

    if (
        !value ||
        typeof value !==
            'object' ||
        Array.isArray(value)
    ) {
        return result;
    }

    Object.entries(value).forEach(
        ([
            key,
            timestamp,
        ]) => {
            if (
                Number.isFinite(
                    Number(key),
                ) &&
                typeof timestamp ===
                    'number' &&
                Number.isFinite(
                    timestamp,
                )
            ) {
                result[key] =
                    timestamp;
            }
        },
    );

    return result;
}

function mergeViewedAtById(
    first: ViewedAtById,
    second: ViewedAtById,
) {
    const merged = {
        ...first,
    };

    Object.entries(second).forEach(
        ([
            key,
            timestamp,
        ]) => {
            merged[key] =
                Math.max(
                    merged[key] ?? 0,
                    timestamp,
                );
        },
    );

    return merged;
}

const dismissedReviewSignaturesThisRuntime =
    new Map<
        string,
        string
    >();

/*
 * Modalità SOLO Development.
 *
 * Avviando Expo con:
 *
 * EXPO_PUBLIC_AIDIT_FORCE_REMOTE_NEW=true
 *
 * tutti i bandi REALI attivi ricevuti nel primo snapshot
 * Firestore vengono trattati nuovamente come "non visti".
 *
 * In Release questa modalità non può attivarsi.
 */
const FORCE_REMOTE_NEW_IN_DEV =
    __DEV__ &&
    process.env
        .EXPO_PUBLIC_AIDIT_FORCE_REMOTE_NEW ===
        'true';

export function useBandiScreenController({
    skipInitialReview =
        false,
}: {
    skipInitialReview?:
        boolean;
} = {}) {
    const {
        user,
    } =
        useAuth();

    const {
        width,
        height,
    } =
        useWindowDimensions();

    const userKey =
        user?.uid ??
        'guest';

    const [
        bandi,
        setBandi,
    ] =
        useState<
            Bando[]
        >(
            [],
        );

    const [
        seenIds,
        setSeenIds,
    ] =
        useState<
            Set<number>
        >(
            getDefaultSeenIds,
        );

    const [
        viewedAtById,
        setViewedAtById,
    ] =
        useState<
            ViewedAtById
        >(
            {},
        );

    const [
        stateReady,
        setStateReady,
    ] =
        useState(
            false,
        );

    /*
     * Prima era questo il problema:
     *
     * stateReady diventava true prima dell'arrivo di Firestore,
     * quindi la review decideva che non esistevano nuovi bandi.
     *
     * remoteReady diventa true solo dopo il PRIMO snapshot remoto
     * (o dopo un errore Firestore), quindi la decisione iniziale
     * viene presa sui dati veri.
     */
    const [
        remoteReady,
        setRemoteReady,
    ] =
        useState(
            false,
        );

    const [
        initialReviewResolved,
        setInitialReviewResolved,
    ] =
        useState(
            false,
        );

    const [
        dismissedReviewSignature,
        setDismissedReviewSignature,
    ] =
        useState(
            '',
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
        selected,
        setSelected,
    ] =
        useState<
            Bando | null
        >(
            null,
        );

    const [
        notifications,
        setNotifications,
    ] =
        useState<
            AiditNotification[]
        >(
            [],
        );

    const [
        notificationsOpen,
        setNotificationsOpen,
    ] =
        useState(
            false,
        );

    const [
        reviewOpen,
        setReviewOpen,
    ] =
        useState(
            false,
        );

    const [
        homeEntranceVersion,
        setHomeEntranceVersion,
    ] =
        useState(
            0,
        );

    const [
        reviewFocusId,
        setReviewFocusId,
    ] =
        useState<
            number | null
        >(
            null,
        );

    const autoReviewHandledRef =
        useRef(
            false,
        );

    const seenStorageKey =
        useMemo(
            () =>
                `aidit-seen-bandi:${userKey}`,

            [
                userKey,
            ],
        );

    const viewedAtStorageKey =
        useMemo(
            () =>
                `aidit-viewed-bandi:${userKey}`,

            [
                userKey,
            ],
        );

    const progressRef =
        useMemo(
            () =>
                user
                    ? doc(
                          db,
                          'userBandiProgress',
                          user.uid,
                      )
                    : null,

            [
                user,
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

            setRemoteReady(
                false,
            );

            setInitialReviewResolved(
                false,
            );

            setBandi(
                [],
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
                ) ??
                    '',
            );

            void (
                async () => {
                    let localSeen =
                        getDefaultSeenIds();

                    let localViewedAt:
                        ViewedAtById =
                            {};

                    try {
                        const [
                            rawSeen,
                            rawViewedAt,
                        ] =
                            await Promise.all([
                                AsyncStorage.getItem(
                                    seenStorageKey,
                                ),

                                AsyncStorage.getItem(
                                    viewedAtStorageKey,
                                ),
                            ]);

                        /*
                         * Pulizia definitiva del vecchio catalogo demo.
                         * Non viene più letto né ripristinato: Firestore è
                         * l'unica fonte dei bandi mostrati nell'app.
                         */
                        void AsyncStorage.removeItem(
                            `aidit-demo-bandi:${userKey}`,
                        );

                        if (rawSeen) {
                            const parsed:
                                unknown =
                                    JSON.parse(
                                        rawSeen,
                                    );

                            parseSeenIds(
                                parsed,
                            ).forEach(
                                (id) =>
                                    localSeen.add(
                                        id,
                                    ),
                            );
                        }

                        if (rawViewedAt) {
                            localViewedAt =
                                parseViewedAtById(
                                    JSON.parse(
                                        rawViewedAt,
                                    ),
                                );
                        }
                    } catch (error) {
                        console.warn(
                            'AIDIT: impossibile leggere lo stato locale dei bandi.',
                            error,
                        );
                    }

                    let remoteSeen =
                        new Set<number>();

                    let remoteViewedAt:
                        ViewedAtById =
                            {};

                    if (
                        progressRef &&
                        !FORCE_REMOTE_NEW_IN_DEV
                    ) {
                        try {
                            const snapshot =
                                await getDoc(
                                    progressRef,
                                );

                            if (
                                snapshot.exists()
                            ) {
                                const data =
                                    snapshot.data();

                                remoteSeen =
                                    parseSeenIds(
                                        data.seenIds,
                                    );

                                remoteViewedAt =
                                    parseViewedAtById(
                                        data.viewedAtById,
                                    );
                            }
                        } catch (error) {
                            /*
                             * La sincronizzazione cloud è aggiuntiva: se non
                             * è raggiungibile, conserviamo integralmente lo
                             * stato locale già esistente sul dispositivo.
                             */
                            console.warn(
                                'AIDIT: stato bandi cloud non disponibile, uso la cache locale.',
                                error,
                            );
                        }
                    }

                    const mergedSeen =
                        new Set<number>([
                            ...localSeen,
                            ...remoteSeen,
                        ]);

                    const mergedViewedAt =
                        mergeViewedAtById(
                            localViewedAt,
                            remoteViewedAt,
                        );

                    if (!mounted) {
                        return;
                    }

                    setSeenIds(
                        mergedSeen,
                    );

                    setViewedAtById(
                        mergedViewedAt,
                    );

                    void AsyncStorage.setItem(
                        seenStorageKey,
                        JSON.stringify([
                            ...mergedSeen,
                        ]),
                    );

                    void AsyncStorage.setItem(
                        viewedAtStorageKey,
                        JSON.stringify(
                            mergedViewedAt,
                        ),
                    );

                    /*
                     * Migrazione trasparente: alla prima apertura della nuova
                     * versione, ciò che il dispositivo conosce già come visto
                     * viene unito allo stato dell'account. Non sovrascriviamo
                     * mai i seenIds remoti: arrayUnion mantiene anche eventuali
                     * visualizzazioni provenienti da un altro dispositivo.
                     */
                    if (
                        progressRef &&
                        user &&
                        !FORCE_REMOTE_NEW_IN_DEV
                    ) {
                        const seenValues =
                            [
                                ...mergedSeen,
                            ];

                        const progressPayload = {
                            uid:
                                user.uid,

                            seenIds:
                                seenValues.length >
                                0
                                    ? arrayUnion(
                                          ...seenValues,
                                      )
                                    : [],

                            viewedAtById:
                                mergedViewedAt,

                            updatedAt:
                                serverTimestamp(),
                        };

                        void setDoc(
                            progressRef,
                            progressPayload,
                            {
                                merge:
                                    true,
                            },
                        ).catch(
                            (error) => {
                                console.warn(
                                    "AIDIT: impossibile migrare lo stato bandi sull'account.",
                                    error,
                                );
                            },
                        );
                    }

                    setDismissedReviewSignature(
                        dismissedReviewSignaturesThisRuntime.get(
                            userKey,
                        ) ??
                            '',
                    );

                    if (mounted) {
                        setStateReady(
                            true,
                        );
                    }
                }
            )();

            return () => {
                mounted =
                    false;
            };
        },

        [
            progressRef,
            seenStorageKey,
            user,
            userKey,
            viewedAtStorageKey,
        ],
    );

    /*
     * Aggiornamenti dello stato personale provenienti da altri dispositivi.
     * La cache locale rimane attiva, ma l'account Firebase è il punto comune
     * tra iPhone e web. Usiamo sempre una UNION, quindi uno stato "visto" non
     * può tornare accidentalmente "nuovo" per una scrittura più vecchia.
     */
    useEffect(
        () => {
            if (
                !progressRef ||
                !stateReady ||
                FORCE_REMOTE_NEW_IN_DEV
            ) {
                return;
            }

            return onSnapshot(
                progressRef,
                (snapshot) => {
                    if (
                        !snapshot.exists()
                    ) {
                        return;
                    }

                    const data =
                        snapshot.data();

                    const incomingSeen =
                        parseSeenIds(
                            data.seenIds,
                        );

                    const incomingViewedAt =
                        parseViewedAtById(
                            data.viewedAtById,
                        );

                    setSeenIds(
                        (current) => {
                            const next =
                                new Set([
                                    ...current,
                                    ...incomingSeen,
                                ]);

                            if (
                                next.size ===
                                current.size
                            ) {
                                return current;
                            }

                            void AsyncStorage.setItem(
                                seenStorageKey,
                                JSON.stringify([
                                    ...next,
                                ]),
                            );

                            return next;
                        },
                    );

                    setViewedAtById(
                        (current) => {
                            const next =
                                mergeViewedAtById(
                                    current,
                                    incomingViewedAt,
                                );

                            const changed =
                                Object.entries(
                                    next,
                                ).some(
                                    ([
                                        key,
                                        timestamp,
                                    ]) =>
                                        current[key] !==
                                        timestamp,
                                );

                            if (!changed) {
                                return current;
                            }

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
                (error) => {
                    console.warn(
                        'AIDIT: sincronizzazione stato bandi account non disponibile.',
                        error,
                    );
                },
            );
        },

        [
            progressRef,
            seenStorageKey,
            stateReady,
            viewedAtStorageKey,
        ],
    );

    /*
     * Catalogo reale Firestore.
     *
     * La decisione "apro subito i nuovi bandi oppure Home?"
     * NON viene più presa prima di questo primo snapshot.
     */
    useEffect(
        () => {
            if (
                !user ||
                !stateReady
            ) {
                return;
            }

            let firstSnapshot =
                true;

            const unsubscribe =
                subscribeToOpportunities(
                    (
                        items,
                    ) => {
                        setBandi(
                            items,
                        );

                        if (
                            !firstSnapshot
                        ) {
                            return;
                        }

                        firstSnapshot =
                            false;

                        /*
                         * Modalità utile adesso durante lo sviluppo:
                         * i record Firestore restano invariati, ma sul
                         * dispositivo vengono dimenticati i "visti"
                         * relativi ai bandi reali attivi.
                         */
                        if (
                            FORCE_REMOTE_NEW_IN_DEV
                        ) {
                            const remoteActiveIds =
                                new Set(
                                    items
                                        .filter(
                                            (
                                                bando,
                                            ) =>
                                                bando.status ===
                                                'active',
                                        )
                                        .map(
                                            (
                                                bando,
                                            ) =>
                                                bando.id,
                                        ),
                                );

                            setSeenIds(
                                (
                                    current,
                                ) => {
                                    const next =
                                        new Set(
                                            [
                                                ...current,
                                            ].filter(
                                                (
                                                    id,
                                                ) =>
                                                    !remoteActiveIds.has(
                                                        id,
                                                    ),
                                            ),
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

                            setViewedAtById(
                                (
                                    current,
                                ) => {
                                    const next = {
                                        ...current,
                                    };

                                    remoteActiveIds.forEach(
                                        (
                                            id,
                                        ) => {
                                            delete next[
                                                id
                                            ];
                                        },
                                    );

                                    void AsyncStorage.setItem(
                                        viewedAtStorageKey,

                                        JSON.stringify(
                                            next,
                                        ),
                                    );

                                    return next;
                                },
                            );

                            dismissedReviewSignaturesThisRuntime.delete(
                                userKey,
                            );

                            autoReviewPresentedUsersThisRuntime.delete(
                                userKey,
                            );

                            setDismissedReviewSignature(
                                '',
                            );
                        }

                        setRemoteReady(
                            true,
                        );
                    },

                    (
                        error,
                    ) => {
                        console.warn(
                            'AIDIT: impossibile sincronizzare i bandi reali.',

                            error,
                        );

                        /*
                         * Firestore non deve lasciare l'app bloccata
                         * sulla schermata iniziale.
                         */
                        if (
                            firstSnapshot
                        ) {
                            firstSnapshot =
                                false;

                            setRemoteReady(
                                true,
                            );
                        }
                    },
                );

            return unsubscribe;
        },

        [
            seenStorageKey,
            stateReady,
            user,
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
                    (
                        current,
                    ) => {
                        const next = {
                            ...current,

                            [
                                bandoId
                            ]:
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

                if (
                    progressRef &&
                    user &&
                    !FORCE_REMOTE_NEW_IN_DEV
                ) {
                    void setDoc(
                        progressRef,
                        {
                            uid:
                                user.uid,

                            viewedAtById: {
                                [
                                    bandoId
                                ]:
                                    viewedAt,
                            },

                            updatedAt:
                                serverTimestamp(),
                        },
                        {
                            merge:
                                true,
                        },
                    ).catch(
                        (error) => {
                            console.warn(
                                'AIDIT: impossibile sincronizzare il bando visualizzato.',
                                error,
                            );
                        },
                    );
                }
            },

            [
                progressRef,
                user,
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
                    (
                        current,
                    ) => {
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

                if (
                    progressRef &&
                    user &&
                    !FORCE_REMOTE_NEW_IN_DEV
                ) {
                    void setDoc(
                        progressRef,
                        {
                            uid:
                                user.uid,

                            seenIds:
                                arrayUnion(
                                    bandoId,
                                ),

                            updatedAt:
                                serverTimestamp(),
                        },
                        {
                            merge:
                                true,
                        },
                    ).catch(
                        (error) => {
                            console.warn(
                                'AIDIT: impossibile sincronizzare il bando visto.',
                                error,
                            );
                        },
                    );
                }
            },

            [
                markViewed,
                progressRef,
                seenStorageKey,
                user,
            ],
        );

    const toggleSaved =
        useCallback(
            (
                bandoId:
                    number,
            ) => {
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
            },

            [],
        );

    const unseen =
        useMemo(
            () =>
                bandi
                    .filter(
                        (
                            bando,
                        ) =>
                            bando.status ===
                                'active' &&
                            bando.isNew &&
                            !seenIds.has(
                                bando.id,
                            ),
                    )
                    .sort(
                        (
                            a,
                            b,
                        ) =>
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
                        (
                            bando,
                        ) =>
                            (
                                viewedAtById[
                                    bando.id
                                ] ??
                                0
                            ) >=
                            cutoff,
                    )
                    .sort(
                        (
                            a,
                            b,
                        ) =>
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
                        (
                            bando,
                        ) =>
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
                        (
                            bando,
                        ) =>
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

    /*
     * Review automatica iniziale.
     *
     * Per un utente normale aspettiamo:
     * 1. AsyncStorage;
     * 2. primo snapshot Firestore;
     * 3. solo allora decidiamo.
     *
     * È la correzione del comportamento che vedevi in Release:
     * Home prima, bandi nuovi disponibili solo premendo il CTA.
     */
    useEffect(
        () => {
            if (
                !stateReady ||
                (
                    !skipInitialReview &&
                    Boolean(
                        user,
                    ) &&
                    !remoteReady
                ) ||
                autoReviewHandledRef.current
            ) {
                return;
            }

            autoReviewHandledRef.current =
                true;

            /*
             * Solo il primissimo ingresso proveniente dal setup
             * deve continuare ad andare direttamente in Home.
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
             * Una sola review automatica per runtime.
             * Un nuovo bando arrivato mentre l'utente sta già usando
             * AIDIT non gli salta davanti all'improvviso.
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

            setInitialReviewResolved(
                true,
            );
        },

        [
            dismissedReviewSignature,
            remoteReady,
            skipInitialReview,
            stateReady,
            unseen.length,
            unseenSignature,
            user,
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
                    (
                        current,
                    ) =>
                        current.map(
                            (
                                notification,
                            ) =>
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
                 * Il dettaglio resta sopra la review.
                 * Lo stato visto viene gestito mentre si attraversano
                 * le card della review.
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
            (
                current,
            ) =>
                current +
                1,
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
            (
                current,
            ) =>
                current +
                1,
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

        const bando =
            bandi.find(
                (
                    item,
                ) =>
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

                        'Questo bando non è più disponibile.',
                    ),

                260,
            );

            return;
        }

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
            (
                notification,
            ) =>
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

        unreadCount,

        setNotificationsOpen,

        openBando,
        toggleSaved,
        openReviewFromHome,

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