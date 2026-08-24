import {
    FieldValue,
} from "firebase-admin/firestore";

import * as logger from "firebase-functions/logger";

import {
    adminDb as db,
} from "../lib/firebase-admin.js";

import {
    runGmailIngestion,
} from "../ingestion/run-gmail-ingestion.js";

const RECOVERY_VERSION =
    "aidit-parser-v5-5-2026-08-17";

const RECOVERY_DATE_FILTER =
    "after:2026/08/06 before:2026/08/18";

const RECOVERY_MARKER_COLLECTION =
    "aiditMaintenance";

let completedInCurrentInstance = false;

/*
 * Recovery una tantum della finestra in cui le Scheduled Task hanno iniziato
 * a produrre involucri JSON diversi dal contratto storico.
 *
 * - il polling normale resta `newer_than:2d`;
 * - durante questa migrazione leggiamo soltanto 7-17 agosto 2026;
 * - i messaggi già PROCESSED vengono saltati dal normale processMessage;
 * - i REJECTED vengono riprovati una sola volta con questa recoveryVersion;
 * - una variante ancora sconosciuta resta REJECTED e non viene riprovata in
 *   loop nelle esecuzioni successive;
 * - il marker viene scritto solo se l'intera passata termina senza errori.
 *
 * Se una Cloud Function dovesse interrompersi a metà, gli stati già scritti
 * restano persistenti e la run successiva riprende in modo idempotente.
 */
export async function recoverAiditParserRejections(): Promise<boolean> {
    if (completedInCurrentInstance) {
        return false;
    }

    const markerRef = db
        .collection(
            RECOVERY_MARKER_COLLECTION,
        )
        .doc(RECOVERY_VERSION);

    const marker = await markerRef.get();

    if (marker.exists) {
        completedInCurrentInstance = true;
        return false;
    }

    logger.info(
        "AIDIT parser drift recovery starting",
        {
            recoveryVersion:
                RECOVERY_VERSION,
            dateFilter:
                RECOVERY_DATE_FILTER,
        },
    );

    await runGmailIngestion({
        dateFilter:
            RECOVERY_DATE_FILTER,
        retryRejected: true,
        recoveryVersion:
            RECOVERY_VERSION,
    });

    await markerRef.set(
        {
            recoveryVersion:
                RECOVERY_VERSION,
            dateFilter:
                RECOVERY_DATE_FILTER,
            completedAt:
                FieldValue.serverTimestamp(),
        },
        {
            merge: true,
        },
    );

    completedInCurrentInstance = true;

    logger.info(
        "AIDIT parser drift recovery completed",
        {
            recoveryVersion:
                RECOVERY_VERSION,
        },
    );

    return true;
}
