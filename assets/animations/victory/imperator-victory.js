/* Imperator — victory & conquest overlay animations
   Self-contained. No CDN, no build step.
   ImperatorVictory.playGameWin(el, {player, color})
   ImperatorVictory.playConquest(el, {province, color})
*/
(function (root) {
  "use strict";

  var SCRIPT_BASE = (function () {
    if (document.currentScript && document.currentScript.src) {
      return document.currentScript.src.replace(/[^/]+$/, "");
    }
    var list = document.getElementsByTagName("script");
    for (var i = list.length - 1; i >= 0; i--) {
      if (list[i].src && /imperator-victory/.test(list[i].src)) {
        return list[i].src.replace(/[^/]+$/, "");
      }
    }
    return "";
  })();

  var DEFAULT_COLOR = "#9B1C1C";
  var muted = true;
  var audioEls = { game_win: null, conquest: null };

  var CSS = [
    ":host{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;pointer-events:none;z-index:40;display:block;font-family:Cinzel,Palatino,\"Palatino Linotype\",\"Times New Roman\",serif;color:#F6E8C4;}",
    ".iv-scene{position:absolute;inset:0;opacity:0;}",
    ".iv-scene.is-on{opacity:1;}",
    ".iv-bg{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 42%,#FBF3DC 0%,#EED9A0 48%,#C9A057 100%);}",
    ".iv-win .iv-bg{background:radial-gradient(ellipse at 50% 38%,#FFF6D8 0%,#F0DC9C 42%,#C4A056 78%,#6A4E22 100%);}",
    ".iv-conquest .iv-bg{background:radial-gradient(ellipse at 50% 55%,rgba(251,243,220,.94) 0%,rgba(232,210,150,.82) 46%,rgba(80,50,20,0) 76%);}",
    ".iv-vignette{position:absolute;inset:0;box-shadow:inset 0 0 80px 24px rgba(40,24,10,.35);pointer-events:none;}",
    ".iv-svg{position:absolute;inset:0;width:100%;height:100%;display:block;}",
    ".iv-frame{position:absolute;inset:8px;border:3px solid #D4AF37;box-shadow:0 0 0 2px #5C4310, inset 0 0 0 2px #5C4310, inset 0 0 0 5px #E8C878;border-radius:2px;pointer-events:none;z-index:6;}",
    ".iv-conquest .iv-frame{display:none;}",

    ".iv-rays{transform-origin:400px 230px;opacity:0;transform:scale(.55);}",
    ".is-playing .iv-rays{animation:iv-rays-in 1.1s ease-out forwards, iv-rays-spin 28s linear 1.1s infinite;}",
    "@keyframes iv-rays-in{to{opacity:1;transform:scale(1);}}",
    "@keyframes iv-rays-spin{to{transform:scale(1) rotate(360deg);}}",

    ".iv-standard{transform-origin:400px 470px;}",
    ".iv-win .iv-standard{transform:translateY(78%);opacity:0;}",
    ".is-playing.iv-win .iv-standard{animation:iv-rise 0.85s cubic-bezier(.16,.84,.32,1) .12s forwards;}",
    "@keyframes iv-rise{0%{transform:translateY(78%);opacity:0;}40%{opacity:1;}100%{transform:translateY(0);opacity:1;}}",
    ".iv-conquest .iv-standard{transform:translateY(-62%);opacity:0;}",
    ".is-playing.iv-conquest .iv-standard{animation:iv-plant 0.55s cubic-bezier(.2,.7,.25,1.15) .02s forwards;}",
    "@keyframes iv-plant{0%{transform:translateY(-62%) scaleY(1.05);opacity:0;}62%{transform:translateY(5%) scaleY(.9);opacity:1;}80%{transform:translateY(-3%) scaleY(1.04);}100%{transform:translateY(0) scaleY(1);opacity:1;}}",

    ".iv-cloth{transform-box:fill-box;transform-origin:50% 0%;transform:scaleY(.06);opacity:0;}",
    ".is-playing.iv-win .iv-cloth{animation:iv-unfurl .55s ease-out .5s forwards;}",
    ".is-playing.iv-conquest .iv-cloth{animation:iv-unfurl .38s ease-out .28s forwards;}",
    "@keyframes iv-unfurl{0%{transform:scaleY(.06);opacity:.5;}100%{transform:scaleY(1);opacity:1;}}",

    ".iv-wreath{transform-origin:400px 60px;transform:scale(.4) rotate(-18deg) translateY(-24px);opacity:0;}",
    ".is-playing .iv-wreath{animation:iv-wreath-in .7s cubic-bezier(.18,1.1,.4,1) .62s forwards;}",
    "@keyframes iv-wreath-in{0%{transform:scale(.4) rotate(-18deg) translateY(-24px);opacity:0;}70%{transform:scale(1.06) rotate(3deg) translateY(0);opacity:1;}100%{transform:scale(1) rotate(0) translateY(0);opacity:1;}}",

    ".iv-horn-l,.iv-horn-r{opacity:0;}",
    ".iv-horn-l{transform:translateX(-36px);}",
    ".iv-horn-r{transform:translateX(36px);}",
    ".is-playing .iv-horn-l{animation:iv-horn-l .55s ease-out .7s forwards;}",
    ".is-playing .iv-horn-r{animation:iv-horn-r .55s ease-out .7s forwards;}",
    ".is-playing .iv-horn-blast{animation:iv-horn-blast .55s ease-out 1.05s 2;}",
    "@keyframes iv-horn-l{to{opacity:1;transform:translateX(0);}}",
    "@keyframes iv-horn-r{to{opacity:1;transform:translateX(0);}}",
    "@keyframes iv-horn-blast{0%,100%{transform:scale(1);}40%{transform:scale(1.06);}}",

    ".iv-impact{transform-origin:400px 430px;opacity:0;}",
    ".is-playing.iv-conquest .iv-impact{animation:iv-impact .7s ease-out .32s forwards;}",
    "@keyframes iv-impact{0%{transform:scale(.3);opacity:0;}20%{opacity:.9;}100%{transform:scale(1.6);opacity:0;}}",

    ".iv-plaque{position:absolute;left:50%;top:36%;transform:translate(-50%,-50%) scale(.86);width:min(68%,500px);text-align:center;opacity:0;filter:drop-shadow(0 4px 10px rgba(40,24,8,.35));z-index:5;}",
    ".is-playing.iv-win .iv-plaque{animation:iv-plaque-in .55s ease-out .85s forwards;}",
    "@keyframes iv-plaque-in{from{opacity:0;transform:translate(-50%,-40%) scale(.86);}to{opacity:1;transform:translate(-50%,-50%) scale(1);}}",
    ".iv-plaque-inner{background:linear-gradient(#F7EDD0,#E8D5A4);border:3px solid #D4AF37;box-shadow:0 0 0 2px #5C4310, inset 0 0 0 1px #F6EEC8, 0 8px 18px rgba(40,24,8,.28);padding:4px 22px 6px;border-radius:2px;position:relative;}",
    ".iv-plaque-inner::before,.iv-plaque-inner::after{content:\"\";position:absolute;top:50%;width:14px;height:14px;background:radial-gradient(circle at 35% 35%,#F6E7A8,#C9A037 55%,#6A5010);border:1px solid #5C4310;border-radius:50%;transform:translateY(-50%);}",
    ".iv-plaque-inner::before{left:-9px;}",
    ".iv-plaque-inner::after{right:-9px;}",
    ".iv-kicker{font-family:Cinzel,Palatino,serif;font-weight:700;font-size:11px;letter-spacing:.38em;color:#6A5010;margin:0 0 1px;}",
    ".iv-title{font-family:Cinzel,Palatino,serif;font-weight:700;font-size:clamp(20px,4.4vw,34px);letter-spacing:.16em;color:#3A2A12;line-height:1.05;margin:0;text-shadow:0 1px 0 #FBF3DC;}",
    ".iv-name{font-family:Cinzel,Palatino,serif;font-weight:600;font-size:clamp(14px,2.8vw,20px);letter-spacing:.14em;margin:4px 0 0;line-height:1.2;text-transform:uppercase;}",
    ".iv-rule{height:2px;margin:5px auto 0;width:56%;background:linear-gradient(90deg,transparent,#C9A037 15%,#F3E0A0 50%,#C9A037 85%,transparent);}",

    ".iv-petals{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:4;}",
    ".iv-petal{position:absolute;top:-16px;width:8px;height:12px;opacity:0;will-change:transform,opacity;}",
    ".is-playing.iv-win .iv-petal{animation:iv-fall var(--dur,4.2s) linear var(--delay,0s) var(--repeat,1) forwards;}",
    "@keyframes iv-fall{0%{transform:translate3d(0,-10px,0) rotate(0deg);opacity:0;}8%{opacity:.95;}90%{opacity:.85;}100%{transform:translate3d(var(--drift,30px),520px,0) rotate(var(--spin,260deg));opacity:0;}}",

    ".iv-scene.is-out{animation:iv-fade-out .45s ease-in forwards;}",
    "@keyframes iv-fade-out{to{opacity:0;}}",

    "@media (prefers-reduced-motion:reduce){",
    "  .is-playing .iv-rays,.is-playing .iv-standard,.is-playing .iv-cloth,.is-playing .iv-wreath,",
    "  .is-playing .iv-horn-l,.is-playing .iv-horn-r,.is-playing .iv-plaque,.is-playing .iv-horn-blast,",
    "  .is-playing .iv-impact,.is-playing .iv-petal{animation:none !important;opacity:1 !important;transform:none !important;}",
    "  .iv-petal{display:none;}",
    "}"
  ].join("\n");

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fitName(s, fallback, max) {
    s = String(s == null ? "" : s).trim() || fallback;
    max = max || 22;
    if (s.length > max) s = s.slice(0, max - 1) + "…";
    return s;
  }

  function parseColor(c) {
    if (!c) return { r: 155, g: 28, b: 28 };
    c = String(c).trim();
    var m;
    if ((m = /^#([0-9a-f]{3})$/i.exec(c))) {
      return {
        r: parseInt(m[1][0] + m[1][0], 16),
        g: parseInt(m[1][1] + m[1][1], 16),
        b: parseInt(m[1][2] + m[1][2], 16)
      };
    }
    if ((m = /^#([0-9a-f]{6})$/i.exec(c))) {
      return {
        r: parseInt(m[1].slice(0, 2), 16),
        g: parseInt(m[1].slice(2, 4), 16),
        b: parseInt(m[1].slice(4, 6), 16)
      };
    }
    if ((m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/i.exec(c))) {
      return { r: +m[1], g: +m[2], b: +m[3] };
    }
    return { r: 155, g: 28, b: 28 };
  }

  function hex(rgb) {
    function h(n) {
      n = Math.max(0, Math.min(255, Math.round(n)));
      return (n < 16 ? "0" : "") + n.toString(16);
    }
    return "#" + h(rgb.r) + h(rgb.g) + h(rgb.b);
  }

  function mix(a, b, t) {
    return {
      r: a.r + (b.r - a.r) * t,
      g: a.g + (b.g - a.g) * t,
      b: a.b + (b.b - a.b) * t
    };
  }

  function luma(c) {
    return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
  }

  function resolveEl(el) {
    if (typeof el === "string") el = document.querySelector(el);
    if (!el) throw new Error("ImperatorVictory: target element not found");
    return el;
  }

  function ensureHost(el) {
    var pos = getComputedStyle(el).position;
    if (pos === "static" || !pos) {
      if (!el.getAttribute("data-iv-pos")) {
        el.setAttribute("data-iv-pos", "static");
        el.style.position = "relative";
      }
    }
    var host = el.querySelector(":scope > .iv-host");
    if (!host) {
      host = document.createElement("div");
      host.className = "iv-host";
      host.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:40;";
      el.appendChild(host);
    }
    var shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
    return { host: host, shadow: shadow };
  }

  function clearTimers(host) {
    var t = host._ivTimers || [];
    t.forEach(function (id) { clearTimeout(id); });
    host._ivTimers = [];
    if (host._ivResolve) {
      var r = host._ivResolve;
      host._ivResolve = null;
      r(false);
    }
  }

  function later(host, ms, fn) {
    var id = setTimeout(fn, ms);
    host._ivTimers.push(id);
    return id;
  }

  function wreathLeaves() {
    var s = "";
    function leaf(cx, cy, rot, sc) {
      return (
        '<g transform="translate(' + cx.toFixed(1) + "," + cy.toFixed(1) +
        ") rotate(" + rot.toFixed(1) + ") scale(" + sc.toFixed(2) + ')">' +
        '<path d="M0,0 C5,-8 14,-11 26,0 C14,10 5,7 0,0 Z" fill="url(#ivLeaf)" stroke="#4A4010" stroke-width="0.9" stroke-linejoin="round"/>' +
        '<path d="M3,0 L18,0" stroke="#6A5A18" stroke-width="0.7" fill="none"/>' +
        "</g>"
      );
    }
    function berry(cx, cy) {
      return (
        '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) +
        '" r="2.6" fill="#E0C05A" stroke="#5C4310" stroke-width="0.5"/>'
      );
    }
    var layer, i, side, t, fromTop, theta, x, y, rot, sc, rx, ry;
    /* outer lush layer */
    for (side = -1; side <= 1; side += 2) {
      for (i = 0; i < 16; i++) {
        t = i / 15;
        fromTop = side * (2 + t * 158);
        theta = ((fromTop - 90) * Math.PI) / 180;
        rx = 78; ry = 40;
        x = Math.cos(theta) * rx;
        y = Math.sin(theta) * ry;
        rot = fromTop + side * (90 - 12);
        sc = 0.95 - Math.abs(t - 0.4) * 0.16;
        s += leaf(x, y, rot, sc);
        if (i % 3 === 1) s += berry(x * 0.88, y * 0.88);
      }
    }
    /* inner offset layer */
    for (side = -1; side <= 1; side += 2) {
      for (i = 0; i < 11; i++) {
        t = (i + 0.5) / 11;
        fromTop = side * (8 + t * 148);
        theta = ((fromTop - 90) * Math.PI) / 180;
        x = Math.cos(theta) * 64;
        y = Math.sin(theta) * 32;
        rot = fromTop + side * (90 + 16);
        sc = 0.72 - Math.abs(t - 0.4) * 0.10;
        s += leaf(x, y, rot, sc);
      }
    }
        return s;
  }

  function rayFan() {
    var s = "";
    for (var i = 0; i < 24; i++) {
      var a = (i / 24) * 360;
      var op = i % 2 ? 0.16 : 0.3;
      s +=
        '<polygon points="0,0 26,-640 -26,-640" transform="rotate(' +
        a + ')" fill="url(#ivRay)" opacity="' + op + '"/>';
    }
    return s;
  }

  /* Clear, iconic aquila. Head in profile to the right, wings raised. */
  function aquila(scale) {
    scale = scale || 1;
    var sw = (1.2 / scale).toFixed(2);
    return (
      '<g transform="scale(' + scale + ')" fill="url(#ivGoldV)" stroke="#5C4310" stroke-width="' +
      sw + '" stroke-linejoin="round" stroke-linecap="round">' +
      /* left wing: one broad raised shape, scalloped trailing edge */
      '<path fill="url(#ivGoldH)" d="M-3,-8 C-8,-30 -20,-52 -36,-56 C-40,-48 -36,-40 -32,-34 C-42,-36 -50,-28 -46,-18 C-38,-22 -30,-16 -24,-10 C-34,-8 -36,2 -26,8 C-16,2 -8,0 -3,-4 Z"/>' +
      /* right wing */
      '<path fill="url(#ivGoldH)" d="M3,-8 C8,-30 20,-52 36,-56 C40,-48 36,-40 32,-34 C42,-36 50,-28 46,-18 C38,-22 30,-16 24,-10 C34,-8 36,2 26,8 C16,2 8,0 3,-4 Z"/>' +
      /* tail */
      '<path d="M-6,16 L-11,38 L-3,33 L0,46 L3,33 L11,38 L6,16 Z"/>' +
      /* body */
      '<path d="M0,-14 C-6,-10 -7,4 -4,18 C-1,24 1,24 4,18 C7,4 6,-10 0,-14 Z"/>' +
      /* neck + head, profile to the right */
      '<path d="M2,-12 C4,-18 4,-22 8,-26 C14,-32 22,-28 20,-20 C19,-16 14,-14 10,-14 C6,-14 3,-10 2,-12 Z"/>' +
      /* beak hooks forward and down */
      '<path fill="#C9A037" d="M19,-25 L30,-23 L26,-16 C22,-17 20,-19 18,-22 Z"/>' +
      '<circle cx="13" cy="-23" r="1.5" fill="#2A1A0A" stroke="none"/>' +
      /* talons + thunderbolt */
      '<path d="M-3,18 L-6,28 L-2,28 L-4,34" fill="none"/>' +
      '<path d="M3,18 L6,28 L2,28 L4,34" fill="none"/>' +
      '<path fill="url(#ivGoldH)" d="M-20,32 L-4,28 L3,30 L20,26 L11,32 L3,30 L-5,34 Z"/>' +
      "</g>"
    );
  }

  function eagleMark(x, y, s) {
    return '<g transform="translate(' + x + "," + y + ')">' + aquila(s) + "</g>";
  }

  function hornDrawn() {
    var tube = "M8,18 C36,38 72,10 102,-16 C120,-34 148,-26 160,-4";
    return (
      '<path d="' + tube + '" fill="none" stroke="#5C4310" stroke-width="13" stroke-linecap="round"/>' +
      '<path d="' + tube + '" fill="none" stroke="url(#ivGoldH)" stroke-width="9" stroke-linecap="round"/>' +
      '<path d="M150,-18 L184,-40 L178,18 L152,2 Z" fill="url(#ivGoldV)" stroke="#5C4310" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<ellipse cx="8" cy="18" rx="6.5" ry="5" fill="url(#ivGoldV)" stroke="#5C4310" stroke-width="1"/>'
    );
  }

  function horn(side) {
    var cls = side < 0 ? "iv-horn-l" : "iv-horn-r";
    var flip = side < 0 ? "translate(168,258) scale(-1,1)" : "translate(632,258)";
    /* 168 = 400-232, 632 = 400+232, places the curl beside the standard */
    return (
      '<g class="' + cls + '">' +
      '<g class="iv-horn-blast" style="transform-origin: ' + (side < 0 ? "230px 258px" : "570px 258px") + '">' +
      '<g transform="' + flip + '">' + hornDrawn() + "</g></g></g>"
    );
  }

  function defs(colors) {
    return (
      "<defs>" +
      '<linearGradient id="ivGoldV" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#F6E7A8"/>' +
      '<stop offset="45%" stop-color="#D4AF37"/>' +
      '<stop offset="100%" stop-color="#8A6418"/>' +
      "</linearGradient>" +
      '<linearGradient id="ivGoldH" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#F3E0A0"/>' +
      '<stop offset="50%" stop-color="#D4AF37"/>' +
      '<stop offset="100%" stop-color="#8A6418"/>' +
      "</linearGradient>" +
      '<linearGradient id="ivLeaf" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#E8D56A"/>' +
      '<stop offset="55%" stop-color="#A8942C"/>' +
      '<stop offset="100%" stop-color="#5E6A22"/>' +
      "</linearGradient>" +
      '<linearGradient id="ivRay" x1="0" y1="1" x2="0" y2="0">' +
      '<stop offset="0%" stop-color="#F6E7A8" stop-opacity="0"/>' +
      '<stop offset="40%" stop-color="#F6E7A8" stop-opacity=".85"/>' +
      '<stop offset="100%" stop-color="#F6E7A8" stop-opacity="0"/>' +
      "</linearGradient>" +
      '<linearGradient id="ivPole" x1="0" y1="0" x2="1" y2="0">' +
      '<stop offset="0%" stop-color="#8A6418"/>' +
      '<stop offset="35%" stop-color="#F3E0A0"/>' +
      '<stop offset="100%" stop-color="#8A6418"/>' +
      "</linearGradient>" +
      '<linearGradient id="ivBanner" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="' + colors.light + '"/>' +
      '<stop offset="18%" stop-color="' + colors.mid + '"/>' +
      '<stop offset="100%" stop-color="' + colors.dark + '"/>' +
      "</linearGradient>" +
      '<linearGradient id="ivBannerHi" x1="0" y1="0" x2="1" y2="0">' +
      '<stop offset="0%" stop-color="rgba(255,255,255,.18)"/>' +
      '<stop offset="40%" stop-color="rgba(255,255,255,0)"/>' +
      "</linearGradient>" +
      "</defs>"
    );
  }

  function standardSVG(kind, colors, label) {
    var clothTop, clothBot, clothHalf, fringeN, yShift, eagleScale, eagleY;
    if (kind === "win") {
      clothTop = 352;
      clothBot = 438;
      clothHalf = 48;
      fringeN = 9;
      yShift = 0;
      eagleScale = 1.12;
      eagleY = 300;
    } else {
      clothTop = 214;
      clothBot = 378;
      clothHalf = 100;
      fringeN = 15;
      yShift = 0;
      eagleScale = 1.35;
      eagleY = 146;
    }
    var flare = kind === "win" ? 6 : 12;
    var left = 400 - clothHalf;
    var right = 400 + clothHalf;
    var clothPath =
      "M" + left + "," + clothTop +
      " L" + right + "," + clothTop +
      " L" + (right + flare) + "," + clothBot +
      " Q400," + (clothBot + 14) + " " + (left - flare) + "," + clothBot + " Z";

    var fringe = "";
    var span = clothHalf * 2 + flare * 2;
    var i, fx;
    for (i = 0; i < fringeN; i++) {
      fx = 400 - clothHalf - flare + (span * (i + 0.5)) / fringeN;
      fringe +=
        '<rect x="' + (fx - 1.3) + '" y="' + (clothBot - 2) +
        '" width="2.6" height="12" rx="1" fill="url(#ivGoldV)" stroke="#5C4310" stroke-width="0.3"/>';
    }

    var clothArt = "";
    if (kind === "win") {
      clothArt = eagleMark(400, (clothTop + clothBot) / 2 + 2, 0.72);
    } else if (label) {
      var size = label.length > 12 ? 22 : label.length > 8 ? 28 : 34;
      clothArt =
        '<text x="400" y="' + ((clothTop + clothBot) / 2 + 2) +
        '" text-anchor="middle" font-family="Cinzel, Palatino, serif" font-weight="700" font-size="' +
        size + '" fill="' + colors.ink + '" letter-spacing="4" stroke="rgba(0,0,0,.25)" stroke-width="0.6">' +
        esc(label.toUpperCase()) + "</text>" +
        '<text x="400" y="' + ((clothTop + clothBot) / 2 + 28) +
        '" text-anchor="middle" font-family="Cinzel, Palatino, serif" font-weight="700" font-size="11" fill="' +
        colors.ink + '" letter-spacing="6" opacity="0.92">CONQUERED</text>';
    }

    var poleTop = kind === "win" ? 336 : 198;
    var capitalY = poleTop;

    return (
      '<g class="iv-standard">' +
      '<ellipse cx="400" cy="456" rx="54" ry="8" fill="rgba(60,40,10,.28)"/>' +
      '<rect x="395" y="' + poleTop + '" width="10" height="' + (454 - poleTop) + '" fill="url(#ivPole)" stroke="#5C4310" stroke-width="0.8"/>' +
      '<rect x="393" y="330" width="14" height="7" rx="1" fill="url(#ivGoldV)" stroke="#5C4310" stroke-width="0.6"/>' +
      '<rect x="393" y="400" width="14" height="7" rx="1" fill="url(#ivGoldV)" stroke="#5C4310" stroke-width="0.6"/>' +
      '<path d="M393,454 L407,454 L400,470 Z" fill="url(#ivGoldV)" stroke="#5C4310" stroke-width="0.8"/>' +
      /* capital */
      '<path d="M378,' + capitalY + " L422," + capitalY + " L416," + (capitalY + 10) + " L384," + (capitalY + 10) + ' Z" fill="url(#ivGoldV)" stroke="#5C4310" stroke-width="0.9"/>' +
      '<rect x="382" y="' + (capitalY - 8) + '" width="36" height="10" rx="1" fill="url(#ivGoldV)" stroke="#5C4310" stroke-width="0.8"/>' +
      /* aquila perched on the capital */
      '<g transform="translate(400,' + eagleY + ')">' + aquila(eagleScale) + "</g>" +
      /* crossbar */
      '<rect x="' + (400 - clothHalf - 8) + '" y="' + (clothTop - 6) + '" width="' + (clothHalf * 2 + 16) +
      '" height="7" rx="1.5" fill="url(#ivGoldH)" stroke="#5C4310" stroke-width="0.8"/>' +
      '<circle cx="' + (400 - clothHalf - 8) + '" cy="' + (clothTop - 2.5) + '" r="3.4" fill="url(#ivGoldV)" stroke="#5C4310" stroke-width="0.7"/>' +
      '<circle cx="' + (400 + clothHalf + 8) + '" cy="' + (clothTop - 2.5) + '" r="3.4" fill="url(#ivGoldV)" stroke="#5C4310" stroke-width="0.7"/>' +
      '<g class="iv-cloth">' +
      '<path d="' + clothPath + '" fill="url(#ivBanner)" stroke="#5C4310" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<path d="' + clothPath + '" fill="url(#ivBannerHi)"/>' +
      '<path d="M' + (left + 6) + "," + (clothTop + 8) +
      " L" + (right - 6) + "," + (clothTop + 8) +
      " L" + (right + flare - 7) + "," + (clothBot - 10) +
      " Q400," + (clothBot + 2) + " " + (left - flare + 7) + "," + (clothBot - 10) +
      ' Z" fill="none" stroke="#E8C878" stroke-width="1.4" opacity=".85"/>' +
      clothArt +
      fringe +
      "</g></g>"
    );
  }

  function impactSVG() {
    return (
      '<g class="iv-impact">' +
      '<g transform="translate(400,448)">' +
      '<ellipse cx="0" cy="0" rx="90" ry="16" fill="none" stroke="#F6E7A8" stroke-width="4"/>' +
      '<ellipse cx="0" cy="0" rx="60" ry="10" fill="none" stroke="#D4AF37" stroke-width="3"/>' +
      "</g></g>"
    );
  }

  function winSVG(colors) {
    return (
      '<svg class="iv-svg" viewBox="0 0 800 500" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      defs(colors) +
      '<g class="iv-rays"><g transform="translate(400,230)">' + rayFan() + "</g></g>" +
      horn(-1) +
      horn(1) +
      standardSVG("win", colors, "") +
      '<g class="iv-wreath"><g transform="translate(400,60)">' + wreathLeaves() + "</g></g>" +
      "</svg>"
    );
  }

  function conquestSVG(colors, province) {
    return (
      '<svg class="iv-svg" viewBox="0 0 800 500" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      defs(colors) +
      '<g class="iv-rays"><g transform="translate(400,260) scale(.7)">' + rayFan() + "</g></g>" +
      standardSVG("conquest", colors, province) +
      impactSVG() +
      "</svg>"
    );
  }

  function makePetals(n) {
    var wrap = document.createElement("div");
    wrap.className = "iv-petals";
    for (var i = 0; i < n; i++) {
      var p = document.createElement("div");
      p.className = "iv-petal";
      var kind = i % 5;
      var left = 4 + Math.random() * 92;
      p.style.left = left + "%";
      p.style.setProperty("--delay", (Math.random() * 2.4).toFixed(2) + "s");
      p.style.setProperty("--dur", (3.2 + Math.random() * 2.2).toFixed(2) + "s");
      p.style.setProperty("--drift", (Math.random() * 80 - 40).toFixed(0) + "px");
      p.style.setProperty("--spin", (180 + Math.random() * 280).toFixed(0) + "deg");
      p.style.setProperty("--repeat", "2");
      if (kind === 0) {
        p.style.width = "9px";
        p.style.height = "12px";
        p.style.borderRadius = "70% 70% 60% 60%";
        p.style.background = "linear-gradient(180deg,#C45A4A,#8A1E1A)";
      } else if (kind === 1) {
        p.style.width = "7px";
        p.style.height = "7px";
        p.style.background = "linear-gradient(135deg,#F6E7A8,#C9A037)";
        p.style.boxShadow = "0 0 0 0.5px #8A6418";
      } else {
        p.style.width = 6 + Math.random() * 5 + "px";
        p.style.height = 9 + Math.random() * 5 + "px";
        p.style.background = "linear-gradient(180deg,#F6E7A8,#D4AF37 60%,#8A6418)";
        p.style.boxShadow = "0 0 0 0.5px #5C4310";
      }
      wrap.appendChild(p);
    }
    return wrap;
  }

  function colorsFrom(color) {
    var base = parseColor(color || DEFAULT_COLOR);
    var white = { r: 255, g: 255, b: 255 };
    var black = { r: 20, g: 8, b: 6 };
    var gold = { r: 212, g: 175, b: 55 };
    return {
      base: hex(base),
      mid: hex(mix(base, white, 0.08)),
      light: hex(mix(base, white, 0.32)),
      dark: hex(mix(base, black, 0.38)),
      ink: luma(base) > 0.62 ? "#3A2A12" : "#F6E8C4",
      edge: hex(mix(base, gold, 0.25))
    };
  }

  function playSound(name) {
    if (muted) return;
    var fileOgg = SCRIPT_BASE + "sounds/" + name + ".ogg";
    var fileMp3 = SCRIPT_BASE + "sounds/" + name + ".mp3";
    try {
      var a = audioEls[name];
      if (a) {
        a.pause();
        a.currentTime = 0;
      }
      a = new Audio();
      var canOgg = a.canPlayType("audio/ogg; codecs=vorbis") || a.canPlayType("audio/ogg");
      a.src = canOgg ? fileOgg : fileMp3;
      a.preload = "auto";
      audioEls[name] = a;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  function mount(el, kind, colors, htmlExtra, svg, duration, soundName, hold) {
    el = resolveEl(el);
    var box = ensureHost(el);
    clearTimers(box.host);
    var shadow = box.shadow;
    shadow.innerHTML = "";
    var style = document.createElement("style");
    style.textContent = CSS;
    shadow.appendChild(style);

    var scene = document.createElement("div");
    scene.className = "iv-scene iv-" + kind;
    scene.setAttribute("role", "img");
    scene.innerHTML =
      '<div class="iv-bg"></div>' +
      svg +
      '<div class="iv-vignette"></div>' +
      (kind === "win" ? '<div class="iv-frame"></div>' : "") +
      htmlExtra;
    shadow.appendChild(scene);
    if (kind === "win") scene.appendChild(makePetals(34));

    var promise = new Promise(function (resolve) {
      box.host._ivResolve = resolve;
    });

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        scene.classList.add("is-on", "is-playing");
        playSound(soundName);
      });
    });

    if (!hold) {
      later(box.host, duration, function () {
        scene.classList.add("is-out");
        later(box.host, 480, function () {
          shadow.innerHTML = "";
          if (box.host._ivResolve) {
            var r = box.host._ivResolve;
            box.host._ivResolve = null;
            r(true);
          }
        });
      });
    } else {
      later(box.host, duration, function () {
        if (box.host._ivResolve) {
          var r = box.host._ivResolve;
          box.host._ivResolve = null;
          r(true);
        }
      });
    }
    return promise;
  }

  function playGameWin(el, opts) {
    opts = opts || {};
    var colors = colorsFrom(opts.color || DEFAULT_COLOR);
    var player = fitName(opts.player, "Imperator", 22);
    var hold = !!opts.hold;
    var duration = opts.duration || 5600;
    var html =
      '<div class="iv-plaque"><div class="iv-plaque-inner">' +
      '<div class="iv-kicker">VICTORY</div>' +
      '<div class="iv-title">IMPERATOR</div>' +
      '<div class="iv-rule"></div>' +
      '<div class="iv-name" style="color:' + colors.base + '">' +
      esc(player) +
      "</div></div></div>";
    return mount(el, "win", colors, html, winSVG(colors), duration, "game_win", hold);
  }

  function playConquest(el, opts) {
    opts = opts || {};
    var colors = colorsFrom(opts.color || DEFAULT_COLOR);
    var province = fitName(opts.province, "Provincia", 20);
    var hold = !!opts.hold;
    var duration = opts.duration || 2000;
    return mount(el, "conquest", colors, "", conquestSVG(colors, province), duration, "conquest", hold);
  }

  function stop(el) {
    try {
      el = resolveEl(el);
    } catch (e) {
      return;
    }
    var host = el.querySelector(":scope > .iv-host");
    if (!host) return;
    clearTimers(host);
    if (host.shadowRoot) host.shadowRoot.innerHTML = "";
    Object.keys(audioEls).forEach(function (k) {
      if (audioEls[k]) {
        try { audioEls[k].pause(); } catch (e) {}
      }
    });
  }

  function seek(el, ms) {
    el = resolveEl(el);
    var host = el.querySelector(":scope > .iv-host");
    if (!host || !host.shadowRoot) return;
    host.shadowRoot.getAnimations({ subtree: true }).forEach(function (a) {
      a.pause();
      a.currentTime = ms;
    });
  }

  function setMuted(v) {
    muted = !!v;
    if (muted) {
      Object.keys(audioEls).forEach(function (k) {
        if (audioEls[k]) {
          try { audioEls[k].pause(); } catch (e) {}
        }
      });
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  root.ImperatorVictory = {
    playGameWin: playGameWin,
    playConquest: playConquest,
    stop: stop,
    seek: seek,
    setMuted: setMuted,
    isMuted: isMuted
  };
})(typeof window !== "undefined" ? window : this);
