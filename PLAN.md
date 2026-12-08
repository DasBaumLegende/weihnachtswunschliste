# PLAN – Jonas' Weihnachtswunschliste (Prototyp)

Verbindlicher Bauplan. Alle Agents halten sich an Dateinamen, IDs, Klassen,
Datenformat und Farbvariablen in diesem Dokument. **Niemand ändert fremde Dateien.**

## 1. Rahmen
- Nur HTML/CSS/JS, kein Framework, kein Build. Start per Doppelklick auf `index.html` (file://).
- **Keine ES-Module, kein `fetch`, kein `import`.** Alle Skripte sind klassische `<script>`-Tags.
- Kommunikation zwischen Skripten nur über globale Objekte auf `window` (siehe §5).
- Oberfläche komplett auf Deutsch. Handy (ab 320 px) und Desktop.
- Keine `alert/confirm/prompt`. Keine Fehler in der Konsole.
- `prefers-reduced-motion: reduce` → keine Bewegung (Schnee aus, keine Neigung, Auspacken ohne Animation).

## 2. Dateien & Zuständigkeit
| Datei | Owner |
|---|---|
| `index.html`, `PLAN.md`, `README.md` | Projektleiter |
| `styles.css` | Design-Agent |
| `effects.css`, `effects.js` | Effekt-Agent |
| `app.js`, `data.js` | Logik-Agent |

Ladereihenfolge (am Ende von `<body>`): `data.js` → `effects.js` → `app.js`.
CSS-Reihenfolge im `<head>`: `styles.css` → `effects.css`.

## 3. Farbvariablen & Tokens (definiert in `styles.css` unter `:root`, von allen nutzbar)
```css
--c-bg:        #060a19;   /* Nachthimmel */
--c-bg-2:      #0c1433;   /* Verlauf unten */
--c-surface:   rgba(255,255,255,0.055);
--c-surface-2: rgba(255,255,255,0.09);
--c-border:    rgba(255,255,255,0.12);
--c-text:      #eef2ff;
--c-muted:     #a7b0cc;   /* min. 4.5:1 auf --c-bg */
--c-accent:    #7cf0ff;   /* Eis-Cyan, Hauptakzent/Glow */
--c-accent-2:  #b28cff;   /* Polarlicht-Violett */
--c-gold:      #ffd27a;   /* Sterne, Schleife */
--c-red:       #ff5d7a;   /* Geschenkpapier / Reserviert */
--c-green:     #5effb1;   /* Erfolg */
--radius-lg: 22px; --radius-md: 14px; --radius-sm: 10px;
--shadow-glow: 0 0 0 1px var(--c-border), 0 20px 60px -20px rgba(124,240,255,.35);
--font-display: "Space Grotesk", system-ui, sans-serif;
--font-body: "Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
--ease-out: cubic-bezier(.2,.8,.2,1);
```
Google Fonts (Space Grotesk, Inter) sind in `index.html` verlinkt; offline greifen die Fallbacks.

## 4. Datenformat (`data.js`)
```js
window.WISHLIST_CONFIG = {
  owner: "Jonas",
  title: "Jonas' Wunschliste",
  countdown: { month: 12, day: 24, hour: 18, minute: 0 }, // Bescherung, lokale Zeit
  currency: "EUR"
};
window.WISHES = [
  {
    id: "kopfhoerer",            // eindeutig, nur a-z0-9-; Schlüssel für localStorage
    name: "Noise-Cancelling-Kopfhörer",
    description: "Kurzer Text, max. ~120 Zeichen.",
    price: 249.99,               // Zahl in Euro
    category: "Technik",         // freier Text; Filter-Chips werden daraus erzeugt
    priority: 3,                 // 1, 2 oder 3 Sterne (3 = am wichtigsten)
    link: "https://…",           // optional: null oder weglassen
    emoji: "🎧"                  // optional, Deko auf der Karte
  }
];
```
8 Beispielwünsche, Kategorien z. B. Technik, Bücher, Erlebnisse, Kleidung, Spiele, Wohnen.
Mit Kommentaren in Deutsch, damit Jonas sie leicht ändern kann.

## 5. Schnittstellen zwischen Skripten
**effects.js** stellt bereit:
```js
window.WishEffects = {
  reducedMotion: boolean,                 // aktueller Stand von matchMedia (live aktualisiert)
  unwrap(cardEl) -> Promise<void>,        // spielt Auspack-Animation; resolved, wenn fertig
                                          // (reduced motion: sofort resolved). Fügt während der
                                          // Animation .is-unwrapping hinzu; entfernt NICHTS sonst.
  celebrate(x, y)                         // kleiner Funkenregen an Bildschirmposition (z. B. beim Reservieren)
};
```
effects.js kümmert sich außerdem selbst um:
- Schneefall auf `<canvas id="snowCanvas">` (startet beim Laden, pausiert bei `document.hidden`, DPR-scharf, Resize).
- Button `#snowToggle` (Schnee an/aus, `aria-pressed`, Zustand in localStorage `wunschliste:v1:snow`).
- 3D-Neigung + Glow: per Event-Delegation auf `#wishGrid` (Karten werden neu gerendert!) setzt es auf
  `.wish-card` die CSS-Variablen `--tilt-x`, `--tilt-y` (deg), `--glow-x`, `--glow-y` (%), und Klasse
  `.is-tilting` solange der Zeiger darüber ist. Nur bei `(hover: hover) and (pointer: fine)` und ohne reduced motion.
- Partikel werden in `#fxLayer` (fixed, pointer-events:none) eingefügt und danach entfernt.

**app.js** nutzt `WishEffects` defensiv (`window.WishEffects && …`), damit die Seite auch ohne effects.js läuft.

## 6. IDs in index.html (fest)
| ID | Zweck | Owner Verhalten |
|---|---|---|
| `snowCanvas` | Schnee | effects.js |
| `fxLayer` | Partikel-Ebene | effects.js |
| `snowToggle` | Schnee an/aus | effects.js |
| `countdown` | Countdown-Wrapper | app.js |
| `cdDays`,`cdHours`,`cdMinutes`,`cdSeconds` | Zahlen | app.js |
| `countdownLabel` | Text unter Countdown | app.js |
| `pageTitle` | h1 (Text aus CONFIG.title) | app.js |
| `categoryFilters` | Container der Filter-Chips | app.js |
| `sortSelect` | Sortierung | app.js |
| `hideReserved` | Checkbox „Reservierte ausblenden“ | app.js |
| `unwrapAllBtn` | Alle auspacken | app.js |
| `wishStats` | „8 Wünsche · 2 reserviert“ | app.js |
| `wishGrid` | Karten-Container | app.js (Inhalt), effects.js (Tilt) |
| `emptyState` | Hinweis bei 0 Treffern (hidden) | app.js |
| `rewrapBtn` | Alle wieder einpacken | app.js |
| `resetReservations` | Reservierungen zurücksetzen (2-Klick-Bestätigung im Button, kein confirm()) | app.js |
| `toast` | aria-live Meldungen | app.js (Inhalt), styles.css (Optik); Klasse `.is-visible` |

`#sortSelect` Werte: `prio-desc` (Standard), `prio-asc`, `price-asc`, `price-desc`.
Bei gleicher Priorität sekundär nach Preis aufsteigend, bei gleichem Preis nach Priorität absteigend.

## 7. Karten-Markup (von app.js erzeugt, exakt so)
```html
<article class="wish-card is-wrapped" data-id="kopfhoerer" data-category="Technik" data-priority="3">
  <button class="gift-wrap" type="button" aria-label="Geschenk auspacken">
    <span class="gift-wrap__paper" aria-hidden="true"></span>
    <span class="gift-wrap__ribbon gift-wrap__ribbon--v" aria-hidden="true"></span>
    <span class="gift-wrap__ribbon gift-wrap__ribbon--h" aria-hidden="true"></span>
    <span class="gift-wrap__bow" aria-hidden="true"></span>
    <span class="gift-wrap__tag">Technik</span>
    <span class="gift-wrap__hint">Zum Auspacken klicken</span>
  </button>
  <div class="wish-card__inner" inert>          <!-- inert nur solange eingepackt -->
    <div class="wish-card__top">
      <span class="wish-card__emoji" aria-hidden="true">🎧</span>
      <span class="wish-card__category">Technik</span>
    </div>
    <h3 class="wish-card__title">Noise-Cancelling-Kopfhörer</h3>
    <p class="wish-card__desc">…</p>
    <div class="wish-card__meta">
      <span class="wish-card__price">249,99 €</span>
      <span class="stars" role="img" aria-label="Priorität: 3 von 3 Sternen">
        <span class="star is-on">★</span><span class="star is-on">★</span><span class="star is-on">★</span>
      </span>
    </div>
    <div class="wish-card__actions">
      <a class="btn btn--ghost wish-card__link" href="…" target="_blank" rel="noopener noreferrer">Ansehen ↗</a>  <!-- nur wenn link -->
      <button class="btn btn--reserve" type="button" aria-pressed="false">Reservieren</button>
    </div>
    <span class="wish-card__badge">Reserviert</span>
  </div>
</article>
```
Zustände (Klassen auf `.wish-card`): `.is-wrapped`, `.is-unwrapping`, `.is-reserved`, `.is-tilting`.
Reserviert: Button-Text „Reserviert ✓“, `aria-pressed="true"`; erneuter Klick hebt auf.
Ablauf Auspacken: Klick auf `.gift-wrap` → app.js `await WishEffects.unwrap(card)` → app.js entfernt
`.is-wrapped` + `.is-unwrapping`, entfernt den `.gift-wrap`-Button, nimmt `inert` weg, fokussiert `.btn--reserve`.

**Styling-Grenzen:** `styles.css` stylt alles außer `.gift-wrap*`, `.fx-*` und Auspack-Keyframes.
`effects.css` stylt `.gift-wrap` (Geschenkpapier über der ganzen Karte, absolut, `inset:0`,
Radius wie Karte, z-index über `.wish-card__inner`), die Auspack-Animation (`.is-unwrapping .gift-wrap …`),
`#fxLayer`, `.fx-*`-Partikel und `#snowCanvas`-Positionierung.
`styles.css` gibt `.wish-card` `position:relative` und
`transform: perspective(900px) rotateX(var(--tilt-x,0deg)) rotateY(var(--tilt-y,0deg))` plus Glow über
`radial-gradient(… at var(--glow-x,50%) var(--glow-y,50%) …)` (z. B. in `::before`).
`.wish-card__badge` ist nur bei `.is-reserved` sichtbar.

## 8. Speicher (localStorage, nur in diesem Browser)
- `wunschliste:v1:reserved` → JSON-Array von Wunsch-IDs
- `wunschliste:v1:unwrapped` → JSON-Array von Wunsch-IDs (bereits ausgepackt)
- `wunschliste:v1:snow` → `"on"` | `"off"`
Alle Zugriffe in try/catch (file:// in manchen Browsern / private Modus).

## 9. Ebenen (z-index)
Hintergrund/Polarlicht (`body::before/::after`, styles.css) → `#snowCanvas` z 0 (fixed, pointer-events:none)
→ Seiteninhalt z 1 (`.page` relative) → `#toast` z 50 → `#fxLayer` z 60.

## 10. Fertig, wenn
Jeder Agent: eigene Dateien vollständig, `node --check` für JS ohne Fehler, nur in eigenen Dateien gearbeitet,
kurze Zusammenfassung zurück (was gebaut, Abweichungen/offene Punkte).

## 11. Stil-Update (Runde 2): Editorial-Onepager
Jonas wünscht den Stil einer modernen, minimalistischen Onepager-Seite als Vorbild – **aber ohne Architektur-Look**,
nur die Stilmittel übernehmen. Stimmung bleibt magische Winternacht (dunkel, Schnee, Leuchtakzente, Auspacken).
Übernommene Stilmittel:
- **Übergroße Typografie**: Statements in Versalien (Space Grotesk 700, enges Tracking, sehr groß, `clamp()`),
  kontrastiert durch ein *kursives Serif-Wort* (`em` → Font „Instrument Serif“ italic, Variable `--font-serif`).
- **Dreiklang-Statements** mit Punkten: „Gewünscht. Verpackt. *Verschenkt.*“
- **Nummerierte Abschnitte** (`.section-num` „01“, „02“ …) mit Kicker in Versalien + feiner Haarlinie.
- **Viel Weißraum** (hier: Dunkelraum), klares Raster, feine 1px-Linien statt Glas-Wolken, zurückhaltend eingesetzter Glow.
- Schlanke, fixierte **Anker-Navigation** oben (`.site-nav`), Scroll-Hinweis „Auspacken ↓“ (`.hero__cue`).
- Kein Impressum/Datenschutz.
Neue Klassen in index.html: `.site-nav`, `.site-nav__links`, `.brand__name/__sep/__sub`, `.hero__statement`, `.hero__cue`,
`.section`, `.section--list/--how/--outro`, `.section__head`, `.section__kicker`, `.section__title`, `.section-num`,
`.steps`, `.step`, `.step__num/__title/__text`, `.outro__title`, `.outro__text`. IDs aus §6 bleiben unverändert.
`#countdown` ist jetzt ein `div` im Hero. `#wishGrid` hat `tabindex="-1"` (Skip-Link-Ziel).
Countdown an Heiligabend: app.js setzt `.countdown.is-christmas`.
