# YSM Web-Experiment

Zwei kleine, eigenständige Implementierungen des Yard-Sale Model of Asset Exchange (YSM) zum Ausprobieren:

## ysm.html

Transaktions-App für das Smartphone: Zwei Geräte (Spieler) führen eine YSM-Transaktion per QR-Code/CSV-Handshake durch (Init → Execute → Confirm). Die Richtung des Transfers bestimmt die Parität der Transaktionszähler beider Seiten, der Betrag ist `min(guthabenA, guthabenB) * prozentsatz / 100`.

- Einfach im Browser öffnen (QR-Code-Bibliothek wird von einem CDN geladen).
- Transaktionshistorie kann als CSV exportiert werden.

## ysm-simulation.js

Node-Skript, das die gleiche Mechanik mit 10 Agenten über 500 Runden simuliert und die Invarianten prüft (Gelderhaltung, keine negativen Salden, konsistente Paritäts-Regel auf beiden Seiten).

```
node ysm-simulation.js
```
