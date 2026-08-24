import assert from 'node:assert/strict';

import test from 'node:test';

import {
    dateKeyInTimeZone,
    parseIsoDeadline,
} from '../lib/dates.js';

test(
  'una deadline solo-data resta valida fino alla fine del giorno Europe/Rome',
  () => {
    const deadline =
      parseIsoDeadline(
        '2026-07-31',
      );

    assert.ok(
      deadline,
    );

    assert.equal(
      deadline.precision,
      'date',
    );

    assert.equal(
      deadline.dateKey,
      '2026-07-31',
    );

    assert.equal(
      deadline.date.toISOString(),
      '2026-07-31T21:59:59.999Z',
    );

    assert.equal(
      dateKeyInTimeZone(
        deadline.date,
      ),
      '2026-07-31',
    );
  },
);

test(
  'una deadline solo-data usa correttamente anche l ora solare',
  () => {
    const deadline =
      parseIsoDeadline(
        '2026-12-31',
      );

    assert.ok(
      deadline,
    );

    assert.equal(
      deadline.precision,
      'date',
    );

    assert.equal(
      deadline.date.toISOString(),
      '2026-12-31T22:59:59.999Z',
    );

    assert.equal(
      dateKeyInTimeZone(
        deadline.date,
      ),
      '2026-12-31',
    );
  },
);

test(
  'una deadline con ora esplicita mantiene l istante esatto',
  () => {
    const deadline =
      parseIsoDeadline(
        '2026-09-15T17:00:00+02:00',
      );

    assert.ok(
      deadline,
    );

    assert.equal(
      deadline.precision,
      'datetime',
    );

    assert.equal(
      deadline.dateKey,
      '2026-09-15',
    );

    assert.equal(
      deadline.date.toISOString(),
      '2026-09-15T15:00:00.000Z',
    );
  },
);