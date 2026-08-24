import {
  useAuth,
} from '@/context/AuthContext';

import {
  db,
} from '@/lib/firebase';

import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';

import {
  useEffect,
  useRef,
  useState,
} from 'react';

const RESET_COMMAND =
  'reset-bandi-local-state';

export function useBandiLocalStateResetCommand() {
  const {
    user,
  } =
    useAuth();

  const [
    resetVersion,
    setResetVersion,
  ] =
    useState(
      0,
    );

  const lastHandledRequestIdRef =
    useRef<
      string | null
    >(
      null,
    );

  useEffect(
    () => {
      lastHandledRequestIdRef.current =
        null;

      if (!user) {
        return;
      }

      const commandRef =
        doc(
          db,
          'userLocalStateCommands',
          user.uid,
        );

      return onSnapshot(
        commandRef,

        (
          snapshot,
        ) => {
          if (
            !snapshot.exists()
          ) {
            return;
          }

          const data =
            snapshot.data();

          const requestId =
            typeof data.requestId ===
              'string'
              ? data.requestId
              : null;

          if (
            data.command !==
              RESET_COMMAND ||
            data.status !==
              'requested' ||
            !requestId ||
            requestId ===
              lastHandledRequestIdRef.current
          ) {
            return;
          }

          lastHandledRequestIdRef.current =
            requestId;

          void (
            async () => {
              try {
                await AsyncStorage.multiRemove([
                  `aidit-seen-bandi:${user.uid}`,
                  `aidit-viewed-bandi:${user.uid}`,
                  `aidit-demo-bandi:${user.uid}`,
                ]);

                /*
                 * Ora lo stato visto è sincronizzato sull'account.
                 * Per mantenere operativo il comando di reset, rimuoviamo
                 * anche il documento cloud personale; altrimenti il listener
                 * lo ripristinerebbe subito nella cache locale.
                 */
                await deleteDoc(
                  doc(
                    db,
                    'userBandiProgress',
                    user.uid,
                  ),
                );

                await setDoc(
                  commandRef,
                  {
                    status:
                      'applied',

                    appliedAt:
                      serverTimestamp(),

                    error:
                      null,
                  },
                  {
                    merge:
                      true,
                  },
                );

                setResetVersion(
                  (
                    current,
                  ) =>
                    current +
                    1,
                );
              } catch (
                error
              ) {
                const message =
                  error instanceof
                    Error
                    ? error.message
                    : String(
                        error,
                      );

                lastHandledRequestIdRef.current =
                  null;

                try {
                  await setDoc(
                    commandRef,
                    {
                      status:
                        'failed',

                      appliedAt:
                        serverTimestamp(),

                      error:
                        message.slice(
                          0,
                          500,
                        ),
                    },
                    {
                      merge:
                        true,
                    },
                  );
                } catch {
                  /*
                   * Il reset locale è già fallito.
                   * Evitiamo un'ulteriore eccezione
                   * non gestita durante il report.
                   */
                }
              }
            }
          )();
        },

        (
          error,
        ) => {
          console.warn(
            'Listener reset locale bandi non disponibile:',
            error.message,
          );
        },
      );
    },
    [
      user,
    ],
  );

  return resetVersion;
}