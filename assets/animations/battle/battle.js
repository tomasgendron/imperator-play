/*! ImperatorBattle — troop-count-configurable battle animation (vanilla JS + inline SVG, no deps).
    Usage: const b = ImperatorBattle.mount(el, {attackers:10, defenders:7, outcome:'attacker'}); b.replay();
    Self-generated art, flat vector in the style of the Imperator card faces. */
(function (root) {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var W = 960, H = 540;
  var INK = '#2b1d14', GOLD = '#d9a53a', GOLD2 = '#f0c75e', CREAM = '#f1e6c8';
  var SCRIPT_BASE = (function () {
    try { var s = document.currentScript && document.currentScript.src; return s ? s.replace(/[^\/]*$/, '') : ''; } catch (e) { return ''; }
  })();

  // ---------- helpers ----------
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeIn(t) { return t * t * (0.4 + 0.6 * t); }
  function easeOut(t) { return 1 - (1 - t) * (1 - t); }
  function easeIO(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function backOut(t) { var c = 1.8; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function mulberry(seed) {
    var a = seed >>> 0;
    return function () { a += 0x6D2B79F5; var t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function html(parent, markup) { var g = el('g', null, parent); g.innerHTML = markup; return g; }
  function dirOf(isA) { return isA ? 1 : -1; }
  function cnt(v) { v = Math.floor(Number(v)); return isFinite(v) && v > 0 ? v : 0; }
  function nEle(v) {
    if (v === true) return 1;
    v = Math.floor(Number(v));
    return isFinite(v) && v > 0 ? (v > 2 ? 2 : v) : 0;
  }
  function dieVal(n) { n = Math.floor(Number(n)); return isFinite(n) && n >= 1 ? (n > 9 ? 9 : n) : 1; }
  function riskLosses(aD, dD) {
    var a = aD.slice().sort(function (x, y) { return y - x; });
    var d = dD.slice().sort(function (x, y) { return y - x; });
    var n = Math.min(a.length, d.length), al = 0, dl = 0;
    for (var i = 0; i < n; i++) { if (a[i] > d[i]) dl++; else al++; }
    return { a: al, d: dl };
  }
  function normalizeRound(r, aLeft, dLeft) {
    r = r && typeof r === 'object' ? r : {};
    var aD = Array.isArray(r.attackerDice) ? r.attackerDice.map(dieVal) : [];
    var dD = Array.isArray(r.defenderDice) ? r.defenderDice.map(dieVal) : [];
    var inferred = riskLosses(aD, dD);
    var aL = r.attackerLosses == null ? (aD.length && dD.length ? inferred.a : 0) : Math.max(0, Math.floor(Number(r.attackerLosses) || 0));
    var dL = r.defenderLosses == null ? (aD.length && dD.length ? inferred.d : 0) : Math.max(0, Math.floor(Number(r.defenderLosses) || 0));
    aL = Math.min(aL, Math.max(0, aLeft)); dL = Math.min(dL, Math.max(0, dLeft));
    return { attackerDice: aD, defenderDice: dD, attackerLosses: aL, defenderLosses: dL };
  }
  function rollN(n, bonus, rnd) {
    var o = [];
    for (var i = 0; i < n; i++) o.push(Math.min(6, 1 + Math.floor(rnd() * 6) + (bonus || 0)));
    return o;
  }
  function inventDice(aN, dN, aLoss, dLoss, rnd) {
    aN = Math.max(aN, 0); dN = Math.max(dN, 0);
    var pairs = Math.min(aN, dN), aD = [], dD = [];
    var aWin = Math.min(dLoss, pairs), dWin = Math.min(aLoss, pairs);
    for (var i = 0; i < pairs; i++) {
      if (i < aWin) { var av = 4 + Math.floor(rnd() * 3); aD.push(av); dD.push(1 + Math.floor(rnd() * Math.min(3, av - 1))); }
      else { var dv = 4 + Math.floor(rnd() * 3); dD.push(dv); aD.push(1 + Math.floor(rnd() * dv)); }
    }
    while (aD.length < aN) aD.push(1 + Math.floor(rnd() * 6));
    while (dD.length < dN) dD.push(1 + Math.floor(rnd() * 6));
    return { a: aD, d: dD };
  }
  function autoRounds(A, D, outcome, aEl, dEl, rnd) {
    var rounds = [], a = A, d = D, r = 0;
    while (a > 0 && d > 0 && r < 8) {
      var odd = (r % 2) === 0;
      var aB = (aEl >= 2 || (aEl >= 1 && odd)) ? 1 : 0;
      var dB = (dEl >= 2 || (dEl >= 1 && odd)) ? 1 : 0;
      var aD = rollN(Math.min(3, a), aB, rnd), dD = rollN(Math.min(2, d), dB, rnd);
      var L = riskLosses(aD, dD);
      L.a = Math.min(L.a, a); L.d = Math.min(L.d, d);
      rounds.push({ attackerDice: aD, defenderDice: dD, attackerLosses: L.a, defenderLosses: L.d });
      a -= L.a; d -= L.d; r++;
    }
    if (outcome === 'attacker' && d > 0) rounds.push({ attackerDice: [6, 6, 6], defenderDice: [1, 1], attackerLosses: 0, defenderLosses: d });
    if (outcome === 'defender' && a > 0) rounds.push({ attackerDice: [1, 1, 1], defenderDice: [6, 6], attackerLosses: a, defenderLosses: 0 });
    return rounds;
  }
  function splitTotals(A, D, aTot, dTot, aEl, dEl, rnd) {
    aTot = Math.min(Math.max(0, Math.floor(Number(aTot) || 0)), A);
    dTot = Math.min(Math.max(0, Math.floor(Number(dTot) || 0)), D);
    var rounds = [], aL = aTot, dL = dTot, a = A, d = D;
    while ((aL > 0 || dL > 0) && a > 0 && d > 0 && rounds.length < 8) {
      var al = Math.min(2, aL, a), dl = Math.min(2, dL, d);
      if (al === 0 && dl === 0) break;
      var aN = Math.min(3, a), dN = Math.min(2, d);
      var inv = inventDice(aN, dN, al, dl, rnd);
      rounds.push({ attackerDice: inv.a, defenderDice: inv.d, attackerLosses: al, defenderLosses: dl });
      aL -= al; dL -= dl; a -= al; d -= dl;
    }
    return rounds;
  }
  function dieFace(n, color) {
    var o = 'stroke="' + INK + '" stroke-width="2.1" stroke-linejoin="round"';
    var s = '<rect x="-22" y="-22" width="44" height="44" rx="8" fill="' + color + '" ' + o + '/>';
    s += '<rect x="-17.5" y="-17.5" width="35" height="35" rx="5" fill="#f7eed6" stroke="' + GOLD + '" stroke-width="1.6"/>';
    var pts = { 1: [[0, 0]], 2: [[-8, -8], [8, 8]], 3: [[-8, -8], [0, 0], [8, 8]], 4: [[-8, -8], [8, -8], [-8, 8], [8, 8]], 5: [[-8, -8], [8, -8], [0, 0], [-8, 8], [8, 8]], 6: [[-8, -10], [8, -10], [-8, 0], [8, 0], [-8, 10], [8, 10]] };
    var pip = pts[n >= 6 ? 6 : n] || pts[1];
    for (var i = 0; i < pip.length; i++) s += '<circle cx="' + pip[i][0] + '" cy="' + pip[i][1] + '" r="3.2" fill="' + INK + '"/>';
    if (n > 6) s += '<g transform="translate(18,-20)"><circle r="8" fill="' + GOLD + '" ' + o + '/><text text-anchor="middle" y="4" font-size="11" font-family="Cinzel,Georgia,serif" font-weight="700" fill="' + INK + '">+' + (n - 6) + '</text></g>';
    return s;
  }


  // ---------- sound (HTMLAudio so it also works from file://) ----------
  var muted = true, sfxByBase = {};
  function Sfx(base) {
    this.base = base; this.a = {};
    var probe = document.createElement('audio');
    var ext = probe.canPlayType && probe.canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
    var self = this;
    ['march', 'charge', 'clash', 'trumpet', 'dice'].forEach(function (n) {
      var a = new Audio(base + n + '.' + ext); a.preload = 'auto'; if (n === 'march') a.loop = true; self.a[n] = a;
    });
  }
  Sfx.prototype.play = function (n) {
    if (muted) return; var a = this.a[n]; if (!a) return;
    try { a.currentTime = 0; var p = a.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  };
  Sfx.prototype.stop = function (n) {
    var self = this; (n ? [n] : Object.keys(this.a)).forEach(function (k) { try { self.a[k].pause(); self.a[k].currentTime = 0; } catch (e) {} });
  };
  function getSfx(base) { return sfxByBase[base] || (sfxByBase[base] = new Sfx(base)); }

  // ---------- legionary figure (faces +x, feet at 0,0) ----------
  function figMarkup(c) {
    var o = 'stroke="' + INK + '" stroke-width="1.4" stroke-linejoin="round"';
    return '' +
      '<ellipse class="sh" cx="3" cy="0" rx="18" ry="4" fill="#4a3216" opacity=".28"/>' +
      '<g class="bd">' +
      '<g class="lb" transform="translate(-2,-27)"><rect x="-3.5" y="0" width="7" height="27" rx="2.5" fill="#b9794a" ' + o + '/><path d="M-3.5,23 h10.5 a2.2 2.2 0 0 1 0,4.4 h-10.5z" fill="#6b4526" ' + o + '/></g>' +
      '<g class="cp"><path d="M-6,-55 Q-20,-42 -18,-22 L-2,-28 L2,-52Z" fill="' + c + '" ' + o + '/><path d="M-6,-55 Q-20,-42 -18,-22 L-10,-25 Q-10,-42 -3,-54Z" fill="#000" opacity=".2"/></g>' +
      '<g class="lf" transform="translate(3,-27)"><rect x="-3.5" y="0" width="7" height="27" rx="2.5" fill="#d9a066" ' + o + '/><path d="M-3.5,23 h10.5 a2.2 2.2 0 0 1 0,4.4 h-10.5z" fill="#7a5130" ' + o + '/></g>' +
      '<path d="M-9,-35 L9,-35 L12,-22 L-12,-22Z" fill="' + c + '" ' + o + '/><path d="M-4,-35 L-5,-22 M1,-35 L1,-22 M6,-35 L7,-22" stroke="#000" stroke-opacity=".25" stroke-width="1.2"/>' +
      '<path d="M-9,-22 L12,-22" stroke="' + GOLD + '" stroke-width="2"/>' +
      '<path d="M-8,-57 L8,-57 L9.5,-34 L-9.5,-34Z" fill="#566b7c" ' + o + '/>' +
      '<path d="M-8.5,-51 L8.8,-51 M-9,-45 L9,-45 M-9.3,-39 L9.3,-39" stroke="' + GOLD + '" stroke-width="1.8"/>' +
      '<ellipse cx="0" cy="-56" rx="9" ry="3.4" fill="' + GOLD + '" ' + o + '/>' +
      '<circle cx="0" cy="-46" r="2.2" fill="' + GOLD2 + '" stroke="' + INK + '" stroke-width="1"/>' +
      '<circle class="hd" cx="1" cy="-63" r="6.6" fill="#e0a56d" ' + o + '/>' +
      '<circle cx="4.4" cy="-63.5" r="1.1" fill="' + INK + '"/><path d="M3.2,-59.6 q2,1.2 4,0" stroke="' + INK + '" stroke-width="1.1" fill="none"/>' +
      '<path d="M-7,-64 C-7.5,-74 8.5,-74 8.6,-64 L8.6,-62 L-7,-62Z" fill="' + GOLD + '" ' + o + '/>' +
      '<path d="M1,-63 L8.6,-63 L7,-55.5 L1.5,-57Z" fill="' + GOLD2 + '" ' + o + '/>' +
      '<path d="M-10,-68 Q-2,-90 12,-69 Q6,-73 1,-72.5 Q-4,-73 -10,-68Z" fill="' + c + '" ' + o + '/>' +
      '<path d="M-10,-68 Q-2,-90 12,-69 Q6,-73 1,-72.5 Q-4,-73 -10,-68Z" fill="#fff" opacity=".12"/>' +
      '<g class="sd" transform="translate(7,-40)"><path d="M0,-19 Q7,-22 14,-19 L14,19 Q7,22 0,19Z" fill="' + c + '" ' + o + '/>' +
      '<path d="M2.4,-16.5 L11.6,-16.5 L11.6,16.5 L2.4,16.5Z" fill="none" stroke="' + GOLD + '" stroke-width="1.6" rx="3"/>' +
      '<circle cx="7" cy="0" r="3.6" fill="' + GOLD2 + '" ' + o + '/><path d="M7,-15 L7,-6 M7,6 L7,15" stroke="' + GOLD + '" stroke-width="1.6"/></g>' +
      '<g class="sw" transform="translate(5,-50)"><rect x="0" y="-2.6" width="10" height="5.2" rx="2.6" fill="#e0a56d" ' + o + '/>' +
      '<path d="M12,-1.9 L32,-1.1 L36,0 L32,1.1 L12,1.9Z" fill="#dfe2e6" ' + o + '/><rect x="9.5" y="-4.2" width="3.4" height="8.4" rx="1" fill="' + GOLD + '" ' + o + '/></g>' +
      '</g>';
  }


  // ---------- war elephant (faces +x, feet at 0,0); c tints cloth, headplate, crest ----------
  function eleMarkup(c) {
    var o = 'stroke="' + INK + '" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"';
    var g = '#8a8a8a', gd = '#6a6a6a', gl = '#b3b3b3', iv = '#f0e2c0', ivd = '#d4c49a';
    var wd = '#8a5a32', wdd = '#6a4020';
    return '' +
      '<ellipse class="sh" cx="10" cy="0" rx="54" ry="8" fill="#4a3216" opacity=".33"/>' +
      '<g class="bd">' +
      '<path class="tl" d="M-52,-40 Q-68,-22 -64,-8" fill="none" stroke="' + gd + '" stroke-width="4.5"/>' +
      '<g class="legBL" transform="translate(-30,-30)"><path d="M-7,0 Q-9,22 -5,30 L5,30 Q8,20 7,0Z" fill="' + gd + '" ' + o + '/><ellipse cx="1" cy="30" rx="9" ry="3.4" fill="' + gd + '" ' + o + '/></g>' +
      '<g class="legBR" transform="translate(-12,-30)"><path d="M-7,0 Q-9,22 -5,30 L5,30 Q8,20 7,0Z" fill="' + g + '" ' + o + '/><ellipse cx="1" cy="30" rx="9" ry="3.4" fill="' + g + '" ' + o + '/></g>' +
      '<ellipse cx="-6" cy="-44" rx="50" ry="34" fill="' + g + '" ' + o + '/>' +
      '<ellipse cx="-4" cy="-38" rx="36" ry="22" fill="' + gl + '" opacity=".22"/>' +
      '<g class="legFL" transform="translate(16,-30)"><path d="M-8,0 Q-10,22 -5,30 L6,30 Q9,20 8,0Z" fill="' + gd + '" ' + o + '/><ellipse cx="1.5" cy="30" rx="9.5" ry="3.4" fill="' + gd + '" ' + o + '/></g>' +
      '<g class="legFR" transform="translate(34,-30)"><path d="M-8,0 Q-10,22 -5,30 L6,30 Q9,20 8,0Z" fill="' + g + '" ' + o + '/><ellipse cx="1.5" cy="30" rx="9.5" ry="3.4" fill="' + g + '" ' + o + '/></g>' +
      '<path d="M-30,-62 Q-4,-76 32,-54 L34,-28 Q-4,-38 -32,-28Z" fill="' + c + '" ' + o + '/>' +
      '<path d="M-30,-62 Q-4,-76 32,-54 L32,-47 Q-4,-68 -30,-55Z" fill="' + GOLD + '"/>' +
      '<path d="M-28,-30 Q-4,-38 32,-30" fill="none" stroke="' + GOLD2 + '" stroke-width="2.2"/>' +
      '<g stroke="' + GOLD + '" stroke-width="1.7" fill="none"><path d="M-24,-29 l-1,8 M-14,-31 l0,8 M-4,-32 l0,8 M6,-32 l0,8 M16,-31 l1,8 M26,-30 l1,7"/></g>' +
      '<circle cx="0" cy="-50" r="5.4" fill="' + GOLD2 + '" ' + o + '/>' +
      '<g class="hdh" transform="translate(-8,-72)">' +
      '<rect x="-20" y="-20" width="40" height="28" rx="2" fill="' + wd + '" ' + o + '/>' +
      '<rect x="-20" y="-8" width="40" height="5" fill="' + wdd + '"/>' +
      '<rect x="-20" y="-20" width="6" height="28" fill="' + wdd + '" ' + o + '/>' +
      '<rect x="14" y="-20" width="6" height="28" fill="' + wdd + '" ' + o + '/>' +
      '<rect x="-22" y="-25" width="44" height="7" rx="1.2" fill="' + wd + '" ' + o + '/>' +
      '<circle cx="0" cy="-36" r="6.2" fill="#e0a56d" ' + o + '/>' +
      '<path d="M-7,-37 C-7,-48 7,-48 7,-37 L7,-34 L-7,-34Z" fill="' + GOLD + '" ' + o + '/>' +
      '<path d="M-2,-44 Q5,-60 14,-40" fill="' + c + '" ' + o + '/>' +
      '<rect x="-8" y="-30" width="16" height="16" rx="2" fill="#566b7c" ' + o + '/>' +
      '<path d="M-8,-24 L8,-24" stroke="' + GOLD + '" stroke-width="1.7"/>' +
      '<rect x="8" y="-58" width="2.5" height="36" fill="#7a5a32" ' + o + '/>' +
      '<path d="M9.2,-64 L13.5,-54 L5,-54Z" fill="#dfe2e6" ' + o + '/>' +
      '</g>' +
      '<path class="ear" d="M6,-66 Q-20,-84 -26,-50 Q-18,-38 12,-50Z" fill="' + gd + '" ' + o + '/>' +
      '<path d="M6,-62 Q-12,-74 -16,-52 Q-8,-44 10,-52Z" fill="#c4a090" opacity=".45"/>' +
      '<ellipse cx="44" cy="-54" rx="23" ry="21" fill="' + g + '" ' + o + '/>' +
      '<path d="M28,-70 Q44,-82 62,-66 Q58,-52 44,-50 Q30,-54 28,-70Z" fill="' + c + '" ' + o + '/>' +
      '<path d="M30,-68 Q44,-76 58,-64" fill="none" stroke="' + GOLD + '" stroke-width="2.6"/>' +
      '<path d="M32,-58 Q44,-54 56,-60" fill="none" stroke="' + GOLD + '" stroke-width="1.8"/>' +
      '<circle cx="44" cy="-62" r="4.6" fill="' + GOLD2 + '" ' + o + '/>' +
      '<circle cx="44" cy="-62" r="1.6" fill="' + c + '"/>' +
      '<ellipse cx="52" cy="-56" rx="3.4" ry="2.8" fill="#f5f0e4" ' + o + '/>' +
      '<circle cx="53.2" cy="-56" r="1.45" fill="' + INK + '"/>' +
      '<path d="M52,-42 Q66,-34 78,-24 Q68,-30 54,-38Z" fill="' + iv + '" ' + o + '/>' +
      '<path d="M48,-40 Q58,-28 66,-16 Q56,-24 48,-36Z" fill="' + ivd + '" ' + o + '/>' +
      '<g class="tr" transform="translate(60,-44)">' +
      '<path d="M0,0 Q10,10 7,24 Q3,38 12,50 Q16,54 9,56 Q-4,40 2,26 Q5,12 0,2Z" fill="' + g + '" ' + o + '/>' +
      '<path d="M4,20 Q8,22 6,28 M3,34 Q8,38 7,44" fill="none" stroke="' + gd + '" stroke-width="1.3"/>' +
      '</g>' +
      '</g>';
  }

  // ---------- static scene ----------
  function sceneMarkup() {
    var s = '';
    s += '<defs><linearGradient id="IBsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d996"/><stop offset=".6" stop-color="#f8e6b8"/><stop offset="1" stop-color="#fbeed0"/></linearGradient>' +
      '<linearGradient id="IBgnd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8c680"/><stop offset="1" stop-color="#cf9f58"/></linearGradient>' +
      '<radialGradient id="IBsun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6d6" stop-opacity=".95"/><stop offset="1" stop-color="#fff6d6" stop-opacity="0"/></radialGradient></defs>';
    s += '<rect x="0" y="0" width="960" height="540" fill="url(#IBsky)"/>';
    s += '<circle cx="480" cy="270" r="230" fill="url(#IBsun)"/>';
    // clouds
    var cl = function (x, y, k, op) {
      return '<g transform="translate(' + x + ',' + y + ') scale(' + k + ')" opacity="' + op + '" fill="#f9eed0" stroke="#e2c88e" stroke-width="2">' +
        '<path d="M-90,20 Q-100,-6 -66,-8 Q-62,-36 -30,-30 Q-8,-52 22,-30 Q56,-40 62,-8 Q96,-6 90,20Z"/></g>';
    };
    s += cl(170, 150, 1.1, .9) + cl(760, 120, .9, .8) + cl(560, 200, .6, .7) + cl(330, 230, .55, .6);
    // distant hills + acropolis
    s += '<path d="M0,300 Q120,250 260,285 Q330,298 400,300Z" fill="#d6b27a"/>';
    s += '<path d="M520,300 Q600,262 680,258 Q740,238 800,255 Q880,248 960,280 L960,300Z" fill="#c79d62"/>';
    s += '<g transform="translate(790,200)" fill="#ecd9a8" stroke="#a98250" stroke-width="1.5">' +
      '<path d="M-60,52 L60,52 L60,48 L-60,48Z"/><path d="M-52,48 L52,48 L0,26Z" fill="#e4cd98"/>';
    for (var i = -4; i <= 4; i++) s += '<rect x="' + (i * 12 - 2.5) + '" y="26" width="5" height="22"/>';
    s += '<rect x="-40" y="14" width="80" height="6" transform="translate(0,6)"/></g>';
    // distant spear silhouettes
    var sil = function (x, k) {
      return '<g transform="translate(' + x + ',302) scale(' + k + ')" fill="#8a6a45" opacity=".5"><rect x="-1" y="-62" width="2" height="62"/><path d="M0,-72 L3,-62 L-3,-62Z"/><ellipse cx="0" cy="-30" rx="6" ry="16"/><circle cx="0" cy="-48" r="5"/></g>';
    };
    for (var x = 30; x < 190; x += 26) s += sil(x, .6 + ((x * 7) % 5) / 25);
    for (var x2 = 880; x2 < 950; x2 += 24) s += sil(x2, .6 + ((x2 * 3) % 5) / 25);
    // ground
    s += '<rect x="0" y="296" width="960" height="250" fill="url(#IBgnd)"/>';
    s += '<path d="M0,296 Q240,288 480,296 T960,296" stroke="#bf9250" stroke-width="2" fill="none"/>';
    s += '<g stroke="#c39654" stroke-width="2" stroke-linecap="round" opacity=".55"><path d="M60,340 h70 M300,330 h90 M600,338 h110 M820,332 h80 M40,500 h120 M400,512 h140 M740,505 h120 M200,470 h60 M690,470 h70"/></g>';
    s += '<g fill="#b78b4d" opacity=".6"><ellipse cx="120" cy="360" rx="9" ry="4"/><ellipse cx="860" cy="378" rx="10" ry="4"/><ellipse cx="500" cy="500" rx="8" ry="3"/><ellipse cx="240" cy="496" rx="9" ry="3.5"/></g>';
    return s;
  }

  // ---------- mount ----------
  function mount(host, userOpts) {
    if (typeof host === 'string') host = document.querySelector(host);
    var inst = new Battle(host, userOpts || {});
    return inst;
  }

  function Battle(host, opts) {
    this.host = host;
    this.opts = {};
    this._playing = false; this._raf = 0; this._t = 0; this._lastT = 0; this._cbEnd = null;
    this.configure(opts, true);
    if (this.opts.autoplay !== false) this.play();
    else this.seek(0);
  }

  var DEFAULTS = {
    attackers: 10, defenders: 7, attackerColor: '#a3201f', defenderColor: '#2f5f86', outcome: null,
    duration: 7000, cap: 20, autoplay: true, seed: null, sound: true, soundBase: null,
    elephants: 0, attackerElephants: null, defenderElephants: 0,
    rounds: undefined, attackerLosses: null, defenderLosses: null, live: false,
    attackerLabel: 'ATTACKERS', defenderLabel: 'DEFENDERS', onEnd: null
  };

  Battle.prototype.configure = function (o, fresh) {
    var cur = fresh ? JSON.parse(JSON.stringify(DEFAULTS)) : this.opts;
    for (var k in o) cur[k] = o[k];
    if (fresh) cur.onEnd = o.onEnd || null; else if (o.onEnd !== undefined) cur.onEnd = o.onEnd;
    this.opts = cur;
    this._build();
  };

  Battle.prototype._build = function () {
    var o = this.opts, self = this;
    this.stop();
    var A = cnt(o.attackers), D = cnt(o.defenders), cap = Math.max(1, cnt(o.cap) || 20);
    this.A = A; this.D = D;
    var aEl = nEle(o.attackerElephants != null ? o.attackerElephants : o.elephants);
    var dEl = nEle(o.defenderElephants);
    if (A === 0) aEl = 0;
    if (D === 0) dEl = 0;
    this.aEl = aEl; this.dEl = dEl; this.hasEle = !!(aEl || dEl);
    var dA = Math.min(A, cap), dD = Math.min(D, cap);
    var dur = Math.max(1500, Number(o.duration) || 7000); this.dur = dur;
    this.fight = A > 0 && D > 0;
    this.useRounds = (o.rounds !== false) && this.fight;
    this._rnd = mulberry(o.seed != null ? o.seed : (A * 7919 + D * 104729 + 17));
    var rnd = this._rnd;
    // outcome (canned default; rounds mode overwrites from remaining troops)
    var out = o.outcome === 'attacker' || o.outcome === 'defender' ? o.outcome : null;
    if (A === 0 && D === 0) out = null;
    else if (A === 0) out = 'defender';
    else if (D === 0) out = 'attacker';
    else if (!out && !this.useRounds) out = A > D ? 'attacker' : 'defender';
    this.out = out;
    var winN = out === 'attacker' ? A : D, loseN = out === 'attacker' ? D : A;
    var winCas = out ? clamp(Math.floor(loseN * 0.6), 0, Math.max(0, winN - 1)) : 0;
    if (A === 0 || D === 0) winCas = 0;
    this.casReal = { attacker: out === 'attacker' ? winCas : (A && D ? A : 0), defender: out === 'defender' ? winCas : (A && D ? D : 0) };
    if (this.useRounds) this.casReal = { attacker: 0, defender: 0 };
    this.T = { line: .14 * dur, ch0: .25 * dur, clash: .46 * dur, melEnd: .78 * dur, end: .8 * dur };
    this.rounds = []; this.remain = { a: A, d: D };

    // DOM
    var host = this.host; host.innerHTML = '';
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Imperator battle: ' + A + ' attackers vs ' + D + ' defenders' + (this.hasEle ? ' with elephants' : ''), style: 'display:block;width:100%;height:auto;border-radius:14px;' });
    this.svg = svg;
    el('clipPath', { id: 'IBclip' }, svg).innerHTML = '<rect x="10" y="10" width="940" height="520" rx="8"/>';
    var frame0 = el('rect', { x: 0, y: 0, width: W, height: H, rx: 14, fill: '#1f1c19' }, svg);
    var clipG = el('g', { 'clip-path': 'url(#IBclip)' }, svg);
    this.shake = el('g', null, clipG);
    html(this.shake, sceneMarkup());
    this.gBack = el('g', null, this.shake);
    this.gFigs = el('g', null, this.shake);
    this.gFront = el('g', null, this.shake);
    this.gEles = el('g', null, this.shake);
    this.gFx = el('g', null, this.shake);
    this.gUi = el('g', null, clipG);
    el('rect', { x: 6, y: 6, width: 948, height: 528, rx: 11, fill: 'none', stroke: GOLD, 'stroke-width': 3 }, svg);
    el('rect', { x: 2, y: 2, width: 956, height: 536, rx: 13, fill: 'none', stroke: '#14110e', 'stroke-width': 4 }, svg);
    host.appendChild(svg);

    // figures
    this.figs = [];
    function layout(n, team) {
      if (!n) return;
      var L = Math.min(5, n), cols = Math.ceil(n / L), idx = 0;
      for (var c = 0; c < cols; c++) {
        var m = Math.min(L, n - c * L);
        for (var r = 0; r < m; r++) {
          var f = {
            team: team, col: c, cols: cols, m: m, row: r, n: idx++,
            lane: (r - (m - 1) / 2) * 31 + (c % 2 ? 6 : -6) * (m < L ? 0 : 1),
            jx: (rnd() - .5) * 9, jy: (rnd() - .5) * 5, ph: rnd() * 6.28, stag: rnd(), td: Infinity
          };
          self.figs.push(f);
        }
      }
    }
    layout(dA, 'a'); layout(dD, 'd');
    // casualties among drawn figures (canned path only; rounds assign later)
    this.cas = { a: 0, d: 0 };
    if (!this.useRounds) {
      ['a', 'd'].forEach(function (team) {
        var list = self.figs.filter(function (f) { return f.team === team; });
        var tot = team === 'a' ? A : D, drawn = list.length;
        var real = self.casReal[team === 'a' ? 'attacker' : 'defender'];
        var k = tot ? Math.round(real * drawn / tot) : 0;
        if (real >= tot) k = drawn; else k = Math.min(k, drawn - 1);
        list.sort(function (p, q) { return (p.col + rnd() * 1.6) - (q.col + rnd() * 1.6); });
        var span = (self.T.melEnd - self.T.clash - .05 * dur);
        for (var i = 0; i < k; i++) {
          var f = list[i]; f.td = self.T.clash + .05 * dur + (0.25 * (f.col / Math.max(1, f.cols)) + .75 * rnd()) * span;
        }
        self.cas[team] = k; list.forEach(function (f) { f.dead = f.td < Infinity; });
      });
    }
    // build SVG for figures, depth-sorted by lane
    this.figs.forEach(function (f) { f.y0 = 408 + f.lane; });
    this.figs.sort(function (p, q) { return p.y0 - q.y0 || p.n - q.n; });
    this.figs.forEach(function (f) {
      var g = el('g', null, self.gFigs);
      g.innerHTML = figMarkup(f.team === 'a' ? o.attackerColor : o.defenderColor);
      f.g = g; f.bd = g.querySelector('.bd'); f.lb = g.querySelector('.lb'); f.lf = g.querySelector('.lf');
      f.sw = g.querySelector('.sw'); f.cp = g.querySelector('.cp'); f.sh = g.querySelector('.sh');
    });

    // war elephants + toss victims
    this.eles = [];
    function addEle(team, idx, n) {
      var isA = team === 'a';
      var lanes = n === 1 ? [44] : (isA ? [18, 52] : [52, 18]);
      var e = {
        team: team, idx: idx, n: n, ph: rnd() * 6.28, stag: .15 * idx + rnd() * .08,
        y0: 408 + lanes[idx],
        lined: isA ? 210 - idx * 74 : 760 + idx * 74,
        far: isA ? (self.fight ? 418 + idx * 16 : 575) : (self.fight ? 548 - idx * 16 : 760 + idx * 74)
      };
      var g = el('g', null, self.gEles || self.gFigs);
      g.innerHTML = eleMarkup(isA ? o.attackerColor : o.defenderColor);
      e.g = g; e.bd = g.querySelector('.bd'); e.sh = g.querySelector('.sh');
      e.legFL = g.querySelector('.legFL'); e.legFR = g.querySelector('.legFR');
      e.legBL = g.querySelector('.legBL'); e.legBR = g.querySelector('.legBR');
      e.tr = g.querySelector('.tr'); e.ear = g.querySelector('.ear'); e.tl = g.querySelector('.tl');
      self.eles.push(e);
    }
    for (var ei = 0; ei < aEl; ei++) addEle('a', ei, aEl);
    for (var ej = 0; ej < dEl; ej++) addEle('d', ej, dEl);
    function markToss(enemy, nFrom) {
      if (!nFrom || !self.fight) return;
      var want = nFrom >= 2 ? 3 : 2;
      var list = self.figs.filter(function (f) { return f.team === enemy; });
      var keep = (self.out === (enemy === 'a' ? 'attacker' : 'defender')) ? 1 : 0;
      list.sort(function (p, q) { return p.col - q.col || q.y0 - p.y0; });
      var picked = 0, liveLeft = list.filter(function (f) { return !f.dead; }).length;
      function stamp(f) {
        f.tossed = true; f.dead = true;
        f.td = self.T.clash + picked * 80;
        f.tossX0 = (f.team === 'a' ? 458 - f.col * 40 : 502 + f.col * 40) + f.jx;
        f.tossY0 = f.y0; f.tossDir = f.team === 'a' ? -1 : 1;
        f.tossDist = 110 + rnd() * 70; f.tossH = 140 + rnd() * 50;
        f.tossSpin = (rnd() > .5 ? 1 : -1) * (300 + rnd() * 220);
        f.tossDur = 1150 + rnd() * 250;
        picked++;
      }
      list.forEach(function (f) { if (picked < want && f.dead && !f.tossed) stamp(f); });
      list.forEach(function (f) {
        if (picked >= want || f.dead) return;
        if (liveLeft - 1 < keep) return;
        stamp(f); liveLeft--; self.cas[enemy]++;
        var key = enemy === 'a' ? 'attacker' : 'defender';
        if (self.casReal[key] < (enemy === 'a' ? A : D) - keep) self.casReal[key]++;
      });
    }
    if (!this.useRounds) { markToss('d', aEl); markToss('a', dEl); }
    else this._setupRounds();
    // depth-sort soldiers; elephants live in gEles (in front of dust). Tossed figures go to gFx for the arc.
    self.figs.sort(function (p, q) { return p.y0 - q.y0; }).forEach(function (u) { self.gFigs.appendChild(u.g); });
    self.eles.sort(function (p, q) { return p.y0 - q.y0; }).forEach(function (u) { (self.gEles || self.gFigs).appendChild(u.g); });

    // dust puffs
    this.puffs = [];
    function addPuff(layer, x, y, tb, life, r0, r1, rise) {
      var g = el('g', { opacity: 0 }, layer === 0 ? self.gBack : self.gFront);
      g.innerHTML = '<g fill="#f6e8c4" stroke="#d3b27a" stroke-width="2.5"><circle cx="-.7" cy=".3" r=".75"/><circle cx=".6" cy="-.2" r=".8"/><circle cx="0" cy="-.7" r=".6"/><circle cx="-.1" cy=".1" r=".7" stroke="none"/></g>';
      g.firstChild.setAttribute('stroke-width', 2.5 / r1);
      self.puffs.push({ g: g, x: x, y: y, tb: tb, life: life, r0: r0, r1: r1, rise: rise });
    }
    var T = this.T;
    if (A) for (var i = 0; i < 12; i++) addPuff(i % 2, lerp(200, 440, rnd()), 380 + rnd() * 80, T.ch0 + rnd() * (T.clash - T.ch0), 1100 + rnd() * 500, 8, 26 + rnd() * 14, 14);
    if (D && A) for (var i2 = 0; i2 < 5; i2++) addPuff(i2 % 2, lerp(520, 700, rnd()), 380 + rnd() * 80, T.ch0 + .06 * dur + rnd() * (T.clash - T.ch0), 1000, 8, 22 + rnd() * 10, 12);
    if (this.fight) for (var i3 = 0; i3 < 16; i3++) addPuff(0, 500 + (rnd() - .5) * 130, 400 + rnd() * 70, T.clash + rnd() * 400, 1000 + rnd() * 400, 12, 28 + rnd() * 14, 22 + rnd() * 16);
    if (this.useRounds) this.rounds.forEach(function (rr, ri) {
      if (ri === 0) return;
      for (var i3b = 0; i3b < 10; i3b++) addPuff(0, 500 + (rnd() - .5) * 130, 400 + rnd() * 70, rr.tClash + rnd() * 400, 1000 + rnd() * 400, 12, 28 + rnd() * 12, 20);
    });
    if (!this.fight && A) for (var i4 = 0; i4 < 8; i4++) addPuff(i4 % 2, lerp(300, 560, rnd()), 390 + rnd() * 70, T.ch0 + rnd() * (T.end - T.ch0) * .6, 1200, 8, 30, 16);
    this.eles.forEach(function (e) {
      var footX = e.far + (e.team === 'a' ? -8 : 8);
      for (var k = 0; k < 6; k++) addPuff(0, lerp(e.lined, e.far, .15 + k / 9) + (rnd() - .5) * 22, e.y0 + 4 + (rnd() - .5) * 8, T.ch0 + k * (T.clash - T.ch0) / 9, 800 + rnd() * 300, 10, 22 + rnd() * 8, 10);
      for (var k2 = 0; k2 < 5; k2++) addPuff(0, footX + (rnd() - .5) * 36 + (e.team === 'a' ? -22 : 22), e.y0 + 6 + (rnd() - .5) * 8, T.clash + rnd() * 160, 900 + rnd() * 300, 12, 26 + rnd() * 10, 14);
    });
    this.stomps = [];
    this.eles.forEach(function (e) {
      var tbs = self.useRounds && self.rounds.length ? self.rounds.map(function (rr) { return rr.tClash; }) : [T.clash];
      tbs.forEach(function (tb) {
        var rg = el('ellipse', { cx: 0, cy: 0, rx: 28, ry: 9, fill: 'none', stroke: '#c9a066', 'stroke-width': 7, opacity: 0 }, self.gFront);
        self.stomps.push({ g: rg, x: e.far + (e.team === 'a' ? 24 : -24), y: e.y0, tb: tb });
      });
    });

    // sparks & stars & burst
    this.sparks = [];
    if (this.fight) {
      var ns = clamp(10 + 4 * Math.min(dA, dD), 14, 64);
      var clashTimes = this.useRounds && this.rounds.length ? this.rounds.map(function (rr) { return rr.tClash; }) : [T.clash];
      clashTimes.forEach(function (ct) {
        for (var j = 0; j < ns; j++) {
          var ln = el('line', { stroke: j % 3 ? GOLD2 : '#fffbe6', 'stroke-width': 2.6, 'stroke-linecap': 'round', opacity: 0 }, self.gFx);
          var ang = -Math.PI / 2 + (rnd() - .5) * 3.4;
          self.sparks.push({ ln: ln, tb: ct + Math.pow(rnd(), 1.3) * 350, x: 480 + (rnd() - .5) * (60 + 8 * Math.min(dA, dD)), y: 345 + rnd() * 90, dx: Math.cos(ang), dy: Math.sin(ang), sp: 50 + rnd() * 90, life: 380 + rnd() * 250 });
        }
      });
      this.stars = [];
      clashTimes.forEach(function (ct) {
        for (var q = 0; q < clamp(Math.min(dA, dD), 2, 9); q++) {
          var st = el('path', { d: 'M0,-12 L2.6,-2.6 L12,0 L2.6,2.6 L0,12 L-2.6,2.6 L-12,0 L-2.6,-2.6Z', fill: '#fffbe6', stroke: GOLD, 'stroke-width': 1.5, opacity: 0 }, self.gFx);
          self.stars.push({ p: st, tb: ct + rnd() * 350, x: 480 + (rnd() - .5) * 90, y: 340 + rnd() * 80, k: .7 + rnd() * .9 });
        }
      });
      var pts = []; for (var b = 0; b < 28; b++) { var r = b % 2 ? 50 : 100; pts.push((Math.cos(b / 28 * 6.2832) * r).toFixed(1) + ',' + (Math.sin(b / 28 * 6.2832) * r * .8).toFixed(1)); }
      this.burst = el('polygon', { points: pts.join(' '), fill: GOLD2, stroke: '#b87d1b', 'stroke-width': 4, opacity: 0 }, this.gBack);
    }

    this.figs.forEach(function (f) { if (f.tossed) self.gFx.appendChild(f.g); });

    // UI: plaque, badges, pop text, ribbon
    var u = this.gUi;
    html(u, '<rect x="300" y="22" width="360" height="60" rx="10" fill="#4a4743" stroke="' + GOLD + '" stroke-width="3"/>');
    this.title = el('text', { x: 480, y: 54, 'text-anchor': 'middle', 'font-family': 'Cinzel, "Trajan Pro", Georgia, serif', 'font-weight': 700, 'font-size': 30, fill: CREAM, 'letter-spacing': 2 }, u); this.title.textContent = 'BATTLE';
    this.sub = el('text', { x: 480, y: 73, 'text-anchor': 'middle', 'font-family': 'Cinzel, Georgia, serif', 'font-size': 14, 'font-weight': 700, fill: GOLD, 'letter-spacing': 2 }, u);
    function badge(x, label, color, anchor) {
      var g = el('g', null, u);
      g.innerHTML = '<rect x="' + x + '" y="22" width="190" height="60" rx="10" fill="' + CREAM + '" stroke="' + GOLD + '" stroke-width="3"/>' +
        '<rect x="' + (x + 8) + '" y="30" width="8" height="44" rx="3" fill="' + color + '" stroke="' + INK + '" stroke-width="1.2"/>';
      var l = el('text', { x: x + 26, y: 44, 'font-family': 'Cinzel, Georgia, serif', 'font-weight': 700, 'font-size': 13, fill: '#6b4a1e', 'letter-spacing': 1.5 }, g); l.textContent = label;
      var n = el('text', { x: x + 26, y: 72, 'font-family': 'Cinzel, Georgia, serif', 'font-weight': 700, 'font-size': 30, fill: INK }, g);
      return n;
    }
    this.nA = badge(40, o.attackerLabel, o.attackerColor);
    this.nD = badge(730, o.defenderLabel, o.defenderColor);
    this.pop = el('text', { x: 480, y: 215, 'text-anchor': 'middle', 'font-family': 'Cinzel, Georgia, serif', 'font-weight': 900, 'font-size': 76, fill: '#fff4cf', stroke: INK, 'stroke-width': 9, 'paint-order': 'stroke', 'stroke-linejoin': 'round', opacity: 0 }, u);
    var col = out === 'attacker' ? o.attackerColor : out === 'defender' ? o.defenderColor : '#4a4743';
    this.ribbon = el('g', { opacity: 0 }, u);
    this.ribbon.innerHTML = '<path d="M-250,-34 L250,-34 L284,0 L250,34 L-250,34 L-284,0Z" fill="' + col + '" stroke="' + GOLD + '" stroke-width="4"/><path d="M-250,-34 L250,-34 L250,-10 L-250,-10Z" fill="#fff" opacity=".1"/>';
    this.ribText = el('text', { x: 0, y: 11, 'text-anchor': 'middle', 'font-family': 'Cinzel, Georgia, serif', 'font-weight': 800, 'font-size': 34, fill: '#fff4cf', 'letter-spacing': 3 }, this.ribbon);
    this.ribText.textContent = !out ? 'NO FORCES' : (this.fight ? (out === 'attacker' ? 'ATTACKERS PREVAIL' : 'DEFENDERS HOLD') : (out === 'attacker' ? 'UNOPPOSED' : 'NO ATTACKERS'));
    this._lastBadge = ['', ''];
    this.gDice = el('g', null, u);
    this.roundLabel = el('text', { x: 480, y: 102, 'text-anchor': 'middle', 'font-family': 'Cinzel, Georgia, serif', 'font-weight': 700, 'font-size': 15, fill: GOLD, 'letter-spacing': 2, opacity: 0 }, u);
    this._buildDice();
    if (this.useRounds && this.out) {
      var col2 = this.out === 'attacker' ? o.attackerColor : this.out === 'defender' ? o.defenderColor : '#4a4743';
      this.ribbon.querySelector('path').setAttribute('fill', col2);
      this.ribText.textContent = this.out === 'attacker' ? 'ATTACKERS PREVAIL' : 'DEFENDERS HOLD';
    }
    this._sfxBase = o.soundBase || (SCRIPT_BASE + 'sounds/');
    this.sfx = o.sound === false ? null : getSfx(this._sfxBase);
    this.render(0);
  };

  function fmt(real, cap) { return real > cap ? '\u00d7' + real : String(real); }

  Battle.prototype.render = function (t) {
    var o = this.opts, T = this.T, dur = this.dur, fight = this.fight, out = this.out, A = this.A, D = this.D;
    t = clamp(t, 0, dur);
    var sec = t / 1000;
    var chargeEnd = (this.useRounds && T.contact) ? T.contact : T.clash;
    var introS = (this.useRounds && T.contact) ? T.contact : dur;
    var Dc = Math.max(1, chargeEnd - T.ch0);
    var fallen = { a: 0, d: 0 };
    var meleeP = clamp((t - chargeEnd) / Math.max(200, .08 * introS), 0, 1);
    var endT = t > T.end;
    var nowClash = T.clash;
    if (this.useRounds && this.rounds) this.rounds.forEach(function (rr) { if (t >= rr.tClash) nowClash = rr.tClash; });
    for (var i = 0; i < this.figs.length; i++) {
      var f = this.figs[i], isA = f.team === 'a';
      var enterP = clamp((t - f.col * .012 * dur - f.stag * .02 * dur) / (.12 * dur), 0, 1);
      var enterE = easeOut(enterP);
      var x, mv = 0, sword = -62, spA = 50;
      if (isA) {
        var cp = clamp((t - T.ch0 - f.stag * .04 * dur) / (Dc - .04 * dur), 0, 1), ce = easeIn(cp);
        var farX = fight ? 428 : 610;
        var front = lerp(270, farX, ce) + (fight ? 30 * easeOut(meleeP) : 0);
        if (!fight && t > T.ch0 + Dc) front = farX + 20 * easeOut(clamp((t - T.clash) / (.2 * dur), 0, 1));
        spA = lerp(50, 40, ce);
        x = front - f.col * spA - 360 * (1 - enterE) - f.col * 20 * (1 - enterE);
        mv = enterP < 1 ? .45 : (cp > 0 && cp < 1 ? 1 : 0);
        if (t < T.line) sword = -60; else if (t < T.ch0) sword = -100 + Math.sin(sec * 9 + f.ph) * 8; else if (cp < 1) sword = -38;
      } else {
        var dp = fight ? clamp((t - T.ch0 - .08 * dur) / (Dc - .08 * dur), 0, 1) : 0;
        var front2 = lerp(730, 536, easeIO(dp)) - (fight ? 34 * easeOut(meleeP) : 0);
        spA = lerp(50, 40, dp);
        x = front2 + f.col * spA + 330 * (1 - enterE) + f.col * 20 * (1 - enterE);
        mv = enterP < 1 ? .45 : (dp > 0 && dp < 1 ? .55 : 0);
        if (t < T.ch0) sword = -62 + Math.sin(sec * 5 + f.ph) * 4; else sword = -52;
      }
      x += f.jx * (fight ? lerp(.3, 1, meleeP) : .5);
      x -= dirOf(isA) * f.col * 16 * easeOut(clamp((t - T.melEnd) / (.2 * dur), 0, 1));
      var y = f.y0 + f.jy * meleeP;
      var inMelee = fight && t >= chargeEnd;
      var legF = 0, legB = 0, bob = 0, lunge = 0;
      if (mv > 0) {
        var spd = mv >= 1 ? 17 : 9, amp = mv >= 1 ? 42 : 20, ph = sec * spd + f.ph;
        legF = Math.sin(ph) * amp; legB = -legF; bob = -Math.abs(Math.sin(ph)) * (mv >= 1 ? 4.5 : 2);
      } else {
        bob = Math.sin(sec * 3 + f.ph) * .8;
        legF = 6; legB = -6;
      }
      var rotBody = 0, alpha = 1, shDx = 0;
      if (inMelee) {
        var sw = Math.sin(sec * 10 + f.ph * 2);
        sword = -75 + sw * 75; lunge = Math.max(0, sw) * 6; legF = 14; legB = -14; bob = -Math.abs(sw) * 2;
      }
      var tossScale = 1;
      if (f.tossed && t >= f.td) {
        var tp = clamp((t - f.td) / f.tossDur, 0, 1);
        var fly = Math.pow(Math.sin(Math.PI * tp), 0.62);
        var kick = easeOut(Math.min(1, tp * 5));
        x = f.tossX0 + f.tossDir * (36 + f.tossDist * easeOut(tp));
        y = f.tossY0 - 36 * kick - f.tossH * fly;
        rotBody = f.tossSpin * tp; bob = 0; lunge = 0;
        alpha = tp < .8 ? 1 : Math.max(0, 1 - (tp - .8) / .2);
        legF = 36 * Math.sin(tp * 8); legB = -28; sword = 30 + tp * 90;
        tossScale = 1.08 + 0.22 * fly;
        fallen[f.team]++;
      } else if (f.dead && t >= f.td) {
        var fp = clamp((t - f.td) / (.07 * dur), 0, 1);
        rotBody = easeIO(fp) * 88; // direction applied below
        var fade = clamp((t - f.td - .07 * dur) / (.1 * dur), 0, 1);
        alpha = 1 - fade; lunge = -10 * easeOut(fp); legF = lerp(14, 28, fp); legB = lerp(-14, -30, fp); sword = lerp(sword, 40, fp); bob = 0;
        fallen[f.team]++;
      } else if (endT && !f.dead) {
        var vp = clamp((t - T.end) / (.05 * dur), 0, 1);
        sword = lerp(sword, -108 + Math.sin(sec * 7 + f.ph) * 10, vp); legF = lerp(legF, 8, vp); legB = lerp(legB, -8, vp);
        bob = -Math.abs(Math.sin(sec * 5 + f.ph)) * 5 * vp * (out === (isA ? 'attacker' : 'defender') ? 1 : .2); lunge = 0;
      }
      var s = 1.42 * (1 + (y - 410) / 420) * tossScale;
      var dir = isA ? 1 : -1;
      f.g.setAttribute('transform', 'translate(' + (x + lunge * dir).toFixed(1) + ',' + y.toFixed(1) + ') scale(' + (dir * s).toFixed(3) + ',' + s.toFixed(3) + ')');
      f.g.setAttribute('opacity', alpha.toFixed(2));
      f.bd.setAttribute('transform', 'translate(0,' + bob.toFixed(1) + ') rotate(' + (-rotBody).toFixed(1) + ')');
      f.lf.setAttribute('transform', 'translate(3,-27) rotate(' + legF.toFixed(1) + ')');
      f.lb.setAttribute('transform', 'translate(-2,-27) rotate(' + legB.toFixed(1) + ')');
      f.sw.setAttribute('transform', 'translate(5,-50) rotate(' + sword.toFixed(1) + ')');
      f.cp.setAttribute('transform', 'rotate(' + (mv >= 1 ? -10 + Math.sin(sec * 17 + f.ph) * 6 : Math.sin(sec * 3 + f.ph) * 2).toFixed(1) + ' -5 -52)');
    }
    // elephants
    for (var ei = 0; ei < this.eles.length; ei++) {
      var e = this.eles[ei], eA = e.team === 'a';
      var eEnt = easeOut(clamp((t - e.stag * .05 * introS) / (.18 * introS), 0, 1));
      var eCp = clamp((t - T.ch0 - e.stag * .04 * introS) / Math.max(1, Dc), 0, 1);
      var eX;
      if (eA) eX = lerp(e.lined, e.far, easeIn(eCp)) - 420 * (1 - eEnt);
      else eX = lerp(e.lined, e.far, easeIO(eCp)) + 420 * (1 - eEnt);
      var charging = eCp > 0 && eCp < 1, arriving = eEnt < 1;
      var spd = charging ? 11 : (arriving ? 6.5 : 2.4);
      var eph = sec * spd + e.ph, ampL = charging ? 20 : (arriving ? 12 : 6);
      var lFR = Math.sin(eph) * ampL, lFL = Math.sin(eph + Math.PI) * ampL;
      var lBR = Math.sin(eph + Math.PI) * ampL, lBL = Math.sin(eph) * ampL;
      var eBob = -Math.abs(Math.sin(eph)) * (charging ? 5 : 2);
      var trRot = charging ? -20 + Math.sin(eph) * 14 : 16 + Math.sin(sec * 2.2 + e.ph) * 12;
      if (t >= T.ch0 - 80 && t < chargeEnd + 200) trRot = -72 + Math.sin(sec * 8) * 8;
      if (t >= nowClash && t < nowClash + 420) {
        var st = (t - nowClash) / 420;
        if (st < .28) { lFR = lFL = -32 * (st / .28); eBob = -10 * (st / .28); }
        else {
          var s2 = (st - .28) / .72;
          lFR = lFL = lerp(-32, 6, easeOut(s2));
          eBob = lerp(-10, 0, s2) + (s2 < .22 ? 11 * (1 - s2 / .22) : 0);
        }
        trRot = -85;
      }
      var eS = 1.12 * (1 + (e.y0 - 410) / 420);
      var eDir = eA ? 1 : -1;
      e.g.setAttribute('transform', 'translate(' + eX.toFixed(1) + ',' + e.y0.toFixed(1) + ') scale(' + (eDir * eS).toFixed(3) + ',' + eS.toFixed(3) + ')');
      e.bd.setAttribute('transform', 'translate(0,' + eBob.toFixed(1) + ')');
      e.legFR.setAttribute('transform', 'translate(34,-30) rotate(' + lFR.toFixed(1) + ')');
      e.legFL.setAttribute('transform', 'translate(16,-30) rotate(' + lFL.toFixed(1) + ')');
      e.legBR.setAttribute('transform', 'translate(-12,-30) rotate(' + lBR.toFixed(1) + ')');
      e.legBL.setAttribute('transform', 'translate(-30,-30) rotate(' + lBL.toFixed(1) + ')');
      e.tr.setAttribute('transform', 'translate(60,-44) rotate(' + trRot.toFixed(1) + ')');
      if (e.ear) e.ear.setAttribute('transform', 'rotate(' + (Math.sin(sec * 3 + e.ph) * 6).toFixed(1) + ' 6 -60)');
    }
    for (var si = 0; si < this.stomps.length; si++) {
      var sm = this.stomps[si], sk = (t - sm.tb) / 620;
      if (sk <= 0 || sk >= 1) { sm.g.setAttribute('opacity', 0); continue; }
      sm.g.setAttribute('transform', 'translate(' + sm.x.toFixed(1) + ',' + sm.y.toFixed(1) + ') scale(' + (1 + sk * 4.2).toFixed(2) + ',1)');
      sm.g.setAttribute('opacity', ((1 - sk) * .75).toFixed(2));
    }
    // dust
    for (var p = 0; p < this.puffs.length; p++) {
      var pf = this.puffs[p], k = (t - pf.tb) / pf.life;
      if (k <= 0 || k >= 1) { pf.g.setAttribute('opacity', 0); continue; }
      var r = lerp(pf.r0, pf.r1, easeOut(k));
      pf.g.setAttribute('transform', 'translate(' + pf.x.toFixed(1) + ',' + (pf.y - pf.rise * easeOut(k)).toFixed(1) + ') scale(' + r.toFixed(1) + ')');
      pf.g.setAttribute('opacity', (k < .15 ? k / .15 : 1 - (k - .15) / .85) * .52);
    }
    // sparks, stars, burst
    if (fight) {
      for (var s2 = 0; s2 < this.sparks.length; s2++) {
        var sp = this.sparks[s2], kk = (t - sp.tb) / sp.life;
        if (kk <= 0 || kk >= 1) { sp.ln.setAttribute('opacity', 0); continue; }
        var d1 = sp.sp * easeOut(kk), g = 220 * kk * kk;
        var x1 = sp.x + sp.dx * d1, y1 = sp.y + sp.dy * d1 + g;
        sp.ln.setAttribute('x1', x1.toFixed(1)); sp.ln.setAttribute('y1', y1.toFixed(1));
        sp.ln.setAttribute('x2', (x1 - sp.dx * 12 * (1 - kk)).toFixed(1)); sp.ln.setAttribute('y2', (y1 - sp.dy * 12 * (1 - kk) - 3).toFixed(1));
        sp.ln.setAttribute('opacity', (1 - kk).toFixed(2));
      }
      for (var q = 0; q < this.stars.length; q++) {
        var st = this.stars[q], ks = (t - st.tb) / 260;
        if (ks <= 0 || ks >= 1) { st.p.setAttribute('opacity', 0); continue; }
        st.p.setAttribute('transform', 'translate(' + st.x.toFixed(1) + ',' + st.y.toFixed(1) + ') scale(' + (st.k * (.3 + 1.1 * Math.sin(ks * Math.PI))).toFixed(2) + ') rotate(' + (ks * 40).toFixed(0) + ')');
        st.p.setAttribute('opacity', (1 - ks).toFixed(2));
      }
      var kb = (t - nowClash) / 520;
      if (kb > 0 && kb < 1) {
        this.burst.setAttribute('transform', 'translate(480,375) scale(' + (.3 + 1.3 * easeOut(kb)).toFixed(2) + ') rotate(' + (kb * 25).toFixed(0) + ')');
        this.burst.setAttribute('opacity', (1 - kb).toFixed(2));
      } else this.burst.setAttribute('opacity', 0);
      var ksh = (t - nowClash) / (this.hasEle ? 720 : 500);
      var shA = this.hasEle ? 15 : 6, shB = this.hasEle ? 9 : 4;
      if (ksh > 0 && ksh < 1) this.shake.setAttribute('transform', 'translate(' + (Math.sin(t * .09) * shA * (1 - ksh)).toFixed(1) + ',' + (Math.cos(t * .12) * shB * (1 - ksh)).toFixed(1) + ')');
      else this.shake.setAttribute('transform', '');
    }
    // UI text
    var sub, rNow = null, rIdx = -1;
    if (this.useRounds && this.rounds) this.rounds.forEach(function (rr, i) { if (t >= rr.t0 && t < rr.tEnd) { rNow = rr; rIdx = i; } });
    if (t < T.line) sub = 'THE LEGIONS FORM UP';
    else if (t < T.ch0) sub = 'STEEL YOURSELVES';
    else if (t < chargeEnd) sub = this.hasEle ? 'ELEPHANTS CHARGE!' : (fight ? 'CHARGE!' : 'ADVANCE!');
    else if (rNow && t < rNow.tLand) sub = 'ROUND ' + (rIdx + 1) + '  ·  THE DICE ROLL';
    else if (rNow && t < rNow.tClash) sub = 'ROUND ' + (rIdx + 1) + '  ·  ' + rNow.attackerDice.join(' ') + '  vs  ' + rNow.defenderDice.join(' ');
    else if (rNow) sub = 'ROUND ' + (rIdx + 1) + '  ·  CASUALTIES';
    else if (t < T.end) sub = fight ? 'MELEE!' : (A ? 'THE FIELD IS TAKEN' : 'THE FIELD IS QUIET');
    else sub = (out === 'attacker' ? 'ATTACKERS VICTORIOUS' : out === 'defender' ? 'DEFENDERS VICTORIOUS' : 'EMPTY FIELD');
    if (this.sub.textContent !== sub) this.sub.textContent = sub;
    var popT = '', pk = 0;
    if (fight && t >= T.ch0 && t < T.ch0 + 900) { popT = 'CHARGE!'; pk = (t - T.ch0) / 900; }
    else if (fight && this.hasEle && t >= chargeEnd - 600 && t < chargeEnd) { popT = 'ELEPHANTS!'; pk = (t - (chargeEnd - 600)) / 600; }
    else if (fight && t >= nowClash && t < nowClash + 700) { popT = 'CLASH!'; pk = (t - nowClash) / 700; }
    if (popT) {
      if (this.pop.textContent !== popT) this.pop.textContent = popT;
      var popY = popT === 'CLASH!' ? 268 : 215;
      var ps = .55 + .45 * backOut(clamp(pk * 3.5, 0, 1));
      this.pop.setAttribute('y', popY);
      this.pop.setAttribute('transform', 'translate(480,' + popY + ') scale(' + ps.toFixed(3) + ') translate(-480,-' + popY + ')');
      this.pop.setAttribute('opacity', pk < .7 ? 1 : (1 - (pk - .7) / .3).toFixed(2));
    } else this.pop.setAttribute('opacity', 0);
    this._renderDice(t, rNow, rIdx);
    var rk = clamp((t - T.end) / 900, 0, 1);
    this.ribbon.setAttribute('opacity', rk > 0 ? 1 : 0);
    this.ribbon.setAttribute('transform', 'translate(480,' + (160 - 40 * (1 - easeOut(rk))).toFixed(1) + ') scale(' + (.7 + .3 * backOut(rk)).toFixed(3) + ')');
    // badges (live survivors)
    var cap = Math.max(1, cnt(o.cap) || 20);
    ['a', 'd'].forEach(function (team, idx) {
      var tot = team === 'a' ? A : D, live = tot;
      if (this.useRounds && this.rounds && this.rounds.length) {
        var lost = 0;
        this.rounds.forEach(function (rr) {
          var n = team === 'a' ? rr.attackerLosses : rr.defenderLosses;
          var vs = rr.victims && rr.victims[team] || [];
          if (!n) return;
          if (!vs.length) { if (t >= rr.tFall) lost += n; return; }
          var down = vs.filter(function (f) { return t >= f.td; }).length;
          lost += Math.round(n * down / vs.length);
        });
        live = tot - lost;
      } else {
        var real = this.casReal[team === 'a' ? 'attacker' : 'defender'];
        var kcas = this.cas[team];
        if (kcas > 0) live = tot - Math.round(real * Math.min(fallen[team], kcas) / kcas);
      }
      var txt = fmt(live, cap);
      if (this._lastBadge[idx] !== txt) { (idx ? this.nD : this.nA).textContent = txt; this._lastBadge[idx] = txt; }
    }, this);
    this._t = t;
  };

  Battle.prototype._setupRounds = function (list) {
    var o = this.opts, A = this.A, D = this.D, rnd = this._rnd;
    var raw;
    if (list) raw = list;
    else if (Array.isArray(o.rounds) && o.rounds.length) raw = o.rounds;
    else if (Array.isArray(o.rounds) && o.rounds.length === 0) raw = [];
    else if (o.attackerLosses != null || o.defenderLosses != null) raw = splitTotals(A, D, o.attackerLosses, o.defenderLosses, this.aEl, this.dEl, rnd);
    else if (o.live) raw = [];
    else raw = autoRounds(A, D, (o.outcome === 'attacker' || o.outcome === 'defender') ? o.outcome : null, this.aEl, this.dEl, rnd);
    this._layoutRounds(raw, 2400, 2300, 1300);
    this._assignRoundDeaths();
  };
  Battle.prototype._layoutRounds = function (raw, INTRO, RLEN, END) {
    INTRO = INTRO || 2400; RLEN = RLEN || 2300; END = END || 1300;
    var a = this.A, d = this.D, rounds = [];
    for (var i = 0; i < (raw || []).length; i++) {
      var r = normalizeRound(raw[i], a, d);
      r.t0 = INTRO + i * RLEN; r.tDice = r.t0; r.tLand = r.t0 + 600;
      r.tClash = r.t0 + 1100; r.tFall = r.t0 + 1250; r.tEnd = r.t0 + RLEN;
      r.victims = { a: [], d: [] };
      a = Math.max(0, a - r.attackerLosses); d = Math.max(0, d - r.defenderLosses);
      rounds.push(r);
      if (a <= 0 || d <= 0) break;
    }
    this.rounds = rounds; this.remain = { a: a, d: d };
    this.casReal = { attacker: this.A - a, defender: this.D - d };
    var T = this.T;
    T.line = 0.32 * INTRO; T.ch0 = 0.52 * INTRO; T.contact = INTRO;
    if (rounds.length) { T.clash = rounds[0].tClash; T.melEnd = rounds[rounds.length - 1].tEnd; T.end = rounds[rounds.length - 1].tEnd; }
    else { T.clash = INTRO + 1100; T.melEnd = INTRO; T.end = INTRO; }
    T.done = T.end + END; this.dur = T.done;
    if (this.A === 0 && this.D === 0) this.out = null;
    else if (a <= 0 && d <= 0) this.out = null;
    else if (d <= 0) this.out = 'attacker';
    else if (a <= 0) this.out = 'defender';
    else this.out = a > d ? 'attacker' : 'defender';
  };
  Battle.prototype._assignRoundDeaths = function () {
    var self = this, rnd = this._rnd;
    this.figs.forEach(function (f) { f.dead = false; f.tossed = false; f.td = Infinity; });
    this.cas = { a: 0, d: 0 };
    this.rounds.forEach(function (r) {
      ['a', 'd'].forEach(function (team) {
        var n = team === 'a' ? r.attackerLosses : r.defenderLosses;
        var list = self.figs.filter(function (f) { return f.team === team && !f.dead; });
        list.sort(function (p, q) { return p.col - q.col || q.y0 - p.y0; });
        r.victims[team] = [];
        for (var i = 0; i < n && i < list.length; i++) {
          var f = list[i]; f.dead = true; f.td = r.tFall + i * 70;
          r.victims[team].push(f); self.cas[team]++;
        }
      });
    });
    function tossFrom(nEle, enemy) {
      if (!nEle) return;
      var r0 = null;
      for (var i = 0; i < self.rounds.length; i++) {
        var loss = enemy === 'd' ? self.rounds[i].defenderLosses : self.rounds[i].attackerLosses;
        if (loss > 0) { r0 = self.rounds[i]; break; }
      }
      if (!r0) return;
      var want = nEle >= 2 ? 3 : 2, picked = 0;
      (r0.victims[enemy] || []).slice().sort(function (p, q) { return q.y0 - p.y0; }).forEach(function (f) {
        if (picked >= want) return;
        f.tossed = true; f.td = r0.tClash + picked * 80;
        f.tossX0 = (f.team === 'a' ? 458 - f.col * 40 : 502 + f.col * 40) + f.jx;
        f.tossY0 = f.y0; f.tossDir = f.team === 'a' ? -1 : 1;
        f.tossDist = 110 + rnd() * 70; f.tossH = 140 + rnd() * 50;
        f.tossSpin = (rnd() > .5 ? 1 : -1) * (300 + rnd() * 220);
        f.tossDur = 1150 + rnd() * 250; picked++;
      });
    }
    tossFrom(this.aEl, 'd'); tossFrom(this.dEl, 'a');
    this.figs.forEach(function (f) { if (f.tossed && f.g && self.gFx) self.gFx.appendChild(f.g); });
  };
  Battle.prototype._buildDice = function () {
    var o = this.opts, self = this;
    if (!this.gDice) return;
    this.gDice.innerHTML = '';
    if (!this.useRounds) return;
    this.rounds.forEach(function (r) {
      r.diceG = { a: [], d: [] };
      function place(vals, team, mid) {
        for (var i = 0; i < vals.length; i++) {
          var g = el('g', { opacity: '0' }, self.gDice);
          var face = el('g', null, g);
          face.innerHTML = dieFace(vals[i], team === 'a' ? o.attackerColor : o.defenderColor);
          var x = mid + i * 58 - (vals.length - 1) * 29;
          r.diceG[team].push({ g: g, face: face, x: x, y: 150, value: vals[i], ph: (i * 1.7 + (team === 'a' ? 0 : 3)), shown: -1 });
        }
      }
      place(r.attackerDice, 'a', 330);
      place(r.defenderDice, 'd', 630);
    });
  };
  Battle.prototype._renderDice = function (t, rNow, rIdx) {
    if (!this.useRounds || !this.gDice) return;
    var o = this.opts;
    this.rounds.forEach(function (r) {
      var dg = r.diceG; if (!dg) return;
      var fadeStart = r.tClash - 240, fadeEnd = r.tClash; // gone as CLASH! appears
      var show = t >= r.tDice && t < fadeEnd;
      var tumble = t < r.tLand;
      var fadeIn = clamp((t - r.tDice) / 160, 0, 1);
      var fadeOut = t >= fadeStart ? clamp((fadeEnd - t) / Math.max(1, fadeEnd - fadeStart), 0, 1) : 1;
      var slide = (1 - fadeOut) * -30;
      ['a', 'd'].forEach(function (team) {
        (dg[team] || []).forEach(function (d) {
          if (!show) { d.g.setAttribute('opacity', 0); return; }
          var col = team === 'a' ? o.attackerColor : o.defenderColor;
          if (tumble) {
            var fn = 1 + Math.floor((t / 55 + d.ph * 8) % 6);
            if (fn !== d.shown) { d.face.innerHTML = dieFace(fn, col); d.shown = fn; }
            var bob = 18 * Math.abs(Math.sin(t * 0.03 + d.ph));
            d.g.setAttribute('transform', 'translate(' + d.x.toFixed(1) + ',' + (d.y - 8 - bob + slide).toFixed(1) + ') rotate(' + ((t * 0.7 + d.ph * 50) % 360).toFixed(1) + ')');
          } else {
            if (d.shown !== d.value) { d.face.innerHTML = dieFace(d.value, col); d.shown = d.value; }
            var lk = clamp((t - r.tLand) / 200, 0, 1);
            var sc = .85 + .15 * backOut(lk);
            d.g.setAttribute('transform', 'translate(' + d.x.toFixed(1) + ',' + (d.y + slide).toFixed(1) + ') scale(' + sc.toFixed(3) + ')');
          }
          d.g.setAttribute('opacity', (fadeIn * fadeOut).toFixed(2));
        });
      });
    });
    if (this.roundLabel) {
      if (rNow) { this.roundLabel.textContent = 'ROUND ' + (rIdx + 1) + ' OF ' + this.rounds.length; this.roundLabel.setAttribute('opacity', '1'); }
      else this.roundLabel.setAttribute('opacity', '0');
    }
  };
  Battle.prototype._updateRibbon = function () {
    if (!this.ribbon || !this.ribText) return;
    var col = this.out === 'attacker' ? this.opts.attackerColor : this.out === 'defender' ? this.opts.defenderColor : '#4a4743';
    var path = this.ribbon.querySelector('path'); if (path) path.setAttribute('fill', col);
    this.ribText.textContent = !this.out ? 'NO FORCES' : (this.out === 'attacker' ? 'ATTACKERS PREVAIL' : 'DEFENDERS HOLD');
  };
  Battle.prototype._result = function () {
    var rem = this.remain || { a: this.A, d: this.D };
    return {
      attackers: rem.a, defenders: rem.d, winner: this.out, round: this.rounds ? this.rounds.length : 0,
      rounds: (this.rounds || []).map(function (r) {
        return { attackerDice: r.attackerDice, defenderDice: r.defenderDice, attackerLosses: r.attackerLosses, defenderLosses: r.defenderLosses };
      })
    };
  };
  Battle.prototype._appendRound = function (spec) {
    var a = this.remain ? this.remain.a : this.A, d = this.remain ? this.remain.d : this.D;
    var r = normalizeRound(spec || {}, a, d);
    if (!r.attackerDice.length && !r.defenderDice.length) {
      var inv = inventDice(Math.min(3, a), Math.min(2, d), r.attackerLosses, r.defenderLosses, this._rnd);
      r.attackerDice = inv.a; r.defenderDice = inv.d;
      if (spec && spec.attackerLosses == null && spec.defenderLosses == null) {
        var L = riskLosses(r.attackerDice, r.defenderDice);
        r.attackerLosses = Math.min(L.a, a); r.defenderLosses = Math.min(L.d, d);
      }
    }
    var start = this.rounds.length ? this.rounds[this.rounds.length - 1].tEnd : (this.T.contact || 2400);
    r.t0 = start; r.tDice = start; r.tLand = start + 600; r.tClash = start + 1100; r.tFall = start + 1250; r.tEnd = start + 2300;
    r.victims = { a: [], d: [] };
    this.rounds.push(r);
    this.remain = { a: Math.max(0, a - r.attackerLosses), d: Math.max(0, d - r.defenderLosses) };
    this.casReal = { attacker: this.A - this.remain.a, defender: this.D - this.remain.d };
    var self = this;
    ['a', 'd'].forEach(function (team) {
      var n = team === 'a' ? r.attackerLosses : r.defenderLosses;
      var list = self.figs.filter(function (f) { return f.team === team && !f.dead; });
      list.sort(function (p, q) { return p.col - q.col || q.y0 - p.y0; });
      for (var i = 0; i < n && i < list.length; i++) {
        var f = list[i]; f.dead = true; f.td = r.tFall + i * 70; r.victims[team].push(f); self.cas[team]++;
      }
    });
    if (this.rounds.length === 1) {
      var tmp = this.rounds; this.rounds = [r];
      // toss on first appended round if elephants (reuse assign toss)
      var only = this.rounds;
      this._assignRoundDeaths(); // resets using all this.rounds - ok if this is the first
      this.rounds = only;
    }
    var over = this.remain.a <= 0 || this.remain.d <= 0;
    this.T.melEnd = r.tEnd; this.T.end = r.tEnd; this.T.done = r.tEnd + (over ? 1300 : 0);
    this.dur = over ? this.T.done : r.tEnd;
    if (this.remain.a <= 0 && this.remain.d <= 0) this.out = null;
    else if (this.remain.d <= 0) this.out = 'attacker';
    else if (this.remain.a <= 0) this.out = 'defender';
    else this.out = this.remain.a > this.remain.d ? 'attacker' : 'defender';
    this._buildDice(); this._updateRibbon();
    return r;
  };
  Battle.prototype._playSpan = function (from, to) {
    var self = this;
    this.stop(); this._playing = true; this._lastT = from - 1;
    this.render(from);
    var t0 = performance.now() - from;
    return new Promise(function (resolve) {
      var tick = function (now) {
        if (!self._playing) { resolve(self._result()); return; }
        var t = now - t0;
        self._cues(self._lastT, t); self._lastT = t;
        self.render(Math.min(t, to));
        if (t >= to) {
          self._playing = false; self.render(to);
          resolve(self._result());
          return;
        }
        self._raf = requestAnimationFrame(tick);
      };
      self._raf = requestAnimationFrame(tick);
    });
  };
  Battle.prototype.seek = function (ms) { this.stop(); this.render(ms); this._lastT = ms; return this; };
  Battle.prototype.playRound = function (spec) {
    var self = this;
    if (!this.fight) return Promise.resolve(this._result());
    this.useRounds = true;
    var introEnd = this.T.contact || 2400;
    var prep = Promise.resolve();
    if (!this._introDone && this._t < introEnd - 30) {
      prep = this._playSpan(Math.max(0, this._t || 0), introEnd).then(function () { self._introDone = true; });
    } else this._introDone = true;
    return prep.then(function () {
      var r = self._appendRound(spec || {});
      var over = self.remain.a <= 0 || self.remain.d <= 0;
      var to = over ? self.T.done : r.tEnd;
      return self._playSpan(r.t0, to);
    });
  };


  Battle.prototype._cues = function (a, b) {
    var sf = this.sfx; if (!sf) return;
    var T = this.T, cue = function (at) { return a < at && b >= at; };
    var chargeLen = 2000;
    if (this.fight) {
      if (a < 0 || cue(0.0001)) sf.play('march');
      if (cue(T.ch0)) sf.play('charge');
      if (cue(T.ch0 - 100)) sf.stop('march');
      if (this.useRounds && this.rounds && this.rounds.length) {
        for (var i = 0; i < this.rounds.length; i++) {
          if (cue(this.rounds[i].tDice)) sf.play('dice');
          if (cue(this.rounds[i].tClash)) sf.play('clash');
        }
      } else if (cue(T.clash)) sf.play('clash');
    }
    if (this.hasEle && cue(T.ch0)) sf.play('trumpet');
  };

  Battle.prototype.play = function () {
    var self = this;
    if (this.useRounds && !this.rounds.length && !this.opts.live) {
      this._setupRounds(autoRounds(this.A, this.D, (this.opts.outcome === 'attacker' || this.opts.outcome === 'defender') ? this.opts.outcome : null, this.aEl, this.dEl, this._rnd));
      this._buildDice(); this._updateRibbon();
    }
    var to = (this.opts.live && !this.rounds.length) ? (this.T.contact || this.dur) : this.dur;
    this._playSpan(0, to).then(function (res) {
      if (to >= self.dur && typeof self.opts.onEnd === 'function') self.opts.onEnd(self);
    });
    return this;
  };
  Battle.prototype.replay = function () { return this.play(); };
  Battle.prototype.stop = function () {
    this._playing = false; if (this._raf) cancelAnimationFrame(this._raf); this._raf = 0;
    if (this.sfx) this.sfx.stop();
  };
  Battle.prototype.update = function (o, replay) { this.configure(o || {}, false); if (replay !== false) this.play(); return this; };
  Battle.prototype.destroy = function () { this.stop(); this.host.innerHTML = ''; };

  root.ImperatorBattle = {
    mount: mount,
    setMuted: function (m) { muted = !!m; if (muted) for (var k in sfxByBase) sfxByBase[k].stop(); },
    isMuted: function () { return muted; },
    version: '1.2',
    riskLosses: riskLosses
  };
})(typeof window !== 'undefined' ? window : this);
