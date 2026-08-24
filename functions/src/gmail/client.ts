import {
    AIDIT_GMAIL_MAILBOX,
    AIDIT_GMAIL_SUBJECT_PREFIX,
    type AiditGmailOAuthSecret,
} from '../config/gmail.js';

export type GmailHeader = {
  name?: string | null;
  value?: string | null;
};

export type GmailMessagePart = {
  mimeType?: string | null;
  filename?: string | null;
  headers?: GmailHeader[] | null;
  body?: {
    data?: string | null;
    size?: number | null;
  } | null;
  parts?: GmailMessagePart[] | null;
};

export type GmailMessage = {
  id?: string | null;
  threadId?: string | null;
  internalDate?: string | null;
  labelIds?: string[] | null;
  payload?: GmailMessagePart | null;
};

type GmailListResponse = {
  messages?: Array<{
    id?: string | null;
    threadId?: string | null;
  }> | null;
  nextPageToken?: string | null;
};

type OAuthTokenResponse = {
  access_token?: string;
  expires_in?: number;
  token_type?: string;
  error?: string;
  error_description?: string;
};

async function readErrorBody(
  response: Response,
) {
  try {
    return await response.text();
  } catch {
    return '';
  }
}

async function gmailJson<T>(
  url: URL,
  accessToken: string,
): Promise<T> {
  const response = await fetch(
    url,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    },
  );

  if (!response.ok) {
    const body =
      await readErrorBody(
        response,
      );

    throw new Error(
      `Gmail API ${response.status}: ${body || response.statusText}`,
    );
  }

  return await response.json() as T;
}

export async function getGmailAccessToken(
  config: AiditGmailOAuthSecret,
) {
  const params =
    new URLSearchParams({
      client_id:
        config.clientId,

      client_secret:
        config.clientSecret,

      refresh_token:
        config.refreshToken,

      grant_type:
        'refresh_token',
    });

  const response =
    await fetch(
      'https://oauth2.googleapis.com/token',
      {
        method: 'POST',

        headers: {
          'Content-Type':
            'application/x-www-form-urlencoded',

          Accept:
            'application/json',
        },

        body:
          params,
      },
    );

  const body =
    await response.json() as OAuthTokenResponse;

  if (
    !response.ok ||
    typeof body.access_token !== 'string' ||
    body.access_token.length === 0
  ) {
    throw new Error(
      `OAuth Gmail non disponibile: ${body.error_description ?? body.error ?? response.statusText}`,
    );
  }

  return body.access_token;
}

export async function listAiditGmailMessageIds(
  accessToken: string,
  dateFilter = 'newer_than:2d',
) {
  const ids: string[] =
    [];

  let pageToken:
    string | undefined;

  do {
    const url =
      new URL(
        'https://gmail.googleapis.com/gmail/v1/users/me/messages',
      );

    url.searchParams.set(
      'maxResults',
      '500',
    );

    url.searchParams.set(
      'q',
      [
        `from:${AIDIT_GMAIL_MAILBOX}`,
        `to:${AIDIT_GMAIL_MAILBOX}`,
        `subject:${AIDIT_GMAIL_SUBJECT_PREFIX.replace(/\s*\|$/, '')}`,
        dateFilter,
      ].join(' '),
    );

    if (pageToken) {
      url.searchParams.set(
        'pageToken',
        pageToken,
      );
    }

    const page =
      await gmailJson<GmailListResponse>(
        url,
        accessToken,
      );

    for (
      const message
      of page.messages ?? []
    ) {
      if (
        typeof message.id === 'string' &&
        message.id.length > 0
      ) {
        ids.push(
          message.id,
        );
      }
    }

    pageToken =
      page.nextPageToken ??
      undefined;
  } while (pageToken);

  return ids;
}

export async function getGmailMessage(
  accessToken: string,
  messageId: string,
) {
  const url =
    new URL(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}`,
    );

  url.searchParams.set(
    'format',
    'full',
  );

  return await gmailJson<GmailMessage>(
    url,
    accessToken,
  );
}