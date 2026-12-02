/* Imperator card scene: forced_march (generated from scenes_src/) */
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
    base: BASE,
    cut: function (parent, name, w, h) { var g = K.el(parent, 'g'); K.el(g, 'image', { href: BASE + 'scenes/cutouts/' + name + '.png', x: -w / 2, y: -h, width: w, height: h }); return g; },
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

K.reg('forced_march', {
  duration: 3700, sound: 'march_feet', soundAt: 1350,
  cam: [[.15, 170, 250, 1.15], [.95, 150, 205, 1.9], [2.4, 146, 215, 2.12], [3.3, 246, 347, 1.12]],
  shake: function (T) {
    var steps = [1.0, 1.17, 1.33, 1.5, 1.67, 1.83, 2.0, 2.15], d = 0, i;
    for (i = 0; i < steps.length; i++) { var u = T - steps[i]; if (u > 0 && u < .22) d += (i % 2 ? .7 : 1) * Math.exp(-u * 22) * Math.cos(u * 70); }
    return [d * 2.5, d * 7, d * .5];
  },
  build: function (c, K) {
    var top = c.top, g = c.g, W = K.W, i;
    var steps = [1.0, 1.17, 1.33, 1.5, 1.67, 1.83, 2.0, 2.15];
    var gr = K.el(c.defs, 'linearGradient', { id: 'fmG' + c.uid, x1: 0, y1: 0, x2: 0, y2: 1 });
    K.el(gr, 'stop', { offset: 0, 'stop-color': '#fff1b0' }); K.el(gr, 'stop', { offset: .55, 'stop-color': '#f0c24a' }); K.el(gr, 'stop', { offset: 1, 'stop-color': '#b97a1c' });
    var flash = K.el(top, 'rect', { x: -10, y: -10, width: W + 20, height: 720, fill: '#fff3c8', opacity: 0 });
    var dim = K.el(top, 'rect', { x: -10, y: -10, width: W + 20, height: 720, fill: '#1a0d06', opacity: 0 });
    var ring = K.el(top, 'ellipse', { cx: 246, cy: 350, rx: 10, ry: 10, fill: 'none', stroke: '#fff1b0', 'stroke-width': 8, opacity: 0 });
    var lines = []; for (i = 0; i < 14; i++) lines.push(K.el(top, 'path', { d: 'M0,0 L0,0', stroke: '#fff1b0', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0 }));
    var tg = K.el(top, 'g'), tsh = K.el(tg, 'g'), t1 = K.el(tg, 'g');
    var style = { 'text-anchor': 'middle', 'font-family': 'Cinzel, "Trajan Pro", "Times New Roman", serif', 'font-weight': 900, 'font-size': 82, 'letter-spacing': 2, 'stroke-linejoin': 'round' };
    var sh = K.el(tsh, 'text', Object.assign({ x: 5, y: 14, fill: '#000', opacity: .55, stroke: '#000', 'stroke-width': 12 }, style)); sh.textContent = 'MARCH!';
    var ol = K.el(t1, 'text', Object.assign({ x: 0, y: 8, fill: '#2a1206', stroke: '#2a1206', 'stroke-width': 13 }, style)); ol.textContent = 'MARCH!';
    var ft = K.el(t1, 'text', Object.assign({ x: 0, y: 8, fill: 'url(#fmG' + c.uid + ')', stroke: '#6b3a0a', 'stroke-width': 3 }, style)); ft.textContent = 'MARCH!';
    var title = banner(K, top, '3 ACTIONS', W / 2, 42, 240);
    var pips = []; for (i = 0; i < 3; i++) { var p = K.el(top, 'g'); K.el(p, 'circle', { r: 17, fill: '#3b0f0e', stroke: C.gold, 'stroke-width': 3 }); var f = K.el(p, 'circle', { r: 10, fill: C.goldL, opacity: 0 }); pips.push({ g: p, f: f }); }
    var plus = banner(K, top, '+1 GAME CARD', W / 2, 640, 270);
    var sp = []; for (i = 0; i < 10; i++) sp.push(K.el(g, 'circle', { r: 3, fill: '#fff1b0', opacity: 0 }));
    return function (T) {
      K.op(dim, K.seg(T, .5, 1.0) * .28 * (1 - K.seg(T, 2.8, 3.2)));
      // slam
      var s = K.seg(T, .92, 1.1), sc = K.lerp(3.4, 1, K.easeOut(s)), a = K.seg(T, .92, 1.0);
      var imp = 0, rot = 0, dx = 0, dy = 0;
      for (var k = 0; k < steps.length; k++) { var u = T - steps[k]; if (u > 0 && u < .24) { var e = Math.exp(-u * 20) * (k % 2 ? .75 : 1); imp += e; dx += Math.cos(u * 80 + k) * e * 7; dy += Math.sin(u * 70) * e * 9; rot += Math.cos(u * 60 + k * 2) * e * 2.2; } }
      var pulse = 1 + imp * .07, fade = 1 - K.seg(T, 3.0, 3.3);
      K.tf(tg, 246 + dx, 410 + dy, rot * (k % 2 ? 1 : 1) + (T < 1.1 ? -6 * (1 - s) : 0), sc * pulse); K.op(tg, a * fade);
      K.tf(tsh, 0, 0); K.op(flash, K.seg(T, 1.0, 1.04) * (1 - K.seg(T, 1.04, 1.28)) * .75);
      var r = K.seg(T, 1.02, 1.5); ring.setAttribute('rx', 20 + r * 330); ring.setAttribute('ry', 14 + r * 210); K.op(ring, (1 - r) * (r > 0 ? .9 : 0));
      for (var i = 0; i < lines.length; i++) { var ang = i / lines.length * Math.PI * 2 + .2, q = K.seg(T, 1.03, 1.45), r0 = 120 + q * 160, r1 = r0 + 60 * (1 - q) + 20; lines[i].setAttribute('d', 'M' + (246 + Math.cos(ang) * r0) + ',' + (350 + Math.sin(ang) * r0 * 1.3) + ' L' + (246 + Math.cos(ang) * r1) + ',' + (350 + Math.sin(ang) * r1 * 1.3)); K.op(lines[i], (1 - q) * (q > 0 ? 1 : 0)); }
      for (var j = 0; j < sp.length; j++) { var uu = ((T - 1.0) * .8 + j * .1); uu = uu - Math.floor(uu); sp[j].setAttribute('cx', 40 + K.rnd(j) * 430); sp[j].setAttribute('cy', 600 - uu * 560); K.op(sp[j], T > 1.0 ? Math.sin(uu * Math.PI) * .8 : 0); }
      K.tf(title, W / 2, 42 + (1 - K.easeOut(K.seg(T, 2.2, 2.5))) * -40); K.op(title, K.seg(T, 2.2, 2.45));
      for (var m = 0; m < 3; m++) { var q2 = K.seg(T, 2.4 + m * .2, 2.7 + m * .2); K.tf(pips[m].g, W / 2 - 40 + m * 40, 94, 0, K.back(q2) * (q2 > 0 ? 1 : 0)); K.op(pips[m].f, q2); }
      var c2 = K.seg(T, 2.8, 3.1); K.op(plus, c2); K.tf(plus, W / 2, 640 + (1 - K.easeOut(c2)) * 30, 0, K.back(c2) * (c2 > 0 ? 1 : 0));
    };
  }
});

})();
