import {
    randomUUID,
} from 'node:crypto';

import {
    initializeApp,
} from 'firebase/app';

import {
    getAuth,
    signInWithEmailAndPassword,
    signOut,
} from 'firebase/auth';

import {
    doc,
    getDoc,
    getFirestore,
    serverTimestamp,
    setDoc,
} from 'firebase/firestore';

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
  process.env
    .AIDIT_EMAIL
    ?.trim();

const password =
  process.env
    .AIDIT_PASSWORD;

const REQUIRED_CONFIRMATION =
  'RESET_AIDIT_ZERO';

const POLL_INTERVAL_MS =
  1000;

const MAX_WAIT_MS =
  90000;

function sleep(
  milliseconds,
) {
  return new Promise(
    (
      resolve,
    ) => {
      setTimeout(
        resolve,
        milliseconds,
      );
    },
  );
}

if (
  !email ||
  !password
) {
  console.error(
    'Credenziali mancanti. Usa le variabili AIDIT_EMAIL e AIDIT_PASSWORD.',
  );

  process.exit(
    1,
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

const functions =
  getFunctions(
    firebaseApp,
    'europe-west1',
  );

let exitCode =
  0;

try {
  const credential =
    await signInWithEmailAndPassword(
      auth,
      email,
      password,
    );

  console.log(
    'Accesso eseguito. Avvio del reset remoto AIDIT...',
  );

  const resetRemoteState =
    httpsCallable(
      functions,
      'resetAiditTestState',
    );

  const response =
    await resetRemoteState(
      {
        confirmation:
          REQUIRED_CONFIRMATION,
      },
    );

  const result =
    typeof response.data ===
      'object' &&
    response.data !== null
      ? response.data
      : {};

  console.log(
    'Reset remoto completato.',
  );

  if (
    'deleted' in result &&
    typeof result.deleted ===
      'object' &&
    result.deleted !== null
  ) {
    for (
      const [
        collectionName,
        deletedCount,
      ] of Object.entries(
        result.deleted,
      )
    ) {
      console.log(
        `- ${collectionName}: ${deletedCount} documenti eliminati`,
      );
    }
  }

  const requestId =
    randomUUID();

  const commandRef =
    doc(
      db,
      'userLocalStateCommands',
      credential.user.uid,
    );

  await setDoc(
    commandRef,
    {
      uid:
        credential.user.uid,

      command:
        'reset-bandi-local-state',

      requestId,

      status:
        'requested',

      requestedAt:
        serverTimestamp(),

      appliedAt:
        null,

      error:
        null,
    },
  );

  console.log(
    'Reset locale richiesto. Tieni AIDIT aperta sulla schermata Bandi.',
  );

  const startedAt =
    Date.now();

  let applied =
    false;

  while (
    Date.now() -
      startedAt <
    MAX_WAIT_MS
  ) {
    await sleep(
      POLL_INTERVAL_MS,
    );

    const snapshot =
      await getDoc(
        commandRef,
      );

    if (
      !snapshot.exists()
    ) {
      continue;
    }

    const data =
      snapshot.data();

    if (
      data.requestId !==
      requestId
    ) {
      throw new Error(
        'La richiesta locale è stata sostituita da un altro comando.',
      );
    }

    if (
      data.status ===
      'applied'
    ) {
      applied =
        true;

      break;
    }

    if (
      data.status ===
      'failed'
    ) {
      throw new Error(
        typeof data.error ===
          'string'
          ? data.error
          : 'AIDIT non è riuscita a cancellare lo stato locale.',
      );
    }
  }

  if (!applied) {
    exitCode =
      2;

    console.error(
      'Il catalogo remoto è stato azzerato, ma AIDIT non ha ancora applicato il reset locale. Apri l’app sulla schermata Bandi.',
    );
  } else {
    console.log(
      'Reset AIDIT da zero completato: catalogo remoto e stato locale sono puliti.',
    );
  }
} catch (
  error
) {
  exitCode =
    1;

  console.error(
    'Reset AIDIT da zero non riuscito:',
    error instanceof Error
      ? error.message
      : error,
  );
} finally {
  if (
    auth.currentUser
  ) {
    await signOut(
      auth,
    );
  }
}

process.exitCode =
  exitCode;