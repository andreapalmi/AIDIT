import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

import {
    initializeApp,
} from 'firebase/app';

import {
    getAuth,
    signInWithEmailAndPassword,
    signOut,
} from 'firebase/auth';

import {
    collection,
    getDocs,
    getFirestore,
} from 'firebase/firestore';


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


const email =
  process.env.AIDIT_EMAIL?.trim();

const password =
  process.env.AIDIT_PASSWORD;


if (!email || !password) {
  console.error(
    'Credenziali mancanti. Usa le variabili AIDIT_EMAIL e AIDIT_PASSWORD.',
  );

  process.exit(1);
}


function serializeValue(value) {
  if (
    value === null
    || typeof value === 'string'
    || typeof value === 'number'
    || typeof value === 'boolean'
  ) {
    return value;
  }


  if (Array.isArray(value)) {
    return value.map(
      serializeValue,
    );
  }


  if (value instanceof Date) {
    return {
      __type: 'date',
      iso: value.toISOString(),
    };
  }


  if (
    typeof value === 'object'
    && typeof value.toDate === 'function'
  ) {
    const date =
      value.toDate();

    return {
      __type: 'timestamp',
      iso: date.toISOString(),
    };
  }


  if (
    typeof value === 'object'
    && typeof value.path === 'string'
  ) {
    return {
      __type: 'document-reference',
      path: value.path,
    };
  }


  if (
    typeof value === 'object'
    && typeof value.latitude === 'number'
    && typeof value.longitude === 'number'
  ) {
    return {
      __type: 'geo-point',
      latitude: value.latitude,
      longitude: value.longitude,
    };
  }


  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(
        ([key, nestedValue]) => [
          key,
          serializeValue(
            nestedValue,
          ),
        ],
      ),
    );
  }


  return String(
    value,
  );
}


const firebaseApp =
  initializeApp(
    firebaseConfig,
  );

const auth =
  getAuth(
    firebaseApp,
  );

const db =
  getFirestore(
    firebaseApp,
  );


try {
  const credentials =
    await signInWithEmailAndPassword(
      auth,
      email,
      password,
    );


  console.log(
    'Accesso eseguito. Lettura della collection opportunities...',
  );


  const snapshot =
    await getDocs(
      collection(
        db,
        'opportunities',
      ),
    );


  const opportunities =
    snapshot.docs
      .map(
        (documentSnapshot) => ({
          id:
            documentSnapshot.id,

          ...serializeValue(
            documentSnapshot.data(),
          ),
        }),
      )
      .sort(
        (first, second) =>
          String(
            first.title ?? '',
          ).localeCompare(
            String(
              second.title ?? '',
          ),
          'it',
        ),
      );


  const output = {
    schema:
      'AIDIT_OPPORTUNITIES_AUDIT_V1',

    projectId:
      firebaseConfig.projectId,

    exportedAt:
      new Date().toISOString(),

    exportedByUid:
      credentials.user.uid,

    totalDocuments:
      opportunities.length,

    opportunities,
  };


  const outputPath =
    path.resolve(
      process.cwd(),
      'aidit-opportunities-audit.json',
    );


  await fs.writeFile(
    outputPath,
    JSON.stringify(
      output,
      null,
      2,
    ),
    'utf8',
  );


  console.log(
    `Export completato: ${opportunities.length} documenti.`,
  );

  console.log(
    `File creato: ${outputPath}`,
  );
} catch (error) {
  console.error(
    'Export non riuscito:',
    error instanceof Error
      ? error.message
      : error,
  );

  process.exitCode = 1;
} finally {
  if (auth.currentUser) {
    await signOut(
      auth,
    );
  }
}