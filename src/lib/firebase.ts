import AsyncStorage from '@react-native-async-storage/async-storage';

import {
    getApp,
    getApps,
    initializeApp,
} from 'firebase/app';

import * as FirebaseAuth from 'firebase/auth';

import type {
    Auth,
    Persistence,
} from 'firebase/auth';

import {
    getFirestore,
} from 'firebase/firestore';

import {
    getStorage,
} from 'firebase/storage';


const firebaseConfig = {
  apiKey:
    'AIzaSyARJsjX2nSRqwgjtw6FRPan0p1lycQ4Syo',

  authDomain:
    'aidit-71492.firebaseapp.com',

  projectId:
    'aidit-71492',

  storageBucket:
    'aidit-71492.firebasestorage.app',

  messagingSenderId:
    '780215258208',

  appId:
    '1:780215258208:web:3a61183ad340c2d7734705',
};


/*
 * Firebase App
 *
 * Durante Fast Refresh il modulo può
 * essere caricato più volte.
 *
 * Se Firebase esiste già recuperiamo
 * l'istanza corrente, altrimenti
 * la inizializziamo.
 */
export const firebaseApp =
  getApps().length > 0
    ? getApp()
    : initializeApp(
        firebaseConfig,
      );


/*
 * Firebase espone ufficialmente
 * getReactNativePersistence() per
 * React Native.
 *
 * In alcuni setup Expo + TypeScript,
 * però, l'editor carica i typings
 * browser di firebase/auth e non vede
 * quella proprietà.
 *
 * Aggiungiamo quindi soltanto
 * l'informazione mancante ai tipi,
 * senza modificare Firebase,
 * tsconfig o node_modules.
 */
type ReactNativePersistenceFactory = (
  storage: typeof AsyncStorage,
) => Persistence;


const getReactNativePersistence =
  (
    FirebaseAuth as typeof FirebaseAuth & {
      getReactNativePersistence:
        ReactNativePersistenceFactory;
    }
  ).getReactNativePersistence;


/*
 * Firebase Authentication
 *
 * La persistenza tramite AsyncStorage
 * permette di mantenere la sessione:
 *
 * login
 * ↓
 * chiudi AIDIT
 * ↓
 * riapri AIDIT
 * ↓
 * utente ancora autenticato
 */
let firebaseAuth: Auth;


try {
  firebaseAuth =
    FirebaseAuth.initializeAuth(
      firebaseApp,
      {
        persistence:
          getReactNativePersistence(
            AsyncStorage,
          ),
      },
    );
} catch {
  /*
   * initializeAuth può essere eseguito
   * una sola volta per Firebase App.
   *
   * Durante Fast Refresh potrebbe
   * essere già stato inizializzato.
   */
  firebaseAuth =
    FirebaseAuth.getAuth(
      firebaseApp,
    );
}


export const auth =
  firebaseAuth;


/*
 * Cloud Firestore
 *
 * Qui avremo:
 * - utenti
 * - aziende
 * - membri
 * - configurazioni
 * - inviti
 * - bandi
 * - matching
 */
export const db =
  getFirestore(
    firebaseApp,
  );


/*
 * Firebase Storage
 *
 * Lo useremo quando dovremo
 * gestire veri file:
 * PDF, allegati, documenti, ecc.
 */
export const storage =
  getStorage(
    firebaseApp,
  );