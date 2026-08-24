import * as logger from 'firebase-functions/logger';

import { onSchedule } from 'firebase-functions/v2/scheduler';

import {
    AIDIT_GMAIL_OAUTH,
} from './config/gmail.js';

import {
    runGmailIngestion,
} from './ingestion/run-gmail-ingestion.js';

import {
    recoverAiditParserRejections,
} from './maintenance/recover-parser-rejections.js';

import {
    cleanupRecentAiditDuplicates,
} from './maintenance/dedupe-aidit-opportunities.js';

/*
 * IMPORTANTE
 * ----------
 * Il vecchio crawler Confindustria NON viene più esportato come
 * Cloud Function schedulata. La sua implementazione rimane intatta in:
 *
 *   - src/ingestion/run-ingestion.ts
 *   - src/scrapers/confindustria.ts
 *   - src/config/sources.ts
 *
 * Per riattivarlo in futuro sarà sufficiente ripristinare un export
 * onSchedule che richiami runConfindustriaIngestion().
 */

export const ingestAiditGmail =
    onSchedule(
        {
            schedule:
                '*/5 * * * *',

            timeZone:
                'Europe/Rome',

            region:
                'europe-west1',

            memory:
                '512MiB',

            timeoutSeconds:
                300,

            maxInstances:
                1,

            concurrency:
                1,

            retryCount:
                1,

            secrets: [
                AIDIT_GMAIL_OAUTH,
            ],
        },

        async () => {
            const recoveryRan =
                await recoverAiditParserRejections();

            if (!recoveryRan) {
                await runGmailIngestion();
            }

            /*
             * Pulizia conservativa post-ingestione.
             *
             * Non modifica il crawler né la logica di ingestione: interviene
             * soltanto se sono già presenti due record con la stessa
             * semanticKey e con dettagli compatibili. Se la manutenzione
             * fallisce, la scansione appena completata resta comunque valida.
             */
            try {
                await cleanupRecentAiditDuplicates(
                    new Date(),
                );
            } catch (error) {
                logger.error(
                    'AIDIT duplicate cleanup after ingestion failed',
                    {
                        error:
                            error instanceof Error
                                ? error.message
                                : String(error),
                    },
                );
            }
        },
    );

export {
    createOrganizationInvitation,
    listOrganizationInvitations,
    redeemOrganizationInvitation,
    revokeOrganizationInvitation,
    validateOrganizationInvitation
} from './invitations.js';

export {
    resetAiditTestState
} from './maintenance/reset-aidit-test-state.js';


export {
    exportAiditSourceDiscoveryAudit
} from './audit/source-discovery-audit.js';

export {
    cleanupAiditDuplicateOpportunities
} from './maintenance/dedupe-aidit-opportunities.js';
