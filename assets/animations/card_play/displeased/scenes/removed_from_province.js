/* Rome Is Displeased v3: removed_from_province
   Painted face art stays as the base. Camera zooms/pans inside the art
   window; cut-outs of the painting (banner, thumb) move; flat overlays
   (native banner, falling laurel leaf, tags) sit on top. Title, border
   and text panel stay put. */
(function (root) {
  "use strict";
  var NAME = "removed_from_province";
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

  var ART = { x: 24, y: 144, w: 492, h: 695 };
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
  function easeIn(t) { return t * t; }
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
    var id = "ridmCut_" + cls.replace(/\W/g, "");
    return {
      html:
        '<g class="'+cls+'" data-cx="'+cx+'" data-cy="'+cy+'">' +
          '<g transform="translate('+(-cx)+','+(-cy)+')">' +
            '<clipPath id="'+id+'"><rect x="'+x+'" y="'+y+'" width="'+fw+'" height="'+fh+'" rx="'+(rx||8)+'"/></clipPath>' +
            '<g clip-path="url(#'+id+')">' +
              '<image href="'+face+'" xlink:href="'+face+'" x="'+(-ART.x)+'" y="'+(-ART.y)+'" width="540" height="1080"/>' +
            '</g>' +
          '</g>' +
        '</g>',
      cx: cx, cy: cy, x: x, y: y, w: fw, h: fh
    };
  }

  function nativeBanner() {
    return (
      '<g class="ridm-nbanner" opacity="0">' +
        '<path d="M4,8 L78,14 L72,108 L4,100 Z" fill="#5A6A28" stroke="#C4A06A" stroke-width="1.4"/>' +
        '<circle cx="40" cy="56" r="12" fill="none" stroke="#E8C878" stroke-width="2"/>' +
        '<circle cx="40" cy="56" r="3.5" fill="#E8C878"/>' +
      '</g>'
    );
  }

  function leaf() {
    return (
      '<g class="ridm-leaf">' +
        '<ellipse cx="0" cy="0" rx="7" ry="3.4" fill="#E8C040" stroke="#8A6A14" stroke-width=".7"/>' +
      '</g>'
    );
  }

  function build(container, face) {
    face = esc(face);
    var banner = cutout(face, "ridm-banner", 376, 330, 96, 104, 4);
    var thumb = cutout(face, "ridm-thumb", 24, 416, 118, 138, 16);
    var clipId = "ridmArt_" + NAME;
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
              /* wall patch that covers the original painted banner once it drops */
              '<g class="ridm-heal" opacity="0">' +
                '<rect x="354" y="186" width="100" height="108" rx="3" fill="#D2AE80"/>' +
              '</g>' +
              banner.html +
              thumb.html +
              nativeBanner() +
              /* prestige laurel in the upper left of the window, over the painted wreath area */
              '<g class="ridm-leaf-home">' + leaf() + '</g>' +
            '</g>' +
            '<g class="rid-hud" opacity="0">' +
              '<g transform="translate(246,90)">' +
                '<rect x="-180" y="-42" width="360" height="88" rx="6" fill="#1A0E08" stroke="#E0B44F" stroke-width="3"/>' +
                '<text x="0" y="-4" text-anchor="middle" font-family="CinzelRID,Cinzel,Georgia,serif" font-size="22" font-weight="700" fill="#E8C76A" letter-spacing="1.3">RETURNS TO NATIVES</text>' +
                '<text class="ridm-prestag" x="0" y="28" text-anchor="middle" font-family="CinzelRID,Cinzel,Georgia,serif" font-size="22" font-weight="700" fill="#F3E0A6" letter-spacing="1.4">–1 PRESTIGE</text>' +
              '</g>' +
            '</g>' +
          '</g>' +
        '</g>' +
      '</svg>';
    container.innerHTML = svg;
    var root = container.querySelector("svg");
    return {
      root: root,
      cam: root.querySelector(".rid-cam"),
      banner: root.querySelector(".ridm-banner"),
      thumb: root.querySelector(".ridm-thumb"),
      heal: root.querySelector(".ridm-heal"),
      nbanner: root.querySelector(".ridm-nbanner"),
      wreath: root.querySelector(".ridm-wreath"),
      leaf: root.querySelector(".ridm-leaf"),
      hud: root.querySelector(".rid-hud"),
      prestag: root.querySelector(".ridm-prestag"),
      bannerC: banner,
      thumbC: thumb
    };
  }

  function placeCut(el, cx, cy, ang, dx, dy, sc) {
    if (!el) return;
    sc = sc == null ? 1 : sc;
    el.setAttribute("transform",
      "translate("+(cx + (dx||0)).toFixed(2)+","+(cy + (dy||0)).toFixed(2)+") rotate("+(ang||0).toFixed(2)+") scale("+sc.toFixed(3)+")");
  }

  function render(dom, t) {
    /* modest zoom + slight pan toward the banner, keeping the emperor in frame */
    var z = 1 + 0.14 * easeOut(smooth01(400, 1300, t));
    var pan = 18 * easeOut(smooth01(700, 2000, t));
    var ox = 250 + pan, oy = 300;
    dom.cam.setAttribute("transform",
      "translate("+ox+","+oy+") scale("+z.toFixed(4)+") translate("+(-ox)+","+(-oy)+")");

    /* thumb gesture: a little wag, then a firmer hook backward */
    var wag = smooth01(600, 1000, t) * (1 - smooth01(2000, 2600, t));
    var hook = easeOut(smooth01(1000, 1800, t));
    var tang = Math.sin(t * 0.028) * 6 * wag - 8 * hook;
    var tdx = -3 * hook;
    var tdy = 2 * hook;
    placeCut(dom.thumb, dom.thumbC.cx, dom.thumbC.cy, tang, tdx, tdy);

    /* Roman banner tears and drops */
    var drop = easeIn(smooth01(1300, 2300, t));
    var dang = lerp(0, -32, drop);
    var ddy = lerp(0, 130, drop);
    var ddx = lerp(0, -12, drop);
    var dop = 1 - smooth01(0.75, 1, drop);
    placeCut(dom.banner, dom.bannerC.cx, dom.bannerC.cy, dang, ddx, ddy, lerp(1, 0.92, drop));
    if (dom.banner) dom.banner.setAttribute("opacity", dop.toFixed(3));
    if (dom.heal) dom.heal.setAttribute("opacity", smooth01(1500, 2000, t).toFixed(3));

    /* natives' green banner rises on the same pole */
    var rise = easeOut(smooth01(2000, 2800, t));
    if (dom.nbanner) {
      dom.nbanner.setAttribute("opacity", rise.toFixed(3));
      /* pole in art-local: face (430, 335) → (406, 191) */
      var sy = lerp(0.18, 1, rise);
      dom.nbanner.setAttribute("transform", "translate(404,188) scale(1,"+sy.toFixed(3)+")");
    }

    /* prestige wreath fades in over the painted laurel; one leaf falls */
    var fall = easeIn(smooth01(2200, 3300, t));
    var show = smooth01(1400, 1900, t);
    if (dom.leaf) {
      /* face ~ (230, 250) on the right of the painted laurel → art-local (206, 106) */
      var lx = 206 + 28 * fall;
      var ly = 106 + 120 * fall;
      var lang = 28 + 80 * fall;
      var lop = show * (1 - smooth01(0.72, 1, fall));
      dom.leaf.setAttribute("transform", "translate("+lx.toFixed(1)+","+ly.toFixed(1)+") rotate("+lang.toFixed(1)+")");
      dom.leaf.setAttribute("opacity", lop.toFixed(3));
    }

    if (dom.hud) dom.hud.setAttribute("opacity", smooth01(2400, 2900, t).toFixed(3));
    if (dom.prestag) dom.prestag.setAttribute("opacity", smooth01(2700, 3100, t).toFixed(3));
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
      duration: DURATION,
      seek: function (ms) { render(built, clamp(ms, 0, DURATION)); return inst; },
      stop: function () {
        inst.playing = false;
        if (inst.raf) cancelAnimationFrame(inst.raf);
        inst.raf = 0;
        if (inst.audio) { try { inst.audio.pause(); inst.audio.currentTime = 0; } catch (e) {} }
        return inst;
      },
      destroy: function () { destroyInst(inst); store.delete(container); },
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

  function seek(container, ms) {
    var inst = store.get(container);
    if (!inst) inst = prepare(container, { muted: true });
    inst.seek(ms);
  }

  function stop(container) {
    var inst = store.get(container);
    if (inst) inst.destroy();
  }

  root.RIDScenes = root.RIDScenes || {};
  root.RIDScenes[NAME] = { duration: DURATION, play: play, prepare: prepare, seek: seek, stop: stop, destroy: stop };
})(typeof window !== "undefined" ? window : this);
