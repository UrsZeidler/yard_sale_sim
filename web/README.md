# YSM Web-Experiment

Zwei kleine, eigenständige Implementierungen des Yard-Sale Model of Asset Exchange (YSM) zum Ausprobieren.

**Einstieg:** `index.html` (Landing Page, Motto „Mit Freunden interagieren und experimentieren") verlinkt auf die App und die Visualisierung.

**Buch:** Das YSM wird ausführlich in „der KUEKeN – radikal trivial" von Urs Zeidler behandelt – [ISBN 978-3-99501-009-4](https://doi.org/10.5281/zenodo.20845143) (#derKUEKeN).

**Referenzmodell:** Boghosian, Johnson & Marcq, *An H Theorem for Boltzmann's Equation for the Yard-Sale Model of Asset Exchange*, J Stat Phys 161, 1339–1350 (2015), [doi:10.1007/s10955-015-1316-8](https://doi.org/10.1007/s10955-015-1316-8) – dieselbe Quelle wie die Java-Simulation in diesem Repo (siehe [README.md](../README.md)). Die Web-Implementierung nutzt `Betrag = min(guthabenA, guthabenB) × prozentsatz/100`; die Richtung (im Paper ein Münzwurf) wird über die Parität der **Summe der Transaktionszähler beider beteiligter Agenten** bestimmt (gerade → Initiator erhält), damit beide Seiten konsistent rechnen und die Richtung schwer vorhersehbar bleibt.

## ysm.html / ysm.css / ysm.js

Transaktions-App für das Smartphone: Zwei Geräte (Spieler) führen eine YSM-Transaktion per QR-Code/CSV-Handshake durch (Init → Execute → Confirm). Die Richtung des Transfers bestimmt die Parität der Transaktionszähler beider Seiten, der Betrag ist `min(guthabenA, guthabenB) * prozentsatz / 100`.

- Getrennt in `ysm.html` (Markup), `ysm.css` (Styling), `ysm.js` (Logik + DOM).
- Einfach `ysm.html` im Browser öffnen (QR-Bibliotheken werden von CDNs geladen).
- Transaktionshistorie kann als CSV / Multi-QR exportiert werden.

### Ablauf der App (Mode-Select)

Zu Beginn zeigt die App eine Auswahl mit zwei Optionen – „Transaktion beginnen" oder
„Transaktion ausführen". Erst danach wird die jeweilige Sektion eingeblendet; über
„⬅ Zurück zur Auswahl" kommt man jederzeit zurück, nach abgeschlossener Transaktion
automatisch.

### Transaktions-Flow (State-Diagramm)

Zwei Geräte (A = Initiator, B = Ausführender) tauschen pro Transaktion drei QR/CSV-Nachrichten aus:

```mermaid
stateDiagram-v2
    [*] --> Auswahl : App-Start
    Auswahl --> Beginnen : "➕ Transaktion beginnen"
    Auswahl --> Ausfuehren : "▶ Transaktion ausführen"

    state "Gerät A (Initiator)" as A {
        Beginnen --> A_QR : fester Prozentsatz (10 %, im Code)
        A_QR --> A_Confirm : A zeigt Init-QR (id,balance,counter)
        A_Confirm --> A_Fertig : A scannt B's Bestätigungs-QR
    }
    state "Gerät B (Ausführender)" as B {
        Ausfuehren --> B_Execute : B scannt A's Init-QR
        B_Execute --> B_QR : B zeigt Bestätigungs-QR
        B_QR --> B_Fertig : B hat gebucht
    }

    A_QR --> B_Execute : Init-CSV/QR (A → B)
    B_QR --> A_Confirm : Confirm-CSV/QR (B → A)
    A_Fertig --> Auswahl : zurück zur Auswahl
    B_Fertig --> Auswahl : zurück zur Auswahl

    note right of A_QR
        Betrag = min(guthabenA, guthabenB) * prozentsatz / 100
        Richtung: Summe der Transaktionszähler gerade → Initiator erhält,
        ungerade → Initiator zahlt. Beide Seiten rechnen identisch.
    end note
```

Beide Geräte buchen unabhängig, aber konsistent: A führt `confirm` aus, B führt
`execute` aus – die Paritätsregel sorgt dafür, dass beide auf dieselbe Richtung kommen.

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
  (Knotenfarbe = Guthaben, log rechts daneben mit Scrollbalken) und das chronologische Log
  mit Replay (aktuelle Transaktion wird hervorgehoben und mitscrollt)
- Nimmt auch gepinnte Multi-QR-Exporte entgegen (`YSMCHUNK i/n`-Marker werden automatisch
  zu einem CSV zusammengesetzt) – siehe Export in `ysm.html`
- Beispieldaten liegen in `examples/` (aus `ysm-simulation.js --csv` generiert)
- **Daten von der App übernehmen:** In `ysm.html` „Verlauf exportieren" → entweder „⬇ CSV
  herunterladen" (Datei `verlauf-<id>.csv` teilen und hier per Upload laden) oder die
  Export-QR-Codes direkt hier per „📷 QR-Code scannen" (Chunks werden automatisch zusammengesetzt und verarbeitet).
