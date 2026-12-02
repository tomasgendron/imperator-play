/* Imperator card scene: sneak_attack_sea (generated from scenes_src/) */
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

K.reg('sneak_attack_sea', {
  duration: 3300, sound: 'sea_whoosh', soundAt: 700,
  cam: [[.6, 190, 260, 1.3], [1.4, 170, 500, 1.4], [2.2, 260, 470, 1.25], [2.9, 246, 347, 1.1]],
  shake: function (T) { var s = K.seg(T, .2, .8); return [Math.sin(T * 3.1) * 3 * s, Math.sin(T * 4.3) * 5 * s, Math.sin(T * 3.6) * 1.1 * s]; },
  build: function (c, K) {
    var g = c.g, top = c.top, W = K.W, i;
    var rg = K.el(c.defs, 'radialGradient', { id: 'snR' + c.uid }); K.el(rg, 'stop', { offset: 0, 'stop-color': '#f8efcf', 'stop-opacity': .85 }); K.el(rg, 'stop', { offset: 1, 'stop-color': '#f8efcf', 'stop-opacity': 0 });
    var moon = K.el(g, 'circle', { cx: 406, cy: 65, r: 70, fill: 'url(#snR' + c.uid + ')' });
    var waves = [];
    for (i = 0; i < 6; i++) {
      var w = K.el(g, 'g'); var d = 'M-120,0 '; for (var x = -120; x < 640; x += 80) d += 'Q' + (x + 20) + ',-14 ' + (x + 40) + ',0 T' + (x + 80) + ',0 ';
      K.el(w, 'path', { d: d, fill: 'none', stroke: '#e6fbff', 'stroke-width': 3.5, 'stroke-linecap': 'round', opacity: .8 }); waves.push({ g: w, y: 545 + i * 26, k: i });
    }
    var foam = K.el(g, 'g');
    var dr = []; for (i = 0; i < 16; i++) dr.push(K.el(g, 'circle', { r: 3 + K.rnd(i) * 3, fill: '#e8fbff', opacity: 0 }));
    var run = []; for (i = 0; i < 3; i++) { var r = K.el(g, 'g'); K.add(r, legionary({ shield: true, spear: true })); run.push(r); }
    var spark = []; for (i = 0; i < 5; i++) spark.push(K.el(g, 'path', { d: 'M0,-8 L2,-2 L8,0 L2,2 L0,8 L-2,2 L-8,0 L-2,-2Z', fill: '#fff', opacity: 0 }));
    var title = banner(K, top, 'SEA ATTACK', W / 2, 42, 250);
    var tag = banner(K, top, 'REMOVE AFTER USE', W / 2, 640, 290);
    var spl = [[80, 600], [150, 612], [240, 640], [420, 570], [60, 640]];
    return function (T) {
      K.op(moon, .6 + .3 * Math.sin(T * 4));
      for (var i = 0; i < waves.length; i++) { var w = waves[i]; K.tf(w.g, ((T * (30 + i * 9)) % 80) * (i % 2 ? -1 : 1), w.y + Math.sin(T * 3 + i) * 3); K.op(w.g, K.seg(T, .1, .6) * (.9 - i * .08)); }

      for (var j = 0; j < dr.length; j++) { var s = spl[j % spl.length], u = ((T * 1.1 + j * .31) % 1), on = K.seg(T, .8, 1.3); dr[j].setAttribute('cx', s[0] + (K.rnd(j) - .5) * 70 * u); dr[j].setAttribute('cy', s[1] - Math.sin(u * Math.PI) * 38); K.op(dr[j], (1 - u) * .85 * on); }
      for (var k = 0; k < run.length; k++) { var v = K.seg(T, 1.1 + k * .3, 2.5 + k * .3), e = K.easeOut(v); K.tf(run[k], K.lerp(250 + k * 20, 430 - k * 24, e), K.lerp(560 + k * 8, 588 + k * 6, e) - Math.abs(Math.sin(T * 11 + k)) * 8, 0, .72); K.op(run[k], Math.sin(v * Math.PI) * 1.6); }
      for (var m = 0; m < spark.length; m++) { var sp = K.seg(T, 1.0 + m * .15, 1.4 + m * .15); K.tf(spark[m], 120 + m * 70, 400 + (m % 2) * 40 - sp * 20, 0, Math.sin(sp * Math.PI) * 1.8); K.op(spark[m], sp > 0 ? 1 : 0); }
      K.tf(title, W / 2, 42 + (1 - K.easeOut(K.seg(T, 1.7, 2.0))) * -40); K.op(title, K.seg(T, 1.7, 1.95));
      var t2 = K.seg(T, 2.3, 2.6); K.tf(tag, W / 2, 640 + (1 - K.easeOut(t2)) * 30, 0, K.back(t2) * (t2 > 0 ? 1 : 0)); K.op(tag, t2);
    };
  }
});

})();
