# AIDIT — ingestion reale Confindustria nazionale

Prima integrazione reale del catalogo bandi AIDIT.

## Sorgenti monitorate

1. `https://www.confindustria.it/bandi-e-programmi-eu/`
2. `https://www.confindustria.it/progetti/`

La prima è una sorgente quasi pura di bandi UE. La seconda è una lista mista di progetti e opportunità e viene quindi classificata in modo conservativo.

## Flusso

1. `syncConfindustriaNational` gira ogni 60 minuti con Firebase Cloud Functions v2 + Cloud Scheduler.
2. Ogni giro scarica solo le pagine indice configurate (e le pagine di paginazione necessarie per `/progetti/`).
3. Per ogni card calcola una fingerprint e la confronta con `opportunitySourceItems`.
4. Un detail viene aperto soltanto se:
   - l'URL è nuovo;
   - la card del listing è cambiata;
   - sono passate 12 ore dall'ultimo controllo del detail.
5. Il parser conserva soltanto i dati minimi che l'app usa: titolo, sintesi breve, categoria, agevolazione/importo sintetico, scadenza, promotore e link Confindustria.
6. I progetti senza segnali di bando/call/premio/contributo vengono ignorati. Anche opportunità esplicitamente rivolte solo a studenti/persone vengono escluse perché AIDIT è destinata alle imprese.
7. Il motore genera una `dedupeKey`: la stessa opportunità intercettata in futuro da più sorgenti confluisce nello stesso documento canonico e accumula gli URL/fonti in array.
8. Se un elemento scompare da una pagina che rappresenta le opportunità attive/in corso, l'alias viene marcato inattivo; se nessun'altra sorgente lo considera più attivo, l'opportunità passa nello storico.
9. Se un listing improvvisamente restituisce zero elementi, il job va in errore e non applica la logica di rimozione: serve a proteggere il catalogo in caso di cambio HTML.

## Firestore

### `opportunities/{canonicalId}`
Catalogo normalizzato letto dall'app.

Campi principali:

- `title`
- `description`
- `category`
- `amount`
- `deadline` / `deadlineValue` / `deadlineAt`
- `status`
- `promoter`
- `sourceUrl`
- `sourceIds[]` / `sourceLabels[]` / `sourceUrls[]`
- `dedupeKey`
- `firstSeenAt` / `lastSeenAt` / `updatedAt`

### `opportunitySourceItems/{sourceItemId}`
Alias tecnico server-only tra un URL di sorgente e l'opportunità canonica. Contiene fingerprint, classificazione e tempi dell'ultimo controllo.

### `sourceRuns/{sourceId}`
Health check server-only dell'ultimo giro: elementi rilevati, creati, aggiornati, ignorati, spariti, errori e durata.

## App Expo

L'app non esegue scraping.

Gli utenti autenticati ascoltano `opportunities` in realtime tramite `src/services/opportunities.ts`. I bandi reali entrano nello stesso flusso UI dei demo, senza modificare la navigazione già esistente.

I demo restano visibili soltanto in sviluppo. Per disattivarli anche in dev:

```bash
EXPO_PUBLIC_AIDIT_DEMO_MODE=false npx expo start
```

In production non vengono caricati.

Le percentuali demo di compatibilità non vengono applicate ai bandi reali: finché non viene collegato il matching effettivo al profilo aziendale, una opportunità reale appare come `Da valutare`, evitando percentuali inventate.

## Deploy

Requisiti:

- Node 22;
- Firebase CLI autenticata;
- progetto Firebase `aidit-71492`;
- piano Blaze per Cloud Functions/Cloud Scheduler;
- Cloud Scheduler API abilitata.

Dalla root:

```bash
cd functions
npm install
npm test
cd ..
npx firebase-tools deploy --only firestore:rules,functions
```

La funzione è `syncConfindustriaNational`, regione `europe-west1`.

Dopo il deploy il job parte con la schedulazione. Per il primo popolamento immediato si può anche eseguire manualmente il job Cloud Scheduler dalla Google Cloud Console, senza aspettare il giro successivo.

## Aggiungere nuove fonti

Registry iniziale:

`functions/src/config/sources.ts`

Il principio da mantenere per le prossime associazioni è: **un listing URL specifico per bandi/incentivi, un adapter riutilizzabile per famiglia di sito, e nessun crawler del dominio intero**.

## Nota sull'uso dei contenuti

Il sistema è intenzionalmente un indice: conserva pochi metadati/sintesi e rimanda al portale Confindustria. Prima di un utilizzo commerciale non autorizzato dei contenuti va verificata l'autorizzazione prevista dal portale; nel progetto ufficiale con Confindustria questa autorizzazione/integrazione va formalizzata.
