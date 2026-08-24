import * as cheerio from 'cheerio';

import type {
  DiscoveredItem,
  ParsedOpportunity,
  SourceDefinition,
} from '../types.js';

import {
  extractDeadline,
  formatItalianDeadline,
  inferListingEndDate,
  isExpired,
  isoDate,
} from '../lib/dates.js';

import {
  cleanText,
  normalizeForMatch,
  truncate,
} from '../lib/text.js';

function absoluteUrl(
  href: string,
  baseUrl: string,
) {
  try {
    return new URL(href, baseUrl).toString();
  } catch {
    return '';
  }
}

function getPathname(url: string) {
  try {
    return new URL(url).pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function isConfindustriaHost(url: string) {
  try {
    const host = new URL(url).hostname.toLocaleLowerCase('it-IT');

    return (
      host === 'confindustria.it' ||
      host === 'www.confindustria.it' ||
      host.endsWith('.confindustria.it')
    );
  } catch {
    return false;
  }
}

function meaningfulAnchorText(
  $anchor: cheerio.Cheerio<any>,
) {
  return cleanText($anchor.text())
    .replace(/^maggiori informazioni$/i, '')
    .replace(/^dettagli$/i, '')
    .trim();
}

function projectTitleFromCard(value: string) {
  const cleaned = cleanText(value);

  const promoted = cleaned.match(
    /\b(?:Attivo|Scaduto)\s+(.+?)\s+Promosso da\b/i,
  );

  if (promoted?.[1]) {
    return cleanText(promoted[1]);
  }

  return cleanText(
    cleaned
      .replace(/^(?:\d{1,2}\/\d{1,2}\/20\d{2}\s*){1,2}/, '')
      .replace(/^(?:Attivo|Scaduto)\s+/i, '')
      .replace(/\s+Promosso da.+$/i, ''),
  );
}

function isProjectUtilityPath(path: string) {
  return (
    path === '/progetti' ||
    path.startsWith('/progetti/filter/') ||
    /\/progetti\/(?:archivio|archive)(?:-|\/|$)/i.test(path)
  );
}

export function discoverItems(
  html: string,
  source: SourceDefinition,
  currentUrl = source.listingUrl,
): DiscoveredItem[] {
  const $ = cheerio.load(html);
  const byUrl = new Map<string, DiscoveredItem>();

  $('a[href]').each((_, element) => {
    const $anchor = $(element);
    const href = $anchor.attr('href');

    if (!href) {
      return;
    }

    const url = absoluteUrl(href, currentUrl);

    if (!url || !isConfindustriaHost(url)) {
      return;
    }

    const path = getPathname(url);
    const text = meaningfulAnchorText($anchor);

    if (source.kind === 'eu-bandi') {
      if (
        !path.startsWith('/bandi-eu/') ||
        path === '/bandi-eu'
      ) {
        return;
      }
    } else {
      if (
        !path.startsWith('/progetti/') ||
        isProjectUtilityPath(path)
      ) {
        return;
      }
    }

    const $card = $anchor.closest(
      'article, li, .card, [class*="card"], [class*="project"]',
    );

    const cardText = cleanText(
      $card.text() ||
        $anchor.parent().text(),
    );

    const headingText = cleanText(
      $anchor
        .find('h1,h2,h3,h4,h5')
        .first()
        .text() ||
        $card
          .find('h1,h2,h3,h4,h5')
          .first()
          .text(),
    );

    const fallbackText =
      source.kind === 'projects'
        ? projectTitleFromCard(
            cardText || text,
          )
        : text;

    const title =
      headingText.length >= 8
        ? headingText
        : fallbackText.length >= 8
          ? fallbackText
          : text;

    if (!title || title.length < 8) {
      return;
    }

    const existing = byUrl.get(url);

    if (
      !existing ||
      title.length > existing.title.length
    ) {
      byUrl.set(url, {
        sourceId: source.id,
        sourceKind: source.kind,
        listingUrl: currentUrl,
        title: truncate(title, 220),
        url,
        listingText: truncate(cardText, 800),
      });
    }
  });

  return [...byUrl.values()];
}

export function discoverProjectNextPage(
  html: string,
  currentUrl: string,
) {
  const $ = cheerio.load(html);
  const currentPath = getPathname(currentUrl);

  let next: string | null = null;

  $('a[href]').each((_, element) => {
    if (next) {
      return;
    }

    const href = $(element).attr('href');

    if (!href) {
      return;
    }

    const candidate = absoluteUrl(href, currentUrl);
    const path = getPathname(candidate);

    if (!path.startsWith('/progetti/filter/page/')) {
      return;
    }

    if (path === currentPath) {
      return;
    }

    const pageMatch = path.match(/\/page\/(\d+)$/);
    const currentMatch = currentPath.match(/\/page\/(\d+)$/);

    const candidatePage = pageMatch
      ? Number(pageMatch[1])
      : 1;

    const currentPage = currentMatch
      ? Number(currentMatch[1])
      : 1;

    if (candidatePage === currentPage + 1) {
      next = candidate;
    }
  });

  return next;
}

function cleanDocument($: cheerio.CheerioAPI) {
  $(
    'script,style,noscript,svg,header,footer,nav',
  ).remove();

  $(
    '[class*="correlat"],[class*="related"],[class*="newsletter"],[class*="social"],[class*="share"]',
  ).remove();
}

function collectParagraphs($: cheerio.CheerioAPI) {
  const paragraphs: string[] = [];

  $(
    'main p, article p, [class*="content"] p, [class*="entry"] p',
  ).each((_, element) => {
    const value = cleanText($(element).text());

    if (!value) {
      return;
    }

    if (
      /^(roma|bruxelles|tel\.|c\.f\.|condividi|per informazioni)/i.test(
        value,
      )
    ) {
      return;
    }

    if (/accedere all.area riservata/i.test(value)) {
      return;
    }

    paragraphs.push(value);
  });

  return [...new Set(paragraphs)];
}

function extractPromoter(
  $: cheerio.CheerioAPI,
  text: string,
) {
  const body = cleanText(text);

  const match = body.match(
    /Promosso da\s+(.{2,120}?)(?=\s+\d{1,2}\s+[A-Za-zÀ-ÿ]+\s+20\d{2}|\s+#|\s+Bando|\s+Progetto|$)/i,
  );

  if (match) {
    return truncate(match[1], 120);
  }

  const promoterNode = $('*:contains("Promosso da")')
    .filter(
      (_, element) =>
        cleanText($(element).text()) ===
        'Promosso da',
    )
    .first();

  if (promoterNode.length) {
    const nextText = cleanText(
      promoterNode.next().text(),
    );

    if (nextText) {
      return truncate(nextText, 120);
    }
  }

  return 'Confindustria';
}

function splitAmountClauses(text: string) {
  const atomicClauses = cleanText(text)
    .split(/(?<=[.!?;:])\s+|\n+/)
    .map((clause) => cleanText(clause))
    .filter((clause) => clause.length >= 8);

  const candidates = new Set<string>();

  for (
    let index = 0;
    index < atomicClauses.length;
    index += 1
  ) {
    const first = atomicClauses[index];

    candidates.add(first);

    if (index + 1 < atomicClauses.length) {
      candidates.add(
        cleanText(
          `${first} ${atomicClauses[index + 1]}`,
        ),
      );
    }
  }

  return [...candidates];
}

function hasMonetaryValue(value: string) {
  return /€|euro|milion[ei]?|miliard[oi]?|%|\b\d{1,3}(?:[.\s]\d{3}){1,}(?:,\d+)?\b|\b\d+(?:[,.]\d+)?\s*(?:milion[ei]?|miliard[oi]?)\b/i.test(
    value,
  );
}

function scoreAmountClause(clause: string) {
  const normalized = normalizeForMatch(clause);

  if (!hasMonetaryValue(clause)) {
    return -1;
  }

  let score = 0;

  if (
    /per progetto|ciascun progetto|ciascuna impresa|per impresa|per beneficiario|ciascun beneficiario/.test(
      normalized,
    )
  ) {
    score += 8;
  }

  if (
    /massim|massimo|minim|fino a|puo variare|compres|da un minimo|tra .* e |da .* a |dai .* ai /.test(
      normalized,
    )
  ) {
    score += 5;
  }

  if (
    /contribut|agevolaz|finanziament|sovvenzion|voucher|credito d imposta|cofinanziament|intensita di aiuto|importo|valore/.test(
      normalized,
    )
  ) {
    score += 5;
  }

  if (
    /budget|dotazione|stanziament|allocazione|risorse disponibili|plafond/.test(
      normalized,
    )
  ) {
    score += 4;
  }

  if (/%/.test(clause)) {
    score += 2;
  }

  if (
    /periodo\s+20\d{2}\s*[-–]\s*20\d{2}|programma\s+20\d{2}\s*[-–]\s*20\d{2}/.test(
      normalized,
    )
  ) {
    score -= 2;
  }

  if (clause.length > 240) {
    score -= 1;
  }

  return score;
}

function summarizeAmountClause(clause: string) {
  const normalized = normalizeForMatch(clause);

  const perProject =
    /per progetto|ciascun progetto/.test(normalized);

  const rangeMillions = clause.match(
    /(?:da|dai|tra)?\s*(\d+(?:[,.]\d+)?)\s*(?:milion[ei]?)?\s*(?:a|ai|e)\s*(\d+(?:[,.]\d+)?)\s*milion[ei]?(?:\s+di\s+euro)?/i,
  );

  if (rangeMillions) {
    const first = rangeMillions[1].replace('.', ',');
    const second = rangeMillions[2].replace('.', ',');

    return perProject
      ? `Per progetto: ${first} a ${second} milioni di euro`
      : `${first} a ${second} milioni di euro`;
  }

  const singleMillions = clause.match(
    /(\d+(?:[,.]\d+)?)\s*milion[ei]?(?:\s+di\s+euro)?/i,
  );

  if (singleMillions) {
    const value = singleMillions[1].replace('.', ',');

    if (
      perProject &&
      /massim|massimo|fino a/.test(normalized)
    ) {
      return `Massimo per progetto: ${value} milioni di euro`;
    }

    if (
      /budget|dotazione|stanziament|allocazione|risorse disponibili|plafond/.test(
        normalized,
      )
    ) {
      return `Budget complessivo: ${value} milioni di euro`;
    }

    return `${value} milioni di euro`;
  }

  const percentage = clause.match(
    /(\d{1,3}(?:[,.]\d+)?)\s*%/,
  );

  if (percentage) {
    const value = percentage[1].replace('.', ',');

    return /fino a|massim|massimo/.test(normalized)
      ? `Fino al ${value}%`
      : `Agevolazione: ${value}%`;
  }

  const integerMatch = clause.match(
    /(?:€\s*)?(\d{1,3}(?:[.\s]\d{3}){1,}(?:,\d+)?)(?:\s*(?:euro|€))?/i,
  );

  if (integerMatch) {
    const value = cleanText(integerMatch[1]);

    const hasExplicitCurrency =
      /€|euro/i.test(clause);

    const formatted = hasExplicitCurrency
      ? `${value} euro`
      : value;

    if (
      perProject &&
      /massim|massimo|fino a/.test(normalized)
    ) {
      return `Massimo per progetto: ${formatted}`;
    }

    if (
      /budget|dotazione|stanziament|allocazione|risorse disponibili|plafond/.test(
        normalized,
      )
    ) {
      return `Budget complessivo: ${formatted}`;
    }

    return formatted;
  }

  return truncate(clause, 150);
}

function extractAmount(text: string) {
  const cleaned = cleanText(text);

  const scored = splitAmountClauses(cleaned)
    .map((clause) => ({
      clause,
      score: scoreAmountClause(clause),
    }))
    .filter((item) => item.score >= 3)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.clause.length - b.clause.length,
    );

  if (scored.length > 0) {
    return summarizeAmountClause(scored[0].clause);
  }

  return 'Importo non specificato';
}

function inferCategory(
  title: string,
  description: string,
) {
  const value = normalizeForMatch(
    `${title} ${description}`,
  );

  const rules: Array<[RegExp, string]> = [
    [
      /energia|energet|rinnovabil|efficienza|decarbon|idrogeno|clean energy/,
      'Energia',
    ],
    [
      /sostenibil|circolar|ambient|clima|climate|green|emission|inquinament|biodivers|rifiut/,
      'Sostenibilità',
    ],
    [
      /digital|cyber|software|intelligenza artificiale|artificial intelligence|machine learning|generative ai|ai generativa|cloud|ict|automazion/,
      'Digitale',
    ],
    [
      /export|internazional|mercati esteri|dogana/,
      'Export',
    ],
    [
      /formazion|competenze|education|student|studio|professionale|vocational/,
      'Formazione',
    ],
    [
      /assunz|occupaz|lavoro|hiring/,
      'Occupazione',
    ],
    [
      /ricerca|innovaz|innovation|\br\s*d\b|tecnolog|startup|scale up|scale-up/,
      'Innovazione',
    ],
    [
      /macchin|impiant|investiment|strumental|produzion/,
      'Investimenti',
    ],
  ];

  for (const [pattern, category] of rules) {
    if (pattern.test(value)) {
      return category;
    }
  }

  return 'Opportunità';
}

function isRelevantProject(
  title: string,
  primaryText: string,
) {
  const normalizedTitle = normalizeForMatch(title);

  const normalizedPrimary = normalizeForMatch(
    `${title} ${primaryText}`,
  );

  /*
   * /progetti/ non è un elenco di bandi: contiene eventi,
   * piattaforme, iniziative culturali, progetti informativi, ecc.
   *
   * Per evitare falsi positivi AIDIT importa da questa sorgente solo
   * gli elementi il cui TITOLO dichiara esplicitamente una vera
   * opportunità competitiva / candidatura.
   */
  const explicitOpportunityInTitle =
    /\bbando\b|\bbandi\b|\bpremio\b|\bcall\b|\bvoucher\b|\bavviso\b|\bconcorso\b|\bchallenge\b|manifestazione di interesse/.test(
      normalizedTitle,
    );

  if (!explicitOpportunityInTitle) {
    return {
      relevant: false,
      reason: 'progetto_non_opportunita_esplicita',
    };
  }

  const personalOnlySignals =
    /bors[ae] di studio|studentesse|studenti|laurea magistrale|laureati|dottorand|isee/.test(
      normalizedPrimary,
    );

  const companyTargetSignals =
    /imprese|azienda|aziende|pmi|startup|consorzi|associazioni di impresa/.test(
      normalizedPrimary,
    );

  if (
    personalOnlySignals &&
    !companyTargetSignals
  ) {
    return {
      relevant: false,
      reason: 'target_non_impresa',
    };
  }

  return {
    relevant: true,
    reason: 'opportunita_esplicita_nel_titolo',
  };
}

export function parseOpportunityDetail(
  html: string,
  item: DiscoveredItem,
  now = new Date(),
): ParsedOpportunity {
  const $ = cheerio.load(html);

  cleanDocument($);

  const title =
    cleanText(
      item.title ||
        $(
          'main h1, main h2, article h1, article h2, h1, h2',
        )
          .first()
          .text(),
    ) || item.title;

  const paragraphs = collectParagraphs($);

  const descriptionParagraphs = paragraphs.filter(
    (paragraph) => paragraph.length >= 45,
  );

  const description =
    descriptionParagraphs.length > 0
      ? truncate(
          descriptionParagraphs
            .slice(0, 2)
            .join(' '),
          420,
        )
      : truncate(
          paragraphs
            .slice(0, 3)
            .join(' '),
          420,
        );

  const primaryText = cleanText(
    paragraphs
      .slice(0, 8)
      .join(' '),
  );

  const amountText = cleanText(
    paragraphs
      .slice(0, 12)
      .join(' '),
  );

  const bodyText = cleanText(
    $('main, article')
      .first()
      .text() ||
      $('body').text(),
  );

  const deadline =
    extractDeadline(primaryText) ??
    extractDeadline(bodyText) ??
    inferListingEndDate(item.listingText);

  const projectRelevance =
    item.sourceKind === 'projects'
      ? isRelevantProject(
          title,
          primaryText,
        )
      : {
          relevant: true,
          reason: 'listing_bandi_eu',
        };

  return {
    title: truncate(title, 220),

    description,

    category: inferCategory(
      title,
      description,
    ),

    /*
     * Budget e importi possono essere paragrafi molto corti. Li teniamo
     * quindi nel testo economico, ma limitiamo la ricerca alla parte alta
     * del contenuto per evitare importi provenienti da sezioni generiche
     * o altri contenuti presenti più in basso nella pagina.
     */
    amount: extractAmount(
      amountText || bodyText,
    ),

    deadlineLabel:
      formatItalianDeadline(deadline),

    deadlineValue:
      isoDate(deadline),

    deadlineAt:
      deadline,

    publishedAt:
      null,

    promoter:
      extractPromoter(
        $,
        bodyText,
      ),

    status:
      isExpired(deadline, now)
        ? 'expired'
        : 'active',

    relevant:
      projectRelevance.relevant,

    relevanceReason:
      projectRelevance.reason,
  };
}