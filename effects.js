/* =====================================================================
   effects.js – Schneefall, 3D-Neigung, Auspack-Animation, Funkenregen
   Klassisches Skript (kein Modul). Stellt window.WishEffects bereit.
   ===================================================================== */
(function () {
  'use strict';

  var win = window;
  var doc = document;

  /* ------------------------------------------------------------------
     Hilfen
     ------------------------------------------------------------------ */
  var raf = win.requestAnimationFrame
    ? win.requestAnimationFrame.bind(win)
    : function (cb) { return win.setTimeout(function () { cb(now()); }, 16); };
  var caf = win.cancelAnimationFrame
    ? win.cancelAnimationFrame.bind(win)
    : function (id) { win.clearTimeout(id); };

  function now() {
    return (win.performance && win.performance.now) ? win.performance.now() : Date.now();
  }
  function rand(min, max) { return min + Math.random() * (max - min); }
  function clamp(v, min, max) { return v < min ? min : (v > max ? max : v); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

  function mq(query) {
    try { return win.matchMedia ? win.matchMedia(query) : null; } catch (e) { return null; }
  }
  function onMqChange(m, fn) {
    if (!m) return;
    if (m.addEventListener) m.addEventListener('change', fn);
    else if (m.addListener) m.addListener(fn);
  }

  var STORAGE_KEY = 'wunschliste:v1:snow';
  function readSnowPref() {
    try {
      var v = win.localStorage.getItem(STORAGE_KEY);
      return v !== 'off';
    } catch (e) { return true; }
  }
  function writeSnowPref(on) {
    try { win.localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off'); } catch (e) { /* egal */ }
  }

  /* ------------------------------------------------------------------
     Zustand: reduzierte Bewegung / feiner Zeiger
     ------------------------------------------------------------------ */
  var reduceMq = mq('(prefers-reduced-motion: reduce)');
  var finePointerMq = mq('(hover: hover) and (pointer: fine)');

  var api = {
    reducedMotion: !!(reduceMq && reduceMq.matches),
    unwrap: unwrap,
    celebrate: celebrate
  };
  win.WishEffects = api;

  function tiltAllowed() {
    return !api.reducedMotion && !!(finePointerMq && finePointerMq.matches);
  }

  /* ==================================================================
     1) SCHNEE
     ================================================================== */
  var canvas = doc.getElementById('snowCanvas');
  var ctx = null;
  try { ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null; } catch (e) { ctx = null; }

  var snow = {
    enabled: readSnowPref(),
    running: false,
    rafId: 0,
    last: 0,
    w: 0,
    h: 0,
    dpr: 1,
    flakes: [],
    sprites: null,
    offTimer: 0
  };

  // Tiefenebenen: weit (klein, langsam, blass) → nah (groß, schnell, klar)
  var LAYERS = [
    { share: 0.50, r: [0.6, 1.3], speed: [14, 28], alpha: [0.25, 0.45], sway: [4, 10],  wind: 0.45, glow: 0 },
    { share: 0.33, r: [1.3, 2.3], speed: [28, 50], alpha: [0.45, 0.70], sway: [8, 18],  wind: 0.75, glow: 0.04 },
    { share: 0.17, r: [2.3, 3.8], speed: [50, 85], alpha: [0.65, 0.95], sway: [12, 26], wind: 1.0,  glow: 0.14 }
  ];

  function makeSprite(size, inner, outer, tint) {
    var c = doc.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    var half = size / 2;
    var grad = g.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(inner, 'rgba(255,255,255,0.85)');
    grad.addColorStop(outer, tint);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(half, half, half, 0, Math.PI * 2);
    g.fill();
    return c;
  }

  function ensureSprites() {
    if (snow.sprites) return;
    snow.sprites = {
      soft: makeSprite(64, 0.35, 0.7, 'rgba(235,245,255,0.25)'),
      glow: makeSprite(96, 0.12, 0.38, 'rgba(124,240,255,0.18)')
    };
  }

  function targetCount() {
    var area = snow.w * snow.h;
    return Math.round(clamp(area / 9500, 35, 230));
  }

  function makeFlake(layerIndex, anywhereY) {
    var L = LAYERS[layerIndex];
    var glow = Math.random() < L.glow;
    return {
      layer: layerIndex,
      x: Math.random() * snow.w,
      y: anywhereY ? Math.random() * snow.h : rand(-40, -8),
      r: rand(L.r[0], L.r[1]) * (glow ? 1.25 : 1),
      vy: rand(L.speed[0], L.speed[1]),
      a: rand(L.alpha[0], L.alpha[1]),
      swayAmp: rand(L.sway[0], L.sway[1]),
      swayFreq: rand(0.25, 0.7),        // Hz
      phase: Math.random() * Math.PI * 2,
      glow: glow
    };
  }

  function pickLayer() {
    var r = Math.random();
    var acc = 0;
    for (var i = 0; i < LAYERS.length; i++) {
      acc += LAYERS[i].share;
      if (r <= acc) return i;
    }
    return LAYERS.length - 1;
  }

  function syncFlakeCount(anywhereY) {
    var n = targetCount();
    while (snow.flakes.length < n) snow.flakes.push(makeFlake(pickLayer(), anywhereY));
    if (snow.flakes.length > n) snow.flakes.length = n;
  }

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    var oldW = snow.w || 0;
    var oldH = snow.h || 0;
    var w = win.innerWidth || doc.documentElement.clientWidth || 0;
    var h = win.innerHeight || doc.documentElement.clientHeight || 0;
    var dpr = Math.min(win.devicePixelRatio || 1, 2);
    snow.w = w;
    snow.h = h;
    snow.dpr = dpr;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // vorhandene Flocken proportional verteilen
    if (oldW && oldH) {
      for (var i = 0; i < snow.flakes.length; i++) {
        snow.flakes[i].x *= w / oldW;
        snow.flakes[i].y *= h / oldH;
      }
    }
    syncFlakeCount(true);
    if (!snow.running) clearCanvas();
  }

  function clearCanvas() {
    if (!ctx || !canvas) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  function snowFrame(t) {
    if (!snow.running) return;
    var dt = (t - snow.last) / 1000;
    snow.last = t;
    if (!(dt > 0)) dt = 0.016;
    if (dt > 0.05) dt = 0.05;            // nach Ruckler nicht springen

    var w = snow.w, h = snow.h;
    var ts = t / 1000;
    // sanfter, langsam wechselnder Wind (px/s)
    var wind = Math.sin(ts / 7.3) * 14 + Math.sin(ts / 2.1 + 1.3) * 5 + 6;

    ctx.clearRect(0, 0, w, h);
    var soft = snow.sprites.soft;
    var glow = snow.sprites.glow;

    for (var i = 0; i < snow.flakes.length; i++) {
      var f = snow.flakes[i];
      var L = LAYERS[f.layer];
      f.y += f.vy * dt;
      f.x += wind * L.wind * dt;
      var sway = Math.sin(ts * f.swayFreq * Math.PI * 2 + f.phase) * f.swayAmp;
      var dx = f.x + sway;

      if (f.y - f.r > h + 10) {
        var nf = makeFlake(f.layer, false);
        snow.flakes[i] = nf;
        continue;
      }
      if (dx > w + 30) f.x -= w + 60;
      else if (dx < -30) f.x += w + 60;

      ctx.globalAlpha = f.a;
      if (f.glow) {
        var gs = f.r * 6;
        ctx.drawImage(glow, dx - gs / 2, f.y - gs / 2, gs, gs);
      } else {
        var s = f.r * 2.6;
        ctx.drawImage(soft, dx - s / 2, f.y - s / 2, s, s);
      }
    }
    ctx.globalAlpha = 1;
    snow.rafId = raf(snowFrame);
  }

  function snowShouldRun() {
    return !!(ctx && snow.enabled && !api.reducedMotion && !doc.hidden);
  }

  function updateSnow() {
    if (!canvas || !ctx) return;
    var visible = snow.enabled && !api.reducedMotion;
    canvas.classList.toggle('is-off', !visible);

    if (snowShouldRun()) {
      if (snow.offTimer) { win.clearTimeout(snow.offTimer); snow.offTimer = 0; }
      if (!snow.running) {
        ensureSprites();
        if (!snow.w) resizeCanvas();
        snow.running = true;
        snow.last = now();
        snow.rafId = raf(snowFrame);
      }
      return;
    }

    // stoppen
    var wasRunning = snow.running;
    snow.running = false;
    if (snow.rafId) { caf(snow.rafId); snow.rafId = 0; }

    if (api.reducedMotion) {
      clearCanvas();
    } else if (!snow.enabled && wasRunning) {
      // erst ausblenden lassen (CSS-Opacity), dann leeren
      if (snow.offTimer) win.clearTimeout(snow.offTimer);
      snow.offTimer = win.setTimeout(function () {
        snow.offTimer = 0;
        if (!snow.running) clearCanvas();
      }, 500);
    } else if (!snow.enabled) {
      clearCanvas();
    }
    // bei document.hidden: Bild einfach stehen lassen
  }

  var resizeTimer = 0;
  function onResize() {
    if (resizeTimer) win.clearTimeout(resizeTimer);
    resizeTimer = win.setTimeout(function () {
      resizeTimer = 0;
      resizeCanvas();
    }, 150);
  }

  if (canvas && ctx) {
    resizeCanvas();
    win.addEventListener('resize', onResize, { passive: true });
    doc.addEventListener('visibilitychange', updateSnow);
  }

  /* ------------------------------------------------------------------
     2) Schnee-Schalter
     ------------------------------------------------------------------ */
  var toggle = doc.getElementById('snowToggle');
  var toggleTitle = toggle ? (toggle.getAttribute('title') || 'Schneefall an/aus') : '';

  function updateToggle() {
    if (!toggle) return;
    if (api.reducedMotion || !ctx) {
      toggle.disabled = true;
      toggle.setAttribute('aria-pressed', 'false');
      toggle.setAttribute('title', api.reducedMotion
        ? 'Bei reduzierter Bewegung deaktiviert'
        : 'Schneefall nicht verfügbar');
    } else {
      toggle.disabled = false;
      toggle.setAttribute('aria-pressed', snow.enabled ? 'true' : 'false');
      toggle.setAttribute('title', toggleTitle);
    }
  }

  if (toggle) {
    toggle.addEventListener('click', function () {
      if (api.reducedMotion || !ctx) return;
      snow.enabled = !snow.enabled;
      writeSnowPref(snow.enabled);
      updateToggle();
      updateSnow();
    });
  }

  /* ==================================================================
     3) 3D-NEIGUNG + GLOW (Event-Delegation)
     ================================================================== */
  var TILT_MAX = 8;
  var grid = doc.getElementById('wishGrid');
  var tiltRoot = grid || doc;
  var tilt = { card: null, x: 0, y: 0, pending: false, rafId: 0, rect: null };

  /* Ungeneigte Kartenmaße: Layout-Box (offsetWidth/-Height + offsetLeft/-Top
     relativ zum offsetParent) statt getBoundingClientRect() der bereits
     geneigten Karte – sonst koppelt die Neigung auf sich selbst zurück.
     Wird beim Kartenwechsel gecacht und bei Scroll/Resize verworfen. */
  function layoutRect(card) {
    var w = card.offsetWidth;
    var h = card.offsetHeight;
    var parent = card.offsetParent;
    var left, top;
    if (parent) {
      var pr = parent.getBoundingClientRect();
      left = pr.left + parent.clientLeft + card.offsetLeft;
      top = pr.top + parent.clientTop + card.offsetTop;
    } else {
      var br = card.getBoundingClientRect();
      left = br.left + (br.width - w) / 2;
      top = br.top + (br.height - h) / 2;
    }
    return { left: left, top: top, width: w, height: h };
  }

  function invalidateTiltRect() { tilt.rect = null; }

  function resetTilt(card) {
    if (!card) return;
    card.classList.remove('is-tilting');
    card.style.removeProperty('--tilt-x');
    card.style.removeProperty('--tilt-y');
    card.style.removeProperty('--glow-x');
    card.style.removeProperty('--glow-y');
  }

  function releaseTilt() {
    if (tilt.rafId) { caf(tilt.rafId); tilt.rafId = 0; }
    tilt.pending = false;
    if (tilt.card) resetTilt(tilt.card);
    tilt.card = null;
    tilt.rect = null;
  }

  function applyTilt() {
    tilt.rafId = 0;
    tilt.pending = false;
    var card = tilt.card;
    if (!card || !card.isConnected) { tilt.card = null; return; }
    if (!tilt.rect) tilt.rect = layoutRect(card);
    var rect = tilt.rect;
    if (!rect.width || !rect.height) { tilt.rect = null; return; }
    var px = clamp((tilt.x - rect.left) / rect.width, 0, 1);
    var py = clamp((tilt.y - rect.top) / rect.height, 0, 1);
    var ry = (px - 0.5) * 2 * TILT_MAX;
    var rx = -(py - 0.5) * 2 * TILT_MAX;
    card.style.setProperty('--tilt-x', rx.toFixed(2) + 'deg');
    card.style.setProperty('--tilt-y', ry.toFixed(2) + 'deg');
    card.style.setProperty('--glow-x', (px * 100).toFixed(1) + '%');
    card.style.setProperty('--glow-y', (py * 100).toFixed(1) + '%');
    if (!card.classList.contains('is-tilting')) card.classList.add('is-tilting');
  }

  function findCard(target) {
    if (!target || !target.closest) return null;
    var card = target.closest('.wish-card');
    if (card && grid && !grid.contains(card)) return null;
    return card;
  }

  function onPointerMove(e) {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    if (!tiltAllowed()) { if (tilt.card) releaseTilt(); return; }
    var card = findCard(e.target);
    if (card !== tilt.card) {
      if (tilt.card) resetTilt(tilt.card);
      tilt.card = card;
      tilt.rect = null;
    }
    if (!card) return;
    tilt.x = e.clientX;
    tilt.y = e.clientY;
    if (!tilt.pending) {
      tilt.pending = true;
      tilt.rafId = raf(applyTilt);
    }
  }

  function onPointerOut(e) {
    if (!tilt.card) return;
    var to = e.relatedTarget;
    if (to && tilt.card.contains && tilt.card.contains(to)) return;
    releaseTilt();
  }

  tiltRoot.addEventListener('pointermove', onPointerMove, { passive: true });
  tiltRoot.addEventListener('pointerout', onPointerOut, { passive: true });
  if (grid) grid.addEventListener('pointerleave', releaseTilt, { passive: true });
  win.addEventListener('blur', releaseTilt);
  win.addEventListener('scroll', invalidateTiltRect, { passive: true, capture: true });
  win.addEventListener('resize', invalidateTiltRect, { passive: true });
  onMqChange(finePointerMq, function () { if (!tiltAllowed()) releaseTilt(); });

  /* ==================================================================
     4) PARTIKEL / FUNKENREGEN
     ================================================================== */
  var fxLayer = doc.getElementById('fxLayer');
  var particles = [];
  var particleRaf = 0;
  var particleLast = 0;
  var MAX_PARTICLES = 160;
  var COLORS = [
    'var(--c-accent, #7cf0ff)',
    'var(--c-gold, #ffd27a)',
    'var(--c-red, #ff5d7a)',
    'var(--c-accent-2, #b28cff)',
    '#ffffff'
  ];
  var SHAPES = ['dot', 'dot', 'star', 'star', 'confetti'];

  function ensureFxLayer() {
    if (fxLayer && fxLayer.isConnected) return fxLayer;
    fxLayer = doc.getElementById('fxLayer');
    return fxLayer;
  }

  function spawnParticles(x, y, count, power) {
    var layer = ensureFxLayer();
    if (!layer) return;
    x = Number(x); y = Number(y);
    if (!isFinite(x) || !isFinite(y)) {
      x = (win.innerWidth || 0) / 2;
      y = (win.innerHeight || 0) / 2;
    }
    var room = MAX_PARTICLES - particles.length;
    count = Math.min(count, room);
    if (count <= 0) return;

    var frag = doc.createDocumentFragment();
    for (var i = 0; i < count; i++) {
      var shape = pick(SHAPES);
      var el = doc.createElement('span');
      el.className = 'fx-particle fx-particle--' + shape;
      el.style.color = pick(COLORS);
      // Richtung: Fächer nach oben, etwas zur Seite
      var angle = -Math.PI / 2 + rand(-1.15, 1.15);
      var speed = rand(220, 520) * power;
      var p = {
        el: el,
        x: x + rand(-6, 6),
        y: y + rand(-6, 6),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rot: rand(0, 360),
        vr: rand(-540, 540),
        scale: rand(0.7, 1.25),
        age: 0,
        life: rand(0.85, 1.35),
        drag: shape === 'confetti' ? 2.2 : 1.6
      };
      el.style.transform = 'translate3d(' + p.x + 'px,' + p.y + 'px,0) scale(0)';
      frag.appendChild(el);
      particles.push(p);
    }
    layer.appendChild(frag);

    if (!particleRaf) {
      particleLast = now();
      particleRaf = raf(particleFrame);
    }
  }

  function particleFrame(t) {
    var dt = (t - particleLast) / 1000;
    particleLast = t;
    if (!(dt > 0)) dt = 0.016;
    if (dt > 0.05) dt = 0.05;
    var G = 900;

    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.age += dt;
      if (p.age >= p.life || !p.el.isConnected) {
        if (p.el.parentNode) p.el.parentNode.removeChild(p.el);
        particles.splice(i, 1);
        continue;
      }
      var k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy = p.vy * k + G * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      var lt = p.age / p.life;
      var grow = lt < 0.12 ? lt / 0.12 : 1;
      var op = lt > 0.55 ? 1 - (lt - 0.55) / 0.45 : 1;
      p.el.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0) rotate(' +
        p.rot.toFixed(1) + 'deg) scale(' + (p.scale * grow).toFixed(3) + ')';
      p.el.style.opacity = op.toFixed(3);
    }

    if (particles.length) {
      particleRaf = raf(particleFrame);
    } else {
      particleRaf = 0;
    }
  }

  function celebrate(x, y) {
    if (api.reducedMotion) return;
    spawnParticles(x, y, 18 + ((Math.random() * 6) | 0), 1);
  }

  /* ==================================================================
     5) AUSPACKEN
     ================================================================== */
  var UNWRAP_END_ANIMATION = 'gw-paper-right';
  var UNWRAP_FALLBACK_MS = 1300;
  var unwrapping = typeof WeakMap === 'function' ? new WeakMap() : null;

  function unwrap(cardEl) {
    if (!cardEl || !cardEl.classList || api.reducedMotion) return Promise.resolve();
    if (unwrapping && unwrapping.has(cardEl)) return unwrapping.get(cardEl);

    var promise = new Promise(function (resolve) {
      var done = false;
      var timer = 0;

      function finish() {
        if (done) return;
        done = true;
        if (timer) win.clearTimeout(timer);
        cardEl.removeEventListener('animationend', onEnd);
        if (unwrapping) unwrapping.delete(cardEl);
        resolve();
      }
      function onEnd(e) {
        if (e && e.animationName === UNWRAP_END_ANIMATION) finish();
      }

      cardEl.addEventListener('animationend', onEnd);
      timer = win.setTimeout(finish, UNWRAP_FALLBACK_MS);

      // Reflow erzwingen, damit die Animation sicher startet
      void cardEl.offsetWidth;
      cardEl.classList.add('is-unwrapping');

      // Funkenregen, sobald sich das Papier öffnet
      win.setTimeout(function () {
        if (api.reducedMotion || !cardEl.isConnected) return;
        var r = cardEl.getBoundingClientRect();
        if (!r.width) return;
        var cx = r.left + r.width / 2;
        var cy = r.top + r.height * 0.42;
        spawnParticles(cx, cy, 30, 1.15);
      }, 260);
    });

    if (unwrapping) unwrapping.set(cardEl, promise);
    return promise;
  }

  /* ==================================================================
     Live-Reaktion auf reduzierte Bewegung
     ================================================================== */
  function onReduceChange() {
    api.reducedMotion = !!(reduceMq && reduceMq.matches);
    if (api.reducedMotion) {
      releaseTilt();
      for (var i = 0; i < particles.length; i++) {
        if (particles[i].el.parentNode) particles[i].el.parentNode.removeChild(particles[i].el);
      }
      particles.length = 0;
    }
    updateToggle();
    updateSnow();
  }
  onMqChange(reduceMq, onReduceChange);

  // Start
  updateToggle();
  updateSnow();
})();
