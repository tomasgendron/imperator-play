/* Imperator card scene: moral_boost (generated from scenes_src/) */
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

K.reg('moral_boost', {
  duration: 3300, sound: 'cheer_imperator_c', soundAt: 800,
  cam: [[.6, 200, 160, 1.4], [1.4, 250, 300, 1.3], [2.1, 250, 420, 1.25], [2.9, 246, 347, 1.1]],
  shake: function (T) { var s = K.seg(T, .3, 1) * (1 - K.seg(T, 2.3, 2.9)); return [Math.sin(T * 11) * 2 * s, Math.sin(T * 17) * 2.5 * s, Math.sin(T * 7) * .4 * s]; },
  build: function (c, K) {
    var g = c.g, top = c.top, W = K.W, i;
    var rg = K.el(c.defs, 'radialGradient', { id: 'mbR' + c.uid }); K.el(rg, 'stop', { offset: 0, 'stop-color': '#fff2a8', 'stop-opacity': .95 }); K.el(rg, 'stop', { offset: 1, 'stop-color': '#ffd24a', 'stop-opacity': 0 });
    var rays = K.el(g, 'g'); for (i = 0; i < 14; i++) K.el(rays, 'path', { d: 'M0,0 L-22,-380 L22,-380Z', fill: '#fff0a0', opacity: .26, transform: 'rotate(' + (i * 360 / 14) + ')' });
    var halo = K.el(g, 'circle', { r: 150, fill: 'url(#mbR' + c.uid + ')' });
    var glint = K.el(g, 'g'); K.add(glint, '<path d="M0,-34 L5,-5 L34,0 L5,5 L0,34 L-5,5 L-34,0 L-5,-5Z" fill="#ffffff"/>');
    var heads = [[75, 300], [253, 270], [451, 300]];
    var plus = heads.map(function (h) { var t = K.el(g, 'text', { 'text-anchor': 'middle', 'font-size': 40, 'font-weight': 900, fill: '#ffe27a', stroke: '#6a3d06', 'stroke-width': 3, 'paint-order': 'stroke', 'font-family': 'Cinzel, serif', opacity: 0 }); t.textContent = '+1'; return t; });
    var shim = []; [[100, 520], [280, 520], [440, 540]].forEach(function (p) { shim.push(K.el(g, 'path', { d: 'M-14,-40 L10,-48 L14,40 L-10,48Z', fill: '#ffffff', opacity: 0, transform: 'translate(' + p[0] + ' ' + p[1] + ')' })); });
    var spk = []; for (i = 0; i < 14; i++) spk.push(K.el(g, 'circle', { r: 2.5 + K.rnd(i) * 2.5, fill: '#ffe27a', opacity: 0 }));
    var title = banner(K, top, '+1 TO EVERY DIE', W / 2, 42, 320);
    var dice = [], pipsSet = [[[0, 0]], [[-11, -11], [0, 0], [11, 11]], [[-11, -11], [11, -11], [0, 0], [-11, 11], [11, 11]], [[-11, -11], [11, -11], [-11, 11], [11, 11]]];
    for (i = 0; i < 4; i++) {
      var d = K.el(top, 'g'); K.el(d, 'rect', { x: -22, y: -22, width: 44, height: 44, rx: 8, fill: C.cream, stroke: C.dark, 'stroke-width': 3 });
      pipsSet[i].forEach(function (q) { K.el(d, 'circle', { cx: q[0], cy: q[1], r: 4.5, fill: C.red }); });
      var tx = K.el(d, 'text', { x: 0, y: -28, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 800, fill: C.goldL, stroke: C.dark, 'stroke-width': 1.2, 'font-family': 'Cinzel, serif' }); tx.textContent = '+1';
      dice.push({ g: d, p: tx });
    }
    return function (T) {
      K.tf(rays, 184, 90, T * 8); K.op(rays, K.seg(T, .4, 1.0) * (.55 + .45 * Math.sin(T * 6)));
      K.tf(halo, 184, 90, 0, 1 + .08 * Math.sin(T * 7)); K.op(halo, K.seg(T, .4, 1.0) * (1 - K.seg(T, 2.2, 2.9)) * .9);
      var gs = K.seg(T, .9, 1.4); K.tf(glint, 184, 70, T * 25, Math.sin(gs * Math.PI) * 2.0);
      for (var h = 0; h < 3; h++) {
        var a = K.seg(T, 1.0 + h * .22, 1.9 + h * .22), p = K.easeOut(a);
        K.tf(plus[h], heads[h][0], heads[h][1] - 20 - p * 90); K.op(plus[h], Math.sin(Math.min(a * 1.15, 1) * Math.PI) * 1.1);
        var sv = K.seg(T, 1.2 + h * .25, 1.8 + h * .25); shim[h].setAttribute('transform', 'translate(' + (K.lerp(-30, 30, sv) + [100, 280, 440][h]) + ' ' + [520, 520, 540][h] + ') rotate(18)'); K.op(shim[h], Math.sin(sv * Math.PI) * .6);
      }
      for (var i = 0; i < spk.length; i++) { var u = ((T * .6 + i / 14) % 1); spk[i].setAttribute('cx', 30 + K.rnd(i) * 430); spk[i].setAttribute('cy', 560 - u * 520); K.op(spk[i], Math.sin(u * Math.PI) * K.seg(T, .8, 1.3)); }
      K.tf(title, W / 2, 42 + (1 - K.easeOut(K.seg(T, 1.6, 1.9))) * -40); K.op(title, K.seg(T, 1.6, 1.85));
      for (var k = 0; k < 4; k++) { var s = K.seg(T, 1.95 + k * .12, 2.3 + k * .12); K.tf(dice[k].g, W / 2 - 105 + k * 70, 110, 0, K.back(s) * (s > 0 ? 1 : 0)); K.op(dice[k].g, s); K.op(dice[k].p, K.seg(T, 2.3 + k * .1, 2.55 + k * .1)); }
    };
  }
});

})();
