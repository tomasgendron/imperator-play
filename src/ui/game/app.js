// Imperator game page (M5): the approved mockup v12 look wired to the engine. State lives in a console session (pure, src/ui/consoleModel.js);
// every click is a legal descriptor from legalActions (so the page can never send an illegal move); AI seats move after a short,
// speed-scaled delay; events drive the dice, battle and card animations, sounds and the log. Hot-seat privacy: model.js viewerFor/handFor.
import { loadGameData, datasetFor } from '../loadData.js';
import { resolveAsset } from '../assets.js';
import { setupChoices, checkSetup, current } from '../consoleModel.js';
import { topFrame, whoActs, saturnaliaActive, saturnaliaUntilPhrase, minGarrison, totalTroops, provincesOf as ownedBy, viewFor, eventsFor, shipSegments, mapLinkSvg, roadNetwork, merchantBonusFor, shipCost, shipBuyProvinces, sellGold, attackSendNote, aiDifficultyLabel, treasonTargets } from '../../engine/index.js';
import * as G from './model.js';
import { generalAdvice, adviceScrollHtml } from './advice.js';   // v32.31: "Advice from [General]" scroll on the General card
import { createBattleScreen, BATCH_FULL_ROUNDS, wantedForBattle, panicOneElephant } from './battle-screen.js';   // v32.20 (CDER-13): the alternate battle screen (Use animations = Yes) — presentation only
import { createSound } from './sound.js';
import { createAnimator, animationsOn, setAnimationsOn, DECREE_VARIANTS, ANIM_ROOT, BATTLE_MIN_SPEED } from './anim.js';   // v32.19 (CDER-12): card / decree / victory animations — presentation only
import { HostRoom, PING_MS } from '../../net/host.js';
import { GuestClient, HOST_AWAY_MS, JOIN_END_TEXT, whyText } from '../../net/guest.js';
import { rememberSeat, forgetSeat, seatFor, tokensFor, parseJoin } from '../../net/seats.js';
import { createPeerTransport, createBroadcastTransport, loadIceServers } from '../../net/transport.js';
import { roomCode, normCode } from '../../net/protocol.js';
import * as Chat from '../../net/chat.js';   // v31.27 (Update 2): the in-game player chat (replaces the Which Die? panel)
import { createController } from '../core/controller.js';
import { renderTestSetupPage, renderTweakPanel } from './testSetup.js';   // v31.33 Test Mode
const goldPrice = c => (c === 0 ? 'free' : `${c} Gold`);   // v32.30 (Q271/Q273): free Roads for Augustus, free Merchant ships for Pompey

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
// M18 / v30: the game controller (the session, apply, the AI timing, the autosave, the v26.1 background-tab rule: hostHidden, later,
// sleep) lives in src/ui/core/controller.js, shared with the mobile page. This page keeps its state there (C.S, C.busy, C.NET, ...)
// and gives it the desktop view below.
const C = createController({
  data: () => data, render: () => render(), playEvents: (evs, before) => playEvents(evs, before), freezeControls: () => freezeControls(),
  applied: ({ fromAi }) => { if (!fromAi) ab = null; $('#ovAsk').classList.remove('on'); },
  thinking: pid => $$('.player').forEach(el => el.classList.toggle('thinking', el.dataset.pid === pid)),
  toast: m => toast(m), sound: id => SND.play(id), showGameOver: () => showGameOver(), displeasedAlert: f => displeasedAlert(f),
  guestSend: a => guestSend(a), netPush: () => netPush(), hostDrain: () => hostDrain(), guestDrain: () => guestDrain(),
});
const { hostHidden, later, sleep, spd, full, st, mineNow, apply, schedule, displeasedDraw, human, withOnline, makeSaveNow, autosave } = C;
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const attr = s => esc(s).replace(/'/g, '&#39;');

let data, assets, SND, datasets;   // v31.1: datasets = { small1, large1 } (21.a); `data` is the map in play / chosen on the setup screen
let hidden = false;
let ab = null;                   // builder {type, from, to, n, key}
let selected = null, tab = 'table';
let lastRoll = {};               // pid -> {die, value, purpose}
let bv = null;                   // battle view built from events
let overShown = false, askPeek = false;
const img = (id, o = {}) => { const r = resolveAsset(assets, id, o); return r.path ?? r.fallback ?? r.placeholder; };
// v32.19 (CDER-12): the animator reads the Use animations option, the sound switch and the game speed when it is called; it never touches C.S.
const ANIM = createAnimator({ enabled: () => animationsOn(), soundOn: () => !SND || SND.isOn(), speed: () => C.speed, hidden: () => hostHidden() });
// v32.20 (CDER-13): the alternate battle screen. A second view of the same battle (never a second engine): the engine's events still drive bv,
// the Battle tab's record and the buttons; the screen only shows them. With Use animations = No, at instant speed, in a hidden tab
// or before battle.js has loaded, wants() is false and the classic popup (openBattlePop below) runs exactly as before.
// v32.24: a Senate-decree (Carthage) battle uses the screen too, under the same rules (Instant / animations off still get the popup).
const BS = createBattleScreen({ root: ANIM_ROOT, enabled: () => animationsOn(), soundOn: () => !SND || SND.isOn(), speed: () => C.speed, hidden: () => hostHidden(), minSpeed: BATTLE_MIN_SPEED });
const bsWanted = () => wantedForBattle(bv, BS.wants());
/** The page's battle view as the screen's text: names, counts, perks and battle cards (read from bv, which the events fill). */
function bsSnapshot() {
  if (!bv) return null;
  const css = id => (getComputedStyle(document.documentElement).getPropertyValue('--' + id) || '').trim() || undefined;
  const brief = (() => { try { return incomingHtml(bv.defId).replace(/ id="[^"]*"/g, ''); } catch { return ''; } })();
  return { title: bv.title, brief,
    province: bv.provName ?? null,   // v32.44: the victor banner's name for a neutral winner
    att: { name: bv.att, general: bv.aGenName ?? null, neutral: false, color: css(bv.attCls), count: bv.aCount, note: bv.borrowed ? `${bv.aCount - bv.borrowed} own + ${bv.borrowed} borrowed (die first)` : '', gen: bv.aGen, perks: [...(bv.perks?.a?.values() ?? [])], cards: bv.cardsA ?? [], elephants: bv.eleA ?? 0 },
    def: { name: bv.def, general: bv.dGenName ?? null, neutral: !bv.defId, color: css(bv.defCls === 'nat' ? 'native' : bv.defCls), count: bv.dCount, note: '', gen: bv.dGen, perks: [...(bv.perks?.d?.values() ?? [])], cards: bv.cardsD ?? [], elephants: bv.eleD ?? 0 } };
}
const bsInfo = () => { if (BS.isOpen()) BS.info(bsSnapshot()); };
/** The battle view for a Senate-decree attack on Carthage (16.n): Senate legions, no general, no borrower, native Carthage. */
function decreeBattleView({ legions, carthage }) {
  return {
    title: `SENATE DECREE · ${legions} legion(s) attack Carthage`,
    att: 'Senate legions', attCls: 'p1', def: 'Carthage', defCls: 'nat',
    rounds: [], aCount: legions, dCount: carthage, borrowed: 0, attId: null, defId: null,
    aGen: 'no general (Senate legions, 16.n)', dGen: 'natives: no general', aGenName: null, dGenName: null, provName: 'Carthage',
    perks: { a: new Map(), d: new Map() }, decree: true,
  };
}
if (animationsOn()) BS.preload();
/** Play the scene of a card that was just PLAYED (never one that was only drawn). A card without a scene is a no-op. Always resolves. `extra` is passed through to the scene (Treason! passes the leader name). */
const cardAnim = (def, extra) => { const d = data.cardDefsById[def]; return d ? ANIM.card(d.deck, def, img('card.' + def), extra) : Promise.resolve(false); };
/** v32.40: Treason! names the prestige leader in its scene subtitle (18.ag). The leader is the target the engine
 * picked: the treasonPlayed event in the same batch names it exactly (ties included); otherwise recompute with the
 * same rule the engine uses (treasonTargets on the post-play state — the play costs no prestige or gold, so the
 * leader is unchanged). Null when no leader can be found; the scene then uses the generic line. Never a hard-coded name. */
function treasonLeaderName(e, events, i) {
  try {
    const played = (events ?? []).slice((i ?? 0) + 1).find(x => x.type === 'treasonPlayed');
    const leader = played?.pub?.leader ?? treasonTargets(st(), data, e.pub.player)?.[0];
    return leader ? pn(leader) : null;
  } catch { return null; }
}
/** v32.19: the scene for the event that is about to be shown, played BEFORE its popup / log line / sound (never for a draw). Never throws, always resolves. */
async function eventAnimation(e, events, i) {
  try {
    switch (e.type) {
      case 'cardPlayed': if (e.pub.source !== 'queue') await cardAnim(e.pub.def, e.pub.def === 'treason' ? { leaderName: treasonLeaderName(e, events, i) } : undefined); break;   // played / committed; a queued Moral Boost! of a later round repeats the committed play, so no second scene
      case 'coinMasterBonus': await cardAnim(e.pub.def); break;   // Coin Master shown (sold / unused actions)
      case 'senateDecree': await ANIM.decree(DECREE_VARIANTS.rolled, e.pub.number); break;   // Carthage Must Be Destroyed!: the scroll
      case 'decreeResolved': if (e.pub.result === 'destroyed') await ANIM.decree(DECREE_VARIANTS.destroyed); break;   // Carthage burns
      default: if (G.isDispleasedResult(e) && e.type !== 'displeasedNoEffect') { const rid = G.displeasedCardOf(e); if (rid) await ANIM.card('displeased', rid, img('card.' + rid)); }   // the Rome Is Displeased card RESOLVES (its draw was the flip)
    }
  } catch (err) { console.warn('animation', err); }
}
const prov = id => data.provincesById[id]?.name ?? id;
const pn = id => G.nameOf(st(), id);
const col = id => G.colorClass(st(), id);
// v31.1 (21.a): the map. Q5: Large Map 2 is the default for 3 players, Small Map 1 for 2; Q11: a map the player chose is kept when the
// player count changes. A save plays on its own map (G.saveMapId: no map id = Small Map 1).
const mapImg = () => img(data.mapId && data.mapId !== 'small1' ? 'map.' + data.mapId : 'map');
let mapPick = null;   // the setup screen's manual choice; null = the default for the player count
const autoMap = n => (n === 3 ? 'large1' : 'small1');   // v31.3: hosting online too (Large Map 2 is online now)
const mapWanted = () => mapPick ?? autoMap(seats.length);
// v31.39: the start screen's Prestige-to-win pick (8–20); null = the map default (8 on Small Map 1, 11 on Large Map 2).
// A custom pick is kept when the map changes — only the *default* follows the map — and it is the host's choice for an
// online game; a loaded save plays at its own recorded target instead (G.saveWinPrestige).
let winPick = null;
let romaReq = false;   // v32.6 (12.o): the start screen's "Requires Roma to be Conquered" checkbox; the host's choice for an online game, like the win target
let borrowAllowed = false;   // v32.14 (19.c): the start screen's "Allow borrowing troops from natives" checkbox — off by default, simpler battles
const mapDefaultWin = id => datasets[id]?.rules.winPrestige ?? 8;
const winTarget = () => winPick ?? mapDefaultWin(data.mapId);
const winTargetFor = id => winPick ?? mapDefaultWin(id);

// v32.6: elapsed game time, in minutes, shown in the top summary. Kept in localStorage, keyed by the game seed, so a reload
// or a rejoin keeps counting (the seed is unique per game). Old saves (no record yet) start at 0. UI-only: the engine never sees it.
const elapsedKey = () => `imperator.elapsed.${st()?.seed ?? seedNow()}`;
const elapsedRec = () => { try { return JSON.parse(localStorage.getItem(elapsedKey()) ?? 'null'); } catch { return null; } };
function elapsedStart() { const rec = elapsedRec() ?? { accum: 0, since: null }; if (!rec.since) { rec.since = Date.now(); try { localStorage.setItem(elapsedKey(), JSON.stringify(rec)); } catch { /* */ } } }
function elapsedStop() { const rec = elapsedRec(); if (rec?.since) { rec.accum += Date.now() - rec.since; rec.since = null; try { localStorage.setItem(elapsedKey(), JSON.stringify(rec)); } catch { /* */ } } }
function elapsedMinutes() { const rec = elapsedRec(); if (!rec) return 0; return Math.floor(((rec.accum ?? 0) + (rec.since ? Date.now() - rec.since : 0)) / 60000); }
let elapsedTimer = null;
/** Plays/draws on dataset `d` (no setup reset). Returns true when the dataset changed. */
function setData(d) {
  if (!d || data === d) return false;
  data = d; $('#links').innerHTML = ''; $('#arrows').innerHTML = ''; $('#mapImg').src = mapImg(); if ($('#spImg')) $('#spImg').src = mapImg();
  document.body.dataset.map = data.mapId; return true;
}
/** Plays/draws on map `id` (no setup reset). `win` is the v31.39 win target (8–20; null = the map default). Returns true when the map changed. */
function setMap(id, win) {
  return setData(datasetFor(id, win));
}
/** The map has fixed start provinces for this many players (21.f: Large Map 2, 3 players): picked in the game, highest roll first. */
const fixedStartsNow = () => !!data.rules.fixedStarts?.[String(seats.length)];
const genLetter = gid => (data.generalsById[gid]?.name ?? gid ?? '?')[0];

// ------------------------------------------------------------------ toast / modal helpers
let toastT;
function toast(m, { quiet = false } = {}) { if (!quiet && SND.since() > 250) SND.play('toast_notice', { vol: 0.5 }); const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), Math.max(1200, spd(2200))); }
let modalDone = null;
function openModal(html, { autoMs = 0, cls = '' } = {}) {
  const box = $('#modalBox'); box.className = 'modal ' + cls; box.innerHTML = html; $('#ovModal').classList.add('on');
  return new Promise(res => {
    modalDone = res;
    $$('[data-close]', box).forEach(b => b.onclick = closeModal);
    if (hostHidden()) later(() => { if (modalDone === res) closeModal(); }, 0);   // v26.1: nobody looks at a hidden host page
    else if (autoMs) setTimeout(() => { if (modalDone === res) closeModal(); }, autoMs);
  });
}
// batch 6 item 2 (Vidi 2026-10-25): the three decks on the start / host / join screens; a click lists every card type in the deck
// (art, name, text, copies). From the card data only: nothing about the current order of a deck or anyone's hand.
function renderSetupDecks() {
  const box = $('#setupDecks'); if (!box || !data) return;
  box.innerHTML = `<div class="small sdhead"><b>The decks</b> <span class="sdsub">click one to see its cards</span></div><div class="sdrow">`
    + G.deckCatalog(data).map(d => `<div class="deck sdeck" data-cat="${attr(d.key)}" role="button" tabindex="0" title="${attr(d.title)}: ${d.total} cards. Click to see them all."><img src="${img('deck.' + d.key)}" alt="${attr(d.title)}"><span>${esc(d.short)} · <b>${d.total}</b></span></div>`).join('') + '</div>';
  $$('.sdeck', box).forEach(el => {
    const open = () => { SND.play('button_click'); openDeckList(el.dataset.cat); };
    el.onclick = open; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
  });
}
function openDeckList(key) {
  const d = G.deckCatalog(data).find(x => x.key === key); if (!d) return;
  return openModal(`<div class="dl-head"><img src="${img('deck.' + key)}" alt=""><div><h2>${esc(d.title)}</h2><p class="small">${d.total} cards of ${d.cards.length} kinds. This list shows what the deck holds, never its order or anyone's hand.</p></div><button class="btn" data-close id="dlClose">Close</button></div>`
    + `<div class="dl-grid" id="dlGrid">${d.cards.map(c => `<div class="dl-card" data-def="${attr(c.def)}"><div class="cf art"><img src="${img(c.art)}" alt="${attr(c.name)}" loading="lazy"></div><div class="dl-txt"><b>${esc(c.name)}</b> <span class="dl-n">x${c.copies}</span>${c.battle ? ` <span class="bclabel" style="display:inline">${G.BATTLE_LABEL}</span>` : ''}<div class="small">${esc(c.text)}</div></div></div>`).join('')}</div>`, { cls: 'decklist' });
}
function closeModal() { $('#ovModal').classList.remove('on'); const f = modalDone; modalDone = null; if (f) f(); }
const mustAck = () => ['displeased-alert', 'assassin-alert'].some(c => $('#modalBox').classList.contains(c));   // batch 5 item 8 / v22: only their button closes them
$('#ovModal').addEventListener('click', e => { if (e.target.id === 'ovModal' && !mustAck()) closeModal(); });

// ------------------------------------------------------------------ boot
async function boot() {
  try { ({ data, assets, datasets } = await loadGameData()); } catch (e) { document.body.innerHTML = `<pre style="padding:20px;color:#b02a1c">Imperator could not load its data:\n${esc(e.message)}</pre>`; return; }
  SND = createSound(assets); SND.ui();
  $$('[data-img]').forEach(e => { e.src = img(e.dataset.img); });
  renderSetupDecks();
  $('#mapImg').src = mapImg(); document.body.dataset.map = data.mapId;
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => placeSideMarks()).observe($('#tokens'));   // v31.1: the side markers follow a resize
  try { const b = await (await fetch('BUILD.json', { cache: 'no-store' })).json(); C.uiLabel = b.uiLabel ?? `v23 · ${b.stamp}`; } catch { C.uiLabel = 'v23 · (no BUILD.json)'; }
  $('#tbVer').textContent = C.uiLabel;
  const netNudge = () => { try { C.NET?.transport?.nudge?.(); } catch { /* */ } };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) netNudge(); });
  addEventListener('online', netNudge);
  addEventListener('pageshow', netNudge);
  $('#speed').value = String(C.speed); if (!$('#speed').value) { $('#speed').value = '1'; C.speed = 1; }
  wireStatic();
  const jc = new URLSearchParams(location.search).get('join');
  if (jc) { playWhere = 'join'; $('#joinCode').value = normCode(jc); }
  joinWas = normCode(new URLSearchParams(location.search).get('was') || '');   // M14: the host resumed under a new code (the old one was taken)
  joinClaim = normCode(new URLSearchParams(location.search).get('claim') || '') || null;   // v30.5 links' ?claim= (ignored since v30.5.1: one room code)
  wireGuard();
  renderSetup();
  window.__imperatorMarkBooted?.();
  document.body.dataset.ready = '1';
}
// v30.5 (Q181): leave-protection while a game runs: the back button stays on the game and asks (Stay / Leave); an online game also
// warns on close/reload (beforeunload). The setup screen and the lobby are never guarded. Leaving keeps the saved seat (Rejoin).
const lsx = () => { try { return localStorage; } catch { return null; } };
let joinClaim = null, guarded = false, unguarding = false;
const running = () => !!C.S && document.body.dataset.screen === 'game' && G.stateOf(C.S).phase !== 'finished';
function guard() { if (guarded || !running()) return; try { history.pushState({ imperatorGuard: 1 }, ''); guarded = true; } catch { /* */ } }
function unguard() { if (!guarded) return; guarded = false; if (history.state?.imperatorGuard) { unguarding = true; try { history.back(); } catch { unguarding = false; } } }
const leaveText = () => (C.NET?.role === 'host' ? 'Leave this game? You host it: leaving ends the game for your guests (it stays in your autosave; Resume online reopens the room).'
  : C.NET ? 'Leave this game? You can rejoin from the start screen.' : 'Leave this game? You can resume it from the start screen (it stays in the autosave).');
function wireGuard() {
  addEventListener('popstate', () => {
    if (unguarding) { unguarding = false; return; }
    if (!guarded) return;
    guarded = false;
    if (!running()) return;
    guard();
    if (modalDone || mustAck()) { if (window.confirm(leaveText())) toSetup(); return; }   // a game popup is open: the browser's own question
    openModal(`<div class="ask" id="leaveBox"><h2>Leave this game?</h2><p id="leaveText">${esc(leaveText())}</p><div class="btnrow"><button class="btn gold" id="leaveStay" data-close>Stay</button> <button class="btn" id="leaveGo">Leave</button></div></div>`);
    $('#leaveGo').onclick = () => { closeModal(); toSetup(); };
  });
  addEventListener('beforeunload', e => { if (running() && C.NET) { e.preventDefault(); e.returnValue = ''; } });
}

// ------------------------------------------------------------------ setup screen (M4 setup flow)
const GEN_DEFAULT = 'random';
let seats = [{ name: 'Vidi', controller: 'human', general: GEN_DEFAULT, start: '' }, { name: 'Marcus (AI)', controller: 'ai', difficulty: 'normal', general: GEN_DEFAULT, start: '' }];
const SEAT_COLORS = ['#c0392b', '#2471a3', '#2e8b57'], SEAT_COLOR_NAMES = ['red', 'blue', 'green'];
let pickSeat = 0;   // which seat picks its start on the map (Selected starts)
let rollOff = null; // Q110: Selected starts roll off first: {seed, n, order: seat indexes in turn order, rolls} (G.rollOffPreview), null = not rolled
// M12: an online game's seed gets a secret 128-bit salt, so a guest cannot find it by trying seeds against the public dice
// (the seed field holds a short number; the room code is known to every guest).
const seedNow = () => ($('#seed').value.trim() || 'game') + (C.NET?.role === 'host' && C.NET.salt ? '#' + C.NET.salt : '');
/** v31.11: a fresh random seed for a new game ('g' + a number up to 6 digits, as before). crypto.getRandomValues when available,
 * Math.random as the fallback — the seed is UI input only, the engine stays seeded and deterministic (same seed + same choices = same game). */
const freshSeed = () => {
  try { const a = new Uint32Array(1); crypto.getRandomValues(a); return 'g' + (a[0] % 1000000); }
  catch { return 'g' + Math.floor(Math.random() * 1e6); }
};
/** Q110: the pick order, reverse turn order (the last to move picks first); [] before the roll-off. */
const pickOrder = () => (rollOff && rollOff.n === seats.length && rollOff.seed === seedNow() ? [...rollOff.order].reverse() : []);
const decided = x => !!x.start || !!x.skip;
/** May seat i pick now? Only once the roll-off is done and every seat before it in the pick order has picked (or left it Random). */
const mayPick = i => { const o = pickOrder(); const k = o.indexOf(i); return k >= 0 && o.slice(0, k).every(j => decided(seats[j])); };
const nextPicker = () => pickOrder().find(j => !decided(seats[j])) ?? null;
/** Q110: the roll-off is for this seed and seat count only; changing either rolls again (and clears the picks made in the old order). */
function resetRollOff() { if (!rollOff) return; rollOff = null; seats.forEach(x => { x.start = ''; x.skip = false; x.side = ''; }); }
/** v28 batch 7 item 5: a 2-player game starts one player in the West and one in the East (4.g); the first picker chooses the side. */
const sidesOn = () => seats.length === 2 && !!data.rules.twoPlayerSides;
let genSeat = 0;    // which seat a click on a general card gives the general to (M8.1)
const setSeatCount = n => { if (n !== seats.length) resetRollOff(); while (seats.length < n) seats.push({ name: 'Livia (AI)', controller: 'ai', difficulty: 'normal', general: GEN_DEFAULT, start: '' }); while (seats.length > n) seats.pop(); pickSeat = Math.min(pickSeat, n - 1); genSeat = Math.min(genSeat, n - 1); renderSetup(); };
/** Why `id` cannot be seat i's start, with the picks of the seats before it in the pick order (Q110; the engine's validateSetup decides): null when it can. */
function startWhy(i, id) {
  const o = pickOrder(); const before = o.length ? o.slice(0, o.indexOf(i)) : seats.map((_, j) => j).filter(j => j !== i);
  // the earlier picks first and seat i last, so a clash is reported against seat i (validateSetup checks the seats in this order)
  const list = [...before, i, ...seats.map((_, j) => j).filter(j => j !== i && !before.includes(j))];
  const r = checkSetup(data, list.map(j => ({ name: 'x', controller: seats[j].controller === 'remote' ? 'human' : seats[j].controller, general: 'random', startProvince: j === i ? id : before.includes(j) ? seats[j].start : '', startSide: sidesOn() ? seats[j].side || undefined : undefined })), 'selected');
  const me = list.indexOf(i);
  const e = r.errors.find(x => x.seat === me && x.field === 'startProvince') ?? r.errors.find(x => x.seat === null && x.field === 'startProvince');
  return e ? e.message : null;
}
function renderSetup() {
  // v32.17 (#31): the seats table is rebuilt wholesale below, which destroys the focused field — remember it so focus
  // (and the caret) can be put back afterwards. Without this, typing a name while hosting loses focus every keystroke
  // (validate → syncRoom → room.configure → onSeat → renderSetup).
  const ae = document.activeElement;
  const focusBack = ae?.closest?.('#seats') && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT')
    ? { name: ae.name, start: ae.selectionStart ?? null, end: ae.selectionEnd ?? null } : null;
  document.body.className = 'screen-setup'; document.body.dataset.screen = 'setup'; applyTabsHidden(); renderNetBanner();
  if (setMap(mapWanted())) { rollOff = null; seats.forEach(x => { x.start = ''; x.skip = false; x.side = ''; }); }
  renderMapChoice();
  const ch = setupChoices(data); const mode = $('#startMode').value; const sel = mode === 'selected';
  const toggle = (i, v, label) => `<button type="button" class="segb ctl${seats[i].controller === v ? ' on' : ''}" data-seat="${i}" data-ctl="${v}" aria-pressed="${seats[i].controller === v}">${label}</button>`;
  const hosting = playWhere === 'host';
  if (!hosting) seats.forEach(x => { if (x.controller === 'remote') x.controller = 'human'; });
  renderOnline();
  const genOpts = i => `<option value="random" ${seats[i].general === 'random' ? 'selected' : ''}>Random general</option>` + ch.generals.map(g => {
    const by = seats.findIndex((x, j) => j !== i && x.general === g.id);
    return `<option value="${g.id}" ${seats[i].general === g.id ? 'selected' : ''} ${by >= 0 ? 'disabled' : ''}>${esc(g.name)}${by >= 0 ? ` (taken by ${esc(seats[by].name)})` : ''}</option>`;
  }).join('');
  const po = pickOrder();
  const startCell = i => { const may = mayPick(i); const k = po.indexOf(i);
    return `<td class="st"><button type="button" class="btn sm pickbtn${pickSeat === i && may ? ' on' : ''}" data-pick="${i}" ${may ? '' : 'disabled'} title="${!po.length ? 'Roll for turn order first (Q110)' : may ? `Pick this seat's start on the map (pick ${k + 1} of ${po.length})` : `Waits for the seats before it in the pick order`}">${po.length ? `<span class="pk">${k + 1}.</span> ` : ''}${seats[i].start ? '📍 ' + esc(prov(seats[i].start)) : '🎲 Random'}</button>
      <select name="start${i}" title="Fallback: choose from a list" ${may ? '' : 'disabled'}><option value="">Random for this seat</option>${ch.starts.map(x => { const why = x.id === seats[i].start ? null : startWhy(i, x.id); return `<option value="${x.id}" ${seats[i].start === x.id ? 'selected' : ''} ${why ? 'disabled' : ''}>${esc(x.name)}${why ? ' (not possible)' : ''}</option>`; }).join('')}</select></td>`; };
  $('#seats').innerHTML = `<tr><th></th><th>Name</th><th>Played by</th><th>AI level</th><th>General</th>${sel ? '<th>Start province</th>' : ''}</tr>` + seats.map((x, i) => `<tr class="seat" data-seat="${i}">
    <td><span class="sw" style="background:${SEAT_COLORS[i]}" title="${SEAT_COLOR_NAMES[i]}"></span></td>
    <td>${x.controller === 'remote' ? `<input name="name${i}" value="${attr(remoteName(i))}" size="12" readonly class="remote${remoteName(i) ? ' joined' : ''}" placeholder="waiting for a player…" aria-label="Seat ${i + 1}: online player">` : `<input name="name${i}" value="${attr(x.name)}" size="12" aria-label="Seat ${i + 1} name">`}</td>
    <td><span class="seg">${hosting ? toggle(i, 'human', 'You') + toggle(i, 'remote', 'Online') : toggle(i, 'human', 'Human')}${toggle(i, 'ai', 'AI')}</span></td>
    <td>${x.controller === 'ai' ? `<select name="dif${i}" aria-label="Seat ${i + 1} AI difficulty" title="Easy holds back against humans. Normal is the usual AI. Hard hunts the leader, holds key cards, attacks at better odds, and keeps garrisons."><option value="easy" ${x.difficulty === 'easy' ? 'selected' : ''}>Easy</option><option value="normal" ${x.difficulty !== 'easy' && x.difficulty !== 'hard' ? 'selected' : ''}>Normal</option><option value="hard" ${x.difficulty === 'hard' ? 'selected' : ''}>Hard</option></select>` : '<span class="small">—</span>'}</td>
    <td class="gcell"><select name="gen${i}" aria-label="Seat ${i + 1} general">${genOpts(i)}</select><button type="button" class="btn sm genseat${genSeat === i ? ' on' : ''}" data-genseat="${i}" title="Choose ${attr(x.name)}'s general from the cards below" aria-pressed="${genSeat === i}">🂠 cards</button></td>
    ${sel ? startCell(i) : ''}</tr>`).join('');
  $$('#seats input:not([readonly]), #seats select').forEach(el => el.oninput = el.onchange = () => {
    const i = +el.name.replace(/\D/g, ''); const k = el.name.replace(/\d/g, '');
    if (k === 'start') { setStart(i, el.value); return; }
    if (k === 'dif') { seats[i].difficulty = el.value; return; }   // v31.12: per-seat AI difficulty, no re-render needed
    seats[i][{ name: 'name', gen: 'general' }[k]] = el.value;
    if (k === 'name') { validate(); if (sel) renderStartPick(); } else renderSetup();
  });
  $$('#seats .ctl').forEach(b => b.onclick = () => {
    const i = +b.dataset.seat; seats[i].controller = b.dataset.ctl;
    if (b.dataset.ctl === 'ai' && !seats[i].difficulty) seats[i].difficulty = 'normal';   // v31.12: a seat turned AI gets a difficulty
    if (hosting && b.dataset.ctl === 'human') seats.forEach((y, j) => { if (j !== i && y.controller === 'human') y.controller = 'remote'; });   // one seat is You
    renderSetup();
  });
  $$('#seats .pickbtn').forEach(b => b.onclick = () => { if (!mayPick(+b.dataset.pick)) return; pickSeat = +b.dataset.pick; renderSetup(); });
  $$('#seats .genseat').forEach(b => b.onclick = () => { genSeat = +b.dataset.genseat; renderSetup(); });
  $$('#seats select[name^=gen]').forEach(el => el.addEventListener('focus', () => { const i = +el.name.slice(3); if (genSeat !== i) { genSeat = i; renderGenRow(); $$('#seats .genseat').forEach(b => { const on = +b.dataset.genseat === i; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); } }));
  renderGenRow();
  $('#pCountTxt').textContent = `Players: ${seats.length}`;
  $$('#pCount .segb').forEach(b => { const on = +b.dataset.n === seats.length; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  $('#addSeat').hidden = seats.length >= 3; $('#delSeat').hidden = seats.length <= 2;
  $('#startPick').hidden = !sel; $('.setupcard').classList.toggle('wide', sel);
  if (sel) renderStartPick();
  if (!$('#seed').value) $('#seed').value = 'g' + Math.floor(Math.random() * 1e6);
  let auto = null; try { auto = localStorage.getItem('imperator.autosave'); } catch { /* */ }
  $('#resumeAuto').hidden = !auto;
  let testAuto = null; try { testAuto = localStorage.getItem('imperator.autosave.test'); } catch { /* */ }   // v31.33: a test autosave never touches the real one
  const testAutoBtn = $('#resumeTestAuto'); if (testAutoBtn) { testAutoBtn.hidden = !testAuto; if (testAuto) { try { const o = JSON.parse(testAuto); testAutoBtn.textContent = `🧪 Resume test autosave (turn ${o.snapshot?.turn?.number ?? 0}, seed ${String(o.seed ?? '').split('#')[0]})`; } catch { /* keep the label */ } } }
  const tm = $('#testModeBtn'); if (tm) tm.hidden = playWhere !== 'local';   // v31.33: Test Mode is for games on this computer only
  const on = onlineSave(auto);   // M14: the autosave of an online game this browser hosted
  $('#resumeOnline').hidden = !on || playWhere === 'join';
  if (on) $('#resumeOnline').textContent = `🌐 Resume online game (room ${on.online.code}, turn ${on.snapshot?.turn?.number ?? 0})`;
  validate();
  if (focusBack) {   // v32.17 (#31): put focus (and the caret) back in the field the rebuild destroyed
    const el = document.querySelector(`#seats [name="${focusBack.name}"]`);
    if (el) {
      el.focus();
      if (focusBack.start !== null && el.setSelectionRange) { try { el.setSelectionRange(focusBack.start, focusBack.end); } catch { /* a select has no caret */ } }
    }
  }
}
/** M8.1 (Vidi 2026-10-22): the four General cards on the setup screen. A click gives the general to the seat marked "🂠 cards" (any seat,
 * Human or AI); ⓘ opens the full card and every perk in detail (text from data/generals.json via G.generalView). */
function renderGenRow() {
  const i = genSeat; const x = seats[i];
  $('#genHead').innerHTML = `<b>Generals</b> · click a card to give it to <span class="sw" style="background:${SEAT_COLORS[i]}"></span> <b>${esc(x.name || 'Seat ' + (i + 1))}</b> · ⓘ shows every perk in detail`;
  $('#genThumbs').innerHTML = data.generals.map(g => {
    const by = seats.findIndex(y => y.general === g.id);
    const why = by >= 0 && by !== i ? `${g.name} is taken by ${seats[by].name}` : null;
    return `<div class="gthumb${by === i ? ' mine' : ''}${why ? ' taken' : ''}" data-gen="${g.id}" style="${by >= 0 ? `--sc:${SEAT_COLORS[by]}` : ''}">
      <button type="button" class="gpick" data-gen="${g.id}" title="${attr(why ?? `Give ${g.name} to ${x.name}: ${g.text}`)}"><img src="${img('general.' + g.id)}" alt="${attr(g.name)} card"><b>${esc(g.name)}</b><small>${esc(G.generalCaption(data, g.id))}</small></button>
      ${by >= 0 ? `<span class="gby">${esc(seats[by].name)}</span>` : ''}<button type="button" class="gview" data-view="${g.id}" title="${attr(g.name)}: the full card and every perk" aria-label="View ${attr(g.name)}">ⓘ</button></div>`;
  }).join('');
  $$('#genThumbs .gpick').forEach(b => b.onclick = () => pickGeneral(genSeat, b.dataset.gen));
  $$('#genThumbs .gpick').forEach(b => b.onmouseenter = () => { const g = data.generalsById[b.dataset.gen]; $('#genHint').textContent = `${g.name}: ${g.text}`; });
  $$('#genThumbs .gview').forEach(b => b.onclick = () => openGeneralView(b.dataset.view, { setup: true }));
}
function pickGeneral(i, id) {
  const by = seats.findIndex((y, j) => j !== i && y.general === id);
  if (by >= 0) { SND.play('error_denied'); toast(`${data.generalsById[id].name} is taken by ${seats[by].name}: choose another or change ${seats[by].name}'s first`); return false; }
  seats[i].general = id; SND.play('card_flip');
  const next = seats.findIndex((y, j) => j > i && y.general === 'random'); if (next >= 0) genSeat = next;
  renderSetup(); return true;
}
/** The general view: the full card art and every perk (what it does, when, the numbers and the rules.md labels). Leaves the text column open for a footer. */
function generalViewHtml(id, top = '', advice = '') {
  const v = G.generalView(data, id); const ln = l => `<li>${esc(l.text)} <span class="rref">(${esc(l.rules)})</span></li>`;
  // v32.31: with the advice scroll, each perk is a collapsed <details> (Variant A mockup: the scroll sits under the collapsed perk text)
  const perks = advice
    ? `<div class="gvdetails">${v.intro.length ? `<details class="gvperk"><summary>${esc(v.name)}’s story</summary><ul class="gvintro">${v.intro.map(ln).join('')}</ul></details>` : ''}${v.perks.map(p => `<details class="gvperk" data-perk="${p.id}"><summary>${esc(p.name)}</summary><p class="when">When: ${esc(p.when)}</p><ul>${p.detail.map(ln).join('')}</ul></details>`).join('')}</div>`
    : `${v.intro.length ? `<ul class="gvintro">${v.intro.map(ln).join('')}</ul>` : ''}
    ${v.perks.map(p => `<section class="gvperk" data-perk="${p.id}"><h3>${esc(p.name)}</h3><p class="when">When: ${esc(p.when)}</p><ul>${p.detail.map(ln).join('')}</ul></section>`).join('')}`;
  return `<div class="cardbig"><img src="${img('general.' + id)}" alt="${attr(v.name)} card"></div><div class="txt gvtxt" id="genView" data-gen="${id}">${top}
    <h2>${esc(v.name)} <small>· ${esc(v.title)}</small></h2><p class="quote">“${esc(v.quote)}” <span class="rref">(${esc(v.rules)})</span></p>
    ${perks}
    <details class="gvcommon"><summary>Rules for every general</summary><ul>${v.common.map(ln).join('')}</ul></details>
    ${advice}
    <p class="small artnote">The text printed on the card art can be older than the rules; the text here is the current rules (rules.md, Q51).</p>`;
}
function openGeneralView(id, { setup = false, player = null } = {}) {
  SND.play('card_flip');
  let foot = '';
  if (setup) foot = `<div class="gvfoot">${seats.map((x, i) => { const by = seats.findIndex((y, j) => j !== i && y.general === id); const mine = x.general === id;
    return `<button type="button" class="btn sm ${mine ? 'gold' : ''}" data-give="${i}" ${by >= 0 ? `disabled title="taken by ${attr(seats[by].name)}"` : ''}><span class="sw" style="background:${SEAT_COLORS[i]}"></span> ${mine ? '✓ ' : ''}${esc(x.name)}${x.controller === 'ai' && !/\(AI\)/.test(x.name) ? ' (AI)' : ''}</button>`; }).join('')}</div>`;
  else if (player) foot = `<p class="small">${esc(player.name)}'s general${player.general?.at ? ', now in ' + esc(prov(player.general.at)) : ''}.</p>`;
  const acts = player && !setup && C.S ? `<div class="gvacts" id="gvActs" data-pid="${attr(player.id)}">${genActsHtml(player.id)}</div>` : '';   // v29 (batch 8): every button, reachable on an iPad
  // v32.31: in a game, the General card carries the general's advice scroll (advice only; public board information only)
  const advice = player && !setup && C.S ? adviceScrollHtml(generalAdvice(st(), data, player.id)) : '';
  openModal(generalViewHtml(id, acts, advice) + `${setup ? '<p class="small">Give this general to:</p>' : ''}${foot}<button class="btn gold" data-close>Close</button></div>`, { cls: 'genview' });
  $$('#modalBox [data-give]').forEach(b => b.onclick = () => { if (pickGeneral(+b.dataset.give, id)) closeModal(); });
  if (acts) wireActs($('#gvActs'), 'gv');
}
/** v29 (batch 8): the General popup's copy of the player section's buttons (same render and handler code, ids prefixed "gv"). */
function genActsHtml(pid) {
  const g = actsGate(pid);
  return `<div class="gvhead"><span class="sw" style="background:var(--${col(pid)})"></span> <b>${esc(pn(pid))}</b>: roll, draw and actions${g.live ? '' : ` <span class="gvwhy small">${esc(g.why)}</span>`}</div>${panelActsHtml(pid, 'gv')}${turnActsHtml(pid, 'gv')}`;
}
function refreshGenActs() {
  const ga = $('#gvActs'); if (!ga || !$('#ovModal').classList.contains('on')) return;
  ga.innerHTML = genActsHtml(ga.dataset.pid); wireActs(ga, 'gv');
}
const actsGate = pid => { const s = st(); return G.seatActsGate(s, pid, mineNow(), { who: s.phase === 'turn' || s.phase === 'setup' ? whoActs(s) : null, busy: C.busy }); };
/**
 * The start-province map picker (M8 item 6, Q110): first the roll-off (the engine's, shown with every die), then each seat clicks its start in
 * REVERSE turn order (the last to move picks first); impossible provinces are greyed with the rule's reason.
 */
function setStart(i, id) {
  seats[i].start = id; seats[i].skip = !id;
  const o = pickOrder(); for (const j of o.slice(o.indexOf(i) + 1)) if (seats[j].start && startWhy(j, seats[j].start)) { seats[j].start = ''; seats[j].skip = false; }   // a later pick this one rules out
  const nx = nextPicker(); if (nx !== null) pickSeat = nx;
  renderSetup();
}
function rollOffHtml() {
  if (!rollOff) return '';
  const nm = j => esc(seats[j].name || 'Seat ' + (j + 1)); const sw = j => `<span class="sw" style="background:${SEAT_COLORS[j]}"></span>`;
  return `<b>Roll-off</b> (one d10 each, highest goes first, ties roll again, 4.b): ${seats.map((x, j) => `${sw(j)} ${nm(j)} <span class="ro-die" data-seat="${j}">${rollOff.rolls[j].join(' → ')}</span>`).join(' · ')}<br>
    <b>Turn order:</b> <span id="roOrder">${rollOff.order.map((j, k) => `${k + 1}. ${sw(j)} ${nm(j)}`).join(' &nbsp;')}</span> · <b>Picks</b> in reverse: <span id="roPicks">${pickOrder().map(nm).join(' → ')}</span>`;
}
function renderStartPick() {
  const sp = data.map.map.tokenSpace; const po = pickOrder();
  if (rollOff && !po.length) resetRollOff();   // seed or seat count changed
  $('#spRollRes').innerHTML = rollOffHtml(); $('#spRollRes').hidden = !rollOff;
  if (!rollOff) {
    $('#spHead').innerHTML = `<b>Step 1:</b> roll for turn order. The last to move picks first. <button type="button" class="btn sm gold" id="spRoll">🎲 Roll for turn order</button>`;
    $('#spTokens').innerHTML = data.provinceIds.map(id => { const t = data.provincesById[id].token; const why = 'Roll for turn order first: the seats pick in reverse turn order (Q110).';
      return `<button type="button" class="sptok bad wait" data-id="${id}" data-why="${attr(why)}" title="${attr(why)}" style="left:${t.x / sp.w * 100}%;top:${t.y / sp.h * 100}%">${esc(prov(id))}</button>`; }).join('');
    $('#spRoll').onclick = () => { rollOff = G.rollOffPreview(data, { seed: seedNow(), n: seats.length }); seats.forEach(x => { x.start = ''; x.skip = false; x.side = ''; }); pickSeat = nextPicker() ?? 0; SND.play('dice_land'); renderSetup(); };
    $$('#spTokens .sptok').forEach(b => b.onclick = () => { $('#spWhy').textContent = b.dataset.why; $('#spWhy').classList.add('bad'); SND.play('error_denied'); });
    return;
  }
  if (!mayPick(pickSeat)) pickSeat = nextPicker() ?? po[po.length - 1];
  const i = pickSeat; const x = seats[i]; const k = po.indexOf(i);
  $('#spHead').innerHTML = `<span class="sw" style="background:${SEAT_COLORS[i]}"></span> <b>${esc(x.name || 'Seat ' + (i + 1))}</b> (${SEAT_COLOR_NAMES[i]}, pick ${k + 1} of ${po.length}), click your start province · <button type="button" class="btn sm" id="spRandom">🎲 Random for this seat</button>`;
  const owner = id => seats.findIndex(y => y.start === id);
  if (sidesOn() && !seats[po[0]].side) {   // v28 batch 7 item 5: the first picker (reverse turn order) chooses West or East first
    const f = po[0], tw = data.rules.twoPlayerSides;
    $('#spHead').innerHTML = `<span class="sw" style="background:${SEAT_COLORS[f]}"></span> <b>${esc(seats[f].name || 'Seat ' + (f + 1))}</b> picks first: choose your side (4.g) · <button type="button" class="btn sm gold" id="spWest" data-side="west">West</button> <button type="button" class="btn sm gold" id="spEast" data-side="east">East</button> <span class="small">The other player gets the other side.</span>`;
    $('#spTokens').innerHTML = data.provinceIds.map(id => { const t = data.provincesById[id].token; const sd = tw.west.includes(id) ? 'west' : tw.east.includes(id) ? 'east' : null;
      const why = sd ? `Choose West or East first; ${prov(id)} is in the ${sd === 'west' ? 'West' : 'East'}.` : `${prov(id)} is in neither side: no one starts there in a 2-player game (4.g).`;
      return `<button type="button" class="sptok bad wait${sd ? ' side-' + sd : ' noside'}" data-id="${id}" data-why="${attr(why)}" title="${attr(why)}" style="left:${t.x / sp.w * 100}%;top:${t.y / sp.h * 100}%">${esc(prov(id))}</button>`; }).join('');
    $$('#spHead [data-side]').forEach(b => b.onclick = () => { seats[f].side = b.dataset.side; seats[po[1]].side = b.dataset.side === 'west' ? 'east' : 'west'; SND.play('province_select'); renderSetup(); });
    $$('#spTokens .sptok').forEach(b => b.onclick = () => { $('#spWhy').textContent = b.dataset.why; $('#spWhy').classList.add('bad'); SND.play('error_denied'); });
    return;
  }
  if (sidesOn()) $('#spHead').insertAdjacentHTML('beforeend', ` <span class="small" id="spSide">${esc(x.name || 'Seat ' + (i + 1))} starts in the <b>${x.side === 'west' ? 'West' : 'East'}</b>. <button type="button" class="btn sm" id="spSideReset">Change sides</button></span>`);
  const sr = $('#spSideReset'); if (sr) sr.onclick = () => { seats.forEach(y => { y.side = ''; y.start = ''; y.skip = false; }); pickSeat = po[0]; renderSetup(); };
  $('#spTokens').innerHTML = data.provinceIds.map(id => {
    const t = data.provincesById[id].token; const o = owner(id); const why = !data.provincesById[id].startingEligible ? startWhy(i, id) : o >= 0 && o !== i ? `${prov(id)} is already ${seats[o].name}'s start.` : o === i ? null : startWhy(i, id);
    const cls = o >= 0 ? ' taken' : why ? ' bad' : ' ok';
    return `<button type="button" class="sptok${cls}" data-id="${id}" data-why="${attr(why ?? '')}" title="${attr(why ?? `Start ${x.name} in ${prov(id)}`)}" style="left:${t.x / sp.w * 100}%;top:${t.y / sp.h * 100}%;${o >= 0 ? `--sc:${SEAT_COLORS[o]}` : ''}">${esc(prov(id))}${o >= 0 ? `<small>${esc(seats[o].name)}</small>` : ''}</button>`;
  }).join('');
  $$('#spTokens .sptok').forEach(b => b.onclick = () => {
    const id = b.dataset.id;
    if (b.dataset.why) { $('#spWhy').textContent = b.dataset.why; $('#spWhy').classList.add('bad'); SND.play('error_denied'); return; }
    SND.play('province_select');
    $('#spWhy').textContent = 'Greyed provinces cannot be this seat\'s start (hover or click one to see why).'; $('#spWhy').classList.remove('bad');
    setStart(i, seats[i].start === id ? '' : id);
  });
  $$('#spTokens .sptok.bad').forEach(b => b.onmouseenter = () => { $('#spWhy').textContent = b.dataset.why; });
  $('#spRandom').onclick = () => setStart(i, '');
}
function renderMapChoice() {
  const ws = $('#winPickSel'); if (ws) ws.value = String(winTarget());   // v31.39: the win target (map default 8/11, or the start-screen pick)
  const rq = $('#romaReqChk'); if (rq) rq.checked = romaReq;   // v32.6 (12.o)
  const bq = $('#borrowChk'); if (bq) bq.checked = borrowAllowed;   // v32.14 (19.c)
  const an = $('#animSel'); if (an) an.value = animationsOn() ? '1' : '0';   // v32.19: Use animations (this browser's preference, default Yes)
  $$('#mapPick .segb').forEach(b => { const on = b.dataset.map === data.mapId; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  const fx = data.rules.fixedStarts?.[String(seats.length)];
  const sm = $('#startMode');
  if (fx) { if (!sm.disabled) { sm.dataset.was = sm.value; sm.value = 'random'; sm.disabled = true; } }
  else if (sm.disabled) { sm.disabled = false; sm.value = sm.dataset.was || 'random'; }
  $('#mapNote').innerHTML = (mapPick ? 'your choice' : `default for ${seats.length} players`) + (fx ? ` · <span id="fixedNote">${seats.length} players on ${esc(data.mapName)}: the starts are ${fx.map(prov).map(esc).join(', ')}; after the roll-off the highest roller picks first (21.f)</span>` : '');
}
function validate() {
  const mode = $('#startMode').value;
  const r = checkSetup(data, engineSeats().map(x => ({ ...x, startProvince: mode === 'selected' ? x.startProvince : undefined })), mode);
  $('#setupErrors').textContent = r.ok ? '' : r.errors.map(e => (e.seat !== null ? `Seat ${e.seat + 1}: ` : '') + e.message).join('\n');
  if (playWhere === 'host') syncRoom();
  const net = playWhere === 'host' ? hostReadiness() : null;
  if (net) $('#hostWhy').textContent = net.why ?? '';
  const ok = r.ok && (!net || net.ok) && playWhere !== 'join';
  $('#startGame').disabled = !ok; return ok;
}
/** The seats as the engine gets them: an Online seat is a 'human' controller named after its guest (M11). */
const remoteName = i => C.NET?.role === 'host' ? C.NET.room.seats[i]?.name ?? '' : '';
const engineSeats = () => seats.map((x, i) => ({ name: x.controller === 'remote' ? (remoteName(i) || `Guest ${i + 1}`) : x.name.trim(), controller: x.controller === 'remote' ? 'human' : x.controller, difficulty: x.controller === 'ai' ? (x.difficulty ?? 'normal') : undefined, general: x.general, startProvince: x.start || (x.skip ? 'random' : undefined), startSide: sidesOn() && $('#startMode').value === 'selected' ? x.side || undefined : undefined }));
function startGame() {
  if (!validate()) return;
  const mode = $('#startMode').value;
  setMap(data.mapId, winTarget());   // v31.39: the session is built on the dataset with the chosen win target, so config.winPrestige records it
  try {
    C.S = G.newSession(data, { seed: seedNow(), mode, seats: engineSeats().map(x => ({ ...x, startProvince: mode === 'selected' ? x.startProvince : undefined })), requiresRoma: romaReq, allowNativeBorrow: borrowAllowed, uiLabel: C.uiLabel });
    if (mode === 'selected' && pickOrder().length) C.S = G.playRollOff(C.S);   // Q110: already rolled on the setup screen (same seed, same dice): not asked again
  } catch (e) { $('#setupErrors').textContent = e.message; return; }
  if (C.NET?.role === 'host') { C.NET.me = G.stateOf(C.S).players[seats.findIndex(x => x.controller === 'human')].id; C.NET.room.start(G.stateOf(C.S).players.map(p => p.id)); }
  SND.play('deck_shuffle'); enterGame();
}

// ------------------------------------------------------------------ v31.33 Test Mode (local only: never an online game)
const testHost = () => ({
  dataForMap: id => datasetFor(id, winTargetFor(id)) ?? data,   // v31.39: a test game plays at the start screen's win target (or the map default)
  mapIds: Object.keys(datasets ?? {}),
  mapId: data.mapId,
  requiresRoma: () => romaReq,   // v32.6 (12.o): a test game inherits the start screen's Roma requirement, like the win target
  allowNativeBorrow: () => borrowAllowed,   // v32.14 (19.c): a test game inherits the start screen's borrowing toggle too
  img: id => img(id),
  toast: m => toast(m),
  sound: id => SND.play(id),
  onStartTest: session => { setData(session.data); C.S = session; closeTestSetup(true); SND.play('deck_shuffle'); enterGame(); },   // v31.39: the session's own dataset carries the win target — setMap(mapId) would drop it back to the map default
  onCancel: () => closeTestSetup(),
  getSession: () => C.S,
  applyTweak: fn => { const r = fn(C.S); if (!r.error) { C.S = r.session; render(); } return r; },
});
function openTestSetup() {
  if (playWhere !== 'local') { toast('Test Mode is for games on this computer'); return; }
  $('#setup').hidden = true; $('#testSetup').hidden = false;
  document.body.className = 'screen-test'; document.body.dataset.screen = 'test';
  renderTestSetupPage($('#testSetup'), testHost());
  SND.play('button_click');
}
function closeTestSetup(staying = false) {
  $('#testSetup').hidden = true; $('#testSetup').innerHTML = '';
  if (!staying) { $('#setup').hidden = false; renderSetup(); }
}
async function openTestPanel() {
  if (!C.S?.test) return;
  C.aiPaused = true; render();   // the AI waits while the panel is open
  const done = openModal(`<div class="ts-panelwrap"><h2>🧪 Test Setup <span class="ts-testbadge">TEST MODE</span></h2><p class="small">Game paused on turn ${st().turn.number} · seed ${C.S.seed.split('#')[0]}. Changes apply at once; nothing resets.</p><div id="tsPanel"></div><button class="btn gold" data-close>Apply &amp; resume game</button></div>`, { cls: 'testpanel' });
  renderTweakPanel($('#tsPanel'), testHost());
  await done;   // resolves when the panel closes (button, backdrop or Escape)
  C.aiPaused = false; render(); schedule();
}
function enterGame() {
  window.__imperatorMarkBooted?.();
  $('#toast').classList.remove('on');
  document.body.className = 'screen-game'; document.body.dataset.screen = 'game'; applyTabsHidden();
  closeBattlePop(); closeModal();
  C.viewer = null; for (const k of Object.keys(news)) delete news[k]; ab = null; bv = null; lastRoll = {}; overShown = false; C.aiPaused = false; selected = null; C.busy = false; chatLog.clear(); chatRendered = -1;   // v31.27: a new game starts with an empty chat (ephemeral, never saved)
  if (C.NET?.role === 'guest') for (const m of C.NET.client?.chatHistory ?? []) chatLog.add(m);   // v32.1 (Q240): a rejoin keeps the chat so far
  $('#ovOver').classList.remove('on'); clearBattle(); setTab('table');
  document.body.dataset.online = C.NET ? C.NET.role : '';
  if (C.NET?.role === 'host') netPush();
  autosave(); render(); schedule(); guard();
  elapsedStart(); if (elapsedTimer) clearInterval(elapsedTimer); elapsedTimer = setInterval(() => renderTop(), 30000);   // v32.6: keep the elapsed minutes in the top summary ticking while the game runs
}

// ------------------------------------------------------------------ M11: online play (host and join by room code; src/net/*)
// The host's page runs the engine and is the only one that rolls dice; guests send moves and render the views the host sends.
// C.NET: host {role, code, transport, room, me, inbox}; guest {role, code, transport, client, me, q, pending}
let playWhere = 'local';   // setup screen: 'local' (this computer) | 'host' | 'join'
const netMode = () => new URLSearchParams(location.search).get('net');   // 'local' = BroadcastChannel between tabs (tests, no network)
let peerLib = null;
function loadPeer() {
  if (window.peerjs?.Peer) return Promise.resolve(window.peerjs.Peer);
  return peerLib ??= new Promise((res, rej) => {
    let u = 'src/vendor/peerjs.min.js'; try { u = import.meta.resolve('../../vendor/peerjs.min.js'); } catch { /* */ }
    const sc = document.createElement('script'); sc.src = u;
    sc.onload = () => (window.peerjs?.Peer ? res(window.peerjs.Peer) : rej(new Error('The online module did not load.')));
    sc.onerror = () => { peerLib = null; rej(new Error('Could not load the online module (src/vendor/peerjs.min.js).')); };
    document.head.append(sc);
  });
}
async function makeTransport(opts) {
  if (netMode() === 'local') return createBroadcastTransport();
  if (netMode() === 'fakepeer') return createPeerTransport((await import('../../net/fakepeer.js')).FakePeer, opts);   // v30.5.1: fakepeer = the PeerJS path's size rule, between tabs (tests)
  const iceServers = opts?.iceServers ?? await loadIceServers();
  return createPeerTransport(await loadPeer(), { ...opts, iceServers });
}
const joinLink = (code, was = null) => `${location.origin}${location.pathname}?join=${code}${was ? '&was=' + was : ''}${netMode() ? '&net=' + netMode() : ''}`;
const SEAT_TOKEN_KEY = 'imperator.online.seat';
let joinWas = '';   // M14: ?was=OLD in a join link: the host resumed the game under a new code
const newSalt = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');

function setPlayWhere(w) {
  if (w === playWhere) return;
  SND.play('button_click');
  if (playWhere === 'host' || playWhere === 'join') netLeave();
  playWhere = w;
  if (w === 'host') {
    if (!seats.some(x => x.controller === 'human')) seats[0].controller = 'human';
    let you = false; seats.forEach(x => { if (x.controller === 'human') { if (you) x.controller = 'remote'; you = true; } });
    if (!seats.some(x => x.controller === 'remote')) { const j = seats.findIndex(x => x.controller !== 'human'); seats[j >= 0 ? j : 1].controller = 'remote'; }
    openHost();
  }
  renderSetup();
}
function renderOnline() {
  $$('#playWhere .segb').forEach(b => { const on = b.dataset.where === playWhere; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  const card = $('.setupcard'); card.classList.toggle('joining', playWhere === 'join'); card.classList.toggle('hosting', playWhere === 'host');
  $('#hostBox').hidden = playWhere !== 'host'; $('#joinBox').hidden = playWhere !== 'join';
  $('#startGame').hidden = playWhere === 'join';
  document.body.dataset.joining = playWhere === 'join' ? '1' : '';   // M14: no Save / Load in the top bar while joining (a guest has nothing to save)
  if (playWhere === 'host') {
    seats.forEach((x, i) => { if (x.controller === 'remote') x.name = remoteName(i) || `Online ${i + 1}`; });
    const code = C.NET?.role === 'host' ? C.NET.code : null;
    $('#hostCode').textContent = code ?? '…'; $('#hostLink').value = code ? joinLink(code) : ''; $('#hostCopy').disabled = !code;
    syncRoom();
  }
}
const syncRoom = () => { if (C.NET?.role === 'host' && document.body.dataset.screen === 'setup') C.NET.room.configure(seats.map(x => ({ kind: x.controller === 'remote' ? 'remote' : x.controller === 'ai' ? 'ai' : 'local', name: x.name.trim() || 'Host' }))); };
/** Can the host start? Every Online seat needs its player (connected), and exactly one seat is the host's own. */
function hostReadiness() {
  if (C.NET?.role !== 'host') return { ok: false, why: $('#hostStatus').dataset.err ? '' : 'Opening the room…' };
  if (seats.filter(x => x.controller === 'human').length !== 1) return { ok: false, why: 'Mark exactly one seat as You (this computer).' };
  if (!seats.some(x => x.controller === 'remote')) return { ok: false, why: 'Mark at least one seat as Online, or play on this computer instead.' };
  const wait = C.NET.room.seats.filter(x => x.kind === 'remote' && !(x.token && x.connected)).length;
  return wait ? { ok: false, why: `Waiting for ${wait} player${wait > 1 ? 's' : ''} to join: send them the code ${C.NET.code} or the link.` } : { ok: true, why: 'Everyone is here: press Start game.' };
}
async function openHost() {
  const st0 = $('#hostStatus'); st0.textContent = 'Opening a room…'; st0.dataset.err = '';
  let lastErr = null;
  for (let k = 0; k < 4 && playWhere === 'host' && !C.NET; k++) {
    const code = roomCode();
    let t; try { t = await makeTransport(); await t.open({ role: 'host', code }); }
    catch (e) { lastErr = e; try { t?.close(); } catch { /* */ } if (e.code === 'ROOM_TAKEN') continue; break; }
    if (playWhere !== 'host') { t.close(); return; }
    hostNet(t, code, newSalt());
    st0.textContent = 'Room open. Send the code or the link to the other players; they choose "Join with a code".';
    renderSetup(); return;
  }
  if (!C.NET && playWhere === 'host') { st0.textContent = lastErr?.message ?? 'Could not open a room.'; st0.dataset.err = '1'; validate(); }
}
function hostNet(t, code, salt) {
  C.NET = { role: 'host', code, transport: t, me: null, inbox: [], salt };
  C.NET.room = new HostRoom({ transport: t, build: C.uiLabel, code, seats: [], data: () => C.S?.data ?? data, hooks: {   // v31.3: the game's map
    onSeat: () => queueMicrotask(() => { if (!C.NET) return; if (document.body.dataset.screen === 'setup') renderSetup(); else if (C.S) { render(); autosave(); } }),
    onAct: (i, action, reply, fresh) => { C.NET.inbox.push({ i, action, reply, fresh }); if (!C.busy) hostDrain(); else nudgeHost(i); },
    // v30.5.1: a device took a free seat with the room code (an AI seat goes back to a player at once)
    onWantState: room => { if (C.NET?.room === room && C.S) netPush(); },   // v30.5.1: a seat came into a resumed game before any move
    onClaimed: (room, i, info) => queueMicrotask(() => { if (C.NET?.room !== room || !C.S) return; if (info?.wasAI) seatBack(i);
      toast(`A player joined with the room code and plays ${st().players[i]?.name ?? 'a seat'}`); render(); }),
    onJoinRequest: (room, req) => queueMicrotask(() => { if (C.NET?.room !== room) return; toast(`${req.name} is trying to join`); showJoinAsk(room, req); }),
    onJoinGone: (room, peer) => { if (C.NET?.room === room) hideJoinAsk(peer); },
    onLeft: (room, i, name) => { if (C.NET?.room === room) toast(`${name} disconnected`); },
    // v31.27 (Update 2): a guest's chat line arrived: show it here, then relay it to every guest (including its sender).
    onChat: (room, m) => { if (C.NET?.room !== room) return; addChat(m); room.broadcastChat(m); },
  } });
  C.NET.ping = setInterval(() => { if (!C.NET?.quiet) C.NET?.room?.tick(); }, PING_MS);   // quiet: tests only (a host that stops answering)
  return C.NET;
}
/** M14: an autosave (or save file) of an online game this browser hosted: it has the room (code, seats, guest tokens). */
function onlineSave(text) { try { const o = typeof text === 'string' ? JSON.parse(text) : text; return o?.online?.room?.seats && o.snapshot?.phase !== 'finished' ? o : null; } catch { return null; } }
/** M14: "Resume online game": the host reopens its room from a save, under the same code if it is free (else a new one, with a link),
 *  restores the seats and their tokens, and the guests' pages reconnect to their seats by themselves. */
async function resumeOnline(obj) {
  const show = m => { const el = $('#ldErr') ?? $('#setupErrors'); if (el) el.textContent = m; else toast(m); };
  const mid = G.saveMapId(obj); if (!datasets[mid]) { show(`This save is for a map this build does not have (${mid}).`); return false; }
  setMap(mid, G.saveWinPrestige(obj));   // v31.3: Large Map 2 online too — v31.39: at the save's own win target
  let ns; try { ns = G.readSave(obj, data); } catch (e) { show(e.message); return false; }
  const on = obj.online; netLeave(); clearTimeout(C.aiTimer);
  playWhere = 'host'; show('Reopening the room…');
  let t = null, code = null, err = null;
  for (let k = 0; k < 5 && !t; k++) {
    const c = k === 0 ? on.code : roomCode();
    let x; try { x = await makeTransport(k === 0 ? { timeoutMs: 25000 } : undefined); await x.open({ role: 'host', code: c, reclaim: k === 0 }); t = x; code = c; }
    catch (e) { err = e; try { x?.close(); } catch { /* */ } if (e.code !== 'ROOM_TAKEN') break; }
  }
  if (!t) { playWhere = 'local'; show('Could not reopen the room: ' + (err?.message ?? 'no network')); renderSetup(); return false; }
  try {
  hostNet(t, code, on.salt ?? newSalt());
  C.NET.room.restore({ ...on.room, code, started: true }); C.NET.me = on.me;   // v30.5.1: a resumed game is past the lobby, always
  C.S = ns; netPush(); closeModal(); enterGame();   // v30.5.1: the room holds the whole current state from the start (every join gets it)
  } catch (e) { show(e?.stack || e?.message || String(e)); window.__imperatorBootError?.(e); return false; }
  if (code === on.code) toast(`Online game resumed: room ${code}. Your friends' pages reconnect by themselves.`);
  else openModal(`<div class="ask" id="resumedNew"><h2>Resumed under a new code</h2><p>The old room code <b>${esc(on.code)}</b> is taken, so the game is open under <b class="roomcode" id="resumedCode">${esc(code)}</b>.</p>
    <p>Send this link to your friends (their seats are kept; a page still trying the old code can also type the new one):</p><p><input id="resumedLink" readonly size="52" value="${attr(joinLink(code, on.code))}"> <button class="btn sm" id="resumedCopy">Copy link</button></p><button class="btn gold" data-close>OK</button></div>`);
  if ($('#resumedCopy')) $('#resumedCopy').onclick = () => navigator.clipboard?.writeText($('#resumedLink').value).then(() => toast('Link copied'), () => $('#resumedLink').select());
  return true;
}
/** One guest move at a time, when the host's page is not busy animating (they queue meanwhile). */
async function hostDrain() {
  if (C.NET?.role !== 'host' || C.busy || !C.S || !C.NET.inbox.length) return;
  const { action, reply, fresh } = C.NET.inbox.shift();
  if (fresh && !fresh()) reply({ code: 'STALE', message: 'The game moved on before your move arrived; choose again.' });   // v26.1: a re-sent copy
  else await apply(action, { remote: reply });
  if (C.NET?.inbox.length && !C.busy) hostDrain();
}
/** v26.1: a guest's move arrived while this host page is busy (an animation, or a popup waiting for OK): a hidden page closes its
 *  popup at once (nobody is looking, and the guest must not wait for it); a visible one tells the host to click OK. */
function nudgeHost(i) {
  if (!C.NET || C.NET.role !== 'host' || !C.S) return;
  if (document.hidden) { if (modalDone) closeModal(); if (bpDone) closeBattlePop(); return; }
  if (document.body.dataset.popup || modalDone || bpDone) toast(`${st().players[i]?.name ?? 'A guest'} has moved and is waiting: click OK to go on`);
}
/** After each step on the host: every guest gets its view and its legal moves. */
function netPush() {
  if (C.NET?.role !== 'host' || !C.S) return;
  const c = current(C.S); C.NET.room.update({ seq: C.S.steps.length, state: c.state, events: c.events ?? [], by: c.action?.playerId ?? null });
}
/** The host's "→ AI" button: a dropped or away player's seat is played by the AI from now on. */
function seatToAI(i) {
  if (C.NET?.role !== 'host' || !C.S) return;
  const s = st(); const pid = s.players[i]?.id; const nm = s.players[i]?.name;
  if (!window.confirm(`Give ${nm}'s seat to the AI? (You can give it back when ${nm} is connected again.)`)) return;
  if (!C.NET.room.seatToAI(i)) return;
  const c = current(C.S);
  C.S = { ...C.S, steps: [...C.S.steps.slice(0, -1), { ...c, state: { ...c.state, players: c.state.players.map(p => (p.id === pid ? { ...p, controller: 'ai' } : p)) } }] };
  C.NET.room.update({ seq: C.S.steps.length, state: full(), events: [], by: null });
  toast(`${nm} is now played by the AI`); autosave(); render(); schedule();
}
/** M14: the reverse: a seat the AI took over goes back to its friend, who is connected again. */
function seatBack(i) {
  if (C.NET?.role !== 'host' || !C.S) return;
  const s = st(); const pid = s.players[i]?.id; const nm = s.players[i]?.name;
  if (!C.NET.room.seatBack(i)) { toast(`${nm} is not connected: the seat stays with the AI`); return; }
  const c = current(C.S);
  C.S = { ...C.S, steps: [...C.S.steps.slice(0, -1), { ...c, state: { ...c.state, players: c.state.players.map(p => (p.id === pid ? { ...p, controller: 'human' } : p)) } }] };
  C.NET.room.update({ seq: C.S.steps.length, state: full(), events: [], by: null });
  toast(`${nm} plays their seat again`); autosave(); render(); schedule();
}
const reseatBtn = () => '';   // v30.5.1: no per-seat links any more: the room code alone lets a player take a free seat
/** v32.11 (Vidi 2026-11-28): the AI badge on a player's panel cycles that seat's skill Easy → Normal → Hard, mid-game. The AI
 * reads its difficulty live on every move (ai.js difficultyOf), so the next move already uses the new level. Local games and
 * the online host can change it; a guest cannot (their autosave is a no-op and the host owns the state). The change is a
 * state edit, not an action: it follows the seatToAI pattern (rebuild the last step, push to guests, autosave). */
const DIF_CYCLE = ['easy', 'normal', 'hard'];
function cycleDifficulty(pid) {
  if (!C.S || C.NET?.role === 'guest') return;
  const p = full().players.find(x => x.id === pid);
  if (!p || p.controller !== 'ai') return;
  const next = DIF_CYCLE[(DIF_CYCLE.indexOf(p.difficulty) + 1) % DIF_CYCLE.length];
  const c = current(C.S);
  C.S = { ...C.S, steps: [...C.S.steps.slice(0, -1), { ...c, state: { ...c.state, players: c.state.players.map(x => (x.id === pid ? { ...x, difficulty: next } : x)) } }] };
  if (C.NET?.role === 'host') netPush();
  toast(`${p.name} is now ${aiDifficultyLabel(next)} (AI skill changed mid-game)`);
  autosave(); render(); schedule();
}
function netBadge(pid) {
  if (!C.NET || !C.S) return '';
  const i = st().players.findIndex(p => p.id === pid);
  if (pid === C.NET.me) return '<span class="netst you" title="This computer">you</span>';
  const seat = C.NET.role === 'host' ? C.NET.room.seats[i] : C.NET.client.lobby?.seats?.[i];
  if (seat?.kind === 'ai' && (seat.token || seat.returnable)) {   // M14: a guest's seat the AI plays for now
    const on = C.NET.role === 'host' ? !!(seat.connected && seat.peer) : !!seat.guestConnected;
    return `<span class="netst ${on ? 'on' : 'away'}" title="The AI plays this seat for now; its player is ${on ? 'connected' : 'not connected'}">AI · ${on ? 'player online' : 'player away'}</span>`
      + (C.NET.role === 'host' && st().phase !== 'finished' && on ? `<button type="button" class="btn sm toai back" data-seatback="${i}" title="Give the seat back to its player">← back</button>` : '') + reseatBtn(i);
  }
  if (!seat || seat.kind !== 'remote') return seat?.kind === 'local' ? '<span class="netst host" title="The host plays this seat">host</span>' : '';
  const on = seat.connected;
  return `<span class="netst ${on ? 'on' : 'away'}" title="${on ? 'Connected' : 'Not connected (or not answering)'}">● ${on ? 'online' : 'away'}</span>`
    + (C.NET.role === 'host' && st().phase !== 'finished' ? `<button type="button" class="btn sm toai" data-toai="${i}" title="Let the AI play this seat (you can give it back later)">→ AI</button>` : '') + reseatBtn(i);
}
function netLeave() {
  if (!C.NET) return;
  const n = C.NET; C.NET = null; clearInterval(n.ping); renderNetBanner();
  // M14: HOST_LEFT lets the guests wait and reconnect (the host may resume from its save); a finished game says GAME_OVER (final)
  try { if (n.role === 'host') n.room.close(C.S && G.stateOf(C.S).phase === 'finished' ? 'GAME_OVER' : 'HOST_LEFT'); else n.client.leave(); } catch (e) { console.warn('leave', e); }
  document.body.dataset.online = '';
}

// guest side
const joinPickClear = () => document.getElementById('joinPick')?.remove();
async function joinGame() {
  // v30.5: a pasted link or "CODE-CLAIM" is read; every saved seat token goes in the hello (a typed new code after the host resumed)
  const p = parseJoin($('#joinCode').value); if (p.claim) joinClaim = p.claim; if (p.was) joinWas = p.was;
  const code = p.code; $('#joinCode').value = code; const name = $('#joinName').value.trim().slice(0, 20);
  const say = (m, bad = false) => { $('#joinStatus').textContent = m; $('#joinStatus').classList.toggle('bad', bad); };
  if (code.length < 4) { say('Type the room code the host sent you (6 letters/digits).', true); return; }
  if (!name) { say('Type your name first.', true); $('#joinName').focus(); return; }
  try { localStorage.setItem('imperator.online.name', name); } catch { /* */ }
  netLeave(); joinPickClear(); say('Connecting…'); $('#joinGo').disabled = true;
  const store = lsx(); const own = seatFor(store, code) ?? (joinWas ? seatFor(store, joinWas) : null);   // M14: ?was=OLD: the same game under a new code
  const token = own?.token ?? null; const tokens = tokensFor(store, code, joinWas).filter(x => x !== token); const claim = joinClaim; const was = joinWas;
  let t; try { t = await makeTransport(); } catch (e) { say(e.message, true); $('#joinGo').disabled = false; return; }
  const n = { role: 'guest', code, transport: t, me: null, q: [], pending: false, shown: null, healOff: 0 };
  const inGame = () => C.S && document.body.dataset.screen === 'game';
  n.client = new GuestClient({ transport: t, makeTransport, build: C.uiLabel, name, token, tokens, claim, data, hooks: {
    onHold: () => { if (C.NET === n) say('Waiting for the host to give you a seat…'); },
    onChat: (c, m) => { if (C.NET === n) addChat(m); },   // v31.27 (Update 2): a chat line relayed by the host (including our own)
    onChatLog: (c, list) => { if (C.NET !== n) return; chatLog.clear(); for (const m of list) chatLog.add(m); chatRendered = -1; try { if (C.S && st()) renderChat(); } catch { /* no view yet: shown when the game opens */ } },   // v32.1 (Q240): the chat so far, on a rejoin
    onWelcome: (c, m) => { n.code = c.code; if (C.NET === n) { pendDone(); joinPickClear(); } else n.pending = false; rememberSeat(store, c.code, { token: m.token, seat: m.seat, name: m.name, was: was || null }); if (claim) joinClaim = null;
      if (!inGame()) say(`Joined room ${c.code} as ${m.name} (seat ${m.seat + 1}, ${SEAT_COLOR_NAMES[m.seat]}). ${m.started ? 'Loading the game in progress…' : 'Waiting for the host to start…'}`); },
    // v30.5.1: welcomed into a game in progress but no game state came: never sit silently (the client keeps asking too)
    onNoState: c => { if (C.NET !== n) return;
      if (inGame()) { toast('Waiting for the game from the host… asking again'); return; }
      $('#joinGo').disabled = false; say('The game did not arrive from the host. Asking again… Press Retry, or check the host is online.', true);
      const el = document.createElement('div'); el.id = 'joinPick'; el.className = 'joinpick'; el.style.margin = '6px 0';
      el.innerHTML = '<button type="button" class="btn" data-retry>Retry</button>'; joinPickClear(); $('#joinStatus').after(el);
      el.querySelector('[data-retry]').onclick = () => { if (C.NET !== n) return; say('Asking the host for the game again…'); c.retryState(); }; },
    // v30.5.1: a game in progress with several free seats: "Which player are you?" (the player names; one click joins that seat)
    onPick: (c, seats) => { if (C.NET !== n) return; $('#joinGo').disabled = false; say('This game is already running. Which player are you?');
      const el = document.createElement('div'); el.id = 'joinPick'; el.className = 'joinpick'; el.style.margin = '6px 0';
      el.innerHTML = seats.map(x => `<button type="button" class="btn" data-pick="${x.i}">${esc(x.name)} <span class="small">(${x.ai ? 'AI now' : 'offline'})</span></button>`).join(' ');
      joinPickClear(); $('#joinStatus').after(el);
      el.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { if (C.NET !== n) return; const i = +b.dataset.pick; joinPickClear(); say(`Joining as ${seats.find(x => x.i === i)?.name ?? 'that player'}…`); c.pick(i); }); },
    // v31.3: a long full sync (a Large Map 2 game: ~50-60 pieces) shows how far it is
    onProgress: (c, got, of) => { if (C.NET !== n) return; document.body.dataset.receiving = `${got}/${of}`; const t = `Receiving game… ${got}/${of}`;
      if (!inGame()) say(t); else if (of >= 8) toast(t); },   // in a game only a long sync (a rejoin / resync), not every move's 2-3 pieces
    onLobby: (c, m) => { if (C.NET === n) renderGuestLobby(m); if (C.S && C.NET === n) render(); },
    onUpdate: (c, u) => { if (C.NET !== n) return; document.body.dataset.receiving = ''; n.me = u.you.playerId; n.q.push(u); if (document.querySelector('#joinPick [data-retry]')) joinPickClear(); if (u.state?.phase === 'finished') forgetSeat(store, n.code); if (!inGame()) { guestEnter(); } else guestDrain(); },
    onReject: (c, m) => { if (C.NET !== n) return;
      if (!inGame()) { say(m.message, true); return; }
      pendDone(); if (m.code !== 'STALE') { SND.play('error_denied'); toast(m.message); } render(); },
    onBye: (c, r) => { if (C.NET !== n) return;
      if (r === 'HOST_LEFT' && !c.ended) return;   // M14: not final: the host may resume the game; the client reconnects (onStatus)
      if (['BUILD_MISMATCH', 'FULL', 'STARTED', 'NO_FREE_SEAT'].includes(r)) { if (r === 'STARTED' || r === 'NO_FREE_SEAT') forgetSeat(store, n.code || code); $('#joinGo').disabled = false; joinPickClear(); netLeave(); return; }
      if (r === 'NO_ANSWER') { $('#joinGo').disabled = false; netLeave(); say(JOIN_END_TEXT.NO_ANSWER, true); return; }   // v30.5: never a silent "Connecting…"
      if (r === 'DECLINED') { $('#joinGo').disabled = false; netLeave(); say(JOIN_END_TEXT.DECLINED, true); return; }
      if (r === 'GAME_OVER') forgetSeat(store, n.code);
      if (r === 'GAME_OVER' && inGame()) { n.lost = 'The game is over; the host closed the room.'; renderNetBanner(); return; }
      netLost(r === 'SEAT_REMOVED' ? 'The host removed your seat.' : r === 'REPLACED' ? 'You joined this game from another tab; this tab is disconnected.' : 'The host ended the connection.'); },
    onHostGone: () => { if (C.NET === n) netLost('Lost the connection to the host.'); },
    onStatus: (c, status, info) => { if (C.NET !== n) return;
      n.status = status; n.info = info; (n.statuses ??= []).push(status + (info.why ? ':' + info.why : ''));
      if (status === 'reconnecting' || status === 'lost') pendDone();
      if (status === 'connected' && info.rejoined) { if (inGame()) toast('Reconnected: you are back in your seat'); else say(`Reconnected to room ${c.code}.`); }
      if (!inGame() && status === 'reconnecting') say(`Lost the host (${whyText(info.why)}). Reconnecting… (try ${info.attempt} of ${info.of})`, true);
      if (!inGame() && status === 'lost') { say('Could not reach the host. Press Join to try again.', true); $('#joinGo').disabled = false; netLeave(); return; }
      renderNetBanner(); if (inGame()) render(); },
  } });
  C.NET = n;
  n.ping = setInterval(() => { n.client.tick(); try { guestHeal(); } catch (e) { console.warn('heal', e); } }, 2000);
  try { await n.client.join(code); } catch (e) { if (C.NET === n) netLeave(); say(JOIN_END_TEXT[e?.code] ?? e.message, true); $('#joinGo').disabled = false; return; }
}
/** M14: the online strip in the game: for the host, the room code and its link; for a guest, the link to the host (reconnecting,
 *  the host away, given up, or the seat played by the AI for now). body[data-net-status] is for tests. */
function showJoinAsk(room, req) {
  window.__imperatorMarkBooted?.();
  let box = $('#joinAsk');
  if (!box) { box = document.createElement('div'); box.id = 'joinAsk'; box.className = 'joinask'; document.body.append(box); }
  const row = document.createElement('div'); row.className = 'joinrow'; row.dataset.peer = req.peer;
  const tag = s => s.yours ? 'their seat' : s.ai ? 'AI' : s.open ? 'open' : 'away';
  row.innerHTML = `<b>${esc(req.name)} wants to join</b><div class="joinseats">${req.seats.map(s => `<button type="button" class="btn${s.i === req.suggested ? ' gold' : ''}" data-seat="${s.i}">${esc(s.name)} <span class="small">(${tag(s)})</span></button>`).join(' ') || '<span class="small">No seat can be given.</span>'}</div><button type="button" class="btn" data-decline>Decline</button>`;
  box.append(row); box.hidden = false;
  const gone = () => { row.remove(); if (!box.children.length) box.hidden = true; };
  row.querySelectorAll('[data-seat]').forEach(b => b.onclick = () => { if (room.assign(req.peer, +b.dataset.seat)) gone(); });
  row.querySelector('[data-decline]').onclick = () => { room.decline(req.peer); gone(); };
}
function hideJoinAsk(peer) {
  const box = $('#joinAsk'); if (!box) return;
  [...box.children].filter(el => el.dataset.peer === peer).forEach(el => el.remove());
  if (!box.children.length) box.hidden = true;
}
function renderNetBanner() {
  const el = $('#netBanner'); if (!el) return;
  const game = C.S && document.body.dataset.screen === 'game';
  if (!C.NET || !game) { el.hidden = true; el.innerHTML = ''; document.body.dataset.netStatus = ''; return; }
  if (C.NET.role === 'host') {
    const away = C.NET.room.seats.filter(x => x.token && !x.connected).map(x => x.name || 'a guest');
    document.body.dataset.netStatus = 'host';
    el.className = 'netbanner host'; el.hidden = false;
    el.innerHTML = `🌐 Room <b class="roomcode" id="nbRoom">${esc(C.NET.code)}</b> <button type="button" class="btn sm" id="nbCopy" title="${attr(joinLink(C.NET.code))}">Copy link</button>${away.length ? ` <span class="nbaway">${esc(away.join(', '))} ${away.length > 1 ? 'are' : 'is'} away</span>` : ''}`;
    $('#nbCopy').onclick = () => navigator.clipboard?.writeText(joinLink(C.NET.code)).then(() => toast('Link copied'), () => toast(joinLink(C.NET.code)));
    return;
  }
  const c = C.NET.client; const status = C.NET.lost ? 'ended' : c.status === 'connected' && c.hostAway ? 'hostAway' : c.status === 'connected' && c.ai ? 'ai' : c.status === 'connected' && C.NET.pending && C.NET.slow ? 'waiting' : c.status;
  document.body.dataset.netStatus = status;
  const i = C.NET.info ?? {};
  let html = '';
  if (status === 'reconnecting') html = `<span class="spin">⟳</span> <b>Reconnecting…</b> Lost the host (${esc(whyText(i.why))}). Try ${i.attempt} of ${i.of}, next in ${Math.max(1, Math.round((i.inMs ?? 0) / 1000))} s. Your seat is kept. <button type="button" class="btn sm" id="nbNow">Try now</button> <span class="small">new code?</span> <input id="nbCode" size="7" maxlength="16" placeholder="${attr(c.code)}" spellcheck="false" aria-label="A new room code from the host"> <button type="button" class="btn sm" id="nbLeave">Leave</button>`;
  else if (status === 'lost') html = `<b>Could not reach the host.</b> Your seat is kept: if the host resumed under a new code, type it: <input id="nbCode" size="8" maxlength="16" placeholder="${attr(c.code)}" spellcheck="false"> <button type="button" class="btn sm gold" id="nbNow">Try again</button> <button type="button" class="btn sm" id="nbLeave">Leave</button>`;
  else if (status === 'hostAway') html = `<b>The host is not answering</b> (away, or their tab is in the background) for ${Math.round(HOST_AWAY_MS / 1000)}+ s. Waiting… your seat is kept.`;
  else if (status === 'waiting') html = `<span class="spin">⟳</span> <b>Syncing…</b> Your move was sent: waiting for the host to answer. Their page may be showing a popup (they must click OK) or be in the background. You can make your move again in ${Math.round(PEND_RETRY_MS / 1000)} s if nothing happens.`;
  else if (status === 'ai') html = `The host gave your seat to the <b>AI</b> for now. Stay on this page: the host can give it back to you.`;
  else if (status === 'connected' && C.NET.pending) html = '<span class="spin">⟳</span> <b>Syncing…</b> <span class="small">waiting for the host to confirm your move</span>';   // v32.1 (Q238): the post-roll pause is never silent
  const typed = $('#nbCode')?.value ?? '', focused = document.activeElement?.id === 'nbCode';   // a re-render keeps a half-typed code
  el.hidden = !html; el.className = 'netbanner ' + status; el.innerHTML = html;
  if ($('#nbCode') && typed) { $('#nbCode').value = typed; if (focused) $('#nbCode').focus(); }
  if ($('#nbCode')) $('#nbCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('#nbNow')?.click(); });
  if ($('#nbNow')) $('#nbNow').onclick = () => { const v = normCode($('#nbCode')?.value || ''); c.retryNow(v.length >= 4 ? v : null); };
  if ($('#nbLeave')) $('#nbLeave').onclick = () => { if (!running() || window.confirm(leaveText())) toSetup(); };
}
function renderGuestLobby(m) {
  const rows = (m.seats ?? []).map(x => `<li><span class="sw" style="background:${SEAT_COLORS[x.i]}"></span> <b>${esc(x.kind === 'remote' ? x.name || 'waiting for a player…' : x.name)}</b> <span class="small">${x.kind === 'local' ? '(host)' : x.kind === 'ai' ? '(AI)' : x.taken ? (x.connected ? '(online)' : '(away)') : ''}${C.NET?.client?.seat === x.i ? ' ← you' : ''}</span></li>`).join('');
  $('#guestLobby').innerHTML = rows ? `<b>Players</b><ul>${rows}</ul><p class="small">The host chooses the generals and the start provinces, then starts the game.</p>` : '';
}
function netLost(msg) {
  const n = C.NET; if (!n) return;
  if (!C.S || document.body.dataset.screen !== 'game') { $('#joinStatus').textContent = msg; $('#joinStatus').classList.add('bad'); $('#joinGo').disabled = false; C.NET = null; try { n.transport.close(); } catch { /* */ } return; }
  n.lost = msg; document.body.dataset.netLost = '1'; render();
  openModal(`<div class="ask" id="netLostBox"><h2>Disconnected</h2><p>${esc(msg)}</p><button class="btn gold" data-close>OK</button></div>`);
}
/** v31.3: a guest plays on the host's map (state.config.map; none = Small Map 1) — v31.39: and at the host's win target. */
function guestMap(s) { const id = s?.config?.map ?? 'small1'; if (datasets?.[id] && setMap(id, s?.config?.winPrestige) && C.S) C.S = { ...C.S, data }; }
function guestEnter() {
  const u = C.NET.q.shift(); if (!u) return;
  guestMap(u.state);
  C.S = { data, seed: 'room ' + C.NET.code, steps: [{ state: u.state, events: [], action: null, error: null, legal: u.legal, seq: u.seq }] }; C.NET.shown = u.seq;
  $('#joinGo').disabled = false; SND.play('deck_shuffle'); enterGame();
  if (C.NET.q.length) guestDrain();
}
/** Plays the host's updates in order, animating each like a local move (several waiting at once: only the last is animated). */
async function guestDrain() {
  if (C.NET?.role !== 'guest' || C.busy || !C.S || !C.NET.q.length || document.body.dataset.screen !== 'game') return;
  const n = C.NET;
  // v26.1: all waiting updates at once (only the last is animated); a throw anywhere (the view, the render) asks the host for the
  // whole view again instead of leaving this screen on an old step with the queue stuck.
  let u, before;
  try {
    while (n.q.length) {
      u = n.q.shift(); before = st(); guestMap(u.state);
      if (n.throwOnce) { n.throwOnce = false; throw new Error('test: the page could not apply this update'); }
      C.S = { ...C.S, steps: [...C.S.steps.slice(-2), { state: u.state, events: u.anim ?? [], action: null, error: null, legal: u.legal, seq: u.seq }] };
      n.shown = u.seq;
      if (u.by === n.me) { pendDone(); ab = null; }
      if (u.resynced) resyncNote(u);
    }
  } catch (e) { return guestBroke(e); }
  C.busy = true; document.body.dataset.busy = '1';
  try { freezeControls(); $('#ovAsk').classList.remove('on'); await playEvents(u.anim ?? [], before); } catch (e) { console.warn('animation', e); }
  C.busy = false; document.body.dataset.busy = '';
  try { render(); schedule(); } catch (e) { return guestBroke(e); }
  guestDrain();
}
/** v26.1: the page could not show an update: ask for a full resync (once per few seconds) and say so. */
function guestBroke(e) {
  console.error('guest update', e);
  C.busy = false; document.body.dataset.busy = '';
  if (C.NET?.role !== 'guest') return;
  C.NET.broke = (C.NET.broke ?? 0) + 1; document.body.dataset.guestBroke = String(C.NET.broke);
  C.NET.client.resync('APPLY');
}
/** v26.1: the small visible note after a resync (the screen had fallen behind the host and now shows the game as it is). */
function resyncNote(u) {
  C.NET.resynced = (C.NET.resynced ?? 0) + 1; document.body.dataset.resynced = String(C.NET.resynced);
  toast('Resynced with the host: your screen now shows the game as it is');
}
/** v26.1, every 2 s on a guest: a queue nothing drains (a popup that ended without draining) is drained; a screen whose shown step is
 *  not the client's last one (an update it never applied) asks for a resync. Two ticks in a row, so a drain in progress is not hit. */
function guestHeal() {
  const n = C.NET; if (n?.role !== 'guest' || !C.S || document.body.dataset.screen !== 'game' || n.client.status !== 'connected') return;
  if (C.busy) { n.healOff = 0; return; }
  if (n.q.length) { guestDrain(); return; }
  if (n.client.seq != null && n.shown !== n.client.seq) { if (++n.healOff >= 2) { n.healOff = 0; n.client.resync('VIEW'); } } else n.healOff = 0;
}
function guestSend(action) {
  if (C.NET.pending || C.NET.lost) { if (C.NET.lost) toast(C.NET.lost); return false; }
  if (C.NET.client.status !== 'connected') { toast('Reconnecting to the host: wait a moment'); return false; }   // M14
  C.NET.pending = true; C.NET.client.act(action); pendWatch(); renderNetBanner();   // v32.1 (Q238): "Syncing…" at once
  freezeControls(); $('#ovAsk').classList.remove('on'); return true;
}
/** v26.1 (the stuck Revolt Roll): a move this guest sent and the host has not answered yet. After PEND_SLOW_MS the banner says so
 *  (the host's page may be showing a popup or be in the background); after PEND_RETRY_MS the guest may send it again (the host
 *  checks the seq when it applies a move, so a copy of a move that did arrive is refused as STALE, never applied twice). */
const PEND_SLOW_MS = 6000, PEND_RETRY_MS = 25000;
function pendWatch() {
  const n = C.NET; clearTimeout(n.pendSlow); clearTimeout(n.pendRetry); n.slow = false;
  n.pendSlow = setTimeout(() => { if (C.NET === n && n.pending) { n.slow = true; renderNetBanner(); } }, PEND_SLOW_MS);
  n.pendRetry = setTimeout(() => { if (C.NET === n && n.pending) { n.pending = false; n.slow = false; toast('The host has not answered your move yet: you can make it again'); render(); } }, PEND_RETRY_MS);
}
function pendDone() {
  if (C.NET?.role !== 'guest') return;
  const was = C.NET.slow || C.NET.pending; C.NET.pending = false; C.NET.slow = false; clearTimeout(C.NET.pendSlow); clearTimeout(C.NET.pendRetry);
  if (was) renderNetBanner();   // v32.1 (Q238): clears "Syncing…" too
}
/** v26.1: why a click on your roll or draw did nothing (it used to say "No roll is due for you right now" in every case). */
function notDueText(kind) {
  if (C.NET?.role === 'guest') {
    if (C.NET.pending) return `Your move was sent: waiting for the host to answer${C.NET.slow ? ' (their page may be showing a popup, or be in the background)' : '…'}`;
    if (C.NET.client.ai) return 'The host gave your seat to the AI: the AI plays it for now';
    if (C.NET.client.status !== 'connected') return 'Reconnecting to the host: wait a moment';
  }
  const s = st(); const w = whoActs(s); const f = topFrame(s);
  // v26.1: the screen says it is this guest's move but there is none for it: the screen is behind the host. Ask for the whole view.
  if (C.NET?.role === 'guest' && f && w === C.NET.me && C.NET.client.resync('CLICK')) return 'Checking with the host: your screen was behind. One moment…';
  if (f && w && w !== C.viewer) return `No ${kind} is due for you right now: it is ${pn(w)}'s ${f.kind === 'roll' || f.kind === 'draw' ? f.kind : 'move'}`;
  return `No ${kind} is due for you right now`;
}

// ------------------------------------------------------------------ the loop (apply, schedule: src/ui/core/controller.js)

/** Batch 4 item 1: the buttons on screen were drawn for the state before this move. While its events animate (a battle's last
 *  round, the VICTORY result waiting for OK, ...) they must not stay up: the battle popup's roll/continue buttons go, the panel's go grey. */
function freezeControls() {
  $('#bCtl').innerHTML = '';
  $$('#players button, #phActions button:not(#bPause)').forEach(b => { b.disabled = true; });
}

/** Resolves true when the player chose "Draw it now" (v27): only offered when this screen may make that draw (its own seat online). */
async function displeasedAlert(f) {
  const s = st(); const p = G.playerById(s, f.player);
  const why = G.displeasedReason(s, data, f.player);
  const can = displeasedDraw(f);
  document.body.dataset.popup = 'displeasedAlert'; SND.play('error_denied');
  let draw = false;
  const shown = openModal(`<div class="dispbanner" id="dispAlert"><div class="db-top">⚠ ROME IS DISPLEASED ⚠</div><div class="db-art"><img src="${img('back.displeased')}" alt=""></div>`
    + `<div class="db-txt"><h2><span style="color:var(--${col(f.player)})">${esc(p?.name ?? f.player)}</span>, you must draw a Rome Is Displeased card!</h2><p>${esc(why)}</p><p class="small">${can ? 'Draw it right here, or' : 'Draw it'} from the Rome Is Displeased deck (the red DRAW button in your panel). Its effect is shown once it is drawn.</p>`
    + `<div class="row db-btns">${can ? '<button class="btn red big" id="dispDraw">Draw the card now</button>' : ''}<button class="btn gold big" data-close id="dispOk">OK, I understand</button></div></div></div>`, { cls: 'displeased-alert' });
  const b = $('#dispDraw'); if (b) b.onclick = () => { draw = true; closeModal(); };
  await shown;
  document.body.dataset.popup = '';
  return draw;
}

async function assassinAlert(p) {
  for (const x of p.strikes) flashToken(x.province);
  document.body.dataset.popup = 'assassinAlert'; SND.play('error_denied');
  const rows = p.strikes.map(x => `<li data-prov="${x.province}"><b>${esc(x.name)}</b>: <span class="aa-k">${x.killed} killed</span> · <span class="aa-l">${x.left} left</span></li>`).join('');
  await openModal(`<div class="assbanner" id="assAlert"><div class="ab-top">🗡 ASSASSINS STRIKE! 🗡</div><div class="ab-art"><img src="${img('card.assassin')}" alt=""></div>`
    + `<div class="ab-txt"><h2><span style="color:var(--${col(p.attacker)})">${esc(p.attackerName)}</span>'s assassins strike <span style="color:var(--${col(p.victim)})">${esc(p.victimName)}</span>!</h2>`
    + `<ul class="ab-rows">${rows}</ul>${p.lines.map(l => `<p class="small">${esc(l)}</p>`).join('')}`
    + `<button class="btn gold big" data-close id="assOk">OK, I understand</button></div></div>`, { cls: 'assassin-alert' });
  document.body.dataset.popup = '';
}

// ------------------------------------------------------------------ events -> animations, modals, sounds
async function playEvents(events, before = null) {
  const s = st();
  const plan = G.soundPlan(events, s);              // item 4: one dice sound per roll
  const shownRevolts = new Set();
  let bsRounds = 0; const bsBatch = events.filter(x => x.type === 'battleRoundResolved').length;   // v32.20: an auto-battle / AI battle resolves many rounds in one batch: after 2 the screen fast-forwards
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (G.battleEventHidden(s, e)) {
      if (e.type === 'battleEnded') { const sum = G.battleSummary(events, i, s, data); toast(`${sum.title}. ${sum.lines[0] ?? ''}`); }
      if (G.battleChromeClear(e, s, true)) { $('#arrows').innerHTML = ''; if ($('#ovBattle')?.classList.contains('on')) closeBattlePop(); clearBattle(); }
      continue;
    }
    await eventAnimation(e, events, i);
    if (!(BS.isOpen() && e.type === 'diceRolled' && BATTLE_DICE.has(e.pub.purpose))) for (const n of plan[i]) SND.play(n, { vol: e.type === 'diceRolled' ? 0.7 : 1 });   // v32.20: the screen's own dice sound plays instead
    switch (e.type) {
      case 'gameRollResolved': await rollPopup(G.gameRollPopup(events, i, s, data)); break;
      case 'revoltRoll': {
        const p = G.revoltRollPopup(events, i, s, data);
        for (let k = i + 1; k < events.length && events[k].type !== 'revoltRoll'; k++) if (events[k].type === 'provinceRevolted') { shownRevolts.add(k); flashToken(events[k].pub.province); queueNews(G.revoltPopup(events, k, s, data)); }
        await rollPopup(p); break;
      }
      case 'diceRolled': {
        lastRoll[e.actor ?? 'none'] = { die: e.pub.die, value: e.pub.value, purpose: e.pub.purpose };
        if (BATTLE_DICE.has(e.pub.purpose)) break; // combat dice animate in the Battle tab
        renderPlayers(); const box = $(`.player[data-pid="${e.actor}"] .tray .diebox`);
        if (box) { box.classList.add('rolling'); const n = $('.n', box); const t0 = Date.now(); while (Date.now() - t0 < spd(520)) { n.textContent = 1 + Math.floor(Math.random() * (parseInt(e.pub.die.slice(1), 10) || 6)); await sleep(60); } box.classList.remove('rolling'); n.textContent = e.pub.value; SND.play('dice_land'); await sleep(spd(250)); }
        break;
      }
      case 'attackDeclared': startBattleView(e, s, before); drawArrow(e.pub.from, e.pub.target, '#ffdf7a'); break;
      case 'merchantBonus': toast(`${pn(e.pub.player)}: Merchant Bonus, ${e.pub.roads} Roads reaching Roma, +${e.pub.gold} Gold`); break;
      case 'winBlockedByRoma': toast(`${pn(e.pub.player)} is at ${e.pub.prestige} Prestige but does not hold Roma — the game goes on`); break;
      case 'generalSummoned': {
        if (bv) {
          const name = data.generalsById[e.pub.general]?.name ?? 'General';
          const line = `General ${name} summoned to the battle`;
          if (e.pub.side === 'defender') { bv.dGen = line; bv.dGenName = name; } else { bv.aGen = line; bv.aGenName = name; }   // v32.44: the victor banner names the general who led the winning side
          renderPerks();
          refreshFightToDeath();   // v32.17 (#30): a summoned Germanicus brings his perks — list them at once, not at the next resolved round
          const b = st().battle;   // v32.17 (#30): same for the Wall line — a summoned Germanicus ignores it from the summon (15.h), and addPerk is a no-op when it is already listed
          if (b?.wallRollsIgnored) addPerk('a', b.wallRollsIgnored >= 99 ? 'Wall bonus ignored for the whole battle (15.h)' : `Wall bonus ignored for the first ${b.wallRollsIgnored} roll(s)`, 'wallIgnored');
        }
        break;
      }
      case 'decreeBattle': clearBattle(); bv = decreeBattleView({ legions: e.pub.legions, carthage: e.pub.carthage }); renderBattleHead(); openBattlePop(); break;
      case 'decreeResolved': if (bv?.decree && $('#ovBattle').classList.contains('on')) { const r = e.pub; $('#bSum').className = 'b-sum on'; $('#bSum').innerHTML = `<b>${r.result === 'destroyed' ? 'CARTHAGE DESTROYED' : r.result === 'held' ? 'CARTHAGE HOLDS' : 'NO BATTLE'}</b>${r.result === 'destroyed' ? ` · ${r.survivors} legion(s) return to Roma` : r.result === 'held' ? ` · Carthage has ${r.carthage} troop(s) left` : ''}`; await battleResult(null, false); } else if (bv && !bv.decree) clearBattle(); break;   // v32.43 (#43): a stale non-decree view never gets corrected otherwise — clear it when the decree resolves
      case 'battleStarted': if (e.pub.mode === 'decree') { clearBattle(); bv = decreeBattleView({ legions: e.pub.attacker, carthage: e.pub.defender }); }   // v32.43 (#43): never trust a stale bv for a decree — rebuild the header from this battle's own counts (the decreeBattle event may have been skipped by the guest drain)
        else if (!bv) startBattleView({ pub: { player: s.battle?.att.player, from: s.battle?.att.from, target: e.pub.target, general: s.battle?.att.general } }, s, before);
        Object.assign(bv, { aCount: e.pub.attacker, dCount: e.pub.defender, borrowed: e.pub.borrowed });
        if (e.pub.perk === 'extraDie') addPerk('a', 'Scipio: an extra die (15.c)', 'scipio');   // batch 5: his only perk (the +1 is gone)
        if (e.pub.wallRollsIgnored) addPerk('a', e.pub.wallRollsIgnored >= 99 ? 'Wall bonus ignored for the whole battle (15.h)' : `Wall bonus ignored for the first ${e.pub.wallRollsIgnored} roll(s)`, 'wallIgnored');
        refreshFightToDeath();   // v31.13: list Fight to the Death (15.h) up front, with its live state
        renderBattleHead(true); openBattlePop(); await sleep(spd(500)); break;
      case 'enemyFled': if (bv) addPerk(e.pub.side === 'defender' ? 'a' : 'd', `Caesar: one enemy troop flees before the battle (15.b)`); break;
      case 'generalPerkTriggered': if (bv) addPerk(e.actor === bv.defId && bv.defId ? 'd' : 'a', `${data.generalsById[e.pub.general]?.name ?? e.pub.general}: ${e.pub.reason ?? e.pub.effect} (${e.rule})`); break;
      // v32.28 (Package A): lossCapped is no longer emitted (no last-stand cap); old logs still list it in the console only
      case 'cardPlayed': if (bv && data.cardDefsById[e.pub.def]?.type === 'battle') addBattleCard(e); showCardPlay(G.cardPlayPopup(events, i, s, data)); break;
      case 'elephantPanicked': panicBattleElephant(e); break;   // v32.25: hide a panicked Elephants! (figure, tag and classic badge)
      case 'resourceApplied': case 'resourceCardUsed': case 'coinMasterBonus': showCardPlay(G.cardPlayPopup(events, i, s, data)); break;   // v31.37: + the Coin Master shown (18.aa, 18.ab)
      case 'battleRoundRolled': if (BS.isOpen()) bsRoundRolled(e); else await animRoundRolled(e); break;
      case 'loyaltyDefected': if (BS.isOpen()) BS.caption(`Ingrained Loyalty (d6 ${e.pub.d6}): ${e.pub.defected} troop(s) defect to Roma`); break;   // v32.20: the screen's caption; the classic popup shows nothing here
      case 'battleDiceAdjusted': for (const x of e.pub.adjustments ?? []) addPerk(x.side === 'defender' ? 'd' : 'a', G.adjustmentLabel(x, data), x.source, true); break;
      case 'battleRoundResolved': if (BS.isOpen()) await bsRoundResolved(e, ++bsRounds > BATCH_FULL_ROUNDS && bsBatch > BATCH_FULL_ROUNDS); else await animRoundResolved(e); refreshFightToDeath(); break;   // v31.13: the perk's live state may have changed this round
      case 'battleEnded': {
        endBattleView(e); $('#arrows').innerHTML = ''; if (bv) { bv.title = `Battle over · ${prov(e.pub.target)}`; renderBattleHead(); }
        await sleep(spd(400));
        // M7 item 1: the result is told inside the battle popup. A human defender who is not at the screen gets it later as "While you were away".
        const p = G.battleResultPopup(events, i, s, data); const away = p ? queueNews(p) : false;
        const sum = G.battleSummary(events, i, s, data, C.viewer);
        const look = [e.actor, e.pub.defender].filter(x => x && G.isHuman(s, x) && x === C.viewer);
        await battleResult(p && !away && p.player === C.viewer ? { ...sum, title: p.title, lines: p.lines } : sum, look.length > 0);
        break;
      }
      // romeRoll / senateDecree: told by the Game Roll popup (gameRollResolved, item 1)
      case 'displeasedDrawn': await flipCard('displeased', e.pub.def, 'draws from Rome Is Displeased', G.isHuman(s, e.pub.player), e.pub.player); break;
      case 'cardDrawn': {
        if (e.pub.autoPlay) break;   // v31.3: an auto-played Prestige / Garrison card is shown by its cardPlayed popup
        const def = e.pub.def ?? (e.priv && e.pub.player === C.viewer ? e.priv.def : null);
        if (def && (G.isHuman(s, e.pub.player) || e.pub.deck !== 'game')) await flipCard(e.pub.deck, def, `draws a ${e.pub.deck === 'game' ? 'Game' : 'Resource'} card`, G.isHuman(s, e.pub.player), e.pub.player);
        else toast(`${pn(e.pub.player)} draws a ${e.pub.deck === 'game' ? 'Game Card (hidden)' : e.pub.deck + ' card'}`);
        break;
      }
      case 'troopsAssassinated': {   // v22: a human victim must see and acknowledge it (never for AI victims or natives)
        const prev = events[i - 1];
        if (!(prev?.type === 'troopsAssassinated' && prev.pub.player === e.pub.player)) for (const p of G.assassinPopups(events, i, s, data)) if (!C.NET || p.victim === C.viewer) await assassinAlert(p);
        break;
      }
      case 'provinceRevolted': if (!shownRevolts.has(i)) { flashToken(e.pub.province); await deliver(G.revoltPopup(events, i, s, data)); } break;
      default: if (G.isDispleasedResult(e)) await deliver(G.displeasedPopup(events, i, s, data)); break;
      case 'revoltBlocked': toast(`Kill Revolt leader!: ${prov(e.pub.province)} does not revolt`); break;
      case 'revoltRollSkipped': toast(`${pn(e.pub.player)}: no Revolt Roll (fewer than 2 conquered provinces, 17.c)`); break;
      case 'provinceConquered': toast(`${pn(e.pub.player)} conquers ${prov(e.pub.province)}!`); break;
      case 'provinceAllied': toast(`${pn(e.pub.player)} allies with ${prov(e.pub.province)}`); break;
      case 'turnStarted': toast(`Turn ${e.pub.number}: ${pn(e.pub.player)}`); $('#arrows').innerHTML = ''; if (!s.battle) clearBattle(); break;
      case 'recallEnded': {   // v31.34 (Update 3, 18.o): the recall is over — only the recalled player's own screen says so
        // v31.38 (18.o): "Move general" now places him before the Game Roll. The choice is only remembered here
        // (recallMovePending); the picker opens from render(), once this apply has finished — playEvents runs inside
        // apply(), while the controller is busy and C.viewer is still the previous player, so no move can be sent from
        // here (human() would refuse it and mineNow() is empty). Later leaves him in Roma for the Actions step, as before.
        const me = C.NET ? C.NET.me : G.viewerFor(s, C.viewer);   // playEvents runs before render(), so C.viewer is still the previous player in hot-seat
        if (e.pub.player === me && G.isHuman(s, e.pub.player)) {
          const pl = s.players.find(p => p.id === e.pub.player);
          const gen = pl?.general ? data.generalsById[pl.general.id]?.name ?? 'Your general' : 'Your general';
          let move = false;
          const p = openModal(`<div class="ask" id="recallOver"><h2>Your recall is over!</h2><p><b>${esc(gen)}</b> is free to move again — the Emperor's recall has ended (18.o).</p><p class="small">Leaving Roma he may go to any owned province, not just a neighbouring one. Move him now, before the Game Roll — free, and not an action — or leave him in Roma and move him in the Actions step.</p><div class="foot"><button class="btn" data-close>Later</button><span class="spacer"></span><button class="btn gold" id="recallMove">Move general</button></div></div>`);
          const btn = $('#recallMove'); if (btn) btn.onclick = () => { move = true; closeModal(); };
          await p;
          if (move) recallMovePending = e.pub.player;
        }
        break;
      }
      case 'romeTaxPaid': {   // v31.34 (Update 7, 16.j): one ding when another player's Rome Roll pays Gold to you as Roma's holder
        const msg = G.romaTaxNotice(s, C.NET ? C.NET.me : G.viewerFor(s, C.viewer), e);
        if (msg) { SND.play('gold_gain'); toast(msg, { quiet: true }); }   // quiet: gold_gain is the one ding, not toast_notice as well
        break;
      }
      case 'playerEliminated': toast(`${pn(e.pub.player)} is out of the game`); break;
    }
  }
  await maybeAiTurnSummary(events);
  maybeWithheldCardsPopup(events);
}
/** v31.30: when the Game deck has gone through once, the withheld cards join the draw pile (core.js drawTop). The popup fires
 *  on every screen that plays the reshuffle (host and guests alike — the event is in the shared log), exactly once per game
 *  (the engine event fires only at the first reshuffle), and never blocks: shown with a FIXED autoMs of 10000 (v31.34:
 *  the old spd(9000) was 450 ms at instant speed, unreadable — the same bug class as the v31.32 Draw popup) and NOT
 *  awaited, so the host's apply loop and a guest's drain run on while it is up, and a later popup may replace it.
 *  OK / click outside still dismisses it early. Node tests never call this. */
function maybeWithheldCardsPopup(events) {
  const e = events?.find(x => x.type === 'withheldCardsReleased');
  if (!e || !$('#ovModal')) return;
  const parts = Object.entries(e.pub.released ?? {}).map(([def, n]) => `${n} ${data.cardDefsById[def]?.name ?? def}`).join(' and ');
  openModal(`<div class="ask aiturn" id="withheldCards"><h2>The withheld cards join the deck!</h2><p>The Game deck has gone through once, so the cards held back at the start are shuffled in: <b>${esc(parts)}</b> — from now on the full deck is in play.</p><p class="small">Closes by itself in 10 s — OK, or click outside, to dismiss it now.</p><div class="foot"><span class="spacer"></span><button class="btn gold" data-close id="withheldOk">OK</button></div></div>`, { cls: 'aiturn', autoMs: 10000 });
}
/** v31.7: after an AI turn, a short summary the human dismisses with OK or a click outside. Offline only, so an online host must not
 *  wait here (guests would stall), and a guest must not pause on a stream of updates. Node tests never call this.
 *  v31.28: online too, but never blocking. The same content, on both the host's and the guests' screens (only AI turns are
 *  summarised, never another human's — humans narrate their own turns), shown with a FIXED autoMs of 10000 (v32.8, Update 6:
 *  the old spd(9000) was ~450 ms at instant speed, so the summary flashed by unreadably — the same bug class as the
 *  v31.32 Draw popup and the v31.34 withheld-cards popup) and NOT awaited: playEvents returns at once, so the host's apply loop (controller.js: apply awaits playEvents)
 *  and a guest's drain run on while the popup is up, and a later popup may replace it. OK / click outside still dismisses it early. */
async function maybeAiTurnSummary(events) {
  if (!events?.some(e => e.type === 'turnEnded')) return;
  const ended = [...events].reverse().find(e => e.type === 'turnEnded');
  const pid = ended?.pub?.player; const s = st(); const pl = s?.players?.find(p => p.id === pid);
  if (!pl || pl.controller !== 'ai') return;
  const sum = G.aiTurnSummary(G.eventsOfTurn(s.log, pid), s, data, pid);
  if (sum.skip || !$('#ovModal')) return;
  const body = sum.sections.map(sec => `<div class="sec">${esc(sec.title)}</div><ul class="rolllines">${sec.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`).join('');
  if (C.NET) {   // v31.28: online, the popup must never wait for an OK tap (v31.7's reason still holds) — show it and let it close itself
    openModal(`<div class="ask aiturn" id="aiSum"><h2>${esc(sum.name)} · turn ${sum.turn ?? ''}</h2><p class="small">What the AI did this turn. Closes by itself in 10 s — OK, or click outside, to dismiss it now.</p>${body}<div class="foot"><span class="spacer"></span><button class="btn gold" data-close id="aiSumOk">OK</button></div></div>`, { cls: 'aiturn', autoMs: 10000 });
    return;
  }
  await openModal(`<div class="ask aiturn" id="aiSum"><h2>${esc(sum.name)} · turn ${sum.turn ?? ''}</h2><p class="small">What the AI did this turn. OK, or click outside, to go on.</p>${body}<div class="foot"><span class="spacer"></span><button class="btn gold" data-close id="aiSumOk">OK</button></div></div>`, { cls: 'aiturn' });
}
async function eventModal(artId, title, body) {
  await openModal(`<div class="cardbig"><img src="${img(artId)}" alt=""></div><div class="txt"><h2>${esc(title)}</h2>${body}<button class="btn gold" data-close>OK</button></div>`, { autoMs: spd(5200), cls: 'event' });
}
/** Game Roll / Revolt Roll / revolt popups (M6 items 1 and 7). Sticky ones (a human lost a province) wait for OK; the rest close themselves. */
async function rollPopup(p) {
  if (!p) return;
  if (C.NET && p.sticky && p.players?.length && !p.players.includes(C.viewer)) p = { ...p, sticky: false };   // v26.1: online, only your own waits for OK
  const num = p.value !== undefined ? `<div class="rollnum">${esc(p.value)}</div>` : '';
  const hit = p.matched ? `<div class="rollprov" id="rollProv"><span class="small">Province${p.matched.length === 1 ? '' : 's'} with number ${esc(p.value)}:</span>${p.matched.length ? p.matched.map(m => `<span class="rp ${m.owner ? col(m.owner) : 'nat'}" data-prov="${m.id}"><b>${esc(m.name)}</b> <i>${esc(m.holder)}</i></span>`).join('') : '<span class="rp none">none</span>'}</div>` : '';
  for (const m of p.matched ?? []) flashToken(m.id);
  const html = `${p.kind === 'displeased' && p.player ? whoBar(p.player, 'drew Rome Is Displeased') : ''}<div class="cardbig"><img src="${img(p.art)}" alt="">${num}</div><div class="txt"><h2>${esc(p.title)}</h2>${hit}<ul class="rolllines">${(p.matched ? p.lines.filter(l => !l.startsWith(`Number ${p.value}: `)) : p.lines).map(l => `<li>${esc(l)}</li>`).join('')}</ul>${p.sticky ? '<p class="small"><b>Click OK to continue.</b></p>' : ''}<button class="btn gold" data-close id="popOk">OK</button></div>`;
  document.body.dataset.popup = p.kind;
  const humanRoll = p.kind === 'gameRoll' && p.sticky;
  await openModal(html, { autoMs: humanRoll || p.sticky ? 0 : spd(9000), cls: 'event roll-pop ' + p.kind + (p.revolt || p.kind === 'revolt' ? ' revolt-pop' : '') });
  document.body.dataset.popup = '';
}
/** Hot-seat (item 7): a revolt that hits a human who is not looking right now is shown again when that human's context comes up. */
const news = {};
const NEWS_KINDS = new Set(['revolt', 'battle', 'displeased']);
function queueNews(p) { if (!p || !NEWS_KINDS.has(p.kind) || !G.isHuman(st(), p.player)) return false; if (p.player !== (C.NET ? C.NET.me : G.viewerFor(st(), C.viewer))) { if (!C.NET) (news[p.player] ??= []).push(p); return true; } return false; }   // M11: online, each player's own screen shows it
/** Q100 (Vidi 2026-10-22): a popup that affects a human waits for OK. If that human is looking now they get it at once; in hot-seat,
 *  when someone else is at the screen, that player sees a short self-closing version and the affected human gets it as "While you were away". */
async function deliver(p) { if (!p) return; if (queueNews(p)) await rollPopup({ ...p, sticky: false }); else await rollPopup(p); }
async function showNews() {
  const list = C.viewer && news[C.viewer]; if (!list?.length || C.busy) return;
  delete news[C.viewer]; C.busy = true; document.body.dataset.busy = '1';
  for (const p of list) await rollPopup({ ...p, title: `While you were away: ${p.title}`, sticky: true });
  C.busy = false; document.body.dataset.busy = ''; render(); schedule(); guestDrain();
}
/**
 * v27 (M15): the "card played" popup — which card, WHO played it (at the top) and its outcome. It never waits on anyone
 * (it is not a modal): it sits above the battle view and below the modals (assassins, Rome Is Displeased, prompts), closes
 * by itself after CARD_VIEW_MS, on Close, or on a click elsewhere; at most 3 are stacked. A hidden host page shows none.
 */
let cpSeq = 0;
function showCardPlay(p) {
  if (!p || hostHidden()) return;
  const box = $('#cardPlays'); if (!box) return;
  const el = document.createElement('div'); el.className = 'cardplay'; el.id = 'cp' + (++cpSeq); el.dataset.def = p.def; el.dataset.who = p.player; el.dataset.deck = p.deck;
  el.innerHTML = `${whoBar(p.player, `${p.verb} ${p.name}`)}<div class="cp-body"><img src="${img('card.' + p.def)}" alt="${attr(p.name)}"><div class="cp-txt"><h3>${esc(p.name)}</h3>`
    + `<ul class="cp-out">${p.outcome.map(l => `<li>${esc(l)}</li>`).join('')}</ul><div class="cp-foot"><button class="btn small" data-cpclose>Close</button><span class="small">Closes by itself in ${CARD_VIEW_MS / 1000} s.</span></div></div></div>`;
  box.prepend(el); while (box.children.length > 3) box.lastElementChild.remove();
  const close = () => el.remove();
  el.querySelector('[data-cpclose]').onclick = close;
  setTimeout(close, CARD_VIEW_MS);
}
// a click on the page elsewhere closes it (not a click in a modal or another popup: acknowledging those leaves it to be read)
document.addEventListener('pointerdown', ev => { if (!ev.target.closest?.('#cardPlays, .ov.on')) $$('#cardPlays .cardplay').forEach(x => x.remove()); }, true);
const CARD_VIEW_MS = 16000;   // v31.8: twice the old 8 s; Close still dismisses it early
/** v27 (Vidi 2026-10-25 9:12 PM): whose card it is, big and in the player's colour, at the TOP of a card popup (not below it). */
const whoBar = (pid, sub, id = '') => (pid ? `<div class="whobar"${id ? ` id="${id}"` : ''} data-who="${attr(pid)}" style="--wc:var(--${col(pid)})"><b class="wb-name">${esc(pn(pid))}'s card</b>${sub ? `<span class="wb-sub">${esc(pn(pid))} ${esc(sub)}</span>` : ''}</div>` : '');
async function flipCard(deck, def, caption, mine = true, who = null) {
  const c = G.cardView(data, def);
  $('#drawWho').outerHTML = who ? whoBar(who, caption, 'drawWho') : '<div id="drawWho" hidden></div>';
  const ov = $('#ovDraw'), dc = $('#drawCard'), ch = Math.min(window.innerHeight * 0.62, 600), cw = ch / 2;
  dc.style.setProperty('--cw', cw + 'px'); ov.style.setProperty('--ch', ch + 'px'); dc.classList.remove('flipped');
  dc.innerHTML = `<div class="fc-inner"><div class="fc-back"><img src="${img('back.' + deck)}" alt=""></div><div class="fc-front"><div class="cf art"><img src="${img(c.art)}" alt="${attr(c.name)}"></div></div></div>`;
  $('#drawBtns').innerHTML = `<div>${who ? '' : esc(caption) + ': '}<b>${esc(c.name)}</b>${c.battle ? ' <span class="bclabel" style="display:inline;color:#ffd9a8">' + G.BATTLE_LABEL + '</span>' : ''}</div><div class="row"><button class="btn gold" id="dOk">Close</button></div><div class="small dtimer">${mine ? 'Closes by itself in 8 s, or click anywhere.' : 'Click anywhere to close.'}</div>`;
  ov.classList.add('on'); document.body.dataset.drawView = '1';
  // batch 5 item 7 (Vidi 2026-10-24): a card being looked at stays up 8 seconds, or until Close or a click anywhere else
  let done; const p = new Promise(r => { done = r; }); $('#dOk').onclick = () => done(); ov.onclick = () => done();
  await sleep(spd(350)); SND.play('card_flip'); dc.classList.add('flipped');
  await Promise.race([p, sleep(mine ? CARD_VIEW_MS : spd(3800))]);   // an AI's draw keeps a shorter look; Close still wins
  ov.onclick = null; ov.classList.remove('on'); document.body.dataset.drawView = '';
}
function flashToken(id) { const t = $(`.tok[data-id="${id}"]`); if (t) { t.classList.remove('hit'); void t.offsetWidth; t.classList.add('hit'); } }

// ------------------------------------------------------------------ battle panel (animated from events)
function clearBattle() { bv = null; $('#bTitle').textContent = 'No battle yet'; $('#bChips').innerHTML = ''; $('#rt tbody').innerHTML = ''; $('#bSum').className = 'b-sum'; $('#bSum').innerHTML = ''; ['#aCount', '#dCount'].forEach(x => { $(x).textContent = '-'; }); ['#aTok', '#dTok', '#aCards', '#dCards'].forEach(x => { $(x).innerHTML = ''; }); $('#aNote').innerHTML = '&nbsp;'; $('#dNote').innerHTML = '&nbsp;'; ['#aGen', '#dGen', '#aPerks', '#dPerks'].forEach(x => { $(x).innerHTML = ''; }); $('#bDot').style.display = 'none'; const inc = $('#incoming'); if (inc) { inc.hidden = true; inc.innerHTML = ''; } }
function incomingHtml(viewer) {
  const info = G.incomingAttack(st(), data, viewer ?? C.viewer);
  if (!info) return '';
  // v31.24 (Update 7): the full brief — who attacks, what is attacked, what you hold there, where your general is.
  const who = info.you ? 'you' : esc(G.nameOf(st(), info.defender));
  const gen = info.defenderGeneral
    ? (info.defenderGeneral.here ? `${info.you ? 'Your' : 'Their'} general ${esc(info.defenderGeneral.name)} is here.` : `${info.you ? 'Your' : 'Their'} general ${esc(info.defenderGeneral.name)} is in ${esc(prov(info.defenderGeneral.at))}.`)
    : 'No general.';
  const wall = info.wall ? `Wall — ${who} roll${info.you ? '' : 's'} ${info.defenderDice} dice.` : `No Wall — ${who} roll${info.you ? '' : 's'} ${info.defenderDice} dice.`;
  const min = info.minGarrison != null ? ` (min ${info.minGarrison})` : '';
  return `<b>${esc(info.attackerName)}</b> attacks <b>${esc(info.targetName)}</b> from ${esc(prov(info.from))} with <b class="n" id="attTroops">${esc(info.troopText)}</b>. <span class="cards" id="attCards">Cards against ${who}: ${esc(info.cardText)}.</span><br>${who === 'you' ? 'You hold' : `${who} holds`} <b>${esc(info.targetName)}</b> with <b>${info.defenderTroops} troop${info.defenderTroops === 1 ? '' : 's'}</b>${min}. ${wall} ${gen}`;
}
function startBattleView(e, s, before = null) {
  clearBattle();
  const t = e.pub.target, defP = e.pub.defender ?? s.provinces[t]?.owner ?? null;
  const pre = before ?? s; const genName = pid => { const g = G.playerById(pre, pid)?.general; return g ? data.generalsById[g.id]?.name ?? g.id : null; };
  const dGenHere = defP && G.playerById(pre, defP)?.general?.at === t ? genName(defP) : null;
  bv = { title: `BATTLE · ${pn(e.pub.player)} attacks ${prov(t)} from ${prov(e.pub.from)}${e.pub.sea ? ' (by sea)' : ''}`, att: pn(e.pub.player), attCls: col(e.pub.player), def: defP ? pn(defP) : t === 'roma' ? 'Roma' : `${prov(t)} natives`, defCls: defP ? col(defP) : 'nat', rounds: [], aCount: e.pub.troops, dCount: null, borrowed: 0,
    attId: e.pub.player, defId: defP, aGen: e.pub.general ? `General ${genName(e.pub.player) ?? ''} leads the army` : `no general (${genName(e.pub.player) ? genName(e.pub.player) + ' stays behind' : 'none'})`,
    dGen: dGenHere ? `General ${dGenHere} defends` : defP ? 'no general here' : 'natives: no general', perks: { a: new Map(), d: new Map() },
    aGenName: e.pub.general ? genName(e.pub.player) : null, dGenName: dGenHere, provName: prov(t) };   // v32.44: for the victor banner
  renderBattleHead();
}
/** Batch 4 item 2: one line per perk. The engine tells a perk in several events and in different words (battleStarted's choice,
 *  every round's dice reasons, the per-round dice adjustments), so the list is keyed by the perk, not by its wording. */
const perkKey = t => (/^Scipio\b/.test(t) ? 'scipio' : /^Wall bonus (ignored|cancelled)/.test(t) ? 'wallIgnored' : /^Pompey\b/.test(t) ? 'pompey' : /^Fight to the Death/.test(t) ? 'germanicus' : t);
function addPerk(side, text, key = perkKey(text), replace = false) {
  if (!bv || !text) return; bv.perks ??= { a: new Map(), d: new Map() };
  if (replace || !bv.perks[side].has(key)) bv.perks[side].set(key, text);   // replace: a dice adjustment keeps its latest size (a 2nd Elephants!)
  renderPerks();
}
function renderPerks() {
  if (!bv) return;
  const ul = m => (m?.size ? [...m.values()].map(x => `<li>${esc(x)}</li>`).join('') : '<li class="none">no perks or modifiers</li>');
  $('#aGen').textContent = bv.aGen ?? ''; $('#dGen').textContent = bv.dGen ?? '';
  $('#aPerks').innerHTML = ul(bv.perks?.a); $('#dPerks').innerHTML = ul(bv.perks?.d);
  bsInfo();
}
/** v31.13: list Fight to the Death (15.h) in the battle panel from the start of the battle, with its live state — the engine only
 *  fires the perk through battleDiceAdjusted, after a roll. An adjustment label that already fired (e.g. "Fight to the Death +1
 *  (15.h): +1") is the record of this round's die and is never overwritten by the generic line. */
function refreshFightToDeath() {
  if (!bv || !st().battle) return;
  for (const side of ['a', 'd']) {
    const f = G.fightToDeath(st(), data, side);
    if (f) {
      const cur = bv.perks?.[side]?.get('germanicus');
      if (!(cur && /\(15\.h\): \+\d$/.test(cur))) addPerk(side, G.fightToDeathLine(f), 'germanicus', true);   // a dice adjustment already fired: keep its label
    }
    // v32.28 (Package A): the die floor is gone, so there is no standing floor line any more.
  }
}
// ------------------------------------------------------------------ M7 item 1: the battle popup, front and centre (the Battle tab keeps the record)
let bpDone = null;
function openBattlePop() {
  const ov = $('#ovBattle'); if (ov.classList.contains('on')) return;
  if (bsWanted()) { $('#bpRes').innerHTML = ''; ov.classList.add('on'); document.body.classList.add('battlepop'); BS.open({ ov, ctl: $('#bCtl') }); bsInfo(); return; }   // v32.20: the alternate screen (the classic box below is not touched)
  $('#bpBox').append($('#pane-battle .battle')); $('#bpRes').innerHTML = ''; ov.classList.add('on'); document.body.classList.add('battlepop');
}
function closeBattlePop() {
  const ov = $('#ovBattle'); if (!ov) return;
  const b = $('#bpBox .battle'); if (b) $('#pane-battle').append(b);
  if (BS.isOpen()) BS.close();   // v32.20: puts #bCtl back in the Battle tab
  ov.classList.remove('on'); document.body.classList.remove('battlepop'); $('#bpRes').innerHTML = '';
  if (document.body.dataset.popup === 'battle' && bpDone) document.body.dataset.popup = '';
  const f = bpDone; bpDone = null; if (f) f();
}
/** The result at the foot of the battle popup; sticky (waits for OK) when a human at the screen fought, otherwise it closes itself. */
async function battleResult(sum, sticky) {
  if (!$('#ovBattle').classList.contains('on')) return;
  const res = $('#bpRes');
  res.innerHTML = `${sum ? `<h3>${esc(sum.title)}</h3><ul class="rolllines">${sum.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}${sticky ? '<p class="small"><b>Click OK to continue.</b></p>' : ''}<button class="btn gold" id="bpOk">OK</button>`;
  if (sticky) document.body.dataset.popup = 'battle';
  const p = new Promise(r => { bpDone = r; });
  $('#bpOk').onclick = () => { SND.play('button_click'); closeBattlePop(); };
  if (hostHidden()) later(() => { if (bpDone) closeBattlePop(); }, 0);
  else if (!sticky) setTimeout(() => { if (bpDone) closeBattlePop(); }, spd(7000));
  await p;
  if (document.body.dataset.popup === 'battle') document.body.dataset.popup = '';
}
function renderBattleHead(tokens = false) {
  if (!bv) return;
  $('#bDot').style.display = 'inline-block';
  const inc = $('#incoming');
  if (inc) { const html = incomingHtml(bv.defId); if (html) { inc.hidden = false; inc.innerHTML = html; } else { inc.hidden = true; inc.innerHTML = ''; } }
  $('#bTitle').textContent = bv.title;
  $('#aName').textContent = bv.att + ' (attacker)'; $('#aName').style.color = `var(--${bv.attCls})`;
  $('#dName').textContent = bv.def; $('#dName').style.color = bv.defCls === 'nat' ? 'var(--native)' : `var(--${bv.defCls})`;
  $('#aCount').textContent = bv.aCount ?? '-'; $('#dCount').textContent = bv.dCount ?? '-';
  renderPerks();
  $('#aNote').textContent = bv.borrowed ? `${bv.aCount - bv.borrowed} own + ${bv.borrowed} borrowed (die first)` : ' ';
  if (tokens) {
    const mk = (cls, n) => [...Array(Math.max(0, n))].map(() => `<div class="${cls}"></div>`).join('');
    $('#aTok').innerHTML = mk('bt', (bv.aCount ?? 0) - bv.borrowed) + mk('bt borrowed', bv.borrowed);
    $('#dTok').innerHTML = mk(bv.defCls === 'nat' ? 'bt nat' : 'bt', bv.dCount ?? 0);
    $$('#aTok .bt:not(.borrowed)').forEach(t => { t.style.background = `var(--${bv.attCls})`; });
    if (bv.defCls !== 'nat') $$('#dTok .bt').forEach(t => { t.style.background = `var(--${bv.defCls})`; });
  }
  bsInfo();
}

/** v32.25 (18.ac): Elephant Panic! threw one Elephants! out of the fight — drop it from the figure count and mark its tag. */
function panicBattleElephant(e) {
  if (!bv) return;
  const k = e.pub.opponent && e.pub.opponent === bv.defId ? 'D'
    : e.pub.opponent && e.pub.opponent === bv.attId ? 'A'
    : e.pub.side === 'att' ? 'D' : 'A';   // pub.side is the Panic! player; the Elephants! belong to the other side
  const side = k === 'D' ? '#dCards' : '#aCards';
  bv['ele' + k] = Math.max(0, (bv['ele' + k] ?? 0) - 1);
  bv['cards' + k] = panicOneElephant(bv['cards' + k] ?? []);
  const badge = $$(`${side} .cbadge`).find(el => /Elephants!?/.test(el.textContent) && !el.classList.contains('panicked'));
  if (badge) {
    badge.classList.add('panicked');
    const label = badge.querySelector('.bclabel');
    const note = document.createElement('span'); note.className = 'panicnote'; note.textContent = ' (panicked)';
    badge.insertBefore(note, label);
  }
  bsInfo();
}
function addBattleCard(e) {
  const side = st().battle && st().battle.def.player === e.pub.player ? '#dCards' : '#aCards';
  if (bv) { const nm = data.cardDefsById[e.pub.def].name; const k = side === '#dCards' ? 'D' : 'A'; (bv['cards' + k] ??= []).push(nm); if (e.pub.def === 'elephants') bv['ele' + k] = Math.min(2, (bv['ele' + k] ?? 0) + 1); bsInfo(); }   // v32.20: the screen's chips + war elephants (max 2 a side)
  $(side).insertAdjacentHTML('beforeend', `<span class="cbadge ${e.pub.def === 'moral_boost' ? 'moral' : ''}">${esc(data.cardDefsById[e.pub.def].name)}<span class="bclabel">${G.BATTLE_LABEL}</span></span>`);
}
const diceHtml = G.diceHtml;   // v32.34 (Q283): one dice renderer (model.js), shared with the animated screen's dice history
async function animRoundRolled(e) {
  if (!bv) bv = { title: 'Battle', att: pn(e.pub.attacker.player), attCls: col(e.pub.attacker.player), def: 'Defender', defCls: 'nat', rounds: [], borrowed: 0, attId: e.pub.attacker.player, defId: e.pub.defender.player };
  openBattlePop();
  // dice modifiers and perks, side by side (M7 item 1)
  const plain = /^(land attack: |defender: \d dice|only \d+ )/;
  for (const r of e.pub.attacker.reasons ?? []) if (!plain.test(r)) addPerk('a', r);
  for (const r of e.pub.defender.reasons ?? []) if (!plain.test(r)) addPerk('d', r);
  const a = e.pub.attacker.dice, d = e.pub.defender.dice;
  const tr = document.createElement('tr'); tr.dataset.r = e.pub.round;
  tr._rawA = [...a]; tr._rawD = [...d];   // v31.13: the dice as rolled, for the adjustment badges at resolve
  tr.innerHTML = `<td><b>${e.pub.round}</b><small>${a.length}d6 v ${d.length}d6</small></td><td class="ca">${diceHtml(a.map(() => '?'), 'a', 1)}</td><td class="cp">-</td><td class="cd">${diceHtml(d.map(() => '?'), 'n', 1)}</td><td class="cl"></td><td class="ct"></td>`;
  $('#rt tbody').append(tr); tr.scrollIntoView({ block: 'nearest' });
  SND.later('dice_roll_d6', 120, { vol: 0.6 });
  const ds = $$('.d', tr); const t0 = Date.now();
  while (Date.now() - t0 < spd(650)) { ds.forEach(x => { x.textContent = 1 + Math.floor(Math.random() * 6); }); await sleep(60); }
  $$('.ca .d', tr).forEach((x, i) => { x.classList.remove('rolling'); x.textContent = a[i]; });
  $$('.cd .d', tr).forEach((x, i) => { x.classList.remove('rolling'); x.textContent = d[i]; });
  SND.play('dice_land'); await sleep(spd(300));
}
async function animRoundResolved(e) {
  const p = e.pub, tr = $(`#rt tbody tr[data-r="${p.round}"]`); if (!tr) return;
  const dA = $$('.ca .d', tr), dD = $$('.cd .d', tr);
  // the engine pairs the sorted final dice: show those so the pairs line up
  dA.forEach((x, i) => { x.textContent = p.attackerFinal[i] ?? x.textContent; }); dD.forEach((x, i) => { x.textContent = p.defenderFinal[i] ?? x.textContent; });
  // v31.13: mark the die a perk adjusted — the final die minus the die as rolled, per die (15.h, 18.b, 18.c). The old adjustRound
  // marked EVERY die with a gold outline because it only checked that a final value existed; the badge now carries the meaning.
  const badge = (cells, raw, fin) => { const ds = G.dieBadges(raw, fin); cells.forEach((x, i) => { if (ds[i] > 0) { x.classList.add('boost'); x.insertAdjacentHTML('beforeend', `<span class="adj">+${ds[i]}</span>`); } }); };
  badge(dA, tr._rawA, p.attackerFinal); badge(dD, tr._rawD, p.defenderFinal);
  p.pairs.forEach((q, i) => { const aw = q.winner === 'attacker'; dA[i]?.classList.add(aw ? 'win' : 'lose'); dD[i]?.classList.add(aw ? 'lose' : 'win'); });
  dA.slice(p.pairs.length).forEach(x => x.classList.add('unused')); dD.slice(p.pairs.length).forEach(x => x.classList.add('unused'));
  $('.cp', tr).innerHTML = '<span class="pairs">' + p.pairs.map(q => `<span class="${q.winner === 'attacker' ? 'A' : 'D'}">${q.a} v ${q.d}</span>`).join('') + '</span>';
  await sleep(spd(450));
  $('.cl', tr).innerHTML = `<span class="loss">${p.attackerLoss ? '-' + p.attackerLoss : '0'}</span> / <span class="loss">${p.defenderLoss ? '-' + p.defenderLoss : '0'}</span>`;
  $('.ct', tr).innerHTML = `<b>${p.attackerTroopsAfter}</b> / <b>${p.defenderTroopsAfter}</b>`;
  if (p.defenderLoss > p.attackerLoss) SND.play('battle_attacker_win_round'); else if (p.attackerLoss > p.defenderLoss) SND.play('battle_defender_win_round');
  for (let i = 0; i < Math.min(p.defenderLoss, 3); i++) SND.later('battle_hit', i * 220 + 60);
  for (let i = 0; i < Math.min(p.attackerLoss, 3); i++) SND.later('troop_lost', i * 220 + 120);
  const kill = (sel, n) => { const alive = $$(sel + ' .bt:not(.dead)'); const order = [...alive.filter(t => t.classList.contains('borrowed')), ...alive.filter(t => !t.classList.contains('borrowed')).reverse()]; order.slice(0, n).forEach((t, i) => setTimeout(() => t.classList.add('dead'), i * 160)); };
  kill('#aTok', p.attackerLoss); kill('#dTok', p.defenderLoss);
  const ac = $('#aCount'), dc = $('#dCount'); ac.textContent = p.attackerTroopsAfter; dc.textContent = p.defenderTroopsAfter;
  if (p.attackerLoss) { ac.classList.remove('hit'); void ac.offsetWidth; ac.classList.add('hit'); }
  if (p.defenderLoss) { dc.classList.remove('hit'); void dc.offsetWidth; dc.classList.add('hit'); }
  if (bv) { bv.aCount = p.attackerTroopsAfter; bv.dCount = p.defenderTroopsAfter; }
  await sleep(spd(650));
}
/** v32.20: the alternate screen's version of animRoundRolled: the SAME record in the Battle tab (the row, the perks), without the popup's
 *  dice shuffle, sleeps or sounds — the screen plays the real round when it resolves. */
function bsRoundRolled(e) {
  if (!bv) bv = { title: 'Battle', att: pn(e.pub.attacker.player), attCls: col(e.pub.attacker.player), def: 'Defender', defCls: 'nat', rounds: [], borrowed: 0, attId: e.pub.attacker.player, defId: e.pub.defender.player };
  openBattlePop();
  const plain = /^(land attack: |defender: \d dice|only \d+ )/;
  for (const r of e.pub.attacker.reasons ?? []) if (!plain.test(r)) addPerk('a', r);
  for (const r of e.pub.defender.reasons ?? []) if (!plain.test(r)) addPerk('d', r);
  const a = e.pub.attacker.dice, d = e.pub.defender.dice;
  const tr = document.createElement('tr'); tr.dataset.r = e.pub.round; tr._rawA = [...a]; tr._rawD = [...d];
  tr.innerHTML = `<td><b>${e.pub.round}</b><small>${a.length}d6 v ${d.length}d6</small></td><td class="ca">${diceHtml(a, 'a', 0)}</td><td class="cp">-</td><td class="cd">${diceHtml(d, 'n', 0)}</td><td class="cl"></td><td class="ct"></td>`;
  $('#rt tbody').append(tr);
}
/** v32.20: ... and of animRoundResolved: the screen plays the engine's FINAL dice and REAL losses through battle.js, then the Battle tab's record
 *  is completed exactly as the classic popup completes it (same row text, same fallen tokens, same counts). */
async function bsRoundResolved(e, fast) {
  const p = e.pub;
  const tr0 = $(`#rt tbody tr[data-r="${p.round}"]`);   // v32.34 (Q283): the dice as rolled (public, from battleRoundRolled) give the screen's dice history its +N badges
  await BS.round(p, { fast, raw: { a: tr0?._rawA, d: tr0?._rawD } });
  const tr = $(`#rt tbody tr[data-r="${p.round}"]`);
  if (tr) {
    const dA = $$('.ca .d', tr), dD = $$('.cd .d', tr);
    dA.forEach((x, i) => { x.textContent = p.attackerFinal[i] ?? x.textContent; }); dD.forEach((x, i) => { x.textContent = p.defenderFinal[i] ?? x.textContent; });
    const badge = (cells, raw, fin) => { const ds = G.dieBadges(raw, fin); cells.forEach((x, i) => { if (ds[i] > 0) { x.classList.add('boost'); x.insertAdjacentHTML('beforeend', `<span class="adj">+${ds[i]}</span>`); } }); };
    badge(dA, tr._rawA, p.attackerFinal); badge(dD, tr._rawD, p.defenderFinal);
    p.pairs.forEach((q, i) => { const aw = q.winner === 'attacker'; dA[i]?.classList.add(aw ? 'win' : 'lose'); dD[i]?.classList.add(aw ? 'lose' : 'win'); });
    dA.slice(p.pairs.length).forEach(x => x.classList.add('unused')); dD.slice(p.pairs.length).forEach(x => x.classList.add('unused'));
    $('.cp', tr).innerHTML = '<span class="pairs">' + p.pairs.map(q => `<span class="${q.winner === 'attacker' ? 'A' : 'D'}">${q.a} v ${q.d}</span>`).join('') + '</span>';
    $('.cl', tr).innerHTML = `<span class="loss">${p.attackerLoss ? '-' + p.attackerLoss : '0'}</span> / <span class="loss">${p.defenderLoss ? '-' + p.defenderLoss : '0'}</span>`;
    $('.ct', tr).innerHTML = `<b>${p.attackerTroopsAfter}</b> / <b>${p.defenderTroopsAfter}</b>`;
  }
  const kill = (sel, n) => { const alive = $$(sel + ' .bt:not(.dead)'); const order = [...alive.filter(t => t.classList.contains('borrowed')), ...alive.filter(t => !t.classList.contains('borrowed')).reverse()]; order.slice(0, n).forEach(t => t.classList.add('dead')); };
  kill('#aTok', p.attackerLoss); kill('#dTok', p.defenderLoss);   // borrowed troops die first, as in the popup
  $('#aCount').textContent = p.attackerTroopsAfter; $('#dCount').textContent = p.defenderTroopsAfter;
  if (bv) { bv.aCount = p.attackerTroopsAfter; bv.dCount = p.defenderTroopsAfter; }
  bsInfo();
  await sleep(spd(250));
}
function endBattleView(e) {
  const p = e.pub; const sum = $('#bSum'); sum.className = 'b-sum on';
  const win = p.outcome === 'conquered';
  sum.innerHTML = `<b>${win ? 'VICTORY' : p.outcome === 'retreat' ? 'RETREAT' : 'DEFEAT'} after ${p.rounds} round(s)</b> · ${esc(p.winner && p.winner !== 'defender' ? pn(p.winner) + ' wins' : win ? '' : 'the defender holds')}${p.borrowedDead ? ` · ${p.borrowedDead} borrowed native(s) died` : ''}`;
  $('#bDot').style.display = 'none';
}
function drawArrow(from, to, color) {
  const A = data.provincesById[from]?.token, B = data.provincesById[to]?.token; if (!A || !B) { $('#arrows').innerHTML = ''; return; }
  const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  $('#arrows').innerHTML = `<defs><marker id="ah" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="${color}"/></marker></defs><line x1="${A.x + ux * 17}" y1="${A.y + uy * 17}" x2="${B.x - ux * 19}" y2="${B.y - uy * 19}" stroke="${color}" stroke-width="3" stroke-dasharray="7 4" marker-end="url(#ah)"/>`;
}

// ------------------------------------------------------------------ render
function render() {
  if (!C.S) return;
  const s = st();
  const nv = C.NET ? C.NET.me : G.viewerFor(s, C.viewer);   // M11: online, the screen always belongs to this page's own seat
  C.viewer = nv;
  document.body.dataset.whoActs = whoActs(s) ?? '';
  document.body.dataset.frame = topFrame(s)?.kind ?? (s.phase === 'turn' ? 'free' : s.phase);
  document.body.dataset.viewer = C.viewer ?? '';
  const legal = mineNow();
  document.body.dataset.humanTurn = legal.length ? '1' : '';
  renderTop(); renderPhase(legal); renderPlayers(); renderMap(legal); renderTable(); renderDecks(legal); renderHand(legal); renderLog(); renderBuilder(legal); renderBattleCtl(legal); renderAsk(legal); renderDrawCall(legal); renderChat();
  document.body.classList.toggle('p3mode', s.players.length >= 3);
  if (!C.busy && !bpDone && !s.battle && $('#ovBattle').classList.contains('on')) closeBattlePop();
  if (C.viewer && news[C.viewer]?.length && !C.busy) setTimeout(showNews, 0);
  deadEndFlag();
  sneakResumeCheck(legal);
  recallMoveCheck(legal);
}
/** v31.38 (18.o): the recall-end placement, opened from render() once the apply that carried the recallEnded event
 * has finished (see the recallEnded case). The window is the Game Roll frame: if it has passed (the roll was made,
 * or the seat changed) the pending choice is dropped silently — Later, in effect. If another modal is up (an AI
 * summary online), the check waits and retries: the picker is time-sensitive, the summary is not. */
let recallMovePending = null, recallMoveRetry = null;
function recallMoveCheck(legal) {
  if (!recallMovePending || C.busy) return;
  const s = st(); const f = topFrame(s);
  const list = (legal ?? []).filter(d => d.type === 'RECALL_MOVE_GENERAL');
  const windowOpen = s.phase === 'turn' && s.turn.step === 'gameRoll' && f?.kind === 'roll' && f.purpose === 'gameRoll' && C.viewer === recallMovePending;
  if (!windowOpen || !list.length) { recallMovePending = null; return; }   // rolled, another seat, or nowhere to go (owns nothing but Roma): Later, silently
  if (document.querySelector('#ovModal.on')) {   // another modal is up (an AI summary online): wait for it, then look again
    if (!recallMoveRetry) recallMoveRetry = setTimeout(() => { recallMoveRetry = null; if (recallMovePending) render(); }, 600);
    return;
  }
  recallMovePending = null;
  SND.play('button_click'); openRecallMove(list);
}
/** v31.10: a Sneak Attack target whose natives were rolled on selection (18.z): once the roll has landed, reopen the flow at the troops step. */
function sneakResumeCheck(legal) {
  if (!sneakResume) return;
  const s = st(); const p = s.provinces[sneakResume.target];
  if (p?.native.rolled === null) return;   // the roll has not landed yet
  const r = sneakResume; sneakResume = null;
  if (!document.querySelector('#ovModal.on')) return;   // the player dismissed the flow while the roll was in flight
  const me = s.players.find(x => x.id === s.turn.activePlayerId);
  if (s.phase !== 'turn' || s.turn.step !== 'actions' || !me?.hand.some(c => c.uid === r.uid)) return;
  const list = legal.filter(d => d.type === 'PLAY_CARD' && d.action.cardUid === r.uid);
  if (list.length) openSneakFlow(r.uid, list, { step: 'troops', from: r.from, target: r.target });
}
/**
 * v28 batch 7 item 1: with 2+ human players (hot-seat or online), a Game Card owed from the Game Roll gets a BIG public popup of WHO
 * must draw it, on every screen (guests too: a draw frame is public). The drawer gets a Draw button in it; it never blocks anyone
 * (not a modal), it can be hidden for this draw, and it goes away as soon as the card is drawn.
 */
let drawCallHidden = null;
function renderDrawCall(legal) {
  const el = $('#drawCall'); if (!el) return;
  const s = st(); const f = topFrame(s);
  const humans = s.players.filter(p => G.isHuman(s, p.id)).length;
  const on = !!f && f.kind === 'draw' && f.deck === 'game' && f.reason === 'reward' && humans >= 2 && !C.busy && drawCallHidden !== f.id && !hostHidden() && !G.offTurnDraw(s, data);   // v31.22: an off-turn reward draw resolves itself, so there is no Draw button to show
  if (!on) { el.classList.remove('on'); el.innerHTML = ''; delete el.dataset.frame; document.body.dataset.drawCall = ''; return; }
  if (el.dataset.frame === f.id) return;
  const mine = legal.find(d => d.type === 'DRAW_CARD');
  el.dataset.frame = f.id; el.dataset.who = f.player;
  el.innerHTML = `<div class="dc-box" style="--wc:var(--${col(f.player)})"><div class="dc-who"><b>${esc(pn(f.player))}</b></div><div class="dc-row"><img src="${img('back.game')}" alt=""><div class="dc-txt"><h2>${esc(pn(f.player))} draws a Game Card</h2><p>Game Roll reward (16.k, 16.l): ${esc(pn(f.player))}'s province came up, so ${esc(pn(f.player))} must draw a Game Card now.</p>`
    + `<div class="dc-btns">${mine ? `<button class="btn gold" id="dcDraw">🂠 Draw the Game Card</button>` : `<span class="small">Waiting for ${esc(pn(f.player))}…</span>`}<button class="btn sm" id="dcHide">Hide</button></div></div></div></div>`;
  el.classList.add('on'); document.body.dataset.drawCall = f.player;
  $('#dcHide').onclick = () => { drawCallHidden = f.id; renderDrawCall(mineNow()); };
  const b = $('#dcDraw'); if (b) b.onclick = () => { const d = mineNow().find(x => x.type === 'DRAW_CARD'); if (d) { el.classList.remove('on'); human(d); } };
}
/** v31.27 (Update 2): the player chat that replaced the Which Die? panel. In-game only and ephemeral: the list is
 *  never written to the game log or a save, and a new game (or a reload) starts empty. Transport: online, the host
 *  relays every line to every screen (host.js broadcastChat), so each screen sees each line once, in the same order;
 *  a guest renders its own line when the host broadcasts it back, never on send. Hot-seat: the shared screen, and the
 *  sender is the player whose turn/view it is (C.viewer). Solo vs AI: there is no other human to message, so the box
 *  stays visible but disabled, with a note saying so. Emoji taps send at once; an emoji-only line renders big. */
let chatLog = Chat.createChatLog();
let chatRendered = -1, chatSoloShown = null;
const chatSolo = () => !C.S || G.humans(st()).length < 2;
function addChat(m) { if (chatLog.add(m)) renderChat(); }
function chatSender() { const s = st(); const me = C.NET?.me ?? C.viewer; return { from: me ?? null, name: G.nameOf(s, me) }; }
function sendChat(text) {
  const clean = Chat.cleanChatText(text);
  if (!clean || !C.S || chatSolo()) return false;
  const m = Chat.makeChatMessage({ ...chatSender(), text: clean });
  if (C.NET?.role === 'host') { addChat(m); C.NET.room.broadcastChat(m); return true; }   // the host shows its own line at once
  if (C.NET?.role === 'guest') {
    if (!C.NET.client.chat(clean)) { toast('Reconnecting to the host: wait a moment'); return false; }
    return true;   // the line renders when the host broadcasts it back
  }
  addChat(m); return true;   // hot-seat: the shared screen
}
function renderChat() {
  const list = $('#chatList'); if (!list) return;
  const solo = chatSolo();
  if (chatRendered === chatLog.version && chatSoloShown === solo) return;
  chatRendered = chatLog.version; chatSoloShown = solo;
  const s = C.S ? st() : null;
  list.innerHTML = chatLog.list.length ? chatLog.list.map(m => m.emoji
    ? `<div style="line-height:1.4"><b style="color:var(--${s ? col(m.from) : 'p1'})">${esc(m.name)}</b> <span style="font-size:1.7em;line-height:1">${esc(m.text)}</span></div>`
    : `<div style="line-height:1.35"><b style="color:var(--${s ? col(m.from) : 'p1'})">${esc(m.name)}</b> <span>${esc(m.text)}</span></div>`).join('')
    : '<div class="small" style="color:#8a7a55">No messages yet — say hello, or tap an emoji below.</div>';
  list.scrollTop = list.scrollHeight;
  const inp = $('#chatInput'), btn = $('#chatSend'), em = $('#chatEmojis'), note = $('#chatNote');
  if (inp) inp.disabled = solo;
  if (btn) btn.disabled = solo;
  if (em) em.style.opacity = solo ? '0.4' : '';
  if (note) { note.hidden = !solo; if (solo) note.textContent = 'Only you in this game — chat needs another human player (online or pass-and-play).'; }
}
function wireChat() {
  const em = $('#chatEmojis'); if (!em) return;
  em.innerHTML = Chat.CHAT_EMOJIS.map(e => `<button type="button" data-emoji="${e}" aria-label="Send ${e}" style="font-size:1.35em;line-height:1;padding:3px 6px;border:1px solid var(--line,#c9b98a);border-radius:6px;background:#fffdf6;cursor:pointer">${e}</button>`).join('');
  $$('#chatEmojis [data-emoji]').forEach(b => b.onclick = () => { if (sendChat(b.dataset.emoji)) SND.play('button_click'); });
  const go = () => { const inp = $('#chatInput'); if (inp && sendChat(inp.value)) { inp.value = ''; SND.play('button_click'); } };
  $('#chatSend').onclick = go;
  $('#chatInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
}
/** v26.1: a prompt nobody can answer is never a silent dead end: the host (or the local page) says so at once and offers the save
 *  file to send (the engine's own fuzz tests find none; this is the safety net). */
let deadSeen = null;
function deadEndFlag() {
  if (!C.S || C.NET?.role === 'guest' || C.busy) return;
  const d = G.deadEnd(full(), data); document.body.dataset.deadEnd = d ? d.frame : '';
  if (!d) { deadSeen = null; return; }
  const key = (topFrame(full())?.id ?? 'free') + '|' + C.S.steps.length; if (deadSeen === key) return; deadSeen = key;
  console.error('dead end', d.text);
  setTimeout(() => openModal(`<div class="ask" id="deadEnd" style="max-width:520px"><h2>The game cannot go on</h2><p>${esc(d.text)} This is a bug in the game, not something you did.</p><p class="small">Export a save file and send it to us: the save loads at this exact position once it is fixed.</p><button class="btn gold" id="deSave">Export a save file</button> <button class="btn" data-close>Close</button></div>`), 0);
  setTimeout(() => { const b = $('#deSave'); if (b) b.onclick = () => { download(G.saveFileName(st()), JSON.stringify(makeSaveNow('file'))); toast('Save file exported'); }; }, 10);
}
function renderTop() {
  const s = st();
  $('#tbInfo').textContent = s.phase === 'setup' ? `Setup · seed ${C.S.seed.split('#')[0]}` : `Turn ${s.turn.number} · round ${s.turn.round} · seed ${C.S.seed.split('#')[0]} · ${elapsedMinutes()} min${C.S.test ? ' · 🧪 TEST' : ''}`;   // v31.33: a test game is never confused with a real one; v32.6: elapsed game time in minutes
  const bt = $('#bTestSetup'); if (bt) bt.hidden = !C.S.test;
  renderUnusedPill(s);
}
/** v32.37 (17.ab): the top-bar unused-action Gold pill, its breakdown popover and the Game-deck counter (public data only). */
function renderUnusedPill(s) {
  const w = $('#tbUgWrap'); if (!w) return;
  w.hidden = !s || s.phase === 'setup';
  if (w.hidden) return;
  const u = G.unusedGoldInfo(s, data, C.viewer);
  $('#tbUnused').textContent = u.label; $('#tbDeck').textContent = u.deckLabel;
  $('#tbUgPop').innerHTML = `<b>${esc(u.label)} per unused action</b><ul>${u.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
  if (!w.dataset.wired) { w.dataset.wired = '1'; const b = $('#tbUnused');
    b.onclick = e => { e.stopPropagation(); const o = !w.classList.contains('open'); w.classList.toggle('open', o); b.setAttribute('aria-expanded', String(o)); };
    document.addEventListener('click', e => { if (!w.contains(e.target)) { w.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); } }); }
}
function renderPhase(legal) {
  const s = st(); const f = topFrame(s); const a = s.phase === 'turn' ? s.turn.activePlayerId : whoActs(s);
  $('#phasebar').style.setProperty('--pc', `var(--${col(a)})`);
  const used = s.phase === 'turn' ? G.actionsUsedLabel(s, data) : null;
  $('#phWho').innerHTML = s.phase === 'setup' ? 'Setup' : s.phase === 'finished' ? `Game over: ${esc(pn(s.winner))} wins` : `${esc(pn(a))}'s turn<span class="turnflag" style="background:var(--${col(a)})">turn ${s.turn.number}</span>`;
  const si = G.stepIndex(s);
  const rollDue = legal.find(d => d.type === 'ROLL' && f?.purpose !== 'battleRound' && f?.purpose !== 'loyalty');
  const chips = s.phase === 'setup' ? '<span class="chip cur"><b>0</b>Setup</span>' : G.STEP_CHIPS.map(([, n], i) => `<span class="chip ${i < si ? 'done' : i === si ? 'cur' : ''}"><b>${i < si ? '✓' : i + 1}</b>${n}</span>${i === 3 && used ? `<span class="actcount" id="actCount" title="Actions used this turn">${used}</span>` : ''}`).join('<span class="arrow">▸</span>');   // v31.22: the move counter sits right next to the "4. Actions" chip, not up in the player line
  $('#phChips').innerHTML = chips + (rollDue ? `<button type="button" class="btn sm gold" id="bRollTop" ${C.busy ? 'disabled' : ''}>🎲 ${esc(rollDue.label)}</button>` : '');
  const rt = $('#bRollTop'); if (rt) rt.onclick = () => { if (!C.busy) human(rollDue); else SND.play('error_denied'); };
  const w = whoActs(s); let html = ''; let prompt = esc(G.describePrompt(s, data));
  if (s.phase === 'finished') html = '<button class="btn gold" id="bOver">Results</button>';
  else if (!legal.length) {
    html = `<span class="small">${G.isHuman(s, w) ? 'Waiting for ' + esc(pn(w)) : esc(pn(w)) + ' (AI) is thinking…'}</span> ${C.NET?.role === 'guest' ? '' : `<button class="btn sm" id="bPause">${C.aiPaused ? 'Resume AI ▶' : 'Pause AI ⏸'}</button>`}`;
  } else if (!f) {
    // batch 4 item 4: the turn's action buttons sit in the active player's panel; the phase bar only hints
    html = `<span class="small phhint">◂ Your actions: in ${esc(pn(w))}'s panel, on the left</span>`;
    prompt = `<b class="you">${esc(pn(w))}</b>: actions <b class="actcount">${G.actionsUsedLabel(s, data)}</b>. Attack, Ally or Move, buy or build, play a card, or click a province. ${ab ? '<em>Builder open: see the Builder tab.</em>' : ''}`;
  } else {
    // M7 item 10: the roll and draw buttons sit in the active player's panel, next to the die
    if (f.kind === 'roll' && (f.purpose === 'battleRound' || f.purpose === 'loyalty')) html = `<span class="small phhint">▸ in the battle window</span>`;
    else if (f.kind === 'roll' || f.kind === 'draw') html = `<span class="small phhint">◂ ${f.kind === 'roll' ? 'Roll' : 'Draw'} in ${esc(pn(w))}'s panel, on the left</span>`;
    else html = `<span class="small phhint">◂ ${esc(G.frameTitle(s, data))}: in ${esc(pn(w))}'s panel</span>`;
    prompt = `<b class="you">${esc(pn(w))}</b>: ${esc(G.frameTitle(s, data))} · ${esc(G.describePrompt(s, data).replace(/^.*?: /, ''))}`;
  }
  $('#phActions').innerHTML = html;
  const ban = saturnaliaActive(s);   // v32.16 (18.ah): the banner tells a human why Roman-on-Roman attacks are refused
  if (ban) prompt += ` <span class="satban" title="Saturnalia! (18.ah): no Roman may attack another Roman ${esc(saturnaliaUntilPhrase(ban))}. Only neutrals and Carthage can be attacked.">🎉 Saturnalia! — no Roman attacks another Roman ${esc(saturnaliaUntilPhrase(ban))}</span>`;
  $('#phPrompt').innerHTML = prompt;
  const pz = $('#bPause'); if (pz) pz.onclick = () => { C.aiPaused = !C.aiPaused; render(); schedule(); };
  const bo = $('#bOver'); if (bo) bo.onclick = () => { overShown = false; showGameOver(); };
}
function openMenu(k, legal) {
  if (k === 'build') { openBuild(); return; }
  if (k === 'card') { openCardMenu(legal); return; }
  if (k === 'buy') { openBuy(); return; }
  if (k === 'sell') { openSell(); return; }
  const c = G.categorize(legal)[k];
  const title = { buy: 'Buy', build: 'Build', card: 'Play a card', scout: 'Scout a target (roll its natives)', other: 'More actions' }[k];
  openModal(`<div class="ask menu" style="display:flex;flex-direction:column;gap:8px;min-width:380px"><h2>${title}</h2><div class="opts">${optionsHtml(c)}</div><div class="foot"><span class="small">An action costs 1 of your 2 actions unless it says free.</span><button class="btn" data-close>Cancel</button></div></div>`);
  wireOptions($('#modalBox'), c, () => closeModal());
}
// ------------------------------------------------------------------ the step-by-step Build screen (M6 item 9): what -> where (-> border) -> pay or use the saved card
let bs = null;   // {piece, province} — v31.30 (19.k): no facing any more, a Wall defends from all sides
let tc = null;   // {frame, placed: [{province, n}], n, province} — v32.41 (#40): the troop chooser state, reset when the frame changes
function openBuild(piece = null, fromCard = null) { bs = { piece, province: null, fromCard }; openModal('<div id="buildBox"></div>', { cls: 'buildmodal' }).then(() => { bs = null; }); renderBuild(); }
function buildHtml(model, inFrame) {
  const P = model.pieces; const pc = bs.piece ? P.find(x => x.piece === bs.piece) : null;
  const pv = pc && bs.province ? pc.provinces.find(x => x.id === bs.province) : null;
  const stepNo = !pc ? 1 : pc.piece === 'catapult' ? 3 : !pv ? 2 : 3;
  const chips = ['What', 'Where', inFrame ? 'Build' : 'Pay or use a card'].map((n, i) => `<span class="bd-step ${i + 1 === stepNo ? 'cur' : i + 1 < stepNo ? 'done' : ''}">${i + 1} ${n}</span>`).join('');
  const back = stepNo > 1 && !(inFrame && stepNo === 2 && !bs.province) ? '<button class="btn sm" id="bsBack">◀ Back</button>' : '';
  let body = '';
  if (!pc) {
    body = `<div class="bs-pieces">${P.map(x => `<button class="bs-piece ${x.enabled ? '' : 'off'}" data-piece="${x.piece}" ${x.enabled ? '' : 'disabled'}><img src="${img(x.piece === 'catapult' ? 'item.catapult' : 'card.' + x.piece)}" alt=""><b>${x.name}</b><span>${x.piece === 'catapult' ? `${x.cost} Gold · 1 action · you own ${x.owned}` : `${x.cost === 0 ? 'free' : x.cost + ' Gold'} · ${x.noAction ? 'no action' : '1 action'}`}</span>${x.saved ? `<span class="bs-saved">you hold ${x.saved} saved ${x.name} card${x.saved > 1 ? 's' : ''} (free)</span>` : ''}${x.reason ? `<span class="bs-why">${esc(x.reason)}</span>` : ''}</button>`).join('')}</div>`;
  } else if (pc.piece === 'catapult') {
    body = `<p>A Catapult is permanent: in every attack, each Catapult cancels the defender's Wall bonus for the first 2 rolls (19.u). You own ${pc.owned}.</p><div class="bs-go"><button class="btn gold" data-key="${attr(G.descKey(pc.paid))}">Buy a Catapult for ${pc.cost} Gold (1 action)</button></div>`;
  } else if (!pv) {
    body = `${bs.fromCard ? `<p id="bsFromCard"><b>Using your saved ${pc.name} card: free, no Gold, no action.</b> Pick the province.</p>` : ''}<p class="small">Which province gets the ${pc.name}?${pc.reason ? ' <i>' + esc(pc.reason) + '</i>' : ''}</p><div class="bs-grid">${pc.provinces.map(x => { const p = st().provinces[x.id]; return `<button class="btn" data-prov="${x.id}"><b>${esc(x.name)}</b><span class="small">${p.troops} troops</span></button>`; }).join('')}</div>`;
  } else {
    const o = pv; const where = `${pc.name} in ${pv.name}`;
    const btns = [];
    if (o.free) btns.push(`<button class="btn gold" data-key="${attr(G.descKey(o.free))}">${inFrame ? `Build the ${esc(where)} (free)` : `Use your saved ${pc.name} card: free, no action`}</button>`);
    if (o.paid) btns.push(`<button class="btn ${o.free ? '' : 'gold'}" data-key="${attr(G.descKey(o.paid))}">${pc.cost === 0 ? (pc.noAction ? 'Build for free (no action)' : 'Build for free (1 action)') : `Pay ${pc.cost} Gold (1 action)`}</button>`);
    body = `<p><b>${esc(where)}</b></p>${o.free && o.paid ? `<p class="small">You hold a saved ${pc.name} card. Use it for free (no Gold, no action, 19.p, 20.f), or pay and keep the card?</p>` : o.free && !inFrame ? `<p class="small">Your saved ${pc.name} card builds it for free (no Gold, no action).${pc.reason ? ' Paying is not possible: ' + esc(pc.reason) + '.' : ''}</p>` : ''}<div class="bs-go">${btns.join('')}</div>`;
  }
  const foot = inFrame ? (model.save ? `<button class="btn" data-key="${attr(G.descKey(model.save))}">Save the card for later</button>` : '') : '<button class="btn" data-close>Cancel</button>';
  const head = inFrame ? `Free ${P[0].name} card: build it now or save it` : `Build · ${model.gold} Gold · ${model.actionsLeft} action${model.actionsLeft === 1 ? '' : 's'} left`;
  return `<div class="ask build" id="buildScreen" data-step="${stepNo}"><h2>${esc(head)}</h2><div class="bd-steps">${chips}</div><div class="bs-body">${body}</div><div class="foot">${back}<span class="spacer"></span>${foot}</div></div>`;
}
function wireBuild(root, legal, rerender, done) {
  $$('[data-piece]', root).forEach(b => b.onclick = () => { SND.play('button_click'); bs.piece = b.dataset.piece; bs.province = null; rerender(); });
  $$('[data-prov]', root).forEach(b => b.onclick = () => { SND.play('province_select'); bs.province = b.dataset.prov; rerender(); });
  const bk = $('#bsBack', root); if (bk) bk.onclick = () => { if (bs.province) bs.province = null; else bs.piece = null; rerender(); };
  $$('[data-key]', root).forEach(b => b.onclick = () => { const d = legal.find(x => G.descKey(x) === b.dataset.key); if (!d) { SND.play('error_denied'); return; } done(); human(d); });
  $$('[data-close]', root).forEach(b => b.onclick = closeModal);
}
function renderBuild() {
  const root = $('#buildBox'); if (!root || !bs) return;
  const legal = mineNow(); const m = G.buildSteps(st(), data, legal);
  root.innerHTML = buildHtml(m, false);
  wireBuild(root, legal, renderBuild, () => closeModal());
}

// ------------------------------------------------------------------ M7 item 4: the step-by-step Buy screen: what -> where -> pay
let bys = null;   // {item, province}
function openBuy() { bys = { item: null, province: null }; openModal('<div id="buyBox"></div>', { cls: 'buildmodal' }).then(() => { bys = null; }); renderBuy(); }
function buyHtml(m) {
  const it = bys.item ? m.items.find(x => x.item === bys.item) : null;
  const pv = it && bys.province ? it.provinces.find(x => x.id === bys.province) : null;
  const stepNo = !it ? 1 : it.provinces.length === 0 ? 3 : !pv ? 2 : 3;   // v31.14: Prestige has no province, so it skips "Where" and goes straight to paying
  const chips = ['What', 'Where', 'How to pay'].map((n, i) => `<span class="bd-step ${i + 1 === stepNo ? 'cur' : i + 1 < stepNo ? 'done' : ''}">${i + 1} ${n}</span>`).join('');
  const back = stepNo > 1 ? '<button class="btn sm" id="bsBack">◀ Back</button>' : '';
  const sellHint = m.sellable ? `<button class="btn sm" id="buySell">Short of Gold? Sell a card (+${data.rules.sellCard?.gold ?? 2} Gold, free)…</button>` : '';
  let body;
  if (!it) {
    body = `<div class="bs-pieces">${m.items.map(x => `<button class="bs-piece ${x.enabled ? '' : 'off'}" data-item="${x.item}" ${x.enabled ? '' : 'disabled'}><img src="${img(x.item === 'gameCard' ? 'back.game' : x.item === 'prestige' ? 'card.prestige' : 'card.troop_1')}" alt=""><b>${x.name}</b><span>${esc(x.costText)}</span>${x.reason ? `<span class="bs-why">${esc(x.reason)}</span>` : ''}</button>`).join('')}</div>`;
  } else if (!pv && it.provinces.length) {
    const n = it.n ?? 1;
    const q = it.item === 'gameCard' ? 'Which province pays the troop? At least 1 must stay there (17.s, 17.f).' : `Which province gets ${n === 1 ? 'the new troop' : 'all ' + n + ' troops'}?`;
    body = `<p class="small">${q}</p><div class="bs-grid">${it.provinces.map(x => `<button class="btn ${x.enabled ? '' : 'off'}" data-prov="${x.id}" ${x.enabled ? '' : 'disabled'}><b>${esc(x.name)}</b><span class="small">${x.troops} troop${x.troops === 1 ? '' : 's'}${x.reason ? ' · ' + esc(x.reason) : it.item === 'gameCard' ? ` → ${x.troops - 1}` : ` → ${x.troops + n}`}</span></button>`).join('')}</div>`;
  } else {
    const n = it.n ?? 1;
    const paid = pv?.paid ?? it.paid;
    const what = it.item === 'prestige' ? '1 Prestige — banked and permanent (22.g)' : it.item === 'gameCard' ? `1 Game Card, paying a troop from ${pv.name}` : pv ? `${n} troop${n === 1 ? '' : 's'} in ${pv.name}` : `${n} troops — choose where they go`;   // v32.41 (#40): a pack has no province yet — the chooser follows
    body = `<p><b>${esc(what)}</b></p><p class="small">${it.item === 'prestige' ? 'Bought Prestige is banked and permanent — it is never lost when the Gold is spent or confiscated (22.g).' : 'No card makes this free, so it is paid in Gold.'} The whole purchase uses 1 of your ${data.rules.actionsPerTurn} actions.</p><div class="bs-go"><button class="btn gold" data-key="${attr(G.descKey(paid))}">Pay ${it.cost} Gold${it.item === 'gameCard' ? ' + 1 troop' : ''} (1 action) ▶</button></div><p class="small">You have ${m.gold} Gold; ${m.gold - it.cost} left after.</p>`;
  }
  return `<div class="ask build" id="buyScreen" data-step="${stepNo}"><h2>Buy · ${m.gold} Gold · ${m.actionsLeft} action${m.actionsLeft === 1 ? '' : 's'} left</h2><div class="bd-steps">${chips}</div><div class="bs-body">${body}</div><div class="foot">${back}${stepNo === 1 ? sellHint : ''}<span class="spacer"></span><button class="btn" data-close>Cancel</button></div></div>`;
}
function renderBuy() {
  const root = $('#buyBox'); if (!root || !bys) return;
  const legal = mineNow(); const m = G.buySteps(st(), data, legal);
  root.innerHTML = buyHtml(m);
  $$('[data-item]', root).forEach(b => b.onclick = () => { SND.play('button_click'); bys.item = b.dataset.item; bys.province = null; renderBuy(); });
  $$('[data-prov]', root).forEach(b => b.onclick = () => { SND.play('province_select'); bys.province = b.dataset.prov; renderBuy(); });
  const bk = $('#bsBack', root); if (bk) bk.onclick = () => { if (bys.province) bys.province = null; else bys.item = null; renderBuy(); };
  const sh = $('#buySell', root); if (sh) sh.onclick = () => openSell();
  $$('[data-key]', root).forEach(b => b.onclick = () => { const d = legal.find(x => G.descKey(x) === b.dataset.key); if (!d) { SND.play('error_denied'); return; } closeModal(); human(d); });
  $$('[data-close]', root).forEach(b => b.onclick = closeModal);
}
// ------------------------------------------------------------------ M7 item 6: selling cards (20.p): free, +2 Gold each, in hand or saved
function openSell() {
  const list = mineNow().filter(d => d.type === 'SELL_CARD');
  const g = data.rules.sellCard?.gold ?? 2;
  const rows = list.map(d => { const c = st().cards[d.action.cardUid]; const def = data.cardDefsById[c.def]; const saved = G.playerById(st(), whoActs(st()))?.savedResources.some(x => x.uid === d.action.cardUid);
    return `<button class="btn sellrow" data-key="${attr(G.descKey(d))}" data-uid="${d.action.cardUid}"><img src="${img('card.' + c.def)}" alt="">${esc(def?.name ?? c.def)}${saved ? ' <span class="small">(saved)</span>' : ''} <span class="spacer"></span><b>+${sellGold(st(), data, whoActs(st()), d.action.cardUid)} Gold</b></button>`; }).join('');
  openModal(`<div class="ask menu" id="sellScreen" style="display:flex;flex-direction:column;gap:8px;min-width:400px"><h2>Sell a card · +${g} Gold each</h2><p class="small">Selling is free (not an action). The card goes to its discard pile (20.p).${list.some(d => sellGold(st(), data, whoActs(st()), d.action.cardUid) > g) ? ' Your Coin Master (Selling a Card) adds 1 Gold to each sale, itself included (18.aa); selling it ends the bonus.' : ''}</p><div class="opts bs-list">${rows || '<span class="small">Nothing to sell.</span>'}</div><div class="foot"><span class="spacer"></span><button class="btn" data-close>Close</button></div></div>`);
  $$('#sellScreen [data-key]').forEach(b => b.onclick = () => { const d = list.find(x => G.descKey(x) === b.dataset.key); if (!d) return; closeModal(); SND.play('gold_gain'); human(d); });
}
// ------------------------------------------------------------------ M7 item 8: free general move (15.j): as many times as you want, along your own chain (v31.17)
function openGenMove() {
  const s = st(); const pid = whoActs(s); const list = mineNow().filter(d => d.type === 'MOVE_GENERAL');
  const g = G.playerById(s, pid)?.general; const gen = g ? data.generalsById[g.id] : null;
  const rows = list.map(d => { const p = s.provinces[d.action.to]; return `<button class="btn tgt" data-key="${attr(G.descKey(d))}" data-prov="${d.action.to}"><b>${esc(prov(d.action.to))}</b> <span class="small">${p.troops} troop${p.troops === 1 ? '' : 's'}${p.status === 'allied' ? ' · allied' : ''}</span></button>`; }).join('');
  openModal(`<div class="ask menu" id="genTargets" style="display:flex;flex-direction:column;gap:8px;min-width:420px"><h2>Move ${esc(gen?.name ?? 'your general')} (free)</h2><p class="small">Now in <b>${esc(g?.at ? prov(g.at) : '?')}</b>. As many times as you want, any time after the Revolt Roll, along a chain of your own provinces. It is not an action (15.j).</p><div class="opts bs-list">${rows}</div><div class="foot"><span class="spacer"></span><button class="btn" data-close>Cancel</button></div></div>`);
  $$('#genTargets [data-prov]').forEach(b => { b.onmouseenter = () => flashToken(b.dataset.prov); });
  $$('#genTargets [data-key]').forEach(b => b.onclick = () => { const d = list.find(x => G.descKey(x) === b.dataset.key); if (!d) return; closeModal(); human(d); });
}
// ------------------------------------------------------------------ v31.38 (18.o): the recall-end destination picker — the Actions-step openGenMove,
// for the pre-roll placement. Cancel leaves the general in Roma (the Later path: he moves in the Actions step).
function openRecallMove(list) {
  const s = st(); const pid = whoActs(s);
  const g = G.playerById(s, pid)?.general; const gen = g ? data.generalsById[g.id] : null;
  const rows = list.filter(d => d.type === 'RECALL_MOVE_GENERAL').map(d => { const p = s.provinces[d.action.to]; return `<button class="btn tgt" data-key="${attr(G.descKey(d))}" data-prov="${d.action.to}"><b>${esc(prov(d.action.to))}</b> <span class="small">${p.troops} troop${p.troops === 1 ? '' : 's'}${p.status === 'allied' ? ' · allied' : ''}</span></button>`; }).join('');
  openModal(`<div class="ask menu" id="recallGenTargets" style="display:flex;flex-direction:column;gap:8px;min-width:420px"><h2>Place ${esc(gen?.name ?? 'your general')} before the Game Roll (free)</h2><p class="small">Now in <b>Roma</b>. Your recall is over — place him in any owned province before the Game Roll. It is not an action (18.o).</p><div class="opts bs-list">${rows}</div><div class="foot"><span class="spacer"></span><button class="btn" data-close>Cancel</button></div></div>`);
  $$('#recallGenTargets [data-prov]').forEach(b => { b.onmouseenter = () => flashToken(b.dataset.prov); });
  $$('#recallGenTargets [data-key]').forEach(b => b.onclick = () => { const d = list.find(x => G.descKey(x) === b.dataset.key); if (!d) return; closeModal(); human(d); });
}
/** Buy a Merchant ship (5 Gold, 1 action) in two steps, or move one you own. */
function openShips() {
  const move = mineNow().filter(d => d.type === 'MOVE_MERCHANT_SHIP');
  const cost = shipCost(st(), data, whoActs(st()));   // v32.30 (Q271/Q273): 0 = free for Pompey
  let first = null, second = null;
  const row = d => `<button class="btn" data-key="${attr(G.descKey(d))}"><b>${esc(d.label)}</b></button>`;
  openModal(`<div class="ask menu" id="shipPick" style="display:flex;flex-direction:column;gap:8px;min-width:420px"><img class="shipart" src="assets/ships/merchant_ship.png" alt="Merchant ship"><h2>Buy a Merchant ship · ${goldPrice(cost)}</h2><p class="small">One action. Pick two provinces joined by sea. One ship of yours per link (22.c, 22.d).</p><div class="sec">1 · Your coastal province</div><div class="opts bs-list" id="shipStep1"></div><div class="sec">2 · The province it connects to</div><div class="opts bs-list" id="shipStep2"></div><div class="foot"><button class="btn gold" id="shipConfirm" type="button" disabled>Buy for ${goldPrice(cost)}</button><span class="spacer"></span><button class="btn" data-close>Cancel</button></div>${move.length ? `<div class="sec">Move · free</div><div class="opts bs-list">${move.map(row).join('')}</div>` : ''}</div>`);
  const paint = () => {
    const s = st(); const pid = whoActs(s);
    const step1 = shipBuyProvinces(s, data, pid);
    if (first && !step1.includes(first)) { first = null; second = null; }
    const step2 = first ? shipBuyProvinces(s, data, pid, first) : [];
    if (second && !step2.includes(second)) second = null;
    const chips = (ids, step, picked) => ids.map(id => `<button type="button" class="btn${id === picked ? ' gold' : ''}" data-ship-step="${step}" data-prov="${id}">${esc(prov(id))}</button>`).join('') || `<span class="small">${step === 1 ? 'No coastal province of yours can take a new ship.' : first ? 'No open sea link from there.' : 'Pick the first province.'}</span>`;
    $('#shipStep1').innerHTML = chips(step1, 1, first);
    $('#shipStep2').innerHTML = chips(step2, 2, second);
    const ok = $('#shipConfirm');
    ok.disabled = !(first && second);
    $$('#shipPick [data-ship-step]').forEach(b => b.onclick = () => {
      if (b.dataset.shipStep === '1') { if (first !== b.dataset.prov) second = null; first = b.dataset.prov; }
      else second = b.dataset.prov;
      flashToken(b.dataset.prov); paint();
    });
  };
  paint();
  $('#shipConfirm').onclick = () => {
    const [a, b] = first < second ? [first, second] : [second, first];
    const d = mineNow().find(x => x.type === 'BUY_MERCHANT_SHIP' && x.action.a === a && x.action.b === b);
    if (!d) return;
    closeModal(); human(d);
  };
  $$('#shipPick [data-key]').forEach(b => b.onclick = () => { const d = move.find(x => G.descKey(x) === b.dataset.key); if (!d) return; closeModal(); human(d); });
}

// ------------------------------------------------------------------ v32.6: the Cards and Roads stat buttons (renderPlayers)
// The Cards stat opens the full list of cards lost by that player (18.af Spy thefts, and since v32.8 the Emperor's tax losses, 18.u) — every card, not just the most
// recent. The Roads stat opens the expected Merchant Bonus (22.b) and the history of Gold Bandits on the Road! stole (18.ae).
function openStolenCards(pid) {
  const s = st(); const p = G.playerById(s, pid); const rows = (p.stolenCards ?? []);
  const face = def => `<img src="${img('card.' + def)}" alt="" style="height:40px;border-radius:4px;vertical-align:middle;margin-right:6px">`;
  const line = r => r.source === 'tax' ? `taken by the Emperor's tax · turn ${r.turn}` : `stolen by ${esc(pn(r.thief))} · turn ${r.turn}`;   // v32.8 (Update 5): the list also shows cards lost to Rome (18.u)
  openModal(`<div class="ask" style="max-width:460px"><h2>Cards lost by ${esc(p.name)}</h2>
    ${rows.length ? `<div class="stolenlist">${rows.map(r => `<div class="stolenrow">${face(r.def)}<span><b>${esc(data.cardDefsById[r.def]?.name ?? r.def)}</b> — ${line(r)}</span></div>`).join('')}</div>` : `<p class="small">No card has been lost by ${esc(p.name)} yet.</p>`}
    <p class="small dim">Spy in the Tent! (18.af) steals a card from a rival — the Emperor's tax (18.u) takes cards at random when Rome Is Displeased. Bandits on the Road! takes Gold, not cards.</p>
    <button class="btn gold" data-close>Close</button></div>`);
}
function openRoadsInfo(pid) {
  const s = st(); const p = G.playerById(s, pid);
  const roads = roadNetwork(s, data, pid).roads;
  const bonus = merchantBonusFor(s, data, pid, roads);
  const collected = p.merchantBonusCollected ?? 0;   // v32.11 (22.b): total Merchant Bonus actually collected, all game (old saves: 0)
  const losses = (p.banditsLosses ?? []);
  const lostThisTurn = losses.filter(l => l.turn === s.turn.number).reduce((a, l) => a + l.gold, 0);
  openModal(`<div class="ask" style="max-width:460px"><h2>${esc(p.name)}'s Roads</h2>
    <p>${roads} Road${roads === 1 ? '' : 's'} reaching Roma — expected Merchant Bonus <b>+${bonus} Gold</b> a turn (22.b)${p.general?.id === 'augustus' && bonus > 0 ? ' (includes Augustus +2, v32.30)' : ''}.</p>
    <p>Merchant Bonus collected so far this game: <b>${collected} Gold</b> (22.b).</p>
    ${p.noMerchantBonus ? `<p class="small"><b>No Merchant Bonus next turn</b> — Bandits on the Road! was played on ${esc(p.name)}.</p>` : ''}
    ${lostThisTurn ? `<p><b>Lost ${lostThisTurn} Gold to Bandits on the Road! this turn.</b></p>` : ''}
    <h3>Gold stolen by Bandits on the Road!</h3>
    ${losses.length ? `<div class="stolenlist">${losses.map(l => `<div class="stolenrow"><span><b>${l.gold} Gold</b> — stolen by ${esc(pn(l.thief))} · turn ${l.turn}${l.turn === s.turn.number ? ' · <b>this turn</b>' : ''}</span></div>`).join('')}</div>` : `<p class="small">No Gold has been stolen from ${esc(p.name)} by Bandits on the Road! yet.</p>`}
    <button class="btn gold" data-close>Close</button></div>`);
}

// ------------------------------------------------------------------ Play a card: pick the card, then (Revolt!, Assassin!, Bribe) pick the enemy province yourself (M6 item 8)
function openCardMenu(legal) {
  // v32.1 (Q237): "Card…" opens the hand — every card held: the playable ones as buttons (pick a target next), the rest greyed with
  // the reason (battle cards: commit them when you attack or are attacked; passive cards; held too briefly; slot used)
  const c = G.categorize(legal).card; const byUid = {};
  for (const d of c) (byUid[d.action.cardUid] ??= []).push(d);
  const s = st(); const me = s.turn.activePlayerId; const hand = G.handCards(s.players.find(p => p.id === me));
  const face = (def, grey = false) => `<img src="${img('card.' + def)}" alt="" style="height:64px;border-radius:4px;vertical-align:middle;margin-right:6px${grey ? ';filter:grayscale(1)' : ''}">`;
  const rows = Object.entries(byUid).map(([uid, ds]) => { const def = s.cards[uid].def; return `<button class="btn" data-card="${uid}">${face(def)}${esc(data.cardDefsById[def]?.name ?? def)} <span class="small">(${ds.length} target${ds.length === 1 ? '' : 's'})</span></button>`; }).join('')
    + hand.filter(x => !byUid[x.uid]).filter((x, i, a) => a.findIndex(y => s.cards[y.uid].def === s.cards[x.uid].def) === i).map(x => { const def = s.cards[x.uid].def; if (Object.keys(byUid).some(u => s.cards[u].def === def)) return ''; const why = G.cardBlockReason(s, data, me, x.uid) || 'not playable right now'; return `<div class="btn off cardoff" data-off="${x.uid}">${face(def, true)}${esc(data.cardDefsById[def]?.name ?? def)} <span class="small whynot">${esc(why)}</span></div>`; }).join('');
  const slot = G.cardSlotNote(s);
  const stolen = (s.players.find(p => p.id === me)?.stolenCards ?? []);   // v32.6: the hand popup also lists the cards lost from you, so the loss is noticed where you look at cards (v32.8: thefts and tax losses)
  const lostLine = r => r.source === 'tax' ? `taken by the Emperor's tax · turn ${r.turn}` : `stolen by ${esc(pn(r.thief))} · turn ${r.turn}`;
  openModal(`<div class="ask menu" id="handMenu" style="display:flex;flex-direction:column;gap:8px;min-width:380px"><h2>Your hand (${hand.length} card${hand.length === 1 ? '' : 's'})</h2>${slot ? `<p class="small" id="extraPlayNote"><b>${esc(slot)}</b></p>` : ''}<div class="opts">${rows || '<p class="small">No card in your hand.</p>'}</div>${stolen.length ? `<div class="stolen-sec"><h3>Cards lost from your hand</h3><div class="stolenlist">${stolen.map(r => `<div class="stolenrow">${face(r.def)}<span><b>${esc(data.cardDefsById[r.def]?.name ?? r.def)}</b> — ${lostLine(r)}</span></div>`).join('')}</div></div>` : ''}<div class="foot"><span class="small">Playing a card is not an action; two non-battle cards per turn (18.h). Forced March! does not count as a card play: it gives a 3rd action (18.ad).</span><button class="btn" data-close>Close</button></div></div>`);
  $$('#modalBox [data-card]').forEach(b => b.onclick = () => { SND.play('card_flip'); openCardTargets(b.dataset.card); });
  $$('#modalBox [data-off]').forEach(b => b.onclick = () => { SND.play('error_denied'); toast(b.querySelector('.whynot')?.textContent || "Can't play that card now."); });
}
function targetRow(d) {
  const s = st(); const a = d.action; const def = s.cards[a.cardUid].def;
  if (def === 'revolt') { const p = s.provinces[a.target]; const m = minGarrison(s, data, a.target).min; return { id: a.target, html: `<b>${esc(prov(a.target))}</b> <span class="small">${esc(pn(p.owner))} · ${p.troops} troops · minimum ${m} · the revolt would kill ${Math.min(p.troops, Math.floor(m / 2) + 1)}</span>` }; }
  return { id: G.mainProvince(d), html: esc(d.label) };
}
let cardPick = null;
function openCardTargets(uid) {
  const s = st(); const def = s.cards[uid].def; const list = mineNow().filter(d => d.type === 'PLAY_CARD' && d.action.cardUid === uid);
  cardPick = null;
  if (def === 'assassin' && list.some(d => d.action.kills)) { openAssassinFlow(uid, list); return; }
  if (def === 'sneak_attack_sea') { openSneakFlow(uid, list); return; }
  const intro = def === 'revolt' ? 'Choose the enemy province to inspire a revolt in. Valid targets: a rival\'s conquered province with fewer than 10 troops; never a starting province, an allied province or Roma, never a province where its owner\'s general is stationed, and never a province of a player with 2 or fewer provinces (17.c, 17.r, 18.m).'
    : def === 'bribe_the_ally' ? 'Bribe a province allied to a rival (pay its native count in Gold; it becomes your ally) — never one whose owner has 2 or fewer provinces — or pay 1 Gold to turn one of YOUR OWN allied provinces into a conquered province (it keeps its troops, +1 Prestige) (18.v, 19.r). After a rival bribe you may move troops in from any one of your provinces (18.v).' : 'Choose the target.';
  openModal(`<div class="ask menu" id="cardTargets" style="display:flex;flex-direction:column;gap:8px;min-width:420px"><h2>${esc(data.cardDefsById[def]?.name ?? def)}</h2><p class="small">${esc(intro)}</p><div class="opts bs-list">${list.map(d => { const r = targetRow(d); return `<button class="btn tgt" data-pick="${attr(G.descKey(d))}" data-prov="${attr(r.id ?? '')}">${r.html}</button>`; }).join('')}</div><div class="foot"><button class="btn" data-close>Cancel</button><span class="spacer"></span><button class="btn gold" id="cardGo" disabled>Choose a target first</button></div></div>`);
  $$('#modalBox [data-pick]').forEach(b => b.onclick = () => {
    cardPick = b.dataset.pick; SND.play('province_select');
    $$('#modalBox [data-pick]').forEach(x => x.classList.toggle('on', x === b));
    const go = $('#cardGo'); go.disabled = false; go.dataset.key = cardPick; go.textContent = `Play ${data.cardDefsById[def]?.name ?? def} on ${b.dataset.prov ? prov(b.dataset.prov) : 'this target'} ▶`;
  });
  $('#cardGo').onclick = () => { const d = list.find(x => G.descKey(x) === cardPick); if (!d) return; closeModal(); human(d); };
}
/**
 * v28 batch 7 item 4: the Assassin as a short step flow instead of one long list of every legal combination:
 * 1. pick a province -> 2. how many troops to kill there (only the legal amounts) -> 3. with 1, the second province -> confirm.
 * Only legal provinces are shown (the engine's list: never Roma, never a neutral Carthage, not struck yet, 2+ troops). Back and
 * Cancel on every step; nothing is played (and the card is not spent) until the last button. The list scrolls inside the popup.
 */
function openAssassinFlow(uid, list) {
  const s = st(); const nm = data.cardDefsById.assassin?.name ?? 'Assassin!';
  const acts = list.filter(d => d.action.kills);
  const k = Math.max(...acts.map(d => d.action.kills.reduce((t, x) => t + x.n, 0)));
  const provs = [...new Set(acts.flatMap(d => d.action.kills.map(x => x.province)))];
  const find = kills => acts.find(d => d.action.kills.length === kills.length && kills.every(x => d.action.kills.some(y => y.province === x.province && y.n === x.n)));
  const whose = id => { const p = s.provinces[id]; return p.owner ? `${pn(p.owner)}${p.status === 'allied' ? ' (allied)' : ''}` : 'natives'; };
  const troops = id => { const p = s.provinces[id]; return p.owner ? p.troops : (p.native.present ?? 0); };
  const row = (id, attrs, extra = '') => `<button class="btn tgt as-prov" ${attrs}><b>${esc(prov(id))}</b> <span class="small">${esc(whose(id))} · ${troops(id)} troops${extra}</span></button>`;
  let st8 = { step: 'first', a: null, n: null, b: null };
  const render = () => {
    const { step, a, n, b } = st8;
    const head = `<h2>${esc(nm)}</h2>`;
    let body = '', back = true, go = '';
    if (step === 'first') {
      body = `<p class="small">Step 1 of ${k === 2 ? 3 : 2}: choose a province to strike. ${k === 2 ? 'The Assassin must kill 2 troops: 2 in one province, or 1 each in two provinces' : 'The Assassin kills 1 troop (only 1 can be killed now)'}; at least 1 troop always stays (18.e). Only legal targets are shown: never Roma or a neutral Carthage, nor a province already struck.</p>
        <div class="as-list">${provs.map(id => row(id, `data-as-first="${attr(id)}"`)).join('')}</div>`;
    } else if (step === 'count') {
      const opts = [find([{ province: a, n: 2 }]) ? 2 : null, acts.some(d => d.action.kills.length === 2 && d.action.kills.some(x => x.province === a)) ? 1 : null].filter(Boolean);
      body = `<p class="small">Step 2 of 3: how many troops to kill in <b>${esc(prov(a))}</b> (${troops(a)} troops)?</p>
        <div class="as-list as-count">${opts.map(m => `<button class="btn tgt" data-as-n="${m}"><b>${m === 2 ? 'Kill 2 here' : 'Kill 1 here'}</b> <span class="small">${m === 2 ? 'both kills in this province' : 'then choose a second province for the other kill'}</span></button>`).join('')}</div>`;
    } else if (step === 'second') {
      const partners = provs.filter(id => id !== a && find([{ province: a, n: 1 }, { province: id, n: 1 }]));
      body = `<p class="small">Step 3 of 3: 1 troop dies in <b>${esc(prov(a))}</b>. Choose the province for the second kill.</p>
        <div class="as-list">${partners.map(id => row(id, `data-as-second="${attr(id)}"`)).join('')}</div>`;
    } else {
      const kills = n === 2 || k === 1 ? [{ province: a, n: k === 1 ? 1 : 2 }] : [{ province: a, n: 1 }, { province: b, n: 1 }];
      body = `<p class="as-sum">Kill <b>${kills.map(x => `${x.n} in ${esc(prov(x.province))}`).join('</b> and <b>')}</b>.</p><p class="small">The card is spent when you press Play.</p>`;
      go = `<button class="btn gold" id="asGo">Play ${esc(nm)} ▶</button>`;
      st8.kills = kills;
    }
    openModal(`<div class="ask menu" id="assassinFlow" data-step="${step}">${head}${body}<div class="foot"><button class="btn" id="asBack"${back ? '' : ' disabled'}>◀ Back</button><button class="btn" id="asCancel" data-close>Cancel</button><span class="spacer"></span>${go}</div></div>`);
    $$('#modalBox [data-as-first]').forEach(x => x.onclick = () => { SND.play('province_select'); st8 = { step: k === 2 ? 'count' : 'confirm', a: x.dataset.asFirst, n: k === 2 ? null : 1, b: null }; render(); });
    $$('#modalBox [data-as-n]').forEach(x => x.onclick = () => { SND.play('province_select'); st8 = { ...st8, n: +x.dataset.asN, step: +x.dataset.asN === 2 ? 'confirm' : 'second' }; render(); });
    $$('#modalBox [data-as-second]').forEach(x => x.onclick = () => { SND.play('province_select'); st8 = { ...st8, b: x.dataset.asSecond, step: 'confirm' }; render(); });
    $('#asBack').onclick = () => {
      if (st8.step === 'first') { closeModal(); return; }
      if (st8.step === 'count') st8 = { step: 'first', a: null, n: null, b: null };
      else if (st8.step === 'second') st8 = { ...st8, step: 'count', n: null };
      else st8 = k === 1 ? { step: 'first', a: null, n: null, b: null } : st8.n === 2 ? { ...st8, step: 'count', n: null } : { ...st8, step: 'second', b: null };
      render();
    };
    const g = $('#asGo'); if (g) g.onclick = () => { const d = find(st8.kills); if (!d) return; closeModal(); human(d); };
  };
  render();
}
/**
 * Sneak Attack from the Sea! as a short step flow, like the Assassin (18.z):
 * 1. pick the coastal origin (Road, or Pompey with the army) -> 2. pick any coastal target -> 3. troops (+ general) -> confirm.
 * Back and Cancel on every step; nothing is played (and the card is not spent) until the last button.
 */
/** v31.10: a Sneak Attack target whose natives are not rolled yet is rolled when picked (18.z, 17.h); the flow resumes at the troops step once the roll lands. */
let sneakResume = null;
function openSneakFlow(uid, list, start = null) {
  const s = st(); const nm = data.cardDefsById.sneak_attack_sea?.name ?? 'Sneak Attack from the Sea!';
  const acts = list.filter(d => d.action.from && d.action.target);
  const origins = [...new Set(acts.map(d => d.action.from))];
  const maxFor = from => Math.max(...acts.filter(d => d.action.from === from).map(d => d.range?.max ?? d.action.troops));
  const targetsFor = from => [...new Set(acts.filter(d => d.action.from === from).map(d => d.action.target))];
  const hasGen = (from, target) => acts.some(d => d.action.from === from && d.action.target === target && d.action.withGeneral);
  const find = (from, target, withGeneral) => acts.find(d => d.action.from === from && d.action.target === target && !!d.action.withGeneral === !!withGeneral);
  const whose = id => { const p = s.provinces[id]; return p.owner ? `${pn(p.owner)}${p.status === 'allied' ? ' (allied)' : ''}` : 'natives'; };
  const troopsOf = id => { const p = s.provinces[id]; return p.owner ? p.troops : (p.native.present ?? p.native.count ?? 0); };
  const unrolled = id => { const p = st().provinces[id]; return !p.owner && p.native.rolled === null && id !== 'carthage'; };
  const defText = id => { const p = st().provinces[id]; return p.owner ? `${p.troops} troops` : `${p.native.present ?? p.native.count ?? '?'} natives`; };
  const landlocked = data.provinceIds.filter(id => !(data.provincesById[id]?.sea?.length)).map(id => prov(id)).join(', ');
  let st8 = start ? { step: start.step, from: start.from, target: start.target, troops: null, withGeneral: false } : { step: 'origin', from: null, target: null, troops: null, withGeneral: false };
  const render = () => {
    const { step, from, target, troops, withGeneral } = st8;
    const head = `<h2>${esc(nm)}</h2>`;
    let body = '', go = '';
    if (step === 'origin') {
      body = `<p class="small">Step 1 of 4: sail from one of your coastal provinces. It needs a Road — unless Pompey attacks with his army (15.d). The attack counts as a sea attack and costs 1 action; no troops can be borrowed for it (18.z).</p>
        <div class="as-list">${origins.map(id => { const p = s.provinces[id]; return `<button class="btn tgt as-prov" data-sn-origin="${attr(id)}"><b>${esc(prov(id))}</b> <span class="small">${p.troops} troops · ${p.road ? 'Road' : 'no Road (Pompey)'} · can send up to ${maxFor(id)}</span></button>`; }).join('')}</div>`;
    } else if (step === 'target') {
      body = `<p class="small">Step 2 of 4: attack ANY coastal province from <b>${esc(prov(from))}</b> — anywhere on the map. ${esc(landlocked)} have no sea link and cannot be attacked this way (18.z).</p>
        <div class="as-list">${targetsFor(from).map(id => `<button class="btn tgt as-prov" data-sn-target="${attr(id)}"><b>${esc(prov(id))}</b> <span class="small">${esc(whose(id))} · ${unrolled(id) ? 'natives · not rolled yet (rolled when you pick it)' : `${troopsOf(id)} troops`}${id === 'roma' ? ' · needs a Battlefield Imperator' : ''}</span></button>`).join('')}</div>`;
    } else if (step === 'rolling') {
      body = `<p class="small">Rolling the natives of <b>${esc(prov(target))}</b>… (a d6 roll, 17.h). The attack continues once the roll lands.</p>`;
    } else if (step === 'troops') {
      const max = maxFor(from);
      body = `<p class="small">Step 3 of 4: how many troops sail from <b>${esc(prov(from))}</b> to <b>${esc(prov(target))}</b>? (1–${max}; at least 1 stays behind.) Defenders in ${esc(prov(target))}: <b>${esc(defText(target))}</b>.</p>
        <div class="as-list"><div class="optrow"><span>Troops</span><input type="range" min="1" max="${max}" value="${troops ?? max}" id="snTroops"><b class="v" id="snTroopsV">${troops ?? max}</b></div>
        ${hasGen(from, target) ? `<label class="small" style="display:block;margin-top:6px"><input type="checkbox" id="snGen"> Bring the general</label>` : ''}</div>`;
      go = `<button class="btn gold" id="snNext">Review attack ▶</button>`;
    } else {
      body = `<p class="small">Step 4 of 4: review the attack, then play the card.</p><p class="as-sum">Attack <b>${esc(prov(target))}</b> from <b>${esc(prov(from))}</b> with <b>${troops} troop${troops > 1 ? 's' : ''}</b>${withGeneral ? ' and the <b>general</b>' : ''} — a sea attack (2 dice; 3 with Pompey, an extra die with Scipio).</p><p class="small">The card is spent when you press Play, and the attack costs 1 action.</p>`;
      go = `<button class="btn gold" id="snGo">Play ${esc(nm)} ▶</button>`;
    }
    openModal(`<div class="ask menu" id="sneakFlow" data-step="${step}">${head}${body}<div class="foot"><button class="btn" id="snBack">◀ Back</button><button class="btn" id="snCancel" data-close>Cancel</button><span class="spacer"></span>${go}</div></div>`);
    $$('#modalBox [data-sn-origin]').forEach(x => x.onclick = () => { SND.play('province_select'); st8 = { step: 'target', from: x.dataset.snOrigin, target: null, troops: null, withGeneral: false }; render(); });
    $$('#modalBox [data-sn-target]').forEach(x => x.onclick = () => {
      SND.play('province_select'); const id = x.dataset.snTarget;
      if (unrolled(id)) {   // v31.10: roll the natives on selection, then resume at the troops step
        sneakResume = { uid, from: st8.from, target: id };
        st8 = { ...st8, step: 'rolling', target: id, troops: null, withGeneral: false }; render();
        const scouted = human({ action: { type: 'PREVIEW_TARGET', playerId: whoActs(st()), target: id, sneak: true } });
        Promise.resolve(scouted).then(ok => { if (ok === false && sneakResume?.target === id) { sneakResume = null; st8 = { step: 'target', from: st8.from, target: null, troops: null, withGeneral: false }; render(); } });
        return;
      }
      st8 = { ...st8, step: 'troops', target: id, troops: maxFor(st8.from), withGeneral: false }; render();
    });
    const rg = $('#snTroops'); if (rg) rg.oninput = () => { $('#snTroopsV').textContent = rg.value; st8.troops = +rg.value; };
    const cg = $('#snGen'); if (cg) cg.onchange = () => { st8.withGeneral = cg.checked; };
    const nx = $('#snNext'); if (nx) nx.onclick = () => { st8 = { ...st8, step: 'confirm' }; render(); };
    $('#snBack').onclick = () => {
      if (st8.step === 'origin') { closeModal(); return; }
      if (st8.step === 'target') st8 = { step: 'origin', from: null, target: null, troops: null, withGeneral: false };
      else if (st8.step === 'rolling') { sneakResume = null; st8 = { ...st8, step: 'target', target: null, troops: null, withGeneral: false }; }
      else if (st8.step === 'troops') st8 = { ...st8, step: 'target', target: null, troops: null, withGeneral: false };
      else st8 = { ...st8, step: 'troops' };
      render();
    };
    $('#snCancel').onclick = () => { sneakResume = null; closeModal(); };
    const g = $('#snGo'); if (g) g.onclick = () => { const d = find(st8.from, st8.target, st8.withGeneral); if (!d) return; closeModal(); human({ ...d, _v: st8.troops }); };
  };
  render();
}
function optionsHtml(list) {
  return list.map(d => {
    const k = attr(G.descKey(d));
    const def = d.action.cardUid ? st().cards[d.action.cardUid]?.def : null;
    const art = def ? `<img src="${img('card.' + def)}" alt="" style="height:64px;border-radius:4px;vertical-align:middle;margin-right:6px">` : '';
    if (d.range) return `<div class="optrow" data-row="${k}">${art}<span>${esc(d.label.replace(/\s*\(\d+-\d+\)$/, ''))}</span><input type="range" min="${d.range.min}" max="${d.range.max}" value="${d.range.max}" data-range-for="${k}"><b class="v">${d.range.max}</b><button class="btn sm gold" data-key="${k}">OK</button></div>`;
    if (d.type === 'SUMMON_GENERAL') return G.summonButtonHtml([d], { cls: 'btn' });   // v32.1 (Q236): highlighted, with the bonus
    return `<button class="btn" data-key="${k}">${art}${esc(d.label)}</button>`;
  }).join('');
}
function wireOptions(root, list, after) {
  $$('input[data-range-for]', root).forEach(r => { r.oninput = () => { const v = r.parentElement.querySelector('.v'); if (v) v.textContent = r.value; }; });
  $$('[data-key]', root).forEach(b => b.onclick = () => {
    const d = list.find(x => G.descKey(x) === b.dataset.key); if (!d) return;
    const r = $(`input[data-range-for="${CSS.escape(b.dataset.key)}"]`, root);
    const v = r ? +r.value : undefined;
    if (after) after(); human(r ? { ...d, _v: v } : d);
  });
}

/** v31.22: the survivors slider popup (approved mockup). One slider splits the survivors; the general is a checkbox; the Confirm
 *  button repeats the split in words. `sp` is G.survivorsSplit(s, data, f); `after` closes the ask box before the move is sent. */
function wireSurvivors(root, legal, sp, after) {
  const slider = root.querySelector('[data-sv="slider"]');
  const genBox = root.querySelector('[data-sv="general"]');
  const confirm = root.querySelector('[data-sv="confirm"]');
  if (!slider || !confirm) return;
  const sync = () => {
    const stay = +slider.value, back = sp.own - stay;
    const at = G.survivorsSplitAt(sp, stay);
    slider.style.setProperty('--split', (sp.own ? (back / sp.own) * 100 : 0) + '%');
    const set = (role, total, ok, min, name, short) => {
      const card = root.querySelector(`[data-sv-card="${role}"]`);
      if (card) card.classList.toggle('is-under', !ok);
      const big = root.querySelector(`[data-sv-count="${role}"]`);
      if (big) { big.textContent = total; big.className = 'sv-big ' + (ok ? 'ok' : 'under'); }
      const delta = root.querySelector(`[data-sv-delta="${role}"]`);
      if (delta) delta.textContent = role === 'origin' ? (back === 0 ? 'No troops return' : `${back} return${back === 1 ? 's' : ''} here`) : `${stay} stay${stay === 1 ? 's' : ''} here`;
      const st = root.querySelector(`[data-sv-status="${role}"]`);
      if (st) { st.className = 'sv-status ' + (ok ? 'ok' : 'under'); st.innerHTML = ok ? `Garrison met — needs min ${min}` : `UNDER-GARRISONED<span class="sv-short">${esc(name)} has ${total} of min ${min} — short by ${short} troop${short === 1 ? '' : 's'}</span>`; }
    };
    set('origin', at.originTotal, at.originOk, sp.minOrigin, sp.originName, at.shortOrigin);
    set('target', at.targetTotal, at.targetOk, sp.minTarget, sp.targetName, at.shortTarget);
    const ro = root.querySelector('[data-sv-readout]');
    if (ro) ro.innerHTML = `<span class="${at.originOk ? 'ok' : 'under'}">${back} return to ${esc(sp.originName)}</span> · <span class="${at.targetOk ? 'ok' : 'under'}">${stay} stay in ${esc(sp.targetName)}</span>`;
    const banner = root.querySelector('[data-sv="banner"]');
    if (banner) {
      banner.className = 'sv-banner ' + (at.bothOk ? 'ok' : 'under');
      banner.innerHTML = at.bothOk ? `✓ Both provinces meet their minimum garrison — ${esc(sp.originName)} ${at.originTotal} / min ${sp.minOrigin} · ${esc(sp.targetName)} ${stay} / min ${sp.minTarget}.`
        : `⚠ ${[!at.originOk ? `${esc(sp.originName)} is under-garrisoned (${at.originTotal} of min ${sp.minOrigin})` : '', !at.targetOk ? `${esc(sp.targetName)} is under-garrisoned (${stay} of min ${sp.minTarget})` : ''].filter(Boolean).join(' and ')}. Move the slider back between the marks to garrison both.`;
    }
    const genBack = !!genBox?.checked;
    const sub = root.querySelector('[data-sv-gensub]');
    if (sub) sub.textContent = genBack ? `Ticked: ${sp.generalName} returns to ${sp.originName} with the returning troops, and protects ${sp.originName}.` : `Unchecked: ${sp.generalName} stays in ${sp.targetName} with the troops holding it, and protects ${sp.targetName}.`;
    root.querySelectorAll('[data-sv-genhere]').forEach(b => b.classList.toggle('show', (b.dataset.svGenhere === 'origin') === genBack));
    const dn = root.querySelector('[data-sv="down"]'), up = root.querySelector('[data-sv="up"]');
    if (dn) dn.disabled = stay <= sp.stayMin;
    if (up) up.disabled = stay >= sp.stayMax;
    confirm.textContent = `Confirm — ${stay} stay in ${sp.targetName} · ${back === 0 ? 'none return to ' + sp.originName : back + ' return to ' + sp.originName}${sp.generalName ? ' · ' + sp.generalName + (genBack ? ' goes back' : ' stays') : ''}`;
  };
  slider.addEventListener('input', sync);
  if (genBox) genBox.addEventListener('change', sync);
  const step = d => { slider.value = Math.max(sp.stayMin, Math.min(sp.stayMax, +slider.value + d)); sync(); };
  root.querySelector('[data-sv="down"]')?.addEventListener('click', () => step(-1));
  root.querySelector('[data-sv="up"]')?.addEventListener('click', () => step(1));
  confirm.onclick = () => {
    const stay = +slider.value, back = sp.own - stay;
    const genBack = !!genBox?.checked;
    const d = legal.find(x => x.type === 'PLACE_SURVIVORS' && (x.action.generalBack ?? false) === genBack) ?? legal.find(x => x.type === 'PLACE_SURVIVORS');
    if (!d || C.busy) { SND.play('error_denied'); return; }
    SND.play('button_click'); if (after) after(); human(d.range ? { ...d, _v: back } : d);
  };
  sync();
}

/** v32.41 (#40): the split troop placement chooser (approved mockup). The panel re-renders on every change
 *  from the shared `tc` state (`{ frame, placed: [{ province, n }], n, province }`, reset when the frame
 *  changes); a Place click adds one step to `placed`, and when the last troop is placed the matching
 *  PLACE_TROOPS descriptor (canonical order, so findDesc matches) is sent. */
function wireTroopChooser(root, legal, f, after) {
  const sync = () => {
    const s = st();
    root.innerHTML = G.troopChooserHtml(s, data, f, tc);
    $$('[data-tc-n]', root).forEach(b => b.onclick = () => { if (C.busy) return; tc.n = +b.dataset.tcN; SND.play('button_click'); sync(); });
    const sel = root.querySelector('[data-tc="prov"]');
    if (sel) sel.onchange = () => { tc.province = sel.value; sync(); };
    const place = root.querySelector('[data-tc="place"]');
    if (place) place.onclick = () => {
      if (C.busy) return;
      const s2 = st();
      const view = G.troopChooserView(s2, data, f, tc);
      if (!view.province) { SND.play('error_denied'); return; }
      const placements = G.troopChooserCanonical(f, [...tc.placed, { province: view.province, n: view.n }]);
      const total = placements.reduce((t, x) => t + x.n, 0);
      SND.play('button_click');
      if (total === f.count) {
        const d = G.findDesc(legal, { type: 'PLACE_TROOPS', playerId: f.player, placements });   // the descriptor's action carries playerId (legal.js add), so the query must too
        if (!d) { SND.play('error_denied'); toast('That split cannot be placed — start over and try again.'); return; }
        if (after) after();
        tc = null;
        human(d);
      } else {
        tc.placed = placements;
        tc.n = f.count - total;
        tc.province = null;
        sync();
      }
    };
    // v32.42 (#44): a way out of the chooser — clears what is placed so far and starts the placement over
    const back = root.querySelector('[data-tc="back"]');
    if (back) back.onclick = () => { if (C.busy) return; tc.placed = []; tc.n = null; tc.province = null; SND.play('button_click'); sync(); };
  };
  sync();
}

function renderPlayers() {
  const s = st(); const host = $('#players'); const f = topFrame(s);
  const trayPid = f?.kind === 'roll' || f?.kind === 'draw' ? (f.player ?? whoActs(s)) : s.phase === 'turn' ? s.turn.activePlayerId : null;
  host.innerHTML = s.players.map(p => {
    const c = col(p.id); const gen = p.general ? data.generalsById[p.general.id] : null;
    const pips = [...Array(data.rules.winPrestige)].map((_, k) => `<div class="pip ${k < p.prestige ? 'on' : ''} ${k === data.rules.winPrestige - 1 ? 'win' : ''}"></div>`).join('');
    const tag = arr => arr.map(x => `<span class="tag gold" title="${attr(data.cardDefsById[s.cards[x.uid].def]?.text)}">${esc(data.cardDefsById[s.cards[x.uid].def]?.name)}</span>`).join('');
    const active = s.phase === 'turn' && s.turn.activePlayerId === p.id;
    const recalled = p.generalRecalledThroughTurn !== null && p.generalRecalledThroughTurn !== undefined && s.turn.number <= p.generalRecalledThroughTurn;
    const tags = tag(p.savedResources) + tag(p.inPlay) + (p.items?.catapult ? `<span class="tag">Catapult ×${p.items.catapult}</span>` : '');
    const used = s.phase === 'turn' ? G.actionsUsedLabel(s, data) : '';
    const needsRoma = s.config?.requiresRoma && p.prestige >= data.rules.winPrestige && s.provinces.roma.owner !== p.id;   // v32.6 (12.o): at the win target but not holding Roma — the game goes on
    // v32.11 (Vidi 2026-11-28): the AI skill badge is a button that cycles Easy → Normal → Hard, mid-game. Local games and
    // the online host can change it; a guest sees plain text (the host owns the state), as does a finished game.
    const difDesc = p.difficulty === 'easy' ? 'Easy: holds Revolt! and Assassin! back against humans, and attacks a human at most once per turn' : p.difficulty === 'hard' ? 'Hard: hunts the leader, holds Revolt! and Spy for the leader or an under-garrisoned province, attacks at better odds, and keeps minimum garrisons' : 'Normal: the usual AI';
    const difCtl = p.controller !== 'ai' ? '<span class="ctl">Human</span>'
      : (C.NET?.role === 'guest' || s.phase === 'finished') ? `<span class="ctl ai" title="${attr(difDesc)}">AI · ${aiDifficultyLabel(p.difficulty)}</span>`
      : `<button type="button" class="ctl ai" data-dif="${p.id}" title="${attr(difDesc)}. Click to change the AI skill." aria-label="Change ${esc(p.name)}'s AI skill, now ${aiDifficultyLabel(p.difficulty)}">AI · ${aiDifficultyLabel(p.difficulty)}</button>`;
    return `<div class="player ${active ? 'active' : ''} ${p.out ? 'out' : ''}" data-pid="${p.id}" style="--pc:var(--${c})">
      <div class="ph"><span class="nm">${esc(p.name)}</span><span class="gn">${esc(gen?.name ?? 'no general yet')}</span>${difCtl}${netBadge(p.id)}<span class="turnbadge">▶ ${active && used ? used : 'TURN'}</span></div>
      <div class="pbody2">
        <div class="gcard" title="${attr(gen ? gen.name + ': ' + gen.text + ' (click for every perk in detail)' : 'General not chosen yet')}"><img src="${img(gen ? 'general.' + gen.id : 'back.blank')}" alt="${attr(gen?.name ?? '')}">${recalled ? '<div class="oldtext">recalled to Rome</div>' : ''}</div>
        <div class="pstats">
          <div class="prest"><div class="lbl"><span>Prestige</span><span data-prestige title="Prestige">${p.prestige} / ${data.rules.winPrestige}</span></div>${needsRoma ? `<div class="romaneed" title="Requires Roma to be Conquered (12.o): at the win target, but Roma is not held, so the game goes on">🏛 needs Roma to win</div>` : ''}<div class="pips">${pips}</div></div>
          <div class="pgold" title="Gold"><span class="coin"></span><span>Gold</span><b data-gold>${p.gold}</b></div>
          <div class="res"><div><span>Troops</span><b>${totalTroops(s, p.id)}</b></div><div><span>Provinces</span><b>${ownedBy(s, p.id).length}</b></div><button class="statbtn" data-stolen="${p.id}" title="Cards lost by ${attr(p.name)} — stolen by Spy in the Tent! (18.af) or taken by the Emperor's tax (18.u)"><span>Cards</span><b>${G.handCount(p)}</b>${(p.stolenCards?.length ?? 0) ? `<span class="stolen-n" title="${p.stolenCards.length} card${p.stolenCards.length === 1 ? '' : 's'} lost by ${attr(p.name)}">−${p.stolenCards.length}</span>` : ''}</button><button class="statbtn" data-roads="${p.id}" title="Roads and Merchant Bonus (22.b): click for the expected bonus, the total collected so far, and Bandits history"><span>Roads</span><b data-roads>${roadNetwork(s, data, p.id).roads}</b></button></div>
          <div class="sv"><div class="small">Saved resources · in play · items</div><div class="tagrow">${tags || '<span class="small">none</span>'}</div></div>
          <div class="trayhost">${p.id === trayPid ? trayHtml(p.id) : ''}</div>
          ${turnActsHtml(p.id)}
          <div class="small perk" data-caption="${gen?.id ?? ''}" title="${attr(gen ? G.generalView(data, gen.id).perks.map(x => x.name).join(' · ') : '')}">${esc(gen ? G.generalCaption(data, gen.id) : '')}${p.out ? ' · OUT of the game' : ''}${p.pendingStealToRoma ? ' · Emperor steals your bonus troops at the start of your next turn (18.r)' : ''}</div>
        </div>
      </div></div>`;
  }).join('');
  $$('#players [data-toai]').forEach(b => b.onclick = () => seatToAI(+b.dataset.toai));
  $$('#players [data-stolen]').forEach(b => b.onclick = () => { SND.play('button_click'); openStolenCards(b.dataset.stolen); });   // v32.6: the Cards stat is a button — the full list of cards lost by that player (v32.8: thefts and tax losses)
  $$('#players [data-roads]').forEach(b => b.onclick = () => { SND.play('button_click'); openRoadsInfo(b.dataset.roads); });   // v32.6: the Roads stat is a button — expected Merchant Bonus and Bandits history
  $$('#players [data-dif]').forEach(b => b.onclick = () => { SND.play('button_click'); cycleDifficulty(b.dataset.dif); });   // v32.11: the AI badge cycles the seat's skill Easy → Normal → Hard
  $$('#players [data-seatback]').forEach(b => b.onclick = () => seatBack(+b.dataset.seatback));
  renderNetBanner();
  $$('.player .gcard').forEach(g => g.onclick = () => {
    const p = G.playerById(s, g.closest('.player').dataset.pid); if (!p.general) return;
    openGeneralView(p.general.id, { player: p });   // M8.1: the same detail view as on the setup screen
  });
  $$('.tray .rollbtn, .tray .diebox').forEach(b => b.onclick = () => { const d = mineNow().find(x => x.type === 'ROLL'); if (d) human(d); else { SND.play('error_denied'); toast(notDueText('roll')); } });
  wireActs($('#players'), '');
  refreshGenActs();
}
/** The handlers of the action buttons, shared by the player section (pre '') and the General popup (pre 'gv', which closes first). */
const actId = (pre, x) => pre ? pre + x[0].toUpperCase() + x.slice(1) : x;
function wireActs(root, pre = '') {
  if (!root) return;
  const shut = () => { if (pre) closeModal(); };
  const one = sel => root.querySelector('#' + actId(pre, sel));
  $$('.pacts [data-key]', root).forEach(b => b.onclick = () => { const d = mineNow().find(x => G.descKey(x) === b.dataset.key); if (d && !C.busy) { shut(); human(d); } else SND.play('error_denied'); });
  $$(`#${actId(pre, 'pActs')} [data-a]`, root).forEach(b => b.onclick = () => { if (C.busy) return; SND.play('button_click'); shut(); ab = ab?.type === b.dataset.a ? null : { type: b.dataset.a, from: null, to: null, n: null, key: null }; setTab(ab ? 'build' : 'table'); render(); });
  $$(`#${actId(pre, 'pActs')} [data-menu]`, root).forEach(b => b.onclick = () => { if (C.busy) return; shut(); openMenu(b.dataset.menu, mineNow()); });
  const ba = one('bAsk'); if (ba) ba.onclick = () => { shut(); askPeek = false; renderAsk(mineNow()); };
  const gm = one('genMove'); if (gm) gm.onclick = () => { SND.play('button_click'); shut(); openGenMove(); };
  const sh = one('shipBuy'); if (sh) sh.onclick = () => { SND.play('button_click'); shut(); openShips(); };
  const sl = one('panelSell'); if (sl) sl.onclick = () => { SND.play('button_click'); shut(); openSell(); };
}
/** M7 items 8 and 10: the active player's own buttons, next to the die: Roll, Draw a card, Move general (free, 15.j), Sell a card (free, 20.p). */
function panelActsHtml(pid, pre = '') {
  const s = st(); const f = topFrame(s); const gv = !!pre;
  if (!gv && whoActs(s) !== pid) return '';
  const g = gv ? actsGate(pid) : null; const legal = gv ? g.legal : mineNow();
  const b = []; const off = ` disabled title="${attr(g?.why || 'No roll or draw is due for this player now.')}"`;
  if (f?.kind === 'roll' && f.purpose !== 'battleRound' && (gv || f.purpose !== 'loyalty')) for (const d of legal.filter(x => x.type === 'ROLL')) b.push(`<button class="btn sm gold prollbtn" data-key="${attr(G.descKey(d))}"${C.busy ? ' disabled' : ''}>🎲 ${esc(d.label)}</button>`);
  if (gv && !b.length) b.push(`<button class="btn sm prollbtn"${off}>🎲 Roll</button>`);   // v29: always shown in the popup, greyed when no roll is due
  const nr = b.length;
  if (f?.kind === 'draw') for (const d of legal.filter(x => x.type === 'DRAW_CARD')) b.push(`<button class="btn sm gold drawbtn" data-key="${attr(G.descKey(d))}"${C.busy ? ' disabled' : ''}>🂠 ${esc(d.label)}</button>`);
  if (gv && b.length === nr) b.push(`<button class="btn sm drawbtn"${off}>🂠 Draw card</button>`);
  return b.length ? `<div class="pacts${gv ? ' gvrd' : ''}">${b.join('')}</div>` : '';
}
const ROLL_NAMES = { gameRoll: 'GAME ROLL', revoltRoll: 'REVOLT ROLL', extraRevoltRoll: 'EXTRA REVOLT ROLL', rollOff: 'ROLL-OFF', startNative: 'START NATIVES', nativeRoll: 'NATIVES', loyalty: 'LOYALTY', startProvinces: 'DEAL STARTS', revoltPick: 'REVOLT PICK', startSides: 'DEAL SIDES' };
/** Batch 4 item 4: the active player's turn actions (Attack, Ally, Move, Buy, Build, Play card, Sell, Scout, More, Move general, End Turn),
 *  in the panel below the Saved resources and the die, beside the general's card; or the button that reopens a pending question. */
function turnActsHtml(pid, pre = '') {
  const s = st(); const f = topFrame(s); const w = whoActs(s); const I = x => actId(pre, x);
  const grey = why => pre ? greyActsHtml(pre, why) : '';
  if (s.phase !== 'turn' || w !== pid) return grey(actsGate(pid).why || 'Not this player\'s turn.');
  const legal = pre ? actsGate(pid).legal : mineNow(); if (!legal.length) return grey(actsGate(pid).why);
  const dis = C.busy ? ' disabled' : '';
  if (f) return OWN_UI.includes(f.kind) && !(f.kind === 'chooseBattleCards' && f.role === 'defender') ? grey(f.kind === 'roll' ? 'Roll first.' : f.kind === 'draw' ? 'Draw first.' : 'Finish the current step first.') : `<div class="pacts turn" id="${I('pActs')}"><button class="btn sm gold wide" id="${I('bAsk')}"${dis}>${esc(G.frameTitle(s, data))}…</button></div>`;
  const c = G.categorize(legal); const b = [];
  const none = why => ` disabled title="${attr(why)}"`;   // v29: the popup shows every button, greyed when it has nothing to do now
  for (const t of ['ATTACK', 'ALLY', 'MOVE']) if (c.move.some(d => d.type === t)) b.push(`<button class="btn sm ${ab?.type === t ? 'on' : ''}" data-a="${t}"${dis}>${{ ATTACK: 'Attack', ALLY: 'Ally', MOVE: 'Move' }[t]}</button>`);
    else if (pre) b.push(`<button class="btn sm" data-a="${t}"${none(`No ${{ ATTACK: 'attack', ALLY: 'ally', MOVE: 'move' }[t]} is possible right now.`)}>${{ ATTACK: 'Attack', ALLY: 'Ally', MOVE: 'Move' }[t]}</button>`);
  b.push(`<button class="btn sm" data-menu="buy"${dis}>Buy…</button>`, `<button class="btn sm" data-menu="build"${dis}>Build…</button>`);
  const heldCards = G.handCards(G.playerById(s, pid)).some(x => data.cardDefsById[s.cards[x.uid].def]?.type !== 'battle');   // M8 item 3: the menu also says why a card is not playable
  // v32.1 (Q237): Card… is always there on your turn and always opens your hand (playable cards first, every other card greyed with
  // the reason, battle cards included) — it used to be greyed or missing with nothing to play, so a click did nothing
  b.push(`<button class="btn sm${c.card.length ? ' gold-edge' : ''}" data-menu="card"${dis} title="${c.card.length ? 'Play a card from your hand' : heldCards ? 'Open your hand (no card can be played right now: it says why)' : 'Open your hand'}">Card…</button>`);
  if (legal.some(x => x.type === 'SELL_CARD')) b.push(`<button class="btn sm" id="${I('panelSell')}"${dis} title="Free: +${data.rules.sellCard?.gold ?? 2} Gold per card (20.p)">Sell…</button>`);
  else if (pre) b.push(`<button class="btn sm"${none('No card to sell.')}>Sell…</button>`);
  if (c.scout.length) b.push(`<button class="btn sm" data-menu="scout"${dis} title="Scout a target: roll its natives (${c.scout.length} targets)">Scout…</button>`);
  if (c.other.length) b.push(`<button class="btn sm" data-menu="other"${dis} title="${c.other.length} more action(s)">More…</button>`);
  // v31.13: the ⚑ General button stays visible until End Turn — the free move (15.j) is not an action, so using both actions must
  // not hide it; when the move is genuinely unavailable it is greyed with the reason instead of removed.
  if (legal.some(x => x.type === 'MOVE_GENERAL')) b.push(`<button class="btn sm genbtn" id="${I('genMove')}"${dis} title="Move your general: free, as many times as you want, along your own chain (15.j)">⚑ General</button>`);
  else if (!f) b.push(`<button class="btn sm genbtn"${none(G.generalMoveWhy(s, data, pid) ?? 'Your general cannot move now.')}>⚑ General</button>`);
  const ships = legal.filter(x => x.type === 'BUY_MERCHANT_SHIP' || x.type === 'MOVE_MERCHANT_SHIP');
  if (!f) b.push(`<button class="btn sm" id="${I('shipBuy')}"${ships.length && !C.busy ? '' : ' disabled'} title="${ships.length ? `Buy a Merchant ship (${goldPrice(shipCost(st(), data, whoActs(st())))}), or move one you own for free. One action. Any other sea link (22.c).` : `A Merchant ship costs ${goldPrice(shipCost(st(), data, whoActs(st())))} to buy, or nothing to move. One action (22.c).`}">Ship…</button>`);
  else if (pre) b.push(`<button class="btn sm genbtn"${none(G.generalMoveWhy(s, data, pid) ?? 'Your general cannot move now.')}>⚑ General</button>`);
  const end = c.end[0];
  if (end) b.push(`<button class="btn sm gold endturn wide" id="${I('bEnd')}" data-key="${attr(G.descKey(end))}" title="${attr(end.label)}"${dis}>End Turn ▶</button>`);
  return `<div class="pacts turn" id="${I('pActs')}">${b.join('')}</div>`;
}
/** v29: the General popup's action buttons when this player may not act now: all of them, greyed, with the reason. */
function greyActsHtml(pre, why) {
  const off = ` disabled title="${attr(why)}"`;
  const names = [['Attack', 'data-a="ATTACK"'], ['Ally', 'data-a="ALLY"'], ['Move', 'data-a="MOVE"'], ['Buy…', 'data-menu="buy"'], ['Build…', 'data-menu="build"'], ['Card…', 'data-menu="card"'], ['Sell…', ''], ['⚑ General', 'class-genbtn'], ['End Turn ▶', 'class-endturn wide']];
  return `<div class="pacts turn gvoff" id="${actId(pre, 'pActs')}">${names.map(([t, a]) => a.startsWith('class-') ? `<button class="btn sm ${a.slice(6)}"${off}>${t}</button>` : `<button class="btn sm" ${a}${off}>${t}</button>`).join('')}</div>`;
}
function trayHtml(pid) {
  const s = st(); const f = topFrame(s);
  const due = f?.kind === 'roll' && (f.player ?? whoActs(s)) === pid && f.purpose !== 'battleRound';
  const mine = due && mineNow().some(d => d.type === 'ROLL');
  const lr = lastRoll[pid];
  const die = due ? f.die : lr?.die ?? 'd10';
  const drawDue = f?.kind === 'draw' && (f.player ?? whoActs(s)) === pid;
  const lbl = drawDue ? `DRAW A ${f.deck === 'resource' ? 'RESOURCE' : f.deck === 'displeased' ? 'ROME IS DISPLEASED' : 'GAME'} CARD` : due ? `${ROLL_NAMES[f.purpose] ?? f.purpose.toUpperCase()} (${f.die})` : f?.kind === 'roll' && f.purpose === 'battleRound' ? 'COMBAT: see the battle window' : lr ? `LAST: ${ROLL_NAMES[lr.purpose] ?? lr.purpose} (${lr.die})` : 'NO ROLL NOW';
  const out = due ? (mine ? 'Click the die or ROLL' : `${pn(pid)} rolls…`) : lr ? `rolled ${lr.value}` : '';
  // batch 4 item 4: no roll or draw in the free part of the turn, so the die folds to one line and the action buttons get the room
  if (!f && s.phase === 'turn') return `<div class="tray off mini" id="tray-${pid}"><div class="trow"><div class="diebox ${die}" data-die="${die}"><img src="${img('dice.' + die)}" alt="${die}"><span class="n">${lr?.value ?? ''}</span></div><div class="tl">${esc(lbl)}${out ? `<div class="tout">${esc(out)}</div>` : ''}</div></div></div>`;
  return `<div class="tray ${due ? 'due' : 'off'}" id="tray-${pid}"><div class="tl">${esc(lbl)}</div><div class="trow"><div class="diebox ${die}" data-die="${die}"><img src="${img('dice.' + die)}" alt="${die}"><span class="n">${due ? '?' : lr?.value ?? ''}</span></div><button class="rollbtn" title="Roll"><img src="${img('ui.buttonRoll')}" alt="ROLL"></button></div><div class="tout">${esc(out)}</div>${panelActsHtml(pid)}</div>`;
}

// ------------------------------------------------------------------ map
function tokenFor(id) { const t = data.provincesById[id].token, sp = data.map.map.tokenSpace; return [t.x / sp.w * 100, t.y / sp.h * 100]; }
/** Provinces a human can click for the current frame or builder step. */
function pickTargets(legal) {
  const f = topFrame(st());
  if (ab && !f) { const tree = G.builderTree(legal, ab.type); return new Set(!ab.from ? Object.keys(tree) : Object.keys(tree[ab.from] ?? {})); }
  if (!f) return new Set();
  if (['chooseProvince', 'setupStartProvince', 'placeTroops', 'resourceBuild'].includes(f.kind) || (f.kind === 'responseWindow' && f.window === 'defenceAnnounced')) return new Set(legal.map(G.mainProvince).filter(Boolean));
  return new Set();
}
/** v31.1 Large Map 2: a marker beside a circle (the general on the left; the Road and the WALLS note on the right) sits just clear
 * of the circle or the "5/3" pill, whatever the window size (the circle grows with the map, the markers have a minimum font size). */
function placeSideMarks() {
  for (const m of $$('#tokens .mk[data-side]')) {
    const t = $(`#tokens .tok[data-id="${m.dataset.at}"]`); if (!t) continue;
    const dx = t.offsetWidth / 2 + 3 + m.offsetWidth / 2;
    m.style.left = (t.offsetLeft + (m.dataset.side === 'l' ? -dx : dx)) + 'px'; m.style.top = t.offsetTop + 'px';
  }
}
function renderMap(legal) {
  const s = st(); const picks = pickTargets(legal); const builder = ab && !topFrame(s);
  const showMin = $('#chkNames').checked; let h = '';
  const LM = data.mapId === 'large1';   // v31.1: Large Map 2 prints the province names just above the dots: the general and Road markers go beside the circle, the WALLS notes to the right
  const mk = (cls, txt, x, y, title = '', side = '') => { h += `<div class="mk ${cls}" style="left:${x}%;top:${y}%" title="${attr(title)}"${side}>${esc(txt)}</div>`; };
  if (!$('#links').innerHTML) {
    let links = ''; const seen = new Set();
    for (const p of data.provinces) for (const kind of ['land', 'sea']) for (const b of p[kind]) { const k = [p.id, b].sort().join('|') + kind; if (seen.has(k)) continue; seen.add(k); links += mapLinkSvg(data, p.id, b, kind); }
    $('#links').innerHTML = links;
  }
  for (const def of data.provinces) {
    const id = def.id, p = s.provinces[id], [x, y] = tokenFor(id);
    let cls = 'tok ', txt;
    if (id === 'roma' && !p.owner) { cls += 'roma'; txt = p.troops; }
    else if (!p.owner) { cls += 'native'; txt = p.native.present ?? '?'; }
    else { cls += col(p.owner) + (p.status === 'allied' ? ' allied' : ''); txt = p.troops; if (G.displayUnderGarrisoned(s, data, id)) cls += ' low'; }
    // v32.8 (Update 8): a held province shows troops/minimum garrison, the minimum lighter ("4/4"); the natives move to the small label below. No minimum (Roma held, unowned): troops only
    const nat = p.owner && id !== 'roma' && p.native?.count ? p.native.count : 0;
    const m = G.shownMin(s, data, id);   // the minimum the map shows (null for Roma held / unowned)
    const tip = `${def.name}: ${!p.owner && id !== 'roma' ? `${p.native.present ?? '?'} natives` : `${p.troops} troop${p.troops === 1 ? '' : 's'}${nat ? `, ${nat} native${nat === 1 ? '' : 's'}` : ''}`}${id === 'carthage' && s.carthage?.neutral ? " — Under Roma's control" : ''}`;
    // v32.1 (Q233 / Q239): the token tooltip says what an under-garrisoned province needs, and warns when rivals can Revolt! it
    const tipX = [G.underGarrisonTip(s, data, id), G.revoltRiskTip(s, data, id)].filter(Boolean).join(' ');
    if (m?.min) { cls += ' wn'; txt = `${p.troops}<span class="nat">/${m.min}</span>`; }
    if (selected === id) cls += ' sel';
    if (builder) cls += ab.from === id ? ' ab-origin' : ab.to === id ? ' ab-tgt' : picks.has(id) ? ' ab-ok' : ' ab-dim';
    else if (picks.has(id)) cls += ' pick';
    h += `<div class="${cls}" data-id="${id}" style="left:${x}%;top:${y}%" title="${attr(tipX ? `${tip}. ${tipX}` : tip)}" data-troops="${p.owner || id === 'roma' ? p.troops : ''}" data-natives="${nat || ''}">${txt}</div>`;
    if (p.road) mk('road', 'R', x + (LM ? 2.9 : 2.4), y + (LM ? 0 : 3.9), 'Road', LM ? ` data-at="${id}" data-side="r"` : '');
    if (p.walls?.length) mk('wall', 'W', x - (LM ? 2.9 : 2.4), y, 'Wall — defends from all sides (19.k)');   // v31.30: one W badge per walled province, mid-left (gen is above-left, road below-right, "!" top-right, number above-right)
    { const num = G.provNumberLabel(s, id); if (num) mk('lbl', num, x + (LM ? 2.9 : 2.4), y - 5.7, 'Game Roll number'); }   // v31.30 (Update 5): above-right, clear of the min label below and the general above-left
    if (showMin && nat) mk('lbl', 'Natives: ' + nat, x, y + 5.7, 'Native count');   // v32.8 (Update 8): the natives moved out of the badge into this label; the badge now shows troops/minimum garrison
    if (!p.owner && id !== 'roma' && p.native.present !== null && p.native.count !== null && p.native.present < p.native.count) mk('lbl', p.native.present + '/' + p.native.count, x, y + 5.7, 'natives present / count (depleted)');
  }
  const canMoveGen = legal.some(x => x.type === 'MOVE_GENERAL' || x.type === 'RECALL_MOVE_GENERAL');   // v31.13: the viewer's own token is clickable when the free move is available; v31.38: the recall placement too
  // v31.34 (Bug 2): generals sharing a province (Roma after a recall, or any other stack) fan out — G.generalTokenFan
  // keeps one general on the exact old spot and spreads a stack in a row, so every letter is visible and clickable
  const genHere = new Map();
  for (const pl of s.players) if (pl.general?.at && !pl.out) { const l = genHere.get(pl.general.at) ?? []; l.push(pl); genHere.set(pl.general.at, l); }
  for (const [at, pls] of genHere) {
    const [x, y] = tokenFor(at); const fan = G.generalTokenFan(pls.length, LM);
    pls.forEach((pl, i) => { const o = fan[i]; mk('gen ' + col(pl.id) + (pl.id === C.viewer && canMoveGen ? ' clickable' : ''), genLetter(pl.general.id), x + o.dx, y + o.dy, `${data.generalsById[pl.general.id].name} (${pl.name})${pl.id === C.viewer && canMoveGen ? ' — click to move (15.j)' : ''}`, ` data-at="${at}" data-gen="${pl.id}"${o.side ? ' data-side="l"' : ''}`); });
  }
  { const [cx, cy] = tokenFor('carthage'); if (!s.provinces.carthage.owner) mk('wall', 'WALLS', cx + (LM ? 4.4 : 0), cy - (LM ? 0 : 5.8), 'Carthage: walls on all sides', LM ? ' data-at="carthage" data-side="r"' : ''); const [rx, ry] = tokenFor('roma'); mk('wall', 'WALLS', rx + (LM ? 4.4 : 0), ry - (LM ? 0 : 6.2), 'Roma: walls on all sides', LM ? ' data-at="roma" data-side="r"' : ''); }
  $('#tokens').innerHTML = h; placeSideMarks(); renderShips(s);
  const r = s.provinces.roma; $('#romainfo').innerHTML = `ROMA: ${r.troops} troops · Gold pile ${s.roma?.goldPile ?? 0} · ${r.owner ? 'held by ' + esc(pn(r.owner)) : 'no holder'}<br><span style="opacity:.85">Walls on all sides · Ingrained Loyalty</span>`;
  $$('#tokens .tok').forEach(t => {
    t.onmouseenter = () => { if (!selected) showInfo(t.dataset.id, false); };
    t.onmouseleave = () => { if (selected) showInfo(selected, true); else hideInfo(); };
    t.onclick = e => { e.stopPropagation(); tokenClick(t.dataset.id); };
  });
  // v31.13: the general's token is clickable — a second way to move him (15.j), alongside the ⚑ General button. The click must
  // not fall through to the province underneath, so the marker stops propagation (its pointer-events are enabled in game.css).
  $$('#tokens .mk.gen').forEach(m => { m.onclick = e => { e.stopPropagation(); genTokenClick(m.dataset.gen); }; });
  if (builder && ab.from && ab.to) drawArrow(ab.from, ab.to, ab.type === 'MOVE' ? '#9bd0ff' : ab.type === 'ALLY' ? '#9dff9d' : '#ffdf7a');
  else if (builder) $('#arrows').innerHTML = '';
}
function renderShips(s) {
  const svg = $('#ships'); if (!svg) return;
  const sp = data.map.map.tokenSpace;
  svg.setAttribute('viewBox', `0 0 ${sp.w} ${sp.h}`);
  // v32.15: a ship on a curved link is a cubic path (g.path), not a straight line — the Caledonia–Mauretania
  // ship line follows the v32.9 curve around Iberia. The marker circle rides g.mx/g.my either way.
  const seg = g => `${g.path ? `<path d="${g.path}" fill="none" stroke="var(--${col(g.player)})" stroke-width="5" stroke-linecap="round"/>` : `<line x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}" stroke="var(--${col(g.player)})" stroke-width="5" stroke-linecap="round"/>`}<circle cx="${g.mx}" cy="${g.my}" r="7" fill="var(--${col(g.player)})" stroke="#fff" stroke-width="1.5"/>`;
  svg.innerHTML = shipSegments(s, data).map(seg).join('');
}
/** v31.13: the general's token on the map is a second way to move him (15.j), alongside the ⚑ General button. Only the active
 *  player's own token opens the move picker; any other tap explains why, and never offers an illegal move. */
function genTokenClick(pid) {
  if (C.busy) return;
  const s = st();
  if (pid !== C.viewer) { SND.play('error_denied'); toast('That is not your general.'); return; }
  if (s.phase !== 'turn' || whoActs(s) !== pid) { SND.play('error_denied'); toast("It's not your turn."); return; }
  if (mineNow().some(d => d.type === 'MOVE_GENERAL')) { SND.play('button_click'); openGenMove(); return; }
  if (mineNow().some(d => d.type === 'RECALL_MOVE_GENERAL')) { SND.play('button_click'); openRecallMove(mineNow().filter(d => d.type === 'RECALL_MOVE_GENERAL')); return; }   // v31.38 (18.o): the pre-roll placement, while the Game Roll frame is up
  SND.play('error_denied');
  toast(G.generalMoveWhy(s, data, pid) ?? 'Your general cannot move now.');
}
function tokenClick(id) {
  if (C.busy) return;
  const s = st(); const legal = mineNow(); const f = topFrame(s);
  if (ab && !f) {
    const tree = G.builderTree(legal, ab.type); const dests = tree[ab.from] ?? {};
    if (ab.from && dests[id]) { ab.to = id; ab.n = null; ab.key = null; ab.borrow = null; ab.perk = null; SND.play('province_select'); }
    else if (id === ab.from) { ab.from = null; ab.to = null; }
    else if (tree[id]) { ab.from = id; ab.to = null; ab.key = null; SND.play('province_select'); }
    else {   // M8 item 4: say why, with the engine's own reason for an attack
      SND.play('error_denied'); const pid = s.turn.activePlayerId;
      const why = ab.type !== 'ATTACK' ? null : ab.from ? G.attackWhy(s, data, pid, ab.from, id) : G.attackOriginWhy(s, data, pid, id);
      ab.why = why ?? (ab.from ? `${prov(id)} is not a legal ${ab.type === 'MOVE' ? 'destination' : 'target'} from ${prov(ab.from)}.` : `${prov(id)} cannot be the origin of this ${ab.type.toLowerCase()}.`);
      toast(ab.why); render(); return;
    }
    ab.why = null;
    setTab('build'); render(); return;
  }
  if (f?.kind === 'placeTroops' && tc?.frame === f.id && f.allowed.includes(id)) {
    // v32.41 (#40): a map click picks the province in the chooser. With nothing placed yet and a single
    // province to choose from, the old one-click place still applies (it is the only legal action); once a
    // split is under way a click only ever selects, never submits.
    if (tc.placed.length || f.allowed.length > 1) {
      const view = G.troopChooserView(s, data, f, tc);
      const n = G.troopChooserFits(s, data, f, tc.placed, view.n, id) ? view.n : (G.troopChooserFits(s, data, f, tc.placed, 1, id) ? 1 : 0);
      if (n) { tc.province = id; tc.n = n; SND.play('province_select'); renderAsk(mineNow()); return; }
    }
  }
  if (pickTargets(legal).has(id)) {
    const here = legal.filter(d => G.mainProvince(d) === id);
    if (here.length === 1 && !here[0].range) { human(here[0]); return; }
  }
  selected = selected === id ? null : id; SND.play('province_select');
  renderMap(legal); if (selected) showInfo(id, true); else hideInfo();
  $$('#ptab tr[data-id]').forEach(r => r.classList.toggle('sel', r.dataset.id === selected));
}
function showInfo(id, pin) {
  const s = st(); const p = s.provinces[id]; const def = data.provincesById[id]; const [x, y] = tokenFor(id);
  const m = G.shownMin(s, data, id);
  const rows = [
    // v31.28: a neutral Carthage (after a Senate Decree) is labelled "Under Roma's control" (16.n) — never when player-held.
    ['Status', id === 'carthage' && s.carthage?.neutral ? "Under Roma's control" : id === 'roma' && !p.owner ? 'Roma (no holder)' : { native: 'Native (unowned)', conquered: 'Conquered', starting: 'Starting province', allied: 'Allied', held: 'Roma (held)' }[p.status] ?? p.status],
    ['Owner', p.owner ? `<b style="color:var(--${col(p.owner)})">${esc(pn(p.owner))}</b>` : '-'],
    ['Number / reward', p.number ? `${p.number} / ${p.reward}` : 'none'],
    ['Troops', p.owner || id === 'roma' ? p.troops : '-'],
    ['Natives count / present', p.native.count === null ? (id === 'roma' ? '-' : 'not rolled yet') : `${p.native.count} / ${p.native.present}`],
    ['Min garrison', m ? `<b>${m.min}</b>` : '-'],
    ['Builds', [p.road ? 'Road' : '', p.walls?.length ? 'Wall' : ''].filter(Boolean).join('; ') || 'none'],
  ];
  // v31.30 (Update 4): the desktop panel had the same gap as the map tokens — an under-garrisoned ally showed no warning
  // (the table and the mobile sheet already did). For an ally the warning is the lost reward / bonus troop (19.e), not revolt.
  if (G.displayUnderGarrisoned(s, data, id)) rows.push(['Garrison', '<b class="pk-bad">UNDER-GARRISONED</b> — no bonus troop, no reward.']);
  { const rv = G.revoltRiskTip(s, data, id); if (rv) rows.push(['Revolt!', `<span class="revolt-risk" title="${attr(rv)}">⚠ ${esc(rv)}</span>`]); }   // v32.1 (Q239, 18.m)
  // v31.31 (Updates 4–5): provinceSheetActs already drops the ATTACK rows (the "Attack here from …" flow below is the
  // only attack path) and the Assassin! shortcut rows (play the card from your hand instead). Desktop additionally
  // hides the Ally/Move builder rows here, as before — the builder owns those.
  const acts = pin && !ab ? G.provinceSheetActs(mineNow(), id).filter(d => !['ALLY', 'MOVE'].includes(d.type)).slice(0, 8) : [];
  // v31.24 (Update 4): target-first attack — "Attack here from ..." when at least one of your provinces can attack this one.
  const atkOrigins = pin && !ab ? G.attackOriginsForTarget(mineNow(), id) : [];
  const info = $('#info');
  info.innerHTML = `<h4><span>${esc(def.name)}</span><button class="x" id="infoX">×</button></h4><table>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>${acts.length ? `<div class="opts" style="display:flex;flex-direction:column;gap:3px;margin-top:4px">${optionsHtml(acts)}</div>` : ''}${atkOrigins.length ? `<div class="opts" style="display:flex;flex-direction:column;gap:3px;margin-top:4px"><button class="btn sm gold" id="atkHere">⚔ Attack here from …</button></div>` : ''}`;
  info.style.setProperty('--ic', p.owner ? `var(--${col(p.owner)})` : id === 'roma' ? 'var(--roma)' : 'var(--native)');
  info.style.display = 'block'; info.classList.toggle('pin', !!pin);
  const mw = $('#mapwrap'), w = mw.clientWidth, hh = mw.clientHeight, iw = info.offsetWidth, ih = info.offsetHeight;
  let px = x / 100 * w + 24, py = y / 100 * hh - ih / 2; if (px + iw > w - 4) px = x / 100 * w - iw - 24; py = Math.max(4, Math.min(hh - ih - 4, py));
  info.style.left = px + 'px'; info.style.top = py + 'px';
  if (acts.length) wireOptions(info, acts, () => { selected = null; hideInfo(); });
  const ah = $('#atkHere'); if (ah) ah.onclick = () => openAttackOrigins(id, atkOrigins);
  const xb = $('#infoX'); if (xb) xb.onclick = e => { e.stopPropagation(); selected = null; hideInfo(); renderMap(mineNow()); };
}
function hideInfo() { $('#info').style.display = 'none'; $('#info').classList.remove('pin'); }
/** v31.24 (Update 4): pick which of your provinces attacks the target — then the normal builder takes over (troops, borrow, cards). */
function openAttackOrigins(target, origins) {
  const s = st(); const me = whoActs(s);
  const genAt = id => G.playerById(s, me)?.general?.at === id;
  const rows = origins.map(o => {
    const p = s.provinces[o];
    const sea = data.provincesById[o].sea.includes(target);
    const g = genAt(o) ? ` · ${esc(data.generalsById[G.playerById(s, me).general.id]?.name ?? 'general')} here` : '';
    return `<button class="btn" data-origin="${attr(o)}" style="text-align:left">⚔ ${esc(prov(o))} — ${p.troops} troops${sea ? ' · by sea' : ''}${g}</button>`;
  }).join('');
  openModal(`<div class="ask" style="display:flex;flex-direction:column;gap:8px;min-width:380px"><h2>Attack ${esc(prov(target))} from…</h2><p class="small">Pick one of your provinces that can attack it — the battle then starts exactly as from the Attack button.</p>${rows}<button class="btn" data-close>Cancel</button></div>`);
  $$('#ovModal [data-origin]').forEach(b => b.onclick = () => {
    SND.play('button_click');
    ab = { type: 'ATTACK', from: b.dataset.origin, to: target, n: null, key: null };
    selected = null; hideInfo(); closeModal(); setTab('build'); render();
  });
}

// ------------------------------------------------------------------ province table
function renderTable() {
  const s = st();
  const rows = data.provinces.map(def => {
    const id = def.id, p = s.provinces[id]; const m = G.shownMin(s, data, id); const under = G.displayUnderGarrisoned(s, data, id);   // v31.30 (Update 4): one helper — allied below its shown minimum counts too
    const gens = s.players.filter(pl => pl.general?.at === id).map(pl => data.generalsById[pl.general.id].name).join(', ');
    const notes = [];
    if (p.status === 'starting') notes.push('Start province: minimum 1, always loyal.');
    if (p.status === 'allied') notes.push('Allied: Min garrison is natives + 1 for the reward and the bonus troop (19.r). No revolt. Moving troops out still keeps the global floor of 1.');
    if (under) notes.push('UNDER-GARRISONED: no bonus troop, no reward.');
    if (id === 'carthage') notes.push(s.carthage?.neutral ? (s.carthage?.destroyedForGood ? "Under Roma's control (16.n). Destroyed for good: Game Rolls 2 and 9 do nothing until Roma falls (16.o)." : "Under Roma's control (16.n).") : s.carthage?.defeated ? 'Carthage defeated: Decree numbers count as Rome Rolls.' : 'Walls all sides; the Senate Decree target.');
    if (id === 'roma') notes.push('Walls all sides, Ingrained Loyalty; attack needs Battlefield Imperator.');
    return `<tr class="${p.owner ? col(p.owner) : 'none'}${selected === id ? ' sel' : ''}" data-id="${id}"><td>${esc(def.name)}</td><td>${p.number ?? '-'}</td><td>${p.reward ?? '-'}</td><td>${p.owner ? esc(pn(p.owner)) : '-'}</td><td>${p.status}</td>
      <td class="${p.owner ? '' : 'nat-cell'}">${p.native.count === null ? (id === 'roma' ? '-' : '?') : `${p.native.count} / ${p.native.present}`}</td><td>${p.owner || id === 'roma' ? p.troops : '-'}</td>
      <td class="min">${m ? m.min : '-'}</td><td>${under ? '<span class="pk-bad">under</span>' : p.owner ? '<span class="pk-ok">ok</span>' : '-'}</td><td>${[p.road ? 'Road' : '', p.walls?.length ? 'Wall' : ''].filter(Boolean).join(' ')}</td><td>${esc(gens)}</td><td class="notes">${notes.join(' ')}</td></tr>`;
  }).join('');
  $('#ptab').innerHTML = '<thead><tr>' + ['Province', 'No.', 'Reward', 'Owner', 'Status', 'Natives (count / present)', 'Troops', 'Min', 'Garrison', 'Builds', 'General', 'Notes'].map(x => `<th>${x}</th>`).join('') + '</tr></thead><tbody>' + rows + '</tbody>';
  $('#tlegend').innerHTML = s.players.map(p => `<span><i style="background:var(--${col(p.id)})"></i>${esc(p.name)}</span>`).join('') + '<span><i class="none"></i>Unowned</span>';
  $$('#ptab tr[data-id]').forEach(r => r.onclick = () => tokenClick(r.dataset.id));
}

// ------------------------------------------------------------------ decks + hand
function renderDecks(legal) {
  const s = st(); const f = topFrame(s);
  for (const k of ['game', 'resource', 'displeased']) {
    $('#cnt-' + k).textContent = G.deckCount(s, k);
    const d = f?.kind === 'draw' && f.deck === k ? legal.find(x => x.type === 'DRAW_CARD') : null;
    const el = $('#deck-' + k); el.classList.toggle('due', !!d); el.dataset.key = d ? G.descKey(d) : '';
    $('img', el).src = img(G.deckCount(s, k) ? 'deck.' + k : 'deck.empty');
  }
  // v31.11 (18.z): the throwaway pile — Sneak Attack cards played to attack, gone for good. Old saves have no field.
  const tw = s.throwaway?.game ?? [];
  const twLine = $('#throwawayLine');
  if (twLine) {
    twLine.hidden = !tw.length;
    $('#cnt-throwaway').textContent = tw.length;
    $('#throwawayNames').textContent = tw.length ? ' — ' + tw.map(u => data.cardDefsById[s.cards[u]?.def]?.name ?? s.cards[u]?.def ?? u).join(', ') : '';
  }
}
function renderHand(legal) {
  const s = st(); const h = G.handFor(s, data, C.viewer);
  const body = $('#handBody');
  const plays = legal.filter(d => (d.type === 'PLAY_CARD' || d.type === 'USE_SAVED_RESOURCE') && d.action.cardUid);   // batch 5 item 6: a saved Road / Wall is playable from its tile
  if (!h.owner) {
    $('#handTitle').textContent = 'Hands (all hidden)';
    body.innerHTML = s.players.map(p => `<div class="htile back" title="${attr(p.name)}: ${G.handCount(p)} card(s)"><div class="cf art"><img src="${img('back.game')}" alt=""></div><div class="nm">${esc(p.name)}: ${G.handCount(p)}</div></div>`).join('') + '<span class="handnote">AI hands are always hidden.</span>';
  } else {
    const p = G.playerById(s, h.owner);
    $('#handTitle').textContent = `${p.name}'s hand (${h.cards.length})`;
    const tile = (c, extra = '') => `<div class="htile ${plays.some(d => d.action.cardUid === c.uid) ? 'playable' : ''}" data-uid="${c.uid}" title="${attr(c.name + ': ' + c.text)}"><div class="cf art"><img src="${img(c.art)}" alt="${attr(c.name)}"></div><div class="nm">${extra}${esc(c.name)}${c.battle ? `<span class="bclabel">${G.BATTLE_LABEL}</span>` : ''}</div></div>`;
    const others = s.players.filter(x => x.id !== h.owner && G.handCount(x)).map(x => `${esc(x.name)} ${G.handCount(x)}`).join(' · ');
    body.innerHTML = (h.cards.length ? h.cards.map(c => tile(c)).join('') : '<span class="handnote">No cards in hand.</span>')
      + (h.inPlay.length || h.saved.length ? `<div class="inplay">${h.inPlay.map(c => tile(c, 'in play: ')).join('')}${h.saved.map(c => tile(c, 'saved: ')).join('')}</div>` : '')
      + (others ? `<span class="handnote">Others hold: ${others} (hidden)</span>` : '');
    $$('#handBody .htile[data-uid]').forEach(t => t.onclick = () => {
      const f = topFrame(st());
      if (f && (f.kind === 'roll' || f.kind === 'draw')) {
        const why = G.cardBlockReason(st(), data, h.owner, t.dataset.uid);
        SND.play('error_denied');
        toast(why || `Can't play a card now: the game is waiting for a ${f.kind === 'roll' ? 'roll' : 'draw'}.`);
      }
      SND.play('card_flip'); openCardView(t.dataset.uid);
    });
  }
  $('#hideCover').classList.toggle('on', hidden && !!h.owner);
  $('#hideWho').textContent = h.owner ? `Only ${G.nameOf(s, h.owner)} may look` : '';
  $('#bHide').textContent = hidden ? 'Show hand' : 'Hide hand'; $('#bHide2').textContent = hidden ? 'Show hand' : 'Hide hand';
}
/** Batch 5 items 6 and 7 (Vidi 2026-10-24): looking at a card makes it playable right there (a target card asks for its target, a
 *  no-target card plays at once, a saved Road / Wall card opens the Build screen on "where"). The view closes by itself after 8 s,
 *  on Close, or on a click anywhere outside it; any click inside it keeps it up. */
function openCardView(uid) {
  const s = st(); const legal = mineNow(); const owner = G.handFor(s, data, C.viewer).owner;
  const c = G.cardView(data, s.cards[uid].def, uid); const pv = G.cardPlayView(s, data, legal, uid);
  const sell = legal.find(d => d.type === 'SELL_CARD' && d.action.cardUid === uid);
  const play = pv.mode === 'targets' ? `<button class="btn gold" id="playThis" data-mode="targets">Play ${esc(c.name)}: choose the target…</button>`
    : pv.mode === 'now' ? `<button class="btn gold" id="playThis" data-mode="now" data-key="${attr(G.descKey(pv.list[0]))}">Play ${esc(c.name)} now</button>`
    : pv.mode === 'build' ? `<button class="btn gold" id="playThis" data-mode="build" data-piece="${pv.piece}">Use this ${esc(c.name)} card now (free): choose where…</button>`
    : `<p class="small whynot" id="cardWhy">${esc((owner && G.cardBlockReason(s, data, owner, uid)) ?? (c.battle ? "Can't play now: commit it in a battle (18.i)." : pv.reason ?? "Can't play now."))}</p>`;
  let left = CARD_VIEW_MS / 1000;
  const p = openModal(`${whoBar(owner ?? C.viewer, 'holds this card in hand')}<div class="cardbig"><img src="${img(c.art)}" alt=""></div><div class="txt" id="cardView" data-uid="${uid}"><h2>${esc(c.name)}</h2>${c.subtitle ? `<p class="small" style="font-style:italic">${esc(c.subtitle)}</p>` : ''}${c.battle ? `<span class="bclabel">${G.BATTLE_LABEL}</span>` : ''}<p>${esc(c.text)}</p>${play}${sell ? `<button class="btn" id="sellThis" data-key="${attr(G.descKey(sell))}">Sell it for ${sellGold(st(), data, whoActs(st()), uid)} Gold (free)</button>` : ''}<button class="btn" data-close id="cvClose">Close</button><p class="small cvtimer" id="cvTimer">Closes by itself in ${left} s, or click anywhere outside the card.</p></div>`, { autoMs: CARD_VIEW_MS, cls: 'cardview' });
  const tick = setInterval(() => { left -= 1; const t = $('#cvTimer'); if (!t || left < 0) { clearInterval(tick); return; } t.textContent = `Closes by itself in ${left} s, or click anywhere outside the card.`; }, 1000);
  p.then(() => clearInterval(tick));
  const pt = $('#playThis');
  if (pt) pt.onclick = () => {
    clearInterval(tick);
    if (pt.dataset.mode === 'targets') { SND.play('card_flip'); openCardTargets(uid); return; }
    if (pt.dataset.mode === 'now') { const d = pv.list[0]; closeModal(); human(d); return; }
    closeModal(); SND.play('button_click'); openBuild(pt.dataset.piece, uid);
  };
  const sb = $('#sellThis'); if (sb) sb.onclick = () => { closeModal(); SND.play('gold_gain'); human(sell); };
}
function renderLog() {
  $('#log').innerHTML = G.logFor(st(), data, 150, C.viewer, { uiLabel: C.uiLabel }).map(l => `<li class="${l.cls}">${esc(l.text)}${l.rule ? `<span class="r">${esc(l.rule)}</span>` : ''}</li>`).join('');
}
function showHowToWin() {
  const w = G.HOW_TO_WIN;
  openModal(`<div class="ask" id="howWin" style="max-width:640px;display:flex;flex-direction:column;gap:10px"><h2>${esc(w.title)}</h2>${w.paragraphs.map(p => `<p>${esc(p)}</p>`).join('')}<p><b>${esc(w.prestige)}</b></p><div class="foot"><span class="spacer"></span><button class="btn gold" data-close>Close</button></div></div>`, { cls: 'howwin' });
}
/** v31.24 (Update 1): the player-facing changelog — plain-language version history, newest first. The data lives in
 *  data/changelog.json so it ships with the game and the publish; the technical record stays in MUSE_CHANGES.md. */
let changelogCache = null;
async function showChangelog() {
  let entries = changelogCache;
  if (!entries) {
    try {
      const r = await fetch('data/changelog.json', { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      entries = await r.json(); changelogCache = entries;
    } catch (e) {
      openModal(`<div class="ask"><h2>What's New</h2><p>Could not load the changelog (${esc(e.message)}).</p><div class="foot"><span class="spacer"></span><button class="btn gold" data-close>Close</button></div></div>`);
      return;
    }
  }
  const body = entries.map(en => `<h3 style="margin:12px 0 2px">v${esc(en.version)} · ${esc(en.title)}</h3><p class="small" style="margin:0 0 4px;color:var(--ink2)">${esc(en.date ?? '')}</p><ul class="rolllines">${en.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>${en.note ? `<p class="small" style="color:var(--ink2)">${esc(en.note)}</p>` : ''}`).join('');
  openModal(`<div class="ask" id="changelog" style="max-width:640px;display:flex;flex-direction:column;gap:6px"><h2>What's New</h2><p class="small">What changed in each version, in plain language. The record starts at v31.9.</p><div style="max-height:60vh;overflow:auto">${body}</div><div class="foot"><span class="spacer"></span><button class="btn gold" data-close>Close</button></div></div>`, { cls: 'changelog' });
}
function exportFullLog() {
  if (!C.S) { toast('No game to export yet'); return; }
  const exp = G.fullLogText(st(), data, { uiLabel: C.uiLabel });
  const name = `imperator-log-${st().gameId ?? 'game'}.txt`;
  download(name, exp.text);
  toast(`Exported ${exp.count} log lines`);
}

// ------------------------------------------------------------------ builder (attack / ally / move, then Borrow, Battle cards, perk)
const BUILDER_FRAMES = ['chooseBorrow', 'chooseBattleCards', 'choosePerk'];
function builderFrame(legal) { const f = topFrame(st()); return f && BUILDER_FRAMES.includes(f.kind) && legal.length && !(f.kind === 'chooseBattleCards' && f.role === 'defender') ? f : null; }
function renderBuilder(legal) {
  const pane = $('#pane-build'); const s = st(); const f = builderFrame(legal);
  const show = !!ab || !!f;
  $('#tabBuild').style.display = show ? '' : 'none';
  if (!show) { pane.innerHTML = ''; if (tab === 'build') setTab(bv ? 'battle' : 'table'); return; }
  const me = whoActs(s); const c = col(me);
  const type = f ? (s.battle?.mode === 'decree' ? 'DECREE' : 'ATTACK') : ab.type;
  const keys = type === 'ATTACK' ? ['Origin', 'Target', 'Troops + Borrow', 'Battle cards', 'Battle'] : type === 'DECREE' ? ['Battle cards', 'Battle'] : ['Origin', type === 'MOVE' ? 'Destination' : 'Target', 'Troops', 'Confirm'];
  const cur = f ? { chooseBorrow: 'Troops + Borrow', chooseBattleCards: 'Battle cards', choosePerk: 'Battle' }[f.kind] : !ab.from ? 'Origin' : !ab.to ? (type === 'MOVE' ? 'Destination' : 'Target') : type === 'ATTACK' ? 'Troops + Borrow' : 'Troops';
  const ci = keys.indexOf(cur);
  const steps = keys.map((k, i) => `<span class="bd-step ${i === ci ? 'cur' : i < ci ? 'done' : ''}">${k}</span>`).join('');
  let left = '', mid = '', right = '';
  if (f) {
    const b = s.battle;
    left = b ? `<div class="bd-card" style="--bc:var(--${c})"><b class="big">FROM ${esc(b.att.from ? prov(b.att.from) : 'the legions')}</b><br>${b.att.own} own troop(s)${b.att.general ? ' + general' : ''}</div><div class="bd-card" style="--bc:var(--native)"><b class="big">AGAINST ${esc(prov(b.target))}</b><br>${b.def.player ? esc(pn(b.def.player)) : b.def.kind}</div>` : '';
    if (f.kind === 'chooseBorrow') {
      const d = legal.find(x => x.type === 'CHOOSE_BORROW'); const k = attr(G.descKey(d));
      mid = `<div class="bd-ask"><div class="q">Borrow native troops from ${esc(prov(b?.att.from))}? <span class="small">(optional)</span></div>
        <div class="bd-row"><label>Borrow</label><input type="range" min="${d.range.min}" max="${d.range.max}" value="0" data-range-for="${k}" style="--bc:var(--${c})"><b class="bd-num v">0</b></div>
        <div class="bd-quick"><button class="btn sm" data-q="0">Don't borrow (0)</button><button class="btn sm" data-q="${d.range.max}">Borrow max (${d.range.max})</button></div>
        <div class="small">Borrowed troops always die first and go home if they survive; a borrowed death forces an extra Revolt Roll (19.d).</div>
        <div class="bd-btns"><button class="btn confirm" id="abConfirm" data-key="${k}">Confirm borrow ▶</button></div></div>`;
    } else if (f.kind === 'chooseBattleCards') {
      mid = `<div class="bd-ask"><div class="q">Tick the battle cards to use <span class="small">(optional, stackable)</span></div><div class="opts" style="display:flex;flex-direction:column;gap:4px">${cardChoiceHtml(legal, f)}</div></div>`;
      right = `<div class="small">Your battle cards: ${Object.entries(f.held ?? {}).map(([def, n]) => `${esc(data.cardDefsById[def]?.name)} ×${n} <span class="bclabel" style="display:inline">${G.BATTLE_LABEL}</span>`).join(', ')}</div>`;
    } else mid = `<div class="bd-ask"><div class="q">${esc(G.frameTitle(s, data))}</div><div class="opts" style="display:flex;flex-direction:column;gap:4px">${optionsHtml(legal)}</div></div>`;
  } else {
    const tree = G.builderTree(legal, ab.type);
    const tp = ab.to ? s.provinces[ab.to] : null;
    left = (ab.from ? `<div class="bd-card" style="--bc:var(--${c})"><b class="big">FROM ${esc(prov(ab.from))}</b><br>${s.provinces[ab.from].troops} troops</div>` : '<div class="bd-card empty"><b>FROM</b> (not chosen yet)<br><span class="small">Click a green-ringed province of yours on the map.</span></div>')
      + (tp ? `<div class="bd-card" style="--bc:${tp.owner ? `var(--${col(tp.owner)})` : 'var(--native)'}"><b class="big">${ab.type === 'MOVE' ? 'TO' : 'AGAINST'} ${esc(prov(ab.to))}</b><br>${tp.owner ? esc(pn(tp.owner)) + ' · ' + tp.troops + ' troops' : 'natives ' + (tp.native.present ?? '? (rolled when you attack)')}</div>` : `<div class="bd-card empty"><b>${ab.type === 'MOVE' ? 'TO' : 'TARGET'}</b> (not chosen yet)</div>`);
    if (ab.from && ab.to) {
      const vars = tree[ab.from]?.[ab.to] ?? [];
      // item 2: an ATTACK defaults to WITH the general when he stands on the origin
      if (!ab.key || !vars.some(v => G.descKey(v) === ab.key)) { const d0 = ab.type === 'ATTACK' ? G.builderVariant(vars, true) : vars[0]; ab.key = d0 ? G.descKey(d0) : null; }
      const v = vars.find(x => G.descKey(x) === ab.key);
      const gv = vars.find(x => x.action.withGeneral), ng = vars.find(x => !x.action.withGeneral);
      const gName = data.generalsById[G.playerById(s, me).general?.id]?.name ?? 'the general';
      if (ab.type === 'ATTACK' && gv && ng) mid = `<label class="bd-gen"><input type="checkbox" id="abGen" ${v?.action.withGeneral ? 'checked' : ''}> Attack WITH ${esc(gName)} (he is in ${esc(prov(ab.from))})</label>`;
      else if (vars.length > 1) mid = `<div class="opts" style="display:flex;flex-direction:column;gap:3px">${vars.map(x => `<label class="small"><input type="radio" name="abv" value="${attr(G.descKey(x))}" ${G.descKey(x) === ab.key ? 'checked' : ''}> ${esc(x.label)}</label>`).join('')}</div>`;
      else mid = `<div class="small">${esc(v?.label ?? '')}</div>`;
      // v32.1 (Q235): an attack's note says "Send up to N (1 must stay)" (attackSendNote); a move keeps the garrison text
      if (v?.range) { const n = Math.max(v.range.min, Math.min(v.range.max, ab.n ?? v.range.max)); ab.n = n; const stay = [ab.type === 'ATTACK' ? `${prov(ab.from)}: ${attackSendNote(s, data, ab.from)}.` : G.garrisonStayText(s, data, ab.from), ab.type !== 'ATTACK' && ab.to ? G.garrisonStayText(s, data, ab.to) : ''].filter(Boolean).join(' '); mid += `<div class="bd-row"><label>Troops</label><button class="bd-pm" data-d="-1">−</button><input type="range" id="abN" min="${v.range.min}" max="${v.range.max}" value="${n}" data-range-for="${attr(ab.key)}" style="--bc:var(--${c})"><button class="bd-pm" data-d="1">+</button><b class="bd-num v">${n}</b></div><div class="small garrison-note" id="garStay">${v.range.min} to ${v.range.max} may go. ${esc(stay)}</div>`; }
      if (ab.type === 'ATTACK' && v) {
        const pv = G.attackPreview(s, data, { ...v.action, troops: ab.n ?? v.action.troops });
        // item 3: Borrow on the same screen (19.c: optional, locked before the first roll)
        if (pv.borrowMax >= 1) {
          const bn = Math.max(0, Math.min(pv.borrowMax, ab.borrow ?? 0)); ab.borrow = bn;
          mid += `<div class="bd-row"><label>Borrow</label><button class="bd-pm" data-bd="-1">−</button><input type="range" id="abB" min="0" max="${pv.borrowMax}" value="${bn}" style="--bc:var(--native)"><button class="bd-pm" data-bd="1">+</button><b class="bd-num vb">${bn}</b></div><div class="small">Borrow 0 to ${pv.borrowMax} native troop(s) of ${esc(prov(ab.from))} (19.c). Borrowed troops die first; a borrowed death forces an extra Revolt Roll (19.d).</div>`;
        } else { ab.borrow = 0; mid += `<div class="small">Borrow: none possible from ${esc(prov(ab.from))} (19.c).</div>`; }
        const scipio = pv.perks.find(p => p.side === 'attacker' && p.general === 'scipio' && p.applies);
        // batch 5 item 3 (Vidi 2026-10-24): Scipio keeps only the extra die; nothing to choose, it applies by itself
        ab.perk = null; if (scipio) mid += `<div class="bd-row bd-perk" id="abScipio"><label>Scipio</label><span class="small">rolls an extra die: ${pv.sea ? '3' : '4'} dice v 2 (15.c), by himself</span></div>`;
        // item 5: the general perks that will apply in this battle
        const pk = pv.perks.length ? pv.perks.map(p => `<li class="${p.applies ? 'on' : 'off'}">${p.applies ? '✔' : '✖'} ${esc(p.text)}</li>`).join('') : '<li class="off">none</li>';
        const held = G.handCards(G.playerById(s, me)).filter(x => data.cardDefsById[s.cards[x.uid].def].type === 'battle').length;
        right = `<div class="bd-perks" id="abPerks"><b>General perks in this battle</b><ul>${pv.perks.some(p => p.applies) ? pk : (pv.perks.length ? pk + '<li class="off"><b>none apply</b></li>' : pk)}</ul>`
          + `<div class="small">${pv.sea ? 'Sea attack: 2 dice (17.n).' : 'Land attack: 3 dice.'}${pv.wall ? ` Defender Wall: 3 defence dice${pv.wallRollsIgnored ? (pv.wallRollsIgnored >= 99 ? `, ignored for the whole battle (${esc(pv.wallSources.join(', '))})` : `, ignored for the first ${pv.wallRollsIgnored} roll(s) (${esc(pv.wallSources.join(', '))})`) : ''}.` : ''}</div>`
          + `<div class="small">${held ? `You hold ${held} battle card(s): you choose them next.` : 'No battle cards in hand.'}</div></div>`;
      }
      mid += `<div class="bd-btns"><button class="btn" id="abCancel">Cancel</button><button class="btn confirm" id="abConfirm" data-key="${attr(ab.key ?? '')}">Confirm ${ab.type.toLowerCase()} ▶</button></div>`;
    } else {
      mid = `<div class="hint"><b>Green ring</b> = legal. ${!ab.from ? `Step 1: click the province your troops leave from (${Object.keys(tree).length} possible).` : `Step 2: click the ${ab.type === 'MOVE' ? 'destination' : 'target'} (${Object.keys(tree[ab.from] ?? {}).length} possible). Click the origin again to change it.`}</div>${ab.why ? `<div class="whynot" id="abWhy">⛔ ${esc(ab.why)}</div>` : ''}<div class="bd-btns"><button class="btn" id="abCancel">Cancel</button></div>`;
    }
  }
  pane.innerHTML = `<div class="builder" style="--bc:var(--${c})"><div class="bd-head"><span class="bd-title" style="color:var(--${c})">${type} BUILDER</span><span class="bd-steps">${steps}</span><span class="spacer"></span><span class="small">${esc(pn(me))}</span></div><div class="bd-grid"><div class="bd-col">${left}</div><div class="bd-col">${mid}</div><div class="bd-col">${right}</div></div></div>`;
  if (f && tab !== 'build') setTab('build');
  $$('#pane-build input[type=range]').forEach(r => {
    r.oninput = () => { const v = r.parentElement.querySelector(r.id === 'abB' ? '.vb' : '.v'); if (v) v.textContent = r.value; if (r.id === 'abN') ab.n = +r.value; if (r.id === 'abB') ab.borrow = +r.value; };
    if (r.id === 'abN') r.onchange = () => { ab.n = +r.value; renderBuilder(mineNow()); };
  });
  $$('#pane-build [data-bd]').forEach(b => b.onclick = () => { const r = $('#abB'); r.value = Math.max(0, Math.min(+r.max, +r.value + +b.dataset.bd)); r.oninput(); });
  const gb = $('#abGen'); if (gb) gb.onchange = () => { const vars = G.builderTree(mineNow(), ab.type)[ab.from]?.[ab.to] ?? []; const d = G.builderVariant(vars, gb.checked); ab.key = d ? G.descKey(d) : ab.key; ab.perk = null; renderBuilder(mineNow()); };
  $$('#pane-build [data-q]').forEach(b => b.onclick = () => { const r = $('#pane-build input[type=range]'); r.value = b.dataset.q; r.oninput(); });
  $$('#pane-build [data-d]').forEach(b => b.onclick = () => { const r = $('#abN'); r.value = Math.max(+r.min, Math.min(+r.max, +r.value + +b.dataset.d)); r.oninput(); });
  $$('#pane-build input[name=abv]').forEach(r => r.onchange = () => { ab.key = r.value; renderBuilder(mineNow()); });
  const cx = $('#abCancel'); if (cx) cx.onclick = () => { ab = null; $('#arrows').innerHTML = ''; setTab('table'); render(); };
  $$('#pane-build [data-key]').forEach(b => b.onclick = () => {
    const d = legal.find(x => G.descKey(x) === b.dataset.key); if (!d) { SND.play('error_denied'); return; }
    const r = $(`#pane-build input[data-range-for="${CSS.escape(b.dataset.key)}"]`);
    if (!f && ab?.type === 'ATTACK' && d.type === 'ATTACK') {     // items 3 and 5: borrow and Scipio's perk travel with the ATTACK itself
      if (C.busy) return; SND.play('button_click');
      const act = { ...G.withValue(d, r ? +r.value : d.range.max) };
      if ($('#abB')) act.borrow = +$('#abB').value; else act.borrow = 0;
      if (ab.perk && act.withGeneral) act.perk = ab.perk;
      apply(act); return;
    }
    human(r ? { ...d, _v: +r.value } : d);
  });
  if (f?.kind === 'chooseBattleCards') wireCardChecks($('#pane-build'), legal);
}
// batch 5 item 4 (Vidi 2026-10-24): one checkbox per battle card held; tick the ones to use, then confirm (none ticked = no cards)
const cardChoiceHtml = (legal, f = topFrame(st())) => {
  const items = G.battleCardChecklist(data, f?.held);
  return `<div class="bcchecks" id="bcChecks">${items.map(c => `<label class="bccheck" data-def="${attr(c.def)}"><input type="checkbox" data-bc="${attr(c.def)}"><img src="${img(c.art)}" alt=""><span><b>${esc(c.name)}</b> <span class="bclabel" style="display:inline">${G.BATTLE_LABEL}</span><br><span class="small">${esc(c.text)}</span></span></label>`).join('')}</div>`
    + `<div class="bd-btns"><button class="btn confirm" id="bcConfirm">Use the ticked cards ▶</button></div><div class="small" id="bcSum">No card ticked: you fight without battle cards.</div>`
    + (G.battleCardsHint(data, f?.role) ? `<div class="small bchint" id="bcHint">${esc(G.battleCardsHint(data, f?.role))}</div>` : '');
};
function wireCardChecks(root, legal, after) {
  const boxes = $$('input[data-bc]', root); const btn = $('#bcConfirm', root); if (!btn) return;
  const ticked = () => boxes.filter(b => b.checked).map(b => b.dataset.bc);
  const sync = () => { const t = ticked(); boxes.forEach(b => b.closest('.bccheck')?.classList.toggle('on', b.checked)); $('#bcSum', root).textContent = t.length ? `${t.length} card(s) ticked: ${t.map(d => data.cardDefsById[d]?.name ?? d).join(', ')}.` : 'No card ticked: you fight without battle cards.'; btn.textContent = t.length ? `Use ${t.length} card(s) ▶` : 'Fight without battle cards ▶'; };
  boxes.forEach(b => { b.onchange = () => { SND.play('button_click'); sync(); }; });
  btn.onclick = () => { const d = G.battleCardsChoice(legal, ticked()); if (!d) { SND.play('error_denied'); toast('That combination cannot be played'); return; } if (after) after(); human(d); };
  sync();
}
function renderBattleCtl(legal) {
  const f = topFrame(st()); let h = '';
  if (!C.busy && st().battle && f && ((f.kind === 'roll' && (f.purpose === 'battleRound' || f.purpose === 'loyalty')) || f.kind === 'battleContinue')) {
    const auto = legal.find(d => d.type === 'BATTLE_AUTO');   // v32.16: the auto-battle row is a number input + button, not a plain choice
    h = legal.filter(d => d.type !== 'BATTLE_AUTO').map(d => `<button class="btn sm ${d.type === 'BATTLE_RETREAT' ? '' : 'gold'}" data-key="${attr(G.descKey(d))}">${esc(d.label)}</button>`).join('');
    if (auto) h += `<span class="autobattle"><label>Auto-battle until <input type="number" id="autoLimit" min="0" max="${auto.range.max}" value="0" aria-label="Troops remaining to stop auto-battle"> troops remain</label> <button class="btn sm gold" id="autoGo">Auto-battle ▶</button></span>`;
    if (legal.length && st().battle && !G.skipBattleUi(st(), st().battle.att.player, st().battle.def.player)) openBattlePop();
  }
  if (st().battle && !bv && !G.skipBattleUi(st(), st().battle.att.player, st().battle.def.player)) { const b = st().battle; const gn = pid => { const g = G.playerById(st(), pid)?.general; return g ? data.generalsById[g.id]?.name : null; }; bv = b.mode === 'decree' ? decreeBattleView({ legions: b.att.own, carthage: b.def.startForce ?? st().provinces.carthage?.native?.present }) : { title: `BATTLE for ${prov(b.target)}`, att: pn(b.att.player), attCls: col(b.att.player), def: b.def.player ? pn(b.def.player) : 'natives', defCls: b.def.player ? col(b.def.player) : 'nat', rounds: [], aCount: b.att.own + b.att.borrowed, dCount: null, borrowed: b.att.borrowed, attId: b.att.player, defId: b.def.player, aGen: b.att.general ? `General ${gn(b.att.player) ?? ''} leads the army` : 'no general', dGen: b.def.general ? `General ${gn(b.def.player) ?? ''} defends` : b.def.player ? 'no general here' : 'natives: no general', aGenName: b.att.general ? gn(b.att.player) : null, dGenName: b.def.general ? gn(b.def.player) : null, provName: prov(b.target), perks: { a: new Map(), d: new Map() } }; renderBattleHead(true); }
  $('#bCtl').innerHTML = h;
  $$('#bCtl [data-key]').forEach(b => b.onclick = () => {
    const d = legal.find(x => G.descKey(x) === b.dataset.key); if (!d) return;
    if (d.type === 'BATTLE_RETREAT' && b.dataset.confirm !== 'yes') {
      b.dataset.confirm = 'yes'; b.textContent = 'Confirm retreat?';
      SND.play('error_denied'); toast('Retreat sends your survivors home. Click Confirm retreat to go ahead.');
      return;
    }
    human(d);
  });
  const ag = $('#autoGo');   // v32.16: the chosen limit rides on the descriptor (controller.js clamps it to the range)
  if (ag) ag.onclick = () => { const d = legal.find(x => x.type === 'BATTLE_AUTO'); if (!d) return; d._v = +($('#autoLimit')?.value ?? 0); human(d); };
}

// ------------------------------------------------------------------ the decision prompt (every other pending frame a human answers)
let askFrame = null;
const OWN_UI = ['roll', 'draw', 'battleContinue', ...BUILDER_FRAMES];
function renderAsk(legal) {
  const s = st(); const f = topFrame(s); const ov = $('#ovAsk'); const box = $('#askBox');
  const need = f && legal.length && !C.busy && !(OWN_UI.includes(f.kind) && !(f.kind === 'chooseBattleCards' && f.role === 'defender'));
  // v32.43 (#45): while another player's bribe-reinforce frame sits on top of my bribe-survivors frame I have no
  // legal actions, so the prompt is silent — show a waiting note instead of nothing. It peeks like any other
  // prompt (the note stays in the foot, so it is still visible while looking at the map).
  const waiter = !need && !C.busy ? G.bribeWaitFor(s, C.viewer) : null;
  if (waiter) {
    if (askFrame !== f.id) { askFrame = f.id; askPeek = false; }   // a new wait always opens in full
    box.innerHTML = `<h2>Waiting for ${esc(pn(waiter))} to reinforce…</h2><div><b style="color:var(--${col(waiter)})">${esc(pn(waiter))}</b> is moving troops into the newly-allied province. Your fleeing troops are next — you will be asked where they run to.</div><div class="foot"><span class="small">Waiting for ${esc(pn(waiter))} to reinforce…</span><button class="btn sm" id="askPeek">${askPeek ? 'Back to the waiting note' : 'Look at the map'}</button></div>`;
    ov.classList.add('on'); ov.classList.toggle('peek', askPeek);
    $('#askPeek').onclick = () => { askPeek = !askPeek; renderAsk(mineNow()); };
    return;
  }
  if (!need) { ov.classList.remove('on', 'peek'); box.innerHTML = ''; return; }
  if (askFrame !== f.id) { askFrame = f.id; askPeek = false; }   // a new prompt always opens in full
  const w = whoActs(s);
  let body;
  if (f.kind === 'setupGeneral') body = `<div class="cards">${legal.map(d => { const g = data.generalsById[d.action.general]; return `<button class="pickcard" data-key="${attr(G.descKey(d))}"><img src="${img(g ? 'general.' + g.id : 'back.blank')}" alt=""><b>${esc(g?.name ?? 'Random')}</b><span class="small">${esc(g ? G.generalCaption(data, g.id) : 'a random free general')}</span></button>`; }).join('')}</div>`;
  else if (f.kind === 'chooseBattleCards') body = `${f.role === 'defender' ? `<div class="incoming" id="incomingAsk">${incomingHtml(f.player)}</div>` : ''}<div class="opts">${cardChoiceHtml(legal, f)}${G.summonButtonHtml(legal)}</div>`;
  else if (f.kind === 'resourceBuild') {          // item 9: the same step-by-step screen for a Bonus Road / Wall card just drawn
    if (!bs || bs.frame !== f.id) bs = { frame: f.id, piece: f.piece, province: null };
    box.innerHTML = buildHtml(G.buildSteps(s, data, legal), true) + `<div class="foot"><button class="btn sm" id="askPeek">${askPeek ? 'Back to the choice' : 'Look at the map'}</button></div>`;
    ov.classList.add('on'); ov.classList.toggle('peek', askPeek);
    wireBuild(box, legal, () => renderAsk(mineNow()), () => { bs = null; askPeek = false; ov.classList.remove('on'); });
    $('#askPeek').onclick = () => { askPeek = !askPeek; renderAsk(mineNow()); };
    return;
  }
  else if (f.kind === 'placeTroops') {          // v32.41 (#40): the split placement chooser (approved mockup)
    if (!tc || tc.frame !== f.id) tc = { frame: f.id, placed: [], n: f.count, province: null };
    box.innerHTML = `<h2>${esc(G.frameTitle(s, data))}</h2><div><b style="color:var(--${col(w)})">${esc(pn(w))}</b>: ${esc(G.describePrompt(s, data).replace(/^.*?: /, ''))}</div><div id="tcBox"></div><div class="foot"><button class="btn sm" id="askPeek">${askPeek ? 'Back to the choice' : 'Look at the map'}</button><span class="small">You can also click a glowing province on the map.</span></div>`;
    ov.classList.add('on'); ov.classList.toggle('peek', askPeek);
    wireTroopChooser($('#tcBox'), legal, f, () => { askPeek = false; ov.classList.remove('on'); });
    $('#askPeek').onclick = () => { askPeek = !askPeek; renderAsk(mineNow()); };
    return;
  }
  else if (f.kind === 'placeSurvivors') {          // v31.22: ONE slider popup (approved mockup) replaces the two range options
    const sp = G.survivorsSplit(s, data, f);
    box.innerHTML = `<h2>${esc(G.frameTitle(s, data))}</h2><div><b style="color:var(--${col(w)})">${esc(pn(w))}</b>: ${esc(G.describePrompt(s, data).replace(/^.*?: /, ''))}</div>${G.placeSurvivorsHtml(s, data, f)}<div class="foot"><button class="btn sm" id="askPeek">${askPeek ? 'Back to the choice' : 'Look at the map'}</button></div>`;
    ov.classList.add('on'); ov.classList.toggle('peek', askPeek);
    wireSurvivors(box, legal, sp, () => { askPeek = false; ov.classList.remove('on'); });
    $('#askPeek').onclick = () => { askPeek = !askPeek; renderAsk(mineNow()); };
    return;
  }
  else {
    const shown = f.kind === 'responseWindow' && f.window === 'displeasedResponse' ? `<div class="cards"><div class="pickcard"><img src="${img('card.' + f.def)}" alt=""><span class="small">${esc(data.cardDefsById[f.def]?.name)}</span></div></div>` : '';
    // batch 5 item 5: the Horn has no troop cap; the slider already stops at what may leave (1 stays, a held Roma keeps 10, Roma holds 20 at most)
    // v31.29 (Update 3): the note only exists when a Horn is actually held — the announcement frame now also appears without one.
    const horn = f.kind === 'responseWindow' && f.window === 'defenceAnnounced' && f.card ? `<p class="small" id="hornNote">Horn of Titus Pullus: bring <b>any number</b> of troops from ONE bordering province of yours, allied ones included (no cap); at least 1 stays there${f.sources?.some(x => x.province === 'roma') ? ', and a held Roma keeps its 10' : ''}${f.target === 'roma' ? '; Roma holds 20 troops at most' : ''}. Only one Horn per battle (18.y). If the defence holds, sending the survivors home is optional.</p>` : '';
    const threat = (f.player && st().battle?.def?.player === f.player) || (f.kind === 'chooseBattleCards' && f.role === 'defender') ? incomingHtml(f.player) : '';
    const threatBox = threat ? `<div class="incoming" id="incomingAsk">${threat}</div>` : '';
    const backNote = f.kind === 'returnReinforcements' || f.kind === 'placeSurvivors' ? `<p class="small garrison-note" id="garStay">${f.kind === 'returnReinforcements' ? 'Sending them home is optional: 0 leaves every survivor in the defended province (18.y). ' : ''}${esc([f.target, f.origin, f.from].filter(Boolean).map(id => G.garrisonStayText(s, data, id)).filter(Boolean).join(' '))}</p>` : '';
    // v31.27 (18.v): the bribe leaves just 1 troop in the new ally — this prompt moves more in, from any one province.
    const bribeNote = f.kind === 'chooseProvince' && f.purpose === 'bribeReinforce' ? `<p class="small">The bribe leaves just 1 troop in ${esc(prov(f.target))} — move more in now from any ONE of your provinces, however far away (no route needed). Slide to 0 to move none. This is part of the bribe, not a second action (18.v).</p>` : '';
    // v31.30 (17.aa): the flee cost, up front on the announcement screen, and the destination choice on the picker.
    const fleeNote = f.kind === 'responseWindow' && f.window === 'defenceAnnounced' && G.fleeBrief(s, data) ? `<p class="small" id="fleeNote">${G.fleeNoteHtml(s, data)}</p>` : '';
    const fleeDestNote = f.kind === 'chooseProvince' && f.purpose === 'fleeDestination' ? `<p class="small" id="fleeDestNote">${G.fleeDestinationNoteHtml(s, data)}</p>` : '';
    body = shown + threatBox + horn + backNote + bribeNote + fleeNote + fleeDestNote + `<div class="opts">${optionsHtml(legal)}</div>`;
  }
  box.innerHTML = `<h2>${esc(G.frameTitle(s, data))}</h2><div><b style="color:var(--${col(w)})">${esc(pn(w))}</b>: ${esc(G.describePrompt(s, data).replace(/^.*?: /, ''))}</div>${body}<div class="foot"><button class="btn sm" id="askPeek">${askPeek ? 'Back to the choice' : 'Look at the map'}</button><span class="small">${pickTargets(legal).size ? 'You can also click a glowing province on the map.' : ''}</span></div>`;
  ov.classList.add('on'); ov.classList.toggle('peek', askPeek);
  wireOptions(box, legal, () => { askPeek = false; ov.classList.remove('on'); });
  if (f.kind === 'chooseBattleCards') wireCardChecks(box, legal, () => { askPeek = false; ov.classList.remove('on'); });
  $('#askPeek').onclick = () => { askPeek = !askPeek; renderAsk(mineNow()); };
}
const BATTLE_DICE = new Set(['battleRound', 'battleAttack', 'battleDefence']);
/** Batch 4 item 3: show or hide the Provinces / Battle section under the map; the map grows into the room. The Builder still
 *  opens while the section is hidden (it is where Attack / Ally / Move are set up). */
let tabsHidden = false; try { tabsHidden = localStorage.getItem('imperator.tabsHidden') === '1'; } catch { /* */ }
function applyTabsHidden() {
  document.body.classList.toggle('tabshidden', tabsHidden);
  const t = $('#bTables');   // v31.3 bug #1: a show/hide control in the top bar, always on screen (the one under the map can scroll out of view)
  if (t) { t.textContent = tabsHidden ? 'Show tables' : 'Hide tables'; t.setAttribute('aria-pressed', tabsHidden ? 'true' : 'false'); t.title = tabsHidden ? 'Show the Provinces / Battle tables below the map again' : 'Hide the Provinces / Battle tables below the map (the map gets the room)'; t.classList.toggle('gold', tabsHidden); }
  const b = $('#tabsToggle'); if (!b) return;
  b.textContent = tabsHidden ? '▴ Show Provinces / Battle' : '▾ Hide'; b.setAttribute('aria-pressed', tabsHidden ? 'true' : 'false');
  b.title = tabsHidden ? 'Show the Provinces / Battle section again' : 'Hide the Provinces / Battle section: the map gets the room';
}
function setTabsHidden(h) { tabsHidden = !!h; try { localStorage.setItem('imperator.tabsHidden', tabsHidden ? '1' : '0'); } catch { /* */ } applyTabsHidden(); if (C.S) renderMap(mineNow()); }
function applyHideAiBattles() {
  const on = G.hideAiBattlesOn(); const b = $('#bAiBattles'); if (!b) return;
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  b.textContent = on ? 'AI battles hidden' : 'Hide AI battles';
  b.classList.toggle('gold', on);
}
function setHideAiBattles(on) {
  G.setHideAiBattles(on); applyHideAiBattles();
  if (!C.S) return;
  const b = st().battle;
  if (on && b && G.skipBattleUi(st(), b.att.player, b.def.player)) closeBattlePop();
  render();
}
function setTab(t) { tab = t; document.body.classList.toggle('battletab', t === 'battle' || t === 'build'); document.body.classList.toggle('tabforce', t === 'build'); $$('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); $$('.pane').forEach(p => p.classList.toggle('on', p.id === 'pane-' + t)); }

// ------------------------------------------------------------------ save / load / game over
function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function saveMenu() {
  if (!C.S) { toast('No game to save yet'); return; }
  openModal(`<div class="ask" style="display:flex;flex-direction:column;gap:8px;min-width:380px"><h2>Save game</h2><button class="btn gold" id="svSlot">Save in this browser</button><button class="btn" id="svFile">Export a JSON file</button><p class="small">The file holds everything, hidden hands included: keep it for yourself, do not share it mid-game. The game also autosaves after every move.${C.NET?.role === 'host' ? ' An online game\'s save also keeps the room and your friends\' seats: load it and choose "Resume online" to reopen the room.' : ''}</p><button class="btn" data-close>Close</button></div>`);
  $('#svSlot').onclick = () => { try { localStorage.setItem(C.S.test ? 'imperator.save.slot1.test' : 'imperator.save.slot1', JSON.stringify(makeSaveNow('slot'))); toast('Saved in this browser'); SND.play('card_play'); closeModal(); } catch (e) { toast('Could not save: ' + e.message); } };   // v31.33: a test save never overwrites the real browser save
  $('#svFile').onclick = () => { download(G.saveFileName(st()), JSON.stringify(makeSaveNow('file'))); toast('Save file exported'); closeModal(); };
}
function loadMenu() {
  const get = k => { try { const t = localStorage.getItem(k); return t ? JSON.parse(t) : null; } catch { return null; } };
  const slot = get(C.S?.test ? 'imperator.save.slot1.test' : 'imperator.save.slot1'), auto = get(C.S?.test ? 'imperator.autosave.test' : 'imperator.autosave');   // v31.33: in a test game the menus show the test saves
  const when = o => (o ? `${new Date(o.meta.savedAt).toLocaleString('en-US', { timeZone: 'America/Edmonton', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} MT · turn ${o.snapshot?.turn?.number ?? 0} · ${(o.snapshot?.players ?? []).map(p => p.name).join(', ')}${o.meta?.appVersion ? ' · made by ' + String(o.meta.appVersion).split(' · ')[0] : ''}` : 'none');
  openModal(`<div class="ask" style="display:flex;flex-direction:column;gap:8px;min-width:420px"><h2>Load game</h2>
    <button class="btn gold" id="ldSlot" ${slot ? '' : 'disabled'}>Browser save: ${esc(when(slot))}</button>
    <button class="btn" id="ldAuto" ${auto ? '' : 'disabled'}>Autosave: ${esc(when(auto))}</button>
    <button class="btn" id="ldFile">Import a JSON file…</button><div class="errors" id="ldErr"></div><button class="btn" data-close>Close</button></div>`);
  $('#ldSlot').onclick = () => loadFrom(slot); $('#ldAuto').onclick = () => loadFrom(auto);
  $('#ldFile').onclick = () => $('#importFile').click();
}
function loadFrom(obj, { local = false } = {}) {
  const on = !local && onlineSave(obj);
  if (on) {   // M14: a hosted online game: reopen the room, or play it on this computer
    openModal(`<div class="ask" id="resumeAsk"><h2>An online game</h2><p>This save is an online game you hosted (room <b>${esc(on.online.code)}</b>, turn ${on.snapshot?.turn?.number ?? 0}).</p>
      <div class="row"><button class="btn gold" id="raOnline">🌐 Resume online</button><button class="btn" id="raLocal">Play it on this computer</button></div><div class="errors" id="ldErr"></div></div>`);
    $('#raOnline').onclick = () => resumeOnline(on); $('#raLocal').onclick = () => loadFrom(on, { local: true });
    return true;
  }
  const show = m => { const el = $('#ldErr') ?? (document.body.dataset.screen === 'setup' ? $('#setupErrors') : null); if (el) el.textContent = m; else toast(m); };
  const before = data; setMap(G.saveMapId(obj), G.saveWinPrestige(obj));   // v31.1: a save plays on its own map — v31.39: and at its own win target
  let ns; try { ns = G.readSave(obj, data); } catch (e) { if (data !== before) { setData(before); } show(e.message); return false; }
  if (C.NET) { netLeave(); playWhere = 'local'; }   // M11: a loaded save is played on this computer
  const prev = C.S; clearTimeout(C.aiTimer); C.S = ns; closeModal();
  try { enterGame(); } catch (e) { console.warn('load', e); C.S = prev; if (data !== before) setData(before); if (prev) { render(); schedule(); } else renderSetup(); show('This save could not be shown by this build: ' + e.message + ' (the file itself is not changed).'); return false; }
  toast('Game loaded'); SND.play('deck_shuffle'); return true;
}
function showGameOver() {
  const s = st(); if (s.phase !== 'finished' || overShown) return; overShown = true;
  const w = G.playerById(s, s.winner);
  const animWin = ANIM.canPlay();   // v32.19: with animations on, the victory animation brings its own fanfare
  if (!animWin) SND.play(G.soundsFor({ type: 'gameWon', pub: { player: s.winner } }, s)[0]);
  const rows = [...s.players].sort((a, b) => b.prestige - a.prestige).map(p => `<tr><td style="color:var(--${col(p.id)});font-weight:800;background:#f3e7c4">${esc(p.name)}</td><td>${p.controller === 'ai' ? 'AI' : 'Human'}</td><td>${p.prestige}</td><td>${ownedBy(s, p.id).length}</td><td>${totalTroops(s, p.id)}</td><td>${p.gold}</td></tr>`).join('');
  const ov = $('#ovOver');
  const won = [...s.log].reverse().find(e => e.type === 'gameWon' && e.pub.player === s.winner);
  const how = w.prestige >= data.rules.winPrestige ? ` with ${w.prestige} Prestige` : ' as the last player standing';
  const vic = w.general ? img('ui.victory_' + w.general.id + '_desktop') : null;   // v31.34 (Update 2): the winner's own victory image; a missing file hides itself rather than showing a broken icon. v31.35: the image is the full-height background (cover), with the title, winner line, table and buttons overlaid on top — desktop only, mobile is unchanged.
  ov.innerHTML = `${vic ? `<img class="over-bg" src="${vic}" alt="" onerror="this.style.display='none'"><div class="over-scrim" aria-hidden="true"></div>` : ''}<div class="over-content"><h1>IMPERATOR!</h1><div class="over-win" style="font-size:1.6em"><b style="color:var(--${col(w.id)});background:#f3e7c4;padding:0 10px;border-radius:6px" id="winnerName">${esc(w.name)}</b> wins${how} on turn ${s.turn.number}.</div>
    <div class="over-panel"><table id="finalTable"><tr><th>Player</th><th>Seat</th><th>Prestige</th><th>Provinces</th><th>Troops</th><th>Gold</th></tr>${rows}</table></div>
    <div class="row"><button class="btn gold big" id="ovNew">New game</button><button class="btn" id="ovLook">Look at the board</button>${C.NET?.role === 'guest' ? '' : '<button class="btn" id="ovExport">Export the save</button>'}</div></div>`;
  ov.classList.add('on'); document.body.dataset.over = s.winner;
  $('#ovNew').onclick = () => { ov.classList.remove('on'); toSetup(); };
  $('#ovLook').onclick = () => ov.classList.remove('on');
  if (animWin) ANIM.victory({ player: w.name, color: getComputedStyle(document.documentElement).getPropertyValue('--' + col(w.id)).trim() || undefined });   // v32.19: over the victory screen, then it fades out and leaves it; never awaited
  if ($('#ovExport')) $('#ovExport').onclick = () => download(G.saveFileName(s), JSON.stringify(G.makeSave(C.S, { appVersion: C.uiLabel, kind: 'final' })));
}
function toSetup() { elapsedStop(); if (elapsedTimer) { clearInterval(elapsedTimer); elapsedTimer = null; } unguard(); if (C.NET) { netLeave(); playWhere = 'local'; } clearTimeout(C.aiTimer); $('#toast').classList.remove('on'); C.S = null; document.body.dataset.over = ''; ['#ovOver', '#ovAsk', '#ovModal'].forEach(x => $(x).classList.remove('on')); // v31.11: every return to setup starts a fresh game, so roll a fresh seed — a leftover seed in the field silently replayed the same game. A seed typed afterwards still sticks (the field is only refreshed here, on entering setup).
  const sd = $('#seed'); if (sd) sd.value = freshSeed(); renderSetup(); }

// ------------------------------------------------------------------ static wiring
function wireStatic() {
  $('#bSound').onclick = () => SND.toggle();
  wireChat();   // v31.27 (Update 2): the chat panel (replaces Which Die?) — input, Send, tap-to-send emojis
  $('#speed').onchange = e => { C.speed = Number(e.target.value) || 1; try { localStorage.setItem('imperator.speed', String(C.speed)); } catch { /* */ } };
  applyHideAiBattles();
  const abBtn = $('#bAiBattles'); if (abBtn) abBtn.onclick = () => { SND.play('button_click'); setHideAiBattles(!G.hideAiBattlesOn()); };   // v31.33: was `const ab` — it shadowed the module-level builder `ab`, so pressing Escape threw "Assignment to constant variable" instead of clearing the builder
  $('#bSave').onclick = saveMenu; $('#bLoad').onclick = loadMenu; $('#setupLoad').onclick = loadMenu;
  $('#bNew').onclick = () => { if (!C.S || C.S && st().phase === 'finished' || window.confirm(leaveText())) toSetup(); };   // v30.5 (Q181): the same question as the back button
  $$('#playWhere .segb').forEach(b => b.onclick = () => setPlayWhere(b.dataset.where));
  $('#hostCopy').onclick = () => { const t = $('#hostLink').value; navigator.clipboard?.writeText(t).then(() => toast('Link copied'), () => { $('#hostLink').select(); }); };
  $('#joinGo').onclick = joinGame;
  // M14: a closed or reloaded tab says goodbye, so the other side knows at once (a host: guests start reconnecting and wait
  // for "Resume online game"; a guest: its seat shows as away). The host's autosave already has the room.
  window.addEventListener('pagehide', () => { if (!C.NET) return; try { if (C.NET.role === 'host') { autosave(); C.NET.room.close('HOST_LEFT'); } else C.NET.client.leave(); } catch { /* */ } });
  $('#joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') joinGame(); });
  try { $('#joinName').value = localStorage.getItem('imperator.online.name') || ''; } catch { /* */ }
  const toggleHide = () => { hidden = !hidden; SND.play('card_flip'); if (C.S) renderHand(mineNow()); };
  $('#bHide').onclick = toggleHide; $('#bHide2').onclick = toggleHide; $('#bReveal').onclick = toggleHide;
  $('#addSeat').onclick = () => setSeatCount(3);
  $('#delSeat').onclick = () => setSeatCount(2);
  $$('#pCount .segb').forEach(b => b.onclick = () => setSeatCount(+b.dataset.n));
  $('#spImg').src = mapImg();
  $$('#mapPick .segb').forEach(b => b.onclick = () => { mapPick = b.dataset.map; SND.play('button_click'); renderSetup(); });
  const ws = $('#winPickSel'); if (ws) ws.onchange = () => { winPick = +ws.value; SND.play('button_click'); renderSetup(); };   // v31.39: adjustable Prestige to win (8–20)
  const rq = $('#romaReqChk'); if (rq) rq.onchange = () => { romaReq = rq.checked; SND.play('button_click'); };   // v32.6 (12.o): "Requires Roma to be Conquered" — no re-render needed, the checkbox keeps its own state
  const an = $('#animSel'); if (an) an.onchange = () => { setAnimationsOn(an.value === '1'); if (an.value !== '1') ANIM.skip(); else BS.preload(); SND.play('button_click'); };   // v32.19: saved at once, like the sound switch; not part of any game or save
  const bq = $('#borrowChk'); if (bq) bq.onchange = () => { borrowAllowed = bq.checked; SND.play('button_click'); };   // v32.14 (19.c): "Allow borrowing troops from natives" — no re-render needed, the checkbox keeps its own state
  const oh = $('#optSecHead'); if (oh) oh.onclick = () => { const sec = $('#optSec'); const closed = sec.classList.toggle('closed'); oh.textContent = (closed ? '▸' : '▾') + ' Options'; oh.setAttribute('aria-expanded', String(!closed)); SND.play('button_click'); };   // v32.16: the Options section collapses to one slim row (expanded by default)
  $('#startMode').onchange = renderSetup;
  $('#seed').addEventListener('input', () => { if (rollOff) { resetRollOff(); renderSetup(); } });
  $('#seedDice').addEventListener('click', () => { SND.play('button_click'); $('#seed').value = freshSeed(); if (rollOff) resetRollOff(); renderSetup(); });   // v31.11: roll a fresh seed on demand   // Q110: a new seed means a new roll-off
  $('#startGame').onclick = startGame;
  const hw = $('#howToWin'); if (hw) hw.onclick = () => showHowToWin();
  const wn = $('#whatsNew'); if (wn) wn.onclick = () => showChangelog();
  $('#bWhatsNew').onclick = () => showChangelog();   // v31.38 (Update 1): the same changelog, in the top bar during gameplay
  const ex = $('#bExportLog'); if (ex) ex.onclick = () => exportFullLog();
  $('#resumeOnline').onclick = () => { const o = onlineSave(localStorage.getItem('imperator.autosave')); if (o) resumeOnline(o); };
  $('#resumeAuto').onclick = () => { try { loadFrom(JSON.parse(localStorage.getItem('imperator.autosave'))); } catch (e) { $('#setupErrors').textContent = 'The autosave could not be read: ' + e.message; } };
  $('#resumeTestAuto').onclick = () => { try { loadFrom(JSON.parse(localStorage.getItem('imperator.autosave.test'))); } catch (e) { $('#setupErrors').textContent = 'The test autosave could not be read: ' + e.message; } };
  $('#testModeBtn').onclick = openTestSetup;   // v31.33 Test Mode (local only)
  $('#bTestSetup').onclick = openTestPanel;
  $('#importFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; const text = await f.text(); e.target.value = ''; let o = text; try { o = JSON.parse(text); } catch { /* readSave says why */ } loadFrom(o); };
  $$('.tab').forEach(b => b.onclick = () => { if (tabsHidden) setTabsHidden(false); setTab(b.dataset.tab); });
  $('#tabsToggle').onclick = () => { SND.play('button_click'); setTabsHidden(!tabsHidden); };
  $('#bTables').onclick = () => { SND.play('button_click'); setTabsHidden(!tabsHidden); if (!tabsHidden) $('.tabs')?.scrollIntoView({ block: 'nearest' }); };
  applyTabsHidden();
  $$('.deck[data-deck]').forEach(d => d.onclick = () => { const k = d.dataset.key; const x = k && mineNow().find(y => G.descKey(y) === k); if (x) human(x); else { SND.play('error_denied'); toast(notDueText('draw from this deck')); } });
  $('#mapwrap').addEventListener('click', e => { if (!e.target.closest('.info') && !e.target.closest('.tok') && !e.target.closest('.maptools')) { selected = null; hideInfo(); if (C.S) renderMap(mineNow()); } });
  $('#chkLinks').onchange = e => $('#links').classList.toggle('on', e.target.checked);
  // v31.30 (Update 5): "Show Prov Numbers" — off by default, remembered in this browser (localStorage, like Hide AI battles).
  const cp = $('#chkProvNumbers'); if (cp) { cp.checked = G.showProvNumbersOn(); cp.onchange = e => { G.setShowProvNumbers(e.target.checked); if (C.S) renderMap(mineNow()); }; }
  $('#chkNames').onchange = () => C.S && renderMap(mineNow());
  document.addEventListener('visibilitychange', () => { if (hostHidden() && C.NET.inbox.length) { if (modalDone) closeModal(); if (bpDone) closeBattlePop(); } });   // v26.1
  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,select,textarea')) return;
    if (e.key === 'm' || e.key === 'M') SND.toggle();
    if (e.key === 'Escape' && !mustAck()) { closeModal(); if (ab) { ab = null; render(); } }
  });
}

// test / debugging hook: read-only views plus the AI's suggestion for the seat that must act (the UI test clicks what it suggests)
window.__imperator = {
  state: () => (C.S ? G.stateOf(C.S) : null), view: () => (C.S ? st() : null), busy: () => C.busy || C.autoRoll, viewer: () => C.viewer, legal: () => (C.S ? mineNow() : []),
  suggest: () => (C.S && C.NET?.role !== 'guest' ? G.aiMove(C.S) : null), play: a => { apply(a); return null; },   // M11: does not wait for the animations
  net: () => (C.NET ? { role: C.NET.role, code: C.NET.code, me: C.NET.me, pending: !!C.NET.pending, seats: C.NET.role === 'host' ? C.NET.room.lobby().seats : C.NET.client.lobby?.seats ?? [], queued: C.NET.role === 'host' ? C.NET.inbox.length : C.NET.q.length, status: C.NET.role === 'guest' ? C.NET.client.status : 'host', hostAway: C.NET.role === 'guest' ? C.NET.client.hostAway : false, ai: C.NET.role === 'guest' ? C.NET.client.ai : false, reconnects: C.NET.role === 'guest' ? C.NET.client.reconnects : 0, statuses: C.NET.statuses ?? [], token: C.NET.role === 'guest' ? C.NET.client.token : null,
    seq: C.NET.role === 'guest' ? C.NET.client.seq : C.S?.steps.length ?? null, shown: C.NET.shown ?? null, resyncs: C.NET.role === 'guest' ? C.NET.client.resyncs : C.NET.room.resyncs ?? 0, resynced: C.NET.resynced ?? 0 } : null),
  // M14 test hooks: a guest's link drops (as if the network went away); a host that stops pinging
  netDrop: () => { const c = C.NET?.role === 'guest' && C.NET.client; if (c) { try { c.transport.close(); } catch { /* */ } c.linkLost('LINK_LOST'); } }, netQuiet: on => { if (C.NET?.role === 'host') C.NET.quiet = !!on; },
  // v26.1 test hooks: the host loses its next k updates (a message that never arrives); a guest page fails to apply its next update
  netLose: k => { if (C.NET?.role !== 'host') return; const t = C.NET.room.transport; t._send ??= t.send; let left = k; t.send = (p, m) => { if (m?.t === 'update' && left > 0) { left--; return; } t._send(p, m); }; },
  netBreak: () => { if (C.NET?.role === 'guest') C.NET.throwOnce = true; }, keyOf: a => { const d = C.S && G.findDesc(mineNow(), a); return d ? G.descKey(d) : null; },
  sounds: () => SND.played.slice(-80), label: () => C.uiLabel,
  battleScreen: () => BS.stats(),   // v32.20 test hook: the alternate battle screen's numbers (rounds played, the component's troop counts vs the engine's)
};
boot().catch(e => { console.error(e); window.__imperatorBootError?.(e); });
