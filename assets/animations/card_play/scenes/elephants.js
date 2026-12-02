/* Imperator card scene: elephants (generated from scenes_src/) */
(function(){
/* Imperator card scene kit (inlined into each scenes/<card>.js by build.py).
   Stage 960x540; card (540x1080 face) drawn at 270x540 centred. Scene is clipped to the card's art window. */
(function () {
  var NS = 'http://www.w3.org/2000/svg';
  var SRC = (document.currentScript && document.currentScript.src) || location.href;
  var BASE = SRC.replace(/[^\/?#]*(\?.*)?$/, '') + '../';
  window.CardScenes = window.CardScenes || {};
  var WIN = { x: 24, y: 144, w: 492, h: 695 };           // art window in 540x1080 face pixels
  var K = {
    W: WIN.w, H: WIN.h,
    clamp: function (v, a, b) { return v < a ? a : v > b ? b : v; },
    lerp: function (a, b, t) { return a + (b - a) * t; },
    seg: function (t, a, b) { return K.clamp((t - a) / (b - a), 0, 1); },
    ease: function (x) { return x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; },
    easeOut: function (x) { return 1 - Math.pow(1 - x, 3); },
    easeIn: function (x) { return x * x * x; },
    back: function (x) { var c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); },
    rnd: function (s) { var x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); },
    el: function (parent, tag, attrs) {
      var e = document.createElementNS(NS, tag);
      for (var k in (attrs || {})) e.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(e);
      return e;
    },
    add: function (parent, markup) {            /* parse SVG markup into a <g>, return the g */
      var g = document.createElementNS(NS, 'g');
      g.innerHTML = markup;
      parent.appendChild(g);
      return g;
    },
    tf: function (e, x, y, r, s, sy) {
      e.setAttribute('transform', 'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ')' + (r ? ' rotate(' + r.toFixed(2) + ')' : '') +
        (s != null ? ' scale(' + s.toFixed(4) + (sy != null ? ' ' + sy.toFixed(4) : '') + ')' : ''));
    },
    op: function (e, o) { e.setAttribute('opacity', K.clamp(o, 0, 1).toFixed(3)); }
  };

  function reg(id, def) {
    var uid = 0;
    function mount(container, opts) {
      opts = opts || {};
      var face = opts.face || (BASE + 'faces/' + id + '.png');
      container.innerHTML = '';
      var u = id + '_' + (++uid) + '_' + Math.floor(Math.random() * 1e6);
      var svg = K.el(container, 'svg', { viewBox: '0 0 960 540', width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet' });
      svg.style.display = 'block'; svg.style.background = '#100c08';
      var defs = K.el(svg, 'defs');
      var cp = K.el(defs, 'clipPath', { id: 'win' + u });
      K.el(cp, 'rect', { x: WIN.x, y: WIN.y, width: WIN.w, height: WIN.h });
      var card = K.el(svg, 'g', { transform: 'translate(345 0) scale(.5)' });
      K.el(card, 'image', { href: face, x: 0, y: 0, width: 540, height: 1080 });
      var clip = K.el(card, 'g', { 'clip-path': 'url(#win' + u + ')' });
      var art = K.el(clip, 'g');
      K.el(art, 'image', { href: face, x: 0, y: 0, width: 540, height: 1080 });
      var scene = K.el(clip, 'g');
      var win = K.el(scene, 'g', { transform: 'translate(' + WIN.x + ' ' + WIN.y + ')' });
      var upd = def.build(win, K, { uid: u, defs: defs }) || function () {};
      var fx = def.focus ? def.focus[0] : 246, fy = def.focus ? def.focus[1] : 340, zm = def.zoom || 1.5;
      var sound = null, played = false, muted = !!opts.muted;
      var audioSrc = def.sound;
      function seek(t) {
        var z = K.lerp(1, zm, K.ease(K.seg(t, 400, 1100)));
        var cx = WIN.x + fx, cy = WIN.y + fy;
        art.setAttribute('transform', 'translate(' + cx + ' ' + cy + ') scale(' + z.toFixed(4) + ') translate(' + (-cx) + ' ' + (-cy) + ')');
        K.op(scene, K.seg(t, 650, 1150));
        scene.style.display = t < 640 ? 'none' : '';
        upd(t);
      }
      function playSound() {
        if (muted || !audioSrc) return;
        try {
          var a = new Audio(BASE + 'sounds/' + audioSrc + (new Audio().canPlayType('audio/ogg') ? '.ogg' : '.mp3'));
          a.volume = .8; sound = a; a.play().catch(function () {});
        } catch (e) {}
      }
      seek(0);
      return { svg: svg, seek: seek, playSound: playSound, destroy: function () { if (sound) { try { sound.pause(); } catch (e) {} } container.innerHTML = ''; } };
    }
    CardScenes[id] = {
      duration: def.duration, mount: mount,
      play: function (container, opts) {
        if (container.__cardScene) { container.__cardScene.destroy(); container.__cardScene = null; }
        var m = mount(container, opts);
        container.__cardScene = m;
        return new Promise(function (resolve) {
          var t0 = performance.now(), raf = 0, fired = false, dead = false;
          m.destroy0 = m.destroy;
          m.destroy = function () { dead = true; cancelAnimationFrame(raf); m.destroy0(); resolve(); };
          (function frame(now) {
            if (dead) return;
            var t = now - t0;
            if (!fired && t >= (def.soundAt || 0)) { fired = true; m.playSound(); }
            m.seek(Math.min(t, def.duration));
            if (t < def.duration) raf = requestAnimationFrame(frame); else resolve();
          })(t0);
        });
      }
    };
  }

  /* v3 mode: painted art stays as the base layer; camera zoom/pan + vector overlays, all clipped to the art window. */
  function reg3(id, def) {
    var uid = 0, HOLD = 400, CXw = WIN.w / 2, CYw = WIN.h / 2;
    function mount(container, opts) {
      opts = opts || {};
      var face = opts.face || (BASE + 'faces/' + id + '.png');
      container.innerHTML = '';
      var u = id + '_' + (++uid) + '_' + Math.floor(Math.random() * 1e6);
      var svg = K.el(container, 'svg', { viewBox: '0 0 960 540', width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet' });
      svg.style.display = 'block'; svg.style.background = '#100c08';
      var defs = K.el(svg, 'defs');
      var cp = K.el(defs, 'clipPath', { id: 'win' + u }); K.el(cp, 'rect', { x: WIN.x, y: WIN.y, width: WIN.w, height: WIN.h });
      var card = K.el(svg, 'g', { transform: 'translate(345 0) scale(.5)' });
      K.el(card, 'image', { href: face, x: 0, y: 0, width: 540, height: 1080 });
      var clip = K.el(card, 'g', { 'clip-path': 'url(#win' + u + ')' });
      var winG = K.el(clip, 'g', { transform: 'translate(' + WIN.x + ' ' + WIN.y + ')' });
      var camG = K.el(winG, 'g');
      K.el(camG, 'image', { href: face, x: -WIN.x, y: -WIN.y, width: 540, height: 1080 });
      var sceneG = K.el(camG, 'g'), topG = K.el(winG, 'g');
      var upd = def.build({ g: sceneG, top: topG, defs: defs, uid: u }, K) || function () {};
      var keys = [[0, CXw, CYw, 1]].concat(def.cam || []);
      function camAt(T) {
        var b = keys[keys.length - 1];
        if (T >= b[0]) return b.slice();
        for (var i = 0; i < keys.length - 1; i++) if (T >= keys[i][0] && T < keys[i + 1][0]) {
          var q = K.ease(K.seg(T, keys[i][0], keys[i + 1][0])), A = keys[i], B = keys[i + 1];
          return [0, K.lerp(A[1], B[1], q), K.lerp(A[2], B[2], q), K.lerp(A[3], B[3], q)];
        }
        return keys[0].slice();
      }
      var sound = null, muted = !!opts.muted, audioSrc = def.sound;
      function seek(t) {
        var T = Math.max(0, (t - HOLD) / 1000), c = camAt(T), z = c[3] * (def.shake ? 1.05 : 1);
        var hw = WIN.w / (2 * z), hh = WIN.h / (2 * z);
        var cx = K.clamp(c[1], hw, WIN.w - hw), cy = K.clamp(c[2], hh, WIN.h - hh), sx = 0, sy = 0, r = 0;
        if (def.shake && T > 0) { var s = def.shake(T); sx = s[0]; sy = s[1]; r = s[2] || 0; }
        camG.setAttribute('transform', 'translate(' + (CXw + sx).toFixed(2) + ' ' + (CYw + sy).toFixed(2) + ') rotate(' + r.toFixed(3) + ') scale(' + z.toFixed(4) + ') translate(' + (-cx).toFixed(2) + ' ' + (-cy).toFixed(2) + ')');
        upd(T, t);
      }
      function playSound() {
        if (muted || !audioSrc) return;
        try { var a = new Audio(BASE + 'sounds/' + audioSrc + (new Audio().canPlayType('audio/ogg') ? '.ogg' : '.mp3')); a.volume = .8; sound = a; a.play().catch(function () {}); } catch (e) {}
      }
      seek(0);
      return { svg: svg, seek: seek, playSound: playSound, destroy: function () { if (sound) { try { sound.pause(); } catch (e) {} } container.innerHTML = ''; } };
    }
    CardScenes[id] = {
      duration: def.duration, mount: mount,
      play: function (container, opts) {
        if (container.__cardScene) { container.__cardScene.destroy(); container.__cardScene = null; }
        var m = mount(container, opts); container.__cardScene = m;
        return new Promise(function (resolve) {
          var t0 = performance.now(), raf = 0, fired = false, dead = false;
          m.destroy0 = m.destroy;
          m.destroy = function () { dead = true; cancelAnimationFrame(raf); m.destroy0(); resolve(); };
          (function frame(now) {
            if (dead) return;
            var t = now - t0;
            if (!fired && t >= (def.soundAt || 0)) { fired = true; m.playSound(); }
            m.seek(Math.min(t, def.duration));
            if (t < def.duration) raf = requestAnimationFrame(frame); else resolve();
          })(t0);
        });
      }
    };
  }
  var reg2 = reg; reg = function (id, def) { return def.cam ? reg3(id, def) : reg2(id, def); };
  K.reg = reg;
  window.CardKit = K;
  K.register = reg;
  window.__cardKitRegister = reg;
})();

})();
(function(){var K=window.CardKit;
/* shared vector bits, inlined per scene */
var C = { sand:'#e9b85a', sand2:'#d79f45', sandD:'#b9822e', dark:'#2a1a10', red:'#a01c1c', redD:'#6e1212', gold:'#d9a93a', goldL:'#f3d27a', cream:'#efe0b8',
  grey:'#77726f', greyD:'#5a5554', greyL:'#8d8886', teal:'#14424a', tealD:'#0c2b32', stone:'#cbb98f', stoneD:'#a89468', skin:'#d99a6a', steel:'#8e939a', steelD:'#5f646b', wood:'#7a4a22', woodD:'#573318', green:'#2f5d3a' };
function legionary(o) {  /* origin: feet centre. height ~96. o.tunic, o.shield(bool), o.spear(bool), o.cape */
  o = o || {}; var tun = o.tunic || C.red, cape = o.cape || C.redD;
  return '<g>' +
    (o.cape !== false ? '<path d="M-14,-72 L-22,-26 L-6,-30 L6,-30 L22,-26 L14,-72Z" fill="'+cape+'" stroke="'+C.dark+'" stroke-width="2"/>' : '') +
    '<rect x="-12" y="-34" width="10" height="34" rx="3" fill="'+C.skin+'" stroke="'+C.dark+'" stroke-width="2"/>' +
    '<rect x="2" y="-34" width="10" height="34" rx="3" fill="'+C.skin+'" stroke="'+C.dark+'" stroke-width="2"/>' +
    '<rect x="-14" y="-6" width="12" height="7" rx="2" fill="#6b3d1a"/><rect x="2" y="-6" width="12" height="7" rx="2" fill="#6b3d1a"/>' +
    '<path d="M-15,-34 L-15,-48 L15,-48 L15,-34Z" fill="'+tun+'" stroke="'+C.dark+'" stroke-width="2"/>' +
    '<rect x="-16" y="-74" width="32" height="30" rx="7" fill="'+C.steel+'" stroke="'+C.dark+'" stroke-width="2"/>' +
    '<path d="M-14,-62 H14 M-14,-54 H14" stroke="'+C.steelD+'" stroke-width="2"/>' +
    '<circle cx="0" cy="-84" r="10" fill="'+C.skin+'" stroke="'+C.dark+'" stroke-width="2"/>' +
    '<path d="M-11,-86 Q0,-104 11,-86 L11,-82 L-11,-82Z" fill="'+C.steel+'" stroke="'+C.dark+'" stroke-width="2"/>' +
    '<path d="M-3,-96 Q0,-110 10,-98 Q4,-96 3,-94Z" fill="'+tun+'" stroke="'+C.dark+'" stroke-width="1.5"/>' +
    (o.shield !== false ? '<rect x="-30" y="-74" width="20" height="40" rx="5" fill="'+tun+'" stroke="'+C.gold+'" stroke-width="3"/><circle cx="-20" cy="-54" r="5" fill="'+C.gold+'"/>' : '') +
    (o.spear ? '<path d="M24,-110 V-4" stroke="'+C.woodD+'" stroke-width="3"/><path d="M24,-124 L19,-108 L29,-108Z" fill="'+C.steel+'"/><path d="M12,-64 L24,-68" stroke="'+C.skin+'" stroke-width="5" stroke-linecap="round"/>' : '') +
    '</g>';
}
function dust(g, K, n, seed) { /* returns array of puff circles */
  var a = []; for (var i = 0; i < n; i++) a.push(K.el(g, 'circle', { r: 10, fill: '#e6c88a', opacity: 0, stroke:'#caa468', 'stroke-width':2 })); return a;
}
function banner(K, parent, text, x, y, w) {
  var g = K.el(parent, 'g');
  K.el(g, 'rect', { x: -w/2, y: -22, width: w, height: 44, rx: 6, fill: '#3b0f0e', stroke: C.gold, 'stroke-width': 3 });
  var t = K.el(g, 'text', { x: 0, y: 9, 'text-anchor': 'middle', fill: C.goldL, 'font-size': 26, 'font-weight': 700, 'font-family': 'Cinzel, "Times New Roman", serif' });
  t.textContent = text; K.tf(g, x, y); return g;
}

function puffAt(K, g, n) { var a = []; for (var i = 0; i < n; i++) a.push(K.el(g, 'circle', { r: 10, fill: '#e9cd96', opacity: 0 })); return a; }
K.reg('elephants', {
  duration: 3300, sound: 'elephant_trumpet', soundAt: 700,
  cam: [[.7, 175, 380, 1.22], [1.5, 190, 465, 1.38], [2.1, 200, 470, 1.34], [2.9, 246, 347, 1.12]],
  shake: function (T) {
    var stomp = T > .5 ? Math.sin(T * 17) * 2.2 * (1 - K.seg(T, 2.2, 2.9)) : 0;
    var hit = T > 1.35 && T < 1.9 ? Math.sin(T * 60) * 9 * (1 - K.seg(T, 1.35, 1.9)) : 0;
    return [hit, stomp + hit * .5, Math.sin(T * 8.5) * .7 * K.seg(T, .4, 1)];
  },
  build: function (c, K) {
    var g = c.g, top = c.top, W = K.W, H = K.H, i;
    var glow = K.el(g, 'ellipse', { cx: 200, cy: 640, rx: 200, ry: 40, fill: '#7a5424', opacity: 0 });
    var streaks = []; for (i = 0; i < 9; i++) streaks.push(K.el(g, 'rect', { x: 0, y: 0, width: 120, height: 3, rx: 1.5, fill: '#fff4d0', opacity: 0 }));
    var dust = puffAt(K, g, 18);
    var foes = []; for (i = 0; i < 4; i++) { var f = K.el(g, 'g'); K.add(f, legionary({ tunic: '#2f5d6b', cape: '#1f3d47', shield: true, spear: i % 2 === 0 })); foes.push(f); }
    var ring = K.el(g, 'ellipse', { cx: 150, cy: 630, rx: 10, ry: 4, fill: 'none', stroke: '#fff4d0', 'stroke-width': 6, opacity: 0 });
    var star = K.el(g, 'g'); K.add(star, '<path d="M0,-40 L8,-10 L40,0 L8,10 L0,40 L-8,10 L-40,0 L-8,-10Z" fill="#fff4b8"/>');
    var title = banner(K, top, 'ODD ROUNDS  +1', W / 2, 42, 300);
    var dice = [], lab = ['1', '3', '5'];
    for (i = 0; i < 3; i++) {
      var d = K.el(top, 'g');
      K.el(d, 'rect', { x: -23, y: -23, width: 46, height: 46, rx: 8, fill: C.cream, stroke: C.dark, 'stroke-width': 3 });
      var tx = K.el(d, 'text', { x: 0, y: 11, 'text-anchor': 'middle', 'font-size': 30, 'font-weight': 800, fill: C.red, 'font-family': 'Cinzel, serif' }); tx.textContent = lab[i];
      var pl = K.el(d, 'text', { x: 0, y: -30, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 800, fill: C.goldL, stroke: C.dark, 'stroke-width': 1.3, 'font-family': 'Cinzel, serif' }); pl.textContent = '+1';
      dice.push({ g: d, p: pl });
    }
    return function (T) {
      K.op(glow, K.seg(T, .3, 1) * .35);
      for (var i = 0; i < streaks.length; i++) {
        var p = ((T * 1.8 + i * .23) % 1), on = K.seg(T, .5, .9) * (1 - K.seg(T, 1.5, 2.1));
        K.tf(streaks[i], 520 - p * 640, 120 + i * 62 + K.rnd(i) * 20); K.op(streaks[i], on * .55 * Math.sin(p * Math.PI));
      }
      for (var j = 0; j < dust.length; j++) {
        var big = j >= 10, st = big ? 1.35 + (j - 10) * .03 : .5 + j * .09, pp = K.seg(T, st, st + (big ? .9 : 1.0));
        var px = big ? 60 + (j - 10) * 40 : 70 + K.rnd(j) * 280, py = big ? 635 : 640 - K.rnd(j + 3) * 20;
        dust[j].setAttribute('cx', px + (big ? (K.rnd(j) - .5) * 120 * pp : -pp * 40)); dust[j].setAttribute('cy', py - pp * (big ? 70 : 30));
        dust[j].setAttribute('r', 12 + pp * (big ? 56 : 32)); K.op(dust[j], Math.sin(pp * Math.PI) * (big ? .5 : .32));
      }
      for (var k = 0; k < foes.length; k++) {
        var enter = K.seg(T, .5, 1.0), v = K.seg(T, 1.35 + k * .04, 2.5);
        var bx = 36 + k * 44, by = 640 + (k % 2) * 14;
        var dirx = k < 2 ? -1 : 1;
        var x = bx + v * dirx * (60 + k * 20) - (1 - K.easeOut(enter)) * 50, y = by - Math.sin(v * Math.PI) * (300 - k * 30);
        K.tf(foes[k], x, y, v * (k % 2 ? 520 : -460), .85); K.op(foes[k], enter * (1 - K.seg(v, .88, 1)));
      }
      var r = K.seg(T, 1.35, 1.8); ring.setAttribute('rx', 10 + r * 180); ring.setAttribute('ry', 4 + r * 40); K.op(ring, (1 - r) * (r > 0 ? 1 : 0));
      var sg = K.seg(T, 1.33, 1.6); K.tf(star, 150, 600, 0, Math.sin(sg * Math.PI) * 1.4); 
      K.tf(title, W / 2, 42 + (1 - K.easeOut(K.seg(T, 1.7, 2.0))) * -40); K.op(title, K.seg(T, 1.7, 1.95));
      for (var m = 0; m < 3; m++) {
        var a = K.seg(T, 1.95 + m * .12, 2.3 + m * .12);
        K.tf(dice[m].g, W / 2 - 80 + m * 80, 112, 0, K.back(a) * (a > 0 ? 1 : 0)); K.op(dice[m].g, a); K.op(dice[m].p, K.seg(T, 2.3 + m * .1, 2.55 + m * .1));
      }
    };
  }
});

})();
