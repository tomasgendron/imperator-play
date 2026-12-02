/* Imperator — Senate Decree animations
   Self-contained. No CDN, no build step.
   ImperatorDecree.play(el, {variant:'scroll'|'march'|'burn', colors, roll})
   Fires on a Game Roll of 2 or 9 — never a slide from the hand.
*/
(function (root) {
  "use strict";

  var SCRIPT_BASE = (function () {
    if (document.currentScript && document.currentScript.src) {
      return document.currentScript.src.replace(/[^/]+$/, "");
    }
    var list = document.getElementsByTagName("script");
    for (var i = list.length - 1; i >= 0; i--) {
      if (list[i].src && /decree\.js/.test(list[i].src)) {
        return list[i].src.replace(/[^/]+$/, "");
      }
    }
    return "";
  })();

  var DEFAULT_COLORS = ["#9B1C1C", "#4A1E6A", "#1E3A6A", "#1E5A32"];
  var CARD_SRC = SCRIPT_BASE + "assets/senate_decree.png";
  var muted = true;
  var audioEls = {};

  var CSS = [
    ":host{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;pointer-events:none;z-index:40;display:block;font-family:Cinzel,Palatino,\"Palatino Linotype\",\"Times New Roman\",serif;color:#F6E8C4;}",
    ".dec-scene{position:absolute;inset:0;opacity:0;}",
    ".dec-scene.is-on{opacity:1;}",
    ".dec-bg{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 40%,#FFF6D8 0%,#E8D5A0 52%,#C4A056 100%);}",
    ".dec-march .dec-bg{background:linear-gradient(180deg,#CDE4F0 0%,#E8C878 42%,#C9A057 58%,#B89A5A 100%);}",
    ".dec-burn .dec-bg{background:linear-gradient(180deg,#1A0E0A 0%,#4A1C10 38%,#A13A14 68%,#3A2410 100%);}",
    ".dec-burn .dec-vignette{box-shadow:inset 0 0 100px 36px rgba(12,4,2,.62);}",
    ".dec-vignette{position:absolute;inset:0;box-shadow:inset 0 0 80px 24px rgba(40,24,10,.38);pointer-events:none;z-index:6;}",
    ".dec-frame{position:absolute;inset:8px;border:3px solid #D4AF37;box-shadow:0 0 0 2px #5C4310, inset 0 0 0 2px #5C4310, inset 0 0 0 5px #E8C878;border-radius:2px;pointer-events:none;z-index:7;}",
    ".dec-svg{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:2;}",

    /* dice */
    ".dec-dice{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);display:flex;gap:28px;z-index:5;opacity:0;}",
    ".is-playing.dec-scroll .dec-dice{animation:dec-dice-in .55s ease-out .02s forwards, dec-dice-out .3s ease-in .9s forwards;}",
    "@keyframes dec-dice-in{0%{opacity:0;transform:translate(-50%,-140%) scale(.6);}70%{opacity:1;transform:translate(-50%,-46%) scale(1.06);}100%{opacity:1;transform:translate(-50%,-50%) scale(1);}}",
    "@keyframes dec-dice-out{to{opacity:0;transform:translate(-50%,-50%) scale(.85);}}",
    ".dec-die{width:56px;height:56px;background:linear-gradient(#F7EDD0,#E4D2A0);border:2px solid #5C4310;border-radius:6px;box-shadow:2px 3px 0 #5C4310, 0 6px 10px rgba(40,24,8,.28);display:grid;place-items:center;}",
    ".is-playing .dec-die-l{animation:dec-spin-l .55s ease-out;}",
    ".is-playing .dec-die-r{animation:dec-spin-r .6s ease-out;}",
    "@keyframes dec-spin-l{0%{transform:rotate(-220deg);}100%{transform:rotate(0);}}",
    "@keyframes dec-spin-r{0%{transform:rotate(200deg);}100%{transform:rotate(0);}}",

    /* scroll drop + unfurl */
    ".dec-scroll-wrap{position:absolute;inset:0;z-index:4;}",
    ".dec-proclamation{transform:translateY(-500px);opacity:0;transform-origin:50% 50%;}",
    ".is-playing.dec-scroll .dec-proclamation{animation:dec-drop .7s cubic-bezier(.2,.7,.3,1.15) .95s forwards;}",
    "@keyframes dec-drop{0%{transform:translateY(-500px);opacity:0;}70%{transform:translateY(14px);opacity:1;}100%{transform:translateY(0);opacity:1;}}",
    ".dec-sheet{transform-box:fill-box;transform-origin:50% 50%;transform:scaleX(.08);}",
    ".is-playing.dec-scroll .dec-sheet{animation:dec-unfurl .7s ease-out 1.45s forwards;}",
    "@keyframes dec-unfurl{from{transform:scaleX(.08);}to{transform:scaleX(1);}}",
    ".dec-roll-l{transform:translateX(210px);}",
    ".dec-roll-r{transform:translateX(-210px);}",
    ".is-playing.dec-scroll .dec-roll-l{animation:dec-roll-l .7s ease-out 1.45s forwards;}",
    ".is-playing.dec-scroll .dec-roll-r{animation:dec-roll-r .7s ease-out 1.45s forwards;}",
    "@keyframes dec-roll-l{to{transform:translateX(0);}}",
    "@keyframes dec-roll-r{to{transform:translateX(0);}}",
    ".dec-seal{transform-origin:400px 378px;transform:scale(1.6);opacity:0;}",
    ".is-playing.dec-scroll .dec-seal{animation:dec-stamp .35s cubic-bezier(.2,.8,.3,1.2) 2.15s forwards;}",
    "@keyframes dec-stamp{0%{transform:scale(1.6);opacity:0;}70%{transform:scale(.92);opacity:1;}100%{transform:scale(1);opacity:1;}}",

    /* march */
    ".dec-legion{transform:translate(var(--dx),var(--dy));}",
    ".is-playing.dec-march .dec-legion{animation:dec-approach 2.35s cubic-bezier(.15,.7,.25,1) .15s forwards;}",
    "@keyframes dec-approach{to{transform:translate(0,0);}}",
    ".is-playing.dec-march .dec-step{animation:dec-step .28s linear 8;}",
    "@keyframes dec-step{0%,100%{transform:translateY(0);}50%{transform:translateY(-3px);}}",
    ".dec-title{position:absolute;left:50%;top:11%;transform:translate(-50%,-50%);text-align:center;z-index:5;opacity:0;width:90%;pointer-events:none;}",
    ".is-playing.dec-march .dec-title{animation:dec-title-in .5s ease-out 2.2s forwards;}",
    "@keyframes dec-title-in{from{opacity:0;transform:translate(-50%,-30%);}to{opacity:1;transform:translate(-50%,-50%);}}",
    ".dec-kicker{font-family:Cinzel,Palatino,serif;font-weight:700;font-size:11px;letter-spacing:.38em;color:#6A5010;}",
    ".dec-headline{font-family:Cinzel,Palatino,serif;font-weight:700;font-size:clamp(16px,3.4vw,28px);letter-spacing:.12em;color:#3A2A12;text-shadow:0 1px 0 #FBF3DC;margin:2px 0 0;}",
    ".dec-dust{opacity:0;}",
    ".is-playing.dec-march .dec-dust{animation:dec-dust 2.4s ease-out .2s forwards;}",
    "@keyframes dec-dust{0%{opacity:0;}30%{opacity:.55;}100%{opacity:0;}}",

    /* burn */
    ".dec-burn .dec-kicker{color:#E8C878;}",
    ".dec-burn .dec-headline{color:#F6E8C4;text-shadow:0 0 18px #E06020,0 1px 0 #2A1008;letter-spacing:.14em;font-size:clamp(18px,4vw,34px);}",
    ".is-playing.dec-burn .dec-title{animation:dec-title-in .55s ease-out 2.15s forwards;}",
    ".dec-glow,.dec-glow-gate{opacity:0;}",
    ".is-playing.dec-burn .dec-glow{animation:dec-glow-in 1.2s ease-out .12s forwards;}",
    ".is-playing.dec-burn .dec-glow-gate{animation:dec-glow-in 1s ease-out .22s forwards;}",
    "@keyframes dec-glow-in{from{opacity:0;}to{opacity:1;}}",
    ".dec-stone-tint{opacity:0;}",
    ".is-playing.dec-burn .dec-stone-tint{animation:dec-tint-in 1s ease-out .4s forwards;}",
    "@keyframes dec-tint-in{from{opacity:0;}to{opacity:.34;}}",
    ".dec-crack{opacity:0;}",
    ".is-playing.dec-burn .dec-crack{animation:dec-crack-in .35s ease-out .75s forwards;}",
    "@keyframes dec-crack-in{from{opacity:0;}to{opacity:1;}}",
    ".dec-tower-l{transform-origin:224px 330px;}",
    ".is-playing.dec-burn .dec-tower-l{animation:dec-lean-l 1.35s cubic-bezier(.4,.05,.8,.35) 1.15s forwards;}",
    "@keyframes dec-lean-l{0%{transform:rotate(0);}55%{transform:rotate(-7deg) translate(2px,8px);}100%{transform:rotate(-13deg) translate(-10px,26px);}}",
    ".dec-tower-r{transform-origin:576px 330px;}",
    ".is-playing.dec-burn .dec-tower-r{animation:dec-lean-r 1.4s cubic-bezier(.4,.05,.8,.35) 1.28s forwards;}",
    "@keyframes dec-lean-r{0%{transform:rotate(0);}55%{transform:rotate(8deg) translate(-2px,8px);}100%{transform:rotate(15deg) translate(12px,28px);}}",
    ".dec-gate-l{transform-origin:368px 320px;}",
    ".dec-gate-r{transform-origin:432px 320px;}",
    ".is-playing.dec-burn .dec-gate-l{animation:dec-gate-l .7s ease-in 1.35s forwards;}",
    ".is-playing.dec-burn .dec-gate-r{animation:dec-gate-r .7s ease-in 1.4s forwards;}",
    "@keyframes dec-gate-l{to{transform:rotate(-42deg) translate(-8px,36px);opacity:.9;}}",
    "@keyframes dec-gate-r{to{transform:rotate(40deg) translate(8px,38px);opacity:.9;}}",
    ".dec-chunk{animation:none;}",
    ".is-playing.dec-burn .dec-chunk{animation:dec-chunk-fall .8s ease-in forwards;animation-delay:var(--delay,1s);}",
    "@keyframes dec-chunk-fall{0%{transform:rotate(0) translate(0,0);}100%{transform:rotate(var(--spin,50deg)) translate(var(--dx,16px),var(--dy,86px));opacity:.92;}}",
    ".dec-flame-wrap{opacity:0;transform-origin:50% 100%;transform-box:fill-box;transform:scaleY(.22) scaleX(.7);}",
    ".is-playing.dec-burn .dec-flame-wrap{animation:dec-flame-up .65s ease-out forwards;animation-delay:var(--delay,.2s);}",
    "@keyframes dec-flame-up{from{opacity:0;transform:scaleY(.22) scaleX(.7);}to{opacity:1;transform:scale(1);}}",
    ".dec-flame-sway,.dec-flame-mid,.dec-flame-core{transform-origin:50% 100%;transform-box:fill-box;}",
    ".is-playing.dec-burn .dec-flame-sway{animation:dec-sway-o 1.15s ease-in-out var(--delay,.2s) infinite;}",
    ".is-playing.dec-burn .dec-flame-mid{animation:dec-sway-m .9s ease-in-out calc(var(--delay,.2s) + .08s) infinite;}",
    ".is-playing.dec-burn .dec-flame-core{animation:dec-sway-c .68s ease-in-out calc(var(--delay,.2s) + .14s) infinite;}",
    "@keyframes dec-sway-o{0%,100%{transform:rotate(-5deg) scaleX(1);}40%{transform:rotate(6deg) scaleX(1.07);}70%{transform:rotate(-3deg) scaleX(.97);}}",
    "@keyframes dec-sway-m{0%,100%{transform:rotate(4deg) scale(1,1);}45%{transform:rotate(-6deg) scale(1.05,1.08);}75%{transform:rotate(3deg) scale(.96,.98);}}",
    "@keyframes dec-sway-c{0%,100%{transform:rotate(-3deg) scale(1,1);}33%{transform:rotate(5deg) scale(.92,1.1);}66%{transform:rotate(-4deg) scale(1.08,.94);}}",
    ".dec-smoke-p{opacity:0;}",
    ".is-playing.dec-burn .dec-smoke-p{animation:dec-smoke-rise 3.6s ease-out forwards;animation-delay:var(--delay,.4s);}",
    "@keyframes dec-smoke-rise{0%{opacity:0;transform:translateY(14px) scale(.65);}14%{opacity:.92;}45%{opacity:.78;}100%{opacity:0;transform:translateY(-210px) scale(1.75);}}",
    ".dec-embers{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:4;}",
    ".dec-ember{position:absolute;bottom:28%;width:4px;height:5px;border-radius:50%;opacity:0;background:#F0A020;}",
    ".is-playing.dec-burn .dec-ember{animation:dec-ember var(--dur,2.4s) linear var(--delay,0s) var(--reps,2) forwards;}",
    "@keyframes dec-ember{0%{transform:translate3d(0,20px,0);opacity:0;}12%{opacity:.95;}100%{transform:translate3d(var(--drift,20px),-260px,0);opacity:0;}}",

    ".dec-scene.is-out{animation:dec-fade-out .45s ease-in forwards;}",
    "@keyframes dec-fade-out{to{opacity:0;}}",

    "@media (prefers-reduced-motion:reduce){",
    "  .is-playing .dec-dice,.is-playing .dec-scroll,.is-playing .dec-sheet,.is-playing .dec-roll-l,.is-playing .dec-roll-r,",
    "  .is-playing .dec-seal,.is-playing .dec-legion,.is-playing .dec-step,.is-playing .dec-title,.is-playing .dec-dust,",
    "  .is-playing .dec-die-l,.is-playing .dec-die-r,.is-playing .dec-flame-wrap,.is-playing .dec-flame-sway,",
    "  .is-playing .dec-flame-mid,.is-playing .dec-flame-core,.is-playing .dec-glow-gate,",
    "  .is-playing .dec-tower-l,.is-playing .dec-tower-r,.is-playing .dec-gate-l,.is-playing .dec-gate-r,",
    "  .is-playing .dec-chunk,.is-playing .dec-smoke-p,.is-playing .dec-ember,.is-playing .dec-glow,.is-playing .dec-crack",
    "  {animation:none !important;opacity:1 !important;transform:none !important;}",
    "  .is-playing .dec-stone-tint{animation:none !important;opacity:.34 !important;}",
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
    return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t };
  }

  function luma(c) {
    return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
  }

  function resolveEl(el) {
    if (typeof el === "string") el = document.querySelector(el);
    if (!el) throw new Error("ImperatorDecree: target element not found");
    return el;
  }

  function ensureHost(el) {
    var pos = getComputedStyle(el).position;
    if (pos === "static" || !pos) {
      if (!el.getAttribute("data-dec-pos")) {
        el.setAttribute("data-dec-pos", "static");
        el.style.position = "relative";
      }
    }
    var host = el.querySelector(":scope > .dec-host");
    if (!host) {
      host = document.createElement("div");
      host.className = "dec-host";
      host.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:40;";
      el.appendChild(host);
    }
    var shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
    return { host: host, shadow: shadow };
  }

  function clearTimers(host) {
    var t = host._decTimers || [];
    t.forEach(function (id) { clearTimeout(id); });
    host._decTimers = [];
    if (host._decResolve) {
      var r = host._decResolve;
      host._decResolve = null;
      r(false);
    }
  }

  function later(host, ms, fn) {
    var id = setTimeout(fn, ms);
    host._decTimers.push(id);
    return id;
  }

  function goldDefs() {
    return (
      "<defs>" +
      '<linearGradient id="decGoldV" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#F6E7A8"/><stop offset="45%" stop-color="#D4AF37"/><stop offset="100%" stop-color="#8A6418"/>' +
      "</linearGradient>" +
      '<linearGradient id="decGoldH" x1="0" y1="0" x2="1" y2="0">' +
      '<stop offset="0%" stop-color="#8A6418"/><stop offset="35%" stop-color="#F3E0A0"/><stop offset="100%" stop-color="#8A6418"/>' +
      "</linearGradient>" +
      '<linearGradient id="decParch" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#FBF3DC"/><stop offset="100%" stop-color="#E8D5A4"/>' +
      "</linearGradient>" +
      '<linearGradient id="decStone" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#E8D2A0"/><stop offset="55%" stop-color="#C4A06A"/><stop offset="100%" stop-color="#8A6A3A"/>' +
      "</linearGradient>" +
      '<linearGradient id="decSky" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#D4E8F2"/><stop offset="100%" stop-color="#E8C878" stop-opacity="0"/>' +
      "</linearGradient>" +
      '<clipPath id="decSheetClip"><rect x="150" y="86" width="500" height="330" rx="2"/></clipPath>' +
      "</defs>"
    );
  }

  function pips(n) {
    /* 5x5 grid positions in a 56 view, mapped to 36x36 inside the die */
    var map = {
      1: [[2, 2]],
      2: [[1, 1], [3, 3]],
      3: [[1, 1], [2, 2], [3, 3]],
      4: [[1, 1], [3, 1], [1, 3], [3, 3]],
      5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]],
      6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]]
    };
    var cells = map[n] || map[1];
    var s = "";
    for (var i = 0; i < cells.length; i++) {
      var x = 10 + cells[i][0] * 12;
      var y = 10 + cells[i][1] * 12;
      s += '<circle cx="' + x + '" cy="' + y + '" r="4.2" fill="#3A2A12"/>';
    }
    return (
      '<svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">' + s + "</svg>"
    );
  }

  function dicePair(roll) {
    roll = roll === 2 ? 2 : 9;
    var a = roll === 2 ? 1 : 4;
    var b = roll === 2 ? 1 : 5;
    return (
      '<div class="dec-dice" aria-hidden="true">' +
      '<div class="dec-die dec-die-l">' + pips(a) + "</div>" +
      '<div class="dec-die dec-die-r">' + pips(b) + "</div>" +
      "</div>"
    );
  }

  function scrollSVG() {
    var card = esc(CARD_SRC);
    return (
      '<svg class="dec-svg" viewBox="0 0 800 500" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      goldDefs() +
      '<g class="dec-proclamation">' +
      /* unfurling sheet (clipped content) */
      '<g class="dec-sheet" clip-path="url(#decSheetClip)">' +
      '<rect x="150" y="86" width="500" height="330" fill="url(#decParch)" stroke="#5C4310" stroke-width="1.5"/>' +
      '<rect x="158" y="94" width="484" height="314" fill="none" stroke="#C9A037" stroke-width="1.2"/>' +
      '<text x="400" y="128" text-anchor="middle" font-family="Cinzel, Palatino, serif" font-weight="700" font-size="13" letter-spacing="6" fill="#6A5010">SENATUS CONSULTUM</text>' +
      '<text x="400" y="158" text-anchor="middle" font-family="Cinzel, Palatino, serif" font-weight="700" font-size="22" letter-spacing="3" fill="#3A2A12">SENATE DECREE!</text>' +
      '<text x="400" y="182" text-anchor="middle" font-family="Cinzel, Palatino, serif" font-weight="700" font-size="12" letter-spacing="3" fill="#8A6418">CARTHAGE MUST BE DESTROYED</text>' +
      '<image href="' + card + '" x="188" y="196" width="150" height="200" preserveAspectRatio="xMidYMid meet"/>' +
      '<rect x="188" y="196" width="150" height="200" fill="none" stroke="#5C4310" stroke-width="1.4"/>' +
      '<text x="368" y="230" font-family="Cinzel, Palatino, serif" font-weight="700" font-size="13" fill="#3A2A12">CARTHAGO DELENDA EST</text>' +
      '<text x="368" y="258" font-family="EB Garamond, Garamond, Palatino, serif" font-size="13" fill="#3A2A12">Each player sends 1 troop to</text>' +
      '<text x="368" y="276" font-family="EB Garamond, Garamond, Palatino, serif" font-size="13" fill="#3A2A12">fight Carthage together (a</text>' +
      '<text x="368" y="294" font-family="EB Garamond, Garamond, Palatino, serif" font-size="13" fill="#3A2A12">province must keep 1). No</text>' +
      '<text x="368" y="312" font-family="EB Garamond, Garamond, Palatino, serif" font-size="13" fill="#3A2A12">cards or perks. If Carthage</text>' +
      '<text x="368" y="330" font-family="EB Garamond, Garamond, Palatino, serif" font-size="13" fill="#3A2A12">falls: +1 Prestige per sender;</text>' +
      '<text x="368" y="348" font-family="EB Garamond, Garamond, Palatino, serif" font-size="13" fill="#3A2A12">survivors go to Roma.</text>' +
      "</g>" +
      /* left roll */
      '<g class="dec-roll-l">' +
      '<rect x="132" y="78" width="28" height="346" rx="13" fill="url(#decGoldH)" stroke="#5C4310" stroke-width="1.3"/>' +
      '<rect x="140" y="84" width="12" height="334" rx="6" fill="#F6E7A8" opacity=".35"/>' +
      "</g>" +
      /* right roll */
      '<g class="dec-roll-r">' +
      '<rect x="640" y="78" width="28" height="346" rx="13" fill="url(#decGoldH)" stroke="#5C4310" stroke-width="1.3"/>' +
      '<rect x="648" y="84" width="12" height="334" rx="6" fill="#F6E7A8" opacity=".35"/>' +
      "</g>" +
      /* SPQR seal, stamped after unfurl */
      '<g class="dec-seal">' +
      '<circle cx="400" cy="378" r="22" fill="#7A1A1A" stroke="#5C4310" stroke-width="1.2"/>' +
      '<circle cx="400" cy="378" r="17" fill="none" stroke="#E8C878" stroke-width="1.3"/>' +
      '<text x="400" y="383" text-anchor="middle" font-family="Cinzel, Palatino, serif" font-weight="700" font-size="8" letter-spacing="1.5" fill="#F6E7A8">SPQR</text>' +
      "</g>" +
      "</g></svg>"
    );
  }

  function merlons(x, y, w, h, n) {
    var s = "";
    var cw = w / (n * 2 - 1);
    for (var i = 0; i < n; i++) {
      s +=
        '<rect x="' + (x + i * 2 * cw).toFixed(1) + '" y="' + y + '" width="' + cw.toFixed(1) +
        '" height="' + h + '" fill="url(#decStone)" stroke="#5C4310" stroke-width="0.8"/>';
    }
    return s;
  }

  function carthageWalls() {
    return (
      '<g class="dec-walls">' +
      /* far hills */
      '<ellipse cx="400" cy="268" rx="340" ry="36" fill="#C9B07A" opacity=".55"/>' +
      /* main wall */
      '<rect x="230" y="210" width="340" height="110" fill="url(#decStone)" stroke="#5C4310" stroke-width="1.4"/>' +
      merlons(230, 192, 340, 20, 9) +
      /* left tower */
      '<rect x="198" y="168" width="52" height="162" fill="url(#decStone)" stroke="#5C4310" stroke-width="1.3"/>' +
      merlons(198, 150, 52, 20, 2) +
      '<rect x="210" y="210" width="16" height="22" fill="#3A2A12" stroke="#5C4310" stroke-width="0.7"/>' +
      /* right tower */
      '<rect x="550" y="168" width="52" height="162" fill="url(#decStone)" stroke="#5C4310" stroke-width="1.3"/>' +
      merlons(550, 150, 52, 20, 2) +
      '<rect x="574" y="210" width="16" height="22" fill="#3A2A12" stroke="#5C4310" stroke-width="0.7"/>' +
      /* gate */
      '<path d="M368,320 L368,268 Q400,230 432,268 L432,320 Z" fill="#3A2A12" stroke="#5C4310" stroke-width="1.2"/>' +
      '<path d="M400,320 L400,250" stroke="#C9A037" stroke-width="1" opacity=".5"/>' +
      /* ground */
      '<ellipse cx="400" cy="328" rx="380" ry="18" fill="#8A6A3A" opacity=".28"/>' +
      '<text x="400" y="184" text-anchor="middle" font-family="Cinzel, Palatino, serif" font-weight="700" font-size="11" letter-spacing="4" fill="#3A2A12">CARTHAGO</text>' +
      "</g>"
    );
  }

  function soldier(color, face) {
    /* face: 1 right, -1 left. Local origin at feet. */
    var c = parseColor(color);
    var mid = hex(c);
    var dark = hex(mix(c, { r: 20, g: 8, b: 6 }, 0.4));
    var ink = luma(c) > 0.55 ? "#3A2A12" : "#F6E8C4";
    return (
      '<g class="dec-step" fill="' + mid + '" stroke="#5C4310" stroke-width="0.9" stroke-linejoin="round">' +
      '<g transform="scale(' + face + ',1)">' +
      /* back leg */
      '<path d="M-3,-14 L-8,0" fill="none" stroke="#3A2A12" stroke-width="2.2" stroke-linecap="round"/>' +
      /* front leg */
      '<path d="M2,-14 L7,0" fill="none" stroke="#3A2A12" stroke-width="2.2" stroke-linecap="round"/>' +
      /* tunic */
      '<path d="M-7,-28 L7,-28 L8,-14 L-8,-14 Z" fill="' + mid + '"/>' +
      /* shield */
      '<ellipse cx="-11" cy="-24" rx="7" ry="10" fill="' + dark + '" stroke="#C9A037" stroke-width="1.1"/>' +
      '<circle cx="-11" cy="-24" r="2.1" fill="#E8C878" stroke="#5C4310" stroke-width="0.5"/>' +
      /* spear */
      '<path d="M12,-48 L12,-8" fill="none" stroke="#8A6418" stroke-width="1.4"/>' +
      '<path d="M12,-52 L9,-44 L15,-44 Z" fill="url(#decGoldV)" stroke="#5C4310" stroke-width="0.6"/>' +
      /* head + helmet */
      '<circle cx="0" cy="-36" r="6.2" fill="#E8C8A0" stroke="#5C4310" stroke-width="0.8"/>' +
      '<path d="M-7,-38 Q0,-48 7,-38 L6,-34 L-6,-34 Z" fill="url(#decGoldV)" stroke="#5C4310" stroke-width="0.8"/>' +
      '<path d="M0,-47 L0,-54" stroke="#C9A037" stroke-width="1.2" stroke-linecap="round"/>' +
      "</g></g>"
    );
  }

  function standard(color) {
    var mid = hex(parseColor(color));
    return (
      '<g stroke="#5C4310" stroke-width="0.8">' +
      '<rect x="-1.5" y="-38" width="3" height="38" fill="url(#decGoldH)"/>' +
      '<rect x="-10" y="-60" width="20" height="22" fill="' + mid + '" stroke="#C9A037" stroke-width="0.9"/>' +
      '<path d="M0,-68 L-3,-60 L3,-60 Z" fill="url(#decGoldV)"/>' +
      "</g>"
    );
  }

  function legionGroup(color, destX, destY, fromX, fromY, count, face, delay) {
    var dx = (fromX - destX).toFixed(1) + "px";
    var dy = (fromY - destY).toFixed(1) + "px";
    var figs = "";
    var i;
    /* standard bearer in front, then troops in a short file */
    figs += '<g transform="translate(0,0)">' + standard(color) + soldier(color, face) + "</g>";
    for (i = 1; i < count; i++) {
      var bx = -face * (14 + i * 16);
      var by = (i % 2 === 0 ? -2 : 3);
      figs += '<g transform="translate(' + bx + "," + by + ')">' + soldier(color, face) + "</g>";
    }
    return (
      '<g class="dec-legion" style="--dx:' + dx + ";--dy:" + dy + ";animation-delay:" + delay + 's">' +
      '<g transform="translate(' + destX + "," + destY + ')">' +
      figs +
      "</g></g>"
    );
  }

  function dustPuffs() {
    var s = '<g class="dec-dust" fill="#C9B07A" opacity=".5">';
    var xs = [240, 300, 500, 560, 200, 600];
    for (var i = 0; i < xs.length; i++) {
      s += '<ellipse cx="' + xs[i] + '" cy="326" rx="18" ry="5"/>';
    }
    return s + "</g>";
  }

  function marchSVG(colors) {
    var n = colors.length || 4;
    /* distribute around left/right approaches */
    var groups = "";
    var per = Math.max(3, Math.min(5, 8 - Math.min(n, 6)));
    for (var i = 0; i < n; i++) {
      var left = i % 2 === 0;
      var face = left ? 1 : -1;
      var lane = Math.floor(i / 2);
      var destX = left ? 300 - lane * 28 : 500 + lane * 28;
      var destY = 330 - (lane % 3) * 8;
      var fromX = left ? destX - 420 - lane * 30 : destX + 420 + lane * 30;
      var fromY = destY + 8;
      var delay = 0.12 + i * 0.1;
      groups += legionGroup(colors[i], destX, destY, fromX, fromY, per, face, delay);
    }
    return (
      '<svg class="dec-svg" viewBox="0 0 800 500" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      goldDefs() +
      '<rect x="0" y="0" width="800" height="260" fill="url(#decSky)"/>' +
      carthageWalls() +
      dustPuffs() +
      groups +
      "</svg>"
    );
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

  function mount(el, kind, html, svg, duration, soundName, hold, soundDelay) {
    el = resolveEl(el);
    var box = ensureHost(el);
    clearTimers(box.host);
    var shadow = box.shadow;
    shadow.innerHTML = "";
    var style = document.createElement("style");
    style.textContent = CSS;
    shadow.appendChild(style);

    var scene = document.createElement("div");
    scene.className = "dec-scene dec-" + kind;
    scene.setAttribute("role", "img");
    scene.innerHTML =
      '<div class="dec-bg"></div>' +
      svg +
      html +
      '<div class="dec-vignette"></div>' +
      '<div class="dec-frame"></div>';
    shadow.appendChild(scene);

    var promise = new Promise(function (resolve) {
      box.host._decResolve = resolve;
    });

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        scene.classList.add("is-on", "is-playing");
        if (soundDelay) {
          later(box.host, soundDelay, function () { playSound(soundName); });
        } else {
          playSound(soundName);
        }
      });
    });

    if (!hold) {
      later(box.host, duration, function () {
        scene.classList.add("is-out");
        later(box.host, 480, function () {
          shadow.innerHTML = "";
          if (box.host._decResolve) {
            var r = box.host._decResolve;
            box.host._decResolve = null;
            r(true);
          }
        });
      });
    } else {
      later(box.host, duration, function () {
        if (box.host._decResolve) {
          var r = box.host._decResolve;
          box.host._decResolve = null;
          r(true);
        }
      });
    }
    return promise;
  }

  function normalizeColors(arr) {
    if (!arr || !arr.length) return DEFAULT_COLORS.slice();
    var out = [];
    for (var i = 0; i < arr.length; i++) out.push(hex(parseColor(arr[i])));
    return out.length ? out : DEFAULT_COLORS.slice();
  }

  function playScroll(el, opts) {
    opts = opts || {};
    var roll = opts.roll === 2 ? 2 : opts.roll === 9 ? 9 : (Math.random() < 0.5 ? 2 : 9);
    var html = dicePair(roll);
    var hold = !!opts.hold;
    var duration = opts.duration || 4200;
    /* sting after the dice land and the scroll begins to drop */
    return mount(el, "scroll", html, scrollSVG(), duration, "scroll", hold, 1000);
  }

  function playMarch(el, opts) {
    opts = opts || {};
    var colors = normalizeColors(opts.colors);
    var html =
      '<div class="dec-title"><div class="dec-kicker">SENATE DECREE</div>' +
      '<div class="dec-headline">CARTHAGE MUST BE DESTROYED</div></div>';
    var hold = !!opts.hold;
    var duration = opts.duration || 4000;
    return mount(el, "march", html, marchSVG(colors), duration, "march", hold, 0);
  }


  function burnDefs() {
    return (
      "<defs>" +
      '<linearGradient id="decStone" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#C4A06A"/><stop offset="55%" stop-color="#8A6A3A"/><stop offset="100%" stop-color="#5C4310"/>' +
      "</linearGradient>" +
      '<linearGradient id="decFireTint" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#F0A020" stop-opacity=".7"/><stop offset="45%" stop-color="#C43A10" stop-opacity=".45"/>' +
      '<stop offset="100%" stop-color="#8E1F1A" stop-opacity=".2"/>' +
      "</linearGradient>" +
      '<radialGradient id="decGlow" cx="50%" cy="56%" r="58%">' +
      '<stop offset="0%" stop-color="#F6C040" stop-opacity=".88"/><stop offset="32%" stop-color="#E06020" stop-opacity=".5"/>' +
      '<stop offset="68%" stop-color="#C43A10" stop-opacity=".16"/><stop offset="100%" stop-color="#C43A10" stop-opacity="0"/>' +
      "</radialGradient>" +
      '<radialGradient id="decGlowGate" cx="50%" cy="50%" r="50%">' +
      '<stop offset="0%" stop-color="#FFE080" stop-opacity=".75"/><stop offset="45%" stop-color="#F07020" stop-opacity=".38"/>' +
      '<stop offset="100%" stop-color="#F07020" stop-opacity="0"/>' +
      "</radialGradient>" +
      '<radialGradient id="decSmokeG" cx="50%" cy="55%" r="50%">' +
      '<stop offset="0%" stop-color="#5A4A42" stop-opacity=".92"/><stop offset="55%" stop-color="#3A2C26" stop-opacity=".55"/>' +
      '<stop offset="100%" stop-color="#2A201A" stop-opacity="0"/>' +
      "</radialGradient>" +
      '<radialGradient id="decSmokeLite" cx="50%" cy="50%" r="50%">' +
      '<stop offset="0%" stop-color="#7A6A60" stop-opacity=".8"/><stop offset="100%" stop-color="#4A3A32" stop-opacity="0"/>' +
      "</radialGradient>" +
      "</defs>"
    );
  }

  function tonguePath(w, h, lean) {
    lean = lean || 0;
    var tipX = lean * w * 0.28;
    var l = (-w * 0.54).toFixed(1);
    var r = (w * 0.54).toFixed(1);
    var y1 = (-h * 0.12).toFixed(1);
    var y2 = (-h * 0.46).toFixed(1);
    var y3 = (-h * 0.78).toFixed(1);
    var yTip = (-h).toFixed(1);
    var midL = (l * 0.4 + tipX * 0.35).toFixed(1);
    return (
      "M0,0 C" + l + "," + y1 + " " + l + "," + y2 + " " + midL + "," + y3 +
      " C" + (tipX * 0.55).toFixed(1) + "," + (-h * 0.95).toFixed(1) + " " +
      tipX.toFixed(1) + "," + yTip + " " + tipX.toFixed(1) + "," + yTip +
      " C" + (tipX + w * 0.16).toFixed(1) + "," + (-h * 0.82).toFixed(1) + " " +
      r + "," + y2 + " " + r + "," + y1 +
      " C" + (w * 0.28).toFixed(1) + ",0 " + (w * 0.1).toFixed(1) + ",0 0,0 Z"
    );
  }

  function flameAt(x, y, w, h, delay, lean) {
    lean = lean || 0;
    var ow = w, oh = h;
    var mw = w * 0.74, mh = h * 0.84;
    var cw = w * 0.42, ch = h * 0.58;
    return (
      '<g transform="translate(' + x + "," + y + ')">' +
      '<g class="dec-flame-wrap" style="--delay:' + delay + 's">' +
      '<ellipse cx="0" cy="' + (-h * 0.08).toFixed(1) + '" rx="' + (w * 0.72).toFixed(1) +
      '" ry="' + (h * 0.22).toFixed(1) + '" fill="#F0A020" opacity=".32"/>' +
      '<g class="dec-flame-sway">' +
      '<path d="' + tonguePath(ow, oh, lean) + '" fill="#8E1F1A"/>' +
      '<g class="dec-flame-mid">' +
      '<path d="' + tonguePath(mw, mh, lean * 0.7) + '" fill="#F07818"/>' +
      "</g>" +
      '<g class="dec-flame-core">' +
      '<path d="' + tonguePath(cw, ch, lean * 0.4) + '" fill="#FFF3C0"/>' +
      "</g></g></g></g>"
    );
  }

  function smokeAt(x, y, rx, ry, delay, lite) {
    return (
      '<ellipse class="dec-smoke-p" style="--delay:' + delay + 's" cx="' + x + '" cy="' + y +
      '" rx="' + rx + '" ry="' + ry + '" fill="url(#' + (lite ? "decSmokeLite" : "decSmokeG") + ')"/>'
    );
  }

  function chunk(x, y, w, h, delay, spin, dx, dy) {
    return (
      '<g class="dec-chunk" style="--delay:' + delay + "s;--spin:" + spin + "deg;--dx:" + dx + "px;--dy:" + dy + 'px">' +
      '<g transform="translate(' + x + "," + y + ')">' +
      '<rect x="' + (-w / 2) + '" y="' + (-h) + '" width="' + w + '" height="' + h +
      '" fill="url(#decStone)" stroke="#5C4310" stroke-width="0.8"/>' +
      "</g></g>"
    );
  }

  function burnSVG() {
    var flames =
      flameAt(400, 322, 104, 128, 0.18, 0.12) +
      flameAt(362, 322, 78, 100, 0.28, -0.75) +
      flameAt(440, 322, 82, 106, 0.24, 0.8) +
      flameAt(400, 322, 62, 88, 0.38, -0.25) +
      flameAt(300, 210, 64, 86, 0.5, -0.55) +
      flameAt(500, 210, 66, 90, 0.56, 0.55) +
      flameAt(378, 210, 60, 78, 0.42, -0.35) +
      flameAt(424, 210, 58, 74, 0.48, 0.4) +
      flameAt(340, 214, 54, 74, 0.82, -0.8) +
      flameAt(460, 214, 56, 78, 0.78, 0.8) +
      flameAt(250, 322, 52, 70, 0.95, -0.45) +
      flameAt(550, 322, 52, 70, 1.0, 0.45);
    var smokeBack =
      smokeAt(400, 200, 118, 70, 0.28) +
      smokeAt(350, 175, 86, 52, 0.42) +
      smokeAt(450, 170, 90, 54, 0.48) +
      smokeAt(224, 145, 80, 48, 0.5) +
      smokeAt(576, 140, 82, 48, 0.55) +
      smokeAt(310, 180, 68, 40, 0.7) +
      smokeAt(490, 176, 70, 40, 0.74);
    var smokeFront =
      smokeAt(400, 128, 110, 64, 0.7, true) +
      smokeAt(400, 88, 128, 74, 1.05) +
      smokeAt(400, 50, 100, 56, 1.45, true) +
      smokeAt(200, 105, 74, 46, 0.85) +
      smokeAt(224, 68, 88, 52, 1.2, true) +
      smokeAt(600, 100, 76, 46, 0.9) +
      smokeAt(576, 64, 90, 54, 1.25, true) +
      smokeAt(280, 118, 78, 48, 1.0) +
      smokeAt(520, 112, 78, 48, 1.05);
    /* falling merlons / wall chunks (main wall merlons at y=192, wall 230-570) */
    var chunks =
      chunk(268, 212, 20, 20, 1.12, 48, -12, 90) +
      chunk(344, 212, 20, 20, 1.22, -40, 18, 96) +
      chunk(456, 212, 20, 20, 1.18, 55, 10, 88) +
      chunk(532, 212, 20, 20, 1.32, -52, 16, 100) +
      chunk(400, 230, 28, 18, 1.55, 20, 6, 70) +
      chunk(224, 150, 18, 18, 1.45, -60, -20, 110) +
      chunk(576, 150, 18, 18, 1.58, 58, 22, 108);
    return (
      '<svg class="dec-svg" viewBox="0 0 800 500" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      burnDefs() +
      '<rect x="0" y="0" width="800" height="500" fill="url(#decGlow)" class="dec-glow"/>' +
      '<ellipse class="dec-glow-gate" cx="400" cy="270" rx="280" ry="170" fill="url(#decGlowGate)"/>' +
      smokeBack +
      '<g class="dec-walls">' +
      '<ellipse cx="400" cy="268" rx="340" ry="36" fill="#6A4A28" opacity=".55"/>' +
      /* main wall (stays, cracks overlay) */
      '<rect x="230" y="210" width="340" height="110" fill="url(#decStone)" stroke="#5C4310" stroke-width="1.4"/>' +
      merlons(230, 192, 340, 20, 9) +
      '<rect class="dec-stone-tint" x="230" y="192" width="340" height="128" fill="url(#decFireTint)"/>' +
      /* cracks */
      '<g class="dec-crack" fill="none" stroke="#2A1A0A" stroke-width="2" stroke-linecap="round">' +
      '<path d="M300,210 L318,248 L308,280 L330,320"/>' +
      '<path d="M470,210 L455,250 L468,290 L450,320"/>' +
      '<path d="M400,210 L408,250"/>' +
      "</g>" +
      /* left tower */
      '<g class="dec-tower-l">' +
      '<rect x="198" y="168" width="52" height="162" fill="url(#decStone)" stroke="#5C4310" stroke-width="1.3"/>' +
      merlons(198, 150, 52, 20, 2) +
      '<rect class="dec-stone-tint" x="198" y="150" width="52" height="180" fill="url(#decFireTint)"/>' +
      '<rect x="210" y="210" width="16" height="22" fill="#3A2A12" stroke="#5C4310" stroke-width="0.7"/>' +
      flameAt(224, 168, 62, 110, 0.65, -0.3) +
      "</g>" +
      /* right tower */
      '<g class="dec-tower-r">' +
      '<rect x="550" y="168" width="52" height="162" fill="url(#decStone)" stroke="#5C4310" stroke-width="1.3"/>' +
      merlons(550, 150, 52, 20, 2) +
      '<rect class="dec-stone-tint" x="550" y="150" width="52" height="180" fill="url(#decFireTint)"/>' +
      '<rect x="574" y="210" width="16" height="22" fill="#3A2A12" stroke="#5C4310" stroke-width="0.7"/>' +
      flameAt(576, 168, 64, 114, 0.72, 0.35) +
      "</g>" +
      /* gate, split */
      '<path class="dec-gate-l" d="M368,320 L368,268 Q400,230 400,250 L400,320 Z" fill="#2A1A12" stroke="#5C4310" stroke-width="1.2"/>' +
      '<path class="dec-gate-r" d="M400,320 L400,250 Q400,230 432,268 L432,320 Z" fill="#2A1A12" stroke="#5C4310" stroke-width="1.2"/>' +
      '<ellipse cx="400" cy="328" rx="380" ry="18" fill="#4A3020" opacity=".4"/>' +
      '<text x="400" y="184" text-anchor="middle" font-family="Cinzel, Palatino, serif" font-weight="700" font-size="11" letter-spacing="4" fill="#E8C878">CARTHAGO</text>' +
      "</g>" +
      chunks +
      flames +
      smokeFront +
      "</svg>"
    );
  }

  function makeEmbers(n) {
    var html = '<div class="dec-embers">';
    for (var i = 0; i < n; i++) {
      var left = 22 + Math.random() * 56;
      var delay = (0.3 + Math.random() * 2.2).toFixed(2);
      var dur = (1.8 + Math.random() * 1.6).toFixed(2);
      var drift = (Math.random() * 70 - 35).toFixed(0);
      var hue = i % 3;
      var bg = hue === 0 ? "#F6E7A8" : hue === 1 ? "#F0A020" : "#C43A10";
      html +=
        '<div class="dec-ember" style="left:' + left + "%;background:" + bg +
        ";--delay:" + delay + "s;--dur:" + dur + "s;--drift:" + drift +
        'px;--reps:3;width:' + (3 + Math.random() * 3).toFixed(1) + "px;height:" +
        (3 + Math.random() * 4).toFixed(1) + 'px"></div>';
    }
    return html + "</div>";
  }

  function playBurn(el, opts) {
    opts = opts || {};
    var html =
      '<div class="dec-title dec-burn-title"><div class="dec-headline">CARTHAGO DELENDA EST</div></div>' +
      makeEmbers(28);
    var hold = !!opts.hold;
    var duration = opts.duration || 4500;
    return mount(el, "burn", html, burnSVG(), duration, "burn", hold, 0);
  }

  function play(el, opts) {
    opts = opts || {};
    var v = String(opts.variant || "scroll").toLowerCase();
    if (v === "march") return playMarch(el, opts);
    if (v === "burn") return playBurn(el, opts);
    return playScroll(el, opts);
  }

  function stop(el) {
    try {
      el = resolveEl(el);
    } catch (e) {
      return;
    }
    var host = el.querySelector(":scope > .dec-host");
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
    var host = el.querySelector(":scope > .dec-host");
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

  root.ImperatorDecree = {
    play: play,
    playScroll: playScroll,
    playMarch: playMarch,
    playBurn: playBurn,
    stop: stop,
    seek: seek,
    setMuted: setMuted,
    isMuted: isMuted,
    DEFAULT_COLORS: DEFAULT_COLORS.slice()
  };
})(typeof window !== "undefined" ? window : this);
