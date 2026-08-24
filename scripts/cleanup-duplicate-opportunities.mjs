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
    getFunctions,
    httpsCallable,
} from 'firebase/functions';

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

const confirmation =
  process.env.AIDIT_DUPLICATE_CONFIRM;

const REQUIRED_CONFIRMATION =
  'MERGE_AIDIT_DUPLICATES';

if (!email || !password) {
  console.error(
    'Credenziali mancanti. Usa AIDIT_EMAIL e AIDIT_PASSWORD.',
  );

  process.exit(1);
}

if (
  confirmation !==
  REQUIRED_CONFIRMATION
) {
  console.error(
    `Conferma mancante. Imposta AIDIT_DUPLICATE_CONFIRM=${REQUIRED_CONFIRMATION}.`,
  );

  process.exit(1);
}

const firebaseApp =
  initializeApp(
    firebaseConfig,
  );

const auth =
  getAuth(
    firebaseApp,
  );

const functions =
  getFunctions(
    firebaseApp,
    'europe-west1',
  );

let exitCode = 0;

try {
  await signInWithEmailAndPassword(
    auth,
    email,
    password,
  );

  console.log(
    'Accesso eseguito. Avvio pulizia conservativa dei doppioni AIDIT...',
  );

  const cleanup =
    httpsCallable(
      functions,
      'cleanupAiditDuplicateOpportunities',
    );

  const response =
    await cleanup({
      confirmation:
        REQUIRED_CONFIRMATION,
    });

  const result =
    typeof response.data === 'object' &&
    response.data !== null
      ? response.data
      : {};

  console.log(
    'Pulizia completata.',
  );

  console.log(
    `- Documenti catalogo prima della pulizia: ${result.catalogDocumentsBefore ?? 'n/d'}`,
  );

  console.log(
    `- Gruppi realmente uniti: ${result.groupsMerged ?? 0}`,
  );

  console.log(
    `- Doppioni eliminati: ${result.duplicatesRemoved ?? 0}`,
  );

  const groups =
    Array.isArray(
      result.mergedGroups,
    )
      ? result.mergedGroups
      : [];

  if (groups.length > 0) {
    console.log(
      '\nGruppi uniti:',
    );

    for (const group of groups) {
      const removed =
        Array.isArray(
          group.removedCanonicalIds,
        )
          ? group.removedCanonicalIds.join(', ')
          : '';

      console.log(
        `- ${group.title ?? group.semanticKey ?? 'Bando'} -> ${group.winnerCanonicalId ?? 'n/d'} | rimossi: ${removed}`,
      );
    }
  }
} catch (error) {
  exitCode = 1;

  console.error(
    'Pulizia doppioni AIDIT non riuscita:',
    error instanceof Error
      ? error.message
      : error,
  );
} finally {
  if (auth.currentUser) {
    await signOut(
      auth,
    );
  }
}

process.exitCode =
  exitCode;