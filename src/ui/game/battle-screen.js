// v32.20 (CDER-13): the alternate battle screen — "Use animations" = Yes only.
// PRESENTATION ONLY. It is a second, independent view of the battle the engine is already playing: it never rolls a die, never
// decides a casualty and never touches the engine, the controller, the net layer or a save. The page feeds it what the engine
// reported (the troop counts, the battle cards, each resolved round's FINAL dice and real losses) and it plays those through
// Cardista's battle.js (ImperatorBattle: live mode, playRound). The classic popup (openBattlePop & co. in app.js) is untouched and
// is what runs when the option is No, at instant speed, in a hidden tab, or when battle.js has not loaded. v32.24: a Senate-decree (Carthage) battle uses this screen too, under the same rules.
// Every public call resolves — on the end of the round, on a skip / fast-forward, on a hard timeout — so an AI turn, an online
// guest or the host can never stall behind it.

import { diceLogRowHtml, dieStates } from './model.js';

export const BATTLE_FILE = 'battle/battle.js';
export const BATTLE_SOUNDS = 'battle/sounds/';
export const FONT_FILE = 'battle/fonts/Cinzel-VariableFont_wght.ttf';
/** One live round is ~2.3 s (+1.3 s result, +2.4 s intro the first time); anything past this is cut off. */
export const ROUND_MAX_MS = 9000;
/** An auto-battle / an AI's battle resolves many rounds in one batch: after this many in a batch the rest fast-forward. */
export const BATCH_FULL_ROUNDS = 2;

/** v32.21: the screen plays at slow, normal and fast. battle.js has no speed setting, so the screen scales the component's clock:
 *  slow and normal play at 1x, faster speeds play up to MAX_TIME_SCALE x (fast = 0.35 -> 2.2x: a 2.3 s round takes about 1 s, the 2.4 s intro about 1.1 s).
 *  Only the pace changes: the same frames, dice and sounds, in the same order, with the same final state. */
export const MAX_TIME_SCALE = 2.2;
export const timeScale = speed => { const s = Number(speed); return Number.isFinite(s) && s > 0 ? Math.min(MAX_TIME_SCALE, Math.max(1, 1 / s)) : 1; };

/** Run the component's play clock `scale()` times faster. This is ImperatorBattle's own _playSpan with one change (the elapsed time is
 *  multiplied); if a future battle.js no longer has these members nothing is replaced and the round simply plays at 1x. */
export function scaleClock(inst, scale, win = window) {
  if (!inst || ['_playSpan', 'render', '_cues', 'stop', '_result'].some(k => typeof inst[k] !== 'function')) return false;
  const raf = win.requestAnimationFrame?.bind(win), now = () => (win.performance ?? performance).now();
  if (!raf) return false;
  inst._playSpan = function (from, to) {
    const self = this;
    this.stop(); this._playing = true; this._lastT = from - 1;
    this.render(from);
    const t0 = now() - from / Math.max(1, Number(scale()) || 1);
    return new Promise(resolve => {
      const tick = ts => {
        if (!self._playing) { resolve(self._result()); return; }
        const k = Math.max(1, Number(scale()) || 1);
        const t = (ts - t0) * k;
        self._cues(self._lastT, t); self._lastT = t;
        self.render(Math.min(t, to));
        if (t >= to) { self._playing = false; self.render(to); resolve(self._result()); return; }
        self._raf = raf(tick);
      };
      self._raf = raf(tick);
    });
  };
  return true;
}

/** What the engine resolved in one round, in the shape ImperatorBattle.playRound takes: the final (paired) dice and the REAL losses. */
export function roundSpec(p) {
  return {
    attackerDice: [...(p.attackerFinal ?? [])], defenderDice: [...(p.defenderFinal ?? [])],
    attackerLosses: Math.max(0, p.attackerLoss | 0), defenderLosses: Math.max(0, p.defenderLoss | 0),
  };
}
/** The troop counts a resolved round started from (its end counts plus its losses). */
export function roundStart(p) { return { a: (p.attackerTroopsAfter | 0) + (p.attackerLoss | 0), d: (p.defenderTroopsAfter | 0) + (p.defenderLoss | 0) }; }
/** How the component counts a run of rounds from a starting force: each side loses its real losses, never below 0. Mirrors what the
 *  engine reports as `...TroopsAfter`, which the tests check round by round. */
export function trackRemaining(start, rounds) {
  let a = Math.max(0, start.a | 0), d = Math.max(0, start.d | 0);
  const out = [];
  for (const r of rounds) { const s = roundSpec(r); a = Math.max(0, a - Math.min(s.attackerLosses, a)); d = Math.max(0, d - Math.min(s.defenderLosses, d)); out.push({ a, d }); }
  return out;
}
/** v32.44: the victory cheer plays the very file the Moral Boost! card plays (scenes/moral_boost.js: sound 'cheer_imperator_c'), from the card-play sound folder. */
export const CHEER_SOUND = 'card_play/sounds/cheer_imperator_c';
/** The side that clearly won, from the component's remaining troops: exactly one side is wiped out. Both gone (mutual loss) or both alive (a retreat, a battle still on) = no clear winner. */
export function clearWinner(remain) {
  const a = Number(remain?.a), d = Number(remain?.d);
  if (!Number.isFinite(a) || !Number.isFinite(d)) return null;
  if (a <= 0 && d > 0) return 'defender';
  if (d <= 0 && a > 0) return 'attacker';
  return null;
}
/** v32.44: the name on the winner's banner. A general leads the winning side -> the general's name (e.g. "Scipio"); a neutral winner (native province,
 *  or Carthage in a Senate decree battle) has no general -> the province's name; any other winner with no general (a player, the Senate legions) keeps its own side name.
 *  `att` / `def` = { general, name, neutral }. Returns null when there is no clear winner (the banner then keeps its old text). */
export function victorBannerName({ winner, att, def, province } = {}) {
  if (winner !== 'attacker' && winner !== 'defender') return null;
  const s = (winner === 'attacker' ? att : def) ?? {};
  const clean = v => (typeof v === 'string' && v.trim() ? v.trim() : null);
  return clean(s.general) ?? (s.neutral ? clean(province) : null) ?? clean(s.name) ?? clean(province);
}
/** The ribbon's text for a winner: "[NAME] PREVAILS" (v32.44 follow-up, Vidi 2026-12-11 5:28 PM MT), e.g. "SCIPIO PREVAILS". */
export const bannerText = name => `${String(name ?? '').trim()} PREVAILS`.toUpperCase();
/** The ribbon's geometry (SVG units of the 960-wide stage; battle.js draws the ribbon centred at x = 480): body half-width 250, the pointed ends 34 further
 *  out (284), font 34 with letter-spacing 3. The stage is clipped at x = 10 and x = 950, so the ends may reach 440 from the centre at most. */
export const RIBBON = { body: 250, point: 34, font: 34, spacing: 3, pad: 26, maxHalf: 440, minFont: 12 };
/** Fit "[NAME] PREVAILS" on the ribbon: the font stays 34 and the ribbon WIDENS when the text is longer than the original ribbon holds; only when the ribbon
 *  is as wide as the stage allows is the font shrunk (never below minFont, and then only for names far longer than the game can show). `measure(font)` returns
 *  the text width in SVG units at that font size (letter-spacing included). Returns { font, body, half, textWidth, fits }. */
export function ribbonFit(measure) {
  const R = RIBBON;
  const w34 = Math.max(0, Number(measure(R.font)) || 0);
  const need = w34 / 2 + R.pad;
  if (need <= R.body) return { font: R.font, body: R.body, half: R.body + R.point, textWidth: w34, fits: true };
  const maxBody = R.maxHalf - R.point;
  if (need <= maxBody) { const body = Math.ceil(need); return { font: R.font, body, half: body + R.point, textWidth: w34, fits: true }; }
  const room = 2 * (maxBody - R.pad);
  let font = R.font;
  for (let f = R.font - 1; f >= R.minFont; f--) { font = f; if ((Number(measure(f)) || 0) <= room) break; }
  const tw = Math.max(0, Number(measure(font)) || 0);
  return { font, body: maxBody, half: R.maxHalf, textWidth: tw, fits: tw <= room };
}
/** The two ribbon paths for a body half-width: the banner and its lighter top strip (the original shapes when body = 250). */
export function ribbonPaths(body) {
  const b = Math.round(body), p = b + RIBBON.point;
  return { main: `M${-b},-34 L${b},-34 L${p},0 L${b},34 L${-b},34 L${-p},0Z`, strip: `M${-b},-34 L${b},-34 L${b},-10 L${-b},-10Z` };
}
/** Rough width of Cinzel 800 text when the browser cannot measure it (tests, or a detached node): about 0.72 em per capital plus the letter-spacing. */
export const estimateTextWidth = (text, font, spacing = RIBBON.spacing) => { const n = String(text ?? '').length; return n * font * 0.72 + Math.max(0, n - 1) * spacing * font / RIBBON.font; };
/** The cheer, `c` seconds after the fighting ended, `len` = how long the victory phase lasts (battle.js: 1.3 s): hops (the body lifts, the legs tuck in the air),
 *  the weapon raised and pumped; the hops die away over the last 0.3 s so the frozen last frame is standing with the weapon up. Null before the cheer starts.
 *  `ph` = the figure's own phase, so a crowd does not hop in step. */
export function cheerPose(c, ph = 0, len = 1.3) {
  if (!(c > 0)) return null;
  const ramp = Math.min(1, c / 0.15), settle = Math.min(1, Math.max(0, (len - c) / 0.3)), k = ramp * settle;
  const hop = Math.abs(Math.sin(c * 7.5 + ph)) * 24 * k;
  const air = hop > 8;
  return { hop, lean: Math.sin(c * 7.5 + ph) * 7 * k, sword: -115 + Math.sin(c * 12 + ph * 2) * 30 * k + 7 * (1 - k), legF: air ? -26 : 8, legB: air ? 26 : -8 };
}
/** The figures that cheer: the clear winner's survivors (none when there is no clear winner or no round has been played). */
export function victoryFigures(inst) {
  const w = clearWinner(inst?.remain); if (!w || !(inst.rounds ?? []).length) return [];
  const team = w === 'attacker' ? 'a' : 'd';
  return (inst.figs ?? []).filter(f => f.team === team && !f.dead && !f.tossed);
}
/** Poses the winner's survivors for time `t` (ms of the component's clock): after the fighting ended (T.end) they cheer until the end of the victory phase (dur). */
export function applyCheer(inst, t) {
  const fs = victoryFigures(inst); if (!fs.length) return false;
  const end = inst.T?.end, dur = inst.dur; if (!Number.isFinite(end) || !Number.isFinite(dur)) return false;
  const tt = Math.min(Math.max(0, Number(t) || 0), dur); if (!(tt > end)) return false;
  const c = (tt - end) / 1000, len = Math.max(0.1, (dur - end) / 1000);
  for (const f of fs) {
    const p = cheerPose(c, f.ph || 0, len); if (!p) continue;
    f.bd?.setAttribute('transform', 'translate(0,' + (-p.hop).toFixed(1) + ') rotate(' + (-p.lean).toFixed(1) + ')');
    f.sw?.setAttribute('transform', 'translate(5,-50) rotate(' + p.sword.toFixed(1) + ')');
    f.lf?.setAttribute('transform', 'translate(3,-27) rotate(' + p.legF.toFixed(1) + ')');
    f.lb?.setAttribute('transform', 'translate(-2,-27) rotate(' + p.legB.toFixed(1) + ')');
  }
  const team = clearWinner(inst.remain) === 'attacker' ? 'a' : 'd';
  for (const e of inst.eles ?? []) if (e.team === team) e.tr?.setAttribute('transform', 'translate(60,-44) rotate(' + (-80 + Math.sin(c * 9 + (e.ph || 0)) * 8).toFixed(1) + ')');   // a winning elephant raises its trunk
  return true;
}
/** Put `text` on the ribbon and size the ribbon and font so nothing is clipped (ribbonFit). Measures with the browser's own SVG text length when it can. */
export function fitRibbon(inst, text) {
  const t = inst?.ribText; if (!t) return null;
  const measure = font => {
    t.setAttribute('font-size', String(font));
    t.setAttribute('letter-spacing', String(Math.round(RIBBON.spacing * font / RIBBON.font * 10) / 10));
    try { const w = typeof t.getComputedTextLength === 'function' ? t.getComputedTextLength() : 0; if (w > 0) return w; } catch { /* not rendered */ }
    return estimateTextWidth(text, font, RIBBON.spacing * font / RIBBON.font);
  };
  const fit = ribbonFit(measure);
  measure(fit.font);
  const paths = inst.ribbon?.querySelectorAll?.('path');
  if (paths && paths.length) { const d = ribbonPaths(fit.body); paths[0].setAttribute('d', d.main); if (paths[1]) paths[1].setAttribute('d', d.strip); }
  return fit;
}
/** The score boxes at the top left / top right of the stage (battle.js draws them at x = 40 and x = 730, 190 wide; the label starts 26 in). A label must stay
 *  inside its own box, so it can never reach the BATTLE plaque (x = 300 to 660). Usable width = 190 - 26 - 8 of right padding. */
export const SCORE_LABEL_MAX_W = 156;
/** Shorten `label` with a trailing "…" until `measure(text)` says it fits in `maxW`. Returns the label unchanged when it already fits. */
export function ellipsizeLabel(label, measure, maxW = SCORE_LABEL_MAX_W) {
  const s = String(label ?? '');
  const fits = t => { const w = Number(measure(t)); return !(w > 0) || w <= maxW; };
  if (fits(s)) return s;
  const chars = [...s];
  for (let n = chars.length - 1; n >= 1; n--) { const t = chars.slice(0, n).join('').replace(/\s+$/, '') + '…'; if (fits(t)) return t; }
  return '…';
}
/** Truncate the two score-box labels of a mounted battle (the SVG <text> right after each box's colour stripe). Leaves the ribbon alone. */
export function fitScoreLabels(inst) {
  const svg = inst?.svg ?? inst?.ribbon?.ownerSVGElement; if (!svg?.querySelectorAll) return [];
  const out = [];
  for (const t of svg.querySelectorAll('text')) {
    const prev = t.previousElementSibling;
    if (!prev || prev.tagName?.toLowerCase() !== 'rect' || prev.getAttribute('width') !== '8') continue;   // the colour stripe that precedes a score-box label
    const full = t.textContent ?? '';
    const measure = text => { const old = t.textContent; t.textContent = text; let w = 0; try { w = t.getComputedTextLength?.() ?? 0; } catch { /* */ } t.textContent = old; return w || estimateTextWidth(text, 13, 1.5) ; };
    const cut = ellipsizeLabel(full, measure);
    if (cut !== full) { t.textContent = cut; t.setAttribute('data-full', full); }
    out.push({ full, shown: cut });
  }
  return out;
}
/** Layer the victor banner and the cheer on a mounted ImperatorBattle (battle.js itself is Cardista's kit and is not edited): the banner text is replaced
 *  after the component writes the ribbon, the survivors' pose is replaced after every render, and `cheer()` is called once as the last round's fighting ends.
 *  `ctx.snap()` = the page's battle snapshot ({ att, def, province }). A component without these members just plays as before. */
export function decorateBattle(inst, ctx) {
  if (!inst || inst.__bsDecorated) return false;
  for (const k of ['render', '_cues', '_updateRibbon']) if (typeof inst[k] !== 'function') return false;
  inst.__bsDecorated = true;
  const render0 = inst.render.bind(inst), cues0 = inst._cues.bind(inst), rib0 = inst._updateRibbon.bind(inst);
  const applyBanner = () => {
    const sn = ctx.snap?.(); if (!sn || !inst.ribText) return;
    const name = victorBannerName({ winner: clearWinner(inst.remain), att: sn.att, def: sn.def, province: sn.province });
    if (name) { const text = bannerText(name); inst.ribText.textContent = text; fitRibbon(inst, text); ctx.onBanner?.(text); }
  };
  inst.__bsApplyBanner = applyBanner;
  inst.render = function (t) { const r = render0(t); try { applyCheer(inst, t); } catch { /* */ } return r; };
  inst._cues = function (a, b) {
    cues0(a, b);
    try { const e = inst.T?.end; if (clearWinner(inst.remain) && Number.isFinite(e) && a < e && b >= e) ctx.cheer?.(); } catch { /* */ }
  };
  inst._updateRibbon = function () { rib0(); try { applyBanner(); } catch { /* */ } };
  return true;
}
/** 0, 1 or 2 war elephants for a side (the card allows 2 per side). */
export const elephantCount = n => Math.max(0, Math.min(2, n | 0));

/** Elephants still helping in the fight: committed minus those Elephant Panic! threw away (18.ac). Capped 0–2. */
export function activeElephants(committed, panicked = 0) {
  return elephantCount((committed | 0) - (panicked | 0));
}
/** Mark the first still-active "Elephants!" as panicked (18.ac). Any later Elephants! stay in the fight. */
export function panicOneElephant(cards) {
  const out = [...(cards ?? [])];
  const i = out.findIndex(c => c === 'Elephants!' || c === 'Elephants');
  if (i >= 0) out[i] = 'Elephants! (panicked)';
  return out;
}

/** Whether this battle view should use the animated screen. v32.24: a Senate-decree (Carthage) battle is included —
 *  `view.decree` is not a reason to fall back to the classic popup. Instant speed, Use animations = No, and a hidden
 *  tab still go through `wants() === false`. */
export function wantedForBattle(_view, wants) { return !!wants; }


const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createBattleScreen({ doc = document, root = 'assets/animations/', enabled = () => true, soundOn = () => true, speed = () => 1, hidden = () => false, minSpeed = 0.2, makeAudio = null } = {}) {
  const win = doc.defaultView ?? window;
  const newAudio = src => (makeAudio ? makeAudio(src) : new win.Audio(src));
  let loadP = null, ready = false;
  let ui = null;     // the DOM of the open screen
  let lastStats = null;   // the finished battle's numbers (a test hook reads them after the screen has closed)
  let st = null;     // the state of the open screen

  function injectFont() {
    if (doc.getElementById('bs-font')) return;
    try { const s = doc.createElement('style'); s.id = 'bs-font'; s.textContent = `@font-face{font-family:Cinzel;src:url(${root}${FONT_FILE}) format('truetype');font-weight:400 900;font-display:swap}`; doc.head.appendChild(s); } catch { /* serif fallback */ }
  }
  /** Start loading battle.js (fire and forget). wants() is only true once it is in, so a slow network never delays a battle. */
  function preload() {
    if (loadP || !enabled()) return loadP;
    loadP = new Promise(res => {
      try {
        injectFont();
        const s = doc.createElement('script'); s.src = root + BATTLE_FILE; s.async = true;
        s.onload = () => { ready = !!win.ImperatorBattle?.mount; res(ready); };
        s.onerror = () => { loadP = null; res(false); };
        doc.head.appendChild(s);
      } catch { loadP = null; res(false); }
    });
    return loadP;
  }
  /** Use the alternate screen for the battle that is about to open? (sync: the answer never changes mid-battle) */
  function wants() {
    try { return ready && !!enabled() && !hidden() && !doc.hidden && Number(speed()) >= minSpeed; } catch { return false; }
  }
  const isOpen = () => !!ui;

  function mutedSync() { try { win.ImperatorBattle?.setMuted(!soundOn()); } catch { /* */ } }
  const list = (arr, empty) => (arr?.length ? arr.map(x => `<li>${esc(x)}</li>`).join('') : `<li class="none">${empty}</li>`);

  /** Open the screen inside `ov` (the #ovBattle overlay). `ctl` (the #bCtl element) is moved into the screen for the battle so the
   *  page's own Roll / Continue / Retreat / Auto-battle buttons (renderBattleCtl) work here unchanged. */
  function open({ ov, ctl }) {
    if (ui) return;
    mutedSync();
    const el = doc.createElement('div'); el.className = 'bs'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Battle'); el.id = 'bsScreen';
    el.innerHTML = '<div class="bs-top"><span class="bs-title" id="bsTitle">Battle</span><span class="bs-sp"></span>'
      + '<button type="button" class="bs-btn" id="bsFf" aria-pressed="false" title="Play every round of this battle quickly">Fast-forward ▶▶</button>'
      + '<button type="button" class="bs-btn" id="bsSkip" title="Jump to the end of this round (Esc)">Skip round ⏭</button></div>'
      + '<div class="bs-brief" id="bsBrief"></div>'
      + '<div class="bs-main">'
      + '<div class="bs-side sa"><h4 id="bsAName">Attacker</h4><div class="bs-count" id="bsACount">–</div><div class="bs-note" id="bsANote"></div><div class="bs-gen" id="bsAGen"></div><div class="bs-cards" id="bsACards"></div><ul class="bs-perks" id="bsAPerks"></ul><h5 class="bs-dh">Dice rolled</h5><div class="bs-dlog" id="bsADice" role="log" aria-label="Attacker dice history"><div class="bs-dnone">no rolls yet</div></div></div>'
      + '<div class="bs-stage" id="bsStage"><div class="bs-wait">The armies are gathering…</div></div>'
      + '<div class="bs-side sd"><h4 id="bsDName">Defender</h4><div class="bs-count" id="bsDCount">–</div><div class="bs-note" id="bsDNote"></div><div class="bs-gen" id="bsDGen"></div><div class="bs-cards" id="bsDCards"></div><ul class="bs-perks" id="bsDPerks"></ul><h5 class="bs-dh">Dice rolled</h5><div class="bs-dlog" id="bsDDice" role="log" aria-label="Defender dice history"><div class="bs-dnone">no rolls yet</div></div></div>'
      + '</div>'
      + '<div class="bs-foot"><div class="bs-cap" id="bsCap" aria-live="polite"></div><div class="bs-ctl" id="bsCtlSlot"></div></div>';
    ov.appendChild(el); ov.classList.add('bsmode');
    const slot = el.querySelector('#bsCtlSlot');
    const home = ctl ? { parent: ctl.parentNode, next: ctl.nextSibling } : null;
    if (ctl && slot) slot.appendChild(ctl);
    ui = { el, ov, ctl, home, stage: el.querySelector('#bsStage') };
    st = { inst: null, field: null, rounds: 0, ff: false, skip: false, pending: null, wake: null, mismatches: 0, last: null, log: [], dice: [], closed: false, snap: null, cheered: false, cheerAudio: null };
    { const la = el.querySelector('#bsADice'), ld = el.querySelector('#bsDDice'); if (la && ld) { syncScroll(la, ld); syncScroll(ld, la); } }
    onResize = () => { alignLogs(); for (const b of [el.querySelector('#bsADice'), el.querySelector('#bsDDice')]) if (b && b.dataset.pinned !== '0') b.scrollTop = b.scrollHeight; };   // a resize keeps the newest round in view unless the player scrolled up
    win.addEventListener?.('resize', onResize);
    el.querySelector('#bsFf').onclick = () => setFf(!st.ff);
    el.querySelector('#bsSkip').onclick = () => skipRound();
    onKey = e => { if (e.key === 'Escape' && ui) { skipRound(); } };
    doc.addEventListener('keydown', onKey, true);
  }
  let onKey = null, onResize = null;

  function close() {
    if (!ui) return;
    lastStats = { rounds: st.rounds, mismatches: st.mismatches, ff: st.ff, mounted: !!st.inst, scaled: !!st.scaled, log: st.log, dice: st.dice, cheered: st.cheered, banner: bannerText() };
    st.closed = true; wake();
    try { st.cheerAudio?.pause(); } catch { /* */ }
    try { st.inst?.destroy(); } catch { /* */ }
    try { win.ImperatorBattle?.setMuted(true); } catch { /* */ }
    if (ui.ctl && ui.home?.parent) { try { ui.home.parent.insertBefore(ui.ctl, ui.home.next); } catch { ui.home.parent.appendChild(ui.ctl); } }
    doc.removeEventListener('keydown', onKey, true); if (onResize) win.removeEventListener?.('resize', onResize);
    ui.el.remove(); ui.ov.classList.remove('bsmode');
    ui = null; st = null;
  }

  /** The text around the stage, from the page's own battle view. snap = { title, brief, att:{name,color,count,note,gen,perks,cards}, def:{...} } */
  function info(snap) {
    if (!ui || !snap) return;
    st.snap = snap;
    const q = id => ui.el.querySelector('#' + id);
    q('bsTitle').textContent = snap.title ?? 'Battle';
    q('bsBrief').innerHTML = snap.brief ?? '';
    for (const [k, side, p] of [['A', snap.att, 'a'], ['D', snap.def, 'd']]) {
      if (!side) continue;
      q(`bs${k}Name`).textContent = side.name ?? ''; q(`bs${k}Name`).style.color = side.color ?? '';
      q(`bs${k}Count`).textContent = side.count ?? '–';
      q(`bs${k}Note`).textContent = side.note ?? '';
      q(`bs${k}Gen`).textContent = side.gen ?? '';
      q(`bs${k}Cards`).innerHTML = (side.cards ?? []).map(c => `<span class="bs-chip${/panicked/i.test(c) ? ' panicked' : ''}">${esc(c)}</span>`).join('');
      q(`bs${k}Perks`).innerHTML = list(side.perks, 'no perks or modifiers');
    }
    st.field = { ...(st.field ?? {}), aColor: snap.att?.color, dColor: snap.def?.color, aLabel: (snap.att?.name ?? 'ATTACKERS').toUpperCase(), dLabel: (snap.def?.name ?? 'DEFENDERS').toUpperCase(), aEle: elephantCount(snap.att?.elephants), dEle: elephantCount(snap.def?.elephants), a: st.rounds === 0 ? (snap.att?.count ?? st.field?.a) : st.field?.a, d: st.rounds === 0 ? (snap.def?.count ?? st.field?.d) : st.field?.d };
    ensureStage();
    applyBanner();
    alignLogs();
  }
  function caption(text) { if (ui) ui.el.querySelector('#bsCap').textContent = text ?? ''; }

  /** Mount (or, before the first round, re-mount) the stage with the real troop counts. */
  function ensureStage(real) {
    if (!ui || !st) return;
    const f = st.field ?? {}; const a = real?.a ?? f.a, d = real?.d ?? f.d;
    if (!Number.isFinite(+a) || !Number.isFinite(+d) || a == null || d == null) return;
    const B = win.ImperatorBattle; if (!B?.mount) return;
    const cfg = { attackers: +a, defenders: +d, attackerColor: f.aColor || '#a3201f', defenderColor: f.dColor || '#2f5f86', attackerLabel: f.aLabel || 'ATTACKERS', defenderLabel: f.dLabel || 'DEFENDERS', attackerElephants: f.aEle | 0, defenderElephants: f.dEle | 0 };
    const key = JSON.stringify(cfg);
    if (st.inst && st.mountKey === key) return;
    if (st.inst && st.rounds > 0) return;      // mid-battle the component cannot be rebuilt; the page's numbers stay authoritative
    ui.stage.innerHTML = '';
    mutedSync();
    st.inst = B.mount(ui.stage, { ...cfg, live: true, autoplay: false, cap: 20, soundBase: root + BATTLE_SOUNDS, sound: true });
    st.mountKey = key; st.mounted = { a: +a, d: +d };
    decorate(st.inst);
    try { fitScoreLabels(st.inst); } catch { /* labels stay as drawn */ }
    st.scaled = scaleClock(st.inst, () => timeScale(speed()), win);
    try { st.inst.seek(Math.round((st.inst.T?.line ?? 980) * 1.15)); } catch { /* the armies drawn in their lines while waiting for the first roll */ }
  }

  // ---- v32.44: the victor banner and the victory cheer (animated screen only; the classic popup is untouched) ----
  // Both are layered on the mounted ImperatorBattle instance from here (battle.js itself is Cardista's kit and is not edited): the ribbon text is
  // replaced after the component writes it, the survivors' pose is replaced after each render, and the cheer sound is a cue at the end of the last round.
  const bannerText = () => { try { return st?.inst?.ribText?.textContent ?? null; } catch { return null; } };
  const applyBanner = () => { try { st?.inst?.__bsApplyBanner?.(); } catch { /* */ } };
  const audioExt = () => { try { return doc.createElement('audio').canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3'; } catch { return 'mp3'; } };
  /** The cheer sound: once per battle, only for a clear winner, only when the game's sound switch is on. Same file as Moral Boost!. */
  function cheerSound() {
    if (!st || st.cheered || st.closed) return;
    st.cheered = true;
    if (!soundOn()) return;
    try { const a = newAudio(`${root}${CHEER_SOUND}.${audioExt()}`); st.cheerAudio = a; const pr = a.play?.(); pr?.catch?.(() => {}); } catch { /* no audio: the cheer is silent */ }
  }
  const decorate = inst => decorateBattle(inst, { snap: () => st?.snap, cheer: cheerSound, onBanner: name => { if (st) st.banner = name; } });

  const tick = () => new Promise(r => setTimeout(r, 0));
  function setFf(on) {
    if (!st) return; st.ff = !!on;
    const b = ui.el.querySelector('#bsFf'); b.setAttribute('aria-pressed', String(st.ff)); b.textContent = st.ff ? 'Normal speed ▶' : 'Fast-forward ▶▶';
    if (st.ff) wake();       // a round that is playing right now finishes at once
  }
  function wake() { if (st?.wake) { const w = st.wake; st.wake = null; w(); } }
  function skipRound() { if (!st) return; st.skip = true; wake(); }
  const finalT = c => (Number.isFinite(c.dur) ? c.dur : 1e9);
  /** Show a round's finished frame without playing it. battle.js has no "speed" setting, so: jump to the end of the intro, let playRound append
   *  the round (its span starts on the next microtask), cut that span short and seek to the round's last frame. The abandoned span's promise
   *  never settles and nothing waits on it. */
  async function quick(c, spec) {
    const before = (c.rounds ?? []).length;
    if (before === 0) { try { c.seek(c.T?.contact ?? 2400); } catch { /* */ } }
    try { c.playRound(spec).catch?.(() => {}); } catch { /* */ }
    await tick();
    try { c.stop(); c.seek(finalT(c)); } catch { /* */ }
  }
  /** What the component believes is left on each side after the rounds it has been given. */
  const remainOf = c => (c?.remain && Number.isFinite(c.remain.a) ? { a: c.remain.a, d: c.remain.d } : null);

  /** v32.34 (Q283): keep the two panels level. Every row has one fixed height, so round N is as tall on both sides; what can differ is how far
   *  down each panel's history starts (the modifier lists above it differ), so the shorter header gets padding until both histories start
   *  at the same height. The two histories also scroll together (same scrollTop: the same rounds are in view on both sides). */
  function alignLogs() {
    if (!ui) return;
    const a = ui.el.querySelector('#bsADice'), d = ui.el.querySelector('#bsDDice');
    const ha = a?.previousElementSibling, hd = d?.previousElementSibling; if (!ha || !hd) return;
    ha.style.marginTop = ''; hd.style.marginTop = '';
    const diff = Math.round(a.getBoundingClientRect().top - d.getBoundingClientRect().top);
    if (diff > 0) hd.style.marginTop = `${8 + diff}px`; else if (diff < 0) ha.style.marginTop = `${8 - diff}px`;
  }
  function syncScroll(from, to) {
    let busy = false;
    from.addEventListener('scroll', () => { from.dataset.pinned = from.scrollTop + from.clientHeight >= from.scrollHeight - 4 ? '1' : '0'; if (busy) return; busy = true; to.scrollTop = from.scrollTop; to.dataset.pinned = from.dataset.pinned; busy = false; });
  }

  /** v32.34 (Q283): add a finished round to both sides' dice history (oldest at the top, newest appended at the bottom, scrolled into view).
   *  `raw` = { a, d }: the dice as rolled (public: battleRoundRolled), so a die a perk changed carries its +N badge, as in the classic table.
   *  Called for every round on every path (played, fast-forwarded, skipped, background tab), once per round number. */
  function addDice(p, raw) {
    if (!st || st.closed || !p || st.dice.some(x => x.round === p.round)) return;
    st.dice.push({ round: p.round, a: dieStates('a', raw?.a, p), d: dieStates('d', raw?.d, p), aLoss: p.attackerLoss | 0, dLoss: p.defenderLoss | 0 });
    if (!ui) return;
    for (const [side, id] of [['a', 'bsADice'], ['d', 'bsDDice']]) {
      const box = ui.el.querySelector('#' + id); if (!box) continue;
      box.querySelector('.bs-dnone')?.remove();
      box.insertAdjacentHTML('beforeend', diceLogRowHtml(side, raw?.[side], p));
      box.scrollTop = box.scrollHeight;
    }
    alignLogs();
    const sa = ui.el.querySelector('#bsADice'), sd = ui.el.querySelector('#bsDDice'); if (sa && sd) sd.scrollTop = sa.scrollTop;
  }

  /** Play one REAL resolved round (the page has the engine's `battleRoundResolved` pub). Resolves true when the round was drawn. */
  async function round(p, opts = {}) {
    const mine = st; let ok = false;
    try { ok = await playRound(p, opts); } finally { if (st && st === mine) addDice(p, opts.raw); }
    return ok;
  }
  async function playRound(p, { fast = false } = {}) {
    if (!ui || !st || st.closed) return false;
    try {
      const spec = roundSpec(p), start = roundStart(p);
      if (hidden() || doc.hidden) st.gone = true;      // a background tab never ticks requestAnimationFrame: show the numbers only
      if (st.gone) { st.rounds++; return false; }
      ensureStage(start);
      const inst = st.inst; if (!inst) return false;
      if (st.rounds === 0 && st.mounted && (st.mounted.a !== start.a || st.mounted.d !== start.d)) { st.field = { ...st.field, a: start.a, d: start.d }; ensureStage(start); }
      const cur = st.inst; if (!cur) return false;
      mutedSync();
      caption(`Round ${p.round}`);
      const before = (cur.rounds ?? []).length;
      if (st.ff || fast || st.skip) { await quick(cur, spec); }
      else {
        const my = Symbol('round'); st.pending = my;
        let timer = 0, done = false;
        const pr = Promise.resolve(cur.playRound(spec)).then(() => { done = true; }, () => { done = true; });
        await Promise.race([pr, new Promise(r => { st.wake = r; }), new Promise(r => { timer = setTimeout(r, ROUND_MAX_MS); })]);
        clearTimeout(timer); st.wake = null; if (st) st.pending = null;
        if (!st || st.closed) return false;
        if (!done) {                                    // skipped (or timed out): cut the live span short, make sure the round exists, show its last frame
          try { cur.stop(); } catch { /* */ }
          if ((cur.rounds ?? []).length === before) await quick(cur, spec); else { try { cur.seek(finalT(cur)); } catch { /* */ } }
        }
      }
      if (!st) return false;
      st.skip = false; st.rounds++;
      const rem = remainOf(cur);
      if (clearWinner(rem)) cheerSound();       // v32.44: a live final round already cheered at its end cue; a skipped / fast-forwarded one cheers here, once
      const chk = trackRemaining(st.last ?? start, [p])[0];
      if (rem && (rem.a !== p.attackerTroopsAfter || rem.d !== p.defenderTroopsAfter)) st.mismatches++;
      st.last = { a: p.attackerTroopsAfter, d: p.defenderTroopsAfter };
      st.log.push({ round: p.round, spec, remain: rem, expect: chk });
      return true;
    } catch { if (st) { st.pending = null; st.skip = false; } return false; }
  }

  return {
    preload, wants, isOpen, open, close, info, caption, round, ensureStage,
    setFf, skip: skipRound,
    stats: () => (st ? { rounds: st.rounds, mismatches: st.mismatches, ff: st.ff, mounted: !!st.inst, scaled: !!st.scaled, scale: timeScale(speed()), log: st.log, dice: st.dice, cheered: st.cheered, banner: bannerText() } : lastStats),
    /** test hook: the tag name of the current cheer (the figures that are cheering right now) */
    cheering: () => victoryFigures(st?.inst).length,
  };
}
