import {
    useEffect,
} from 'react';

import {
    createPortal,
} from 'react-dom';

import {
    SymbolView,
} from 'expo-symbols';

import type {
    Bando,
    BandoSourceLinkAccess,
} from '@/data/demo-bandi';

import {
    formatMatchBadge,
} from './bandi-utils';

import styles from './DetailModal.web.module.css';


const warmedOrigins =
  new Set<string>();


function linkPresentation(
  access:
    BandoSourceLinkAccess |
    undefined,
) {
  if (
    access ===
    'reserved-detail'
  ) {
    return {
      label:
        'Vai all’area riservata',

      hint:
        'Accesso riservato agli associati',

      symbol: {
        ios:
          'lock.fill',

        android:
          'lock',

        web:
          'lock',
      },
    } as const;
  }

  if (
    access ===
    'public-listing'
  ) {
    return {
      label:
        'Apri l’elenco bandi',

      hint:
        'Il dettaglio pubblico non è disponibile',

      symbol: {
        ios:
          'list.bullet',

        android:
          'list',

        web:
          'list',
      },
    } as const;
  }

  return {
    label:
      'Apri il bando',

    hint:
      null,

    symbol: {
      ios:
        'arrow.up.right',

      android:
        'open_in_new',

      web:
        'open_in_new',
    },
  } as const;
}


/*
 * Prepara DNS + TCP/TLS verso il sito esterno.
 *
 * Non scarica la pagina e non duplica
 * richieste: prepara soltanto la connessione.
 */
function warmExternalUrl(
  url:
    string |
    undefined,
) {
  if (
    !url ||
    typeof document ===
      'undefined'
  ) {
    return;
  }

  try {
    const parsed =
      new URL(
        url,
      );

    const origin =
      parsed.origin;

    if (
      warmedOrigins.has(
        origin,
      )
    ) {
      return;
    }

    warmedOrigins.add(
      origin,
    );


    const dnsPrefetch =
      document.createElement(
        'link',
      );

    dnsPrefetch.rel =
      'dns-prefetch';

    dnsPrefetch.href =
      origin;

    document.head.appendChild(
      dnsPrefetch,
    );


    const preconnect =
      document.createElement(
        'link',
      );

    preconnect.rel =
      'preconnect';

    preconnect.href =
      origin;

    preconnect.crossOrigin =
      'anonymous';

    document.head.appendChild(
      preconnect,
    );
  } catch {
    /*
     * URL non valida:
     * non blocchiamo mai il dettaglio.
     */
  }
}


function ExternalLink({
  url,
  className,
  children,
  unavailableMessage,
  ariaLabel,
}: {
  url:
    string |
    undefined;

  className:
    string;

  children:
    React.ReactNode;

  unavailableMessage:
    string;

  ariaLabel:
    string;
}) {
  if (
    !url
  ) {
    return (
      <button
        type="button"
        className={
          className
        }
        aria-label={
          ariaLabel
        }
        onClick={() => {
          window.alert(
            unavailableMessage,
          );
        }}
      >
        {children}
      </button>
    );
  }


  /*
   * VERO LINK HTML.
   *
   * Il browser non deve aspettare
   * Linking.openURL o altro codice JS:
   * apre immediatamente la nuova scheda.
   */
  return (
    <a
      href={
        url
      }
      target="_blank"
      rel="noopener noreferrer"
      className={
        className
      }
      aria-label={
        ariaLabel
      }
      onPointerEnter={() => {
        warmExternalUrl(
          url,
        );
      }}
      onFocus={() => {
        warmExternalUrl(
          url,
        );
      }}
    >
      {children}
    </a>
  );
}


export function DetailModal({
  bando,
  onClose,
}: {
  bando:
    Bando |
    null;

  onClose:
    () => void;
}) {
  /*
   * Appena il dettaglio viene aperto,
   * prepariamo già la connessione al sito
   * del bando.
   */
  useEffect(
    () => {
      if (
        !bando
      ) {
        return;
      }

      warmExternalUrl(
        bando.sourceUrl,
      );

      warmExternalUrl(
        bando.evidenceUrl,
      );
    },
    [
      bando,
    ],
  );


  /*
   * ESC chiude il dettaglio.
   */
  useEffect(
    () => {
      if (
        !bando
      ) {
        return;
      }

      const handleKeyDown =
        (
          event:
            KeyboardEvent,
        ) => {
          if (
            event.key ===
            'Escape'
          ) {
            onClose();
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
      bando,
      onClose,
    ],
  );


  if (
    !bando ||
    typeof document ===
      'undefined'
  ) {
    return null;
  }


  const expired =
    bando.status ===
    'expired';

  const sourceLink =
    linkPresentation(
      bando.sourceLinkAccess,
    );


  const content = (
    <div
      className={
        styles.root
      }
      role="dialog"
      aria-modal="true"
      aria-label={
        bando.title
      }
    >
      <button
        type="button"
        className={
          styles.backdrop
        }
        aria-label="Chiudi dettaglio"
        onClick={
          onClose
        }
      />


      <div
        className={
          styles.sheet
        }
      >
        <div
          className={
            styles.grab
          }
        />


        <div
          className={
            styles.topRow
          }
        >
          <div
            className={
              styles.badges
            }
          >
            <div
              className={[
                styles.status,

                expired
                  ? styles.statusExpired
                  : '',

                !expired &&
                bando.verificationState ===
                  'upcoming'
                  ? styles.statusUpcoming
                  : '',

                !expired &&
                bando.verificationState ===
                  'unknown'
                  ? styles.statusUnknown
                  : '',
              ]
                .filter(
                  Boolean,
                )
                .join(
                  ' ',
                )}
            >
              {expired
                ? 'SCADUTO'
                : bando.verificationLabel.toUpperCase()}
            </div>


            {!expired ? (
              <div
                className={
                  styles.match
                }
              >
                {formatMatchBadge(
                  bando,
                )}
              </div>
            ) : null}
          </div>


          <button
            type="button"
            className={
              styles.close
            }
            aria-label="Chiudi"
            onClick={
              onClose
            }
          >
            <SymbolView
              name={{
                ios:
                  'xmark',

                android:
                  'close',

                web:
                  'close',
              }}
              tintColor="#0A2A50"
              size={
                15
              }
            />
          </button>
        </div>


        <div
          className={
            styles.category
          }
        >
          {bando.category.toUpperCase()}
        </div>


        <h2
          className={[
            styles.title,

            expired
              ? styles.titleExpired
              : '',
          ]
            .filter(
              Boolean,
            )
            .join(
              ' ',
            )}
        >
          {bando.title}
        </h2>


        <div
          className={
            styles.source
          }
        >
          {bando.source}
        </div>


        <div
          className={
            styles.facts
          }
        >
          <div
            className={
              styles.fact
            }
          >
            <div
              className={
                styles.factLabel
              }
            >
              Agevolazione
            </div>

            <div
              className={
                styles.factValue
              }
            >
              {bando.amount}
            </div>
          </div>


          <div
            className={
              styles.fact
            }
          >
            <div
              className={
                styles.factLabel
              }
            >
              Scadenza
            </div>

            <div
              className={
                styles.factValue
              }
            >
              {bando.deadline}
            </div>
          </div>
        </div>


        <p
          className={
            styles.description
          }
        >
          {bando.description}
        </p>


        {sourceLink.hint ? (
          <div
            className={
              styles.linkHint
            }
          >
            <SymbolView
              name={
                sourceLink.symbol
              }
              tintColor="#637C9E"
              size={
                12
              }
            />

            <span>
              {sourceLink.hint}
            </span>
          </div>
        ) : null}


        <ExternalLink
          url={
            bando.sourceUrl
          }
          className={[
            styles.externalButton,

            expired
              ? styles.externalButtonExpired
              : '',
          ]
            .filter(
              Boolean,
            )
            .join(
              ' ',
            )}
          ariaLabel={
            sourceLink.label
          }
          unavailableMessage="Il collegamento principale non è disponibile per questa opportunità."
        >
          <SymbolView
            name={
              sourceLink.symbol
            }
            tintColor="#FFFFFF"
            size={
              14
            }
          />

          <span>
            {sourceLink.label}
          </span>

          <SymbolView
            name={{
              ios:
                'arrow.up.right',

              android:
                'open_in_new',

              web:
                'open_in_new',
            }}
            tintColor="#FFFFFF"
            size={
              13
            }
          />
        </ExternalLink>


        {bando.evidenceUrl ? (
          <ExternalLink
            url={
              bando.evidenceUrl
            }
            className={
              styles.evidenceLink
            }
            ariaLabel="Apri la fonte pubblica usata da AIDIT"
            unavailableMessage="La fonte pubblica usata per verificare questa opportunità non è disponibile."
          >
            <span>
              Apri la fonte pubblica usata da AIDIT
            </span>

            <SymbolView
              name={{
                ios:
                  'arrow.up.right',

                android:
                  'open_in_new',

                web:
                  'open_in_new',
              }}
              tintColor="#0D63F3"
              size={
                12
              }
            />
          </ExternalLink>
        ) : null}
      </div>
    </div>
  );


  /*
   * Portal direttamente nel body:
   *
   * il modal non dipende dal layout,
   * sidebar, carousel o overflow
   * della pagina AIDIT.
   */
  return createPortal(
    content,
    document.body,
  );
}