import {
    FieldValue,
    Timestamp,
} from 'firebase-admin/firestore';

import * as logger from 'firebase-functions/logger';

import {
    adminDb as db,
} from '../lib/firebase-admin.js';

const MIGRATIONS_COLLECTION =
  'backendMigrations';

const MIGRATION_ID =
  'gmail-v2-clean-slate';

const BATCH_SIZE =
  400;

async function deleteCollection(
  collectionName:
    string,
) {
  let deleted =
    0;

  while (
    true
  ) {
    const snapshot =
      await db
        .collection(
          collectionName,
        )
        .limit(
          BATCH_SIZE,
        )
        .get();

    if (
      snapshot.empty
    ) {
      break;
    }

    const batch =
      db.batch();

    for (
      const doc
      of snapshot.docs
    ) {
      batch.delete(
        doc.ref,
      );
    }

    await batch.commit();

    deleted +=
      snapshot.size;
  }

  return deleted;
}

/**
 * Migrazione una-tantum.
 *
 * Viene eseguita dalla nuova pipeline Gmail DOPO che OAuth Gmail è stato
 * validato con successo e PRIMA di importare il primo messaggio V2.
 *
 * Riparte con il catalogo remoto completamente pulito:
 * - opportunities
 * - opportunitySourceItems
 * - sourceRuns
 *
 * La migrazione gira prima del primo import Gmail V2, quindi eliminare
 * tutta la collection opportunities è intenzionale e sicuro per questo switch.
 * Non tocca utenti, organizzazioni o configurazioni aziendali.
 */
export async function ensureLegacyScraperDataPurged() {
  const migrationRef =
    db
      .collection(
        MIGRATIONS_COLLECTION,
      )
      .doc(
        MIGRATION_ID,
      );

  const current =
    await migrationRef.get();

  if (
    current.exists &&
    current.get(
      'status',
    ) ===
      'COMPLETED'
  ) {
    return {
      alreadyCompleted:
        true,

      opportunitiesDeleted:
        current.get(
          'opportunitiesDeleted',
        ) ?? 0,

      sourceItemsDeleted:
        current.get(
          'sourceItemsDeleted',
        ) ?? 0,

      sourceRunsDeleted:
        current.get(
          'sourceRunsDeleted',
        ) ?? 0,
    };
  }

  const startedAt =
    new Date();

  await migrationRef.set(
    {
      migrationId:
        MIGRATION_ID,

      status:
        'PROCESSING',

      startedAt:
        Timestamp.fromDate(
          startedAt,
        ),

      updatedAt:
        FieldValue.serverTimestamp(),
    },

    {
      merge:
        true,
    },
  );

  try {
    const sourceItemsDeleted =
      await deleteCollection(
        'opportunitySourceItems',
      );

    const sourceRunsDeleted =
      await deleteCollection(
        'sourceRuns',
      );

    const opportunitiesDeleted =
      await deleteCollection(
        'opportunities',
      );

    await migrationRef.set(
      {
        status:
          'COMPLETED',

        opportunitiesDeleted,
        sourceItemsDeleted,
        sourceRunsDeleted,

        completedAt:
          FieldValue.serverTimestamp(),

        updatedAt:
          FieldValue.serverTimestamp(),

        lastError:
          FieldValue.delete(),
      },

      {
        merge:
          true,
      },
    );

    logger.info(
      'AIDIT legacy scraper data purged',
      {
        opportunitiesDeleted,
        sourceItemsDeleted,
        sourceRunsDeleted,
      },
    );

    return {
      alreadyCompleted:
        false,

      opportunitiesDeleted,
      sourceItemsDeleted,
      sourceRunsDeleted,
    };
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

    await migrationRef.set(
      {
        status:
          'FAILED',

        lastError:
          message,

        updatedAt:
          FieldValue.serverTimestamp(),
      },

      {
        merge:
          true,
      },
    );

    throw error;
  }
}