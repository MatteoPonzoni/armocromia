# Armocromia

Web app (PWA) per scoprire la propria stagione di armocromia (16 stagioni) da foto del viso. L'analisi è programmatica (nessuna AI generativa) e avviene sul telefono: le foto non vengono caricate né salvate. Italiano e inglese.

Stato: MVP in costruzione. JavaScript semplice, nessun framework, nessuna dipendenza.

## Struttura

- `src/color.js`: conversioni sRGB, Lab e LCh, ITA, correzione del bianco con il foglio A4, campionamento robusto di una zona.
- `src/seasons.js`: tabella delle 16 stagioni (4 stagioni x 4 sottogruppi, combinazioni impossibili escluse).
- `src/classify.js`: algoritmo a quattro assi (sottotono, valore, intensità, contrasto). Dà stagione, sottogruppo, seconda stagione vicina e confidenza.
- `test/`: test con `node --test`.

## Provare

```
npm test
```

## Da fare

1. Pipeline foto: MediaPipe (viso, iride, capelli), zone da campionare, controlli di qualità.
2. Schermate come il prototipo, testi it/en, toggle con bandiere.
3. Service worker con cache versionata per l'uso offline, e pubblicazione su GitHub Pages.
4. Taratura delle soglie in `THRESHOLDS` (`src/classify.js`) con foto di prova: **sono valori di partenza**, non validati.

Il risultato è sempre una stima: i metodi pubblicati indovinano la stagione giusta circa una volta su due.
