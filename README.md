# Jonas' Weihnachtswunschliste

Ein kleiner Onepager mit Schneefall, Countdown bis Heiligabend und Geschenken, die man per Klick auspackt.
Reines HTML, CSS und JavaScript, ohne Installation.

## Starten
Doppelklick auf **`index.html`**. Fertig. (Ohne Internet fehlen nur die Schriftarten; dann werden Systemschriften genutzt.)

## Wünsche ändern
Alle Wünsche stehen in **`data.js`**. Öffne die Datei mit einem Texteditor (z. B. VS Code oder Notepad).
Jeder Wunsch ist ein Block in `{ … }`:

```js
{
  id: "kopfhoerer",              // eindeutig, nur Kleinbuchstaben, Zahlen und Bindestriche
  name: "Noise-Cancelling-Kopfhörer",
  description: "Kurzer Text, ein bis zwei Sätze.",
  price: 249.99,                 // Zahl mit Punkt statt Komma, ohne €-Zeichen
  category: "Technik",           // beliebiger Text; die Filter-Knöpfe entstehen automatisch
  priority: 3,                   // 1, 2 oder 3 Sterne (3 = wünsche ich mir am meisten)
  link: "https://www.sony.de/",  // optional; sonst  link: null
  emoji: "🎧"                    // optional
},
```

- **Hinzufügen:** einen Block kopieren, einfügen, Werte ändern. Zwischen den Blöcken steht ein Komma.
- **Löschen:** den ganzen Block inkl. Komma entfernen.
- **Schon vergeben:** Mit `reserved: true` im Wunsch steht er für alle Besucher fest auf „Schon vergeben“
  (z. B. die TV-Wandhalterung). Das ist die einzige Reservierung, die in jedem Browser gilt.
- **Achtung:** Wenn du die `id` änderst, „vergisst“ die Seite Reservierungen für diesen Wunsch.
- Titel und Countdown-Zeitpunkt (Standard: 24.12., 18:00 Uhr) stehen oben in `WISHLIST_CONFIG`.
- Danach die Seite im Browser neu laden (F5).

## Wichtig: Reservierungen
„Reservieren“ wird im **localStorage des Browsers** gespeichert. Das heißt:
- Die Reservierung gilt **nur in genau diesem Browser auf genau diesem Gerät**.
- Andere Personen (und du auf einem anderen Gerät) sehen sie **nicht**.
- Wer Browserdaten löscht, verliert die Reservierungen.
Für gemeinsames Reservieren bräuchte die Seite einen kleinen Server oder Dienst (siehe „Nächste Schritte“ im Chat).

Gespeichert wird auch, welche Geschenke schon ausgepackt sind und ob der Schnee an ist. „Alle wieder einpacken“ und
„Reservierungen zurücksetzen“ unten auf der Seite setzen das zurück.

## Dateien
| Datei | Inhalt |
|---|---|
| `index.html` | Seitenstruktur |
| `data.js` | **Deine Wünsche** und Einstellungen |
| `app.js` | Karten, Filter, Sortierung, Countdown, Reservieren |
| `styles.css` | Layout und Design |
| `effects.js`, `effects.css` | Schnee, 3D-Neigung, Geschenkpapier und Auspack-Animation |
| `PLAN.md` | Bauplan (Klassen, IDs, Farben, Datenformat) |

Bei „Bewegung reduzieren“ im Betriebssystem sind Schnee und Animationen automatisch aus.

## Online
Die Seite läuft über GitHub Pages unter **https://jonasweihnachten.de**.
Änderungen an `data.js` hochladen (committen) – nach ein, zwei Minuten sind sie online.
