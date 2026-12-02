/*! RID scene: taxes_you (v3)
    No collectors. Card backs fly into the emperor's painted scale pan, which dips on each landing.
    Animation is clipped to the card illustration window. Promise resolves with no thenable value. */
(function (root) {
  var CARD = 'taxes_you';
  var DIR = (document.currentScript && document.currentScript.src || '').replace(/[^\/]+$/, '');
  var DUR = 4000;
  var WIN = { x: 24, y: 144, w: 492, h: 694 };
  var CARD_W = 270, CARD_H = 540, CARD_X = 345, CARD_Y = 0, S = 0.5;
  var GOLD = '#d4a017', GOLD2 = '#e8c75a', INK = '#2b1d14', WAX = '#7a1c24';

  // Window-local targets (face px minus window origin)
  var PAN = { x: 296, y: 526 };   // left scale pan (the painted cards)
  var PIVOT = { x: 376, y: 396 }; // scale fulcrum / beam centre

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function easeIn(t) { return t * t * t; }
  function easeIO(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function backOut(t) { var c = 1.70158; return 1 + (--t) * t * ((c + 1) * t + c); }
  function el(tag, attrs, parent) {
    var n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) for (var k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  function play(container, opts) {
    opts = opts || {};
    if (typeof container === 'string') container = document.querySelector(container);
    if (container._ridStop) try { container._ridStop(); } catch (e) {}
    container.innerHTML = '';

    var face = opts.face || (DIR + '../faces/taxes_you.png');
    var muted = !!opts.muted;
    var nCards = opts.handSize != null ? (opts.handSize | 0) : 6;
    if (nCards < 3) nCards = 3;
    if (nCards > 8) nCards = 8;

    var svg = el('svg', {
      viewBox: '0 0 960 540', width: '100%', height: '100%',
      preserveAspectRatio: 'xMidYMid meet', style: 'display:block;background:#140a0c'
    }, container);
    var defs = el('defs', null, svg);
    defs.innerHTML =
      '<style>@font-face{font-family:Cinzel;src:url("' + DIR + '../fonts/Cinzel-VariableFont_wght.ttf") format("truetype");}</style>' +
      '<clipPath id="RIDTY_win"><rect x="0" y="0" width="' + WIN.w + '" height="' + WIN.h + '"/></clipPath>' +
      '<filter id="RIDTY_sh" x="-30%" y="-30%" width="160%" height="160%">' +
      '<feDropShadow dx="2" dy="3" stdDeviation="2.2" flood-color="#000" flood-opacity=".55"/></filter>';

    el('rect', { x: 0, y: 0, width: 960, height: 540, fill: '#140a0c' }, svg);
    el('rect', { x: 8, y: 8, width: 944, height: 524, fill: 'none', stroke: GOLD, 'stroke-width': 2, rx: 10 }, svg);

    var gCard = el('g', { transform: 'translate(' + CARD_X + ',' + CARD_Y + ')' }, svg);
    el('image', { href: face, x: 0, y: 0, width: CARD_W, height: CARD_H, preserveAspectRatio: 'none' }, gCard);

    var gWin = el('g', {
      transform: 'translate(' + (CARD_X + WIN.x * S) + ',' + (CARD_Y + WIN.y * S) + ') scale(' + S + ')',
      'clip-path': 'url(#RIDTY_win)'
    }, svg);

    var gArt = el('g', null, gWin);
    el('image', {
      href: face, x: -WIN.x, y: -WIN.y, width: 540, height: 1080, preserveAspectRatio: 'none'
    }, gArt);

    var gFly = el('g', null, gArt);

    var gFx = el('g', { opacity: 0 }, gWin);

    // Card backs that fly into the painted left pan. Starts at window edges.
    // Parent is gFly so they share the art zoom + pan-dip transform.
    var starts = [
      { x: 246, y: 760, rot: 8 },     // bottom
      { x: -40, y: 420, rot: -24 },   // left
      { x: 530, y: 480, rot: 22 },    // right
      { x: 80, y: 760, rot: -12 },    // bottom-left
      { x: -50, y: 560, rot: -18 },   // left low
      { x: 520, y: 700, rot: 16 },    // bottom-right
      { x: 300, y: 780, rot: 4 },     // bottom 2
      { x: -30, y: 300, rot: -28 }    // left high
    ];
    // Land times (ms) — match taxes_you_v3.ogg thuds
    var LAND0 = 1400, LAND_GAP = 250, FLY = 500;
    var cards = [];
    for (var i = 0; i < nCards; i++) {
      var st = starts[i % starts.length];
      var gC = el('g', { opacity: 0 }, gFly);
      gC.setAttribute('filter', 'url(#RIDTY_sh)');
      gC.innerHTML =
        '<rect x="-26" y="-42" width="52" height="84" rx="5" fill="#5a161c" stroke="' + GOLD2 + '" stroke-width="2.4"/>' +
        '<rect x="-18" y="-32" width="36" height="20" rx="2" fill="#7a242c" stroke="' + GOLD + '" stroke-width="1.2"/>' +
        '<text text-anchor="middle" y="8" font-family="Cinzel, Georgia, serif" font-weight="700" font-size="11" fill="' + GOLD2 + '">SPQR</text>';
      var landX = PAN.x + (i - (nCards - 1) / 2) * 9;
      var landY = PAN.y - 20 - Math.floor(i / 2) * 4;
      var landRot = -22 + i * 8;
      cards.push({
        g: gC, sx: st.x, sy: st.y, srot: st.rot,
        lx: landX, ly: landY, lrot: landRot,
        land: LAND0 + i * LAND_GAP, i: i
      });
    }

    var seal = el('g', { opacity: 0 }, gFx);
    seal.innerHTML =
      '<circle r="32" fill="' + WAX + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<circle r="24" fill="none" stroke="' + GOLD2 + '" stroke-width="1.6"/>' +
      '<text text-anchor="middle" y="8" font-family="Cinzel, Georgia, serif" font-weight="700" font-size="16" fill="' + GOLD2 + '">TAX</text>';

    var cap = el('g', { opacity: 0 }, gFx);
    cap.innerHTML =
      '<rect x="36" y="628" width="420" height="50" rx="6" fill="#1a0a0c" opacity=".86"/>' +
      '<text x="246" y="662" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-weight="700" font-size="22" letter-spacing="2" fill="' + GOLD2 + '">ALL CARDS AT RISK</text>';

    var audio = null;
    function playSound() {
      if (muted) return;
      stopSound();
      audio = document.createElement('audio');
      audio.preload = 'auto';
      var o = document.createElement('source'); o.src = DIR + '../sounds/taxes_you_v3.ogg'; o.type = 'audio/ogg';
      var m = document.createElement('source'); m.src = DIR + '../sounds/taxes_you_v3.mp3'; m.type = 'audio/mpeg';
      audio.appendChild(o); audio.appendChild(m);
      var p = audio.play(); if (p && p.catch) p.catch(function () {});
    }
    function stopSound() {
      if (audio) { try { audio.pause(); audio.currentTime = 0; } catch (e) {} audio = null; }
    }

    var raf = 0, start = 0, playing = false, resolved = false;
    var resolveEnd = function () {};
    var done = new Promise(function (res) { resolveEnd = res; });

    function dipAngle(t) {
      var a = 0;
      for (var i = 0; i < cards.length; i++) {
        var dt = t - cards[i].land;
        if (dt >= 0) {
          a += 0.75; // residual: the pan stays a little lower
          a += 6.2 * Math.exp(-dt / 240);
        }
      }
      return Math.min(a, 14);
    }

    function render(t) {
      t = clamp(t, 0, DUR);
      var zK = easeIO(clamp((t - 400) / 700, 0, 1));
      var sc = lerp(1, 1.38, zK);
      var ox = PAN.x, oy = PAN.y;
      var dx = lerp(0, -8, zK), dy = lerp(0, 18, zK);
      var dip = dipAngle(t);
      gArt.setAttribute('transform',
        'translate(' + PIVOT.x + ',' + PIVOT.y + ') rotate(' + dip.toFixed(2) + ') translate(' + (-PIVOT.x) + ',' + (-PIVOT.y) + ') ' +
        'translate(' + (ox + dx) + ',' + (oy + dy) + ') scale(' + sc.toFixed(4) + ') translate(' + (-ox) + ',' + (-oy) + ')');

      var fxOn = clamp((t - 800) / 250, 0, 1);
      gFx.setAttribute('opacity', fxOn.toFixed(3));

      for (var i = 0; i < cards.length; i++) {
        var c = cards[i];
        var t0 = c.land - FLY;
        var u = clamp((t - t0) / FLY, 0, 1);
        var vis = t >= t0 - 40;
        if (!vis) { c.g.setAttribute('opacity', 0); continue; }
        var k = easeIn(u); // accelerate into the pan
        // slight arc (lift then drop)
        var x = lerp(c.sx, c.lx, easeOut(u));
        var y = lerp(c.sy, c.ly, k) - Math.sin(u * Math.PI) * 90;
        var rot = lerp(c.srot, c.lrot, easeOut(u));
        var scC = lerp(1.55, 0.82, easeOut(u));
        var op = u < 0.08 ? u / 0.08 : 1;
        if (u >= 1) {
          var settle = easeOut(clamp((t - c.land) / 180, 0, 1));
          y = c.ly + settle * 3;
          scC = lerp(0.82, 0.76, settle);
          op = 1;
        }
        c.g.setAttribute('opacity', op.toFixed(3));
        c.g.setAttribute('transform', 'translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ') rotate(' + rot.toFixed(1) + ') scale(' + scC.toFixed(3) + ')');
      }

      var st = clamp((t - 3000) / 280, 0, 1);
      if (st <= 0) seal.setAttribute('opacity', 0);
      else {
        var ssc = lerp(2.4, 1, backOut(st));
        seal.setAttribute('opacity', Math.min(1, st * 4).toFixed(3));
        // stamp onto the painted tax scroll (left of window)
        seal.setAttribute('transform', 'translate(148, 390) scale(' + ssc.toFixed(3) + ')');
      }
      var capK = easeOut(clamp((t - 3300) / 260, 0, 1));
      cap.setAttribute('opacity', capK.toFixed(3));
    }

    function tick(now) {
      if (!playing) return;
      var t = now - start;
      render(t);
      if (t >= DUR) {
        playing = false; raf = 0; render(DUR);
        if (!resolved) { resolved = true; resolveEnd(); }
        return;
      }
      raf = requestAnimationFrame(tick);
    }

    function stop() {
      playing = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      stopSound();
    }
    function destroy() {
      stop();
      try { container.innerHTML = ''; } catch (e) {}
    }
    function seek(ms) {
      stop();
      render(ms);
    }
    function replay() {
      stop();
      resolved = false;
      done = new Promise(function (res) { resolveEnd = res; });
      ctrl.then = function (a, b) { return done.then(a, b); };
      return go();
    }
    function go() {
      render(0);
      start = performance.now();
      playing = true;
      playSound();
      raf = requestAnimationFrame(tick);
      return ctrl;
    }

    var ctrl = done;
    ctrl.duration = DUR;
    ctrl.card = CARD;
    ctrl.play = go;
    ctrl.replay = replay;
    ctrl.seek = function (ms) { seek(ms); return ms; };
    ctrl.stop = stop;
    ctrl.destroy = destroy;
    container._ridStop = stop;

    if (opts.autoplay === false) render(0);
    else go();
    return ctrl;
  }

  root.RIDScenes = root.RIDScenes || {};
  root.RIDScenes[CARD] = { duration: DUR, play: play, window: WIN };
})(typeof window !== 'undefined' ? window : this);
