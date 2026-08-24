import { defineJsonSecret } from 'firebase-functions/params';

export type AiditGmailOAuthSecret = {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
};

export const AIDIT_GMAIL_OAUTH =
  defineJsonSecret<AiditGmailOAuthSecret>(
    'AIDIT_GMAIL_OAUTH',
    {
      description:
        'Credenziali OAuth Gmail read-only usate da AIDIT per leggere le email AIDIT-BANDI-V2.',
    },
  );

export const AIDIT_GMAIL_MAILBOX =
  'andrea.palmisano.work@gmail.com';

export const AIDIT_GMAIL_SUBJECT_PREFIX =
  'AIDIT-BANDI-V2 |';

export const GMAIL_MESSAGES_COLLECTION =
  'gmailIngestionMessages';

export const GMAIL_RUNS_COLLECTION =
  'gmailScanRuns';

export const GMAIL_SOURCE_ITEMS_COLLECTION =
  'gmailOpportunitySourceItems';