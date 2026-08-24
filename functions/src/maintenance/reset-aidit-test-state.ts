import {
    FieldValue,
} from 'firebase-admin/firestore';

import {
    HttpsError,
    onCall,
} from 'firebase-functions/v2/https';

import * as logger from 'firebase-functions/logger';

import {
    adminDb,
} from '../lib/firebase-admin.js';

const REGION =
    'europe-west1';

const ALLOWED_EMAILS =
    new Set([
        'palmi.motovlog@gmail.com',
        'andrea.palmisano.work@gmail.com',
    ]);

const REQUIRED_CONFIRMATION =
    'RESET_AIDIT_ZERO';

const BATCH_SIZE =
    400;

const RESET_COLLECTIONS = [
    'opportunities',
    'gmailOpportunitySourceItems',
    'gmailScanRuns',
    'opportunitySourceItems',
    'sourceRuns',
] as const;

async function deleteCollection(
    collectionName: string,
) {
    let deleted =
        0;

    while (true) {
        const snapshot =
            await adminDb
                .collection(
                    collectionName,
                )
                .limit(
                    BATCH_SIZE,
                )
                .get();

        if (snapshot.empty) {
            break;
        }

        const batch =
            adminDb.batch();

        for (
            const document
            of snapshot.docs
        ) {
            batch.delete(
                document.ref,
            );
        }

        await batch.commit();

        deleted +=
            snapshot.size;
    }

    return deleted;
}

function requireAuthorizedCaller(
    request: {
        auth?: {
            uid: string;
            token: Record<string, unknown>;
        };
        data: unknown;
    },
) {
    const uid =
        request.auth?.uid;

    if (!uid) {
        throw new HttpsError(
            'unauthenticated',
            'Devi accedere ad AIDIT prima di eseguire il reset.',
        );
    }

    const email =
        typeof request.auth?.token.email ===
        'string'
            ? request.auth.token.email
                .trim()
                .toLowerCase()
            : '';

    if (
        !ALLOWED_EMAILS.has(
            email,
        )
    ) {
        throw new HttpsError(
            'permission-denied',
            'Questo account non è autorizzato a resettare AIDIT.',
        );
    }

    const confirmation =
        typeof request.data ===
            'object' &&
        request.data !== null &&
        'confirmation' in request.data &&
        typeof request.data.confirmation ===
            'string'
            ? request.data.confirmation
            : '';

    if (
        confirmation !==
        REQUIRED_CONFIRMATION
    ) {
        throw new HttpsError(
            'failed-precondition',
            'Conferma di sicurezza non valida.',
        );
    }

    return {
        uid,
        email,
    };
}

export const resetAiditTestState =
    onCall(
        {
            region:
                REGION,

            memory:
                '256MiB',

            timeoutSeconds:
                540,

            maxInstances:
                1,

            concurrency:
                1,
        },

        async (request) => {
            const caller =
                requireAuthorizedCaller(
                    request,
                );

            const resetRef =
                adminDb
                    .collection(
                        'backendMaintenance',
                    )
                    .doc(
                        'aidit-test-reset',
                    );

            await resetRef.set(
                {
                    status:
                        'PROCESSING',

                    requestedByUid:
                        caller.uid,

                    requestedByEmail:
                        caller.email,

                    startedAt:
                        FieldValue.serverTimestamp(),

                    completedAt:
                        null,

                    lastError:
                        FieldValue.delete(),
                },

                {
                    merge:
                        true,
                },
            );

            try {
                const deleted: Record<
                    string,
                    number
                > = {};

                for (
                    const collectionName
                    of RESET_COLLECTIONS
                ) {
                    deleted[collectionName] =
                        await deleteCollection(
                            collectionName,
                        );
                }

                const totalDeleted =
                    Object.values(
                        deleted,
                    ).reduce(
                        (
                            total,
                            value,
                        ) =>
                            total + value,
                        0,
                    );

                await resetRef.set(
                    {
                        status:
                            'COMPLETED',

                        deleted,
                        totalDeleted,

                        completedAt:
                            FieldValue.serverTimestamp(),
                    },

                    {
                        merge:
                            true,
                    },
                );

                logger.info(
                    'AIDIT test state reset completed',
                    {
                        uid:
                            caller.uid,

                        email:
                            caller.email,

                        deleted,
                        totalDeleted,
                    },
                );

                return {
                    ok:
                        true,

                    deleted,
                    totalDeleted,
                };
            } catch (error) {
                const message =
                    error instanceof Error
                        ? error.message
                        : String(error);

                await resetRef.set(
                    {
                        status:
                            'FAILED',

                        lastError:
                            message,

                        failedAt:
                            FieldValue.serverTimestamp(),
                    },

                    {
                        merge:
                            true,
                    },
                );

                logger.error(
                    'AIDIT test state reset failed',
                    {
                        uid:
                            caller.uid,

                        email:
                            caller.email,

                        error:
                            message,
                    },
                );

                throw new HttpsError(
                    'internal',
                    'Reset remoto AIDIT non riuscito.',
                );
            }
        },
    );