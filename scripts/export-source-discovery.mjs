import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

import {
    initializeApp,
} from 'firebase/app';

import {
    getAuth,
    signInWithEmailAndPassword,
    signOut,
} from 'firebase/auth';

import {
    getFunctions,
    httpsCallable,
} from 'firebase/functions';

const firebaseConfig = {
  apiKey:
    'AIzaSyARJsjX2nSRqwgjtw6FRPan0p1lycQ4Syo',
  authDomain:
    'aidit-71492.firebaseapp.com',
  projectId:
    'aidit-71492',
  storageBucket:
    'aidit-71492.firebasestorage.app',
  messagingSenderId:
    '780215258208',
  appId:
    '1:780215258208:web:3a61183ad340c2d7734705',
};

const email =
  process.env.AIDIT_EMAIL?.trim();

const password =
  process.env.AIDIT_PASSWORD;

if (!email || !password) {
  console.error(
    'Credenziali mancanti. Usa AIDIT_EMAIL e AIDIT_PASSWORD.',
  );
  process.exit(1);
}

function isoMillis(value) {
  if (typeof value !== 'string') {
    return Number.POSITIVE_INFINITY;
  }

  const parsed = Date.parse(value);
  return Number.isFinite(parsed)
    ? parsed
    : Number.POSITIVE_INFINITY;
}

async function fetchAllPages(callable, kind, limit) {
  const items = [];
  let cursor = null;

  do {
    const response = await callable({
      kind,
      cursor,
      limit,
    });

    const page =
      typeof response.data === 'object' &&
      response.data !== null
        ? response.data
        : {};

    if (Array.isArray(page.items)) {
      items.push(...page.items);
    }

    cursor =
      typeof page.nextCursor === 'string' &&
      page.nextCursor
        ? page.nextCursor
        : null;

    console.log(
      `${kind}: ${items.length} record esportati...`,
    );
  } while (cursor);

  return items;
}

function buildSummary(sourceItems, scanRuns) {
  const aliasesByCanonical =
    new Map();

  for (const item of sourceItems) {
    if (!item.canonicalId) {
      continue;
    }

    const aliases =
      aliasesByCanonical.get(item.canonicalId) ?? [];
    aliases.push(item);
    aliasesByCanonical.set(item.canonicalId, aliases);
  }

  const firstSourceIds =
    new Set();

  for (const aliases of aliasesByCanonical.values()) {
    const earliest = Math.min(
      ...aliases.map(
        (item) => isoMillis(item.firstSeenAt),
      ),
    );

    for (const alias of aliases) {
      if (isoMillis(alias.firstSeenAt) === earliest) {
        firstSourceIds.add(alias.id);
      }
    }
  }

  const byEntryUrl =
    new Map();

  function getEntry(sourceName, sourceEntryUrl) {
    const key =
      sourceEntryUrl ?? `missing:${sourceName ?? 'unknown'}`;

    if (!byEntryUrl.has(key)) {
      byEntryUrl.set(key, {
        sourceName:
          sourceName ?? null,
        sourceEntryUrl:
          sourceEntryUrl ?? null,
        distinctOpportunityIds:
          new Set(),
        firstDiscoveryOpportunityIds:
          new Set(),
        detections: 0,
        firstSeenAt: null,
        lastSeenAt: null,
        runsSeen: 0,
        successRuns: 0,
        partialRuns: 0,
        failedRuns: 0,
        candidateUrlsFound: 0,
        candidateUrlsOpened: 0,
        opportunities: [],
      });
    }

    return byEntryUrl.get(key);
  }

  for (const item of sourceItems) {
    const entry = getEntry(
      item.sourceName,
      item.sourceEntryUrl,
    );

    entry.detections += 1;

    if (item.canonicalId) {
      entry.distinctOpportunityIds.add(item.canonicalId);
    }

    if (firstSourceIds.has(item.id) && item.canonicalId) {
      entry.firstDiscoveryOpportunityIds.add(
        item.canonicalId,
      );
    }

    if (
      item.firstSeenAt &&
      (!entry.firstSeenAt ||
        isoMillis(item.firstSeenAt) <
          isoMillis(entry.firstSeenAt))
    ) {
      entry.firstSeenAt = item.firstSeenAt;
    }

    if (
      item.lastSeenAt &&
      (!entry.lastSeenAt ||
        isoMillis(item.lastSeenAt) >
          isoMillis(entry.lastSeenAt))
    ) {
      entry.lastSeenAt = item.lastSeenAt;
    }

    if (item.opportunity?.title) {
      entry.opportunities.push({
        canonicalId:
          item.canonicalId,
        title:
          item.opportunity.title,
        publishedAt:
          item.opportunity.publishedAt ?? null,
        firstSeenAt:
          item.firstSeenAt ?? null,
        detailUrl:
          item.detailUrl ?? null,
      });
    }
  }

  for (const run of scanRuns) {
    if (!Array.isArray(run.sourceReports)) {
      continue;
    }

    for (const sourceReport of run.sourceReports) {
      const sourceName =
        typeof sourceReport?.sourceName === 'string'
          ? sourceReport.sourceName
          : null;

      const entryReports =
        Array.isArray(sourceReport?.entryReports)
          ? sourceReport.entryReports
          : [];

      for (const report of entryReports) {
        const sourceEntryUrl =
          typeof report?.entryUrl === 'string'
            ? report.entryUrl
            : null;

        const entry = getEntry(
          sourceName,
          sourceEntryUrl,
        );

        entry.runsSeen += 1;

        if (report?.status === 'SUCCESS') {
          entry.successRuns += 1;
        } else if (report?.status === 'FAILED') {
          entry.failedRuns += 1;
        } else {
          entry.partialRuns += 1;
        }

        entry.candidateUrlsFound +=
          Number.isFinite(report?.candidateUrlsFound)
            ? report.candidateUrlsFound
            : 0;

        entry.candidateUrlsOpened +=
          Number.isFinite(report?.candidateUrlsOpened)
            ? report.candidateUrlsOpened
            : 0;
      }
    }
  }

  return [...byEntryUrl.values()]
    .map((entry) => ({
      sourceName:
        entry.sourceName,
      sourceEntryUrl:
        entry.sourceEntryUrl,
      distinctOpportunities:
        entry.distinctOpportunityIds.size,
      firstDiscoveries:
        entry.firstDiscoveryOpportunityIds.size,
      detections:
        entry.detections,
      firstSeenAt:
        entry.firstSeenAt,
      lastSeenAt:
        entry.lastSeenAt,
      runsSeen:
        entry.runsSeen,
      successRuns:
        entry.successRuns,
      partialRuns:
        entry.partialRuns,
      failedRuns:
        entry.failedRuns,
      candidateUrlsFound:
        entry.candidateUrlsFound,
      candidateUrlsOpened:
        entry.candidateUrlsOpened,
      opportunities:
        entry.opportunities,
    }))
    .sort(
      (first, second) =>
        second.firstDiscoveries -
          first.firstDiscoveries ||
        second.distinctOpportunities -
          first.distinctOpportunities ||
        String(first.sourceEntryUrl ?? '')
          .localeCompare(
            String(second.sourceEntryUrl ?? ''),
            'it',
          ),
    );
}

const firebaseApp =
  initializeApp(firebaseConfig);

const auth =
  getAuth(firebaseApp);

const functions =
  getFunctions(
    firebaseApp,
    'europe-west1',
  );

try {
  const credentials =
    await signInWithEmailAndPassword(
      auth,
      email,
      password,
    );

  console.log(
    'Accesso eseguito. Esportazione telemetria fonti AIDIT...',
  );

  const exportPage =
    httpsCallable(
      functions,
      'exportAiditSourceDiscoveryAudit',
    );

  const sourceItems =
    await fetchAllPages(
      exportPage,
      'source-items',
      250,
    );

  const scanRuns =
    await fetchAllPages(
      exportPage,
      'scan-runs',
      20,
    );

  const sources =
    buildSummary(
      sourceItems,
      scanRuns,
    );

  const output = {
    schema:
      'AIDIT_SOURCE_DISCOVERY_AUDIT_V1',
    projectId:
      firebaseConfig.projectId,
    exportedAt:
      new Date().toISOString(),
    exportedByUid:
      credentials.user.uid,
    totals: {
      sourceItems:
        sourceItems.length,
      scanRuns:
        scanRuns.length,
      entryUrls:
        sources.length,
      canonicalOpportunities:
        new Set(
          sourceItems
            .map((item) => item.canonicalId)
            .filter(Boolean),
        ).size,
    },
    sources,
    sourceItems,
    scanRuns,
  };

  const outputPath =
    path.resolve(
      process.cwd(),
      'aidit-source-discovery-audit.json',
    );

  await fs.writeFile(
    outputPath,
    JSON.stringify(output, null, 2),
    'utf8',
  );

  console.log(
    `Audit completato: ${sources.length} entry URL analizzati.`,
  );
  console.log(
    `File creato: ${outputPath}`,
  );
} catch (error) {
  console.error(
    'Export non riuscito:',
    error instanceof Error
      ? error.message
      : error,
  );
  process.exitCode = 1;
} finally {
  await signOut(auth).catch(() => undefined);
}