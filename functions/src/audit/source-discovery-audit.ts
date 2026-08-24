import {
    FieldPath,
    Timestamp,
} from 'firebase-admin/firestore';

import {
    HttpsError,
    onCall,
} from 'firebase-functions/v2/https';

import {
    GMAIL_RUNS_COLLECTION,
    GMAIL_SOURCE_ITEMS_COLLECTION,
} from '../config/gmail.js';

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

const DEFAULT_PAGE_SIZE =
    100;

const MAX_SOURCE_ITEMS_PAGE_SIZE =
    250;

const MAX_SCAN_RUNS_PAGE_SIZE =
    20;

type AuditKind =
    | 'source-items'
    | 'scan-runs';

function requireAuthorizedCaller(
    request: {
        auth?: {
            uid: string;
            token: Record<string, unknown>;
        };
    },
) {
    const uid =
        request.auth?.uid;

    if (!uid) {
        throw new HttpsError(
            'unauthenticated',
            'Devi accedere ad AIDIT prima di esportare l’audit delle fonti.',
        );
    }

    const email =
        typeof request.auth?.token.email ===
        'string'
            ? request.auth.token.email
                .trim()
                .toLowerCase()
            : '';

    if (!ALLOWED_EMAILS.has(email)) {
        throw new HttpsError(
            'permission-denied',
            'Questo account non è autorizzato a esportare l’audit delle fonti.',
        );
    }

    return {
        uid,
        email,
    };
}

function stringValue(
    value: unknown,
) {
    return typeof value === 'string' &&
        value.trim()
        ? value.trim()
        : null;
}

function booleanValue(
    value: unknown,
) {
    return typeof value === 'boolean'
        ? value
        : null;
}

function numberValue(
    value: unknown,
) {
    return typeof value === 'number' &&
        Number.isFinite(value)
        ? value
        : null;
}

function timestampIso(
    value: unknown,
) {
    return value instanceof Timestamp
        ? value.toDate().toISOString()
        : null;
}

function pageSizeFor(
    kind: AuditKind,
    requested: unknown,
) {
    const maximum =
        kind === 'source-items'
            ? MAX_SOURCE_ITEMS_PAGE_SIZE
            : MAX_SCAN_RUNS_PAGE_SIZE;

    if (
        typeof requested !== 'number' ||
        !Number.isFinite(requested)
    ) {
        return Math.min(
            DEFAULT_PAGE_SIZE,
            maximum,
        );
    }

    return Math.max(
        1,
        Math.min(
            Math.floor(requested),
            maximum,
        ),
    );
}

async function exportSourceItemsPage(
    cursor: string | null,
    limit: number,
) {
    let query = adminDb
        .collection(
            GMAIL_SOURCE_ITEMS_COLLECTION,
        )
        .orderBy(
            FieldPath.documentId(),
        )
        .limit(limit);

    if (cursor) {
        query = query.startAfter(cursor);
    }

    const snapshot =
        await query.get();

    const canonicalIds = [
        ...new Set(
            snapshot.docs
                .map(
                    (document) =>
                        stringValue(
                            document.get(
                                'canonicalId',
                            ),
                        ),
                )
                .filter(
                    (
                        value,
                    ): value is string =>
                        Boolean(value),
                ),
        ),
    ];

    const opportunitySnapshots =
        canonicalIds.length > 0
            ? await adminDb.getAll(
                  ...canonicalIds.map(
                      (canonicalId) =>
                          adminDb
                              .collection(
                                  'opportunities',
                              )
                              .doc(canonicalId),
                  ),
              )
            : [];

    const opportunities =
        new Map(
            opportunitySnapshots.map(
                (document) => [
                    document.id,
                    document,
                ],
            ),
        );

    const items = snapshot.docs.map(
        (document) => {
            const canonicalId =
                stringValue(
                    document.get(
                        'canonicalId',
                    ),
                );

            const opportunity =
                canonicalId
                    ? opportunities.get(
                          canonicalId,
                      )
                    : null;

            return {
                id: document.id,
                canonicalId,
                sourceId:
                    stringValue(
                        document.get(
                            'sourceId',
                        ),
                    ),
                sourceName:
                    stringValue(
                        document.get(
                            'sourceName',
                        ),
                    ),
                sourceEntryUrl:
                    stringValue(
                        document.get(
                            'sourceEntryUrl',
                        ),
                    ),
                detailUrl:
                    stringValue(
                        document.get(
                            'detailUrl',
                        ),
                    ),
                evidenceUrl:
                    stringValue(
                        document.get(
                            'evidenceUrl',
                        ),
                    ),
                applicationUrl:
                    stringValue(
                        document.get(
                            'applicationUrl',
                        ),
                    ),
                detailUrlQuality:
                    stringValue(
                        document.get(
                            'detailUrlQuality',
                        ),
                    ),
                linkAccess:
                    stringValue(
                        document.get(
                            'linkAccess',
                        ),
                    ),
                activeInListing:
                    booleanValue(
                        document.get(
                            'activeInListing',
                        ),
                    ),
                firstSeenAt:
                    timestampIso(
                        document.get(
                            'firstSeenAt',
                        ),
                    ),
                lastSeenAt:
                    timestampIso(
                        document.get(
                            'lastSeenAt',
                        ),
                    ),
                lastRunId:
                    stringValue(
                        document.get(
                            'lastRunId',
                        ),
                    ),
                taskPart:
                    stringValue(
                        document.get(
                            'taskPart',
                        ),
                    ),
                subPart:
                    stringValue(
                        document.get(
                            'subPart',
                        ),
                    ),
                cycle:
                    stringValue(
                        document.get(
                            'cycle',
                        ),
                    ),
                opportunity:
                    opportunity?.exists
                        ? {
                              title:
                                  stringValue(
                                      opportunity.get(
                                          'title',
                                      ),
                                  ),
                              promoter:
                                  stringValue(
                                      opportunity.get(
                                          'promoter',
                                      ),
                                  ),
                              territory:
                                  stringValue(
                                      opportunity.get(
                                          'territory',
                                      ),
                                  ),
                              verificationState:
                                  stringValue(
                                      opportunity.get(
                                          'verificationState',
                                      ),
                                  ),
                              publishedAt:
                                  timestampIso(
                                      opportunity.get(
                                          'publishedAt',
                                      ),
                                  ),
                              openDateAt:
                                  timestampIso(
                                      opportunity.get(
                                          'openDateAt',
                                      ),
                                  ),
                              deadlineAt:
                                  timestampIso(
                                      opportunity.get(
                                          'deadlineAt',
                                      ),
                                  ),
                              firstSeenAt:
                                  timestampIso(
                                      opportunity.get(
                                          'firstSeenAt',
                                      ),
                                  ),
                              primaryRunId:
                                  stringValue(
                                      opportunity.get(
                                          'primaryRunId',
                                      ),
                                  ),
                          }
                        : null,
            };
        },
    );

    return {
        items,
        nextCursor:
            snapshot.size === limit
                ? snapshot.docs.at(-1)?.id ??
                  null
                : null,
    };
}

async function exportScanRunsPage(
    cursor: string | null,
    limit: number,
) {
    let query = adminDb
        .collection(
            GMAIL_RUNS_COLLECTION,
        )
        .orderBy(
            FieldPath.documentId(),
        )
        .limit(limit);

    if (cursor) {
        query = query.startAfter(cursor);
    }

    const snapshot =
        await query.get();

    const items = snapshot.docs.map(
        (document) => ({
            id: document.id,
            status:
                stringValue(
                    document.get('status'),
                ),
            taskPart:
                stringValue(
                    document.get(
                        'taskPart',
                    ),
                ),
            subPart:
                stringValue(
                    document.get(
                        'subPart',
                    ),
                ),
            cycle:
                stringValue(
                    document.get('cycle'),
                ),
            scanStatus:
                stringValue(
                    document.get(
                        'scanStatus',
                    ),
                ),
            scheduledAt:
                stringValue(
                    document.get(
                        'scheduledAt',
                    ),
                ),
            scannedAt:
                stringValue(
                    document.get(
                        'scannedAt',
                    ),
                ),
            endpointsAssigned:
                numberValue(
                    document.get(
                        'endpointsAssigned',
                    ),
                ),
            endpointsCompleted:
                numberValue(
                    document.get(
                        'endpointsCompleted',
                    ),
                ),
            endpointsFailed:
                numberValue(
                    document.get(
                        'endpointsFailed',
                    ),
                ),
            sourcesAssigned:
                numberValue(
                    document.get(
                        'sourcesAssigned',
                    ),
                ),
            sourcesCompleted:
                numberValue(
                    document.get(
                        'sourcesCompleted',
                    ),
                ),
            sourcesPartial:
                numberValue(
                    document.get(
                        'sourcesPartial',
                    ),
                ),
            sourcesFailed:
                numberValue(
                    document.get(
                        'sourcesFailed',
                    ),
                ),
            opportunitiesReceived:
                numberValue(
                    document.get(
                        'opportunitiesReceived',
                    ),
                ),
            opportunitiesAccepted:
                numberValue(
                    document.get(
                        'opportunitiesAccepted',
                    ),
                ),
            opportunitiesRejectedByQuality:
                numberValue(
                    document.get(
                        'opportunitiesRejectedByQuality',
                    ),
                ),
            sourceReports:
                Array.isArray(
                    document.get(
                        'sourceReports',
                    ),
                )
                    ? document.get(
                          'sourceReports',
                      )
                    : [],
        }),
    );

    return {
        items,
        nextCursor:
            snapshot.size === limit
                ? snapshot.docs.at(-1)?.id ??
                  null
                : null,
    };
}

export const exportAiditSourceDiscoveryAudit =
    onCall(
        {
            region: REGION,
            memory: '512MiB',
            timeoutSeconds: 120,
            maxInstances: 1,
            concurrency: 1,
        },
        async (request) => {
            const caller =
                requireAuthorizedCaller(
                    request,
                );

            const data =
                typeof request.data ===
                    'object' &&
                request.data !== null
                    ? request.data as Record<
                          string,
                          unknown
                      >
                    : {};

            const kind =
                data.kind === 'scan-runs'
                    ? 'scan-runs'
                    : data.kind ===
                        'source-items'
                      ? 'source-items'
                      : null;

            if (!kind) {
                throw new HttpsError(
                    'invalid-argument',
                    'kind deve essere source-items oppure scan-runs.',
                );
            }

            const cursor =
                stringValue(data.cursor);

            const limit =
                pageSizeFor(
                    kind,
                    data.limit,
                );

            const page =
                kind === 'source-items'
                    ? await exportSourceItemsPage(
                          cursor,
                          limit,
                      )
                    : await exportScanRunsPage(
                          cursor,
                          limit,
                      );

            return {
                schema:
                    'AIDIT_SOURCE_DISCOVERY_PAGE_V1',
                projectId:
                    process.env.GCLOUD_PROJECT ??
                    'aidit-71492',
                exportedAt:
                    new Date().toISOString(),
                exportedByUid:
                    caller.uid,
                exportedByEmail:
                    caller.email,
                kind,
                ...page,
            };
        },
    );