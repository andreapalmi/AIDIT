import {
    AIDIT_GMAIL_MAILBOX,
    AIDIT_GMAIL_SUBJECT_PREFIX,
} from '../config/gmail.js';

import type {
    GmailHeader,
    GmailMessage,
    GmailMessagePart,
} from './client.js';

export type ParsedGmailEnvelope = {
  messageId: string;
  threadId: string | null;
  internalDate: Date | null;
  subject: string;
  from: string;
  to: string;
  body: string;
};

function headerValue(
  headers: GmailHeader[] | null | undefined,
  name: string,
) {
  const target =
    name.toLocaleLowerCase(
      'en-US',
    );

  const header =
    (headers ?? []).find(
      (item) =>
        item.name?.toLocaleLowerCase(
          'en-US',
        ) === target,
    );

  return (
    header?.value?.trim() ??
    ''
  );
}

function decodeBase64Url(
  value: string,
) {
  const normalized =
    value
      .replace(
        /-/g,
        '+',
      )
      .replace(
        /_/g,
        '/',
      );

  const padding =
    normalized.length % 4 === 0
      ? ''
      : '='.repeat(
          4 -
          normalized.length %
          4,
        );

  return Buffer
    .from(
      `${normalized}${padding}`,
      'base64',
    )
    .toString(
      'utf8',
    );
}

function stripHtml(
  value: string,
) {
  return value
    .replace(
      /<br\s*\/?\s*>/gi,
      '\n',
    )
    .replace(
      /<\/p\s*>/gi,
      '\n',
    )
    .replace(
      /<[^>]+>/g,
      ' ',
    )
    .replace(
      /&quot;/g,
      '"',
    )
    .replace(
      /&#39;/g,
      "'",
    )
    .replace(
      /&lt;/g,
      '<',
    )
    .replace(
      /&gt;/g,
      '>',
    )
    .replace(
      /&amp;/g,
      '&',
    )
    .replace(
      /\u00a0/g,
      ' ',
    )
    .replace(
      /[ \t]+/g,
      ' ',
    )
    .replace(
      /\n\s+/g,
      '\n',
    )
    .trim();
}

function collectBodies(
  part:
    GmailMessagePart |
    null |
    undefined,

  plain:
    string[],

  html:
    string[],
) {
  if (!part) {
    return;
  }

  const mimeType =
    part.mimeType?.toLocaleLowerCase(
      'en-US',
    ) ?? '';

  const data =
    part.body?.data;

  if (
    typeof data === 'string' &&
    data.length > 0
  ) {
    const decoded =
      decodeBase64Url(
        data,
      );

    if (
      mimeType ===
        'text/plain' ||
      mimeType === ''
    ) {
      plain.push(
        decoded,
      );
    } else if (
      mimeType ===
      'text/html'
    ) {
      html.push(
        decoded,
      );
    }
  }

  for (
    const child
    of part.parts ?? []
  ) {
    collectBodies(
      child,
      plain,
      html,
    );
  }
}

function containsMailbox(
  header: string,
) {
  const mailbox =
    AIDIT_GMAIL_MAILBOX
      .toLocaleLowerCase(
        'en-US',
      );

  const matches =
    header
      .toLocaleLowerCase(
        'en-US',
      )
      .match(
        /[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}/g,
      );

  const emails:
    string[] =
      matches
        ? Array.from(
            matches,
          )
        : [];

  return emails.includes(
    mailbox,
  );
}

export function parseGmailEnvelope(
  message: GmailMessage,
): ParsedGmailEnvelope {
  if (
    typeof message.id !==
      'string' ||
    message.id.length === 0
  ) {
    throw new Error(
      'Messaggio Gmail senza id.',
    );
  }

  const headers =
    message.payload?.headers;

  const subject =
    headerValue(
      headers,
      'Subject',
    );

  const from =
    headerValue(
      headers,
      'From',
    );

  const to =
    headerValue(
      headers,
      'To',
    );

  const plain:
    string[] =
      [];

  const html:
    string[] =
      [];

  collectBodies(
    message.payload,
    plain,
    html,
  );

  const body =
    plain.length > 0
      ? plain
          .join('\n')
          .trim()
      : stripHtml(
          html.join('\n'),
        );

  const internalMillis =
    typeof message.internalDate ===
      'string'
      ? Number.parseInt(
          message.internalDate,
          10,
        )
      : Number.NaN;

  return {
    messageId:
      message.id,

    threadId:
      typeof message.threadId ===
        'string'
        ? message.threadId
        : null,

    internalDate:
      Number.isFinite(
        internalMillis,
      )
        ? new Date(
            internalMillis,
          )
        : null,

    subject,
    from,
    to,
    body,
  };
}

export function isAiditGmailEnvelope(
  envelope:
    ParsedGmailEnvelope,
) {
  return (
    envelope.subject.startsWith(
      AIDIT_GMAIL_SUBJECT_PREFIX,
    ) &&
    containsMailbox(
      envelope.from,
    ) &&
    containsMailbox(
      envelope.to,
    )
  );
}