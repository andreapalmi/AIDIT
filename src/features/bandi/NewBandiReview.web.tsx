import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type CSSProperties,
} from 'react';

import {
    SymbolView,
} from 'expo-symbols';

import {
    ConfindustriaLogo,
} from '@/components/branding/ConfindustriaLogo';

import {
    Bando,
} from '@/data/demo-bandi';

import {
    setBandiReviewImmersive,
} from '@/lib/aidit-ui-state';

import {
    setAiditWebBandiSurfaceReady,
} from '@/lib/aidit-web-surface-state';

import {
    ReviewBandoCard,
} from './ReviewBandoCard';

import {
    ReviewCompletionPage,
} from './ReviewCompletionPage';

import styles from './NewBandiReview.web.module.css';

const PROGRESS_WIDTH = 92;

const DESKTOP_BREAKPOINT = 980;

const MOBILE_GAP = 48;

const REVIEW_PASS_THRESHOLD =
  0.28;

const COMPLETION_PASS_THRESHOLD =
  0.62;

const DESKTOP_MOVE_MS =
  540;

const EXIT_HANDOFF_MS =
  190;

const useClientLayoutEffect =
  typeof window === 'undefined'
    ? useEffect
    : useLayoutEffect;

function clamp(
  value: number,
  min: number,
  max: number,
) {
  return Math.max(
    min,
    Math.min(
      max,
      value,
    ),
  );
}

export function NewBandiReview({
  bandi,
  savedIds,
  width,
  height,
  onToggleSaved,
  onReviewed,
  onOpenBando,
  onBackHome,
  onFinished,
}: {
  bandi:
    Bando[];

  savedIds:
    Set<number>;

  width:
    number;

  height:
    number;

  onToggleSaved:
    (
      bandoId: number,
    ) => void;

  onReviewed:
    (
      bando: Bando,
    ) => void;

  onOpenBando:
    (
      bando: Bando,
    ) => void;

  onBackHome:
    () => void;

  onFinished:
    () => void;
}) {
  const [
    session,
  ] =
    useState<Bando[]>(
      () => [
        ...bandi,
      ],
    );

  const [
    showCards,
    setShowCards,
  ] =
    useState(
      bandi.length === 0,
    );

  const [
    showControls,
    setShowControls,
  ] =
    useState(
      bandi.length === 0,
    );

  const [
    entranceReady,
    setEntranceReady,
  ] =
    useState(
      bandi.length === 0,
    );

  const [
    finishing,
    setFinishing,
  ] =
    useState(false);

  const [
    showCompletion,
    setShowCompletion,
  ] =
    useState(
      bandi.length === 0,
    );

  const [
    leaving,
    setLeaving,
  ] =
    useState(false);

  const [
    currentIndex,
    setCurrentIndex,
  ] =
    useState(0);

  const [
    desktopMoving,
    setDesktopMoving,
  ] =
    useState(false);

  const mobileScrollerRef =
    useRef<
      HTMLDivElement | null
    >(
      null,
    );

  const mobileCardRefs =
    useRef<
      Array<
        HTMLDivElement | null
      >
    >(
      [],
    );

  const mobileStyledIndicesRef =
    useRef(
      new Set<number>(),
    );

  const reviewedIdsRef =
    useRef(
      new Set<number>(),
    );

  const transitionLockedRef =
    useRef(
      bandi.length === 0,
    );

  const currentIndexRef =
    useRef(
      0,
    );

  const desktopMoveTimerRef =
    useRef<
      ReturnType<
        typeof setTimeout
      > |
      null
    >(
      null,
    );

  const leaveTimerRef =
    useRef<
      ReturnType<
        typeof setTimeout
      > |
      null
    >(
      null,
    );

  const completionTimersRef =
    useRef<
      ReturnType<
        typeof setTimeout
      >[]
    >(
      [],
    );

  const total =
    session.length;

  const isDesktop =
    width >=
    DESKTOP_BREAKPOINT;

  const cardWidth =
    isDesktop
      ? Math.min(
          400,

          Math.max(
            368,
            width * 0.26,
          ),
        )
      : Math.min(
          326,

          Math.max(
            292,
            width - 88,
          ),
        );

  const cardHeight =
    isDesktop
      ? Math.min(
          416,

          Math.max(
            380,
            height * 0.435,
          ),
        )
      : Math.min(
          344,

          Math.max(
            326,
            height * 0.38,
          ),
        );

  const cardStageHeight =
    cardHeight + 36;

  const cardStageTop =
    Math.round(
      height / 2 -
      cardStageHeight / 2,
    );

  const mobileSidePadding =
    Math.max(
      0,

      (
        width -
        cardWidth
      ) / 2,
    );

  const mobileSnapInterval =
    cardWidth +
    MOBILE_GAP;

  const mobileSwipeHintRight =
    Math.max(
      4,

      mobileSidePadding -
      32,
    );

  const desktopStep =
    Math.min(
      535,

      Math.max(
        465,
        width * 0.33,
      ),
    );

  const introTitleOffset =
    Math.max(
      220,

      Math.min(
        310,
        height * 0.34,
      ),
    );

  const newBandiLabel =
    total === 1
      ? '1 nuovo bando'
      : `${total} nuovi bandi`;

  const titleMotionStyle =
    useMemo(
      () => ({
        '--aidit-title-offset':
          `${introTitleOffset}px`,
      }) as CSSProperties,

      [
        introTitleOffset,
      ],
    );

  const markReviewedOnce =
    useCallback(
      (
        bando:
          Bando |
          undefined,
      ) => {
        if (
          !bando ||
          reviewedIdsRef.current.has(
            bando.id,
          )
        ) {
          return;
        }

        reviewedIdsRef.current.add(
          bando.id,
        );

        onReviewed(
          bando,
        );
      },

      [
        onReviewed,
      ],
    );

  /*
   * IMPORTANTISSIMO.
   *
   * Lo facciamo in layout phase e non in
   * useEffect.
   *
   * Quindi il browser non può dipingere:
   *
   * review + sidebar
   *
   * neanche per un singolo frame.
   */
  useClientLayoutEffect(
    () => {
      setAiditWebBandiSurfaceReady(
        true,
      );

      setBandiReviewImmersive(
        true,
      );

      return () => {
        setBandiReviewImmersive(
          false,
        );
      };
    },
    [],
  );

  const progressWidth =
    useMemo(
      () => {
        if (
          total <= 1
        ) {
          return PROGRESS_WIDTH;
        }

        const normalized =
          clamp(
            currentIndex /
            (
              total - 1
            ),

            0,
            1,
          );

        return (
          PROGRESS_WIDTH /
          total +
          (
            PROGRESS_WIDTH -
            PROGRESS_WIDTH /
            total
          ) *
          normalized
        );
      },

      [
        currentIndex,
        total,
      ],
    );

  const startCompletionTransition =
    useCallback(
      () => {
        if (
          transitionLockedRef.current ||
          finishing ||
          showCompletion
        ) {
          return;
        }

        transitionLockedRef.current =
          true;

        markReviewedOnce(
          session[
            total - 1
          ],
        );

        setFinishing(
          true,
        );

        const showTimer =
          setTimeout(
            () => {
              setShowCompletion(
                true,
              );
            },

            105,
          );

        const finishTimer =
          setTimeout(
            () => {
              setFinishing(
                false,
              );
            },

            520,
          );

        completionTimersRef.current.push(
          showTimer,
          finishTimer,
        );
      },

      [
        finishing,
        markReviewedOnce,
        session,
        showCompletion,
        total,
      ],
    );

  /*
   * DESKTOP.
   *
   * Qui NON esiste più scrollLeft.
   * Cambiamo semplicemente indice.
   *
   * Il browser anima poi le 3-5 card
   * tramite CSS transform.
   */
  function moveDesktop(
    direction:
      -1 | 1,
  ) {
    if (
      !entranceReady ||
      finishing ||
      showCompletion ||
      desktopMoving ||
      total <= 0
    ) {
      return;
    }

    if (
      direction === 1 &&
      currentIndex >=
        total - 1
    ) {
      startCompletionTransition();

      return;
    }

    const nextIndex =
      clamp(
        currentIndex +
        direction,

        0,
        total - 1,
      );

    if (
      nextIndex ===
      currentIndex
    ) {
      return;
    }

    if (
      direction === 1
    ) {
      markReviewedOnce(
        session[
          nextIndex
        ],
      );
    }

    currentIndexRef.current =
      nextIndex;

    setDesktopMoving(
      true,
    );

    setCurrentIndex(
      nextIndex,
    );

    if (
      desktopMoveTimerRef.current
    ) {
      clearTimeout(
        desktopMoveTimerRef.current,
      );
    }

    desktopMoveTimerRef.current =
      setTimeout(
        () => {
          setDesktopMoving(
            false,
          );
        },

        DESKTOP_MOVE_MS,
      );
  }

  /*
   * Mobile/tablet mantengono invece
   * lo swipe touch.
   *
   * Anche qui non aggiorniamo più 361 card:
   * tocchiamo solo le 3/4 vicine alla viewport.
   */
  function updateMobileVisuals(
    offsetX:
      number,
  ) {
    if (
      isDesktop ||
      total <= 0
    ) {
      return;
    }

    const progress =
      Math.max(
        0,

        offsetX /
        mobileSnapInterval,
      );

    const furthestPassedIndex =
      Math.min(
        total - 1,

        Math.max(
          0,

          Math.floor(
            progress +
            (
              1 -
              REVIEW_PASS_THRESHOLD
            ),
          ),
        ),
      );

    for (
      let index = 1;

      index <=
      furthestPassedIndex;

      index += 1
    ) {
      markReviewedOnce(
        session[
          index
        ],
      );
    }

    const nearestIndex =
      clamp(
        Math.round(
          progress,
        ),

        0,

        Math.max(
          0,
          total - 1,
        ),
      );

    if (
      nearestIndex !==
      currentIndexRef.current
    ) {
      currentIndexRef.current =
        nearestIndex;

      setCurrentIndex(
        nearestIndex,
      );
    }

    const baseIndex =
      Math.floor(
        progress,
      );

    const nextStyled =
      new Set<number>();

    for (
      let index =
        Math.max(
          0,
          baseIndex - 1,
        );

      index <=
        Math.min(
          total - 1,
          baseIndex + 2,
        );

      index += 1
    ) {
      nextStyled.add(
        index,
      );

      const stage =
        mobileCardRefs.current[
          index
        ];

      if (
        !stage
      ) {
        continue;
      }

      const distance =
        Math.min(
          1,

          Math.abs(
            progress -
            index,
          ),
        );

      stage.style.opacity =
        String(
          1 -
          0.14 *
          distance,
        );

      stage.style.transform =
        `translate3d(0, ${2 * distance}px, 0)`;
    }

    mobileStyledIndicesRef.current.forEach(
      (
        index,
      ) => {
        if (
          nextStyled.has(
            index,
          )
        ) {
          return;
        }

        const stage =
          mobileCardRefs.current[
            index
          ];

        if (
          !stage
        ) {
          return;
        }

        stage.style.opacity =
          '0.86';

        stage.style.transform =
          'translate3d(0, 2px, 0)';
      },
    );

    mobileStyledIndicesRef.current =
      nextStyled;

    if (
      transitionLockedRef.current ||
      finishing ||
      showCompletion
    ) {
      return;
    }

    const completionThreshold =
      (
        total -
        1 +
        COMPLETION_PASS_THRESHOLD
      ) *
      mobileSnapInterval;

    if (
      offsetX >=
      completionThreshold
    ) {
      startCompletionTransition();
    }
  }

  /*
   * USCITA.
   *
   * Prima ripristiniamo layout Home + sidebar,
   * ma rimangono COPERTI.
   *
   * Dopo 190ms smontiamo la review.
   *
   * RootLayout continua a tenere davanti
   * il suo handoff veil e poi rivela tutto
   * insieme.
   */
  const leaveReview =
    useCallback(
      (
        callback:
          () => void,
      ) => {
        if (
          leaving
        ) {
          return;
        }

        setBandiReviewImmersive(
          false,
        );

        setLeaving(
          true,
        );

        leaveTimerRef.current =
          setTimeout(
            callback,

            EXIT_HANDOFF_MS,
          );
      },

      [
        leaving,
      ],
    );

  /*
   * STESSI TEMPI INTRO DELLA VERSIONE
   * CHE HAI APPROVATO.
   *
   * Non tocchiamo l'animazione
   * "Nuovi bandi per la tua azienda!".
   */
  useEffect(
    () => {
      if (
        total <= 0
      ) {
        return;
      }

      const cardTimer =
        setTimeout(
          () => {
            setShowCards(
              true,
            );

            markReviewedOnce(
              session[0],
            );
          },

          2440,
        );

      const controlsTimer =
        setTimeout(
          () => {
            setShowControls(
              true,
            );
          },

          2920,
        );

      const readyTimer =
        setTimeout(
          () => {
            setEntranceReady(
              true,
            );
          },

          3260,
        );

      return () => {
        clearTimeout(
          cardTimer,
        );

        clearTimeout(
          controlsTimer,
        );

        clearTimeout(
          readyTimer,
        );
      };
    },

    [
      markReviewedOnce,
      session,
      total,
    ],
  );

  useEffect(
    () => {
      if (
        !showCards ||
        isDesktop ||
        !mobileScrollerRef.current
      ) {
        return;
      }

      const frame =
        requestAnimationFrame(
          () => {
            updateMobileVisuals(
              mobileScrollerRef.current
                ?.scrollLeft ??
                0,
            );
          },
        );

      return () => {
        cancelAnimationFrame(
          frame,
        );
      };
    },

    [
      isDesktop,
      mobileSnapInterval,
      showCards,
      width,
    ],
  );

  /*
   * Frecce fisiche della tastiera
   * continuano a funzionare su PC.
   */
  useEffect(
    () => {
      if (
        !isDesktop
      ) {
        return;
      }

      const handleKeyDown =
        (
          event:
            KeyboardEvent,
        ) => {
          if (
            !entranceReady ||
            finishing ||
            showCompletion
          ) {
            return;
          }

          const target =
            event.target as
              HTMLElement |
              null;

          if (
            target?.matches(
              'input, textarea, select, [contenteditable="true"]',
            )
          ) {
            return;
          }

          if (
            event.key ===
            'ArrowRight'
          ) {
            event.preventDefault();

            moveDesktop(
              1,
            );
          } else if (
            event.key ===
            'ArrowLeft'
          ) {
            event.preventDefault();

            moveDesktop(
              -1,
            );
          }
        };

      window.addEventListener(
        'keydown',
        handleKeyDown,
      );

      return () => {
        window.removeEventListener(
          'keydown',
          handleKeyDown,
        );
      };
    },

    [
      currentIndex,
      desktopMoving,
      entranceReady,
      finishing,
      isDesktop,
      showCompletion,
      total,
    ],
  );

  useEffect(
    () => {
      return () => {
        if (
          desktopMoveTimerRef.current
        ) {
          clearTimeout(
            desktopMoveTimerRef.current,
          );
        }

        if (
          leaveTimerRef.current
        ) {
          clearTimeout(
            leaveTimerRef.current,
          );
        }

        completionTimersRef.current.forEach(
          clearTimeout,
        );
      };
    },

    [],
  );

  /*
   * DESKTOP:
   *
   * NON facciamo session.map(361).
   *
   * Massimo 5.
   */
  const desktopVisibleIndices =
    useMemo(
      () => {
        if (
          !isDesktop ||
          total <= 0
        ) {
          return [];
        }

        const start =
          Math.max(
            0,

            currentIndex - 2,
          );

        const end =
          Math.min(
            total - 1,

            currentIndex + 2,
          );

        return Array.from(
          {
            length:
              end -
              start +
              1,
          },

          (
            _,
            offset,
          ) =>
            start +
            offset,
        );
      },

      [
        currentIndex,
        isDesktop,
        total,
      ],
    );

  function getDesktopStageStyle(
    index:
      number,
  ): CSSProperties {
    const offset =
      index -
      currentIndex;

    const distance =
      Math.abs(
        offset,
      );

    /*
     * CENTRALE
     */
    if (
      distance === 0
    ) {
      return {
        width:
          cardWidth,

        height:
          cardStageHeight,

        opacity:
          1,

        zIndex:
          5,

        pointerEvents:
          'auto',

        filter:
          'saturate(1)',

        transform:
          'translate3d(-50%, 0, 0) scale(1)',
      };
    }

    /*
     * PRECEDENTE / SUCCESSIVO
     */
    if (
      distance === 1
    ) {
      return {
        width:
          cardWidth,

        height:
          cardStageHeight,

        opacity:
          0.5,

        zIndex:
          3,

        pointerEvents:
          'none',

        filter:
          'saturate(0.84)',

        transform:
          `translate3d(calc(-50% + ${offset * desktopStep}px), 18px, 0) scale(0.80)`,
      };
    }

    /*
     * Le ±2 servono soltanto per permettere
     * alla card entrante/uscente di animarsi.
     *
     * Sono già invisibili.
     */
    return {
      width:
        cardWidth,

      height:
        cardStageHeight,

      opacity:
        0,

      zIndex:
        1,

      pointerEvents:
        'none',

      filter:
        'saturate(0.76)',

      transform:
        `translate3d(calc(-50% + ${offset * desktopStep}px), 26px, 0) scale(0.68)`,
    };
  }

  return (
    <div
      className={[
        styles.overlay,

        leaving
          ? styles.overlayLeaving
          : '',
      ]
        .filter(
          Boolean,
        )
        .join(
          ' ',
        )}
    >
      <div
        className={
          styles.background
        }
      />

      <div
        className={
          styles.entranceGlow
        }
      />

      <div
        className={[
          styles.chromeContent,

          finishing ||
          showCompletion ||
          leaving
            ? styles.reviewExiting
            : '',
        ]
          .filter(
            Boolean,
          )
          .join(
            ' ',
          )}
      >
        <div
          className={
            styles.headerArea
          }
        >
          <div
            className={
              styles.brand
            }
          >
            <ConfindustriaLogo
              tone="aidit"
              style={{
                width:
                  22,

                height:
                  22,
              }}
            />

            <span
              className={
                styles.brandText
              }
            >
              CONFINDUSTRIA
            </span>
          </div>

          <div
            className={
              styles.heading
            }
          >
            <div
              className={
                styles.titleMotion
              }
              style={
                titleMotionStyle
              }
            >
              <h1
                className={
                  styles.headingTitle
                }
              >
                Nuovi bandi per
                <br />
                la tua azienda!
              </h1>
            </div>

            <div
              className={
                styles.headingMeta
              }
            >
              <div
                className={
                  styles.bandiCount
                }
              >
                {newBandiLabel}
              </div>

              <div
                className={
                  styles.progressTrack
                }
              >
                <div
                  className={
                    styles.progressFill
                  }
                  style={{
                    width:
                      `${progressWidth}px`,
                  }}
                />
              </div>

              <div
                className={
                  styles.headingSubtitle
                }
              >
                {isDesktop
                  ? 'Usa le frecce per vederli tutti.'
                  : 'Scorri per vederli tutti.'}
              </div>
            </div>
          </div>
        </div>

        <div
          className={[
            styles.backArea,

            showControls
              ? styles.backAreaVisible
              : '',
          ]
            .filter(
              Boolean,
            )
            .join(
              ' ',
            )}
        >
          <button
            type="button"
            className={
              styles.backButton
            }
            disabled={
              !entranceReady
            }
            onClick={() =>
              leaveReview(
                onBackHome,
              )
            }
          >
            Torna alla home
          </button>
        </div>
      </div>

      {showCards &&
      total > 0 &&
      !showCompletion ? (
        <div
          className={[
            styles.carouselArea,

            finishing ||
            leaving
              ? styles.reviewExiting
              : '',
          ]
            .filter(
              Boolean,
            )
            .join(
              ' ',
            )}
          style={{
            top:
              cardStageTop,

            height:
              cardStageHeight,
          }}
        >
          {/*
           * =================================
           * DESKTOP
           * =================================
           */}
          {isDesktop ? (
            <div
              className={
                styles.desktopStage
              }
            >
              {desktopVisibleIndices.map(
                (
                  index,
                ) => {
                  const bando =
                    session[
                      index
                    ];

                  const active =
                    index ===
                    currentIndex;

                  return (
                    <div
                      key={
                        bando.id
                      }
                      className={
                        styles.desktopCardStage
                      }
                      style={
                        getDesktopStageStyle(
                          index,
                        )
                      }
                    >
                      <div
                        className={[
                          styles.cardVisual,

                          index === 0 &&
                          currentIndex === 0 &&
                          !entranceReady
                            ? styles.firstCardIntro
                            : '',
                        ]
                          .filter(
                            Boolean,
                          )
                          .join(
                            ' ',
                          )}
                      >
                        {active ? (
                          <>
                            <div
                              className={
                                styles.pulseAura
                              }
                            />

                            <div
                              className={
                                styles.activeCardHalo
                              }
                            />
                          </>
                        ) : null}

                        <div
                          className={[
                            styles.cardShell,

                            active
                              ? styles.cardShellActive
                              : '',
                          ]
                            .filter(
                              Boolean,
                            )
                            .join(
                              ' ',
                            )}
                          style={{
                            height:
                              cardHeight,
                          }}
                        >
                          <ReviewBandoCard
                            bando={
                              bando
                            }
                            saved={
                              savedIds.has(
                                bando.id,
                              )
                            }
                            cardHeight={
                              cardHeight
                            }
                            hasNext={
                              index <
                              total - 1
                            }
                            onToggleSaved={
                              onToggleSaved
                            }
                            onOpen={
                              onOpenBando
                            }
                          />
                        </div>
                      </div>
                    </div>
                  );
                },
              )}
            </div>
          ) : (
            /*
             * =================================
             * MOBILE / TABLET
             * =================================
             */
            <div
              ref={
                mobileScrollerRef
              }
              className={[
                styles.mobileScroller,

                !entranceReady ||
                finishing ||
                leaving
                  ? styles.scrollerLocked
                  : '',
              ]
                .filter(
                  Boolean,
                )
                .join(
                  ' ',
                )}
              onScroll={(
                event,
              ) =>
                updateMobileVisuals(
                  event.currentTarget
                    .scrollLeft,
                )
              }
            >
              <div
                className={
                  styles.mobileTrack
                }
                style={{
                  paddingLeft:
                    mobileSidePadding,

                  paddingRight:
                    mobileSidePadding,

                  gap:
                    MOBILE_GAP,
                }}
              >
                {session.map(
                  (
                    bando,
                    index,
                  ) => (
                    <div
                      key={
                        bando.id
                      }
                      ref={(
                        element,
                      ) => {
                        mobileCardRefs.current[
                          index
                        ] =
                          element;
                      }}
                      className={
                        styles.mobileCardStage
                      }
                      style={{
                        width:
                          cardWidth,

                        height:
                          cardStageHeight,
                      }}
                    >
                      <div
                        className={[
                          styles.cardVisual,

                          index === 0
                            ? styles.firstCardIntro
                            : styles.secondaryCardIntro,
                        ]
                          .filter(
                            Boolean,
                          )
                          .join(
                            ' ',
                          )}
                      >
                        {index === 0 ? (
                          <div
                            className={
                              styles.introPopHalo
                            }
                          />
                        ) : null}

                        {index ===
                        currentIndex ? (
                          <div
                            className={
                              styles.pulseAura
                            }
                          />
                        ) : null}

                        <div
                          className={[
                            styles.cardShell,

                            index ===
                            currentIndex
                              ? styles.cardShellActive
                              : '',
                          ]
                            .filter(
                              Boolean,
                            )
                            .join(
                              ' ',
                            )}
                          style={{
                            height:
                              cardHeight,
                          }}
                        >
                          <ReviewBandoCard
                            bando={
                              bando
                            }
                            saved={
                              savedIds.has(
                                bando.id,
                              )
                            }
                            cardHeight={
                              cardHeight
                            }
                            hasNext={
                              index <
                              total - 1
                            }
                            onToggleSaved={
                              onToggleSaved
                            }
                            onOpen={
                              onOpenBando
                            }
                          />
                        </div>
                      </div>
                    </div>
                  ),
                )}

                <div
                  aria-hidden="true"
                  className={
                    styles.footerSpace
                  }
                  style={{
                    width:
                      cardWidth,

                    height:
                      cardStageHeight,
                  }}
                />
              </div>
            </div>
          )}

          {!isDesktop &&
          entranceReady &&
          !finishing &&
          !leaving ? (
            <div
              className={
                styles.swipeHint
              }
              style={{
                right:
                  mobileSwipeHintRight,
              }}
            >
              <SymbolView
                name={{
                  ios:
                    'arrow.right',

                  android:
                    'arrow_forward',

                  web:
                    'arrow_forward',
                }}
                tintColor="#111111"
                size={
                  18
                }
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {/*
       * FRECCE DESKTOP
       */}
      {isDesktop &&
      showCards &&
      total > 0 &&
      entranceReady &&
      !finishing &&
      !showCompletion &&
      !leaving ? (
        <div
          className={
            styles.desktopNavigation
          }
          style={{
            top:
              cardStageTop +
              cardStageHeight +
              14,
          }}
        >
          <button
            type="button"
            className={
              styles.desktopNavButton
            }
            aria-label="Bando precedente"
            disabled={
              currentIndex <= 0 ||
              desktopMoving
            }
            onClick={() =>
              moveDesktop(
                -1,
              )
            }
          >
            <SymbolView
              name={{
                ios:
                  'chevron.left',

                android:
                  'chevron_left',

                web:
                  'chevron_left',
              }}
              tintColor="#173B65"
              size={
                18
              }
            />
          </button>

          <div
            className={
              styles.desktopCounter
            }
          >
            {currentIndex + 1}

            <span>
              /
            </span>

            {total}
          </div>

          <button
            type="button"
            className={
              styles.desktopNavButton
            }
            aria-label={
              currentIndex >=
              total - 1
                ? 'Completa la review'
                : 'Bando successivo'
            }
            disabled={
              desktopMoving
            }
            onClick={() =>
              moveDesktop(
                1,
              )
            }
          >
            <SymbolView
              name={{
                ios:
                  'chevron.right',

                android:
                  'chevron_right',

                web:
                  'chevron_right',
              }}
              tintColor="#173B65"
              size={
                18
              }
            />
          </button>
        </div>
      ) : null}

      {showCompletion ? (
        <div
          className={
            styles.completion
          }
        >
          <ReviewCompletionPage
            onContinue={() =>
              leaveReview(
                onFinished,
              )
            }
          />
        </div>
      ) : null}
    </div>
  );
}