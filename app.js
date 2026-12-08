/*
 * Wunschliste – App-Logik
 * Rendern der Karten, Filtern, Sortieren, Countdown, Reservieren,
 * Auspacken. Klassisches Script (kein Modul), läuft auch über file://.
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
   * Konstanten & Hilfsfunktionen
   * ------------------------------------------------------------------ */
  var KEY_RESERVED = 'wunschliste:v1:reserved';
  var KEY_UNWRAPPED = 'wunschliste:v1:unwrapped';
  var HIDE_DELAY = 600;      // ms bis eine frisch reservierte Karte ausgeblendet wird
  var UNWRAP_STAGGER = 120;  // ms Versatz bei „Alle auspacken“
  var TOAST_DURATION = 2800;
  var CONFIRM_DURATION = 4000;
  var SORT_VALUES = ['prio-desc', 'prio-asc', 'price-asc', 'price-desc'];

  function $(id) { return document.getElementById(id); }

  function isPlainObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

  function str(v, fallback) {
    if (typeof v === 'string') { v = v.trim(); return v ? v : fallback; }
    if (typeof v === 'number' && isFinite(v)) return String(v);
    return fallback;
  }

  function intInRange(v, min, max, fallback) {
    var n = Number(v);
    if (!isFinite(n)) return fallback;
    n = Math.round(n);
    return Math.min(max, Math.max(min, n));
  }

  function safeLink(v) {
    if (typeof v !== 'string' || !v.trim()) return null;
    try {
      var u = new URL(v.trim());
      return (u.protocol === 'http:' || u.protocol === 'https:') ? u.href : null;
    } catch (e) {
      return null;
    }
  }

  function pad2(n) {
    n = Math.max(0, Math.floor(n));
    return n < 10 ? '0' + n : String(n);
  }

  /* ------------------------------------------------------------------
   * Konfiguration & Daten (defensiv einlesen)
   * ------------------------------------------------------------------ */
  var rawConfig = isPlainObject(window.WISHLIST_CONFIG) ? window.WISHLIST_CONFIG : {};
  var rawCd = isPlainObject(rawConfig.countdown) ? rawConfig.countdown : {};

  var CONFIG = {
    owner: str(rawConfig.owner, ''),
    title: str(rawConfig.title, ''),
    currency: /^[A-Za-z]{3}$/.test(str(rawConfig.currency, '')) ? rawConfig.currency.trim().toUpperCase() : 'EUR',
    countdown: {
      month: intInRange(rawCd.month, 1, 12, 12),
      day: intInRange(rawCd.day, 1, 31, 24),
      hour: intInRange(rawCd.hour, 0, 23, 18),
      minute: intInRange(rawCd.minute, 0, 59, 0)
    }
  };
  if (!CONFIG.title) CONFIG.title = CONFIG.owner ? CONFIG.owner + 's Wunschliste' : 'Wunschliste';

  var priceFormat;
  try {
    priceFormat = new Intl.NumberFormat('de-DE', { style: 'currency', currency: CONFIG.currency });
  } catch (e) {
    priceFormat = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
  }

  function normalizeWishes(raw) {
    var list = Array.isArray(raw) ? raw : [];
    var seen = Object.create(null);
    var out = [];
    list.forEach(function (w, i) {
      if (!isPlainObject(w)) return;
      var id = str(w.id, '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
      if (!id) id = 'wunsch-' + (i + 1);
      var base = id, n = 2;
      while (seen[id]) { id = base + '-' + n; n++; }
      seen[id] = true;

      var price = Number(w.price);
      out.push({
        id: id,
        name: str(w.name, 'Wunsch'),
        description: str(w.description, ''),
        price: (typeof w.price === 'number' || typeof w.price === 'string') && isFinite(price) && price >= 0 ? price : null,
        category: str(w.category, 'Sonstiges'),
        priority: intInRange(w.priority, 1, 3, 2),
        link: safeLink(w.link),
        emoji: str(w.emoji, '🎁'),
        presetReserved: w.reserved === true, // in data.js fest reserviert → für alle sichtbar
        order: i
      });
    });
    return out;
  }

  var WISHES = normalizeWishes(window.WISHES);
  var byId = Object.create(null);
  WISHES.forEach(function (w) { byId[w.id] = w; });

  /* ------------------------------------------------------------------
   * localStorage (alle Zugriffe abgesichert)
   * ------------------------------------------------------------------ */
  function loadIdSet(key) {
    var set = new Set();
    try {
      var raw = window.localStorage.getItem(key);
      var arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) {
        arr.forEach(function (id) { if (typeof id === 'string' && byId[id]) set.add(id); });
      }
    } catch (e) { /* Speicher nicht verfügbar → leere Liste */ }
    return set;
  }

  function saveIdSet(key, set) {
    try {
      window.localStorage.setItem(key, JSON.stringify(Array.from(set)));
    } catch (e) { /* ignorieren – Seite funktioniert ohne Speicher */ }
  }

  var reserved = loadIdSet(KEY_RESERVED);
  // Fest reservierte Wünsche (reserved: true in data.js) gelten in jedem Browser als reserviert
  WISHES.forEach(function (w) { if (w.presetReserved) reserved.delete(w.id); });
  var presetCount = WISHES.filter(function (w) { return w.presetReserved; }).length;
  function isReservedId(id) { return reserved.has(id) || !!(byId[id] && byId[id].presetReserved); }
  var unwrapped = loadIdSet(KEY_UNWRAPPED);

  /* ------------------------------------------------------------------
   * DOM-Referenzen & Zustand
   * ------------------------------------------------------------------ */
  var els = {
    pageTitle: $('pageTitle'),
    filters: $('categoryFilters'),
    sort: $('sortSelect'),
    hideReserved: $('hideReserved'),
    unwrapAll: $('unwrapAllBtn'),
    stats: $('wishStats'),
    grid: $('wishGrid'),
    empty: $('emptyState'),
    rewrap: $('rewrapBtn'),
    reset: $('resetReservations'),
    toast: $('toast'),
    countdown: $('countdown'),
    cdDays: $('cdDays'),
    cdHours: $('cdHours'),
    cdMinutes: $('cdMinutes'),
    cdSeconds: $('cdSeconds'),
    cdLabel: $('countdownLabel')
  };

  var state = {
    category: '',
    sort: 'prio-desc',
    hideReserved: false
  };

  var pendingUnwrap = new Set(); // IDs, deren Auspack-Animation gerade läuft
  var wrapGeneration = 0;        // erhöht sich bei „Alle wieder einpacken“
  var unwrapAllTimers = [];
  var hideTimer = null;

  function effects() { return window.WishEffects || null; }

  /* ------------------------------------------------------------------
   * Titel
   * ------------------------------------------------------------------ */
  if (els.pageTitle) els.pageTitle.textContent = CONFIG.title;
  document.title = CONFIG.title + ' · Weihnachten';

  /* ------------------------------------------------------------------
   * Toast
   * ------------------------------------------------------------------ */
  var toastTimer = null;
  function showToast(message) {
    if (!els.toast) return;
    clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    toastTimer = setTimeout(function () {
      els.toast.classList.remove('is-visible');
    }, TOAST_DURATION);
  }

  /* ------------------------------------------------------------------
   * Sortierung
   * ------------------------------------------------------------------ */
  function priceKey(w, missing) { return w.price === null ? missing : w.price; }

  function byName(a, b) {
    return a.name.localeCompare(b.name, 'de') || a.order - b.order;
  }

  var comparators = {
    'prio-desc': function (a, b) {
      return (b.priority - a.priority) || (priceKey(a, Infinity) - priceKey(b, Infinity)) || byName(a, b);
    },
    'prio-asc': function (a, b) {
      return (a.priority - b.priority) || (priceKey(a, Infinity) - priceKey(b, Infinity)) || byName(a, b);
    },
    'price-asc': function (a, b) {
      return (priceKey(a, Infinity) - priceKey(b, Infinity)) || (b.priority - a.priority) || byName(a, b);
    },
    'price-desc': function (a, b) {
      return (priceKey(b, -Infinity) - priceKey(a, -Infinity)) || (b.priority - a.priority) || byName(a, b);
    }
  };

  // Infinity - Infinity ergibt NaN → als 0 behandeln
  function safeCompare(fn) {
    return function (a, b) {
      var r = fn(a, b);
      return r === r ? r : byName(a, b);
    };
  }
  Object.keys(comparators).forEach(function (k) { comparators[k] = safeCompare(comparators[k]); });

  /* ------------------------------------------------------------------
   * Karten bauen (nur DOM-APIs + textContent → XSS-sicher)
   * ------------------------------------------------------------------ */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function hiddenSpan(className) {
    var s = el('span', className);
    s.setAttribute('aria-hidden', 'true');
    return s;
  }

  function buildGiftWrap(wish) {
    var btn = el('button', 'gift-wrap');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Geschenk auspacken');
    btn.appendChild(hiddenSpan('gift-wrap__paper'));
    btn.appendChild(hiddenSpan('gift-wrap__ribbon gift-wrap__ribbon--v'));
    btn.appendChild(hiddenSpan('gift-wrap__ribbon gift-wrap__ribbon--h'));
    btn.appendChild(hiddenSpan('gift-wrap__bow'));
    btn.appendChild(el('span', 'gift-wrap__tag', wish.category));
    btn.appendChild(el('span', 'gift-wrap__hint', 'Zum Auspacken klicken'));
    return btn;
  }

  function setReserveButton(btn, isReserved) {
    btn.setAttribute('aria-pressed', isReserved ? 'true' : 'false');
    btn.textContent = isReserved ? 'Reserviert ✓' : 'Reservieren';
  }

  function buildCard(wish) {
    var isWrapped = !unwrapped.has(wish.id);
    var isReserved = isReservedId(wish.id);

    var card = el('article', 'wish-card');
    if (isWrapped) card.classList.add('is-wrapped');
    if (isReserved) card.classList.add('is-reserved');
    card.setAttribute('data-id', wish.id);
    card.setAttribute('data-category', wish.category);
    card.setAttribute('data-priority', String(wish.priority));

    if (isWrapped) card.appendChild(buildGiftWrap(wish));

    var inner = el('div', 'wish-card__inner');
    if (isWrapped) inner.setAttribute('inert', '');

    var top = el('div', 'wish-card__top');
    var emoji = el('span', 'wish-card__emoji', wish.emoji);
    emoji.setAttribute('aria-hidden', 'true');
    top.appendChild(emoji);
    top.appendChild(el('span', 'wish-card__category', wish.category));
    inner.appendChild(top);

    inner.appendChild(el('h3', 'wish-card__title', wish.name));
    inner.appendChild(el('p', 'wish-card__desc', wish.description));

    var meta = el('div', 'wish-card__meta');
    meta.appendChild(el('span', 'wish-card__price',
      wish.price === null ? '?' : priceFormat.format(wish.price)));
    var stars = el('span', 'stars');
    stars.setAttribute('role', 'img');
    stars.setAttribute('aria-label', 'Priorität: ' + wish.priority + ' von 3 Sternen');
    for (var i = 0; i < 3; i++) {
      stars.appendChild(el('span', i < wish.priority ? 'star is-on' : 'star', '★'));
    }
    meta.appendChild(stars);
    inner.appendChild(meta);

    var actions = el('div', 'wish-card__actions');
    if (wish.link) {
      var a = el('a', 'btn btn--ghost wish-card__link', 'Ansehen ↗');
      a.setAttribute('href', wish.link);
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
      actions.appendChild(a);
    }
    var reserveBtn = el('button', 'btn btn--reserve');
    reserveBtn.type = 'button';
    if (wish.presetReserved) {
      reserveBtn.disabled = true;
      reserveBtn.classList.add('is-preset');
      reserveBtn.setAttribute('aria-pressed', 'true');
      reserveBtn.textContent = 'Schon vergeben ✓';
    } else {
      setReserveButton(reserveBtn, isReserved);
    }
    actions.appendChild(reserveBtn);
    inner.appendChild(actions);

    inner.appendChild(el('span', 'wish-card__badge', 'Reserviert'));
    card.appendChild(inner);
    return card;
  }

  /* ------------------------------------------------------------------
   * Filter-Chips
   * ------------------------------------------------------------------ */
  function buildChips() {
    if (!els.filters) return;
    var counts = Object.create(null);
    WISHES.forEach(function (w) { counts[w.category] = (counts[w.category] || 0) + 1; });
    var cats = Object.keys(counts).sort(function (a, b) { return a.localeCompare(b, 'de'); });

    els.filters.textContent = '';
    var entries = [{ cat: '', label: 'Alle', count: WISHES.length }].concat(
      cats.map(function (c) { return { cat: c, label: c, count: counts[c] }; })
    );
    entries.forEach(function (e) {
      var chip = el('button', 'chip');
      chip.type = 'button';
      chip.setAttribute('data-category', e.cat);
      chip.setAttribute('aria-pressed', e.cat === state.category ? 'true' : 'false');
      chip.appendChild(document.createTextNode(e.label + ' '));
      chip.appendChild(el('span', 'chip__count', String(e.count)));
      els.filters.appendChild(chip);
    });
  }

  function updateChips() {
    if (!els.filters) return;
    var chips = els.filters.querySelectorAll('.chip');
    Array.prototype.forEach.call(chips, function (chip) {
      chip.setAttribute('aria-pressed', chip.getAttribute('data-category') === state.category ? 'true' : 'false');
    });
  }

  /* ------------------------------------------------------------------
   * Sichtbare Wünsche, Rendern, Statistik, Button-Zustände
   * ------------------------------------------------------------------ */
  function matchesCategory(w) { return !state.category || w.category === state.category; }

  function visibleWishes() {
    return WISHES.filter(function (w) {
      return matchesCategory(w) && !(state.hideReserved && isReservedId(w.id));
    }).sort(comparators[state.sort] || comparators['prio-desc']);
  }

  function render() {
    clearTimeout(hideTimer);
    hideTimer = null;
    if (!els.grid) return;

    var list = visibleWishes();
    var frag = document.createDocumentFragment();
    list.forEach(function (w) { frag.appendChild(buildCard(w)); });
    els.grid.textContent = '';
    els.grid.appendChild(frag);

    if (els.empty) {
      els.empty.hidden = list.length > 0;
      if (!WISHES.length) {
        var t = els.empty.querySelector('.empty__text');
        if (t) t.textContent = 'Noch keine Wünsche eingetragen.';
      }
    }
    updateStatus();
  }

  function updateStats() {
    if (!els.stats) return;
    var total = WISHES.length;
    var shown = els.grid ? els.grid.querySelectorAll('.wish-card').length : total;
    var text;
    if (shown === total) {
      text = total + (total === 1 ? ' Wunsch' : ' Wünsche');
    } else {
      text = shown + ' von ' + total + (total === 1 ? ' Wunsch' : ' Wünschen');
    }
    var reservedTotal = reserved.size + presetCount;
    text += ' · ' + (reservedTotal === 0 ? 'noch nichts reserviert' : reservedTotal + ' reserviert');
    els.stats.textContent = text;
  }

  function wrappedVisibleCards() {
    if (!els.grid) return [];
    return Array.prototype.filter.call(els.grid.querySelectorAll('.wish-card.is-wrapped'), function (c) {
      return !pendingUnwrap.has(c.getAttribute('data-id'));
    });
  }

  function updateButtons() {
    if (els.unwrapAll) els.unwrapAll.disabled = wrappedVisibleCards().length === 0;
    if (els.reset) {
      var none = reserved.size === 0;
      if (none) cancelResetConfirm();
      els.reset.disabled = none;
    }
  }

  function updateStatus() {
    updateStats();
    updateButtons();
  }

  /* ------------------------------------------------------------------
   * Reservieren
   * ------------------------------------------------------------------ */
  function toggleReserve(card, btn) {
    var id = card.getAttribute('data-id');
    var wish = byId[id];
    if (!wish || wish.presetReserved) return;

    var nowReserved = !reserved.has(id);
    if (nowReserved) reserved.add(id); else reserved.delete(id);
    saveIdSet(KEY_RESERVED, reserved);

    card.classList.toggle('is-reserved', nowReserved);
    setReserveButton(btn, nowReserved);
    updateStatus();

    if (nowReserved) {
      showToast('„' + wish.name + '“ ist jetzt für dich reserviert.');
      var fx = effects();
      if (fx && typeof fx.celebrate === 'function') {
        try {
          var r = btn.getBoundingClientRect();
          fx.celebrate(r.left + r.width / 2, r.top + r.height / 2);
        } catch (e) { /* Effekt ist optional */ }
      }
    } else {
      showToast('Reservierung aufgehoben.');
    }

    if (state.hideReserved) {
      // kurz warten, damit das Feedback sichtbar ist, dann neu rendern
      clearTimeout(hideTimer);
      hideTimer = setTimeout(function () {
        // Fokus nicht verlieren: auf die Karte an gleicher Stelle (oder das Grid) setzen
        var hadFocus = card.contains(document.activeElement);
        var cardsBefore = Array.prototype.slice.call(els.grid.querySelectorAll('.wish-card'));
        var index = cardsBefore.indexOf(card);
        render();
        if (!hadFocus) return;
        var cardsAfter = els.grid.querySelectorAll('.wish-card');
        var next = cardsAfter[Math.min(Math.max(index, 0), cardsAfter.length - 1)];
        var focusTarget = next && (next.classList.contains('is-wrapped') ? next.querySelector('.gift-wrap') : next.querySelector('.btn--reserve'));
        if (focusTarget) focusTarget.focus(); else els.grid.focus();
      }, HIDE_DELAY);
    }
  }

  /* ------------------------------------------------------------------
   * Auspacken
   * ------------------------------------------------------------------ */
  function finishUnwrap(card) {
    card.classList.remove('is-wrapped', 'is-unwrapping');
    var wrap = card.querySelector('.gift-wrap');
    if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap);
    var inner = card.querySelector('.wish-card__inner');
    if (inner) inner.removeAttribute('inert');
  }

  function findCard(id) {
    if (!els.grid) return null;
    var cards = els.grid.querySelectorAll('.wish-card');
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].getAttribute('data-id') === id) return cards[i];
    }
    return null;
  }

  function unwrapCard(card, focusAfter) {
    var id = card.getAttribute('data-id');
    if (!id || pendingUnwrap.has(id) || !card.classList.contains('is-wrapped')) return Promise.resolve();
    pendingUnwrap.add(id);
    updateButtons();
    var generation = wrapGeneration;

    var fx = effects();
    var anim;
    try {
      anim = fx && typeof fx.unwrap === 'function' ? fx.unwrap(card) : null;
    } catch (e) {
      anim = null;
    }

    return Promise.resolve(anim).catch(function () { /* Animation fehlgeschlagen → trotzdem auspacken */ })
      .then(function () {
        pendingUnwrap.delete(id);
        if (generation !== wrapGeneration) { // inzwischen alles wieder eingepackt
          updateButtons();
          return;
        }
        unwrapped.add(id);
        saveIdSet(KEY_UNWRAPPED, unwrapped);

        // Karte könnte inzwischen neu gerendert worden sein
        var target = card.isConnected ? card : findCard(id);
        if (target) {
          finishUnwrap(target);
          if (focusAfter && target === card) {
            var btn = target.querySelector('.btn--reserve');
            if (btn) btn.focus();
          }
        }
        updateButtons();
      });
  }

  function clearUnwrapAllTimers() {
    unwrapAllTimers.forEach(clearTimeout);
    unwrapAllTimers = [];
  }

  function unwrapAll() {
    clearUnwrapAllTimers();
    var cards = wrappedVisibleCards();
    // Ausgefilterte Wünsche ohne Animation mit auspacken, damit „Alle“ wirklich alle meint
    var hiddenCount = 0;
    WISHES.forEach(function (w) {
      if (!unwrapped.has(w.id) && !findCard(w.id)) { unwrapped.add(w.id); hiddenCount++; }
    });
    if (hiddenCount) { saveIdSet(KEY_UNWRAPPED, unwrapped); updateButtons(); }
    if (!cards.length) return;
    cards.forEach(function (card, i) {
      var id = card.getAttribute('data-id');
      unwrapAllTimers.push(setTimeout(function () {
        // Karte kann inzwischen neu gerendert (Filter/Sortierung) oder ausgeblendet sein
        var target = card.isConnected ? card : findCard(id);
        if (target) {
          unwrapCard(target, false);
        } else if (id && !unwrapped.has(id)) {
          unwrapped.add(id); // nicht sichtbar → ohne Animation als ausgepackt merken
          saveIdSet(KEY_UNWRAPPED, unwrapped);
          updateButtons();
        }
      }, i * UNWRAP_STAGGER));
    });
    if (els.unwrapAll) els.unwrapAll.disabled = true;
    showToast(cards.length === 1 ? '1 Geschenk wird ausgepackt …' : cards.length + ' Geschenke werden ausgepackt …');
  }

  function rewrapAll() {
    clearUnwrapAllTimers();
    wrapGeneration++;
    pendingUnwrap.clear();
    unwrapped.clear();
    saveIdSet(KEY_UNWRAPPED, unwrapped);
    render();
    showToast('Alle Geschenke sind wieder eingepackt.');
  }

  /* ------------------------------------------------------------------
   * Reservierungen zurücksetzen (Zwei-Klick-Bestätigung)
   * ------------------------------------------------------------------ */
  var resetLabel = els.reset ? els.reset.textContent : '';
  var resetTimer = null;

  function cancelResetConfirm() {
    clearTimeout(resetTimer);
    resetTimer = null;
    if (els.reset && els.reset.classList.contains('is-confirming')) {
      els.reset.classList.remove('is-confirming');
      els.reset.textContent = resetLabel;
    }
  }

  function onResetClick() {
    if (!els.reset || reserved.size === 0) return;
    if (!els.reset.classList.contains('is-confirming')) {
      els.reset.classList.add('is-confirming');
      els.reset.textContent = 'Wirklich zurücksetzen?';
      clearTimeout(resetTimer);
      resetTimer = setTimeout(cancelResetConfirm, CONFIRM_DURATION);
      return;
    }
    cancelResetConfirm();
    reserved.clear();
    saveIdSet(KEY_RESERVED, reserved);
    render();
    showToast('Alle Reservierungen wurden zurückgesetzt.');
    if (els.reset.disabled && els.rewrap) els.rewrap.focus(); // Fokus nicht verlieren
  }

  /* ------------------------------------------------------------------
   * Countdown
   * ------------------------------------------------------------------ */
  var nowOffset = 0; // Testhilfe: Verschiebung gegenüber der echten Zeit
  function now() { return new Date(Date.now() + nowOffset); }

  // Reine Berechnung (auch für Tests nützlich)
  function computeCountdown(current, cd) {
    var year = current.getFullYear();
    var target = new Date(year, cd.month - 1, cd.day, cd.hour, cd.minute, 0, 0);
    if (current >= target) {
      var m = current.getMonth() + 1, d = current.getDate();
      if (m === 12 && d >= 24 && d <= 26) {
        return { christmas: true, days: 0, hours: 0, minutes: 0, seconds: 0, diff: 0 };
      }
      target = new Date(year + 1, cd.month - 1, cd.day, cd.hour, cd.minute, 0, 0);
    }
    var diff = target.getTime() - current.getTime();
    var total = Math.ceil(diff / 1000);
    return {
      christmas: false,
      diff: diff,
      days: Math.floor(total / 86400),
      hours: Math.floor(total % 86400 / 3600),
      minutes: Math.floor(total % 3600 / 60),
      seconds: total % 60
    };
  }

  function setText(node, text) {
    if (node && node.textContent !== text) node.textContent = text;
  }

  var cdTimer = null;
  function tick() {
    clearTimeout(cdTimer);
    cdTimer = null;
    var c = computeCountdown(now(), CONFIG.countdown);
    setText(els.cdDays, pad2(c.days));
    setText(els.cdHours, pad2(c.hours));
    setText(els.cdMinutes, pad2(c.minutes));
    setText(els.cdSeconds, pad2(c.seconds));
    if (els.countdown) els.countdown.classList.toggle('is-christmas', c.christmas);
    setText(els.cdLabel, c.christmas ? 'Frohe Weihnachten! 🎄'
      : (c.diff < 86400000 ? 'bis zur Bescherung' : 'bis Heiligabend'));

    if (document.hidden) return; // pausiert; startet bei visibilitychange neu
    var ms = now().getTime() % 1000;
    cdTimer = setTimeout(tick, 1000 - ms + 5); // auf die nächste volle Sekunde, ohne Drift
  }

  /* ------------------------------------------------------------------
   * Events
   * ------------------------------------------------------------------ */
  if (els.grid) {
    els.grid.addEventListener('click', function (e) {
      var target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      var card = target.closest('.wish-card');
      if (!card || !els.grid.contains(card)) return;

      if (target.closest('.gift-wrap')) {
        e.preventDefault();
        unwrapCard(card, true);
        return;
      }
      var btn = target.closest('.btn--reserve');
      if (btn) toggleReserve(card, btn);
    });
  }

  if (els.filters) {
    els.filters.addEventListener('click', function (e) {
      var chip = e.target instanceof Element ? e.target.closest('.chip') : null;
      if (!chip) return;
      var cat = chip.getAttribute('data-category') || '';
      if (cat === state.category) return;
      state.category = cat;
      updateChips();
      render();
    });
  }

  if (els.sort) {
    if (SORT_VALUES.indexOf(els.sort.value) !== -1) state.sort = els.sort.value;
    els.sort.addEventListener('change', function () {
      state.sort = SORT_VALUES.indexOf(els.sort.value) !== -1 ? els.sort.value : 'prio-desc';
      render();
    });
  }

  if (els.hideReserved) {
    state.hideReserved = !!els.hideReserved.checked; // Browser stellt Häkchen evtl. wieder her
    els.hideReserved.addEventListener('change', function () {
      state.hideReserved = !!els.hideReserved.checked;
      render();
    });
  }

  if (els.unwrapAll) els.unwrapAll.addEventListener('click', unwrapAll);
  if (els.rewrap) els.rewrap.addEventListener('click', rewrapAll);
  if (els.reset) els.reset.addEventListener('click', onResetClick);

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) tick();
  });

  /* ------------------------------------------------------------------
   * Start
   * ------------------------------------------------------------------ */
  buildChips();
  render();
  tick();

  /*
   * Testhilfe (nur für Entwicklung): Zeit für den Countdown vortäuschen.
   * In der Browser-Konsole z. B.:
   *   __wishlistDebug.setNow(new Date(2026, 11, 24, 17, 59, 50))  → 10 s vor Bescherung
   *   __wishlistDebug.setNow(null)                                → wieder echte Zeit
   * Die vorgetäuschte Zeit läuft ab dem gesetzten Zeitpunkt normal weiter.
   */
  window.__wishlistDebug = {
    setNow: function (date) {
      if (date === null || date === undefined) {
        nowOffset = 0;
      } else {
        var t = new Date(date).getTime();
        if (!isFinite(t)) return;
        nowOffset = t - Date.now();
      }
      tick();
    },
    computeCountdown: computeCountdown
  };
})();
