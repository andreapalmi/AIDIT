export type BandoStatus = 'active' | 'expired';

export type Bando = {
  id: number;
  status: BandoStatus;
  category: string;
  isNew: boolean;
  title: string;
  amount: string;
  deadline: string;
  deadlineValue: string;
  source: string;
  description: string;
};

export const initialBandi: Bando[] = [
  {
    id: 1,
    status: 'active',
    category: 'Energia',
    isNew: true,
    title: 'Efficienza energetica per imprese lombarde',
    amount: 'Fino al 40% delle spese',
    deadline: '18 settembre 2026',
    deadlineValue: '2026-09-18',
    source: 'Confindustria Lombardia · Demo',
    description:
      "Contributo simulato per investimenti finalizzati alla riduzione dei consumi energetici, al miglioramento dell'efficienza degli impianti e all'introduzione di sistemi di monitoraggio.",
  },
  {
    id: 2,
    status: 'active',
    category: 'Digitale',
    isNew: false,
    title: 'Digitalizzazione dei processi produttivi',
    amount: 'Contributo fino a €80.000',
    deadline: '30 settembre 2026',
    deadlineValue: '2026-09-30',
    source: 'Confindustria Bergamo · Demo',
    description:
      'Opportunità simulata per software, automazione, sistemi MES, integrazione dei dati di produzione e tecnologie digitali applicate ai processi industriali.',
  },
  {
    id: 3,
    status: 'active',
    category: 'Export',
    isNew: false,
    title: 'Voucher export per nuovi mercati',
    amount: 'Agevolazione disponibile',
    deadline: '9 ottobre 2026',
    deadlineValue: '2026-10-09',
    source: 'Confindustria Brescia · Demo',
    description:
      'Voucher simulato dedicato a imprese che avviano o rafforzano attività commerciali sui mercati esteri tramite consulenza, promozione e servizi specialistici.',
  },
  {
    id: 4,
    status: 'active',
    category: 'Formazione',
    isNew: true,
    title: 'Competenze AI e automazione per PMI',
    amount: 'Copertura fino al 60%',
    deadline: '22 ottobre 2026',
    deadlineValue: '2026-10-22',
    source: 'Sistema Confindustria · Demo',
    description:
      'Misura simulata per percorsi di formazione aziendale su intelligenza artificiale, automazione e strumenti digitali per il personale.',
  },
  {
    id: 5,
    status: 'expired',
    category: 'Sicurezza',
    isNew: false,
    title: 'Investimenti per sicurezza nei reparti produttivi',
    amount: 'Contributo fino a €50.000',
    deadline: 'Scaduto il 10 luglio 2026',
    deadlineValue: '2026-07-10',
    source: 'Confindustria Veneto · Demo',
    description: 'Bando simulato già scaduto, mantenuto nello storico per consultazione.',
  },
  {
    id: 6,
    status: 'expired',
    category: 'Innovazione',
    isNew: false,
    title: 'Progetti pilota per manifattura avanzata',
    amount: 'Fino a €100.000',
    deadline: 'Scaduto il 30 giugno 2026',
    deadlineValue: '2026-06-30',
    source: 'Confindustria Emilia · Demo',
    description: 'Bando simulato già scaduto, mantenuto nello storico per consultazione.',
  },
];

export const simulatedBandi = [
  {
    category: 'Investimenti',
    title: 'Nuovi macchinari e impianti 4.0',
    amount: 'Contributo fino al 35%',
    deadline: '15 novembre 2026',
    deadlineValue: '2026-11-15',
    source: 'Confindustria Como · Demo',
    description:
      'Nuova opportunità simulata per investimenti in macchinari, sensoristica, interconnessione e ammodernamento degli impianti produttivi.',
  },
  {
    category: 'Sostenibilità',
    title: 'Riduzione emissioni e processi circolari',
    amount: 'Fino a €120.000',
    deadline: '28 novembre 2026',
    deadlineValue: '2026-11-28',
    source: 'Confindustria nazionale · Demo',
    description:
      'Nuova opportunità simulata per interventi di riduzione delle emissioni e progetti di economia circolare nei processi industriali.',
  },
];