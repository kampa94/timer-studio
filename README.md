# Timer Studio a due contatori

Timer di studio locale, pensato come un orologio da scacchi. Due quadranti si danno il cambio: uno misura lo **studio effettivo**, l'altro le **pause**. Si toccano direttamente, come i pulsanti di un orologio da scacchi. Accanto a loro c'è il **tempo totale**, che parte al primo tocco su Tempo sul pezzo e non si ferma più fino alla chiusura della sessione, come un orologio da parete accanto alla scacchiera.

Quando il totale raggiunge la durata prevista suona una campanella. I contatori continuano anche dopo, e anche se in quel momento sei in pausa.

L'interfaccia è in italiano. I dati restano sul dispositivo.

## Roadmap

### Fase 1 — PWA

Questa versione. Si installa dal browser, funziona offline e salva tutto in IndexedDB. È il prodotto usabile ogni giorno, da telefono o da computer.

### Fase 2 — Tauri per Android e iOS

La stessa logica di sessione, con un guscio nativo. Il confine è già disegnato: l'interfaccia parla con `SessionRepository` e `SettingsRepository`, non con IndexedDB. Su mobile la persistenza potrà diventare SQLite senza toccare i contatori né le schermate.

La Fase 2 serve anche per la campanella in background: una notifica locale nativa può avvisare al raggiungimento dell'obiettivo anche con l'app chiusa o lo schermo spento. Una PWA non può farlo in modo affidabile.

## Funzionalità

- Nuova sessione con durata prevista (ore e minuti) e materia libera, con suggerimenti presi dalle sessioni già salvate.
- Tre contatori: tempo totale, studio effettivo, pause senza un tetto.
- Tocca Tempo sul pezzo per iniziare e, dopo una pausa, per riprendere lo studio. Tocca Tempo cazzeggio per la pausetta. Il quadrante già in corso non cambia stato.
- Durante lo studio lo sfondo diventa un verde tenue; in pausa, un arancio tenue. A riposo resta il fondo neutro.
- Il controllo presenza, spento di default, chiede «Stai ancora studiando?» dopo un intervallo di studio effettivo. Senza risposta entro 30 secondi la sessione passa in pausa.
- Il pulsante Chiudi chiede conferma prima di terminare e salvare la sessione. Annulla lascia i contatori in corso; la conferma chiude e mostra il confronto tra previsto, studio, pause e scarto.
- Campanella e segnale visivo quando il totale arriva all'obiettivo.
- Recupero della sessione aperta dopo un reload, la chiusura della scheda o il risveglio dello schermo.
- Storico con dettaglio, note brevi e cancellazione.
- Dashboard con medie di studio, pause e scarto, filtri per periodo e per materia, e il raggruppamento per materia.
- Impostazioni per la durata predefinita (1 ora e 30 minuti, se non ne è già stata salvata un'altra), per il tema chiaro o scuro e per il controllo presenza.

Lo scarto è il tempo totale meno la durata prevista. Negativo se chiudi prima dell'obiettivo, positivo se vai oltre.

## Stack

- Vue 3, Composition API e `<script setup lang="ts">`
- TypeScript e Vite
- Tailwind CSS, tema chiaro e scuro con la strategia `class`
- IndexedDB tramite Dexie.js, dietro `SessionRepository` e `SettingsRepository`
- PWA con `vite-plugin-pwa`: manifest, icone e cache offline
- Vitest per la matematica dei contatori, il recupero, la campanella e la dashboard

## Sviluppo locale

```bash
npm install
npm run icons
npm run dev
```

Altri comandi:

```bash
npm run test
npm run typecheck
npm run build
npm run preview
```

`npm run icons` rigenera le PNG in `public/icons` a partire da `public/favicon.svg`. Non servono file audio: la campanella è sintetizzata con la Web Audio API.

## Versione

Ogni pull request verso `main` alza il campo `version` in `package.json` e, se c'è, in `package-lock.json`. Il numero deve essere un semver strettamente maggiore di quello su `main`.

- Una funzionalità nuova alza la minor (`1.0.0` → `1.1.0`).
- Una correzione alza la patch (`1.1.0` → `1.1.1`).

Il controllo è in `.github/workflows/version-bump.yml`: la pull request fallisce se la versione non è maggiore.

## Note tecniche

### Accuratezza basata sui timestamp

Una sessione attiva non è un numero che aumenta ogni secondo. È un `startedAt` più un elenco di segmenti `{ kind: 'study' | 'pause', startMs, endMs }`. Il segmento aperto ha `endMs` nullo.

A ogni avvio, pausa, ripresa e chiusura la sessione viene riscritta in IndexedDB. I tre contatori si ricalcolano da quei timestamp e dall'orologio corrente, quindi restano accurati al secondo anche se la scheda è stata sospesa, ricaricata o riaperta dopo lo spegnimento dello schermo. Il tempo totale è `adesso - startedAt` e non si ferma durante la pausa. Studio e pause sono la somma dei rispettivi segmenti.

### Audio in background e notifiche native

La campanella parte quando il totale raggiunge la durata prevista, anche in pausa. Il browser, però, può sospendere i timer e l'audio quando la pagina non è in primo piano. Il modello a timestamp tiene i conti giusti lo stesso, ma il suono può arrivare solo quando l'app torna visibile e l'`AudioContext` è stato sbloccato da un gesto (un tocco su un contatore o un tap qualunque).

Per questo la Fase 2, con Tauri su Android e iOS, prevede una notifica locale nativa: stesso istante, stesso modello di sessione, senza dipendere da una scheda aperta.
