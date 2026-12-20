# Orbit Garden

Ein lokales Arcade-Spiel mit fünf Sektoren. Sammle Sterne, weiche beweglichen Nebeln aus und nutze Schutzboni. Die Version läuft in einem aktuellen Desktop-Browser ohne Installation oder Internetverbindung.

## Start

1. Alle Dateien zusammen in einen Ordner entpacken.
2. `index.html` doppelklicken.
3. „Spiel starten“ wählen.

Die Dateien `style.css`, `core.js` und `game.js` müssen neben `index.html` bleiben. Das Spiel funktioniert auch mit Maus und Touch. Für die Tastatur eignen sich Pfeiltasten oder WASD. P und Escape pausieren das Spiel. Die Leertaste funktioniert bei fokussiertem Spielfeld ebenfalls.

## Spielregeln

- Jeder Sektor hat ein eigenes Zeitlimit und eine Zielzahl an Sternen.
- Schnell gesammelte Sterne erhöhen den Punktefaktor bis auf ×3.
- Nebel ziehen drei Sekunden ab. Eine kurze Schonzeit verhindert mehrere Treffer unmittelbar hintereinander.
- Ein grüner Schutzbonus kann nach drei gesammelten Sternen erscheinen und schützt sechs Sekunden.
- Schwierigkeit und Spieltöne lassen sich in den Einstellungen ändern. Eine neue Schwierigkeit gilt ab der nächsten Reise.
- Rekorde werden je Schwierigkeit im Browser gespeichert, sofern lokale Speicherung verfügbar ist.

## Dateien und Änderungen

| Datei | Inhalt |
|---|---|
| `index.html` | Oberfläche und Texte |
| `style.css` | Gestaltung und Anpassung an Bildschirmgrößen |
| `core.js` | Spielregeln, Bewegung und Sektoren |
| `game.js` | Darstellung, Eingabe, Ton und Einstellungen |
| `icon.svg` | Spielsymbol |
| `tests.html`, `tests.js` | Automatische Prüfungen der Spielregeln |

Die Tests lassen sich durch Öffnen von `tests.html` ausführen. Mit installiertem Node.js ist auch `node tests.js` möglich.

## Vor einem Verkauf

Diese Fassung enthält keinen Shop und keine Zahlungsabwicklung. Ein Vertrieb über einen geeigneten Anbieter kann die Auslieferung des ZIP-Archivs übernehmen. Prüft vorher gemeinsam mit deinen Eltern die Altersregeln des Anbieters, die rechtlichen Anforderungen und die Rechte an Name und Inhalt. Bei einem eigenen selbstständigen Geschäftsbetrieb nach § 112 BGB sind die Ermächtigung der Eltern und die Genehmigung des Familiengerichts erforderlich.

Lasst mehrere Personen das Spiel auf verschiedenen Geräten testen. Prüft besonders die Bedienung, die Schwierigkeit und die Darstellung. Beschreibt beim Verkauf genau, was enthalten ist, und verwendet eigene Vorschaubilder. Ein Preis und tatsächliche Nachfrage müssen erst getestet werden.

## Grenzen

Das Spiel verwendet lokale Dateien und selbst erzeugte Grafik und Töne. Es gibt keine Online-Rangliste, Konten oder geräteübergreifende Speicherung. Browser können die Speicherung für lokal geöffnete Dateien unterschiedlich behandeln. Ein laufender Spielstand bleibt beim Neuladen nicht erhalten.
