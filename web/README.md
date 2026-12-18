# YSM Web-Experiment

Zwei kleine, eigenständige Implementierungen des Yard-Sale Model of Asset Exchange (YSM) zum Ausprobieren:

## ysm.html / ysm.css / ysm.js

Transaktions-App für das Smartphone: Zwei Geräte (Spieler) führen eine YSM-Transaktion per QR-Code/CSV-Handshake durch (Init → Execute → Confirm). Die Richtung des Transfers bestimmt die Parität der Transaktionszähler beider Seiten, der Betrag ist `min(guthabenA, guthabenB) * prozentsatz / 100`.

- Getrennt in `ysm.html` (Markup), `ysm.css` (Styling), `ysm.js` (Logik + DOM).
- Einfach `ysm.html` im Browser öffnen (QR-Bibliotheken werden von CDNs geladen).
- Transaktionshistorie kann als CSV / Multi-QR exportiert werden.

### Tests

Die reine Logik in `ysm.js` ist in Node testbar (`module.exports`), die Tests liegen in `test/ysm.test.js`:

```
node --test web/test/ysm.test.js
```

## ysm-simulation.js

Node-Skript, das die gleiche Mechanik mit 10 Agenten über 500 Runden simuliert und die Invarianten prüft (Gelderhaltung, keine negativen Salden, konsistente Paritäts-Regel auf beiden Seiten).

```
node ysm-simulation.js          # Simulation laufen lassen
node ysm-simulation.js --csv    # zusätzlich pro Agent eine CSV exportieren (web/examples/)
```

## visualisation.html

Visualisierung der Transaktionshistorien (Vue 3 + D3, statisch im Browser):
- Lädt die CSV-Exporte mehrerer Nutzer (Upload oder Paste, mehrere Blöcke mit `---END_OF_FILE---` getrennt)
- Merged und dedupliziert die Logs (A→B und B→A mit gleichem Betrag = eine Transaktion)
- Zeigt Kennzahlen (Unique Users, Gesamtvolumen, System-Saldo), einen Netzwerk-Graphen
  (Knotengröße = Guthaben) und das chronologische Log mit Replay-Funktion
- Nimmt auch gepinnte Multi-QR-Exporte entgegen (`YSMCHUNK i/n`-Marker werden automatisch
  zu einem CSV zusammengesetzt) – siehe Export in `ysm.html`
- Beispieldaten liegen in `examples/` (aus `ysm-simulation.js --csv` generiert)

