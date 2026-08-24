import assert from 'node:assert/strict';
import test from 'node:test';

import type {
  DiscoveredItem,
  SourceDefinition,
} from '../types.js';

import {
  discoverItems,
  parseOpportunityDetail,
} from '../scrapers/confindustria.js';

import {
  dedupeKeyFromTitle,
} from '../lib/text.js';

const euSource: SourceDefinition =
  {
    id: 'eu',
    organization:
      'Confindustria',
    kind: 'eu-bandi',
    listingUrl:
      'https://www.confindustria.it/bandi-e-programmi-eu/',
    sourceLabel:
      'Confindustria nazionale · Bandi EU',
    maxListingPages: 1,
  };

const projectsSource: SourceDefinition =
  {
    id: 'projects',
    organization:
      'Confindustria',
    kind: 'projects',
    listingUrl:
      'https://www.confindustria.it/progetti/',
    sourceLabel:
      'Confindustria nazionale · Progetti',
    maxListingPages: 6,
  };

test(
  'discoverItems prende soltanto i detail URL dei bandi EU',
  () => {
    const html = `
      <main>
        <a href="/bandi-eu/life-transizione-verso-lenergia-pulita-2026/">
          LIFE: Transizione verso l’energia pulita 2026
        </a>

        <a href="/bandi-e-programmi-eu/">
          Tutti i bandi
        </a>

        <a href="https://anagrafe.confindustria.it/foo">
          Area riservata
        </a>
      </main>
    `;

    const items =
      discoverItems(
        html,
        euSource,
      );

    assert.equal(
      items.length,
      1,
    );

    assert.equal(
      items[0].url,
      'https://www.confindustria.it/bandi-eu/life-transizione-verso-lenergia-pulita-2026/',
    );
  },
);

test(
  'discoverItems pulisce una card progetto con date, stato e promotore',
  () => {
    const html = `
      <main>
        <a href="/progetti/bando-test-2026/">
          <span>02/07/2026</span>
          <span>30/09/2026</span>
          <span>Attivo</span>

          <h3>
            Bando Test Imprese 2026
          </h3>

          <span>
            Promosso da Confindustria
          </span>
        </a>

        <a href="/progetti/filter/page/2/">
          2
        </a>
      </main>
    `;

    const items =
      discoverItems(
        html,
        projectsSource,
      );

    assert.equal(
      items.length,
      1,
    );

    assert.equal(
      items[0].title,
      'Bando Test Imprese 2026',
    );

    assert.equal(
      items[0].url,
      'https://www.confindustria.it/progetti/bando-test-2026/',
    );
  },
);

test(
  'la deduplicazione non fonde edizioni annuali differenti',
  () => {
    const key2025 =
      dedupeKeyFromTitle(
        'Bando Digitalizzazione PMI 2025',
      );

    const key2026 =
      dedupeKeyFromTitle(
        'Bando Digitalizzazione PMI 2026',
      );

    assert.notEqual(
      key2025,
      key2026,
    );
  },
);

test(
  'parseOpportunityDetail legge importo, scadenza e categoria di un bando EU',
  () => {
    const item: DiscoveredItem =
      {
        sourceId:
          euSource.id,
        sourceKind:
          euSource.kind,
        listingUrl:
          euSource.listingUrl,
        title:
          'LIFE: Transizione verso l’energia pulita 2026',
        url:
          'https://www.confindustria.it/bandi-eu/life-transizione-verso-lenergia-pulita-2026/',
      };

    const html = `
      <main>
        <h1>
          LIFE: Transizione verso l’energia pulita 2026
        </h1>

        <p>
          Il sottoprogramma sostiene la transizione energetica,
          le energie rinnovabili e l’efficienza energetica.
        </p>

        <p>
          Il budget complessivo del bando 2026 è
          85,5 milioni di euro.
        </p>

        <p>
          La scadenza per presentare le proposte è il
          16 settembre 2026, ore 17:00.
        </p>
      </main>
    `;

    const parsed =
      parseOpportunityDetail(
        html,
        item,
        new Date(
          '2026-07-30T10:00:00Z',
        ),
      );

    assert.equal(
      parsed.relevant,
      true,
    );

    assert.equal(
      parsed.category,
      'Energia',
    );

    assert.equal(
      parsed.deadlineValue,
      '2026-09-16',
    );

    assert.match(
      parsed.amount,
      /85,5 milioni/i,
    );
  },
);

test(
  'extractAmount non usa la frase introduttiva sui topic al posto del budget',
  () => {
    const item: DiscoveredItem =
      {
        sourceId:
          euSource.id,
        sourceKind:
          euSource.kind,
        listingUrl:
          euSource.listingUrl,
        title:
          'LIFE: Transizione verso l’energia pulita 2026',
        url:
          'https://www.confindustria.it/bandi-eu/life-transizione-verso-lenergia-pulita-2026/',
      };

    const html = `
      <main>
        <h1>
          LIFE: Transizione verso l’energia pulita 2026
        </h1>

        <p>
          Include 12 topic, che coprono le seguenti priorità:
        </p>

        <p>
          Il budget complessivo del bando 2026 è
          85,5 milioni di euro.
        </p>

        <p>
          La scadenza per presentare le proposte è il
          16 settembre 2026.
        </p>
      </main>
    `;

    const parsed =
      parseOpportunityDetail(
        html,
        item,
        new Date(
          '2026-07-30T10:00:00Z',
        ),
      );

    assert.match(
      parsed.amount,
      /85,5 milioni/i,
    );

    assert.doesNotMatch(
      parsed.amount,
      /12 topic/i,
    );
  },
);

test(
  'extractAmount preferisce il massimale per progetto al budget generale',
  () => {
    const item: DiscoveredItem =
      {
        sourceId:
          euSource.id,
        sourceKind:
          euSource.kind,
        listingUrl:
          euSource.listingUrl,
        title:
          'Interregional Innovation Investments I3 - Bandi 2026',
        url:
          'https://www.confindustria.it/bandi-eu/interregional-innovation-investments-i3-bandi-2026/',
      };

    const html = `
      <main>
        <h1>
          Interregional Innovation Investments I3 - Bandi 2026
        </h1>

        <p>
          Il budget complessivo disponibile per le call è
          di 60 milioni di euro.
        </p>

        <p>
          Il budget massimo per ciascun progetto può variare
          da 2 a 10 milioni di euro.
        </p>

        <p>
          Le candidature possono essere presentate entro
          il 13 novembre 2026.
        </p>
      </main>
    `;

    const parsed =
      parseOpportunityDetail(
        html,
        item,
        new Date(
          '2026-07-30T10:00:00Z',
        ),
      );

    assert.match(
      parsed.amount,
      /2 a 10 milioni/i,
    );
  },
);

test(
  'extractAmount riconosce importi con separatori delle migliaia',
  () => {
    const item: DiscoveredItem =
      {
        sourceId:
          euSource.id,
        sourceKind:
          euSource.kind,
        listingUrl:
          euSource.listingUrl,
        title:
          'LIFE: Economia circolare e qualità della vita 2026',
        url:
          'https://www.confindustria.it/bandi-eu/life-economia-circolare-e-qualita-della-vita/',
      };

    const html = `
      <main>
        <h1>
          LIFE: Economia circolare e qualità della vita 2026
        </h1>

        <p>
          Il sottoprogramma mira a sviluppare e diffondere
          soluzioni innovative per attuare le politiche ambientali.
        </p>

        <p>
          Il budget complessivo del bando 2026 è pari a
          85 500 000 euro.
        </p>

        <p>
          La scadenza per presentare le proposte è il
          22 settembre 2026.
        </p>
      </main>
    `;

    const parsed =
      parseOpportunityDetail(
        html,
        item,
        new Date(
          '2026-07-30T10:00:00Z',
        ),
      );

    assert.match(
      parsed.amount,
      /85 500 000 euro/i,
    );
  },
);

test(
  'un bando esclusivamente per studenti viene escluso dalle notifiche aziendali',
  () => {
    const item: DiscoveredItem =
      {
        sourceId:
          projectsSource.id,
        sourceKind:
          projectsSource.kind,
        listingUrl:
          projectsSource.listingUrl,
        title:
          'Bando Women in STEM – 2026',
        url:
          'https://www.confindustria.it/progetti/bando-women-in-stem-2026/',
        listingText:
          '02 Luglio 2026 30 Settembre 2026 Attivo Bando Women in STEM – 2026',
      };

    const html = `
      <main>
        <h1>
          Bando Women in STEM – 2026
        </h1>

        <p>
          L’iniziativa è rivolta alle studentesse iscritte
          al primo anno di una laurea magistrale nelle discipline STEM.
        </p>

        <p>
          Il bando mette a disposizione 13 borse di studio,
          ciascuna del valore di 3.000 euro.
        </p>

        <p>
          Possono partecipare al bando le studentesse in possesso
          dei requisiti previsti. La candidatura deve essere inviata
          entro il 30 settembre 2026.
        </p>
      </main>
    `;

    const parsed =
      parseOpportunityDetail(
        html,
        item,
        new Date(
          '2026-07-30T10:00:00Z',
        ),
      );

    assert.equal(
      parsed.relevant,
      false,
    );

    assert.equal(
      parsed.relevanceReason,
      'target_non_impresa',
    );
  },
);

test(
  'un premio rivolto alle imprese resta un’opportunità valida',
  () => {
    const item: DiscoveredItem =
      {
        sourceId:
          projectsSource.id,
        sourceKind:
          projectsSource.kind,
        listingUrl:
          projectsSource.listingUrl,
        title:
          'Premio Imprese per Innovazione XV edizione',
        url:
          'https://www.confindustria.it/progetti/premio-imprese-per-innovazione-xv-edizione/',
      };

    const html = `
      <main>
        <h1>
          Premio Imprese per Innovazione XV edizione
        </h1>

        <h2>
          I termini per la candidatura sono stati prorogati
          al 17 maggio 2026
        </h2>

        <p>
          Il Premio Imprese per Innovazione di Confindustria
          è dedicato alle imprese italiane.
        </p>
      </main>
    `;

    const parsed =
      parseOpportunityDetail(
        html,
        item,
        new Date(
          '2026-04-30T10:00:00Z',
        ),
      );

    assert.equal(
      parsed.relevant,
      true,
    );

    assert.equal(
      parsed.deadlineValue,
      '2026-05-17',
    );
  },
);

test(
  'un progetto generico senza segnali di opportunità viene ignorato',
  () => {
    const item: DiscoveredItem =
      {
        sourceId:
          projectsSource.id,
        sourceKind:
          projectsSource.kind,
        listingUrl:
          projectsSource.listingUrl,
        title:
          'PMI DAY 2026',
        url:
          'https://www.confindustria.it/progetti/pmi-day-2026/',
      };

    const html = `
      <main>
        <h1>
          PMI DAY 2026
        </h1>

        <p>
          Giornata dedicata alla cultura d’impresa
          e alle visite aziendali.
        </p>
      </main>
    `;

    const parsed =
      parseOpportunityDetail(
        html,
        item,
      );

    assert.equal(
      parsed.relevant,
      false,
    );
  },
);