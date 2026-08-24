import {
    getApp,
    getApps,
    initializeApp,
} from 'firebase/app';

import {
    getAuth,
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

export const firebaseApp =
  getApps().length > 0
    ? getApp()
    : initializeApp(
        firebaseConfig,
      );

export const auth =
  getAuth(
    firebaseApp,
  );

export const db =
  getFirestore(
    firebaseApp,
  );

export const storage =
  getStorage(
    firebaseApp,
  );