/* Rome Is Displeased v3: recalled_to_rome
   Painted face art stays as the base. Camera zooms/pans inside the art
   window; cut-outs of the painting (scroll, arm, general) move; flat
   overlays (Roma gate, perk glow, tag) sit on top. Title, border and
   text panel stay put. */
(function (root) {
  "use strict";
  var NAME = "recalled_to_rome";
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

  /* A cut-out of the face, in art-local pixels (origin = art window top-left).
     Outer group is translated to (cx,cy) so render() can rotate/nudge around the centre. */
  function cutout(face, cls, fx, fy, fw, fh, rx) {
    var x = fx - ART.x, y = fy - ART.y;
    var cx = x + fw / 2, cy = y + fh / 2;
    var id = "ridrCut_" + cls.replace(/\W/g, "");
    return {
      html:
        '<g class="'+cls+'" data-cx="'+cx+'" data-cy="'+cy+'">' +
          '<g transform="translate('+(-cx)+','+(-cy)+')">' +
            '<clipPath id="'+id+'"><rect x="'+x+'" y="'+y+'" width="'+fw+'" height="'+fh+'" rx="'+(rx||10)+'"/></clipPath>' +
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
      '<g class="ridr-gate" opacity="0">' +
        '<g transform="translate(0,0)">' +
          '<path d="M-86,68 L-86,-8 L86,-8 L86,68 Z" fill="#A89470" stroke="#4A3A22" stroke-width="2.4"/>' +
          '<rect x="-86" y="-26" width="24" height="20" fill="#B8A078" stroke="#4A3A22" stroke-width="1.3"/>' +
          '<rect x="-34" y="-26" width="24" height="20" fill="#B8A078" stroke="#4A3A22" stroke-width="1.3"/>' +
          '<rect x="10" y="-26" width="24" height="20" fill="#B8A078" stroke="#4A3A22" stroke-width="1.3"/>' +
          '<rect x="62" y="-26" width="24" height="20" fill="#B8A078" stroke="#4A3A22" stroke-width="1.3"/>' +
          '<path d="M-46,68 L-46,22 Q0,-6 46,22 L46,68 Z" fill="#1A100C"/>' +
          '<g class="ridr-door-l">' +
            '<rect x="-46" y="22" width="46" height="46" fill="#4A2C18" stroke="#2A180C" stroke-width="1.5"/>' +
            '<circle cx="-8" cy="46" r="3.4" fill="#E0B44F"/>' +
          '</g>' +
          '<g class="ridr-door-r">' +
            '<rect x="0" y="22" width="46" height="46" fill="#5A3420" stroke="#2A180C" stroke-width="1.5"/>' +
            '<circle cx="8" cy="46" r="3.4" fill="#E0B44F"/>' +
          '</g>' +
          '<path d="M-48,22 Q0,-10 48,22 L48,12 Q0,-22 -48,12 Z" fill="#C4B08A" stroke="#E0B44F" stroke-width="2.6"/>' +
          '<text x="0" y="14" text-anchor="middle" font-family="CinzelRID,Cinzel,Palatino,serif" font-weight="700" font-size="16" letter-spacing="2.2" fill="#E8C76A">ROMA</text>' +
        '</g>' +
      '</g>'
    );
  }

  function build(container, face) {
    face = esc(face);
    var gen = cutout(face, "ridr-gen", 28, 236, 248, 300, 18);
    var arm = cutout(face, "ridr-arm", 228, 412, 130, 115, 16);
    var scroll = cutout(face, "ridr-scroll", 176, 536, 228, 278, 14);
    var clipId = "ridrArt_" + NAME;
    var svg =
      '<svg viewBox="0 0 960 540" width="100%" height="100%" style="display:block;background:#140c0a" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
        '<rect width="960" height="540" fill="#140c0a"/>' +
        '<image class="rid-card" href="'+face+'" xlink:href="'+face+'" x="'+CARD.x+'" y="'+CARD.y+'" width="'+CARD.w+'" height="'+CARD.h+'"/>' +
        '<defs>' +
          '<clipPath id="'+clipId+'"><rect x="'+WIN.x+'" y="'+WIN.y+'" width="'+WIN.w+'" height="'+WIN.h+'"/></clipPath>' +
          '<radialGradient id="ridrGlow" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="#F6E080" stop-opacity=".7"/>' +
            '<stop offset="70%" stop-color="#E0B44F" stop-opacity=".15"/>' +
            '<stop offset="100%" stop-color="#E0B44F" stop-opacity="0"/>' +
          '</radialGradient>' +
        '</defs>' +
        '<g clip-path="url(#'+clipId+')">' +
          '<g transform="translate('+WIN.x+','+WIN.y+') scale(0.5)">' +
            '<g class="rid-cam">' +
              '<image href="'+face+'" xlink:href="'+face+'" x="'+(-ART.x)+'" y="'+(-ART.y)+'" width="540" height="1080"/>' +
              /* sky heal behind the general, revealed as he is pulled */ 
              '<ellipse class="ridr-heal" cx="110" cy="220" rx="130" ry="170" fill="#E8B45E" opacity="0"/>' +
              gen.html +
              arm.html +
              scroll.html +
              '<ellipse class="ridr-aura" cx="130" cy="250" rx="150" ry="200" fill="url(#ridrGlow)" opacity="0"/>' +
            '</g>' +
            gate() +
            '<g class="rid-hud" opacity="0">' +
              '<g transform="translate(246,648)">' +
                '<rect x="-178" y="-32" width="356" height="64" rx="6" fill="#1A0E08" stroke="#E0B44F" stroke-width="3"/>' +
                '<text x="0" y="12" text-anchor="middle" font-family="CinzelRID,Cinzel,Georgia,serif" font-size="26" font-weight="700" fill="#E8C76A" letter-spacing="2">CANNOT LEAVE</text>' +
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
      gen: root.querySelector(".ridr-gen"),
      arm: root.querySelector(".ridr-arm"),
      scroll: root.querySelector(".ridr-scroll"),
      heal: root.querySelector(".ridr-heal"),
      aura: root.querySelector(".ridr-aura"),
      gate: root.querySelector(".ridr-gate"),
      doorL: root.querySelector(".ridr-door-l"),
      doorR: root.querySelector(".ridr-door-r"),
      hud: root.querySelector(".rid-hud"),
      genC: gen, armC: arm, scrollC: scroll
    };
  }

  function placeCut(el, cx, cy, ang, dx, dy) {
    if (!el) return;
    el.setAttribute("transform",
      "translate("+(cx + (dx||0)).toFixed(2)+","+(cy + (dy||0)).toFixed(2)+") rotate("+(ang||0).toFixed(2)+")");
  }

  function render(dom, t) {
    var z = 1 + 0.18 * easeOut(smooth01(400, 1200, t));
    var ox = 240, oy = 310;
    dom.cam.setAttribute("transform",
      "translate("+ox+","+oy+") scale("+z.toFixed(4)+") translate("+(-ox)+","+(-oy)+")");

    /* general pulled a few pixels toward the praetorian */
    var pull = easeOut(smooth01(1100, 2300, t));
    var gdx = 7 * pull, gdy = 2 * pull;
    placeCut(dom.gen, dom.genC.cx, dom.genC.cy, 0, gdx, gdy);
    if (dom.heal) dom.heal.setAttribute("opacity", (0.85 * pull).toFixed(3));

    /* arm tugs */
    var tug = Math.sin(t * 0.012) * 2.2 * smooth01(800, 1200, t) * (1 - smooth01(2600, 3200, t));
    var adx = 5 * pull + tug;
    placeCut(dom.arm, dom.armC.cx, dom.armC.cy, -3 * pull + tug * 0.4, adx, 1.5 * pull);

    /* scroll shakes, then settles as they "accept" the summons */
    var shakeAmt = smooth01(700, 1100, t) * (1 - smooth01(2400, 3000, t));
    var sh = Math.sin(t * 0.042) * 3.4 * shakeAmt;
    var sv = Math.sin(t * 0.031) * 2.0 * shakeAmt;
    placeCut(dom.scroll, dom.scrollC.cx, dom.scrollC.cy, sh, 2 * pull, sv);

    /* perk glow appears, then dies */
    var auraIn = smooth01(500, 1100, t);
    var auraOut = smooth01(2400, 3400, t);
    if (dom.aura) {
      dom.aura.setAttribute("opacity", (0.85 * auraIn * (1 - auraOut)).toFixed(3));
      dom.aura.setAttribute("transform", "translate("+gdx+","+gdy+")");
    }

    /* Roma gate, fixed in the upper-left of the art window, then doors close */
    var gop = smooth01(1400, 2100, t);
    if (dom.gate) {
      dom.gate.setAttribute("opacity", gop.toFixed(3));
      dom.gate.setAttribute("transform", "translate(108,68) scale(1.18)");
    }
    var shut = easeOut(smooth01(2500, 3300, t));
    var sx = 0.1 + 0.9 * shut;
    if (dom.doorL) dom.doorL.setAttribute("transform", "translate(-46,0) scale("+sx.toFixed(3)+",1) translate(46,0)");
    if (dom.doorR) dom.doorR.setAttribute("transform", "translate(46,0) scale("+sx.toFixed(3)+",1) translate(-46,0)");

    if (dom.hud) dom.hud.setAttribute("opacity", smooth01(2600, 3100, t).toFixed(3));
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
