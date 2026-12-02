/* Imperator card-play animations
 * API: ImperatorCards.play(el, { face, effect, back, exit })
 *      effect: 'generic' | 'elephants' | 'assassin' | 'sneak_attack_sea'
 * Self-contained; no CDNs. Pair with imperator-cards.css and card-back.svg.
 */
(function (root) {
  "use strict";

  var VERSION = "1.0.0";
  var BASE = (function () {
    var scripts = document.getElementsByTagName("script");
    var i, src;
    for (i = scripts.length - 1; i >= 0; i--) {
      src = scripts[i].src || "";
      if (src.indexOf("imperator-cards.js") !== -1) {
        return src.replace(/\/[^\/]*$/, "/");
      }
    }
    return "";
  })();

  var DEFAULTS = {
    face: "",
    effect: "generic",
    back: null,
    exit: "discard",
    sound: true,
    banner: null
  };

  var DURATION = 2.90;
  var T = {
    slide: 0.50,
    flipStart: 0.45,
    flipEnd: 1.02,
    holdEnd: 2.20,
    end: 2.90
  };

  var EFFECT_LABELS = {
    generic: { kicker: "Battle Card", title: "Card Played" },
    elephants: { kicker: "Battle Card", title: "Elephants!" },
    assassin: { kicker: "Game Card", title: "Assassin!" },
    sneak_attack_sea: { kicker: "Game Card", title: "Sneak Attack from the Sea!" }
  };

  var EXTRA = {};
  function register(name, spec) {
    if (!name || !spec) return;
    EXTRA[name] = spec;
    if (spec.banner || spec.kicker) {
      EFFECT_LABELS[name] = {
        kicker: spec.kicker || "Game Card",
        title: spec.banner || name
      };
    }
    if (spec.sound) SOUND_MAP[name] = spec.sound;
  }
  /* Filled after SOUND_FILES is declared; see SOUND_MAP alias below. */
  var SOUND_MAP = {};

  var muted = true;
  var unlocked = false;
  var userSetMute = false;
  var audioCache = {};
  var active = new WeakMap();

  function backUrl(opts) {
    return (opts && opts.back) || BASE + "card-back.svg";
  }

  function soundUrl(name, ext) {
    return BASE + "sounds/" + name + "." + ext;
  }

  function $(tag, cls, html) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (html) el.innerHTML = html;
    return el;
  }

  /* ---------- SVG snippets ---------- */
  var ELEPHANT_SVG = "<svg viewBox=\"0 0 480 280\" xmlns=\"http://www.w3.org/2000/svg\">\n  <defs>\n    <linearGradient id=\"icEleHide\" x1=\"0.15\" y1=\"0\" x2=\"0.7\" y2=\"1\">\n      <stop offset=\"0%\" stop-color=\"#C9BDA8\"/>\n      <stop offset=\"40%\" stop-color=\"#8E7E68\"/>\n      <stop offset=\"100%\" stop-color=\"#5C5044\"/>\n    </linearGradient>\n    <linearGradient id=\"icEleHead\" x1=\"0.2\" y1=\"0\" x2=\"0.9\" y2=\"1\">\n      <stop offset=\"0%\" stop-color=\"#D4C8B4\"/>\n      <stop offset=\"40%\" stop-color=\"#9A8A74\"/>\n      <stop offset=\"100%\" stop-color=\"#5C5044\"/>\n    </linearGradient>\n    <linearGradient id=\"icEleEar\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\">\n      <stop offset=\"0%\" stop-color=\"#C4B8A4\"/>\n      <stop offset=\"45%\" stop-color=\"#7A6C58\"/>\n      <stop offset=\"100%\" stop-color=\"#4A4036\"/>\n    </linearGradient>\n    <linearGradient id=\"icEleTusk\" x1=\"0\" y1=\"0\" x2=\"0.2\" y2=\"1\">\n      <stop offset=\"0%\" stop-color=\"#FFF8E8\"/>\n      <stop offset=\"45%\" stop-color=\"#F0E4C4\"/>\n      <stop offset=\"100%\" stop-color=\"#CDB892\"/>\n    </linearGradient>\n    <linearGradient id=\"icEleRed\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n      <stop offset=\"0%\" stop-color=\"#C42A22\"/>\n      <stop offset=\"55%\" stop-color=\"#8B1818\"/>\n      <stop offset=\"100%\" stop-color=\"#5C1010\"/>\n    </linearGradient>\n    <linearGradient id=\"icEleGold\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n      <stop offset=\"0%\" stop-color=\"#F3E0A6\"/>\n      <stop offset=\"45%\" stop-color=\"#E0B44F\"/>\n      <stop offset=\"100%\" stop-color=\"#A67820\"/>\n    </linearGradient>\n    <linearGradient id=\"icEleWood\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n      <stop offset=\"0%\" stop-color=\"#C48A48\"/>\n      <stop offset=\"40%\" stop-color=\"#8B5A28\"/>\n      <stop offset=\"100%\" stop-color=\"#5A3414\"/>\n    </linearGradient>\n    <linearGradient id=\"icEleWoodLite\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\">\n      <stop offset=\"0%\" stop-color=\"#D4A060\"/>\n      <stop offset=\"100%\" stop-color=\"#8B5A28\"/>\n    </linearGradient>\n    <linearGradient id=\"icEleBronze\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n      <stop offset=\"0%\" stop-color=\"#E0C878\"/>\n      <stop offset=\"50%\" stop-color=\"#C4A050\"/>\n      <stop offset=\"100%\" stop-color=\"#7A5A20\"/>\n    </linearGradient>\n    <linearGradient id=\"icEleLeg\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0.1\">\n      <stop offset=\"0%\" stop-color=\"#C4B8A4\"/>\n      <stop offset=\"40%\" stop-color=\"#8A7A64\"/>\n      <stop offset=\"100%\" stop-color=\"#4A4036\"/>\n    </linearGradient>\n  </defs>\n\n  <g transform=\"translate(10,2)\">\n    <!-- tail -->\n    <path d=\"M70 138 C30 128 16 160 26 204\" fill=\"none\" stroke=\"#6A5C4C\" stroke-width=\"7\" stroke-linecap=\"round\"/>\n    <path d=\"M22 196 C16 214 36 222 42 204 C34 212 24 206 22 196Z\" fill=\"#5C5044\"/>\n    <path d=\"M70 138 C40 132 26 156 32 186\" fill=\"none\" stroke=\"#C4B8A4\" stroke-width=\"2\" stroke-linecap=\"round\" opacity=\"0.45\"/>\n\n    <!-- FAR legs -->\n    <path d=\"M118 168 L108 242 C108 254 124 258 134 248 L140 170Z\" fill=\"#5C5044\"/>\n    <path d=\"M108 240 L134 240 L132 254 C124 262 110 260 108 248Z\" fill=\"#3A322C\"/>\n    <path d=\"M248 164 L236 244 C236 256 252 260 262 250 L268 164Z\" fill=\"#5C5044\"/>\n    <path d=\"M236 242 L262 242 L260 256 C252 264 238 262 236 250Z\" fill=\"#3A322C\"/>\n\n    <!-- NEAR hind -->\n    <path d=\"M142 160 L152 244 C154 258 178 260 186 246 L174 158Z\" fill=\"url(#icEleLeg)\"/>\n    <path d=\"M156 162 L164 232\" stroke=\"#E6DCC8\" stroke-width=\"6\" opacity=\"0.32\" fill=\"none\" stroke-linecap=\"round\"/>\n    <path d=\"M150 240 L188 238 L186 256 C174 266 152 264 150 250Z\" fill=\"#3A322C\"/>\n    <g fill=\"#E8D5A3\">\n      <path d=\"M156 252 l5 8 4 -7\"/><path d=\"M166 254 l5 8 4 -7\"/><path d=\"M176 252 l4 7 4 -7\"/>\n    </g>\n    <path d=\"M158 200 Q170 196 176 208\" fill=\"none\" stroke=\"#5C5044\" stroke-width=\"1.5\" opacity=\"0.5\"/>\n\n    <!-- NEAR fore, stepping -->\n    <path d=\"M262 158 L296 242 C300 256 324 258 330 242 L294 154Z\" fill=\"url(#icEleLeg)\"/>\n    <path d=\"M276 160 L298 226\" stroke=\"#E6DCC8\" stroke-width=\"6.5\" opacity=\"0.32\" fill=\"none\" stroke-linecap=\"round\"/>\n    <path d=\"M294 238 L332 236 L330 254 C318 266 296 264 292 248Z\" fill=\"#3A322C\"/>\n    <g fill=\"#E8D5A3\">\n      <path d=\"M300 248 l5 8 4 -7\"/><path d=\"M310 250 l5 8 4 -7\"/><path d=\"M320 248 l4 7 4 -7\"/>\n    </g>\n    <path d=\"M276 198 Q290 192 300 206\" fill=\"none\" stroke=\"#5C5044\" stroke-width=\"1.5\" opacity=\"0.5\"/>\n\n    <!-- BODY: shoulder hump, dipped back, rounded rump, sagging belly \u2014 not an ellipse -->\n    <path d=\"M72 142\n             C60 112, 78 84, 118 76\n             C160 66, 210 70, 252 86\n             C278 96, 296 114, 304 132\n             C308 146, 300 168, 282 180\n             C250 200, 190 210, 136 206\n             C96 202, 72 176, 72 142Z\"\n          fill=\"url(#icEleHide)\"/>\n    <!-- top highlight along the spine / shoulder -->\n    <path d=\"M100 100 C140 74, 210 74, 258 96 C230 84, 170 80, 120 100 C100 110, 96 120, 100 100Z\"\n          fill=\"#E6DCC8\" opacity=\"0.5\"/>\n    <!-- shoulder highlight -->\n    <ellipse cx=\"230\" cy=\"108\" rx=\"44\" ry=\"22\" fill=\"#D8CCB8\" opacity=\"0.35\"/>\n    <!-- belly / underside shadow -->\n    <path d=\"M100 176 C140 200, 210 206, 270 184 C240 202, 170 206, 110 188Z\"\n          fill=\"#3A322C\" opacity=\"0.38\"/>\n    <!-- rump shade -->\n    <path d=\"M80 130 C70 150, 80 172, 104 186 C90 160, 80 140, 88 120Z\" fill=\"#5C5044\" opacity=\"0.3\"/>\n    <!-- shoulder crease -->\n    <path d=\"M248 100 C262 122, 266 150, 254 174\" fill=\"none\" stroke=\"#5C5044\" stroke-width=\"2\" opacity=\"0.3\"/>\n\n    <!-- CAPARISON: saddle cloth under the howdah, hanging down the flank (not a neck scarf) -->\n    <path d=\"M128 96 C168 78, 230 80, 258 104\n             L264 128\n             C230 116, 170 116, 130 130 Z\"\n          fill=\"url(#icEleRed)\"/>\n    <path d=\"M130 96 C168 80, 228 82, 256 104 L254 114 C226 94, 168 92, 132 108Z\"\n          fill=\"#C42A22\" opacity=\"0.45\"/>\n    <path d=\"M130 97 C168 80, 228 82, 256 104\" fill=\"none\" stroke=\"url(#icEleGold)\" stroke-width=\"3\" stroke-linecap=\"round\"/>\n    <path d=\"M132 128 C174 116, 226 116, 262 126\" fill=\"none\" stroke=\"url(#icEleGold)\" stroke-width=\"2\"/>\n    <!-- hanging drape on the near flank, mid-body -->\n    <path d=\"M168 118 L226 118 L232 186 C226 198, 188 200, 180 186 L172 130 Z\" fill=\"url(#icEleRed)\"/>\n    <path d=\"M170 118 L224 118 L222 130 L172 130Z\" fill=\"#C42A22\" opacity=\"0.35\"/>\n    <path d=\"M172 118 L224 118\" stroke=\"url(#icEleGold)\" stroke-width=\"2\"/>\n    <!-- gold fringe -->\n    <g stroke=\"#E0B44F\" stroke-width=\"1.7\" stroke-linecap=\"round\">\n      <path d=\"M184 186 l0 12\"/><path d=\"M192 190 l0 13\"/><path d=\"M200 192 l0 13\"/>\n      <path d=\"M208 190 l0 12\"/><path d=\"M216 186 l1 11\"/><path d=\"M224 180 l1 10\"/>\n    </g>\n    <g fill=\"url(#icEleGold)\">\n      <circle cx=\"154\" cy=\"110\" r=\"2.3\"/>\n      <circle cx=\"178\" cy=\"104\" r=\"2.3\"/>\n      <circle cx=\"204\" cy=\"104\" r=\"2.3\"/>\n      <circle cx=\"228\" cy=\"110\" r=\"2.3\"/>\n    </g>\n\n    <!-- HOWDAH -->\n    <g transform=\"translate(132,20)\">\n      <ellipse cx=\"50\" cy=\"86\" rx=\"52\" ry=\"7\" fill=\"#3A322C\" opacity=\"0.35\"/>\n      <path d=\"M-4 80 H104 L96 92 H4Z\" fill=\"#5A3414\"/>\n      <path d=\"M-4 80 H104 L100 84 H0Z\" fill=\"#C48A48\" opacity=\"0.4\"/>\n      <rect x=\"0\" y=\"18\" width=\"100\" height=\"64\" fill=\"url(#icEleWood)\"/>\n      <rect x=\"0\" y=\"18\" width=\"16\" height=\"64\" fill=\"#D4A060\" opacity=\"0.28\"/>\n      <g stroke=\"#4A2E14\" stroke-width=\"1.2\" fill=\"none\" opacity=\"0.8\">\n        <line x1=\"0\" y1=\"31\" x2=\"100\" y2=\"31\"/>\n        <line x1=\"0\" y1=\"44\" x2=\"100\" y2=\"44\"/>\n        <line x1=\"0\" y1=\"57\" x2=\"100\" y2=\"57\"/>\n        <line x1=\"0\" y1=\"70\" x2=\"100\" y2=\"70\"/>\n      </g>\n      <g stroke=\"#E0B888\" stroke-width=\"0.6\" opacity=\"0.35\">\n        <line x1=\"0\" y1=\"29.5\" x2=\"100\" y2=\"29.5\"/>\n        <line x1=\"0\" y1=\"42.5\" x2=\"100\" y2=\"42.5\"/>\n      </g>\n      <rect x=\"-4\" y=\"2\" width=\"9\" height=\"80\" rx=\"1\" fill=\"url(#icEleWoodLite)\"/>\n      <rect x=\"95\" y=\"2\" width=\"9\" height=\"80\" rx=\"1\" fill=\"#6B4020\"/>\n      <rect x=\"-4\" y=\"2\" width=\"3\" height=\"80\" fill=\"#E0B888\" opacity=\"0.35\"/>\n      <rect x=\"-7\" y=\"-2\" width=\"114\" height=\"10\" rx=\"1.5\" fill=\"url(#icEleWoodLite)\"/>\n      <rect x=\"-7\" y=\"-2\" width=\"114\" height=\"3.2\" fill=\"#E8C888\" opacity=\"0.45\"/>\n      <rect x=\"-7\" y=\"7\" width=\"114\" height=\"1.3\" fill=\"#4A2E14\"/>\n\n      <!-- SOLDIER in profile, facing right -->\n      <g transform=\"translate(52,10)\">\n        <!-- spear behind -->\n        <line x1=\"26\" y1=\"-42\" x2=\"14\" y2=\"36\" stroke=\"#5A3414\" stroke-width=\"2.8\" stroke-linecap=\"round\"/>\n        <path d=\"M24 -46 L30 -28 L34 -44 Z\" fill=\"#D8D4C8\" stroke=\"#7A7568\" stroke-width=\"0.5\"/>\n        <!-- torso -->\n        <path d=\"M-13 10 C-13 0 -8 -6 2 -6 C14 -6 18 2 16 12 L14 34 L-11 34Z\" fill=\"url(#icEleBronze)\"/>\n        <g stroke=\"#7A5A20\" stroke-width=\"1.05\" fill=\"none\">\n          <path d=\"M-11 8 H15\"/><path d=\"M-11 16 H15\"/><path d=\"M-11 24 H14\"/>\n        </g>\n        <path d=\"M-8 8 H6\" stroke=\"#F3E0A6\" stroke-width=\"1\" opacity=\"0.5\"/>\n        <!-- red tunic / pteruges -->\n        <path d=\"M-13 10 L-22 26 L-11 28Z\" fill=\"#8B1818\"/>\n        <path d=\"M16 10 L28 18 L18 28Z\" fill=\"#8B1818\"/>\n        <!-- neck -->\n        <path d=\"M-2 -6 L8 -6 L7 4 L-1 4Z\" fill=\"#C4A070\"/>\n        <!-- profile face -->\n        <path d=\"M0 -10 C0 -22 12 -26 18 -18 C22 -16 24 -12 20 -10\n                 C22 -8 18 -4 12 -4 C4 -4 0 -6 0 -10Z\" fill=\"#D4B080\"/>\n        <path d=\"M18 -16 L26 -12 L18 -10Z\" fill=\"#C4A070\"/> <!-- nose -->\n        <ellipse cx=\"16\" cy=\"-16\" rx=\"1.5\" ry=\"1.6\" fill=\"#3A2A1C\"/>\n        <path d=\"M14 -8 C16 -6 20 -6 22 -8\" fill=\"none\" stroke=\"#8A6A50\" stroke-width=\"0.8\" opacity=\"0.6\"/>\n        <!-- bronze helmet covering crown and back of skull -->\n        <path d=\"M-2 -14 C-4 -28 10 -34 22 -26\n                 C24 -22 22 -16 18 -14\n                 C12 -22 2 -20 -2 -14Z\" fill=\"url(#icEleBronze)\" stroke=\"#7A5A20\" stroke-width=\"0.6\"/>\n        <path d=\"M0 -22 C10 -30 20 -26 22 -20\" fill=\"none\" stroke=\"#F3E0A6\" stroke-width=\"1.2\" opacity=\"0.55\"/>\n        <!-- cheek guard -->\n        <path d=\"M16 -14 L22 -4 C18 -2 12 -4 12 -10Z\" fill=\"#C4A050\" stroke=\"#7A5A20\" stroke-width=\"0.5\"/>\n        <!-- red crest -->\n        <path d=\"M4 -28 C10 -46 24 -44 26 -28 C18 -34 10 -34 4 -28Z\" fill=\"url(#icEleRed)\"/>\n        <path d=\"M10 -30 C14 -40 22 -38 24 -30\" fill=\"none\" stroke=\"#E8A0A0\" stroke-width=\"1.1\" opacity=\"0.45\"/>\n        <!-- hand on spear -->\n        <ellipse cx=\"24\" cy=\"14\" rx=\"3.6\" ry=\"3.2\" fill=\"#D4B080\"/>\n      </g>\n    </g>\n\n    <!-- EAR: large and readable, hanging behind the head -->\n    <path d=\"M278 88\n             C318 48, 384 64, 386 128\n             C386 176, 330 186, 292 154\n             C276 136, 270 110, 278 88Z\"\n          fill=\"url(#icEleEar)\"/>\n    <path d=\"M300 100\n             C336 76, 370 96, 368 138\n             C366 168, 330 168, 304 144\n             C292 128, 290 110, 300 100Z\"\n          fill=\"#4A4036\" opacity=\"0.42\"/>\n    <path d=\"M284 96 C330 64, 380 84, 378 124\"\n          fill=\"none\" stroke=\"#E6DCC8\" stroke-width=\"4\" opacity=\"0.4\" stroke-linecap=\"round\"/>\n    <path d=\"M308 116 C340 104, 360 128, 354 154\" fill=\"none\" stroke=\"#4A4036\" stroke-width=\"1.5\" opacity=\"0.4\"/>\n    <path d=\"M300 130 C328 124, 346 144, 342 164\" fill=\"none\" stroke=\"#4A4036\" stroke-width=\"1.2\" opacity=\"0.3\"/>\n\n    <!-- HEAD: high forehead, distinct from the body -->\n    <path d=\"M286 118\n             C288 84, 322 64, 358 76\n             C382 86, 394 108, 388 132\n             C382 154, 360 168, 334 166\n             C308 164, 288 150, 286 118Z\"\n          fill=\"url(#icEleHead)\"/>\n    <!-- forehead highlight (the pale brow of the card) -->\n    <ellipse cx=\"338\" cy=\"96\" rx=\"32\" ry=\"20\" fill=\"#EDE4D4\" opacity=\"0.55\"/>\n    <path d=\"M310 100 C330 78, 366 76, 384 100\" fill=\"#D8CCB8\" opacity=\"0.35\"/>\n    <!-- jaw / cheek shadow -->\n    <path d=\"M296 140 C312 166, 356 170, 380 148 C366 168, 326 172, 300 152Z\" fill=\"#5C5044\" opacity=\"0.42\"/>\n    <!-- brow wrinkles -->\n    <path d=\"M318 100 Q346 88 370 102\" fill=\"none\" stroke=\"#5C5044\" stroke-width=\"1.7\" opacity=\"0.4\"/>\n    <path d=\"M322 108 Q346 98 368 110\" fill=\"none\" stroke=\"#5C5044\" stroke-width=\"1.2\" opacity=\"0.28\"/>\n\n    <!-- eye -->\n    <ellipse cx=\"356\" cy=\"114\" rx=\"8.5\" ry=\"7.6\" fill=\"#4A4036\"/>\n    <ellipse cx=\"356\" cy=\"114\" rx=\"6.6\" ry=\"5.8\" fill=\"#1A140C\"/>\n    <ellipse cx=\"354.2\" cy=\"112\" rx=\"2.6\" ry=\"2.3\" fill=\"#E6DCC8\"/>\n    <circle cx=\"358.5\" cy=\"115.5\" r=\"1.15\" fill=\"#F8F2E6\" opacity=\"0.8\"/>\n    <path d=\"M346 110 C352 104, 362 104, 366 112\" fill=\"none\" stroke=\"#5C5044\" stroke-width=\"1.5\"/>\n\n    <!-- HEADPLATE: crimson + gold, medallion -->\n    <path d=\"M300 96\n             C314 66, 354 54, 386 74\n             C392 86, 388 98, 378 104\n             C354 86, 322 88, 304 106 Z\"\n          fill=\"url(#icEleRed)\"/>\n    <path d=\"M308 90 C326 68, 358 62, 384 78\" fill=\"none\" stroke=\"#C42A22\" stroke-width=\"3\" opacity=\"0.4\"/>\n    <path d=\"M302 96 C316 68, 354 56, 386 74 C390 86, 386 98, 378 102\n             C354 86, 322 88, 306 104\"\n          fill=\"none\" stroke=\"url(#icEleGold)\" stroke-width=\"3.6\" stroke-linejoin=\"round\"/>\n    <path d=\"M312 98 C330 76, 360 72, 382 88\" fill=\"none\" stroke=\"#F3E0A6\" stroke-width=\"1.2\" opacity=\"0.55\"/>\n    <g transform=\"translate(344,82)\">\n      <circle r=\"14\" fill=\"url(#icEleGold)\" stroke=\"#8A6418\" stroke-width=\"0.9\"/>\n      <circle r=\"9.5\" fill=\"none\" stroke=\"#8A6418\" stroke-width=\"1\"/>\n      <circle r=\"4.6\" fill=\"#F3E0A6\"/>\n      <circle r=\"2.1\" fill=\"#C4922A\"/>\n      <g stroke=\"#8A6418\" stroke-width=\"0.75\">\n        <path d=\"M0 -10 v3.2M0 6.8 v3.2M-10 0 h3.2M6.8 0 h3.2\"/>\n      </g>\n    </g>\n\n    <!-- TUSKS -->\n    <path d=\"M360 148 C396 162, 432 156, 458 132\" fill=\"none\" stroke=\"#CDB892\" stroke-width=\"13\" stroke-linecap=\"round\"/>\n    <path d=\"M360 148 C396 162, 432 156, 458 132\" fill=\"none\" stroke=\"url(#icEleTusk)\" stroke-width=\"10\" stroke-linecap=\"round\"/>\n    <path d=\"M364 145 C396 158, 428 152, 452 132\" fill=\"none\" stroke=\"#FFF8E8\" stroke-width=\"2.8\" stroke-linecap=\"round\" opacity=\"0.75\"/>\n    <path d=\"M352 158 C386 178, 420 176, 444 154\" fill=\"none\" stroke=\"#CDB892\" stroke-width=\"11\" stroke-linecap=\"round\"/>\n    <path d=\"M352 158 C386 178, 420 176, 444 154\" fill=\"none\" stroke=\"url(#icEleTusk)\" stroke-width=\"8.2\" stroke-linecap=\"round\"/>\n    <path d=\"M356 156 C386 174, 416 172, 438 154\" fill=\"none\" stroke=\"#FFF8E8\" stroke-width=\"2.2\" stroke-linecap=\"round\" opacity=\"0.65\"/>\n\n    <!-- TRUNK, forward and raised, ringed, highlighted -->\n    <path d=\"M376 122\n             C414 110, 442 88, 450 56\n             C456 32, 442 14, 422 18\n             C408 20, 406 38, 422 48\n             C436 58, 434 80, 414 96\n             C390 112, 364 124, 344 134\"\n          fill=\"url(#icEleHead)\" stroke=\"#5C5044\" stroke-width=\"1.15\"/>\n    <path d=\"M374 130 C410 118, 436 96, 444 68 C446 88, 428 112, 392 126 C374 134, 358 138, 344 140\"\n          fill=\"#5C5044\" opacity=\"0.38\"/>\n    <path d=\"M372 118 C406 106, 432 86, 440 56 C438 72, 420 92, 392 108\"\n          fill=\"none\" stroke=\"#EDE4D4\" stroke-width=\"5.5\" stroke-linecap=\"round\" opacity=\"0.55\"/>\n    <g fill=\"none\" stroke=\"#5C5044\" stroke-width=\"1.4\" opacity=\"0.45\">\n      <path d=\"M390 118 C398 108, 400 98, 394 90\"/>\n      <path d=\"M408 104 C416 92, 418 80, 410 70\"/>\n      <path d=\"M424 80 C432 66, 432 52, 422 42\"/>\n    </g>\n    <path d=\"M428 26 C440 14, 454 26, 444 38 C436 30, 432 28, 428 26Z\" fill=\"#8E7E68\"/>\n    <path d=\"M432 24 C442 16, 448 26, 440 34\" fill=\"none\" stroke=\"#C9BDA8\" stroke-width=\"1.3\" opacity=\"0.5\"/>\n  </g>\n</svg>";

  var SLASH_SVG = [
    '<svg viewBox="0 0 960 540" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">',
    '  <defs>',
    '    <linearGradient id="icSlashRed" x1="0" y1="0" x2="1" y2="1">',
    '      <stop offset="0%" stop-color="#7a0000" stop-opacity="0"/>',
    '      <stop offset="35%" stop-color="#c41414" stop-opacity=".85"/>',
    '      <stop offset="100%" stop-color="#ff6a3a" stop-opacity=".15"/>',
    '    </linearGradient>',
    '    <filter id="icSlashBlur" x="-20%" y="-20%" width="140%" height="140%">',
    '      <feGaussianBlur stdDeviation="3.5"/>',
    '    </filter>',
    '  </defs>',
    '  <path class="ic-slash-trail" d="M70 70 C280 140 520 250 910 430" stroke="url(#icSlashRed)" stroke-width="34" filter="url(#icSlashBlur)"/>',
    '  <path class="ic-slash-core" d="M70 70 C280 140 520 250 910 430" stroke="#fff6e0" stroke-width="5"/>',
    '  <path class="ic-slash-trail2" d="M150 430 C360 300 620 200 900 90" stroke="url(#icSlashRed)" stroke-width="18" filter="url(#icSlashBlur)"/>',
    '  <path class="ic-slash-core2" d="M150 430 C360 300 620 200 900 90" stroke="#ffe9c4" stroke-width="3"/>',
    '  <g class="ic-dagger" transform="translate(0,0)">',
    '    <g transform="rotate(28)">',
    '      <rect x="-7" y="18" width="14" height="36" rx="2" fill="#c4922a"/>',
    '      <rect x="-5" y="22" width="10" height="28" rx="1" fill="#5c1815"/>',
    '      <rect x="-16" y="10" width="32" height="10" rx="2" fill="#e0b44f" stroke="#6b4a12" stroke-width="0.8"/>',
    '      <path d="M0 12 L8 -78 L0 -92 L-8 -78 Z" fill="#e8e4d8" stroke="#9a9484" stroke-width="0.7"/>',
    '      <path d="M0 12 L0 -86" stroke="#bbb6a8" stroke-width="1"/>',
    '    </g>',
    '  </g>',
    '</svg>'
  ].join("");

  var GALLEY_SVG = "<svg viewBox=\"0 0 520 290\" xmlns=\"http://www.w3.org/2000/svg\">\n  <defs>\n    <linearGradient id=\"icHullNavy\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n      <stop offset=\"0%\" stop-color=\"#4A5A62\"/>\n      <stop offset=\"35%\" stop-color=\"#2A3840\"/>\n      <stop offset=\"100%\" stop-color=\"#141C22\"/>\n    </linearGradient>\n    <linearGradient id=\"icProwGold\" x1=\"0\" y1=\"0\" x2=\"0.35\" y2=\"1\">\n      <stop offset=\"0%\" stop-color=\"#F8ECC0\"/>\n      <stop offset=\"28%\" stop-color=\"#E0B44F\"/>\n      <stop offset=\"70%\" stop-color=\"#C4922A\"/>\n      <stop offset=\"100%\" stop-color=\"#8A6418\"/>\n    </linearGradient>\n    <linearGradient id=\"icSailRed\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n      <stop offset=\"0%\" stop-color=\"#C43028\"/>\n      <stop offset=\"50%\" stop-color=\"#9A1818\"/>\n      <stop offset=\"100%\" stop-color=\"#5C1010\"/>\n    </linearGradient>\n    <linearGradient id=\"icSailFold\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\">\n      <stop offset=\"0%\" stop-color=\"#E04838\" stop-opacity=\".4\"/>\n      <stop offset=\"45%\" stop-color=\"#9A1818\" stop-opacity=\"0\"/>\n      <stop offset=\"100%\" stop-color=\"#3A0808\" stop-opacity=\".3\"/>\n    </linearGradient>\n    <linearGradient id=\"icMastWood\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\">\n      <stop offset=\"0%\" stop-color=\"#D4A060\"/>\n      <stop offset=\"40%\" stop-color=\"#8B5A28\"/>\n      <stop offset=\"100%\" stop-color=\"#5A3414\"/>\n    </linearGradient>\n    <linearGradient id=\"icOarWood\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\">\n      <stop offset=\"0%\" stop-color=\"#D4A060\"/>\n      <stop offset=\"100%\" stop-color=\"#5A3414\"/>\n    </linearGradient>\n    <linearGradient id=\"icBronze\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n      <stop offset=\"0%\" stop-color=\"#E0C878\"/>\n      <stop offset=\"55%\" stop-color=\"#C4A050\"/>\n      <stop offset=\"100%\" stop-color=\"#7A5A20\"/>\n    </linearGradient>\n    <linearGradient id=\"icGoldA\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n      <stop offset=\"0%\" stop-color=\"#F3E0A6\"/>\n      <stop offset=\"50%\" stop-color=\"#E0B44F\"/>\n      <stop offset=\"100%\" stop-color=\"#A67820\"/>\n    </linearGradient>\n  </defs>\n\n  <!-- OARS with elongated paddle blades -->\n  <g stroke=\"url(#icOarWood)\" stroke-width=\"4\" stroke-linecap=\"round\" fill=\"none\">\n    <path d=\"M114 184 L80 252\"/>\n    <path d=\"M156 188 L130 258\"/>\n    <path d=\"M198 190 L182 260\"/>\n    <path d=\"M240 190 L240 260\"/>\n    <path d=\"M282 188 L300 258\"/>\n    <path d=\"M324 184 L352 254\"/>\n    <path d=\"M364 178 L400 244\"/>\n  </g>\n  <g fill=\"#8B5A28\" stroke=\"#5A3414\" stroke-width=\"0.6\">\n    <ellipse cx=\"76\" cy=\"254\" rx=\"15\" ry=\"4.5\" transform=\"rotate(-28 76 254)\"/>\n    <ellipse cx=\"126\" cy=\"260\" rx=\"15\" ry=\"4.5\" transform=\"rotate(-22 126 260)\"/>\n    <ellipse cx=\"178\" cy=\"262\" rx=\"15\" ry=\"4.5\" transform=\"rotate(-12 178 262)\"/>\n    <ellipse cx=\"240\" cy=\"262\" rx=\"15\" ry=\"4.5\"/>\n    <ellipse cx=\"304\" cy=\"260\" rx=\"15\" ry=\"4.5\" transform=\"rotate(16 304 260)\"/>\n    <ellipse cx=\"356\" cy=\"256\" rx=\"15\" ry=\"4.5\" transform=\"rotate(28 356 256)\"/>\n    <ellipse cx=\"404\" cy=\"246\" rx=\"15\" ry=\"4.5\" transform=\"rotate(36 404 246)\"/>\n  </g>\n  <g stroke=\"#E0B888\" stroke-width=\"1.1\" opacity=\"0.4\" fill=\"none\">\n    <path d=\"M114 184 L80 252\"/><path d=\"M198 190 L182 260\"/><path d=\"M324 184 L352 254\"/>\n  </g>\n\n  <!-- SAIL -->\n  <path d=\"M168 16 L168 136 L368 116 L368 34 Z\" fill=\"url(#icSailRed)\"/>\n  <path d=\"M168 16 L368 34 L368 116 L168 136 Z\" fill=\"url(#icSailFold)\"/>\n  <path d=\"M168 16 L186 14 L368 34 L368 48 L180 26 Z\" fill=\"#E04838\" opacity=\"0.3\"/>\n  <path d=\"M168 122 L368 106 L368 116 L168 136Z\" fill=\"#3A0808\" opacity=\"0.28\"/>\n\n  <!-- Heraldic aquila on the sail: wide wings, small profile head, upright body -->\n  <g transform=\"translate(268,74)\" fill=\"url(#icGoldA)\" stroke=\"#6B4A12\" stroke-width=\"0.55\" stroke-linejoin=\"round\">\n    <path d=\"M-6 4 L-26 -6 L-54 -8 L-68 4 L-62 10 L-40 8 L-22 10 L-6 10Z\"/>\n    <path d=\"M6 4 L26 -6 L54 -8 L68 4 L62 10 L40 8 L22 10 L6 10Z\"/>\n    <path d=\"M-28 2 L-50 -4 M-22 6 L-44 4 M28 2 L50 -4 M22 6 L44 4\"\n          fill=\"none\" stroke=\"#6B4A12\" stroke-width=\"0.8\" opacity=\"0.65\"/>\n    <ellipse cx=\"0\" cy=\"12\" rx=\"7.5\" ry=\"14\"/>\n    <path d=\"M-5 24 C-7 36 -2 44 0 38 C2 44 7 36 5 24Z\"/>\n    <!-- compact aquila head facing left, hooked beak pointing down-left -->\n    <path d=\"M-2 0 C-1 -10 8 -12 10 -4 C8 -4 6 0 2 2Z\"/>\n    <path d=\"M10 -4 L16 -2 L10 2 Z\" fill=\"#F3E0A6\"/>\n    <circle cx=\"5\" cy=\"-5\" r=\"1.15\" fill=\"#3A2A10\" stroke=\"none\"/>\n    <path d=\"M-4 26 L-9 36 M4 26 L9 36\" fill=\"none\" stroke=\"#C4922A\" stroke-width=\"1.3\" stroke-linecap=\"round\"/>\n  </g>\n\n  <!-- yardarm + mast -->\n  <line x1=\"162\" y1=\"18\" x2=\"380\" y2=\"36\" stroke=\"#6B4020\" stroke-width=\"5.5\" stroke-linecap=\"round\"/>\n  <line x1=\"162\" y1=\"17\" x2=\"380\" y2=\"35\" stroke=\"#E0B888\" stroke-width=\"1.5\" opacity=\"0.5\"/>\n  <rect x=\"166\" y=\"2\" width=\"11\" height=\"162\" fill=\"url(#icMastWood)\"/>\n  <rect x=\"166\" y=\"2\" width=\"4\" height=\"162\" fill=\"#E0B888\" opacity=\"0.4\"/>\n  <rect x=\"163\" y=\"-2\" width=\"16\" height=\"9\" rx=\"1\" fill=\"#6B4020\"/>\n  <path d=\"M179 2 L228 -8 L179 14Z\" fill=\"#9A1818\"/>\n  <path d=\"M179 2 L214 -2 L179 10Z\" fill=\"#C43028\" opacity=\"0.4\"/>\n\n  <!-- STERN POST, attached to the hull -->\n  <path d=\"M56 154 C48 118, 46 86, 62 58 L76 66 C64 90, 64 126, 70 154Z\"\n        fill=\"url(#icMastWood)\" stroke=\"#5A3414\" stroke-width=\"0.8\"/>\n  <path d=\"M62 58 L44 44 L78 62Z\" fill=\"url(#icGoldA)\" stroke=\"#8A6418\" stroke-width=\"0.7\"/>\n  <path d=\"M56 154 C52 126, 50 96, 64 70\" fill=\"none\" stroke=\"#E0B888\" stroke-width=\"1.6\" opacity=\"0.45\"/>\n\n  <!-- HULL: flatter deck, less capsule, stern meets the post -->\n  <path d=\"M56 154\n           C80 146, 130 144, 200 144\n           L330 144\n           C350 144, 365 148, 372 156\n           C360 198, 300 220, 210 224\n           C120 228, 64 208, 52 176\n           C50 166, 52 158, 56 154Z\"\n        fill=\"url(#icHullNavy)\"/>\n  <!-- deck / upper highlight, flatter -->\n  <path d=\"M64 156 C110 148, 180 146, 260 146 L350 146 C330 158, 220 166, 100 164Z\"\n        fill=\"#5A6A72\" opacity=\"0.4\"/>\n  <!-- waterline shadow -->\n  <path d=\"M70 200 C130 218, 230 222, 350 194 C310 214, 200 226, 110 218 C84 214, 68 206, 70 200Z\"\n        fill=\"#0C1014\" opacity=\"0.45\"/>\n  <!-- gold gunwale, nearly straight -->\n  <path d=\"M60 154 C110 146, 180 144, 260 144 L355 144\"\n        fill=\"none\" stroke=\"url(#icGoldA)\" stroke-width=\"3.4\" stroke-linecap=\"round\"/>\n  <path d=\"M62 152.5 C110 146, 180 143, 260 143\" fill=\"none\" stroke=\"#F8ECC0\" stroke-width=\"1.1\" opacity=\"0.5\"/>\n  <path d=\"M78 178 C140 168, 220 166, 320 174\" fill=\"none\" stroke=\"#C4922A\" stroke-width=\"1.5\" opacity=\"0.8\"/>\n\n  <!-- gold aquila on the hull, same heraldic style, smaller -->\n  <g transform=\"translate(278,188) scale(0.72)\" fill=\"url(#icGoldA)\" stroke=\"#6B4A12\" stroke-width=\"0.55\" stroke-linejoin=\"round\">\n    <path d=\"M-6 4 L-26 -6 L-54 -8 L-68 4 L-62 10 L-40 8 L-22 10 L-6 10Z\"/>\n    <path d=\"M6 4 L26 -6 L54 -8 L68 4 L62 10 L40 8 L22 10 L6 10Z\"/>\n    <ellipse cx=\"0\" cy=\"12\" rx=\"7.5\" ry=\"14\"/>\n    <path d=\"M-5 24 C-7 36 -2 44 0 38 C2 44 7 36 5 24Z\"/>\n    <path d=\"M-2 0 C-1 -10 8 -12 10 -4 C8 -4 6 0 2 2Z\"/>\n    <path d=\"M10 -4 L16 -2 L10 2 Z\" fill=\"#F3E0A6\"/>\n  </g>\n\n  <!-- GOLD BOW: the forward hull turns gold and rises into the card's curved stem + volute -->\n  <path d=\"M330 144\n           C350 144, 365 148, 372 156\n           C376 150, 386 138, 394 112\n           C402 84, 412 54, 406 30\n           C402 14, 418 8, 432 22\n           C444 34, 440 58, 432 82\n           C424 110, 414 134, 404 152\n           C398 166, 388 174, 378 176\n           C368 196, 350 200, 340 186\n           C334 176, 328 156, 330 144Z\"\n        fill=\"url(#icProwGold)\" stroke=\"#8A6418\" stroke-width=\"1\"/>\n  <!-- inner-curve highlight -->\n  <path d=\"M350 150 C370 130, 390 90, 400 50 C396 86, 380 126, 354 148\"\n        fill=\"none\" stroke=\"#F8ECC0\" stroke-width=\"4\" opacity=\"0.5\" stroke-linecap=\"round\"/>\n  <!-- incised relief -->\n  <g fill=\"none\" stroke=\"#8A6418\" stroke-width=\"1.15\" opacity=\"0.7\">\n    <path d=\"M372 150 C386 132, 398 108, 404 86\"/>\n    <path d=\"M364 160 C380 144, 396 118, 402 98\"/>\n    <path d=\"M380 100 C390 80, 396 62, 394 48\"/>\n  </g>\n  <!-- volute -->\n  <path d=\"M408 28 C418 12, 440 16, 444 34 C448 50, 432 58, 422 48 C414 40, 418 30, 428 30\"\n        fill=\"none\" stroke=\"#8A6418\" stroke-width=\"2.4\" stroke-linecap=\"round\"/>\n  <path d=\"M408 28 C416 16, 434 20, 438 34\" fill=\"none\" stroke=\"#F8ECC0\" stroke-width=\"1.2\" opacity=\"0.65\"/>\n  <!-- ram, joined to the gold bow -->\n  <path d=\"M378 170 L458 184 L436 202 L374 184Z\" fill=\"url(#icProwGold)\" stroke=\"#8A6418\" stroke-width=\"0.9\"/>\n  <path d=\"M384 172 L448 184 L436 194\" fill=\"none\" stroke=\"#F8ECC0\" stroke-width=\"1.4\" opacity=\"0.5\"/>\n\n  <!-- DECK soldiers -->\n  <g>\n    <g transform=\"translate(168,138)\">\n      <path d=\"M-8 4 C-8 -2 -4 -6 2 -6 C10 -6 14 -2 14 4 L12 22 L-6 22Z\" fill=\"url(#icBronze)\"/>\n      <path d=\"M-8 4 L-16 16 L-6 16Z\" fill=\"#8B1818\"/>\n      <g stroke=\"#7A5A20\" stroke-width=\"0.8\" fill=\"none\"><path d=\"M-6 6 H12\"/><path d=\"M-6 12 H12\"/></g>\n      <rect x=\"-1\" y=\"-8\" width=\"7\" height=\"6\" fill=\"#C4A070\"/>\n      <!-- face, only the front profile visible under the helmet -->\n      <path d=\"M6 -10 C10 -12 16 -10 16 -6 C16 -2 10 0 7 0 C6 -4 5 -8 6 -10Z\" fill=\"#D4B080\"/>\n      <path d=\"M15 -8 L20 -6 L15 -4Z\" fill=\"#C4A070\"/>\n      <circle cx=\"12\" cy=\"-7\" r=\"1.05\" fill=\"#3A2A1C\"/>\n      <!-- bronze helmet bowl covering crown and back of the head -->\n      <path d=\"M-2 -6 C-3 -20 8 -26 18 -16 C18 -12 14 -6 10 -4 C4 -12 -2 -8 -2 -6Z\" fill=\"url(#icBronze)\" stroke=\"#7A5A20\" stroke-width=\"0.55\"/>\n      <path d=\"M2 -16 C8 -22 16 -18 17 -14\" fill=\"none\" stroke=\"#F3E0A6\" stroke-width=\"0.9\" opacity=\"0.55\"/>\n      <path d=\"M4 -20 C8 -34 20 -32 22 -20 C14 -26 8 -26 4 -20Z\" fill=\"#9A1818\"/>\n    </g>\n    <g transform=\"translate(200,138)\">\n      <path d=\"M-8 4 C-8 -2 -4 -6 2 -6 C10 -6 14 -2 14 4 L12 22 L-6 22Z\" fill=\"url(#icBronze)\"/>\n      <path d=\"M-8 4 L-16 16 L-6 16Z\" fill=\"#8B1818\"/>\n      <g stroke=\"#7A5A20\" stroke-width=\"0.8\" fill=\"none\"><path d=\"M-6 6 H12\"/><path d=\"M-6 12 H12\"/></g>\n      <rect x=\"-1\" y=\"-8\" width=\"7\" height=\"6\" fill=\"#C4A070\"/>\n      <!-- face, only the front profile visible under the helmet -->\n      <path d=\"M6 -10 C10 -12 16 -10 16 -6 C16 -2 10 0 7 0 C6 -4 5 -8 6 -10Z\" fill=\"#D4B080\"/>\n      <path d=\"M15 -8 L20 -6 L15 -4Z\" fill=\"#C4A070\"/>\n      <circle cx=\"12\" cy=\"-7\" r=\"1.05\" fill=\"#3A2A1C\"/>\n      <!-- bronze helmet bowl covering crown and back of the head -->\n      <path d=\"M-2 -6 C-3 -20 8 -26 18 -16 C18 -12 14 -6 10 -4 C4 -12 -2 -8 -2 -6Z\" fill=\"url(#icBronze)\" stroke=\"#7A5A20\" stroke-width=\"0.55\"/>\n      <path d=\"M2 -16 C8 -22 16 -18 17 -14\" fill=\"none\" stroke=\"#F3E0A6\" stroke-width=\"0.9\" opacity=\"0.55\"/>\n      <path d=\"M4 -20 C8 -34 20 -32 22 -20 C14 -26 8 -26 4 -20Z\" fill=\"#9A1818\"/>\n    </g>\n    <g transform=\"translate(232,138)\">\n      <path d=\"M-8 4 C-8 -2 -4 -6 2 -6 C10 -6 14 -2 14 4 L12 22 L-6 22Z\" fill=\"url(#icBronze)\"/>\n      <path d=\"M-8 4 L-16 16 L-6 16Z\" fill=\"#8B1818\"/>\n      <g stroke=\"#7A5A20\" stroke-width=\"0.8\" fill=\"none\"><path d=\"M-6 6 H12\"/><path d=\"M-6 12 H12\"/></g>\n      <rect x=\"-1\" y=\"-8\" width=\"7\" height=\"6\" fill=\"#C4A070\"/>\n      <!-- face, only the front profile visible under the helmet -->\n      <path d=\"M6 -10 C10 -12 16 -10 16 -6 C16 -2 10 0 7 0 C6 -4 5 -8 6 -10Z\" fill=\"#D4B080\"/>\n      <path d=\"M15 -8 L20 -6 L15 -4Z\" fill=\"#C4A070\"/>\n      <circle cx=\"12\" cy=\"-7\" r=\"1.05\" fill=\"#3A2A1C\"/>\n      <!-- bronze helmet bowl covering crown and back of the head -->\n      <path d=\"M-2 -6 C-3 -20 8 -26 18 -16 C18 -12 14 -6 10 -4 C4 -12 -2 -8 -2 -6Z\" fill=\"url(#icBronze)\" stroke=\"#7A5A20\" stroke-width=\"0.55\"/>\n      <path d=\"M2 -16 C8 -22 16 -18 17 -14\" fill=\"none\" stroke=\"#F3E0A6\" stroke-width=\"0.9\" opacity=\"0.55\"/>\n      <path d=\"M4 -20 C8 -34 20 -32 22 -20 C14 -26 8 -26 4 -20Z\" fill=\"#9A1818\"/>\n    </g>\n    <g transform=\"translate(264,138)\">\n      <path d=\"M-8 4 C-8 -2 -4 -6 2 -6 C10 -6 14 -2 14 4 L12 22 L-6 22Z\" fill=\"url(#icBronze)\"/>\n      <path d=\"M-8 4 L-16 16 L-6 16Z\" fill=\"#8B1818\"/>\n      <g stroke=\"#7A5A20\" stroke-width=\"0.8\" fill=\"none\"><path d=\"M-6 6 H12\"/><path d=\"M-6 12 H12\"/></g>\n      <rect x=\"-1\" y=\"-8\" width=\"7\" height=\"6\" fill=\"#C4A070\"/>\n      <!-- face, only the front profile visible under the helmet -->\n      <path d=\"M6 -10 C10 -12 16 -10 16 -6 C16 -2 10 0 7 0 C6 -4 5 -8 6 -10Z\" fill=\"#D4B080\"/>\n      <path d=\"M15 -8 L20 -6 L15 -4Z\" fill=\"#C4A070\"/>\n      <circle cx=\"12\" cy=\"-7\" r=\"1.05\" fill=\"#3A2A1C\"/>\n      <!-- bronze helmet bowl covering crown and back of the head -->\n      <path d=\"M-2 -6 C-3 -20 8 -26 18 -16 C18 -12 14 -6 10 -4 C4 -12 -2 -8 -2 -6Z\" fill=\"url(#icBronze)\" stroke=\"#7A5A20\" stroke-width=\"0.55\"/>\n      <path d=\"M2 -16 C8 -22 16 -18 17 -14\" fill=\"none\" stroke=\"#F3E0A6\" stroke-width=\"0.9\" opacity=\"0.55\"/>\n      <path d=\"M4 -20 C8 -34 20 -32 22 -20 C14 -26 8 -26 4 -20Z\" fill=\"#9A1818\"/>\n    </g>\n    <g transform=\"translate(296,138)\">\n      <path d=\"M-8 4 C-8 -2 -4 -6 2 -6 C10 -6 14 -2 14 4 L12 22 L-6 22Z\" fill=\"url(#icBronze)\"/>\n      <path d=\"M-8 4 L-16 16 L-6 16Z\" fill=\"#8B1818\"/>\n      <g stroke=\"#7A5A20\" stroke-width=\"0.8\" fill=\"none\"><path d=\"M-6 6 H12\"/><path d=\"M-6 12 H12\"/></g>\n      <rect x=\"-1\" y=\"-8\" width=\"7\" height=\"6\" fill=\"#C4A070\"/>\n      <!-- face, only the front profile visible under the helmet -->\n      <path d=\"M6 -10 C10 -12 16 -10 16 -6 C16 -2 10 0 7 0 C6 -4 5 -8 6 -10Z\" fill=\"#D4B080\"/>\n      <path d=\"M15 -8 L20 -6 L15 -4Z\" fill=\"#C4A070\"/>\n      <circle cx=\"12\" cy=\"-7\" r=\"1.05\" fill=\"#3A2A1C\"/>\n      <!-- bronze helmet bowl covering crown and back of the head -->\n      <path d=\"M-2 -6 C-3 -20 8 -26 18 -16 C18 -12 14 -6 10 -4 C4 -12 -2 -8 -2 -6Z\" fill=\"url(#icBronze)\" stroke=\"#7A5A20\" stroke-width=\"0.55\"/>\n      <path d=\"M2 -16 C8 -22 16 -18 17 -14\" fill=\"none\" stroke=\"#F3E0A6\" stroke-width=\"0.9\" opacity=\"0.55\"/>\n      <path d=\"M4 -20 C8 -34 20 -32 22 -20 C14 -26 8 -26 4 -20Z\" fill=\"#9A1818\"/>\n    </g>\n    <g transform=\"translate(328,138)\">\n      <path d=\"M-8 4 C-8 -2 -4 -6 2 -6 C10 -6 14 -2 14 4 L12 22 L-6 22Z\" fill=\"url(#icBronze)\"/>\n      <path d=\"M-8 4 L-16 16 L-6 16Z\" fill=\"#8B1818\"/>\n      <g stroke=\"#7A5A20\" stroke-width=\"0.8\" fill=\"none\"><path d=\"M-6 6 H12\"/><path d=\"M-6 12 H12\"/></g>\n      <rect x=\"-1\" y=\"-8\" width=\"7\" height=\"6\" fill=\"#C4A070\"/>\n      <!-- face, only the front profile visible under the helmet -->\n      <path d=\"M6 -10 C10 -12 16 -10 16 -6 C16 -2 10 0 7 0 C6 -4 5 -8 6 -10Z\" fill=\"#D4B080\"/>\n      <path d=\"M15 -8 L20 -6 L15 -4Z\" fill=\"#C4A070\"/>\n      <circle cx=\"12\" cy=\"-7\" r=\"1.05\" fill=\"#3A2A1C\"/>\n      <!-- bronze helmet bowl covering crown and back of the head -->\n      <path d=\"M-2 -6 C-3 -20 8 -26 18 -16 C18 -12 14 -6 10 -4 C4 -12 -2 -8 -2 -6Z\" fill=\"url(#icBronze)\" stroke=\"#7A5A20\" stroke-width=\"0.55\"/>\n      <path d=\"M2 -16 C8 -22 16 -18 17 -14\" fill=\"none\" stroke=\"#F3E0A6\" stroke-width=\"0.9\" opacity=\"0.55\"/>\n      <path d=\"M4 -20 C8 -34 20 -32 22 -20 C14 -26 8 -26 4 -20Z\" fill=\"#9A1818\"/>\n    </g>\n  </g>\n</svg>";

  function waveLayer(color, opacity, amp, y, periods) {
    var w = 2400, h = 220, i, d, x, step = w / (periods * 2);
    d = "M0 " + y;
    for (i = 0; i <= periods * 2; i++) {
      x = i * step;
      d += i % 2 === 0
        ? " Q " + (x + step / 2) + " " + (y - amp) + " " + (x + step) + " " + y
        : " Q " + (x + step / 2) + " " + (y + amp * 0.55) + " " + (x + step) + " " + y;
    }
    d += " L" + w + " 220 L0 220 Z";
    return [
      '<div class="ic-wave"><svg viewBox="0 0 ' + w + ' 220" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">',
      '<path d="' + d + '" fill="' + color + '" opacity="' + opacity + '"/>',
      "</svg></div>"
    ].join("");
  }

  function dustHTML() {
    return (
      '<i style="width:28px;height:22px;left:20px;top:14px;background:#e8d5a3"></i>' +
      '<i style="width:18px;height:16px;left:36px;top:8px;background:#c4a15a"></i>' +
      '<i style="width:14px;height:12px;left:8px;top:18px;background:#8a7344"></i>' +
      '<i style="width:10px;height:10px;left:44px;top:22px;background:#d4bf8a"></i>'
    );
  }

  /* ---------- DOM build ---------- */
  function clear(el) {
    var prev = active.get(el);
    if (prev && prev.destroy) prev.destroy();
    el.innerHTML = "";
  }

  function build(el, opts) {
    el.classList.add("ic-stage");
    if (!el.style.position) el.style.position = "relative";

    var world = $("div", "ic-world");
    var vignette = $("div", "ic-vignette");
    var fx = $("div", "ic-fx");

    var hand = $("div", "ic-slot ic-slot-hand");
    hand.innerHTML =
      '<span class="ic-slot-label">Hand</span><div class="ic-slot-back"><img alt="" src="' +
      backUrl(opts) +
      '"></div>';
    var disc = $("div", "ic-slot ic-slot-discard");
    disc.innerHTML =
      '<span class="ic-slot-label">Discard</span><div class="ic-slot-back"><img alt="" src="' +
      backUrl(opts) +
      '"></div>';

    var ring = $("div", "ic-ring");

    var mover = $("div", "ic-mover");
    var glow = $("div", "ic-glow");
    var scaler = $("div", "ic-scaler");
    var card = $("div", "ic-card");
    var back = $("div", "ic-back");
    back.innerHTML = '<img alt="Card back" src="' + backUrl(opts) + '">';
    var face = $("div", "ic-face");
    var img = document.createElement("img");
    img.alt = "Card face";
    img.src = opts.face;
    face.appendChild(img);
    card.appendChild(back);
    card.appendChild(face);
    scaler.appendChild(card);
    mover.appendChild(glow);
    mover.appendChild(scaler);

    var banner = $("div", "ic-banner");
    var label = EFFECT_LABELS[opts.effect] || EFFECT_LABELS.generic;
    var title = opts.banner || label.title;
    banner.innerHTML =
      '<span class="ic-banner-kicker">' +
      label.kicker +
      '</span><span class="ic-banner-title">' +
      title +
      "</span>";

    /* FX pieces (all pre-created for seekability) */
    var ele = $("div", "ic-ele");
    ele.innerHTML = ELEPHANT_SVG;
    var dusts = [];
    var di;
    for (di = 0; di < 6; di++) {
      dusts[di] = $("div", "ic-dust");
      dusts[di].innerHTML = dustHTML();
      fx.appendChild(dusts[di]);
    }

    var flash = $("div", "ic-flash");
    var flashAdd = $("div", "ic-flash-add");
    var slash = $("div", "ic-slash");
    slash.innerHTML = SLASH_SVG;

    var seaWash = $("div", "ic-sea-wash");
    var waves = $("div", "ic-waves");
    waves.innerHTML =
      waveLayer("#0a2a38", 0.95, 36, 70, 8) +
      waveLayer("#163c4c", 0.8, 28, 90, 9) +
      waveLayer("#2a6a7a", 0.7, 22, 120, 10) +
      waveLayer("#c8e0e8", 0.28, 14, 150, 12);
    var galley = $("div", "ic-galley");
    galley.innerHTML = GALLEY_SVG;

    fx.appendChild(ele);
    fx.appendChild(flash);
    fx.appendChild(flashAdd);
    fx.appendChild(slash);
    fx.appendChild(seaWash);
    fx.appendChild(waves);
    fx.appendChild(galley);

    var extra = null;
    if (EXTRA[opts.effect] && EXTRA[opts.effect].markup) {
      extra = $("div", "ic-extra ic-extra-" + opts.effect);
      extra.innerHTML = EXTRA[opts.effect].markup;
      extra.style.visibility = "hidden";
      fx.appendChild(extra);
    }

    world.appendChild(hand);
    world.appendChild(disc);
    world.appendChild(ring);
    world.appendChild(mover);
    el.appendChild(world);
    el.appendChild(fx);
    el.appendChild(banner);
    el.appendChild(vignette);

    return {
      el: el,
      world: world,
      hand: hand,
      handBack: hand.querySelector(".ic-slot-back"),
      disc: disc,
      mover: mover,
      scaler: scaler,
      card: card,
      glow: glow,
      ring: ring,
      banner: banner,
      img: img,
      ele: ele,
      dusts: dusts,
      flash: flash,
      flashAdd: flashAdd,
      slash: slash,
      seaWash: seaWash,
      waves: waves,
      galley: galley,
      extra: extra
    };
  }

  function pathLen(path) {
    try {
      return path.getTotalLength();
    } catch (e) {
      return 1200;
    }
  }

  /* ---------- animations ---------- */
  function add(anims, node, kfs, opts) {
    var o = {};
    var k;
    for (k in opts) o[k] = opts[k];
    if (o.fill == null) o.fill = "forwards";
    /* Overall easing MUST stay linear so keyframe offsets map to wall-clock time.
       Use per-keyframe `easing` if a segment should ease. */
    o.easing = "linear";
    var a = node.animate(kfs, o);
    a.pause();
    anims.push(a);
    return a;
  }

  function buildAnims(dom, opts) {
    var anims = [];
    var effect = opts.effect || "generic";
    var ms = function (s) { return Math.round(s * 1000); };
    var end = ms(T.end);

    /* Card travel: start in the hand slot (bottom center), flip up to mid-stage, exit to discard. */
    /* Hand is bottom: 18px from bottom, slot is 0.42 of card. Approximate offsets in px using 200x400 card
       against a typical 960x540 stage — we use % of the mover's parent (the world). */
    /* Measure hand / discard slots relative to the card's rest position. */
    function slotDelta(slot, fallbackX, fallbackY) {
      try {
        var mr = dom.mover.getBoundingClientRect();
        var sr = slot.getBoundingClientRect();
        return {
          x: (sr.left + sr.width / 2) - (mr.left + mr.width / 2),
          y: (sr.top + sr.height / 2) - (mr.top + mr.height / 2)
        };
      } catch (e) {
        return { x: fallbackX, y: fallbackY };
      }
    }
    var handD = slotDelta(dom.hand, 0, 240);
    var discD = slotDelta(dom.disc, 360, -200);
    var handT = "translate(" + handD.x.toFixed(1) + "px, " + handD.y.toFixed(1) + "px) rotate(-8deg)";
    var midT  = "translate(" + (handD.x * 0.28).toFixed(1) + "px, " + (handD.y * 0.35).toFixed(1) + "px) rotate(-5deg)";
    var ctrT  = "translate(0px, 0px) rotate(0deg)";
    var outT  = opts.exit === "fade"
      ? "translate(0px, -12px) rotate(0deg)"
      : "translate(" + discD.x.toFixed(1) + "px, " + discD.y.toFixed(1) + "px) rotate(10deg)";

    add(anims, dom.mover, [
      { transform: handT, offset: 0 },
      { transform: midT, offset: T.slide / T.end },
      { transform: ctrT, offset: T.flipEnd / T.end },
      { transform: ctrT, offset: T.holdEnd / T.end },
      { transform: outT, offset: 1 }
    ], { duration: end, easing: "cubic-bezier(0.3, 0.05, 0.2, 1)" });

    add(anims, dom.scaler, [
      { transform: "scale(0.42)", offset: 0 },
      { transform: "scale(0.70)", offset: T.slide / T.end },
      { transform: "scale(1.06)", offset: (T.flipEnd - 0.08) / T.end },
      { transform: "scale(1.0)", offset: T.flipEnd / T.end },
      { transform: "scale(1.02)", offset: (T.holdEnd - 0.15) / T.end },
      { transform: "scale(1.0)", offset: T.holdEnd / T.end },
      { transform: "scale(" + (opts.exit === "fade" ? 0.92 : 0.42) + ")", offset: 1 }
    ], { duration: end, easing: "cubic-bezier(0.25, 0.1, 0.25, 1)" });

    if (dom.hand) {
      add(anims, dom.hand, [
        { opacity: 1, offset: 0 },
        { opacity: 0, offset: 0.08 },
        { opacity: 0, offset: 1 }
      ], { duration: end });
    }

        if (opts.exit === "fade") {
      add(anims, dom.mover, [
        { opacity: 1, offset: 0 },
        { opacity: 1, offset: T.holdEnd / T.end },
        { opacity: 0, offset: 1 }
      ], { duration: end, easing: "ease-in" });
    }

    add(anims, dom.card, [
      { transform: "rotateY(0deg)", offset: 0 },
      { transform: "rotateY(0deg)", offset: T.flipStart / T.end },
      { transform: "rotateY(180deg)", offset: T.flipEnd / T.end },
      { transform: "rotateY(180deg)", offset: 1 }
    ], { duration: end, easing: "cubic-bezier(0.55, 0.05, 0.25, 1)" });

    /* Glow + resolve ring */
    add(anims, dom.glow, [
      { opacity: 0, offset: 0 },
      { opacity: 0, offset: T.flipEnd / T.end },
      { opacity: 0.95, offset: (T.flipEnd + 0.18) / T.end },
      { opacity: 0.55, offset: (T.flipEnd + 0.5) / T.end },
      { opacity: 0.8, offset: (T.flipEnd + 0.7) / T.end },
      { opacity: 0, offset: T.holdEnd / T.end },
      { opacity: 0, offset: 1 }
    ], { duration: end, easing: "ease-in-out" });

    add(anims, dom.ring, [
      { opacity: 0, transform: "scale(0.7)", boxShadow: "0 0 0 0 rgba(224,180,79,0)", borderColor: "rgba(243,224,166,0)", offset: 0 },
      { opacity: 0, transform: "scale(0.7)", offset: T.flipEnd / T.end },
      { opacity: 1, transform: "scale(1.0)", boxShadow: "0 0 28px 6px rgba(224,180,79,0.45)", borderColor: "rgba(243,224,166,0.85)", offset: (T.flipEnd + 0.22) / T.end },
      { opacity: 0, transform: "scale(1.28)", boxShadow: "0 0 0 0 rgba(224,180,79,0)", borderColor: "rgba(243,224,166,0)", offset: (T.flipEnd + 0.7) / T.end },
      { opacity: 0, offset: 1 }
    ], { duration: end, easing: "ease-out" });

    add(anims, dom.banner, [
      { opacity: 0, transform: "translateX(-50%) translateY(-10px)", offset: 0 },
      { opacity: 0, transform: "translateX(-50%) translateY(-10px)", offset: T.flipEnd / T.end },
      { opacity: 1, transform: "translateX(-50%) translateY(0)", offset: (T.flipEnd + 0.18) / T.end },
      { opacity: 1, transform: "translateX(-50%) translateY(0)", offset: (T.holdEnd - 0.1) / T.end },
      { opacity: 0, transform: "translateX(-50%) translateY(-6px)", offset: T.holdEnd / T.end },
      { opacity: 0, offset: 1 }
    ], { duration: end, easing: "ease-out" });

    /* Hide unused FX */
    var showE = effect === "elephants";
    var showA = effect === "assassin";
    var showS = effect === "sneak_attack_sea";
    dom.ele.style.visibility = showE ? "visible" : "hidden";
    dom.flash.style.visibility = showA ? "visible" : "hidden";
    dom.flashAdd.style.visibility = showA ? "visible" : "hidden";
    dom.slash.style.visibility = showA ? "visible" : "hidden";
    dom.seaWash.style.visibility = showS ? "visible" : "hidden";
    dom.waves.style.visibility = showS ? "visible" : "hidden";
    dom.galley.style.visibility = showS ? "visible" : "hidden";
    dom.dusts.forEach(function (d) {
      d.style.visibility = showE ? "visible" : "hidden";
    });

    if (showE) buildElephantAnims(anims, dom, end);
    if (showA) buildAssassinAnims(anims, dom, end);
    if (showS) buildSeaAnims(anims, dom, end);
    if (EXTRA[effect] && EXTRA[effect].animate && dom.extra) {
      dom.extra.style.visibility = "visible";
      EXTRA[effect].animate(add, anims, dom, end, T);
    }

    return anims;
  }

  function buildElephantAnims(anims, dom, end) {
    var start = T.flipEnd - 0.08;
    var fin = T.holdEnd + 0.08;
    var a0 = start / T.end;
    var a1 = fin / T.end;

    add(anims, dom.ele, [
      { transform: "translate(-130%, 18px) scale(0.85)", opacity: 0, offset: 0 },
      { transform: "translate(-130%, 18px) scale(0.85)", opacity: 0, offset: Math.max(0, a0 - 0.01) },
      { transform: "translate(-20%, 10px) scale(0.95)", opacity: 1, offset: a0 + 0.04 },
      { transform: "translate(38%, 4px) scale(1.05)", opacity: 1, offset: a0 + 0.12 },
      { transform: "translate(92%, 0px) scale(1.12)", opacity: 1, offset: a0 + 0.2 },
      { transform: "translate(155%, 6px) scale(1.05)", opacity: 0.95, offset: a1 - 0.02 },
      { transform: "translate(175%, 10px) scale(0.95)", opacity: 0, offset: a1 },
      { transform: "translate(175%, 10px) scale(0.95)", opacity: 0, offset: 1 }
    ], { duration: end, easing: "linear" });

    /* gait bob on the inner figure */
    var fig = dom.ele.querySelector(".ic-ele-figure");
    if (fig) {
      add(anims, fig, [
        { transform: "translateY(0px)", offset: 0 },
        { transform: "translateY(0px)", offset: a0 },
        { transform: "translateY(5px)", offset: a0 + 0.03 },
        { transform: "translateY(0px)", offset: a0 + 0.06 },
        { transform: "translateY(6px)", offset: a0 + 0.1 },
        { transform: "translateY(0px)", offset: a0 + 0.14 },
        { transform: "translateY(6px)", offset: a0 + 0.18 },
        { transform: "translateY(0px)", offset: a1 },
        { transform: "translateY(0px)", offset: 1 }
      ], { duration: end, easing: "ease-in-out" });
    }
    var legsF = dom.ele.querySelector(".ic-ele-leg-f");
    var legsB = dom.ele.querySelector(".ic-ele-leg-b");
    if (legsF) {
      add(anims, legsF, [
        { transform: "rotate(0deg)", offset: 0 },
        { transform: "rotate(0deg)", offset: a0 },
        { transform: "rotate(12deg)", offset: a0 + 0.04 },
        { transform: "rotate(-10deg)", offset: a0 + 0.08 },
        { transform: "rotate(12deg)", offset: a0 + 0.12 },
        { transform: "rotate(-10deg)", offset: a0 + 0.16 },
        { transform: "rotate(8deg)", offset: a0 + 0.2 },
        { transform: "rotate(0deg)", offset: a1 },
        { transform: "rotate(0deg)", offset: 1 }
      ], { duration: end, easing: "ease-in-out" });
    }
    if (legsB) {
      add(anims, legsB, [
        { transform: "rotate(0deg)", offset: 0 },
        { transform: "rotate(0deg)", offset: a0 },
        { transform: "rotate(-10deg)", offset: a0 + 0.04 },
        { transform: "rotate(12deg)", offset: a0 + 0.08 },
        { transform: "rotate(-10deg)", offset: a0 + 0.12 },
        { transform: "rotate(12deg)", offset: a0 + 0.16 },
        { transform: "rotate(-6deg)", offset: a0 + 0.2 },
        { transform: "rotate(0deg)", offset: a1 },
        { transform: "rotate(0deg)", offset: 1 }
      ], { duration: end, easing: "ease-in-out" });
    }

    /* Stomp dust + screen shake, three beats */
    var stomps = [
      { t: start + 0.22, x: "22%", y: "78%" },
      { t: start + 0.48, x: "46%", y: "80%" },
      { t: start + 0.74, x: "70%", y: "78%" },
      { t: start + 0.92, x: "88%", y: "81%" }
    ];
    var i, d, t0, t1, p;
    for (i = 0; i < dom.dusts.length; i++) {
      d = dom.dusts[i];
      p = stomps[i % stomps.length];
      d.style.left = p.x;
      d.style.top = p.y;
      if (i >= 4) {
        d.style.left = "58%";
        d.style.top = "74%";
      }
      t0 = (i < 4 ? p.t : stomps[2].t + 0.08) / T.end;
      t1 = Math.min(1, t0 + 0.12);
      add(anims, d, [
        { opacity: 0, transform: "scale(0.4)", offset: 0 },
        { opacity: 0, transform: "scale(0.4)", offset: Math.max(0, t0 - 0.002) },
        { opacity: 0.95, transform: "scale(1.15)", offset: t0 + 0.02 },
        { opacity: 0, transform: "scale(1.8) translateY(-10px)", offset: t1 },
        { opacity: 0, offset: 1 }
      ], { duration: end, easing: "ease-out" });
    }

    /* world shake bursts at stomps */
    var shakeKf = [{ transform: "translate(0,0)", offset: 0 }];
    stomps.forEach(function (s) {
      var o = s.t / T.end;
      shakeKf.push({ transform: "translate(0,0)", offset: Math.max(0, o - 0.002) });
      shakeKf.push({ transform: "translate(7px,-5px)", offset: o + 0.004 });
      shakeKf.push({ transform: "translate(-8px,4px)", offset: o + 0.01 });
      shakeKf.push({ transform: "translate(5px,3px)", offset: o + 0.016 });
      shakeKf.push({ transform: "translate(-3px,-2px)", offset: o + 0.022 });
      shakeKf.push({ transform: "translate(0,0)", offset: o + 0.03 });
    });
    shakeKf.push({ transform: "translate(0,0)", offset: 1 });
    add(anims, dom.world, shakeKf, { duration: end, easing: "linear" });
  }

  function buildAssassinAnims(anims, dom, end) {
    var start = T.flipEnd - 0.02;
    var a0 = start / T.end;

    add(anims, dom.flash, [
      { opacity: 0, offset: 0 },
      { opacity: 0, offset: a0 },
      { opacity: 0.8, offset: a0 + 0.008 },
      { opacity: 0.35, offset: a0 + 0.03 },
      { opacity: 0.55, offset: a0 + 0.05 },
      { opacity: 0.15, offset: a0 + 0.12 },
      { opacity: 0, offset: a0 + 0.22 },
      { opacity: 0, offset: 1 }
    ], { duration: end });

    add(anims, dom.flashAdd, [
      { opacity: 0, background: "rgba(255,40,30,0)", offset: 0 },
      { opacity: 0, offset: a0 },
      { opacity: 0.65, background: "rgba(255,70,40,0.65)", offset: a0 + 0.008 },
      { opacity: 0.1, background: "rgba(255,40,30,0.1)", offset: a0 + 0.04 },
      { opacity: 0.4, background: "rgba(255,80,50,0.4)", offset: a0 + 0.06 },
      { opacity: 0, offset: a0 + 0.16 },
      { opacity: 0, offset: 1 }
    ], { duration: end });

    var trail = dom.slash.querySelector(".ic-slash-trail");
    var core = dom.slash.querySelector(".ic-slash-core");
    var trail2 = dom.slash.querySelector(".ic-slash-trail2");
    var core2 = dom.slash.querySelector(".ic-slash-core2");
    var dagger = dom.slash.querySelector(".ic-dagger");

    function dash(node, delayOff, durOff, fadeOff) {
      if (!node) return;
      var len = pathLen(node);
      node.style.strokeDasharray = String(len);
      node.style.strokeDashoffset = String(len);
      add(anims, node, [
        { strokeDashoffset: len, opacity: 0, offset: 0 },
        { strokeDashoffset: len, opacity: 0, offset: a0 + delayOff },
        { strokeDashoffset: len, opacity: 1, offset: a0 + delayOff + 0.002 },
        { strokeDashoffset: 0, opacity: 1, offset: a0 + delayOff + durOff },
        { strokeDashoffset: 0, opacity: 0.7, offset: a0 + fadeOff },
        { strokeDashoffset: 0, opacity: 0, offset: a0 + fadeOff + 0.06 },
        { strokeDashoffset: 0, opacity: 0, offset: 1 }
      ], { duration: end, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" });
    }
    dash(trail, 0, 0.08, 0.28);
    dash(core, 0.004, 0.075, 0.26);
    dash(trail2, 0.07, 0.07, 0.32);
    dash(core2, 0.075, 0.065, 0.30);

    if (dagger) {
      add(anims, dagger, [
        { transform: "translate(70px, 70px) scale(0.85)", opacity: 0, offset: 0 },
        { transform: "translate(70px, 70px) scale(0.85)", opacity: 0, offset: a0 },
        { transform: "translate(200px, 130px) scale(1)", opacity: 1, offset: a0 + 0.02 },
        { transform: "translate(700px, 340px) scale(1.05)", opacity: 1, offset: a0 + 0.07 },
        { transform: "translate(910px, 430px) scale(0.9)", opacity: 0, offset: a0 + 0.11 },
        { transform: "translate(910px, 430px) scale(0.9)", opacity: 0, offset: 1 }
      ], { duration: end, easing: "cubic-bezier(0.2, 0.7, 0.15, 1)" });
    }

    /* sharp jerk */
    add(anims, dom.world, [
      { transform: "translate(0,0)", offset: 0 },
      { transform: "translate(0,0)", offset: a0 },
      { transform: "translate(10px,-8px)", offset: a0 + 0.006 },
      { transform: "translate(-8px,6px)", offset: a0 + 0.014 },
      { transform: "translate(0,0)", offset: a0 + 0.03 },
      { transform: "translate(-6px,5px)", offset: a0 + 0.07 },
      { transform: "translate(0,0)", offset: a0 + 0.09 },
      { transform: "translate(0,0)", offset: 1 }
    ], { duration: end, easing: "linear" });
  }

  function buildSeaAnims(anims, dom, end) {
    var start = T.flipStart + 0.1;
    var a0 = start / T.end;
    var aH = T.holdEnd / T.end;

    add(anims, dom.seaWash, [
      { opacity: 0, offset: 0 },
      { opacity: 0, offset: a0 },
      { opacity: 0.85, offset: a0 + 0.08 },
      { opacity: 0.7, offset: aH - 0.04 },
      { opacity: 0, offset: aH + 0.04 },
      { opacity: 0, offset: 1 }
    ], { duration: end, easing: "ease-in-out" });

    add(anims, dom.waves, [
      { opacity: 0, transform: "translateX(-8%)", offset: 0 },
      { opacity: 0, transform: "translateX(-8%)", offset: a0 },
      { opacity: 1, transform: "translateX(-2%)", offset: a0 + 0.06 },
      { opacity: 1, transform: "translateX(6%)", offset: aH - 0.02 },
      { opacity: 0, transform: "translateX(12%)", offset: aH + 0.05 },
      { opacity: 0, offset: 1 }
    ], { duration: end, easing: "linear" });

    var layers = dom.waves.querySelectorAll(".ic-wave");
    if (layers[0]) {
      add(anims, layers[0], [
        { transform: "translateX(0)", offset: 0 },
        { transform: "translateX(-8%)", offset: 1 }
      ], { duration: end, easing: "linear" });
    }
    if (layers[1]) {
      add(anims, layers[1], [
        { transform: "translateX(0)", offset: 0 },
        { transform: "translateX(-14%)", offset: 1 }
      ], { duration: end, easing: "linear" });
    }
    if (layers[2]) {
      add(anims, layers[2], [
        { transform: "translateX(-4%)", offset: 0 },
        { transform: "translateX(-18%)", offset: 1 }
      ], { duration: end, easing: "linear" });
    }
    if (layers[3]) {
      add(anims, layers[3], [
        { transform: "translateX(0)", offset: 0 },
        { transform: "translateX(-10%)", offset: 1 }
      ], { duration: end, easing: "linear" });
    }

    add(anims, dom.galley, [
      { transform: "translate(-120%, 18px) rotate(-4deg)", opacity: 0, offset: 0 },
      { transform: "translate(-120%, 18px) rotate(-4deg)", opacity: 0, offset: a0 + 0.04 },
      { transform: "translate(-10%, 6px) rotate(-1deg)", opacity: 1, offset: a0 + 0.12 },
      { transform: "translate(28%, -2px) rotate(1deg)", opacity: 1, offset: a0 + 0.2 },
      { transform: "translate(72%, 4px) rotate(-0.5deg)", opacity: 1, offset: aH - 0.04 },
      { transform: "translate(110%, 10px) rotate(2deg)", opacity: 0, offset: aH + 0.04 },
      { transform: "translate(110%, 10px)", opacity: 0, offset: 1 }
    ], { duration: end, easing: "cubic-bezier(0.22, 0.6, 0.3, 1)" });
  }

  /* ---------- sound ---------- */
  var SOUND_FILES = {
    flip: "card_flip",
    resolve: "card_resolve",
    elephants: "elephant_trumpet",
    assassin: "assassin_swish",
    sneak_attack_sea: "sea_whoosh"
  };

  function getAudio(name) {
    if (audioCache[name]) return audioCache[name];
    var a = new Audio();
    a.preload = "auto";
    var ogg = document.createElement("source");
    ogg.src = soundUrl(name, "ogg");
    ogg.type = "audio/ogg";
    var mp3 = document.createElement("source");
    mp3.src = soundUrl(name, "mp3");
    mp3.type = "audio/mpeg";
    a.appendChild(ogg);
    a.appendChild(mp3);
    audioCache[name] = a;
    return a;
  }

  function playSound(key, whenMs, ctl) {
    if (!ctl.sound) return;
    var name = SOUND_FILES[key] || SOUND_MAP[key];
    if (!name) return;
    var tid = setTimeout(function () {
      if (muted || !unlocked) return;
      try {
        var a = getAudio(name).cloneNode(true);
        a.volume = key === "resolve" ? 0.7 : 0.85;
        var p = a.play();
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
    }, whenMs);
    ctl.timeouts.push(tid);
  }

  function scheduleSounds(opts, ctl) {
    playSound("flip", 40, ctl);
    playSound("resolve", Math.round(T.flipEnd * 1000), ctl);
    if (opts.effect && opts.effect !== "generic") {
      playSound(opts.effect, Math.round((T.flipEnd - 0.02) * 1000), ctl);
    }
  }

  function unlockAudio() {
    unlocked = true;
    if (!userSetMute) muted = false;
    /* try a silent play to satisfy autoplay policy */
    try {
      var ctx = window.AudioContext || window.webkitAudioContext;
      if (ctx) {
        if (!unlockAudio._ctx) unlockAudio._ctx = new ctx();
        if (unlockAudio._ctx.state === "suspended") unlockAudio._ctx.resume();
      }
    } catch (e) {}
  }

  /* ---------- public session ---------- */
  function prepare(el, options) {
    if (!el) throw new Error("ImperatorCards: missing element");
    var opts = {};
    var k;
    for (k in DEFAULTS) opts[k] = DEFAULTS[k];
    if (options) for (k in options) if (options[k] != null) opts[k] = options[k];
    opts.effect = (opts.effect || "generic").toLowerCase();
    if (opts.effect === "sneak" || opts.effect === "sneak_attack") opts.effect = "sneak_attack_sea";

    var prev = active.get(el);
    if (prev && prev.destroy) prev.destroy();

    var dom = build(el, opts);
    var anims = [];
    var timeouts = [];
    var destroyed = false;
    var started = false;

    function seek(t) {
      var ms = Math.max(0, Math.min(T.end, t)) * 1000;
      var i;
      for (i = 0; i < anims.length; i++) {
        try {
          anims[i].currentTime = ms;
        } catch (e) {}
      }
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      var i;
      for (i = 0; i < timeouts.length; i++) clearTimeout(timeouts[i]);
      for (i = 0; i < anims.length; i++) {
        try { anims[i].cancel(); } catch (e) {}
      }
      if (active.get(el) === session) {
        active.delete(el);
        el.innerHTML = "";
        el.classList.remove("ic-stage", "is-shaking");
      }
    }

    var session = {
      duration: T.end,
      options: opts,
      dom: dom,
      seek: seek,
      destroy: destroy,
      play: function () {
        if (destroyed) return Promise.resolve();
        if (!anims.length) anims = buildAnims(dom, opts);
        started = true;
        var ctl = { sound: opts.sound !== false, timeouts: timeouts };
        scheduleSounds(opts, ctl);
        var i;
        for (i = 0; i < anims.length; i++) {
          try {
            anims[i].currentTime = 0;
            anims[i].play();
          } catch (e) {}
        }
        return new Promise(function (resolve) {
          var tid = setTimeout(function () { resolve(); }, Math.round(T.end * 1000) + 40);
          timeouts.push(tid);
        });
      },
      pauseAt: function (t) {
        if (!anims.length) anims = buildAnims(dom, opts);
        var i;
        for (i = 0; i < anims.length; i++) {
          try { anims[i].pause(); } catch (e) {}
        }
        seek(t);
      }
    };

    active.set(el, session);

    var ready = Promise.resolve();
    if (dom.img && dom.img.decode) {
      ready = dom.img.decode().catch(function () {});
    } else if (dom.img && !dom.img.complete) {
      ready = new Promise(function (res) {
        dom.img.onload = res;
        dom.img.onerror = res;
      });
    }
    session.ready = ready;
    return session;
  }

  function play(el, options) {
    unlockAudio();
    var session = prepare(el, options);
    return session.ready.then(function () {
      return session.play();
    });
  }

  root.ImperatorCards = {
    VERSION: VERSION,
    DURATION: T.end,
    play: play,
    prepare: prepare,
    setMuted: function (v) {
      userSetMute = true;
      muted = !!v;
    },
    isMuted: function () { return muted; },
    unlock: unlockAudio,
    baseUrl: function () { return BASE; },
    register: register,
    effects: function () {
      var names = ["generic", "elephants", "assassin", "sneak_attack_sea"];
      var k;
      for (k in EXTRA) if (EXTRA.hasOwnProperty(k) && names.indexOf(k) < 0) names.push(k);
      return names;
    }
  };
})(typeof window !== "undefined" ? window : this);
