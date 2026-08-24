import {
  cleanText,
  normalizeForMatch,
} from './text.js';

const MONTHS: Record<
  string,
  number
> = {
  gennaio: 0,
  febbraio: 1,
  marzo: 2,
  aprile: 3,
  maggio: 4,
  giugno: 5,
  luglio: 6,
  agosto: 7,
  settembre: 8,
  ottobre: 9,
  novembre: 10,
  dicembre: 11,
};

export const AIDIT_TIME_ZONE =
  'Europe/Rome';

export type ParsedIsoDeadline = {
  date: Date;
  dateKey: string;
  precision:
    | 'date'
    | 'datetime';
};

function safeUtcDate(
  year: number,
  month: number,
  day: number,
) {
  const date =
    new Date(
      Date.UTC(
        year,
        month,
        day,
        12,
        0,
        0,
      ),
    );

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return null;
  }

  if (
    date.getUTCFullYear() !==
      year ||
    date.getUTCMonth() !==
      month ||
    date.getUTCDate() !==
      day
  ) {
    return null;
  }

  return date;
}

function parseIsoDateParts(
  value: string,
) {
  const match =
    value.match(
      /^(\d{4})-(\d{2})-(\d{2})$/,
    );

  if (!match) {
    return null;
  }

  const year =
    Number(
      match[1],
    );

  const month =
    Number(
      match[2],
    );

  const day =
    Number(
      match[3],
    );

  const probe =
    new Date(
      Date.UTC(
        year,
        month - 1,
        day,
        12,
        0,
        0,
      ),
    );

  if (
    Number.isNaN(
      probe.getTime(),
    ) ||
    probe.getUTCFullYear() !==
      year ||
    probe.getUTCMonth() !==
      month - 1 ||
    probe.getUTCDate() !==
      day
  ) {
    return null;
  }

  return {
    year,
    month,
    day,
  };
}

function timeZoneOffsetMs(
  date: Date,
  timeZone: string,
) {
  const parts =
    new Intl.DateTimeFormat(
      'en-CA',
      {
        timeZone,

        year:
          'numeric',

        month:
          '2-digit',

        day:
          '2-digit',

        hour:
          '2-digit',

        minute:
          '2-digit',

        second:
          '2-digit',

        hourCycle:
          'h23',
      },
    ).formatToParts(
      date,
    );

  const values:
    Record<
      string,
      string
    > = {};

  for (
    const part
    of parts
  ) {
    if (
      part.type !==
      'literal'
    ) {
      values[
        part.type
      ] =
        part.value;
    }
  }

  const asUtc =
    Date.UTC(
      Number(
        values.year,
      ),

      Number(
        values.month,
      ) - 1,

      Number(
        values.day,
      ),

      Number(
        values.hour,
      ),

      Number(
        values.minute,
      ),

      Number(
        values.second,
      ),
    );

  const dateAtWholeSecond =
    date.getTime() -
    date.getUTCMilliseconds();

  return (
    asUtc -
    dateAtWholeSecond
  );
}

function zonedDateTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  millisecond: number,
  timeZone =
    AIDIT_TIME_ZONE,
) {
  const localAsUtc =
    Date.UTC(
      year,
      month - 1,
      day,
      hour,
      minute,
      second,
      millisecond,
    );

  let guess =
    new Date(
      localAsUtc,
    );

  let offset =
    timeZoneOffsetMs(
      guess,
      timeZone,
    );

  let result =
    new Date(
      localAsUtc -
        offset,
    );

  const correctedOffset =
    timeZoneOffsetMs(
      result,
      timeZone,
    );

  if (
    correctedOffset !==
    offset
  ) {
    offset =
      correctedOffset;

    result =
      new Date(
        localAsUtc -
          offset,
      );
  }

  return result;
}

export function endOfDateInTimeZone(
  value: string,
  timeZone =
    AIDIT_TIME_ZONE,
) {
  const parts =
    parseIsoDateParts(
      value,
    );

  if (!parts) {
    return null;
  }

  return zonedDateTimeToUtc(
    parts.year,
    parts.month,
    parts.day,
    23,
    59,
    59,
    999,
    timeZone,
  );
}

export function dateKeyInTimeZone(
  date: Date,
  timeZone =
    AIDIT_TIME_ZONE,
) {
  const parts =
    new Intl.DateTimeFormat(
      'en-CA',
      {
        timeZone,

        year:
          'numeric',

        month:
          '2-digit',

        day:
          '2-digit',
      },
    ).formatToParts(
      date,
    );

  const values:
    Record<
      string,
      string
    > = {};

  for (
    const part
    of parts
  ) {
    if (
      part.type !==
      'literal'
    ) {
      values[
        part.type
      ] =
        part.value;
    }
  }

  return (
    `${values.year}-` +
    `${values.month}-` +
    `${values.day}`
  );
}

export function parseIsoDeadline(
  value:
    string | null,
): ParsedIsoDeadline | null {
  if (!value) {
    return null;
  }

  const trimmed =
    value.trim();

  const dateOnly =
    parseIsoDateParts(
      trimmed,
    );

  if (dateOnly) {
    const endOfDay =
      endOfDateInTimeZone(
        trimmed,
      );

    if (!endOfDay) {
      return null;
    }

    return {
      date:
        endOfDay,

      dateKey:
        trimmed,

      precision:
        'date',
    };
  }

  const date =
    new Date(
      trimmed,
    );

  if (
    Number.isNaN(
      date.getTime(),
    )
  ) {
    return null;
  }

  return {
    date,

    dateKey:
      dateKeyInTimeZone(
        date,
      ),

    precision:
      'datetime',
  };
}

export function parseItalianDates(
  value: string,
): Date[] {
  const normalized =
    normalizeForMatch(
      value,
    );

  const matches:
    Array<{
      index: number;
      date: Date;
    }> = [];

  const writtenPattern =
    /\b(\d{1,2})\s+(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s+(20\d{2})\b/g;

  for (
    const match
    of normalized.matchAll(
      writtenPattern,
    )
  ) {
    const date =
      safeUtcDate(
        Number(
          match[3],
        ),

        MONTHS[
          match[2]
        ],

        Number(
          match[1],
        ),
      );

    if (date) {
      matches.push({
        index:
          match.index ??
          0,

        date,
      });
    }
  }

  const numericPattern =
    /\b(\d{1,2})[\/-](\d{1,2})[\/-](20\d{2})\b/g;

  for (
    const match
    of normalized.matchAll(
      numericPattern,
    )
  ) {
    const date =
      safeUtcDate(
        Number(
          match[3],
        ),

        Number(
          match[2],
        ) - 1,

        Number(
          match[1],
        ),
      );

    if (date) {
      matches.push({
        index:
          match.index ??
          0,

        date,
      });
    }
  }

  return matches
    .sort(
      (
        a,
        b,
      ) =>
        a.index -
        b.index,
    )
    .map(
      (
        match,
      ) =>
        match.date,
    );
}

export function parseItalianDate(
  value: string,
): Date | null {
  return (
    parseItalianDates(
      value,
    )[0] ??
    null
  );
}

export function inferListingEndDate(
  value?: string,
): Date | null {
  if (!value) {
    return null;
  }

  const dates =
    parseItalianDates(
      value,
    );

  return dates.length >=
    2
    ? dates[
        dates.length -
          1
      ]
    : null;
}

export function isoDate(
  date:
    Date | null,
) {
  return date
    ? date
        .toISOString()
        .slice(
          0,
          10,
        )
    : '9999-12-31';
}

export function formatItalianDeadline(
  date:
    Date | null,
) {
  if (!date) {
    return (
      'Scadenza non indicata'
    );
  }

  return new Intl.DateTimeFormat(
    'it-IT',
    {
      day:
        'numeric',

      month:
        'long',

      year:
        'numeric',

      timeZone:
        AIDIT_TIME_ZONE,
    },
  ).format(
    date,
  );
}

export function extractDeadline(
  text: string,
): Date | null {
  const sentences =
    cleanText(
      text,
    )
      .split(
        /(?<=[.!?;])\s+/,
      )
      .filter(
        (
          sentence,
        ) =>
          /scaden|entro|termine|candidatur|domand|presentar/i.test(
            sentence,
          ),
      );

  for (
    const sentence
    of sentences
  ) {
    const dates =
      parseItalianDates(
        sentence,
      );

    if (
      dates.length >
      0
    ) {
      /*
       * In frasi come:
       * "dal 1 settembre al 30 settembre"
       * la scadenza è normalmente
       * l'ultima data espressa.
       */
      return dates[
        dates.length -
          1
      ];
    }
  }

  return null;
}

export function isExpired(
  deadline:
    Date | null,
  now =
    new Date(),
) {
  if (!deadline) {
    return false;
  }

  const endOfDeadlineDay =
    new Date(
      deadline.getTime(),
    );

  endOfDeadlineDay.setUTCHours(
    23,
    59,
    59,
    999,
  );

  return (
    endOfDeadlineDay.getTime() <
    now.getTime()
  );
}