import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from 'react';

import {
    createUserWithEmailAndPassword,
    deleteUser,
    onAuthStateChanged,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    signOut,
    updateProfile,
    type User,
} from 'firebase/auth';

import {
    doc,
    getDoc,
    onSnapshot,
    serverTimestamp,
    writeBatch,
} from 'firebase/firestore';

import {
    auth,
    db,
} from '@/lib/firebase';


export type UserRole =
  | 'owner'
  | 'admin'
  | 'member';


export type CompanySize =
  | 'micro'
  | 'small'
  | 'medium'
  | 'large';


export type UserProfile = {
  uid: string;

  displayName: string;

  email: string;

  organizationId: string;

  role: UserRole;
};


export type RegisterCompanyParams = {
  inviteCode: string;

  companyName: string;

  vatNumber: string;

  operatingRegions: string[];

  companySize: CompanySize;

  sectors: string[];

  interests: string[];

  opportunityRegions: string[];

  useOperatingRegions: boolean;

  displayName: string;

  email: string;

  password: string;
};


type AuthContextValue = {
  user:
    User | null;

  ready:
    boolean;

  profile:
    UserProfile | null;

  profileReady:
    boolean;

  login: (
    email: string,
    password: string,
  ) => Promise<void>;

  registerCompany: (
    params: RegisterCompanyParams,
  ) => Promise<void>;

  validateRegistrationCode: (
    code: string,
  ) => Promise<string>;

  logout:
    () => Promise<void>;

  resetPassword: (
    email: string,
  ) => Promise<void>;
};


const AuthContext =
  createContext<AuthContextValue | null>(
    null,
  );


type AuthProviderProps = {
  children:
    ReactNode;
};


type AiditError =
  Error & {
    code:
      string;
  };


function createAiditError(
  code: string,
  message: string,
): AiditError {
  const error =
    new Error(
      message,
    ) as AiditError;


  error.code =
    code;


  return error;
}


function normalizeRegistrationCode(
  value: string,
) {
  return value
    .trim()
    .toUpperCase()
    .replace(
      /\s+/g,
      '',
    );
}


function normalizeVatNumber(
  value: string,
) {
  return value
    .replace(
      /\D/g,
      '',
    );
}


function cleanStringArray(
  values: string[],
) {
  return [
    ...new Set(
      values
        .map(
          (
            value,
          ) =>
            value.trim(),
        )
        .filter(
          Boolean,
        ),
    ),
  ];
}


export function AuthProvider({
  children,
}: AuthProviderProps) {
  const [
    user,
    setUser,
  ] =
    useState<User | null>(
      auth.currentUser,
    );


  const [
    ready,
    setReady,
  ] =
    useState(
      false,
    );


  const [
    profile,
    setProfile,
  ] =
    useState<UserProfile | null>(
      null,
    );


  const [
    profileReady,
    setProfileReady,
  ] =
    useState(
      false,
    );


  /*
   * ==========================================
   * SESSIONE FIREBASE + PROFILO AIDIT
   * ==========================================
   */
  useEffect(() => {
    let unsubscribeProfile:
      | (() => void)
      | null =
        null;


    const unsubscribeAuth =
      onAuthStateChanged(
        auth,

        (
          nextUser,
        ) => {
          unsubscribeProfile?.();


          unsubscribeProfile =
            null;


          setUser(
            nextUser,
          );


          setProfile(
            null,
          );


          setReady(
            true,
          );


          if (
            !nextUser
          ) {
            setProfileReady(
              true,
            );


            return;
          }


          setProfileReady(
            false,
          );


          const profileRef =
            doc(
              db,
              'users',
              nextUser.uid,
            );


          unsubscribeProfile =
            onSnapshot(
              profileRef,

              (
                snapshot,
              ) => {
                if (
                  !snapshot.exists()
                ) {
                  setProfile(
                    null,
                  );


                  setProfileReady(
                    true,
                  );


                  return;
                }


                const data =
                  snapshot.data();


                let role:
                  UserRole =
                    'member';


                if (
                  data.role ===
                  'owner'
                ) {
                  role =
                    'owner';
                } else if (
                  data.role ===
                  'admin'
                ) {
                  role =
                    'admin';
                }


                setProfile({
                  uid:
                    snapshot.id,

                  displayName:
                    typeof data.displayName ===
                    'string'
                      ? data.displayName
                      : '',

                  email:
                    typeof data.email ===
                    'string'
                      ? data.email
                      : '',

                  organizationId:
                    typeof data.organizationId ===
                    'string'
                      ? data.organizationId
                      : '',

                  role,
                });


                setProfileReady(
                  true,
                );
              },

              () => {
                setProfile(
                  null,
                );


                setProfileReady(
                  true,
                );
              },
            );
        },
      );


    return () => {
      unsubscribeProfile?.();


      unsubscribeAuth();
    };
  }, []);


  /*
   * ==========================================
   * VERIFICA CODICE CONFINDUSTRIA
   * ==========================================
   */
  const validateRegistrationCode =
    useCallback(
      async (
        rawCode: string,
      ) => {
        const code =
          normalizeRegistrationCode(
            rawCode,
          );


        if (
          code.length <
          8
        ) {
          throw createAiditError(
            'aidit/invalid-invite-code',
            'Codice non valido.',
          );
        }


        const codeRef =
          doc(
            db,
            'registrationCodes',
            code,
          );


        try {
          const snapshot =
            await getDoc(
              codeRef,
            );


          if (
            !snapshot.exists()
          ) {
            throw createAiditError(
              'aidit/invalid-invite-code',
              'Codice non valido.',
            );
          }


          const data =
            snapshot.data();


          const expiresAt =
            data.expiresAt;


          const expiresAtMillis =
            typeof expiresAt?.toMillis ===
            'function'
              ? expiresAt.toMillis()
              : 0;


          if (
            data.active !==
              true ||

            data.type !==
              'confindustria_campaign' ||

            expiresAtMillis <=
              Date.now()
          ) {
            throw createAiditError(
              'aidit/invalid-invite-code',
              'Codice non valido o scaduto.',
            );
          }


          return code;
        } catch (
          error
        ) {
          const errorCode =
            (
              error as {
                code?: string;
              }
            )?.code;


          if (
            errorCode ===
            'aidit/invalid-invite-code'
          ) {
            throw error;
          }


          /*
           * Una Rule negata viene mostrata
           * all'utente semplicemente come
           * codice non valido/scaduto.
           */
          throw createAiditError(
            'aidit/invalid-invite-code',
            'Codice non valido o scaduto.',
          );
        }
      },
      [],
    );


  /*
   * ==========================================
   * LOGIN
   * ==========================================
   */
  const login =
    useCallback(
      async (
        email: string,
        password: string,
      ) => {
        await signInWithEmailAndPassword(
          auth,

          email
            .trim()
            .toLowerCase(),

          password,
        );
      },
      [],
    );


  /*
   * ==========================================
   * REGISTRAZIONE AZIENDA
   * ==========================================
   *
   * Nessun documento aziendale viene creato
   * durante gli Step 1 e 2.
   *
   * Solo alla fine dello Step 3:
   *
   * 1. ricontrolliamo il codice;
   * 2. creiamo Firebase Auth;
   * 3. aggiorniamo displayName;
   * 4. eseguiamo un batch atomico con:
   *
   *    - organizationActivation
   *    - organization
   *    - member owner
   *    - user
   */
  const registerCompany =
    useCallback(
      async ({
        inviteCode,
        companyName,
        vatNumber,
        operatingRegions,
        companySize,
        sectors,
        interests,
        opportunityRegions,
        useOperatingRegions,
        displayName,
        email,
        password,
      }: RegisterCompanyParams) => {
        /*
         * Ricontrolliamo il codice anche se
         * era già stato verificato allo Step 1.
         *
         * Potrebbe essere scaduto o revocato
         * nel frattempo.
         */
        const validCode =
          await validateRegistrationCode(
            inviteCode,
          );


        const cleanCompanyName =
          companyName.trim();


        const cleanVatNumber =
          normalizeVatNumber(
            vatNumber,
          );


        const cleanOperatingRegions =
          cleanStringArray(
            operatingRegions,
          );


        const cleanSectors =
          cleanStringArray(
            sectors,
          );


        const cleanInterests =
          cleanStringArray(
            interests,
          );


        const cleanOpportunityRegions =
          cleanStringArray(
            useOperatingRegions
              ? cleanOperatingRegions
              : opportunityRegions,
          );


        const cleanDisplayName =
          displayName.trim();


        const cleanEmail =
          email
            .trim()
            .toLowerCase();


        /*
         * ======================================
         * VALIDAZIONE AZIENDA
         * ======================================
         */
        if (
          cleanCompanyName.length <
          2
        ) {
          throw createAiditError(
            'aidit/invalid-company-name',
            'Inserisci il nome dell’azienda.',
          );
        }


        if (
          !/^\d{11}$/.test(
            cleanVatNumber,
          )
        ) {
          throw createAiditError(
            'aidit/invalid-vat-number',
            'Inserisci una Partita IVA valida di 11 cifre.',
          );
        }


        if (
          cleanOperatingRegions.length <
          1
        ) {
          throw createAiditError(
            'aidit/missing-operating-regions',
            'Seleziona almeno una regione.',
          );
        }


        if (
          ![
            'micro',
            'small',
            'medium',
            'large',
          ].includes(
            companySize,
          )
        ) {
          throw createAiditError(
            'aidit/missing-company-size',
            'Seleziona la dimensione dell’azienda.',
          );
        }


        if (
          cleanSectors.length <
          1
        ) {
          throw createAiditError(
            'aidit/missing-sectors',
            'Seleziona almeno un settore.',
          );
        }


        if (
          cleanInterests.length <
          1
        ) {
          throw createAiditError(
            'aidit/missing-interests',
            'Seleziona almeno una preferenza.',
          );
        }


        if (
          cleanOpportunityRegions.length <
          1
        ) {
          throw createAiditError(
            'aidit/missing-opportunity-regions',
            'Seleziona almeno un territorio di interesse.',
          );
        }


        /*
         * ======================================
         * VALIDAZIONE ACCOUNT
         * ======================================
         */
        if (
          cleanDisplayName.length <
          2
        ) {
          throw createAiditError(
            'aidit/invalid-display-name',
            'Inserisci nome e cognome.',
          );
        }


        if (
          password.length <
          8
        ) {
          throw createAiditError(
            'aidit/weak-password',
            'Usa almeno 8 caratteri.',
          );
        }


        let createdUser:
          User | null =
            null;


        try {
          /*
           * Firebase Auth.
           */
          const credential =
            await createUserWithEmailAndPassword(
              auth,
              cleanEmail,
              password,
            );


          createdUser =
            credential.user;


          await updateProfile(
            createdUser,
            {
              displayName:
                cleanDisplayName,
            },
          );


          /*
           * La P.IVA diventa l'ID univoco
           * dell'organizzazione.
           */
          const organizationId =
            cleanVatNumber;


          const activationRef =
            doc(
              db,
              'organizationActivations',
              organizationId,
            );


          const organizationRef =
            doc(
              db,
              'organizations',
              organizationId,
            );


          const memberRef =
            doc(
              db,
              'organizations',
              organizationId,
              'members',
              createdUser.uid,
            );


          const userRef =
            doc(
              db,
              'users',
              createdUser.uid,
            );


          const batch =
            writeBatch(
              db,
            );


          /*
           * Documento non leggibile dal client.
           * Tiene traccia del codice usato
           * senza metterlo nel documento
           * aziendale visibile ai membri.
           */
          batch.set(
            activationRef,
            {
              organizationId,

              createdBy:
                createdUser.uid,

              codeId:
                validCode,

              createdAt:
                serverTimestamp(),
            },
          );


          batch.set(
            organizationRef,
            {
              name:
                cleanCompanyName,

              vatNumber:
                cleanVatNumber,

              createdBy:
                createdUser.uid,

              createdAt:
                serverTimestamp(),

              updatedAt:
                serverTimestamp(),

              status:
                'active',

              onboardingCompleted:
                true,

              matchingProfile: {
                /*
                 * CHI È L'AZIENDA
                 */
                operatingRegions:
                  cleanOperatingRegions,

                companySize,

                sectors:
                  cleanSectors,


                /*
                 * COSA VUOLE RICEVERE
                 */
                interests:
                  cleanInterests,

                opportunityRegions:
                  cleanOpportunityRegions,

                useOperatingRegions,
              },
            },
          );


          /*
           * Il primo utente ha la stessa
           * struttura di tutti i futuri membri.
           *
           * È semplicemente role: owner.
           */
          batch.set(
            memberRef,
            {
              uid:
                createdUser.uid,

              displayName:
                cleanDisplayName,

              email:
                cleanEmail,

              role:
                'owner',

              joinedAt:
                serverTimestamp(),
            },
          );


          batch.set(
            userRef,
            {
              uid:
                createdUser.uid,

              displayName:
                cleanDisplayName,

              email:
                cleanEmail,

              organizationId,

              role:
                'owner',

              createdAt:
                serverTimestamp(),
            },
          );


          /*
           * Tutto oppure niente.
           */
          await batch.commit();
        } catch (
          error
        ) {
          /*
           * Se Firebase Auth è stata creata
           * ma il batch Firestore fallisce,
           * rimuoviamo subito l'account.
           *
           * Evitiamo account orfani.
           */
          if (
            createdUser
          ) {
            await deleteUser(
              createdUser,
            ).catch(
              () => {},
            );
          }


          throw error;
        }
      },
      [
        validateRegistrationCode,
      ],
    );


  const logout =
    useCallback(
      async () => {
        await signOut(
          auth,
        );
      },
      [],
    );


  const resetPassword =
    useCallback(
      async (
        email: string,
      ) => {
        await sendPasswordResetEmail(
          auth,

          email
            .trim()
            .toLowerCase(),
        );
      },
      [],
    );


  const value =
    useMemo<AuthContextValue>(
      () => ({
        user,
        ready,
        profile,
        profileReady,
        login,
        registerCompany,
        validateRegistrationCode,
        logout,
        resetPassword,
      }),
      [
        user,
        ready,
        profile,
        profileReady,
        login,
        registerCompany,
        validateRegistrationCode,
        logout,
        resetPassword,
      ],
    );


  return (
    <AuthContext.Provider
      value={
        value
      }>
      {children}
    </AuthContext.Provider>
  );
}


export function useAuth() {
  const context =
    useContext(
      AuthContext,
    );


  if (
    context === null
  ) {
    throw new Error(
      'useAuth deve essere usato dentro AuthProvider.',
    );
  }


  return context;
}