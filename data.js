/*
 * ===================================================================
 *  WUNSCHLISTE – DATEN
 * ===================================================================
 *
 *  Hier stehen alle Einstellungen und Wünsche. Nur diese Datei muss
 *  geändert werden, um die Liste anzupassen. Danach einfach die Seite
 *  im Browser neu laden (F5).
 *
 *  EINEN WUNSCH HINZUFÜGEN
 *    Einen kompletten Block { ... } unten in WISHES kopieren, hinter
 *    den letzten Block einfügen und die Werte ändern. Zwischen zwei
 *    Blöcken muss ein Komma stehen: { ... }, { ... }
 *
 *  EINEN WUNSCH ÄNDERN
 *    Einfach den Text zwischen den Anführungszeichen bzw. die Zahl
 *    ändern.
 *
 *  EINEN WUNSCH LÖSCHEN
 *    Den ganzen Block von { bis einschließlich }, löschen.
 *
 *  FELDER
 *    id          Eindeutiger Kurzname, nur Kleinbuchstaben a–z, Ziffern
 *                und Bindestrich (z. B. "neue-jacke"). Jede id darf nur
 *                EINMAL vorkommen. Wird die id geändert, „vergisst“ der
 *                Browser die Reservierung und das Auspacken dieses Wunsches.
 *    name        Titel des Wunsches.
 *    description Kurze Beschreibung, höchstens ca. 120 Zeichen.
 *    price       Preis in Euro als Zahl, mit PUNKT statt Komma und ohne
 *                €-Zeichen: 24.99 (nicht "24,99 €"). Oder null, dann
 *                steht auf der Karte nur ein „?“ statt eines Preises.
 *    category    Kategorie als freier Text, z. B. "Bücher". Aus allen
 *                Kategorien werden automatisch die Filter-Knöpfe gebaut.
 *                Auf gleiche Schreibweise achten ("Spiele" ≠ "spiele").
 *    priority    Wie wichtig: 1, 2 oder 3 Sterne (3 = am wichtigsten).
 *    link        Optional: Webadresse, beginnend mit https:// – oder null,
 *                wenn es keinen Link geben soll.
 *    emoji       Optional: ein Emoji als Deko auf der Karte.
 *    reserved    Optional: true = ist schon vergeben. Die Karte zeigt dann
 *                in JEDEM Browser „Schon vergeben“ und kann nicht mehr
 *                reserviert werden. Weglassen oder false = normal.
 *
 *  KOMMA-REGELN
 *    - Hinter jeder Zeile „feld: wert“ steht ein Komma (das Komma nach
 *      der letzten Zeile eines Blocks ist erlaubt, aber nicht nötig).
 *    - Zwischen zwei Wunsch-Blöcken steht ein Komma.
 *    - Texte stehen immer in "Anführungszeichen". Braucht man im Text
 *      selbst Anführungszeichen, die deutschen „ “ verwenden.
 *    - Zahlen und null stehen OHNE Anführungszeichen.
 * ===================================================================
 */

window.WISHLIST_CONFIG = {
  owner: "Jonas",
  title: "Jonas' Wunschliste",
  // Zeitpunkt der Bescherung (lokale Zeit) – Ziel für den Countdown
  countdown: { month: 12, day: 24, hour: 18, minute: 0 },
  currency: "EUR"
};

window.WISHES = [
  {
    id: "sofa-gutschein",
    name: "Gutschein für ein Sofa",
    description: "Ein Gutschein als Zuschuss für ein neues Sofa – gern von einem Möbelhaus, jeder Betrag hilft.",
    price: null,
    category: "Wohnen",
    priority: 2,
    link: null,
    emoji: "🛋️"
  },
  {
    id: "schallplatten",
    name: "Schallplatten",
    description: "Von Kanye West, Baby Keem, Kendrick Lamar, J. Cole oder A$AP Rocky. Im Zweifel bitte kurz fragen, welche ich schon habe!",
    price: 35,
    category: "Musik",
    priority: 2,
    link: null,
    emoji: "💿"
  },
  {
    id: "tv-wandhalterung",
    name: "TV-Wandhalterung 42 Zoll",
    description: "Wandhalterung für einen 42-Zoll-Fernseher mit 12 kg, gern neig- oder schwenkbar.",
    price: 40,
    category: "Wohnen",
    priority: 3,
    link: null,
    emoji: "📺",
    reserved: true   // schon vergeben – für alle sichtbar
  },
  {
    id: "mauspad-holz",
    name: "Mauspad im Holzstil",
    description: "Ein ganz normales Stoff-Mauspad, nur im Design passend zu meinem Schreibtisch im Holzstil – bitte kein echtes Holz oder Kork, die haben zu viel Reibung.",
    price: 25,
    category: "Technik",
    priority: 1,
    link: null,
    emoji: "🖱️"
  },
  {
    id: "gewichtsdecke",
    name: "Gewichtsdecke 6 kg",
    description: "Eine Gewichtsdecke mit 6 kg für ruhigeren Schlaf und gemütliche Abende auf dem Sofa.",
    price: 60,
    category: "Wohnen",
    priority: 1,
    link: null,
    emoji: "🛌"
  },
  {
    id: "handyhuelle-s25",
    name: "Handyhülle für Samsung S25",
    description: "Eine schöne, stabile Hülle für mein Samsung Galaxy S25.",
    price: 20,
    category: "Technik",
    priority: 2,
    link: null,
    emoji: "📱"
  },
  {
    id: "parfuem",
    name: "Ein Parfüm",
    description: "Ein Duft, den du an mir magst oder für mich aussuchen würdest.",
    price: 60,
    category: "Pflege",
    priority: 1,
    link: null,
    emoji: "🧴"
  },
  {
    id: "muelleimer-klein",
    name: "Kleiner Mülleimer",
    description: "Ein kleiner, schicker Mülleimer für meinen Schreibtisch.",
    price: 20,
    category: "Wohnen",
    priority: 2,
    link: null,
    emoji: "🗑️"
  }
];
