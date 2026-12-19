# Armocromia

Web app (PWA) per scoprire la propria stagione di armocromia (16 stagioni) da foto del viso. L'analisi è programmatica (nessuna AI generativa) e avviene sul telefono: le foto non vengono caricate né salvate. Italiano e inglese.

Stato: MVP in costruzione. JavaScript semplice, nessun framework, nessuna dipendenza.

## Struttura

- `src/color.js`: conversioni sRGB, Lab e LCh, ITA, correzione del bianco con il foglio A4, campionamento robusto di una zona.
- `src/seasons.js`: tabella delle 16 stagioni (4 stagioni x 4 sottogruppi, combinazioni impossibili escluse).
- `src/classify.js`: algoritmo a quattro assi (sottotono, valore, intensità, contrasto). Dà stagione, sottogruppo, seconda stagione vicina e confidenza.
- `src/zones.js`, `src/paper.js`, `src/quality.js`: zone del viso dai landmark di MediaPipe, ricerca del foglio bianco, controlli di qualità.
- `src/extract.js`: dalla foto (landmark + maschera capelli) alle caratteristiche di colore. Pura, quindi provata con i test.
- `src/combine.js`, `src/presets.js`: unione di più foto, terza foto se divergono, colori naturali scelti a mano.
- `src/detect.js`: MediaPipe nel browser (viso, iride, capelli). `src/app.js`: schermate e flusso. `src/i18n/`: testi it/en. `src/palettes.js`: palette indicative.
- `sw.js`, `manifest.webmanifest`: uso offline con cache versionata e installazione sulla home.
- `vendor/mediapipe/`, `models/`: MediaPipe Tasks Vision 1.5.0 (Apache-2.0) e i due modelli, serviti dal sito stesso.
- `test/`: test con `node --test`.

## Provare

```
npm test
```

## Da fare

1. Pubblicazione su GitHub Pages (dopo l'unione su `main`).
2. Provare il flusso con foto vere e tarare le soglie.
3. Rilevare gli occhiali (oggi i controlli non li vedono: resta l'avviso nelle istruzioni).
4. Consigli lunghi per le 16 stagioni (oggi solo consigli di base).
5. Taratura delle soglie in `THRESHOLDS` (`src/classify.js`) con foto di prova: **sono valori di partenza**, non validati.

Il risultato è sempre una stima: i metodi pubblicati indovinano la stagione giusta circa una volta su due.
