/* Signature overlays for Imperator Game cards. Requires imperator-cards.js. */
(function (root) {
  "use strict";
  if (!root.ImperatorCards || !root.ImperatorCards.register) return;

  function holdFade(add, anims, el, end, T, holdExtra) {
    var a0 = T.flipEnd / T.end;
    var a1 = (T.holdEnd + (holdExtra || 0)) / T.end;
    add(anims, el, [
      { opacity: 0, offset: 0 },
      { opacity: 0, offset: Math.max(0, a0 - 0.002) },
      { opacity: 1, offset: a0 + 0.04 },
      { opacity: 1, offset: Math.min(0.96, a1 - 0.04) },
      { opacity: 0, offset: Math.min(1, a1 + 0.04) },
      { opacity: 0, offset: 1 }
    ], { duration: end });
  }

  /* ---------- Revolt: torches, flames, raised fists ---------- */
  var REVOLT = [
    '<div class="ic-extra-wash" style="background:radial-gradient(ellipse at 50% 80%,rgba(200,60,10,.45),rgba(80,0,0,.0) 70%)"></div>',
    '<svg viewBox="0 0 960 540" preserveAspectRatio="xMidYMax meet" style="position:absolute;left:0;right:0;bottom:0;height:70%;width:100%">',
    '  <defs>',
    '    <linearGradient id="icFl" x1="0" y1="1" x2="0" y2="0">',
    '      <stop offset="0%" stop-color="#F3BF69"/><stop offset="45%" stop-color="#E05018"/><stop offset="100%" stop-color="#8A1000"/>',
    '    </linearGradient>',
    '  </defs>',
    '  <g class="ic-rev-flames" fill="url(#icFl)">',
    '    <path class="ic-flame" d="M180 540 C160 460 200 420 190 360 C230 410 210 470 200 540Z"/>',
    '    <path class="ic-flame" d="M260 540 C230 440 290 390 270 300 C330 380 300 460 290 540Z"/>',
    '    <path class="ic-flame" d="M480 540 C440 420 520 360 500 250 C580 350 540 450 530 540Z"/>',
    '    <path class="ic-flame" d="M700 540 C670 450 730 400 710 310 C770 390 740 470 730 540Z"/>',
    '    <path class="ic-flame" d="M780 540 C760 470 810 430 800 360 C840 420 820 480 810 540Z"/>',
    '  </g>',
    '  <!-- two raised fists -->',
    '  <g class="ic-fist ic-fist-l" fill="#C4A070" stroke="#6B4A28" stroke-width="1.5">',
    '    <path d="M300 430 L300 340 C300 320 320 310 340 318 L348 360 L360 330 C370 318 390 328 386 344',
    '             L378 380 L400 350 C412 338 430 350 422 368 L400 420 C390 450 340 460 300 430Z"/>',
    '    <path d="M300 430 C280 460 300 500 330 510 L360 470 L340 430Z" fill="#8B1818" stroke="#5C1010"/>',
    '  </g>',
    '  <g class="ic-fist ic-fist-r" fill="#C4A070" stroke="#6B4A28" stroke-width="1.5">',
    '    <path d="M620 440 L620 345 C620 324 642 314 662 324 L668 366 L682 336 C692 324 712 334 706 350',
    '             L698 388 L720 358 C732 346 750 358 742 376 L718 428 C708 458 660 470 620 440Z"/>',
    '    <path d="M620 440 C600 470 622 510 652 520 L682 478 L660 438Z" fill="#8B1818" stroke="#5C1010"/>',
    '  </g>',
    '  <!-- torch -->',
    '  <g class="ic-torch">',
    '    <rect x="468" y="300" width="16" height="130" rx="3" fill="#6B4020"/>',
    '    <path d="M452 300 C460 250 476 230 484 250 C500 230 520 260 500 300 C490 320 470 320 452 300Z" fill="url(#icFl)"/>',
    '  </g>',
    '</svg>'
  ].join("");

  /* ---------- Horn of Titus Pullus: cornu + sound rings ---------- */
  var HORN = [
    '<svg viewBox="0 0 960 540" style="position:absolute;inset:0;width:100%;height:100%">',
    '  <g class="ic-horn-rings" fill="none" stroke="#E0B44F" stroke-width="3.5">',
    '    <g class="ic-ring1" transform="translate(620,250)"><ellipse cx="0" cy="0" rx="70" ry="48"/></g>',
    '    <g class="ic-ring2" transform="translate(620,250)"><ellipse cx="0" cy="0" rx="70" ry="48"/></g>',
    '    <g class="ic-ring3" transform="translate(620,250)"><ellipse cx="0" cy="0" rx="70" ry="48"/></g>',
    '  </g>',
    '  <g class="ic-cornu" transform="translate(300,200)">',
    '    <path d="M20 80 C20 20 80 -10 140 20 C210 54 250 40 300 10" fill="none" stroke="#C4A050" stroke-width="22" stroke-linecap="round"/>',
    '    <path d="M20 80 C20 20 80 -10 140 20 C210 54 250 40 300 10" fill="none" stroke="#F3E0A6" stroke-width="8" stroke-linecap="round" opacity="0.45"/>',
    '    <path d="M12 70 L12 110 L40 100 L40 70Z" fill="#8B5A28" stroke="#5A3414" stroke-width="1"/>',
    '    <ellipse cx="308" cy="8" rx="28" ry="20" fill="none" stroke="#C4A050" stroke-width="8"/>',
    '    <ellipse cx="308" cy="8" rx="20" ry="14" fill="none" stroke="#F3E0A6" stroke-width="2" opacity="0.6"/>',
    '  </g>',
    '</svg>'
  ].join("");

  /* ---------- Forced March: legionaries stepping across ---------- */
  function legionary(x) {
    return [
      '<g class="ic-legion" transform="translate(', x, ',0)">',
      '  <rect x="-7" y="16" width="16" height="28" fill="#C4A050"/>',
      '  <path d="M-16 22 L-16 52 L0 48 L-4 22Z" fill="#8B1818" stroke="#C4922A" stroke-width="1"/>',
      '  <path d="M8 18 L22 8" stroke="#5A3414" stroke-width="2.4"/>',
      '  <circle cx="2" cy="8" r="7" fill="#D4B080"/>',
      '  <path d="M-6 4 C-6 -8 6 -10 10 0 C8 4 0 6 -6 4Z" fill="#C4A050"/>',
      '  <path d="M-2 -4 C2 -16 12 -14 14 -4Z" fill="#8B1818"/>',
      '  <g class="ic-step">',
      '    <path d="M-6 44 L-10 70" stroke="#3A2A1C" stroke-width="4" stroke-linecap="round"/>',
      '    <path d="M6 44 L12 70" stroke="#3A2A1C" stroke-width="4" stroke-linecap="round"/>',
      '  </g>',
      '</g>'
    ].join("");
  }
  var MARCH = [
    '<svg viewBox="0 0 960 540" style="position:absolute;inset:0;width:100%;height:100%">',
    '  <g class="ic-march-line" transform="translate(0,320)">',
    legionary(0), legionary(70), legionary(140), legionary(210), legionary(280),
    '    <g class="ic-std" transform="translate(-40,0)">',
    '      <rect x="0" y="-70" width="5" height="120" fill="#6B4020"/>',
    '      <rect x="-16" y="-70" width="38" height="28" fill="#8B1818" stroke="#C4922A" stroke-width="1.5"/>',
    '      <path d="M3 -80 L-6 -88 L12 -88Z" fill="#E0B44F"/>',
    '    </g>',
    '  </g>',
    '  <g class="ic-march-dust" fill="#C4A15A" opacity="0">',
    '    <circle cx="200" cy="430" r="10"/><circle cx="320" cy="440" r="8"/><circle cx="440" cy="428" r="11"/>',
    '  </g>',
    '</svg>'
  ].join("");

  /* ---------- Coins ---------- */
  function coin(i, x, y) {
    return [
      '<g class="ic-coin" data-i="', i, '" transform="translate(', x, ',', y, ')">',
      '  <circle r="16" fill="#E0B44F" stroke="#8A6418" stroke-width="1.4"/>',
      '  <circle r="11" fill="none" stroke="#F3E0A6" stroke-width="1.1"/>',
      '  <text text-anchor="middle" y="5" font-size="11" font-family="Cinzel,serif" fill="#8A6418">S</text>',
      '</g>'
    ].join("");
  }
  var coinsSell = "";
  var ci, cx, cy;
  for (ci = 0; ci < 14; ci++) {
    cx = 280 + (ci % 7) * 70 + (ci > 6 ? 20 : 0);
    cy = -30 - (ci % 5) * 18;
    coinsSell += coin(ci, cx, cy);
  }
  var COIN_SELL = [
    '<svg viewBox="0 0 960 540" style="position:absolute;inset:0;width:100%;height:100%">',
    '  <g class="ic-coin-shower">', coinsSell, '</g>',
    '</svg>'
  ].join("");

  var coinsUnused = "";
  for (ci = 0; ci < 8; ci++) {
    coinsUnused += coin(ci, 480 + (ci % 4) * 22 - 30, 200 - Math.floor(ci / 4) * 10);
  }
  var COIN_UNUSED = [
    '<svg viewBox="0 0 960 540" style="position:absolute;inset:0;width:100%;height:100%">',
    '    <defs>',
    '      <linearGradient id="icChestGold" x1="0" y1="0" x2="0" y2="1">',
    '        <stop offset="0%" stop-color="#F3E0A6"/><stop offset="50%" stop-color="#E0B44F"/><stop offset="100%" stop-color="#A67820"/>',
    '      </linearGradient>',
    '    </defs>',
    '    <g class="ic-chest" transform="translate(405,250)">',
    '      <path d="M18 56 L132 56 L140 96 L10 96Z" fill="#3A2210"/>',
    '      <path d="M10 96 L140 96 L146 128 L6 128Z" fill="#5A3014"/>',
    '      <path d="M24 64 L126 64 L130 92 L18 92Z" fill="#7A4A18" opacity="0.55"/>',
    '      <path d="M0 92 L150 92 L144 178 L6 178Z" fill="#6B4020" stroke="#3A2410" stroke-width="1.5"/>',
    '      <path d="M0 92 L150 92 L148 108 L2 108Z" fill="#8B5A28"/>',
    '      <path d="M8 108 L20 170 L12 170 L2 108Z" fill="#C48A48" opacity="0.28"/>',
    '      <path d="M150 92 L166 80 L160 164 L144 178Z" fill="#5A3014" stroke="#3A2410" stroke-width="1"/>',
    '      <g fill="none" stroke="#4A2A12" stroke-width="1" opacity="0.35">',
    '        <path d="M16 120 L136 120"/><path d="M14 148 L134 148"/>',
    '      </g>',
    '      <rect x="12" y="92" width="12" height="86" fill="#E0B44F" stroke="#8A6418" stroke-width="0.8"/>',
    '      <rect x="126" y="92" width="12" height="86" fill="#C4922A" stroke="#8A6418" stroke-width="0.8"/>',
    '      <rect x="14" y="92" width="4" height="86" fill="#F3E0A6" opacity="0.45"/>',
    '      <rect x="0" y="130" width="150" height="11" fill="#E0B44F" stroke="#8A6418" stroke-width="0.8"/>',
    '      <rect x="150" y="124" width="16" height="11" fill="#C4922A"/>',
    '      <rect x="0" y="132" width="150" height="3" fill="#F3E0A6" opacity="0.4"/>',
    '      <rect x="60" y="120" width="30" height="30" rx="3" fill="url(#icChestGold)" stroke="#8A6418" stroke-width="1.4"/>',
    '      <rect x="64" y="124" width="22" height="22" rx="2" fill="none" stroke="#8A6418" stroke-width="1"/>',
    '      <circle cx="75" cy="134" r="4.2" fill="#3A2410"/>',
    '      <rect x="73.6" y="134" width="2.8" height="10" fill="#3A2410"/>',
    '      <g class="ic-lid">',
    '        <path d="M-78 0 L78 0 L78 10 L-78 10Z" fill="#5A3014"/>',
    '        <path d="M-80 6 C-80 -36, -48 -52, 0 -56 C48 -52, 80 -36, 80 6 L80 14 C80 20, 60 24, 0 24 C-60 24, -80 20, -80 14Z" fill="#8B5A28" stroke="#C4922A" stroke-width="2"/>',
    '        <path d="M-60 -8 C-40 -40, 40 -40, 60 -8" fill="none" stroke="#C48A48" stroke-width="6" opacity="0.35"/>',
    '        <path d="M-68 8 C-68 -28, -50 -46, -44 -48 L-32 -48 C-36 -44, -52 -24, -52 8Z" fill="#E0B44F" stroke="#8A6418" stroke-width="0.7"/>',
    '        <path d="M68 8 C68 -28, 50 -46, 44 -48 L32 -48 C36 -44, 52 -24, 52 8Z" fill="#C4922A" stroke="#8A6418" stroke-width="0.7"/>',
    '        <rect x="-80" y="2" width="160" height="10" fill="#E0B44F" stroke="#8A6418" stroke-width="0.7"/>',
    '        <rect x="-80" y="4" width="160" height="3" fill="#F3E0A6" opacity="0.4"/>',
    '        <rect x="-8" y="8" width="16" height="22" rx="2" fill="#E0B44F" stroke="#8A6418" stroke-width="1"/>',
    '        <circle cx="0" cy="24" r="3" fill="#3A2410"/>',
    '      </g>',
    '    </g>',
    '    <g class="ic-coin-stack">',
    coinsUnused,
    '    </g>',
    '</svg>',
  ].join("");


  /* ---------- Bandits ---------- */
  var BANDITS = [
    '<svg viewBox="0 0 960 540" style="position:absolute;inset:0;width:100%;height:100%">',
    '    <g class="ic-bandit ic-bandit-l">',
    '      <ellipse cx="0" cy="6" rx="40" ry="9" fill="#000" opacity="0.28"/>',
    '      <path d="M-8 -74 L-24 -2" stroke="#5C4030" stroke-width="12" stroke-linecap="round"/>',
    '      <path d="M-38 0 L-10 0 L-12 10 L-40 8Z" fill="#2A1A10"/>',
    '      <path d="M8 -72 L22 -2" stroke="#6B4A32" stroke-width="13" stroke-linecap="round"/>',
    '      <path d="M8 0 L38 2 L36 12 L6 10Z" fill="#3A2414"/>',
    '      <path d="M14 2 L30 2" stroke="#C4922A" stroke-width="1.4"/>',
    '      <path d="M-16 -152 C-54 -140 -64 -70 -50 -8 L-22 -72 L-10 -140Z" fill="#241610"/>',
    '      <path d="M-26 -128 L26 -128 L32 -68 L-32 -68Z" fill="#5A3A22" stroke="#3A2410" stroke-width="1"/>',
    '      <path d="M-20 -128 L20 -128 L22 -100 L-22 -100Z" fill="#7A5230" opacity="0.45"/>',
    '      <g fill="#4A2E18">',
    '        <path d="M-30 -70 l-4 18 12 0 2 -18z"/>',
    '        <path d="M-16 -70 l-2 16 12 0 0 -16z"/>',
    '        <path d="M0 -70 l-2 16 12 0 0 -16z"/>',
    '        <path d="M16 -70 l-2 16 14 0 0 -16z"/>',
    '      </g>',
    '      <rect x="-32" y="-82" width="64" height="11" fill="#2A1A10"/>',
    '      <rect x="-9" y="-84" width="18" height="15" rx="2" fill="#E0B44F" stroke="#8A6418" stroke-width="1"/>',
    '      <path d="M-18 -122 L-52 -82" stroke="#C4A070" stroke-width="10" stroke-linecap="round"/>',
    '      <path d="M-70 -92 C-82 -68 -76 -44 -54 -46 C-40 -48 -42 -80 -58 -94Z" fill="#6B4020" stroke="#3A2410" stroke-width="1.5"/>',
    '      <path d="M-64 -92 C-54 -102 -44 -94 -50 -86" fill="none" stroke="#C4922A" stroke-width="2"/>',
    '            <path d="M18 -118 L52 -150" stroke="#C4A070" stroke-width="10" stroke-linecap="round"/>',
    '      <path d="M44 -168 L68 -96" stroke="#6B4020" stroke-width="9" stroke-linecap="round"/>',
    '      <ellipse cx="70" cy="-90" rx="11" ry="16" fill="#5A3414" stroke="#3A2410" stroke-width="1"/>',
    '      <path d="M64 -98 C74 -92 74 -84 64 -80" fill="none" stroke="#C48A48" stroke-width="1.4" opacity="0.5"/>',
    '      <!-- hood back, behind the head -->',
    '      <path d="M-18 -158 C-30 -198 2 -218 24 -188 L20 -168 C8 -188 -12 -180 -14 -158Z" fill="#2A1C14"/>',
    '      <rect x="-8" y="-148" width="16" height="16" fill="#C4A070"/>',
    '      <ellipse cx="4" cy="-158" rx="15" ry="16" fill="#C4A070"/>',
    '      <path d="M-6 -152 C-2 -138 16 -136 18 -150" fill="#2A1A10"/>',
    '      <ellipse cx="12" cy="-164" rx="2.5" ry="2.7" fill="#1A140C"/>',
    '      <path d="M16 -158 L24 -154" stroke="#8A6A50" stroke-width="1.4" stroke-linecap="round"/>',
    '      <!-- hood cap over crown, face left open -->',
    '      <path d="M-22 -164 C-26 -202 8 -218 28 -188 C30 -180 22 -174 12 -170 C2 -186 -14 -180 -20 -164Z" fill="#2A1C14" stroke="#1A1008" stroke-width="1"/>',
    '      <path d="M-8 -176 C0 -196 18 -194 22 -174" fill="none" stroke="#4A3020" stroke-width="1.5" opacity="0.5"/>',
    '    </g>',
    '    <g class="ic-bandit ic-bandit-r">',
    '      <g transform="scale(-1,1)">',
    '      <ellipse cx="0" cy="6" rx="40" ry="9" fill="#000" opacity="0.28"/>',
    '      <path d="M-8 -74 L-24 -2" stroke="#5C4030" stroke-width="12" stroke-linecap="round"/>',
    '      <path d="M-38 0 L-10 0 L-12 10 L-40 8Z" fill="#2A1A10"/>',
    '      <path d="M8 -72 L22 -2" stroke="#6B4A32" stroke-width="13" stroke-linecap="round"/>',
    '      <path d="M8 0 L38 2 L36 12 L6 10Z" fill="#3A2414"/>',
    '      <path d="M14 2 L30 2" stroke="#C4922A" stroke-width="1.4"/>',
    '      <path d="M-16 -152 C-54 -140 -64 -70 -50 -8 L-22 -72 L-10 -140Z" fill="#241610"/>',
    '      <path d="M-26 -128 L26 -128 L32 -68 L-32 -68Z" fill="#5A3A22" stroke="#3A2410" stroke-width="1"/>',
    '      <path d="M-20 -128 L20 -128 L22 -100 L-22 -100Z" fill="#7A5230" opacity="0.45"/>',
    '      <g fill="#4A2E18">',
    '        <path d="M-30 -70 l-4 18 12 0 2 -18z"/>',
    '        <path d="M-16 -70 l-2 16 12 0 0 -16z"/>',
    '        <path d="M0 -70 l-2 16 12 0 0 -16z"/>',
    '        <path d="M16 -70 l-2 16 14 0 0 -16z"/>',
    '      </g>',
    '      <rect x="-32" y="-82" width="64" height="11" fill="#2A1A10"/>',
    '      <rect x="-9" y="-84" width="18" height="15" rx="2" fill="#E0B44F" stroke="#8A6418" stroke-width="1"/>',
    '      <path d="M-18 -122 L-52 -82" stroke="#C4A070" stroke-width="10" stroke-linecap="round"/>',
    '      <path d="M-70 -92 C-82 -68 -76 -44 -54 -46 C-40 -48 -42 -80 -58 -94Z" fill="#6B4020" stroke="#3A2410" stroke-width="1.5"/>',
    '      <path d="M-64 -92 C-54 -102 -44 -94 -50 -86" fill="none" stroke="#C4922A" stroke-width="2"/>',
    '            <path d="M18 -118 L40 -148" stroke="#C4A070" stroke-width="10" stroke-linecap="round"/>',
    '      <path d="M34 -144 L40 -166" stroke="#5A3414" stroke-width="6" stroke-linecap="round"/>',
    '      <path d="M28 -166 L48 -164" stroke="#C4922A" stroke-width="3.2" stroke-linecap="round"/>',
    '      <path d="M36 -168 L50 -198 L46 -166Z" fill="#D8DCE0" stroke="#7A7A74" stroke-width="1"/>',
    '      <path d="M44 -196 L46 -170" fill="none" stroke="#F4F6F8" stroke-width="1.1" opacity="0.65"/>',
    '      <!-- hood back, behind the head -->',
    '      <path d="M-18 -158 C-30 -198 2 -218 24 -188 L20 -168 C8 -188 -12 -180 -14 -158Z" fill="#2A1C14"/>',
    '      <rect x="-8" y="-148" width="16" height="16" fill="#C4A070"/>',
    '      <ellipse cx="4" cy="-158" rx="15" ry="16" fill="#C4A070"/>',
    '      <path d="M-6 -152 C-2 -138 16 -136 18 -150" fill="#2A1A10"/>',
    '      <ellipse cx="12" cy="-164" rx="2.5" ry="2.7" fill="#1A140C"/>',
    '      <path d="M16 -158 L24 -154" stroke="#8A6A50" stroke-width="1.4" stroke-linecap="round"/>',
    '      <!-- hood cap over crown, face left open -->',
    '      <path d="M-22 -164 C-26 -202 8 -218 28 -188 C30 -180 22 -174 12 -170 C2 -186 -14 -180 -20 -164Z" fill="#2A1C14" stroke="#1A1008" stroke-width="1"/>',
    '      <path d="M-8 -176 C0 -196 18 -194 22 -174" fill="none" stroke="#4A3020" stroke-width="1.5" opacity="0.5"/>',
    '      </g>',
    '    </g>',
    '    <g class="ic-bandit-dust" fill="#C4A15A" opacity="0">',
    '      <circle cx="200" cy="430" r="14"/><circle cx="230" cy="448" r="8"/>',
    '      <circle cx="760" cy="430" r="14"/><circle cx="730" cy="448" r="8"/>',
    '    </g>',
    '</svg>',
  ].join("");


  /* ---------- Spy: opening eye + vignette ---------- */
  var SPY = [
    '<div class="ic-extra-wash ic-spy-wash" style="background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,.15),rgba(0,0,0,.62) 70%)"></div>',
    '<svg viewBox="0 0 960 540" style="position:absolute;inset:0;width:100%;height:100%">',
    '  <g class="ic-spy-eye" transform="translate(480,250)">',
    '    <ellipse class="ic-eye-white" cx="0" cy="0" rx="110" ry="56" fill="#F0E4C6" stroke="#1A140C" stroke-width="4"/>',
    '    <circle cx="0" cy="0" r="38" fill="#3A5A48"/>',
    '    <circle cx="0" cy="0" r="20" fill="#1A140C"/>',
    '    <circle cx="-8" cy="-8" r="7" fill="#F0E4C6" opacity="0.7"/>',
    '    <!-- lids -->',
    '    <g class="ic-lids" fill="#1A140C">',
    '      <path class="ic-lid-top" d="M-120 0 C-80 -70 80 -70 120 0 C80 -20 -80 -20 -120 0Z"/>',
    '      <path class="ic-lid-bot" d="M-120 0 C-80 70 80 70 120 0 C80 20 -80 20 -120 0Z"/>',
    '    </g>',
    '  </g>',
    '</svg>'
  ].join("");

  /* ---------- Elephant panic: a recoiling mid-grey elephant + fleeing troops ---------- */
  var PANIC = [
    '<svg viewBox="0 0 960 540" style="position:absolute;inset:0;width:100%;height:100%">',
    '    <g class="ic-panic-ele">',
    '      <svg viewBox="0 0 480 280" x="-210" y="-130" width="420" height="245">',
    '',
    '  <defs>',
    '    <linearGradient id="icPanicHide" x1="0.15" y1="0" x2="0.7" y2="1">',
    '      <stop offset="0%" stop-color="#C9BDA8"/>',
    '      <stop offset="40%" stop-color="#8E7E68"/>',
    '      <stop offset="100%" stop-color="#5C5044"/>',
    '    </linearGradient>',
    '    <linearGradient id="icPanicHead" x1="0.2" y1="0" x2="0.9" y2="1">',
    '      <stop offset="0%" stop-color="#D4C8B4"/>',
    '      <stop offset="40%" stop-color="#9A8A74"/>',
    '      <stop offset="100%" stop-color="#5C5044"/>',
    '    </linearGradient>',
    '    <linearGradient id="icPanicEar" x1="0" y1="0" x2="1" y2="1">',
    '      <stop offset="0%" stop-color="#C4B8A4"/>',
    '      <stop offset="45%" stop-color="#7A6C58"/>',
    '      <stop offset="100%" stop-color="#4A4036"/>',
    '    </linearGradient>',
    '    <linearGradient id="icPanicTusk" x1="0" y1="0" x2="0.2" y2="1">',
    '      <stop offset="0%" stop-color="#FFF8E8"/>',
    '      <stop offset="45%" stop-color="#F0E4C4"/>',
    '      <stop offset="100%" stop-color="#CDB892"/>',
    '    </linearGradient>',
    '    <linearGradient id="icPanicRed" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#C42A22"/>',
    '      <stop offset="55%" stop-color="#8B1818"/>',
    '      <stop offset="100%" stop-color="#5C1010"/>',
    '    </linearGradient>',
    '    <linearGradient id="icPanicGold" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#F3E0A6"/>',
    '      <stop offset="45%" stop-color="#E0B44F"/>',
    '      <stop offset="100%" stop-color="#A67820"/>',
    '    </linearGradient>',
    '    <linearGradient id="icPanicWood" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#C48A48"/>',
    '      <stop offset="40%" stop-color="#8B5A28"/>',
    '      <stop offset="100%" stop-color="#5A3414"/>',
    '    </linearGradient>',
    '    <linearGradient id="icPanicWoodLite" x1="0" y1="0" x2="1" y2="0">',
    '      <stop offset="0%" stop-color="#D4A060"/>',
    '      <stop offset="100%" stop-color="#8B5A28"/>',
    '    </linearGradient>',
    '    <linearGradient id="icPanicBronze" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#E0C878"/>',
    '      <stop offset="50%" stop-color="#C4A050"/>',
    '      <stop offset="100%" stop-color="#7A5A20"/>',
    '    </linearGradient>',
    '    <linearGradient id="icPanicLeg" x1="0" y1="0" x2="1" y2="0.1">',
    '      <stop offset="0%" stop-color="#C4B8A4"/>',
    '      <stop offset="40%" stop-color="#8A7A64"/>',
    '      <stop offset="100%" stop-color="#4A4036"/>',
    '    </linearGradient>',
    '  </defs>',
    '',
    '  <g transform="translate(10,2)">',
    '    <!-- tail -->',
    '    <path d="M70 138 C30 128 16 160 26 204" fill="none" stroke="#6A5C4C" stroke-width="7" stroke-linecap="round"/>',
    '    <path d="M22 196 C16 214 36 222 42 204 C34 212 24 206 22 196Z" fill="#5C5044"/>',
    '    <path d="M70 138 C40 132 26 156 32 186" fill="none" stroke="#C4B8A4" stroke-width="2" stroke-linecap="round" opacity="0.45"/>',
    '',
    '    <!-- FAR legs -->',
    '    <path d="M118 168 L108 242 C108 254 124 258 134 248 L140 170Z" fill="#5C5044"/>',
    '    <path d="M108 240 L134 240 L132 254 C124 262 110 260 108 248Z" fill="#3A322C"/>',
    '    <path d="M248 164 L236 244 C236 256 252 260 262 250 L268 164Z" fill="#5C5044"/>',
    '    <path d="M236 242 L262 242 L260 256 C252 264 238 262 236 250Z" fill="#3A322C"/>',
    '',
    '    <!-- NEAR hind -->',
    '    <path d="M142 160 L152 244 C154 258 178 260 186 246 L174 158Z" fill="url(#icPanicLeg)"/>',
    '    <path d="M156 162 L164 232" stroke="#E6DCC8" stroke-width="6" opacity="0.32" fill="none" stroke-linecap="round"/>',
    '    <path d="M150 240 L188 238 L186 256 C174 266 152 264 150 250Z" fill="#3A322C"/>',
    '    <g fill="#E8D5A3">',
    '      <path d="M156 252 l5 8 4 -7"/><path d="M166 254 l5 8 4 -7"/><path d="M176 252 l4 7 4 -7"/>',
    '    </g>',
    '    <path d="M158 200 Q170 196 176 208" fill="none" stroke="#5C5044" stroke-width="1.5" opacity="0.5"/>',
    '',
    '    <!-- NEAR fore, stepping -->',
    '    <path d="M262 158 L296 242 C300 256 324 258 330 242 L294 154Z" fill="url(#icPanicLeg)"/>',
    '    <path d="M276 160 L298 226" stroke="#E6DCC8" stroke-width="6.5" opacity="0.32" fill="none" stroke-linecap="round"/>',
    '    <path d="M294 238 L332 236 L330 254 C318 266 296 264 292 248Z" fill="#3A322C"/>',
    '    <g fill="#E8D5A3">',
    '      <path d="M300 248 l5 8 4 -7"/><path d="M310 250 l5 8 4 -7"/><path d="M320 248 l4 7 4 -7"/>',
    '    </g>',
    '    <path d="M276 198 Q290 192 300 206" fill="none" stroke="#5C5044" stroke-width="1.5" opacity="0.5"/>',
    '',
    '    <!-- BODY: shoulder hump, dipped back, rounded rump, sagging belly u2014 not an ellipse -->',
    '    <path d="M72 142',
    '             C60 112, 78 84, 118 76',
    '             C160 66, 210 70, 252 86',
    '             C278 96, 296 114, 304 132',
    '             C308 146, 300 168, 282 180',
    '             C250 200, 190 210, 136 206',
    '             C96 202, 72 176, 72 142Z"',
    '          fill="url(#icPanicHide)"/>',
    '    <!-- top highlight along the spine / shoulder -->',
    '    <path d="M100 100 C140 74, 210 74, 258 96 C230 84, 170 80, 120 100 C100 110, 96 120, 100 100Z"',
    '          fill="#E6DCC8" opacity="0.5"/>',
    '    <!-- shoulder highlight -->',
    '    <ellipse cx="230" cy="108" rx="44" ry="22" fill="#D8CCB8" opacity="0.35"/>',
    '    <!-- belly / underside shadow -->',
    '    <path d="M100 176 C140 200, 210 206, 270 184 C240 202, 170 206, 110 188Z"',
    '          fill="#3A322C" opacity="0.38"/>',
    '    <!-- rump shade -->',
    '    <path d="M80 130 C70 150, 80 172, 104 186 C90 160, 80 140, 88 120Z" fill="#5C5044" opacity="0.3"/>',
    '    <!-- shoulder crease -->',
    '    <path d="M248 100 C262 122, 266 150, 254 174" fill="none" stroke="#5C5044" stroke-width="2" opacity="0.3"/>',
    '',
    '    <!-- CAPARISON: saddle cloth under the howdah, hanging down the flank (not a neck scarf) -->',
    '    <path d="M128 96 C168 78, 230 80, 258 104',
    '             L264 128',
    '             C230 116, 170 116, 130 130 Z"',
    '          fill="url(#icPanicRed)"/>',
    '    <path d="M130 96 C168 80, 228 82, 256 104 L254 114 C226 94, 168 92, 132 108Z"',
    '          fill="#C42A22" opacity="0.45"/>',
    '    <path d="M130 97 C168 80, 228 82, 256 104" fill="none" stroke="url(#icPanicGold)" stroke-width="3" stroke-linecap="round"/>',
    '    <path d="M132 128 C174 116, 226 116, 262 126" fill="none" stroke="url(#icPanicGold)" stroke-width="2"/>',
    '    <!-- hanging drape on the near flank, mid-body -->',
    '    <path d="M168 118 L226 118 L232 186 C226 198, 188 200, 180 186 L172 130 Z" fill="url(#icPanicRed)"/>',
    '    <path d="M170 118 L224 118 L222 130 L172 130Z" fill="#C42A22" opacity="0.35"/>',
    '    <path d="M172 118 L224 118" stroke="url(#icPanicGold)" stroke-width="2"/>',
    '    <!-- gold fringe -->',
    '    <g stroke="#E0B44F" stroke-width="1.7" stroke-linecap="round">',
    '      <path d="M184 186 l0 12"/><path d="M192 190 l0 13"/><path d="M200 192 l0 13"/>',
    '      <path d="M208 190 l0 12"/><path d="M216 186 l1 11"/><path d="M224 180 l1 10"/>',
    '    </g>',
    '    <g fill="url(#icPanicGold)">',
    '      <circle cx="154" cy="110" r="2.3"/>',
    '      <circle cx="178" cy="104" r="2.3"/>',
    '      <circle cx="204" cy="104" r="2.3"/>',
    '      <circle cx="228" cy="110" r="2.3"/>',
    '    </g>',
    '',
    '    <!-- HOWDAH -->',
    '    <g transform="translate(132,20)">',
    '      <ellipse cx="50" cy="86" rx="52" ry="7" fill="#3A322C" opacity="0.35"/>',
    '      <path d="M-4 80 H104 L96 92 H4Z" fill="#5A3414"/>',
    '      <path d="M-4 80 H104 L100 84 H0Z" fill="#C48A48" opacity="0.4"/>',
    '      <rect x="0" y="18" width="100" height="64" fill="url(#icPanicWood)"/>',
    '      <rect x="0" y="18" width="16" height="64" fill="#D4A060" opacity="0.28"/>',
    '      <g stroke="#4A2E14" stroke-width="1.2" fill="none" opacity="0.8">',
    '        <line x1="0" y1="31" x2="100" y2="31"/>',
    '        <line x1="0" y1="44" x2="100" y2="44"/>',
    '        <line x1="0" y1="57" x2="100" y2="57"/>',
    '        <line x1="0" y1="70" x2="100" y2="70"/>',
    '      </g>',
    '      <g stroke="#E0B888" stroke-width="0.6" opacity="0.35">',
    '        <line x1="0" y1="29.5" x2="100" y2="29.5"/>',
    '        <line x1="0" y1="42.5" x2="100" y2="42.5"/>',
    '      </g>',
    '      <rect x="-4" y="2" width="9" height="80" rx="1" fill="url(#icPanicWoodLite)"/>',
    '      <rect x="95" y="2" width="9" height="80" rx="1" fill="#6B4020"/>',
    '      <rect x="-4" y="2" width="3" height="80" fill="#E0B888" opacity="0.35"/>',
    '      <rect x="-7" y="-2" width="114" height="10" rx="1.5" fill="url(#icPanicWoodLite)"/>',
    '      <rect x="-7" y="-2" width="114" height="3.2" fill="#E8C888" opacity="0.45"/>',
    '      <rect x="-7" y="7" width="114" height="1.3" fill="#4A2E14"/>',
    '',
    '      <!-- SOLDIER in profile, facing right -->',
    '      <g transform="translate(52,10)">',
    '        <!-- spear behind -->',
    '        <line x1="26" y1="-42" x2="14" y2="36" stroke="#5A3414" stroke-width="2.8" stroke-linecap="round"/>',
    '        <path d="M24 -46 L30 -28 L34 -44 Z" fill="#D8D4C8" stroke="#7A7568" stroke-width="0.5"/>',
    '        <!-- torso -->',
    '        <path d="M-13 10 C-13 0 -8 -6 2 -6 C14 -6 18 2 16 12 L14 34 L-11 34Z" fill="url(#icPanicBronze)"/>',
    '        <g stroke="#7A5A20" stroke-width="1.05" fill="none">',
    '          <path d="M-11 8 H15"/><path d="M-11 16 H15"/><path d="M-11 24 H14"/>',
    '        </g>',
    '        <path d="M-8 8 H6" stroke="#F3E0A6" stroke-width="1" opacity="0.5"/>',
    '        <!-- red tunic / pteruges -->',
    '        <path d="M-13 10 L-22 26 L-11 28Z" fill="#8B1818"/>',
    '        <path d="M16 10 L28 18 L18 28Z" fill="#8B1818"/>',
    '        <!-- neck -->',
    '        <path d="M-2 -6 L8 -6 L7 4 L-1 4Z" fill="#C4A070"/>',
    '        <!-- profile face -->',
    '        <path d="M0 -10 C0 -22 12 -26 18 -18 C22 -16 24 -12 20 -10',
    '                 C22 -8 18 -4 12 -4 C4 -4 0 -6 0 -10Z" fill="#D4B080"/>',
    '        <path d="M18 -16 L26 -12 L18 -10Z" fill="#C4A070"/> <!-- nose -->',
    '        <ellipse cx="16" cy="-16" rx="1.5" ry="1.6" fill="#3A2A1C"/>',
    '        <path d="M14 -8 C16 -6 20 -6 22 -8" fill="none" stroke="#8A6A50" stroke-width="0.8" opacity="0.6"/>',
    '        <!-- bronze helmet covering crown and back of skull -->',
    '        <path d="M-2 -14 C-4 -28 10 -34 22 -26',
    '                 C24 -22 22 -16 18 -14',
    '                 C12 -22 2 -20 -2 -14Z" fill="url(#icPanicBronze)" stroke="#7A5A20" stroke-width="0.6"/>',
    '        <path d="M0 -22 C10 -30 20 -26 22 -20" fill="none" stroke="#F3E0A6" stroke-width="1.2" opacity="0.55"/>',
    '        <!-- cheek guard -->',
    '        <path d="M16 -14 L22 -4 C18 -2 12 -4 12 -10Z" fill="#C4A050" stroke="#7A5A20" stroke-width="0.5"/>',
    '        <!-- red crest -->',
    '        <path d="M4 -28 C10 -46 24 -44 26 -28 C18 -34 10 -34 4 -28Z" fill="url(#icPanicRed)"/>',
    '        <path d="M10 -30 C14 -40 22 -38 24 -30" fill="none" stroke="#E8A0A0" stroke-width="1.1" opacity="0.45"/>',
    '        <!-- hand on spear -->',
    '        <ellipse cx="24" cy="14" rx="3.6" ry="3.2" fill="#D4B080"/>',
    '      </g>',
    '    </g>',
    '',
    '    <!-- EAR: large and readable, hanging behind the head -->',
    '    <path d="M278 88',
    '             C318 48, 384 64, 386 128',
    '             C386 176, 330 186, 292 154',
    '             C276 136, 270 110, 278 88Z"',
    '          fill="url(#icPanicEar)"/>',
    '    <path d="M300 100',
    '             C336 76, 370 96, 368 138',
    '             C366 168, 330 168, 304 144',
    '             C292 128, 290 110, 300 100Z"',
    '          fill="#4A4036" opacity="0.42"/>',
    '    <path d="M284 96 C330 64, 380 84, 378 124"',
    '          fill="none" stroke="#E6DCC8" stroke-width="4" opacity="0.4" stroke-linecap="round"/>',
    '    <path d="M308 116 C340 104, 360 128, 354 154" fill="none" stroke="#4A4036" stroke-width="1.5" opacity="0.4"/>',
    '    <path d="M300 130 C328 124, 346 144, 342 164" fill="none" stroke="#4A4036" stroke-width="1.2" opacity="0.3"/>',
    '',
    '    <!-- HEAD: high forehead, distinct from the body -->',
    '    <path d="M286 118',
    '             C288 84, 322 64, 358 76',
    '             C382 86, 394 108, 388 132',
    '             C382 154, 360 168, 334 166',
    '             C308 164, 288 150, 286 118Z"',
    '          fill="url(#icPanicHead)"/>',
    '    <!-- forehead highlight (the pale brow of the card) -->',
    '    <ellipse cx="338" cy="96" rx="32" ry="20" fill="#EDE4D4" opacity="0.55"/>',
    '    <path d="M310 100 C330 78, 366 76, 384 100" fill="#D8CCB8" opacity="0.35"/>',
    '    <!-- jaw / cheek shadow -->',
    '    <path d="M296 140 C312 166, 356 170, 380 148 C366 168, 326 172, 300 152Z" fill="#5C5044" opacity="0.42"/>',
    '    <!-- brow wrinkles -->',
    '    <path d="M318 100 Q346 88 370 102" fill="none" stroke="#5C5044" stroke-width="1.7" opacity="0.4"/>',
    '    <path d="M322 108 Q346 98 368 110" fill="none" stroke="#5C5044" stroke-width="1.2" opacity="0.28"/>',
    '',
    '    <!-- eye -->',
    '    <ellipse cx="356" cy="114" rx="8.5" ry="7.6" fill="#4A4036"/>',
    '    <ellipse cx="356" cy="114" rx="6.6" ry="5.8" fill="#1A140C"/>',
    '    <ellipse cx="354.2" cy="112" rx="2.6" ry="2.3" fill="#E6DCC8"/>',
    '    <circle cx="358.5" cy="115.5" r="1.15" fill="#F8F2E6" opacity="0.8"/>',
    '    <path d="M346 110 C352 104, 362 104, 366 112" fill="none" stroke="#5C5044" stroke-width="1.5"/>',
    '',
    '    <!-- HEADPLATE: crimson + gold, medallion -->',
    '    <path d="M300 96',
    '             C314 66, 354 54, 386 74',
    '             C392 86, 388 98, 378 104',
    '             C354 86, 322 88, 304 106 Z"',
    '          fill="url(#icPanicRed)"/>',
    '    <path d="M308 90 C326 68, 358 62, 384 78" fill="none" stroke="#C42A22" stroke-width="3" opacity="0.4"/>',
    '    <path d="M302 96 C316 68, 354 56, 386 74 C390 86, 386 98, 378 102',
    '             C354 86, 322 88, 306 104"',
    '          fill="none" stroke="url(#icPanicGold)" stroke-width="3.6" stroke-linejoin="round"/>',
    '    <path d="M312 98 C330 76, 360 72, 382 88" fill="none" stroke="#F3E0A6" stroke-width="1.2" opacity="0.55"/>',
    '    <g transform="translate(344,82)">',
    '      <circle r="14" fill="url(#icPanicGold)" stroke="#8A6418" stroke-width="0.9"/>',
    '      <circle r="9.5" fill="none" stroke="#8A6418" stroke-width="1"/>',
    '      <circle r="4.6" fill="#F3E0A6"/>',
    '      <circle r="2.1" fill="#C4922A"/>',
    '      <g stroke="#8A6418" stroke-width="0.75">',
    '        <path d="M0 -10 v3.2M0 6.8 v3.2M-10 0 h3.2M6.8 0 h3.2"/>',
    '      </g>',
    '    </g>',
    '',
    '    <!-- TUSKS -->',
    '    <path d="M360 148 C396 162, 432 156, 458 132" fill="none" stroke="#CDB892" stroke-width="13" stroke-linecap="round"/>',
    '    <path d="M360 148 C396 162, 432 156, 458 132" fill="none" stroke="url(#icPanicTusk)" stroke-width="10" stroke-linecap="round"/>',
    '    <path d="M364 145 C396 158, 428 152, 452 132" fill="none" stroke="#FFF8E8" stroke-width="2.8" stroke-linecap="round" opacity="0.75"/>',
    '    <path d="M352 158 C386 178, 420 176, 444 154" fill="none" stroke="#CDB892" stroke-width="11" stroke-linecap="round"/>',
    '    <path d="M352 158 C386 178, 420 176, 444 154" fill="none" stroke="url(#icPanicTusk)" stroke-width="8.2" stroke-linecap="round"/>',
    '    <path d="M356 156 C386 174, 416 172, 438 154" fill="none" stroke="#FFF8E8" stroke-width="2.2" stroke-linecap="round" opacity="0.65"/>',
    '',
    '    <!-- TRUNK, forward and raised, ringed, highlighted -->',
    '    <path d="M376 122',
    '             C414 110, 442 88, 450 56',
    '             C456 32, 442 14, 422 18',
    '             C408 20, 406 38, 422 48',
    '             C436 58, 434 80, 414 96',
    '             C390 112, 364 124, 344 134"',
    '          fill="url(#icPanicHead)" stroke="#5C5044" stroke-width="1.15"/>',
    '    <path d="M374 130 C410 118, 436 96, 444 68 C446 88, 428 112, 392 126 C374 134, 358 138, 344 140"',
    '          fill="#5C5044" opacity="0.38"/>',
    '    <path d="M372 118 C406 106, 432 86, 440 56 C438 72, 420 92, 392 108"',
    '          fill="none" stroke="#EDE4D4" stroke-width="5.5" stroke-linecap="round" opacity="0.55"/>',
    '    <g fill="none" stroke="#5C5044" stroke-width="1.4" opacity="0.45">',
    '      <path d="M390 118 C398 108, 400 98, 394 90"/>',
    '      <path d="M408 104 C416 92, 418 80, 410 70"/>',
    '      <path d="M424 80 C432 66, 432 52, 422 42"/>',
    '    </g>',
    '    <path d="M428 26 C440 14, 454 26, 444 38 C436 30, 432 28, 428 26Z" fill="#8E7E68"/>',
    '    <path d="M432 24 C442 16, 448 26, 440 34" fill="none" stroke="#C9BDA8" stroke-width="1.3" opacity="0.5"/>',
    '  </g>',
    '',
    '      </svg>',
    '    </g>',
    '    <g class="ic-flee" fill="#C4A050">',
    '      <g class="ic-flee-1"><rect width="12" height="22"/><circle cx="6" cy="-4" r="6" fill="#D4B080"/><path d="M0 -8 L12 -18" fill="#8B1818"/></g>',
    '      <g class="ic-flee-2"><rect width="12" height="22"/><circle cx="6" cy="-4" r="6" fill="#D4B080"/><path d="M0 -8 L12 -18" fill="#8B1818"/></g>',
    '      <g class="ic-flee-3"><rect width="12" height="22"/><circle cx="6" cy="-4" r="6" fill="#D4B080"/><path d="M0 -8 L12 -18" fill="#8B1818"/></g>',
    '    </g>',
    '</svg>',
  ].join("");


  function a0a1(T) {
    return { a0: T.flipEnd / T.end, a1: T.holdEnd / T.end };
  }

  root.ImperatorCards.register("revolt", {
    banner: "Revolt!", kicker: "Game Card", sound: "revolt_torch", markup: REVOLT,
    animate: function (add, anims, dom, end, T) {
      var t = a0a1(T);
      holdFade(add, anims, dom.extra, end, T, 0);
      var wash = dom.extra.querySelector(".ic-extra-wash");
      if (wash) holdFade(add, anims, wash, end, T, 0);
      var flames = dom.extra.querySelectorAll(".ic-flame");
      var i;
      for (i = 0; i < flames.length; i++) {
        add(anims, flames[i], [
          { transform: "scaleY(0.4) translateY(40px)", offset: 0 },
          { transform: "scaleY(0.4) translateY(40px)", offset: t.a0 },
          { transform: "scaleY(1.15) translateY(0)", offset: t.a0 + 0.06 + i * 0.01 },
          { transform: "scaleY(0.9) translateY(6px)", offset: t.a0 + 0.12 + i * 0.01 },
          { transform: "scaleY(1.1) translateY(0)", offset: t.a1 - 0.04 },
          { transform: "scaleY(0.5) translateY(30px)", offset: t.a1 },
          { transform: "scaleY(0.5) translateY(30px)", offset: 1 }
        ], { duration: end });
      }
      var fists = dom.extra.querySelectorAll(".ic-fist");
      for (i = 0; i < fists.length; i++) {
        add(anims, fists[i], [
          { transform: "translateY(40px)", offset: 0 },
          { transform: "translateY(40px)", offset: t.a0 },
          { transform: "translateY(-8px)", offset: t.a0 + 0.07 },
          { transform: "translateY(0)", offset: t.a0 + 0.12 },
          { transform: "translateY(-6px)", offset: t.a0 + 0.2 },
          { transform: "translateY(0)", offset: t.a1 },
          { transform: "translateY(0)", offset: 1 }
        ], { duration: end });
      }
    }
  });

  root.ImperatorCards.register("horn_of_titus_pullus", {
    banner: "Horn of Titus Pullus!", kicker: "Game Card", sound: "horn_blast", markup: HORN,
    animate: function (add, anims, dom, end, T) {
      var t = a0a1(T);
      holdFade(add, anims, dom.extra, end, T, 0);
      var cornu = dom.extra.querySelector(".ic-cornu");
      if (cornu) {
        add(anims, cornu, [
          { transform: "translate(300px,200px) rotate(-12deg) scale(0.85)", offset: 0 },
          { transform: "translate(300px,200px) rotate(-12deg) scale(0.85)", offset: t.a0 },
          { transform: "translate(300px,200px) rotate(0deg) scale(1)", offset: t.a0 + 0.06 },
          { transform: "translate(300px,200px) rotate(0deg) scale(1)", offset: t.a1 },
          { transform: "translate(300px,200px) rotate(0deg) scale(1)", offset: 1 }
        ], { duration: end });
      }
      var rings = [1, 2, 3];
      rings.forEach(function (n) {
        var el = dom.extra.querySelector(".ic-ring" + n);
        if (!el) return;
        var d = 0.05 * (n - 1);
        add(anims, el, [
          { transform: "translate(620px,250px) scale(0.4)", opacity: 0, offset: 0 },
          { transform: "translate(620px,250px) scale(0.4)", opacity: 0, offset: t.a0 + 0.04 + d },
          { transform: "translate(620px,250px) scale(1.2)", opacity: 0.9, offset: t.a0 + 0.1 + d },
          { transform: "translate(620px,250px) scale(3.0)", opacity: 0, offset: t.a0 + 0.32 + d },
          { transform: "translate(620px,250px) scale(3.0)", opacity: 0, offset: 1 }
        ], { duration: end });
      });
    }
  });

  root.ImperatorCards.register("forced_march", {
    banner: "Forced March!", kicker: "Game Card", sound: "march_feet", markup: MARCH,
    animate: function (add, anims, dom, end, T) {
      var t = a0a1(T);
      holdFade(add, anims, dom.extra, end, T, 0.02);
      var line = dom.extra.querySelector(".ic-march-line");
      if (line) {
        add(anims, line, [
          { transform: "translate(-200px,320px)", offset: 0 },
          { transform: "translate(-200px,320px)", offset: t.a0 },
          { transform: "translate(520px,320px)", offset: t.a1 },
          { transform: "translate(700px,320px)", offset: 1 }
        ], { duration: end });
      }
      var steps = dom.extra.querySelectorAll(".ic-step");
      var i;
      for (i = 0; i < steps.length; i++) {
        add(anims, steps[i], [
          { transform: "translateY(0)", offset: 0 },
          { transform: "translateY(0)", offset: t.a0 },
          { transform: "translateY(4px)", offset: t.a0 + 0.03 },
          { transform: "translateY(0)", offset: t.a0 + 0.06 },
          { transform: "translateY(4px)", offset: t.a0 + 0.09 },
          { transform: "translateY(0)", offset: t.a0 + 0.12 },
          { transform: "translateY(4px)", offset: t.a0 + 0.15 },
          { transform: "translateY(0)", offset: t.a1 },
          { transform: "translateY(0)", offset: 1 }
        ], { duration: end });
      }
      var dust = dom.extra.querySelector(".ic-march-dust");
      if (dust) holdFade(add, anims, dust, end, T, 0);
    }
  });

  root.ImperatorCards.register("coin_master_selling", {
    banner: "Coin Master", kicker: "Game Card", sound: "coins_clink", markup: COIN_SELL,
    animate: function (add, anims, dom, end, T) {
      var t = a0a1(T);
      holdFade(add, anims, dom.extra, end, T, 0);
      var coins = dom.extra.querySelectorAll(".ic-coin");
      var i;
      for (i = 0; i < coins.length; i++) {
        var delay = (i * 0.012);
        var sx = 300 + (i % 7) * 70 + (i > 6 ? 25 : 0);
        var sy = -20 - (i % 5) * 16;
        var lx = sx + ((i % 3) - 1) * 28;
        var ly = 300 + (i % 5) * 16;
        add(anims, coins[i], [
          { transform: "translate(" + sx + "px," + sy + "px) rotate(0deg)", offset: 0 },
          { transform: "translate(" + sx + "px," + sy + "px) rotate(0deg)", offset: t.a0 + delay },
          { transform: "translate(" + lx + "px," + ly + "px) rotate(" + (180 + i * 40) + "deg)", offset: t.a0 + delay + 0.16 },
          { transform: "translate(" + lx + "px," + (ly - 16) + "px) rotate(" + (200 + i * 40) + "deg)", offset: t.a0 + delay + 0.2 },
          { transform: "translate(" + lx + "px," + ly + "px) rotate(" + (220 + i * 40) + "deg)", offset: t.a0 + delay + 0.24 },
          { transform: "translate(" + lx + "px," + ly + "px) rotate(" + (220 + i * 40) + "deg)", offset: 1 }
        ], { duration: end });
      }
    }
  });

  root.ImperatorCards.register("coin_master_unused", {
    banner: "Coin Master", kicker: "Game Card", sound: "coins_chest", markup: COIN_UNUSED,
    animate: function (add, anims, dom, end, T) {
      var t = a0a1(T);
      holdFade(add, anims, dom.extra, end, T, 0);
      var lid = dom.extra.querySelector(".ic-lid");
      if (lid) {
        add(anims, lid, [
          { transform: "translate(75px,56px) rotate(0deg)", offset: 0 },
          { transform: "translate(75px,56px) rotate(0deg)", offset: t.a0 },
          { transform: "translate(75px,56px) rotate(-105deg)", offset: t.a0 + 0.1 },
          { transform: "translate(75px,56px) rotate(-105deg)", offset: t.a1 - 0.06 },
          { transform: "translate(75px,56px) rotate(0deg)", offset: t.a1 },
          { transform: "translate(75px,56px) rotate(0deg)", offset: 1 }
        ], { duration: end });
      }
      var coins = dom.extra.querySelectorAll(".ic-coin");
      var i;
      for (i = 0; i < coins.length; i++) {
        var sx = 430 + (i % 4) * 24;
        var sy = 60 - Math.floor(i / 4) * 12;
        var lx = 430 + (i % 4) * 22 + (i % 2) * 4;
        var ly = 330 + Math.floor(i / 4) * 12;
        add(anims, coins[i], [
          { transform: "translate(" + sx + "px," + sy + "px) scale(0.6)", opacity: 0, offset: 0 },
          { transform: "translate(" + sx + "px," + sy + "px) scale(0.6)", opacity: 0, offset: t.a0 + 0.05 + i * 0.02 },
          { transform: "translate(" + lx + "px," + ly + "px) scale(1)", opacity: 1, offset: t.a0 + 0.16 + i * 0.02 },
          { transform: "translate(" + lx + "px," + ly + "px) scale(1)", opacity: 1, offset: t.a1 },
          { transform: "translate(" + lx + "px," + ly + "px) scale(1)", opacity: 1, offset: 1 }
        ], { duration: end });
      }
    }
  });

  root.ImperatorCards.register("bandits_on_the_road", {
    banner: "Bandits on the Road!", kicker: "Game Card", sound: "bandit_scuffle", markup: BANDITS,
    animate: function (add, anims, dom, end, T) {
      var t = a0a1(T);
      holdFade(add, anims, dom.extra, end, T, 0);
      var L = dom.extra.querySelector(".ic-bandit-l");
      var R = dom.extra.querySelector(".ic-bandit-r");
      if (L) add(anims, L, [
        { transform: "translate(-80px,430px)", offset: 0 },
        { transform: "translate(-80px,430px)", offset: t.a0 },
        { transform: "translate(180px,430px)", offset: t.a0 + 0.1 },
        { transform: "translate(180px,430px)", offset: t.a1 - 0.04 },
        { transform: "translate(-80px,430px)", offset: t.a1 + 0.04 },
        { transform: "translate(-80px,430px)", offset: 1 }
      ], { duration: end });
      if (R) add(anims, R, [
        { transform: "translate(1040px,430px)", offset: 0 },
        { transform: "translate(1040px,430px)", offset: t.a0 + 0.02 },
        { transform: "translate(780px,430px)", offset: t.a0 + 0.12 },
        { transform: "translate(780px,430px)", offset: t.a1 - 0.04 },
        { transform: "translate(1040px,430px)", offset: t.a1 + 0.04 },
        { transform: "translate(1040px,430px)", offset: 1 }
      ], { duration: end });
      var dust = dom.extra.querySelector(".ic-bandit-dust");
      if (dust) holdFade(add, anims, dust, end, T, 0);
    }
  });

  root.ImperatorCards.register("spy_in_the_tent", {
    banner: "Spy in the Tent!", kicker: "Game Card", sound: "spy_whisper", markup: SPY,
    animate: function (add, anims, dom, end, T) {
      var t = a0a1(T);
      holdFade(add, anims, dom.extra, end, T, 0);
      var top = dom.extra.querySelector(".ic-lid-top");
      var bot = dom.extra.querySelector(".ic-lid-bot");
      // lids start closed (covering the eye), open, then close
      if (top) add(anims, top, [
        { transform: "translateY(0)", offset: 0 },
        { transform: "translateY(0)", offset: t.a0 },
        { transform: "translateY(-48px)", offset: t.a0 + 0.1 },
        { transform: "translateY(-48px)", offset: t.a1 - 0.08 },
        { transform: "translateY(0)", offset: t.a1 },
        { transform: "translateY(0)", offset: 1 }
      ], { duration: end });
      if (bot) add(anims, bot, [
        { transform: "translateY(0)", offset: 0 },
        { transform: "translateY(0)", offset: t.a0 },
        { transform: "translateY(48px)", offset: t.a0 + 0.1 },
        { transform: "translateY(48px)", offset: t.a1 - 0.08 },
        { transform: "translateY(0)", offset: t.a1 },
        { transform: "translateY(0)", offset: 1 }
      ], { duration: end });
    }
  });

  root.ImperatorCards.register("elephant_panic", {
    banner: "Elephant Panic!", kicker: "Game Card", sound: "elephant_panic", markup: PANIC,
    animate: function (add, anims, dom, end, T) {
      var t = a0a1(T);
      holdFade(add, anims, dom.extra, end, T, 0.04);
      var ele = dom.extra.querySelector(".ic-panic-ele");
      if (ele) add(anims, ele, [
        { transform: "translate(980px,200px) scale(-0.95,0.95) rotate(-8deg)", offset: 0 },
        { transform: "translate(980px,200px) scale(-0.95,0.95) rotate(-8deg)", offset: t.a0 },
        { transform: "translate(700px,170px) scale(-0.95,0.95) rotate(10deg)", offset: t.a0 + 0.08 },
        { transform: "translate(420px,200px) scale(-0.95,0.95) rotate(-8deg)", offset: t.a0 + 0.16 },
        { transform: "translate(140px,180px) scale(-0.95,0.95) rotate(8deg)", offset: t.a0 + 0.24 },
        { transform: "translate(-160px,200px) scale(-0.95,0.95) rotate(-4deg)", offset: t.a1 },
        { transform: "translate(-160px,200px) scale(-0.95,0.95) rotate(-4deg)", offset: 1 }
      ], { duration: end });
      var flee = [1, 2, 3];
      flee.forEach(function (n, i) {
        var el = dom.extra.querySelector(".ic-flee-" + n);
        if (!el) return;
        add(anims, el, [
          { transform: "translate(" + (180 - i * 60) + "px," + (360 + i * 20) + "px)", offset: 0 },
          { transform: "translate(" + (180 - i * 60) + "px," + (360 + i * 20) + "px)", offset: t.a0 + 0.04 },
          { transform: "translate(" + (180 - i * 60 - 260) + "px," + (380 + i * 16) + "px)", offset: t.a1 },
          { transform: "translate(" + (180 - i * 60 - 260) + "px," + (380 + i * 16) + "px)", offset: 1 }
        ], { duration: end });
      });
    }
  });
  var KILL = [
    '<div class="ic-extra-wash" style="background:radial-gradient(ellipse at 50% 50%,rgba(160,20,10,.28),rgba(0,0,0,0) 70%)"></div>',
    '<svg viewBox="0 0 960 540" style="position:absolute;inset:0;width:100%;height:100%">',
    '  <defs>',
    '    <linearGradient id="icKillBlade" x1="0" y1="0" x2="1" y2="0">',
    '      <stop offset="0%" stop-color="#9AA0A6"/><stop offset="45%" stop-color="#E8ECF0"/><stop offset="100%" stop-color="#6A7078"/>',
    '    </linearGradient>',
    '    <linearGradient id="icKillFl" x1="0" y1="1" x2="0" y2="0">',
    '      <stop offset="0%" stop-color="#F3BF69"/><stop offset="50%" stop-color="#E05018"/><stop offset="100%" stop-color="#8A1000"/>',
    '    </linearGradient>',
    '  </defs>',
    '  <g class="ic-kill-torch">',
    '    <rect x="-8" y="40" width="16" height="150" rx="3" fill="#6B4020" stroke="#3A2410" stroke-width="1"/>',
    '    <rect x="-11" y="36" width="22" height="14" rx="2" fill="#C4922A"/>',
    '    <g class="ic-kill-flame">',
    '      <path d="M-22 40 C-16 -20 4 -50 10 -10 C22 -40 40 -8 22 40 C10 62 -10 62 -22 40Z" fill="url(#icKillFl)"/>',
    '      <path d="M-8 36 C-2 -4 10 -8 12 20 C8 44 -4 44 -8 36Z" fill="#F3E0A6" opacity="0.85"/>',
    '    </g>',
    '    <g class="ic-kill-smoke" fill="#C8C0B4">',
    '      <ellipse class="ic-sm1" cx="-6" cy="10" rx="10" ry="14"/>',
    '      <ellipse class="ic-sm2" cx="10" cy="0" rx="12" ry="16"/>',
    '      <ellipse class="ic-sm3" cx="0" cy="-10" rx="9" ry="13"/>',
    '    </g>',
    '  </g>',
    '  <g class="ic-kill-fist">',
    '    <rect x="-24" y="18" width="48" height="56" rx="8" fill="#8B1818" stroke="#5C1010" stroke-width="1"/>',
    '    <rect x="-28" y="-18" width="56" height="46" rx="14" fill="#C4A070" stroke="#6B4A28" stroke-width="1.4"/>',
    '    <circle cx="-16" cy="-18" r="10" fill="#C4A070" stroke="#6B4A28" stroke-width="1"/>',
    '    <circle cx="-2" cy="-22" r="10" fill="#D4B080" stroke="#6B4A28" stroke-width="1"/>',
    '    <circle cx="12" cy="-22" r="10" fill="#C4A070" stroke="#6B4A28" stroke-width="1"/>',
    '    <circle cx="24" cy="-16" r="9" fill="#B89268" stroke="#6B4A28" stroke-width="1"/>',
    '    <ellipse cx="-28" cy="8" rx="11" ry="9" fill="#C4A070" stroke="#6B4A28" stroke-width="1"/>',
    '  </g>',
    '  <g class="ic-kill-dagger">',
    '    <path d="M0 -20 L18 -20 L12 110 L0 148 L-12 110 L-18 -20Z" fill="url(#icKillBlade)" stroke="#5A6068" stroke-width="1.2"/>',
    '    <path d="M-2 -20 L2 -20 L0 140Z" fill="#F8FBFF" opacity="0.7"/>',
    '    <rect x="-28" y="-40" width="56" height="22" rx="3" fill="#E0B44F" stroke="#8A6418" stroke-width="1.5"/>',
    '    <rect x="-8" y="-78" width="16" height="40" rx="3" fill="#5A3414" stroke="#3A2410"/>',
    '    <circle cx="0" cy="-78" r="9" fill="#E0B44F" stroke="#8A6418" stroke-width="1.2"/>',
    '  </g>',
    '</svg>',
  ].join("");

  var PRESTIGE = [
    '<div class="ic-extra-wash" style="background:radial-gradient(ellipse at 50% 40%,rgba(224,180,79,.35),rgba(0,0,0,0) 68%)"></div>',
    '<svg viewBox="0 0 960 540" style="position:absolute;inset:0;width:100%;height:100%">',
    '  <defs>',
    '    <linearGradient id="icPresGold" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#F8F0C8"/><stop offset="45%" stop-color="#E0B44F"/><stop offset="100%" stop-color="#8A6418"/>',
    '    </linearGradient>',
    '  </defs>',
    '  <g class="ic-pres-wreath" transform="translate(480,250)">',
    '    <path d="M-20 90 C-80 60 -110 -10 -90 -80" fill="none" stroke="#C4922A" stroke-width="5" stroke-linecap="round"/>',
    '    <path d="M20 90 C80 60 110 -10 90 -80" fill="none" stroke="#C4922A" stroke-width="5" stroke-linecap="round"/>',
    '    <path d="M-20 90 C-80 60 -110 -10 -90 -80" fill="none" stroke="#F3E0A6" stroke-width="1.6" opacity="0.5"/>',
    '    <path d="M20 90 C80 60 110 -10 90 -80" fill="none" stroke="#F3E0A6" stroke-width="1.6" opacity="0.5"/>',
    '    <g>',
    '        <path d="M0 0 C6 -8 16 -5 22 0 C16 5 6 8 0 0Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="0.7" transform="translate(-28,82) rotate(-115)"/>',
    '        <path d="M0 0 C6 -8 16 -5 22 0 C16 5 6 8 0 0Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="0.7" transform="translate(-46,64) rotate(-125)"/>',
    '        <path d="M0 0 C6 -8 16 -5 22 0 C16 5 6 8 0 0Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="0.7" transform="translate(-64,42) rotate(-135)"/>',
    '        <path d="M0 0 C6 -8 16 -5 22 0 C16 5 6 8 0 0Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="0.7" transform="translate(-80,16) rotate(-150)"/>',
    '        <path d="M0 0 C6 -8 16 -5 22 0 C16 5 6 8 0 0Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="0.7" transform="translate(-92,-10) rotate(-165)"/>',
    '        <path d="M0 0 C6 -8 16 -5 22 0 C16 5 6 8 0 0Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="0.7" transform="translate(-98,-38) rotate(-175)"/>',
    '        <path d="M0 0 C6 -8 16 -5 22 0 C16 5 6 8 0 0Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="0.7" transform="translate(-94,-64) rotate(170)"/>',
    '        <path d="M0 0 C6 -8 16 -5 22 0 C16 5 6 8 0 0Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="0.7" transform="translate(-82,-86) rotate(155)"/>',
    '        <path d="M0 0 C6 -8 16 -5 22 0 C16 5 6 8 0 0Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="0.7" transform="translate(-28,82) rotate(115)"/>',
    '        <path d="M0 0 C6 -8 16 -5 22 0 C16 5 6 8 0 0Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="0.7" transform="translate(46,64) rotate(125)"/>',
    '        <path d="M0 0 C6 -8 16 -5 22 0 C16 5 6 8 0 0Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="0.7" transform="translate(64,42) rotate(135)"/>',
    '        <path d="M0 0 C6 -8 16 -5 22 0 C16 5 6 8 0 0Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="0.7" transform="translate(80,16) rotate(150)"/>',
    '        <path d="M0 0 C6 -8 16 -5 22 0 C16 5 6 8 0 0Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="0.7" transform="translate(92,-10) rotate(165)"/>',
    '        <path d="M0 0 C6 -8 16 -5 22 0 C16 5 6 8 0 0Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="0.7" transform="translate(98,-38) rotate(175)"/>',
    '        <path d="M0 0 C6 -8 16 -5 22 0 C16 5 6 8 0 0Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="0.7" transform="translate(94,-64) rotate(-170)"/>',
    '        <path d="M0 0 C6 -8 16 -5 22 0 C16 5 6 8 0 0Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="0.7" transform="translate(82,-86) rotate(-155)"/>',
    '    </g>',
    '  </g>',
    '  <g class="ic-pres-star">',
    '    <ellipse cx="0" cy="0" rx="48" ry="48" fill="#F3E0A6" opacity="0.45"/>',
    '    <ellipse cx="0" cy="0" rx="28" ry="28" fill="#E0B44F" opacity="0.5"/>',
    '    <path d="M0 -34 L8 -8 L34 -8 L14 8 L22 34 L0 16 L-22 34 L-14 8 L-34 -8 L-8 -8Z" fill="url(#icPresGold)" stroke="#8A6418" stroke-width="1.5"/>',
    '  </g>',
    '</svg>',
  ].join("");

  var BATTLE = [
    '<svg viewBox="0 0 960 540" style="position:absolute;inset:0;width:100%;height:100%">',
    '  <defs>',
    '    <linearGradient id="icBattGold" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#F3E0A6"/><stop offset="50%" stop-color="#E0B44F"/><stop offset="100%" stop-color="#8A6418"/>',
    '    </linearGradient>',
    '    <linearGradient id="icBattRed" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#C42A22"/><stop offset="100%" stop-color="#6B1010"/>',
    '    </linearGradient>',
    '  </defs>',
    '  <g class="ic-batt-std">',
    '    <g class="ic-batt-dust" fill="#C4A15A" opacity="0">',
    '      <circle cx="0" cy="210" r="16"/><circle cx="-24" cy="218" r="10"/><circle cx="22" cy="216" r="11"/>',
    '    </g>',
    '    <rect x="-6" y="-200" width="12" height="410" rx="2" fill="#6B4020" stroke="#3A2410" stroke-width="1"/>',
    '    <rect x="-4" y="-200" width="4" height="410" fill="#C48A48" opacity="0.35"/>',
    '    <rect x="-48" y="-168" width="96" height="8" rx="1" fill="#E0B44F" stroke="#8A6418"/>',
    '        <g class="ic-batt-eagle" transform="translate(0,-180) scale(1.45)" fill="url(#icBattGold)" stroke="#6b4a12" stroke-width="0.7" stroke-linejoin="round" stroke-linecap="round">',
    '          <path d="M-8 2 C-18 -8 -28 -28 -36 -48 C-48 -44 -70 -28 -86 -8 C-72 -18 -58 -22 -46 -18 C-56 -8 -68 6 -78 18 C-58 4 -36 2 -14 10 Z"/>',
    '          <path d="M8 2 C18 -8 28 -28 36 -48 C48 -44 70 -28 86 -8 C72 -18 58 -22 46 -18 C56 -8 68 6 78 18 C58 4 36 2 14 10 Z"/>',
    '          <g fill="none" stroke="#6b4a12" stroke-width="0.9" opacity="0.75">',
    '            <path d="M-40 -28 C-54 -22 -68 -8 -80 4"/>',
    '            <path d="M-32 -18 C-48 -10 -62 4 -72 14"/>',
    '            <path d="M40 -28 C54 -22 68 -8 80 4"/>',
    '            <path d="M32 -18 C48 -10 62 4 72 14"/>',
    '          </g>',
    '          <path d="M-9 28 C-14 46 -10 62 0 56 C4 54 4 54 0 48 C-4 54 4 54 0 56 C10 62 14 46 9 28 Z"/>',
    '          <ellipse cx="0" cy="12" rx="15" ry="24"/>',
    '          <path d="M-9 -2 C-6 8 6 8 9 -2 C4 0 -4 0 -9 -2Z" fill="#f3e0a6" opacity="0.35" stroke="none"/>',
    '          <path d="M-2 -14 C-6 -30 8 -40 18 -32 C20 -30 18 -26 14 -26 C10 -26 6 -20 4 -14 Z"/>',
    '          <path d="M16 -32 C22 -34 30 -28 32 -24 C24 -26 20 -26 16 -28 Z" fill="#f3e0a6"/>',
    '          <circle cx="8" cy="-28" r="1.5" fill="#2a0a08" stroke="none"/>',
    '          <path d="M-6 32 L-12 48 L-6 44 L-4 50 L-2 44 L4 50 L2 42 L8 48 L4 32"/>',
    '        </g>',
    '    <g class="ic-batt-banner">',
    '      <path d="M6 -156 L70 -150 L66 -70 L6 -80Z" fill="url(#icBattRed)" stroke="#5C1010" stroke-width="1"/>',
    '      <path d="M10 -148 L64 -144" stroke="#E0B44F" stroke-width="2"/>',
    '      <path d="M14 -128 L48 -124 L44 -112 L16 -116Z" fill="#E0B44F"/>',
    '    </g>',
    '  </g>',
    '  <g class="ic-batt-rings" fill="none" stroke="#E0B44F" stroke-width="3">',
    '    <g class="ic-batt-r1"><ellipse cx="0" cy="0" rx="50" ry="34"/></g>',
    '    <g class="ic-batt-r2"><ellipse cx="0" cy="0" rx="50" ry="34"/></g>',
    '  </g>',
    '</svg>',
  ].join("");

  var BRIBE = [
    '<svg viewBox="0 0 960 540" style="position:absolute;inset:0;width:100%;height:100%">',
    '  <defs>',
    '    <linearGradient id="icBribeGold" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#F3E0A6"/><stop offset="50%" stop-color="#E0B44F"/><stop offset="100%" stop-color="#A67820"/>',
    '    </linearGradient>',
    '  </defs>',
    '  <g class="ic-bribe-pouch">',
    '    <path d="M-28 8 C-40 8 -48 28 -44 52 C-40 78 -20 86 0 86 C20 86 40 78 44 52 C48 28 40 8 28 8Z" fill="#6B4020" stroke="#3A2410" stroke-width="1.5"/>',
    '    <path d="M-20 20 C-10 40 10 40 20 20" fill="none" stroke="#3A2410" stroke-width="1.2" opacity="0.4"/>',
    '    <path d="M-16 8 C-20 -16 20 -16 16 8" fill="none" stroke="#C4922A" stroke-width="3.5" stroke-linecap="round"/>',
    '    <path d="M-8 -4 C-2 -18 8 -18 8 -4" fill="#C4922A"/>',
    '    <circle cx="0" cy="48" r="14" fill="url(#icBribeGold)" stroke="#8A6418" stroke-width="1.2"/>',
    '    <path d="M0 40 V56 M-6 46 H6" stroke="#8A6418" stroke-width="2" stroke-linecap="round"/>',
    '  </g>',
    '  <g class="ic-bribe-hands">',
    '    <g class="ic-hand-l" fill="#C4A070" stroke="#6B4A28" stroke-width="1.4">',
    '      <path d="M-90 20 L-30 8 C-8 4 8 16 4 32 L-20 48 L-90 40Z"/>',
    '      <path d="M4 20 C18 8 40 16 36 30 C28 22 16 24 8 32Z"/>',
    '      <path d="M0 32 C16 28 28 40 18 48 C8 42 0 42 -4 40Z"/>',
    '    </g>',
    '    <g class="ic-hand-r" fill="#B89268" stroke="#6B4A28" stroke-width="1.4">',
    '      <path d="M90 16 L30 6 C10 2 -8 16 -2 32 L20 48 L90 36Z"/>',
    '      <path d="M-2 18 C-16 6 -36 16 -32 30 C-22 22 -10 24 -2 32Z"/>',
    '    </g>',
    '  </g>',
    '  <g class="ic-bribe-banner">',
    '    <rect x="-4" y="-130" width="8" height="200" rx="1" fill="#6B4020"/>',
    '    <g class="ic-banner-from">',
    '      <path d="M4 -120 L86 -112 L78 -20 L4 -32Z" fill="#2A5A6A" stroke="#1A3A44" stroke-width="1.5"/>',
    '      <path d="M16 -96 L70 -90 L66 -78 L18 -84Z" fill="#D8C49A"/>',
    '    </g>',
    '    <g class="ic-banner-to">',
    '      <path d="M4 -120 L86 -112 L78 -20 L4 -32Z" fill="#8B1818" stroke="#5C1010" stroke-width="1.5"/>',
    '      <path d="M16 -96 L70 -90 L66 -78 L18 -84Z" fill="#E0B44F"/>',
    '    </g>',
    '  </g>',
    '</svg>',
  ].join("");

  var BEE = [
    '<svg viewBox="0 0 960 540" style="position:absolute;inset:0;width:100%;height:100%">',
    '  <defs>',
    '    <linearGradient id="icBeeGold" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#F8E080"/><stop offset="60%" stop-color="#E0B44F"/><stop offset="100%" stop-color="#A67820"/>',
    '    </linearGradient>',
    '  </defs>',
    '  <g class="ic-bee-arrow" fill="none" stroke="#E0B44F" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">',
    '    <path d="M300 320 C420 200 560 200 700 260"/>',
    '    <path d="M666 230 L716 266 L656 286" fill="#E0B44F" stroke="#8A6418" stroke-width="1.5"/>',
    '    <path d="M300 320 C420 200 560 200 700 260" stroke="#F3E0A6" stroke-width="3" opacity="0.6"/>',
    '  </g>',
    '  <g class="ic-bee">',
    '    <g class="ic-bee-wing ic-bee-wing-l" fill="#F4F0E4" stroke="#C4B8A4" stroke-width="1" opacity="0.85">',
    '      <ellipse cx="-6" cy="-22" rx="16" ry="22" transform="rotate(-20 -6 -22)"/>',
    '    </g>',
    '    <g class="ic-bee-wing ic-bee-wing-r" fill="#F4F0E4" stroke="#C4B8A4" stroke-width="1" opacity="0.85">',
    '      <ellipse cx="14" cy="-20" rx="14" ry="20" transform="rotate(18 14 -20)"/>',
    '    </g>',
    '    <ellipse cx="2" cy="4" rx="22" ry="16" fill="url(#icBeeGold)" stroke="#6B4A10" stroke-width="1"/>',
    '    <g fill="#1A140C">',
    '      <path d="M-8 -10 L-8 14 L-2 14 L-2 -10Z"/>',
    '      <path d="M4 -12 L4 14 L10 14 L10 -12Z"/>',
    '      <path d="M14 -6 L14 10 L20 8 L18 -4Z"/>',
    '    </g>',
    '    <circle cx="20" cy="-2" r="10" fill="#F3E0A6" stroke="#6B4A10" stroke-width="1"/>',
    '    <circle cx="24" cy="-4" r="2.4" fill="#1A140C"/>',
    '    <circle cx="18" cy="-4" r="2.4" fill="#1A140C"/>',
    '    <path d="M26 -10 L32 -20 M16 -12 L12 -22" stroke="#1A140C" stroke-width="1.6" stroke-linecap="round"/>',
    '    <circle cx="32" cy="-20" r="1.6" fill="#1A140C"/>',
    '    <circle cx="12" cy="-22" r="1.6" fill="#1A140C"/>',
    '    <path d="M-20 4 L-30 4" stroke="#1A140C" stroke-width="2" stroke-linecap="round"/>',
    '  </g>',
    '</svg>',
  ].join("");

  var GARR = [
    '<svg viewBox="0 0 960 540" style="position:absolute;inset:0;width:100%;height:100%">',
    '  <defs>',
    '    <linearGradient id="icGarrStone" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#C4B8A4"/><stop offset="45%" stop-color="#8A7A68"/><stop offset="100%" stop-color="#5A5044"/>',
    '    </linearGradient>',
    '    <linearGradient id="icGarrGold" x1="0" y1="0" x2="0" y2="1">',
    '      <stop offset="0%" stop-color="#F3E0A6"/><stop offset="55%" stop-color="#E0B44F"/><stop offset="100%" stop-color="#8A6418"/>',
    '    </linearGradient>',
    '    <linearGradient id="icGarrRed" x1="0" y1="0" x2="1" y2="1">',
    '      <stop offset="0%" stop-color="#C42A22"/><stop offset="100%" stop-color="#6B1010"/>',
    '    </linearGradient>',
    '  </defs>',
    '  <g class="ic-garr-wall">',
    '    <g class="ic-garr-left">',
    '      <path d="M40 540 L40 260 L260 260 L260 540Z" fill="url(#icGarrStone)" stroke="#4A4036" stroke-width="2"/>',
    '      <g fill="#6A5C4C">',
    '        <rect x="40" y="300" width="90" height="28"/><rect x="150" y="300" width="110" height="28"/>',
    '        <rect x="40" y="360" width="70" height="28"/><rect x="120" y="360" width="140" height="28"/>',
    '        <rect x="40" y="420" width="120" height="28"/><rect x="170" y="420" width="90" height="28"/>',
    '      </g>',
    '      <g fill="url(#icGarrStone)" stroke="#4A4036" stroke-width="1.5">',
    '        <rect x="40" y="230" width="40" height="30"/><rect x="100" y="230" width="40" height="30"/>',
    '        <rect x="160" y="230" width="40" height="30"/><rect x="220" y="230" width="40" height="30"/>',
    '      </g>',
    '    </g>',
    '    <g class="ic-garr-tower">',
    '      <path d="M700 540 L700 200 L900 200 L900 540Z" fill="url(#icGarrStone)" stroke="#4A4036" stroke-width="2"/>',
    '      <rect x="730" y="260" width="50" height="70" fill="#1A140C" opacity="0.55"/>',
    '      <rect x="820" y="260" width="50" height="70" fill="#1A140C" opacity="0.55"/>',
    '      <path d="M730 260 L780 260 L780 290 L730 330Z" fill="#D8CCB8" opacity="0.15"/>',
    '      <g fill="url(#icGarrStone)" stroke="#4A4036" stroke-width="1.5">',
    '        <rect x="700" y="166" width="44" height="34"/><rect x="756" y="166" width="44" height="34"/>',
    '        <rect x="812" y="166" width="44" height="34"/><rect x="868" y="166" width="32" height="34"/>',
    '      </g>',
    '      <rect x="788" y="80" width="8" height="90" fill="#6B4020"/>',
    '      <path d="M796 88 L860 80 L854 130 L796 136Z" fill="#8B1818" stroke="#5C1010"/>',
    '    </g>',
    '  </g>',
    '  <g class="ic-garr-shield">',
    '    <path d="M0 -90 C48 -90 70 -40 70 20 C70 70 30 110 0 130 C-30 110 -70 70 -70 20 C-70 -40 -48 -90 0 -90Z" fill="url(#icGarrRed)" stroke="url(#icGarrGold)" stroke-width="7"/>',
    '    <path d="M0 -78 C40 -78 56 -36 56 16 C56 58 24 94 0 110" fill="none" stroke="#F3E0A6" stroke-width="2" opacity="0.4"/>',
    '    <circle r="18" fill="url(#icGarrGold)" stroke="#8A6418" stroke-width="1.5"/>',
    '    <circle r="8" fill="#F3E0A6"/>',
    '    <path d="M0 -50 L0 70 M-28 -10 H28" stroke="#E0B44F" stroke-width="3.5" stroke-linecap="round"/>',
    '  </g>',
    '</svg>',
  ].join("");


  root.ImperatorCards.register("kill_revolt_leader", {
    banner: "Kill Revolt Leader!", kicker: "Game Card", sound: "kill_strike", markup: KILL,
    animate: function (add, anims, dom, end, T) {
      var t = a0a1(T);
      holdFade(add, anims, dom.extra, end, T, 0);
      var torch = dom.extra.querySelector(".ic-kill-torch");
      if (torch) add(anims, torch, [
        { transform: "translate(250px,200px)", offset: 0 },
        { transform: "translate(250px,200px)", offset: 1 }
      ], { duration: end });
      var flame = dom.extra.querySelector(".ic-kill-flame");
      if (flame) add(anims, flame, [
        { transform: "scale(1)", opacity: 1, offset: 0 },
        { transform: "scale(1)", opacity: 1, offset: t.a0 + 0.08 },
        { transform: "scale(0.2, 0.05)", opacity: 0, offset: t.a0 + 0.14 },
        { transform: "scale(0.2, 0.05)", opacity: 0, offset: 1 }
      ], { duration: end });
      var smoke = dom.extra.querySelector(".ic-kill-smoke");
      if (smoke) add(anims, smoke, [
        { transform: "translate(0,0) scale(0.4)", opacity: 0, offset: 0 },
        { transform: "translate(0,0) scale(0.4)", opacity: 0, offset: t.a0 + 0.1 },
        { transform: "translate(0,-40px) scale(1)", opacity: 0.7, offset: t.a0 + 0.2 },
        { transform: "translate(0,-90px) scale(1.4)", opacity: 0, offset: t.a1 },
        { transform: "translate(0,-90px) scale(1.4)", opacity: 0, offset: 1 }
      ], { duration: end });
      var fist = dom.extra.querySelector(".ic-kill-fist");
      if (fist) add(anims, fist, [
        { transform: "translate(620px,40px) rotate(-20deg)", offset: 0 },
        { transform: "translate(620px,40px) rotate(-20deg)", offset: t.a0 },
        { transform: "translate(620px,210px) rotate(8deg)", offset: t.a0 + 0.1 },
        { transform: "translate(620px,200px) rotate(4deg)", offset: t.a0 + 0.14 },
        { transform: "translate(620px,200px) rotate(4deg)", offset: t.a1 - 0.04 },
        { transform: "translate(620px,40px) rotate(-20deg)", opacity: 0, offset: t.a1 },
        { transform: "translate(620px,40px)", opacity: 0, offset: 1 }
      ], { duration: end });
      var dag = dom.extra.querySelector(".ic-kill-dagger");
      if (dag) add(anims, dag, [
        { transform: "translate(520px,-40px) rotate(-30deg)", offset: 0 },
        { transform: "translate(520px,-40px) rotate(-30deg)", offset: t.a0 },
        { transform: "translate(560px,150px) rotate(18deg)", offset: t.a0 + 0.1 },
        { transform: "translate(560px,142px) rotate(16deg)", offset: t.a0 + 0.14 },
        { transform: "translate(560px,142px) rotate(16deg)", offset: t.a1 - 0.04 },
        { transform: "translate(560px,-40px) rotate(-20deg)", opacity: 0, offset: t.a1 },
        { transform: "translate(560px,-40px)", opacity: 0, offset: 1 }
      ], { duration: end });
    }
  });

  root.ImperatorCards.register("prestige", {
    banner: "Prestige!", kicker: "Game Card", sound: "prestige_chime", markup: PRESTIGE,
    animate: function (add, anims, dom, end, T) {
      var t = a0a1(T);
      holdFade(add, anims, dom.extra, end, T, 0);
      var wreath = dom.extra.querySelector(".ic-pres-wreath");
      if (wreath) add(anims, wreath, [
        { transform: "translate(480px,250px) scale(0.6)", offset: 0 },
        { transform: "translate(480px,250px) scale(0.6)", offset: t.a0 },
        { transform: "translate(480px,250px) scale(1.05)", offset: t.a0 + 0.1 },
        { transform: "translate(480px,250px) scale(1)", offset: t.a0 + 0.14 },
        { transform: "translate(480px,250px) scale(1)", offset: 1 }
      ], { duration: end });
      var star = dom.extra.querySelector(".ic-pres-star");
      if (star) add(anims, star, [
        { transform: "translate(480px,340px) scale(0.4)", opacity: 0, offset: 0 },
        { transform: "translate(480px,340px) scale(0.4)", opacity: 0, offset: t.a0 + 0.04 },
        { transform: "translate(480px,160px) scale(1.1)", opacity: 1, offset: t.a0 + 0.18 },
        { transform: "translate(480px,150px) scale(1)", opacity: 1, offset: t.a1 - 0.06 },
        { transform: "translate(480px,130px) scale(0.8)", opacity: 0, offset: t.a1 },
        { transform: "translate(480px,130px)", opacity: 0, offset: 1 }
      ], { duration: end });
    }
  });

  root.ImperatorCards.register("battlefield_imperator", {
    banner: "Battlefield Imperator!", kicker: "Game Card", sound: "standard_plant", markup: BATTLE,
    animate: function (add, anims, dom, end, T) {
      var t = a0a1(T);
      holdFade(add, anims, dom.extra, end, T, 0);
      var std = dom.extra.querySelector(".ic-batt-std");
      if (std) add(anims, std, [
        { transform: "translate(200px,-80px)", offset: 0 },
        { transform: "translate(200px,-80px)", offset: t.a0 },
        { transform: "translate(200px,320px)", offset: t.a0 + 0.1 },
        { transform: "translate(200px,308px)", offset: t.a0 + 0.14 },
        { transform: "translate(200px,308px)", offset: 1 }
      ], { duration: end });
      var dust = dom.extra.querySelector(".ic-batt-dust");
      if (dust) add(anims, dust, [
        { opacity: 0, transform: "scale(0.4)", offset: 0 },
        { opacity: 0, transform: "scale(0.4)", offset: t.a0 + 0.1 },
        { opacity: 0.85, transform: "scale(1.1)", offset: t.a0 + 0.16 },
        { opacity: 0, transform: "scale(1.5)", offset: t.a0 + 0.32 },
        { opacity: 0, offset: 1 }
      ], { duration: end });
      var ban = dom.extra.querySelector(".ic-batt-banner");
      if (ban) add(anims, ban, [
        { transform: "scaleX(0)", offset: 0 },
        { transform: "scaleX(0)", offset: t.a0 + 0.12 },
        { transform: "scaleX(1)", offset: t.a0 + 0.2 },
        { transform: "scaleX(1)", offset: 1 }
      ], { duration: end });
      [1, 2].forEach(function (n, i) {
        var el = dom.extra.querySelector(".ic-batt-r" + n);
        if (!el) return;
        var d = i * 0.06;
        add(anims, el, [
          { transform: "translate(620px,200px) scale(0.4)", opacity: 0, offset: 0 },
          { transform: "translate(620px,200px) scale(0.4)", opacity: 0, offset: t.a0 + 0.12 + d },
          { transform: "translate(620px,200px) scale(1.2)", opacity: 0.85, offset: t.a0 + 0.18 + d },
          { transform: "translate(620px,200px) scale(2.6)", opacity: 0, offset: t.a0 + 0.36 + d },
          { transform: "translate(620px,200px) scale(2.6)", opacity: 0, offset: 1 }
        ], { duration: end });
      });
    }
  });

  root.ImperatorCards.register("bribe_the_ally", {
    banner: "Bribe the Ally!", kicker: "Game Card", sound: "bribe_pouch", markup: BRIBE,
    animate: function (add, anims, dom, end, T) {
      var t = a0a1(T);
      holdFade(add, anims, dom.extra, end, T, 0);
      var pouch = dom.extra.querySelector(".ic-bribe-pouch");
      if (pouch) add(anims, pouch, [
        { transform: "translate(160px,340px) rotate(-12deg)", offset: 0 },
        { transform: "translate(160px,340px) rotate(-12deg)", offset: t.a0 },
        { transform: "translate(400px,340px) rotate(8deg)", offset: t.a0 + 0.12 },
        { transform: "translate(400px,340px) rotate(0deg)", offset: t.a0 + 0.16 },
        { transform: "translate(400px,340px) rotate(0deg)", offset: 1 }
      ], { duration: end });
      var hands = dom.extra.querySelector(".ic-bribe-hands");
      if (hands) add(anims, hands, [
        { transform: "translate(480px,300px) scale(0.7)", opacity: 0, offset: 0 },
        { transform: "translate(480px,300px) scale(0.7)", opacity: 0, offset: t.a0 + 0.1 },
        { transform: "translate(480px,300px) scale(1)", opacity: 1, offset: t.a0 + 0.18 },
        { transform: "translate(480px,300px) scale(1)", opacity: 1, offset: 1 }
      ], { duration: end });
      var banner = dom.extra.querySelector(".ic-bribe-banner");
      if (banner) add(anims, banner, [
        { transform: "translate(700px,300px)", offset: 0 },
        { transform: "translate(700px,300px)", offset: 1 }
      ], { duration: end });
      var from = dom.extra.querySelector(".ic-banner-from");
      var to = dom.extra.querySelector(".ic-banner-to");
      if (from) add(anims, from, [
        { opacity: 1, offset: 0 },
        { opacity: 1, offset: t.a0 + 0.1 },
        { opacity: 0, offset: t.a0 + 0.16 },
        { opacity: 0, offset: 1 }
      ], { duration: end });
      if (to) add(anims, to, [
        { opacity: 0, offset: 0 },
        { opacity: 0, offset: t.a0 + 0.1 },
        { opacity: 1, offset: t.a0 + 0.16 },
        { opacity: 1, offset: 1 }
      ], { duration: end });
    }
  });

  root.ImperatorCards.register("busy_little_bee", {
    banner: "Busy Little Bee!", kicker: "Game Card", sound: "bee_buzz", markup: BEE,
    animate: function (add, anims, dom, end, T) {
      var t = a0a1(T);
      holdFade(add, anims, dom.extra, end, T, 0.02);
      var arrow = dom.extra.querySelector(".ic-bee-arrow");
      if (arrow) add(anims, arrow, [
        { opacity: 0, offset: 0 },
        { opacity: 0, offset: t.a0 + 0.1 },
        { opacity: 1, offset: t.a0 + 0.16 },
        { opacity: 1, offset: t.a1 - 0.04 },
        { opacity: 0, offset: t.a1 },
        { opacity: 0, offset: 1 }
      ], { duration: end });
      var bee = dom.extra.querySelector(".ic-bee");
      if (bee) add(anims, bee, [
        { transform: "translate(200px,400px) rotate(-10deg)", offset: 0 },
        { transform: "translate(200px,400px) rotate(-10deg)", offset: t.a0 },
        { transform: "translate(340px,210px) rotate(16deg)", offset: t.a0 + 0.08 },
        { transform: "translate(500px,330px) rotate(-14deg)", offset: t.a0 + 0.16 },
        { transform: "translate(640px,180px) rotate(12deg)", offset: t.a0 + 0.24 },
        { transform: "translate(800px,270px) rotate(-6deg)", offset: t.a1 },
        { transform: "translate(800px,270px) rotate(-6deg)", offset: 1 }
      ], { duration: end });
      ["ic-bee-wing-l", "ic-bee-wing-r"].forEach(function (cls, i) {
        var w = dom.extra.querySelector("." + cls);
        if (!w) return;
        add(anims, w, [
          { transform: "scaleY(1)", offset: 0 },
          { transform: "scaleY(0.35)", offset: 0.08 + i * 0.02 },
          { transform: "scaleY(1)", offset: 0.16 + i * 0.02 },
          { transform: "scaleY(0.35)", offset: 0.24 + i * 0.02 },
          { transform: "scaleY(1)", offset: 0.32 + i * 0.02 },
          { transform: "scaleY(0.35)", offset: 0.48 + i * 0.02 },
          { transform: "scaleY(1)", offset: 0.64 + i * 0.02 },
          { transform: "scaleY(0.35)", offset: 0.8 + i * 0.02 },
          { transform: "scaleY(1)", offset: 1 }
        ], { duration: end });
      });
    }
  });

  root.ImperatorCards.register("garrison_requirement", {
    banner: "Garrison Requirement", kicker: "Game Card", sound: "stone_rise", markup: GARR,
    animate: function (add, anims, dom, end, T) {
      var t = a0a1(T);
      holdFade(add, anims, dom.extra, end, T, 0);
      var wall = dom.extra.querySelector(".ic-garr-wall");
      if (wall) add(anims, wall, [
        { transform: "translate(0, 280px)", offset: 0 },
        { transform: "translate(0, 280px)", offset: t.a0 },
        { transform: "translate(0, 0)", offset: t.a0 + 0.14 },
        { transform: "translate(0, 0)", offset: 1 }
      ], { duration: end });
      var sh = dom.extra.querySelector(".ic-garr-shield");
      if (sh) add(anims, sh, [
        { transform: "translate(480px, -40px) rotate(-12deg)", opacity: 0, offset: 0 },
        { transform: "translate(480px, -40px) rotate(-12deg)", opacity: 0, offset: t.a0 + 0.08 },
        { transform: "translate(480px, 360px) rotate(6deg)", opacity: 1, offset: t.a0 + 0.2 },
        { transform: "translate(480px, 348px) rotate(0deg)", opacity: 1, offset: t.a0 + 0.24 },
        { transform: "translate(480px, 348px) rotate(0deg)", opacity: 1, offset: 1 }
      ], { duration: end });
    }
  });
})(typeof window !== "undefined" ? window : this);
