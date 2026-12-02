/* Rome Is Displeased v3: confiscates_gold
   Painted face stays as the base. Camera zooms inside the art window;
   cut-outs of the emperor's hands, head and coin pile move; painted
   legionary sprites (cropped from steals_troops) carry coins away.
   Title, border and text panel stay put. Nothing spills off the card. */
(function (root) {
  "use strict";
  var NAME = "confiscates_gold";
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

  /* Cut-out of the face, in art-local pixels (origin = art window top-left).
     Outer group is translated to (cx,cy) so render() can rotate/nudge around the centre. */
  function cutout(face, cls, fx, fy, fw, fh, rx) {
    var x = fx - ART.x, y = fy - ART.y;
    var cx = x + fw / 2, cy = y + fh / 2;
    var id = "ridcCut_" + cls.replace(/\W/g, "");
    return {
      html:
        '<g class="'+cls+'" data-cx="'+cx+'" data-cy="'+cy+'">' +
          '<g transform="translate('+(-cx)+','+(-cy)+')">' +
            '<clipPath id="'+id+'"><rect x="'+x+'" y="'+y+'" width="'+fw+'" height="'+fh+'" rx="'+(rx||12)+'"/></clipPath>' +
            '<g clip-path="url(#'+id+')">' +
              '<image href="'+face+'" xlink:href="'+face+'" x="'+(-ART.x)+'" y="'+(-ART.y)+'" width="540" height="1080"/>' +
            '</g>' +
          '</g>' +
        '</g>',
      cx: cx, cy: cy
    };
  }

  function coinCut(face, cls, fx, fy, r) {
    var x = fx - ART.x, y = fy - ART.y;
    var id = "ridcCoin_" + cls.replace(/\W/g, "");
    return {
      html:
        '<g class="'+cls+'" data-x="'+x+'" data-y="'+y+'">' +
          '<g transform="translate('+(-x)+','+(-y)+')">' +
            '<clipPath id="'+id+'"><circle cx="'+x+'" cy="'+y+'" r="'+r+'"/></clipPath>' +
            '<g clip-path="url(#'+id+')">' +
              '<image href="'+face+'" xlink:href="'+face+'" x="'+(-ART.x)+'" y="'+(-ART.y)+'" width="540" height="1080"/>' +
            '</g>' +
          '</g>' +
        '</g>',
      x: x, y: y, r: r
    };
  }

  /* Painted coin centres in face pixels (from the pile / table / hang). */
  var COINS = [
    { fx: 80,  fy: 800, r: 22 },
    { fx: 444, fy: 812, r: 20 },
    { fx: 484, fy: 764, r: 22 },
    { fx: 64,  fy: 748, r: 20 },
    { fx: 140, fy: 748, r: 18 },
    { fx: 224, fy: 748, r: 18 },
    { fx: 400, fy: 736, r: 18 },
    { fx: 280, fy: 720, r: 18 }
  ];

  function sparkle(cls) {
    return '<g class="'+cls+'" opacity="0">' +
      '<circle r="3.2" fill="#F3E0A6"/>' +
      '<circle r="1.4" fill="#fff8d0"/>' +
      '</g>';
  }

  function build(container, face) {
    face = esc(face);
    var sprL = esc(BASE + "../sprites/troop_steals_left.png");
    var head = cutout(face, "ridc-head", 130, 144, 300, 300, 40);
    var handL = cutout(face, "ridc-handL", 88, 540, 150, 140, 28);
    var handR = cutout(face, "ridc-handR", 268, 540, 160, 140, 28);
    var pile  = cutout(face, "ridc-pile", 70, 500, 400, 250, 30);
    var i, coinsHtml = "", coinData = [];
    for (i = 0; i < COINS.length; i++) {
      var c = coinCut(face, "ridc-coin"+i, COINS[i].fx, COINS[i].fy, COINS[i].r);
      coinsHtml += c.html;
      coinData.push(c);
    }
    var clipId = "ridcArt_" + NAME;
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
              head.html +
              pile.html +
              handL.html +
              handR.html +
              sparkle("ridc-sp1") + sparkle("ridc-sp2") + sparkle("ridc-sp3") +
            '</g>' +
            /* troops live in window space so they don't get the pile zoom twice; still clipped */
            '<g class="ridc-troops">' +
              '<g class="ridc-t1"><image href="'+sprL+'" xlink:href="'+sprL+'" x="-130" y="-639" width="261" height="639"/></g>' +
              '<g class="ridc-t2"><image href="'+sprL+'" xlink:href="'+sprL+'" x="-130" y="-639" width="261" height="639"/></g>' +
              '<g class="ridc-t3"><image href="'+sprL+'" xlink:href="'+sprL+'" x="-130" y="-639" width="261" height="639"/></g>' +
              '<g class="ridc-coins">'+coinsHtml+'</g>' +
            '</g>' +
            '<g class="rid-hud" opacity="0">' +
              '<g transform="translate(70,62)">' +
                '<rect x="-50" y="-24" width="100" height="48" rx="5" fill="#2A1A10" stroke="#E0B44F" stroke-width="2.2" opacity="0.92"/>' +
                '<text x="0" y="-2" text-anchor="middle" font-family="CinzelRID,Cinzel,Georgia,serif" font-size="11" font-weight="700" fill="#E0B44F" letter-spacing="2">GOLD</text>' +
                '<text class="ridc-count" x="0" y="20" text-anchor="middle" font-family="CinzelRID,Cinzel,Georgia,serif" font-size="22" font-weight="700" fill="#F3E0A6">8</text>' +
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
      head: root.querySelector(".ridc-head"),
      handL: root.querySelector(".ridc-handL"),
      handR: root.querySelector(".ridc-handR"),
      pile: root.querySelector(".ridc-pile"),
      hud: root.querySelector(".rid-hud"),
      count: root.querySelector(".ridc-count"),
      t1: root.querySelector(".ridc-t1"),
      t2: root.querySelector(".ridc-t2"),
      t3: root.querySelector(".ridc-t3"),
      coins: root.querySelectorAll(".ridc-coins > g"),
      coinData: coinData,
      headC: head, handLC: handL, handRC: handR, pileC: pile,
      sp: [root.querySelector(".ridc-sp1"), root.querySelector(".ridc-sp2"), root.querySelector(".ridc-sp3")]
    };
  }

  function placeCut(el, cx, cy, ang, dx, dy, sc) {
    if (!el) return;
    var s = (sc == null || sc === 1) ? "" : " scale(" + sc.toFixed(3) + ")";
    el.setAttribute("transform",
      "translate("+(cx + (dx||0)).toFixed(2)+","+(cy + (dy||0)).toFixed(2)+") rotate("+(ang||0).toFixed(2)+")" + s);
  }

  function render(dom, t) {
    var z = 1 + 0.14 * easeOut(smooth01(400, 1100, t));
    var ox = 246, oy = 470;
    dom.cam.setAttribute("transform",
      "translate("+ox+","+oy+") scale("+z.toFixed(4)+") translate("+(-ox)+","+(-oy)+")");

    /* head breathes / sways */
    var live = smooth01(400, 900, t);
    var sway = Math.sin(t * 0.0055) * 1.6 * live;
    placeCut(dom.head, dom.headC.cx, dom.headC.cy, sway * 0.15, sway * 0.4, 1.2 * live);

    /* hands hug the pile inward */
    var hug = easeOut(smooth01(900, 2200, t));
    placeCut(dom.handL, dom.handLC.cx, dom.handLC.cy, 2.5 * hug, 10 * hug, 5 * hug);
    placeCut(dom.handR, dom.handRC.cx, dom.handRC.cy, -2.5 * hug, -10 * hug, 5 * hug);

    /* pile settles a little as coins leave */
    var settle = easeOut(smooth01(1600, 2800, t));
    placeCut(dom.pile, dom.pileC.cx, dom.pileC.cy, 0, 0, 6 * settle, 1 - 0.035 * settle);

    /* HUD */
    var hop = smooth01(700, 1200, t);
    if (dom.hud) dom.hud.setAttribute("opacity", hop.toFixed(3));
    if (dom.count) dom.count.textContent = (t < 2300) ? "8" : "4";

    /* sparkles on the pile */
    var spPos = [[200, 560], [300, 540], [160, 620]];
    var i, sp, tw;
    for (i = 0; i < dom.sp.length; i++) {
      sp = dom.sp[i];
      if (!sp) continue;
      tw = 0.5 + 0.5 * Math.sin(t * 0.014 + i * 1.7);
      var sop = smooth01(800, 1300, t) * (1 - smooth01(2800, 3600, t)) * tw;
      sp.setAttribute("opacity", sop.toFixed(3));
      sp.setAttribute("transform", "translate("+spPos[i][0]+","+spPos[i][1]+") scale("+(0.8+tw*0.5).toFixed(2)+")");
    }

    /* painted troops walk in along the table, then escort coins out */
    /* art-local; feet on the marble (~y 656 = face 800) */
    var yFoot = 656;
    function placeTroop(el, x0, x1, y, sc, delay, flip) {
      if (!el) return;
      var p = easeOut(smooth01(900 + delay, 4000 + delay, t));
      var x = lerp(x0, x1, p);
      var bob = Math.sin((t * 0.014) + delay * 0.01) * 3.2 * (p > 0.02 && p < 0.98 ? 1 : 0);
      var fl = flip ? " scale(" + (-sc) + "," + sc + ")" : " scale(" + sc + ")";
      el.setAttribute("transform", "translate("+x.toFixed(1)+","+(y+bob).toFixed(1)+")" + fl);
    }
    /* start fully off the left of the window so t=0 is pure card art */
    placeTroop(dom.t1, -160,  540, yFoot, 0.46, 200, false);
    placeTroop(dom.t2, -280,  455, yFoot + 8, 0.42, 420, false);
    placeTroop(dom.t3, -400,  370, yFoot + 4, 0.39, 620, false);

    /* coins: hold, then arc toward a carry point on t2, then ride out with the column */
    var t2p = easeOut(smooth01(1320, 4420, t));
    var t2x = lerp(-280, 455, t2p);
    var t2y = yFoot - 100;
    for (i = 0; i < dom.coins.length; i++) {
      var el = dom.coins[i];
      var cd = dom.coinData[i];
      var fly = easeOut(smooth01(1600 + i * 80, 2400 + i * 80, t));
      var hx = t2x + (i % 4 - 1.5) * 18;
      var hy = t2y + Math.floor(i / 4) * 16 - 6;
      var x = lerp(cd.x, hx, fly);
      var y = lerp(cd.y, hy, fly);
      y -= Math.sin(fly * Math.PI) * 48;
      var sc = lerp(1, 1.15, fly);
      el.setAttribute("transform", "translate("+x.toFixed(1)+","+y.toFixed(1)+") scale("+sc.toFixed(3)+")");
    }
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
