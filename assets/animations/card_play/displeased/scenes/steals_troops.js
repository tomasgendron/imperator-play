/* Rome Is Displeased v3: steals_troops
   Painted face stays as the base. Camera pans/zooms with the march;
   cut-outs of the painted praetorians bob and step forward; a column
   of painted legionary sprites (cropped from this card) marches into
   a Roma gate. Title, border and text panel stay put. */
(function (root) {
  "use strict";
  var NAME = "steals_troops";
  var DURATION = 4000;
  var BASE = (function () {
    var s = document.currentScript;
    if (s && s.src) return s.src.replace(/[^/]+$/, "");
    var list = document.getElementsByTagName("script");
    for (var i = list.length - 1; i >= 0; i--) {
      if (list[i].src && list[i].src.indexOf(NAME + ".js") !== -1) {
        return list[i].src.replace(/[^/]+$/, "");
      }
    }
    return "";
  })();

  var ART = { x: 24, y: 144, w: 492, h: 694 };
  var CARD = { x: 345, y: 0, w: 270, h: 540 };
  var WIN = {
    x: CARD.x + ART.x * 0.5,
    y: CARD.y + ART.y * 0.5,
    w: ART.w * 0.5,
    h: ART.h * 0.5
  };

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth01(a, b, x) {
    var t = clamp((x - a) / (b - a || 1), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function easeOut(t) { return 1 - (1 - t) * (1 - t); }
  function defaultFace() { return BASE + "../faces/" + NAME + ".png"; }
  function soundUrls() {
    return { ogg: BASE + "../sounds/" + NAME + "_v2.ogg", mp3: BASE + "../sounds/" + NAME + "_v2.mp3" };
  }
  function ensureFont() {
    if (document.getElementById("rid-cinzel-face")) return;
    var st = document.createElement("style");
    st.id = "rid-cinzel-face";
    st.textContent = "@font-face{font-family:'CinzelRID';src:url('"+BASE+"../fonts/Cinzel-VariableFont_wght.ttf') format('truetype');font-weight:400 900;}";
    document.head.appendChild(st);
  }
  function esc(u) { return String(u).replace(/&/g, "&amp;").replace(/"/g, "&quot;"); }

  function cutout(face, cls, fx, fy, fw, fh, rx) {
    var x = fx - ART.x, y = fy - ART.y;
    var cx = x + fw / 2, cy = y + fh / 2;
    var id = "ridsCut_" + cls.replace(/\W/g, "");
    return {
      html:
        '<g class="'+cls+'" data-cx="'+cx+'" data-cy="'+cy+'">' +
          '<g transform="translate('+(-cx)+','+(-cy)+')">' +
            '<clipPath id="'+id+'"><rect x="'+x+'" y="'+y+'" width="'+fw+'" height="'+fh+'" rx="'+(rx||16)+'"/></clipPath>' +
            '<g clip-path="url(#'+id+')">' +
              '<image href="'+face+'" xlink:href="'+face+'" x="'+(-ART.x)+'" y="'+(-ART.y)+'" width="540" height="1080"/>' +
            '</g>' +
          '</g>' +
        '</g>',
      cx: cx, cy: cy
    };
  }

  function gate() {
    return (
      '<g class="rids-gate" opacity="0">' +
        '<path d="M-70,90 L-70,-8 L70,-8 L70,90 Z" fill="#C4B8A4" stroke="#6A5C4C" stroke-width="2.2"/>' +
        '<rect x="-78" y="-28" width="22" height="20" fill="#B8AC98" stroke="#6A5C4C" stroke-width="1.2"/>' +
        '<rect x="-36" y="-28" width="22" height="20" fill="#B8AC98" stroke="#6A5C4C" stroke-width="1.2"/>' +
        '<rect x="6" y="-28" width="22" height="20" fill="#B8AC98" stroke="#6A5C4C" stroke-width="1.2"/>' +
        '<rect x="48" y="-28" width="22" height="20" fill="#B8AC98" stroke="#6A5C4C" stroke-width="1.2"/>' +
        '<path d="M-40,90 L-40,28 Q0,-4 40,28 L40,90 Z" fill="#1A140C" opacity="0.72"/>' +
        '<path d="M-42,28 Q0,-8 42,28 L42,18 Q0,-20 -42,18 Z" fill="#D4C4A4" stroke="#E0B44F" stroke-width="2.2"/>' +
        '<text x="0" y="16" text-anchor="middle" font-family="CinzelRID,Cinzel,Georgia,serif" font-weight="700" font-size="15" letter-spacing="2.4" fill="#8A6418">ROMA</text>' +
      '</g>'
    );
  }

  function troopImg(cls, href, w, h) {
    return '<g class="'+cls+'"><image href="'+href+'" xlink:href="'+href+'" x="'+(-w/2)+'" y="'+(-h)+'" width="'+w+'" height="'+h+'"/></g>';
  }

  function build(container, face) {
    face = esc(face);
    var sprL = esc(BASE + "../sprites/troop_steals_left.png");
    var col = cutout(face, "rids-col", 24, 176, 492, 662, 8);
    var clipId = "ridsArt_" + NAME;
    var svg =
      '<svg viewBox="0 0 960 540" width="100%" height="100%" style="display:block;background:#140c0a" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
        '<rect width="960" height="540" fill="#140c0a"/>' +
        '<image class="rid-card" href="'+face+'" xlink:href="'+face+'" x="'+CARD.x+'" y="'+CARD.y+'" width="'+CARD.w+'" height="'+CARD.h+'"/>' +
        '<defs>' +
          '<clipPath id="'+clipId+'"><rect x="'+WIN.x+'" y="'+WIN.y+'" width="'+WIN.w+'" height="'+WIN.h+'"/></clipPath>' +
        '</defs>' +
        '<g clip-path="url(#'+clipId+')">' +
          '<g transform="translate('+WIN.x+','+WIN.y+') scale(0.5)">' +
            '<g class="rid-cam">' +
              '<image href="'+face+'" xlink:href="'+face+'" x="'+(-ART.x)+'" y="'+(-ART.y)+'" width="540" height="1080"/>' +
              /* cream heal revealed as the painted column steps right */
              '<rect class="rids-heal" x="0" y="0" width="200" height="694" fill="#FBDBA9" opacity="0"/>' +
              col.html +
            '</g>' +
            gate() +
            '<g class="rids-column">' +
              troopImg("rids-c1", sprL, 261, 639) +
              troopImg("rids-c2", sprL, 261, 639) +
              troopImg("rids-c3", sprL, 261, 639) +
              troopImg("rids-c4", sprL, 261, 639) +
            '</g>' +
          '</g>' +
        '</g>' +
      '</svg>';
    container.innerHTML = svg;
    var root = container.querySelector("svg");
    return {
      root: root,
      cam: root.querySelector(".rid-cam"),
      heal: root.querySelector(".rids-heal"),
      col: root.querySelector(".rids-col"),
      gate: root.querySelector(".rids-gate"),
      c1: root.querySelector(".rids-c1"),
      c2: root.querySelector(".rids-c2"),
      c3: root.querySelector(".rids-c3"),
      c4: root.querySelector(".rids-c4"),
      colC: col
    };
  }

  function placeCut(el, cx, cy, ang, dx, dy) {
    if (!el) return;
    el.setAttribute("transform",
      "translate("+(cx + (dx||0)).toFixed(2)+","+(cy + (dy||0)).toFixed(2)+") rotate("+(ang||0).toFixed(2)+")");
  }

  function render(dom, t) {
    /* zoom + pan right, as if we walk with the column toward Roma */
    var z = 1 + 0.12 * easeOut(smooth01(400, 1200, t));
    var pan = 36 * easeOut(smooth01(800, 2800, t));
    var ox = 246 + pan, oy = 400;
    dom.cam.setAttribute("transform",
      "translate("+ox+","+oy+") scale("+z.toFixed(4)+") translate(" + (-(246)) + ","+(-oy)+")");

    var live = smooth01(400, 900, t);
    var step = easeOut(smooth01(900, 2800, t));
    var bob = function (phase) {
      return Math.sin(t * 0.012 + phase) * 3.4 * live;
    };

    /* the painted column takes a short step forward (right) and bobs together */
    var dx = 12 * step;
    placeCut(dom.col, dom.colC.cx, dom.colC.cy, 0, dx, bob(0));

    if (dom.heal) {
      dom.heal.setAttribute("opacity", (0.9 * step).toFixed(3));
      dom.heal.setAttribute("transform", "translate(" + (4 * step) + ",0)");
    }

    /* Roma gate on the right, mid-height of the window */
    var gop = smooth01(900, 1600, t);
    if (dom.gate) {
      dom.gate.setAttribute("opacity", gop.toFixed(3));
      dom.gate.setAttribute("transform", "translate(455, 605) scale(1.12)");
    }

    /* little painted troops: a parallax column marching into the gate */
    var yFoot = 660;
    function placeTroop(el, x0, x1, y, sc, delay) {
      if (!el) return;
      var p = easeOut(smooth01(800 + delay, 3900 + delay, t));
      var x = lerp(x0, x1, p);
      var b = Math.sin((t * 0.014) + delay * 0.01) * 3.0 * (p > 0.02 && p < 0.98 ? 1 : 0);
      el.setAttribute("transform", "translate("+x.toFixed(1)+","+(y+b).toFixed(1)+") scale("+sc+")");
    }
    /* start fully off the left so t=0 is the untouched painting */
    placeTroop(dom.c1, -160, 430, yFoot,      0.40, 0);
    placeTroop(dom.c2, -260, 360, yFoot + 8,  0.36, 220);
    placeTroop(dom.c3, -360, 300, yFoot + 4,  0.33, 420);
    placeTroop(dom.c4, -460, 240, yFoot + 12, 0.30, 620);
  }

  var store = new WeakMap();

  function destroyInst(inst) {
    if (!inst) return;
    inst.playing = false;
    if (inst.raf) cancelAnimationFrame(inst.raf);
    inst.raf = 0;
    if (inst.audio) {
      try { inst.audio.pause(); inst.audio.src = ""; } catch (e) {}
      inst.audio = null;
    }
    if (inst.container) inst.container.innerHTML = "";
  }

  function prepare(container, opts) {
    opts = opts || {};
    var prev = store.get(container);
    if (prev) destroyInst(prev);
    ensureFont();
    container.innerHTML = "";
    var face = opts.face || defaultFace();
    var built = build(container, face);
    var inst = {
      container: container,
      dom: built,
      face: face,
      muted: !!opts.muted,
      playing: false,
      raf: 0,
      audio: null,
      seek: function (ms) { render(built, clamp(ms, 0, DURATION)); },
      stop: function () {
        inst.playing = false;
        if (inst.raf) cancelAnimationFrame(inst.raf);
        inst.raf = 0;
        if (inst.audio) {
          try { inst.audio.pause(); } catch (e) {}
        }
      },
      destroy: function () {
        destroyInst(inst);
        store.delete(container);
      },
      replay: function () { return play(container, opts); }
    };
    render(built, 0);
    store.set(container, inst);
    return inst;
  }

  function playAudio(inst) {
    if (inst.muted) return;
    var urls = soundUrls();
    var a = new Audio();
    a.preload = "auto";
    var o = document.createElement("source"); o.src = urls.ogg; o.type = "audio/ogg";
    var m = document.createElement("source"); m.src = urls.mp3; m.type = "audio/mpeg";
    a.appendChild(o); a.appendChild(m);
    a.volume = 0.85;
    var p = a.play();
    if (p && p.catch) p.catch(function () {});
    inst.audio = a;
  }

  function play(container, opts) {
    opts = opts || {};
    var inst = prepare(container, opts);
    playAudio(inst);
    inst.playing = true;
    var t0 = performance.now();
    return new Promise(function (resolve) {
      function tick(now) {
        if (!inst.playing) { resolve(); return; }
        var ms = now - t0;
        render(inst.dom, Math.min(ms, DURATION));
        if (ms >= DURATION) {
          inst.playing = false;
          render(inst.dom, DURATION);
          resolve();
          return;
        }
        inst.raf = requestAnimationFrame(tick);
      }
      inst.raf = requestAnimationFrame(tick);
    });
  }

  root.RIDScenes = root.RIDScenes || {};
  root.RIDScenes[NAME] = {
    duration: DURATION,
    play: play,
    prepare: prepare
  };
})(typeof window !== "undefined" ? window : this);
