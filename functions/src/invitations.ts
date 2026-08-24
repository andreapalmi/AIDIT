import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, } from 'firebase-admin/firestore';
import { HttpsError, onCall, } from 'firebase-functions/v2/https';
import { createHash, randomBytes } from 'node:crypto';
import { adminDb } from './lib/firebase-admin.js';

const REGION = 'europe-west1';
const INVITATION_VALIDITY_DAYS = 14;
const INVITATION_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const INVITATION_RANDOM_LENGTH = 12;

const invitationsCollection = adminDb.collection(
    'organizationInvitations',
);

function normalizeInvitationCode(value: unknown) {
    if (typeof value !== 'string') {
        return '';
    }

    return value
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
}

function formatInvitationCode(value: string) {
    return value.match(/.{1,4}/g)?.join('-') ?? value;
}

function hashInvitationCode(value: string) {
    return createHash('sha256')
        .update(value, 'utf8')
        .digest('hex');
}

function createInvitationCode() {
    const bytes = randomBytes(
        INVITATION_RANDOM_LENGTH,
    );

    let rawCode = '';

    for (const byte of bytes) {
        rawCode += INVITATION_ALPHABET[
            byte & 31
        ];
    }

    return {
        rawCode,
        formattedCode:
            formatInvitationCode(rawCode),
    };
}

function cleanDisplayName(value: unknown) {
    if (typeof value !== 'string') {
        return '';
    }

    return value
        .trim()
        .replace(/\s+/g, ' ');
}

function cleanEmail(value: unknown) {
    if (typeof value !== 'string') {
        return '';
    }

    return value
        .trim()
        .toLowerCase();
}

function invitationError(
    code:
        | 'invalid-argument'
        | 'not-found'
        | 'failed-precondition'
        | 'permission-denied'
        | 'unauthenticated'
        | 'already-exists'
        | 'internal',

    aiditCode: string,
    message: string,
): never {
    throw new HttpsError(
        code,
        message,
        {
            code:
                aiditCode,
        },
    );
}

function timestampMillis(value: unknown) {
    if (value instanceof Timestamp) {
        return value.toMillis();
    }

    return 0;
}

async function getCallerOrganization(
    uid: string,
) {
    const userRef =
        adminDb.doc(
            `users/${uid}`,
        );

    const userSnapshot =
        await userRef.get();

    if (!userSnapshot.exists) {
        invitationError(
            'permission-denied',
            'aidit/invitation-not-allowed',
            'Profilo AIDIT non disponibile.',
        );
    }

    const userData =
        userSnapshot.data() ?? {};

    const organizationId =
        typeof userData.organizationId ===
        'string'
            ? userData.organizationId
            : '';

    if (!organizationId) {
        invitationError(
            'permission-denied',
            'aidit/invitation-not-allowed',
            'Azienda AIDIT non disponibile.',
        );
    }

    const [
        organizationSnapshot,
        memberSnapshot,
    ] =
        await Promise.all([
            adminDb
                .doc(
                    `organizations/${organizationId}`,
                )
                .get(),

            adminDb
                .doc(
                    `organizations/${organizationId}/members/${uid}`,
                )
                .get(),
        ]);

    if (
        !organizationSnapshot.exists ||
        !memberSnapshot.exists ||
        organizationSnapshot.data()
            ?.status !== 'active'
    ) {
        invitationError(
            'permission-denied',
            'aidit/invitation-not-allowed',
            'Non puoi creare inviti per questa azienda.',
        );
    }

    const organizationData =
        organizationSnapshot.data() ??
        {};

    return {
        organizationId,

        organizationName:
            typeof organizationData.name ===
            'string'
                ? organizationData.name
                : 'Azienda AIDIT',

        inviterName:
            typeof userData.displayName ===
            'string'
                ? userData.displayName
                : '',
    };
}

export const listOrganizationInvitations =
    onCall(
        {
            region:
                REGION,

            memory:
                '256MiB',

            timeoutSeconds:
                20,

            maxInstances:
                10,
        },

        async (request) => {
            const uid =
                request.auth?.uid;

            if (!uid) {
                invitationError(
                    'unauthenticated',
                    'aidit/auth-required',
                    'Devi accedere ad AIDIT.',
                );
            }

            const {
                organizationId,
            } =
                await getCallerOrganization(
                    uid,
                );

            const snapshot =
                await invitationsCollection
                    .where(
                        'organizationId',
                        '==',
                        organizationId,
                    )
                    .get();

            const invitations =
                snapshot.docs
                    .map(
                        (
                            document,
                        ) => {
                            const data =
                                document.data();

                            return {
                                id:
                                    document.id,

                                invitedName:
                                    typeof data.invitedName ===
                                    'string'
                                        ? data.invitedName
                                        : 'Collega',

                                status:
                                    data.status ===
                                        'accepted' ||
                                    data.status ===
                                        'revoked'
                                        ? data.status
                                        : 'pending',

                                codeLast4:
                                    typeof data.codeLast4 ===
                                    'string'
                                        ? data.codeLast4
                                        : '',

                                createdAtMillis:
                                    timestampMillis(
                                        data.createdAt,
                                    ),

                                expiresAtMillis:
                                    timestampMillis(
                                        data.expiresAt,
                                    ),

                                acceptedDisplayName:
                                    typeof data.acceptedDisplayName ===
                                    'string'
                                        ? data.acceptedDisplayName
                                        : '',
                            };
                        },
                    )
                    .sort(
                        (
                            a,
                            b,
                        ) =>
                            b.createdAtMillis -
                            a.createdAtMillis,
                    )
                    .slice(
                        0,
                        50,
                    );

            return {
                invitations,
            };
        },
    );

export const createOrganizationInvitation =
    onCall(
        {
            region:
                REGION,

            memory:
                '256MiB',

            timeoutSeconds:
                30,

            maxInstances:
                10,
        },

        async (request) => {
            const uid =
                request.auth?.uid;

            if (!uid) {
                invitationError(
                    'unauthenticated',
                    'aidit/auth-required',
                    'Devi accedere ad AIDIT.',
                );
            }

            const invitedName =
                cleanDisplayName(
                    request.data
                        ?.invitedName,
                );

            if (
                invitedName.length <
                    2 ||
                invitedName.length >
                    100
            ) {
                invitationError(
                    'invalid-argument',
                    'aidit/invalid-invited-name',
                    'Inserisci il nome del collega.',
                );
            }

            const {
                organizationId,
                organizationName,
                inviterName,
            } =
                await getCallerOrganization(
                    uid,
                );

            const createdAt =
                Timestamp.now();

            const expiresAt =
                Timestamp.fromMillis(
                    createdAt.toMillis() +
                        INVITATION_VALIDITY_DAYS *
                            24 *
                            60 *
                            60 *
                            1000,
                );

            for (
                let attempt = 0;
                attempt < 5;
                attempt += 1
            ) {
                const {
                    rawCode,
                    formattedCode,
                } =
                    createInvitationCode();

                const invitationId =
                    hashInvitationCode(
                        rawCode,
                    );

                const invitationRef =
                    invitationsCollection.doc(
                        invitationId,
                    );

                try {
                    await invitationRef.create(
                        {
                            organizationId,
                            organizationName,
                            invitedName,

                            invitedBy:
                                uid,

                            invitedByName:
                                inviterName,

                            role:
                                'member',

                            status:
                                'pending',

                            codeLast4:
                                rawCode.slice(
                                    -4,
                                ),

                            createdAt,
                            expiresAt,

                            acceptedAt:
                                null,

                            acceptedBy:
                                null,

                            acceptedDisplayName:
                                null,

                            acceptedEmail:
                                null,

                            revokedAt:
                                null,

                            revokedBy:
                                null,
                        },
                    );

                    return {
                        invitationId,

                        code:
                            formattedCode,

                        invitedName,
                        organizationName,

                        expiresAt:
                            expiresAt
                                .toDate()
                                .toISOString(),
                    };
                } catch (error) {
                    const errorCode =
                        (
                            error as {
                                code?:
                                    | number
                                    | string;
                            }
                        ).code;

                    if (
                        errorCode ===
                            6 ||
                        errorCode ===
                            '6' ||
                        errorCode ===
                            'already-exists'
                    ) {
                        continue;
                    }

                    throw error;
                }
            }

            invitationError(
                'internal',
                'aidit/invitation-generation-failed',
                'Non siamo riusciti a generare il codice.',
            );
        },
    );

export const validateOrganizationInvitation =
    onCall(
        {
            region:
                REGION,

            memory:
                '256MiB',

            timeoutSeconds:
                20,

            maxInstances:
                20,
        },

        async (request) => {
            const normalizedCode =
                normalizeInvitationCode(
                    request.data
                        ?.code,
                );

            if (
                normalizedCode.length !==
                INVITATION_RANDOM_LENGTH
            ) {
                invitationError(
                    'invalid-argument',
                    'aidit/invalid-organization-invitation',
                    'Codice non valido.',
                );
            }

            const invitationId =
                hashInvitationCode(
                    normalizedCode,
                );

            const invitationSnapshot =
                await invitationsCollection
                    .doc(
                        invitationId,
                    )
                    .get();

            if (
                !invitationSnapshot.exists
            ) {
                invitationError(
                    'not-found',
                    'aidit/invalid-organization-invitation',
                    'Codice non valido.',
                );
            }

            const invitation =
                invitationSnapshot.data() ??
                {};

            const expiresAtMillis =
                timestampMillis(
                    invitation.expiresAt,
                );

            if (
                invitation.status !==
                    'pending' ||
                expiresAtMillis <=
                    Date.now()
            ) {
                invitationError(
                    'failed-precondition',
                    'aidit/organization-invitation-expired',
                    'Codice già utilizzato oppure scaduto.',
                );
            }

            const organizationId =
                typeof invitation.organizationId ===
                'string'
                    ? invitation.organizationId
                    : '';

            if (!organizationId) {
                invitationError(
                    'failed-precondition',
                    'aidit/organization-not-available',
                    'L’azienda non è disponibile.',
                );
            }

            const organizationSnapshot =
                await adminDb
                    .doc(
                        `organizations/${organizationId}`,
                    )
                    .get();

            if (
                !organizationSnapshot.exists ||
                organizationSnapshot.data()
                    ?.status !==
                    'active'
            ) {
                invitationError(
                    'failed-precondition',
                    'aidit/organization-not-available',
                    'L’azienda non è disponibile.',
                );
            }

            return {
                invitedName:
                    typeof invitation.invitedName ===
                    'string'
                        ? invitation.invitedName
                        : '',

                organizationName:
                    typeof invitation.organizationName ===
                    'string'
                        ? invitation.organizationName
                        : 'Azienda AIDIT',

                expiresAt:
                    new Date(
                        expiresAtMillis,
                    ).toISOString(),
            };
        },
    );

export const redeemOrganizationInvitation =
    onCall(
        {
            region:
                REGION,

            memory:
                '256MiB',

            timeoutSeconds:
                30,

            maxInstances:
                20,
        },

        async (request) => {
            const uid =
                request.auth?.uid;

            if (!uid) {
                invitationError(
                    'unauthenticated',
                    'aidit/auth-required',
                    'Devi creare il tuo account AIDIT.',
                );
            }

            const normalizedCode =
                normalizeInvitationCode(
                    request.data
                        ?.code,
                );

            const displayName =
                cleanDisplayName(
                    request.data
                        ?.displayName,
                );

            const requestedEmail =
                cleanEmail(
                    request.data
                        ?.email,
                );

            if (
                normalizedCode.length !==
                INVITATION_RANDOM_LENGTH
            ) {
                invitationError(
                    'invalid-argument',
                    'aidit/invalid-organization-invitation',
                    'Codice non valido.',
                );
            }

            if (
                displayName.length <
                    2 ||
                displayName.length >
                    100
            ) {
                invitationError(
                    'invalid-argument',
                    'aidit/invalid-display-name',
                    'Inserisci nome e cognome.',
                );
            }

            const authUser =
                await getAuth().getUser(
                    uid,
                );

            const authEmail =
                cleanEmail(
                    authUser.email,
                );

            if (
                !authEmail ||
                authEmail !==
                    requestedEmail
            ) {
                invitationError(
                    'failed-precondition',
                    'aidit/email-mismatch',
                    'L’email non corrisponde all’account appena creato.',
                );
            }

            const invitationId =
                hashInvitationCode(
                    normalizedCode,
                );

            const invitationRef =
                invitationsCollection.doc(
                    invitationId,
                );

            const result =
                await adminDb.runTransaction(
                    async (
                        transaction,
                    ) => {
                        const invitationSnapshot =
                            await transaction.get(
                                invitationRef,
                            );

                        if (
                            !invitationSnapshot.exists
                        ) {
                            invitationError(
                                'not-found',
                                'aidit/invalid-organization-invitation',
                                'Codice non valido.',
                            );
                        }

                        const invitation =
                            invitationSnapshot.data() ??
                            {};

                        const expiresAtMillis =
                            timestampMillis(
                                invitation.expiresAt,
                            );

                        if (
                            invitation.status !==
                                'pending' ||
                            expiresAtMillis <=
                                Date.now()
                        ) {
                            invitationError(
                                'failed-precondition',
                                'aidit/organization-invitation-expired',
                                'Codice già utilizzato oppure scaduto.',
                            );
                        }

                        const organizationId =
                            typeof invitation.organizationId ===
                            'string'
                                ? invitation.organizationId
                                : '';

                        if (
                            !organizationId
                        ) {
                            invitationError(
                                'failed-precondition',
                                'aidit/organization-not-available',
                                'L’azienda non è disponibile.',
                            );
                        }

                        const organizationRef =
                            adminDb.doc(
                                `organizations/${organizationId}`,
                            );

                        const userRef =
                            adminDb.doc(
                                `users/${uid}`,
                            );

                        const memberRef =
                            adminDb.doc(
                                `organizations/${organizationId}/members/${uid}`,
                            );

                        const [
                            organizationSnapshot,
                            userSnapshot,
                            memberSnapshot,
                        ] =
                            await Promise.all(
                                [
                                    transaction.get(
                                        organizationRef,
                                    ),

                                    transaction.get(
                                        userRef,
                                    ),

                                    transaction.get(
                                        memberRef,
                                    ),
                                ],
                            );

                        if (
                            !organizationSnapshot.exists ||
                            organizationSnapshot.data()
                                ?.status !==
                                'active'
                        ) {
                            invitationError(
                                'failed-precondition',
                                'aidit/organization-not-available',
                                'L’azienda non è disponibile.',
                            );
                        }

                        if (
                            userSnapshot.exists ||
                            memberSnapshot.exists
                        ) {
                            invitationError(
                                'already-exists',
                                'aidit/account-already-associated',
                                'Questo account è già associato a un’azienda.',
                            );
                        }

                        const now =
                            FieldValue.serverTimestamp();

                        transaction.set(
                            userRef,
                            {
                                uid,
                                displayName,

                                email:
                                    authEmail,

                                organizationId,

                                role:
                                    'member',

                                createdAt:
                                    now,
                            },
                        );

                        transaction.set(
                            memberRef,
                            {
                                uid,
                                displayName,

                                email:
                                    authEmail,

                                role:
                                    'member',

                                joinedAt:
                                    now,
                            },
                        );

                        transaction.update(
                            invitationRef,
                            {
                                status:
                                    'accepted',

                                acceptedAt:
                                    now,

                                acceptedBy:
                                    uid,

                                acceptedDisplayName:
                                    displayName,

                                acceptedEmail:
                                    authEmail,
                            },
                        );

                        return {
                            organizationId,

                            organizationName:
                                typeof invitation.organizationName ===
                                'string'
                                    ? invitation.organizationName
                                    : 'Azienda AIDIT',
                        };
                    },
                );

            return result;
        },
    );

export const revokeOrganizationInvitation =
    onCall(
        {
            region:
                REGION,

            memory:
                '256MiB',

            timeoutSeconds:
                20,

            maxInstances:
                10,
        },

        async (request) => {
            const uid =
                request.auth?.uid;

            if (!uid) {
                invitationError(
                    'unauthenticated',
                    'aidit/auth-required',
                    'Devi accedere ad AIDIT.',
                );
            }

            const invitationId =
                typeof request.data
                    ?.invitationId ===
                'string'
                    ? request.data.invitationId.trim()
                    : '';

            if (
                !/^[a-f0-9]{64}$/.test(
                    invitationId,
                )
            ) {
                invitationError(
                    'invalid-argument',
                    'aidit/invalid-organization-invitation',
                    'Invito non valido.',
                );
            }

            const {
                organizationId,
            } =
                await getCallerOrganization(
                    uid,
                );

            const invitationRef =
                invitationsCollection.doc(
                    invitationId,
                );

            await adminDb.runTransaction(
                async (
                    transaction,
                ) => {
                    const invitationSnapshot =
                        await transaction.get(
                            invitationRef,
                        );

                    if (
                        !invitationSnapshot.exists
                    ) {
                        invitationError(
                            'not-found',
                            'aidit/invalid-organization-invitation',
                            'Invito non disponibile.',
                        );
                    }

                    const invitation =
                        invitationSnapshot.data() ??
                        {};

                    if (
                        invitation.organizationId !==
                        organizationId
                    ) {
                        invitationError(
                            'permission-denied',
                            'aidit/invitation-not-allowed',
                            'Non puoi revocare questo invito.',
                        );
                    }

                    if (
                        invitation.status !==
                        'pending'
                    ) {
                        invitationError(
                            'failed-precondition',
                            'aidit/invitation-not-pending',
                            'Questo invito non è più attivo.',
                        );
                    }

                    transaction.update(
                        invitationRef,
                        {
                            status:
                                'revoked',

                            revokedAt:
                                FieldValue.serverTimestamp(),

                            revokedBy:
                                uid,
                        },
                    );
                },
            );

            return {
                revoked:
                    true,
            };
        },
    );