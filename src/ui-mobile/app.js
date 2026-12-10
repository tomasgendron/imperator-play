// M18 / v30 (Vidi 2026-10-27, PLAN-mobile.md): the phone page. It runs the same engine, rules data, AI and game loop as the desktop page
// (src/ui/core/controller.js: apply, the AI timing, the autosave) and the same helpers (src/ui/game/model.js: legal moves, hands, log,
// steps), so every button here is one of the engine's legal moves for this seat, exactly as on the desktop. Only the screen differs:
// portrait = players on top, the map in the middle, a thumb bar of actions at the bottom; landscape = players left, actions right.
// v30 plays on this phone (hot-seat and AI). v30.2: a phone JOINS online games (./guest.js, the desktop's guest wiring on src/net/*).
// v30.4: a phone HOSTS online games (./host.js, the desktop's host wiring on the same src/net/* and controller; wake lock and a
// background warning are the phone's own).
import { loadGameData, datasetFor } from '../ui/loadData.js';
import { resolveAsset } from '../ui/assets.js';
import { setupChoices, checkSetup, current } from '../ui/consoleModel.js';
import { topFrame, whoActs, saturnaliaActive, saturnaliaUntilPhrase, totalTroops, provincesOf as ownedBy, shipSegments, mapLinkSvg, roadNetwork, merchantBonusFor, shipCost, shipBuyProvinces, sellGold, aiDifficultyLabel } from '../engine/index.js';
import * as G from '../ui/game/model.js';
import { generalAdvice, adviceScrollHtml } from '../ui/game/advice.js';   // v32.31: "Advice from [General]" scroll on the player / General sheet
import { createSound } from '../ui/game/sound.js';
import { createController } from '../ui/core/controller.js';
import { createMapView } from './map.js';
import { createGuest, NAME_KEY, normCode, HOST_AWAY_MS, PEND_RETRY_MS, whyText } from './guest.js';
import { createHost, onlineSave, joinLink } from './host.js';
import * as Chat from '../net/chat.js';   // v31.27 (Update 2): the in-game player chat (Menu → 💬 Chat)
import { forgetSeat, parseJoin } from '../net/seats.js';
import { renderTestSetupPage, renderTweakPanel } from '../ui/game/testSetup.js';   // v31.33 Test Mode (shared renderer with the desktop)
const goldPrice = c => (c === 0 ? 'free' : `${c} Gold`);   // v32.30 (Q271/Q273): free Roads for Augustus, free Merchant ships for Pompey

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const attr = s => esc(s).replace(/'/g, '&#39;');
const UI_KEY = 'imperator.ui';

let data, assets, datasets, SND, MV;
const C = createController({
  data: () => data, render: () => render(), playEvents: (evs, before) => playEvents(evs, before), freezeControls: () => freezeControls(),
  applied: ({ fromAi }) => { if (!fromAi && ['ask', 'list', 'moves', 'cards', 'assassin', 'cardTargets', 'ally', 'drawcall'].includes(sheetKind)) closeSheet(true); },
  thinking: pid => $$('#players .pl').forEach(el => el.classList.toggle('thinking', el.dataset.pid === pid)),
  toast: m => toast(m), sound: id => SND.play(id), showGameOver: () => showGameOver(), displeasedAlert: f => displeasedAlert(f),
  guestSend: a => NETG.send(a), guestDrain: () => NETG.drain(), netPush: () => NETH.push(), hostDrain: () => NETH.drain(),   // v30.2 guest, v30.4 host
});
const { st, mineNow, human, schedule, autosave, makeSaveNow, spd, sleep } = C;
const inGame = () => !!C.S && document.body.dataset.screen === 'game';
const NETG = createGuest({
  C, data: () => data, setMap: (id, win) => setMap(id, win), st: () => st(), inGame, render: () => render(), schedule: () => schedule(), toast: m => toast(m), sound: id => SND.play(id),
  freezeControls: () => freezeControls(), playEvents: (evs, before) => playEvents(evs, before), enter: () => enterGame(true), banner: () => renderNetBar(),
  // v30.5: every Join answer is shown and scrolled into view (a landscape phone, the iOS keyboard open); off the Join tab: a toast
  say: (m, bad = false) => { joinMsg = { m, bad }; const e = $('#mJoinStatus');
    if (e) { e.textContent = m; e.classList.toggle('bad', bad); try { e.scrollIntoView({ block: 'nearest' }); } catch { /* */ } } else if (document.body.dataset.screen === 'setup' && m) toast(m); },
  // v30.5: the Join button is never disabled (a tap while connecting is answered "one moment"; a dead button looked like "Join does nothing")
  busyJoin: on => { joinBusy = on; const b = $('#mJoinGo'); if (b) b.classList.toggle('busy', on); },
  lobby: m => { joinLobby = m; const e = $('#mLobby'); if (e) e.innerHTML = lobbyHtml(m); },
  // v30.5.1: "Which player are you?" (several free seats in a game in progress); null: gone
  retry: fn => { joinPick = fn ? { retry: fn } : null; const e = $('#mPick'); if (e) { e.innerHTML = pickHtml(); bindPick(); } },   // v30.5.1: no game state arrived
  pick: (seats, choose) => { joinPick = seats ? { seats, choose } : null; const e = $('#mPick'); if (e) { e.innerHTML = pickHtml(); bindPick(); } },
  lost: msg => { SND.play('error_denied'); openSheet('netlost', `<div class="sh-head"><h2>Disconnected</h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div><div class="sh-body" id="netLostBox"><p>${esc(msg)}</p></div><div class="sh-foot"><button class="btn gold wide" data-close>OK</button><button class="btn wide" id="nlLeave">Back to the start</button></div>`); $('#nlLeave').onclick = () => { closeSheet(true); toStart(); }; },
  onChat: m => addChat(m),   // v31.27 (Update 2): a chat line relayed by the host (including our own)
  onChatLog: list => { chatLog.clear(); for (const m of list) chatLog.add(m); chatRendered = -1; try { if (C.S && st()) renderChatList(); } catch { /* no view yet: shown when the game opens */ } },   // v32.1 (Q240): the chat so far, on a rejoin
});
const isGuest = () => C.NET?.role === 'guest';
const isHost = () => C.NET?.role === 'host';
// v30.4: the host side (./host.js): the room, the guests' moves, the wake lock and the background warning
addEventListener('online', () => { try { C.NET?.transport?.nudge?.(); } catch { /* */ } });
addEventListener('pageshow', () => { try { C.NET?.transport?.nudge?.(); } catch { /* */ } });
const NETH = createHost({
  C, data: () => data, st: () => st(), full: () => C.full(), current, inGame, render: () => render(), autosave: () => autosave(), schedule: () => schedule(),
  toast: m => toast(m), closePops: () => { if (popDone) closePop(); }, popupWaiting: () => !!popDone,
  lobby: () => { if (playWhere === 'host' && document.body.dataset.screen === 'setup') renderHostBox(); },
  cancelled: () => playWhere !== 'host' || document.body.dataset.screen !== 'setup',
  claimed: i => { const nm = C.full().players[i]?.name ?? 'a seat'; toast(`A player joined with the room code and plays ${nm}`); render(); },
  joinAsk: (room, req) => {
    const tag = s => s.yours ? 'their seat' : s.ai ? 'AI' : s.open ? 'open' : 'away';
    openSheet('joinask', `<div class="sh-head"><h2>${esc(req.name)} wants to join<small>Assign a seat, or decline</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
      <div class="sh-body"><div class="opts">${req.seats.map(s => `<button type="button" class="btn${s.i === req.suggested ? ' gold' : ''}" data-seat="${s.i}">${esc(s.name)} <span class="small">(${tag(s)})</span></button>`).join('') || '<p class="note">No seat can be given.</p>'}</div></div>
      <div class="sh-foot"><button class="btn wide" id="mJoinDecline" type="button">Decline</button></div>`);
    $$('#sheet [data-seat]').forEach(b => b.onclick = () => { if (room.assign(req.peer, +b.dataset.seat)) closeSheet(true); });
    const d = $('#mJoinDecline'); if (d) d.onclick = () => { room.decline(req.peer); closeSheet(true); };
  },
  joinGone: () => { if (document.body.dataset.sheet === 'joinask') closeSheet(true); },
  away: ms => hostBack(ms), wake: () => { if (inGame()) renderNetBar(); else { const e = $('#hWake'); if (e) e.innerHTML = wakeText(); } },
  onChat: m => addChat(m),   // v31.27 (Update 2): a guest's chat line arrived (host.js relays it on)
});
/** The seat this screen shows: online, always this phone's own seat (a guest gets only its view; a host plays only its own seat);
 *  else the hot-seat viewer. */
const meNow = s => (C.NET?.me ? C.NET.me : G.viewerFor(s, C.viewer));
const img = (id, o = {}) => { const r = resolveAsset(assets, id, o); return r.path ?? r.fallback ?? r.placeholder; };
const prov = id => data.provincesById[id]?.name ?? id;
const pn = id => G.nameOf(st(), id);
function applyHideAiBattles() {
  const on = G.hideAiBattlesOn(); const b = $('#bAiBattles'); if (!b) return;
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
  b.textContent = on ? 'AI hidden' : 'AI battles';
  b.title = on ? 'AI versus AI and AI versus natives skip the battle screen. Tap to show them. A battle you are in always shows.' : 'Skip the battle screen when no human is fighting. A battle you are in always shows.';
}
function setHideAiBattles(on) {
  G.setHideAiBattles(on); applyHideAiBattles();
  if (!C.S) return;
  const b = st().battle;
  if (on && b && G.skipBattleUi(st(), b.att.player, b.def.player) && popKind === 'battle') { closePop(); bv = null; }
  render();
}
const col = id => G.colorClass(st(), id);   // 'p1' | 'p2' | 'p3' | 'none'
const cvar = id => (col(id) === 'none' ? 'var(--native)' : `var(--${col(id)})`);
/** v30.3 (a slow phone): write a part of the screen only when its HTML changed; returns true when it was written (re-wire then). */
const htmlCache = new WeakMap();
function setHTML(el, html) { if (!el) return false; if (htmlCache.get(el) === html) return false; el.innerHTML = html; htmlCache.set(el, html); return true; }
const perf = { renders: 0, ms: [] };
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }

// ------------------------------------------------------------------ v30.1: the shared "who may act" (G.seatActsGate, the desktop General popup's gate)
// Every sheet button goes through act(): it asks the gate for the seat whose move it is and plays the engine's own descriptor for it,
// re-found in the current legal list, so a stale sheet, another seat's screen or a busy animation can never send a move.
const gateWho = s => (s.phase === 'turn' || s.phase === 'setup' ? whoActs(s) : null);
function gateFor(pid) {
  const s = st(); const who = gateWho(s); const g = G.seatActsGate(s, pid, mineNow(), { who, busy: C.busy });
  if (!g.live && isGuest() && pid === C.NET.me && who === pid) { const w = NETG.notDue(); if (w) return { ...g, why: w }; }   // v30.2
  return g;
}
function act(d) {
  if (!d || !C.S) return false;
  const pid = d.playerId ?? d.action?.playerId ?? whoActs(st()); const g = gateFor(pid);
  if (!g.live) { SND.play('error_denied'); toast(guestWhy(pid) ?? g.why); return false; }
  const want = d.range ? G.withValue(d, d._v ?? d.range.max) : d.action;
  const cur = G.findDesc(g.legal, want);
  if (!cur) { SND.play('error_denied'); toast('That move is no longer possible.'); render(); return false; }
  human(cur.range ? { ...cur, _v: want[cur.range.field] } : cur); return true;
}
const gateNote = g => (g.live ? '' : `<div class="gatebar" data-gate="off">🔒 ${esc(g.why)}</div>`);
/** v30.2 (the desktop's notDueText): why this guest's own move cannot be made now; a screen that says it is our move with none sent
 *  by the host is behind the host and asks for the whole view. */
function guestWhy(pid) {
  if (!isGuest() || pid !== C.NET.me) return null;
  const w = NETG.notDue(); if (w) return w;
  if (C.S && whoActs(st()) === C.NET.me && !mineNow().length && C.NET.client.resync('CLICK')) return 'Checking with the host: your screen was behind. One moment…';
  return null;
}

// ------------------------------------------------------------------ the view switch (Q3): localStorage['imperator.ui'], see src/ui/detect.js
function goView(v) {
  try { if (v === 'auto') localStorage.removeItem(UI_KEY); else localStorage.setItem(UI_KEY, v); } catch { /* private mode */ }
  const keep = location.search.replace(/^\?/, '').split('&').filter(x => x && !/^ui=/.test(x)).join('&');
  location.href = (v === 'mobile' ? 'mobile.html' : 'index.html') + '?ui=' + v + (keep ? '&' + keep : '') + location.hash;
}
const viewLinks = () => `<a class="viewswitch" id="mDesktop" href="#">🖥 Use desktop view</a>${window.__imperatorUI?.forced ? '<a class="viewswitch" id="mAuto" href="#" style="padding-top:0">↺ Automatic view (phone → mobile)</a>' : ''}`;
function wireViewLinks(root = document) {
  const d = $('#mDesktop', root); if (d) d.onclick = e => { e.preventDefault(); goView('desktop'); };
  const a = $('#mAuto', root); if (a) a.onclick = e => { e.preventDefault(); goView('auto'); };
}

// ------------------------------------------------------------------ boot
async function boot() {
  try { ({ data, assets, datasets } = await loadGameData()); } catch (e) { document.body.innerHTML = `<pre style="padding:20px;color:#f0a35e;white-space:pre-wrap">Imperator could not load its data:\n${esc(e.message)}</pre>`; return; }
  SND = createSound(assets);
  try { const b = await (await fetch('BUILD.json', { cache: 'no-store' })).json(); C.uiLabel = b.uiLabel ?? `v30 · ${b.stamp}`; } catch { C.uiLabel = 'v30 · (no BUILD.json)'; }
  document.documentElement.style.setProperty('--title', `url("${new URL(img('ui.title'), location.href).href}")`);
  $('#mapImg').src = mapImgM(); $('#minimap').style.backgroundImage = `url("${mapImgM()}")`; document.body.dataset.map = data.mapId;
  $('#dieImg').src = img('dice.d10');
  const sp = data.map.map.tokenSpace;
  MV = createMapView({ wrap: $('#mapwrap'), inner: $('#mapinner'), mini: $('#minimap'), frame: $('#mmv'), aspect: sp.h / sp.w, onZoom: W => spreadTokens(W) });
  $('#mapwrap').addEventListener('click', mapTap);
  $('#mapwrap').addEventListener('pointerup', e => { lastUp = { x: e.clientX, y: e.clientY, t: e.timeStamp }; }, true);
  $('#zIn').onclick = () => MV.zoomBy(1.35); $('#zOut').onclick = () => MV.zoomBy(1 / 1.35); $('#zFit').onclick = () => MV.fit();
  addEventListener('resize', () => requestAnimationFrame(() => MV.refit()));
  $('#scrim').onclick = () => { if (!sheetSticky) closeSheet(); };
  $('#bLog').onclick = () => openLog();
  $('#bMenu').onclick = () => openMenu();
  applyHideAiBattles();
  const ab = $('#bAiBattles'); if (ab) ab.onclick = () => { SND.play('button_click'); setHideAiBattles(!G.hideAiBattlesOn()); };
  const tb = $('#bTestSetup'); if (tb) tb.onclick = () => openTestPanel();   // v31.33 Test Mode: the in-game tweak panel
  $('#dieChip').onclick = () => openLog();
  $('#importFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) loadFrom(await f.text(), $('#svErr')); };
  const q = new URLSearchParams(location.search);
  if (q.get('join')) { playWhere = 'join'; joinCode = normCode(q.get('join')); }
  joinWas = normCode(q.get('was') || '');   // M14: the host resumed under a new code (the old one was taken)
  joinClaim = normCode(q.get('claim') || '') || null;   // v30.5 links' ?claim= (ignored since v30.5.1: one room code)
  addEventListener('pagehide', e => { try { if (isHost()) { if (C.S) autosave(); if (!e.persisted) NETH.leave(); } else C.NET?.client?.leave(); } catch { /* */ } });   // as the desktop: the host frees the link at once
  wireGuard();
  renderStart();
  document.body.dataset.ready = '1';
}

// ------------------------------------------------------------------ v31.2: the map (21.a), as on the desktop: Small Map 1 or Large Map 2 (20
// provinces, its own art; tokens on its printed dots). Q5: Large Map 2 is the default for 3 players, Small Map 1 for 2; Q11: a map the
// player chose is kept when the player count changes. A save, a resumed game or a guest's game plays on its own map.
const mapImgM = () => img(data.mapId && data.mapId !== 'small1' ? 'map.' + data.mapId : 'map');
let mapPick = null;   // the start screen's manual choice; null = the default for the player count
const autoMap = n => (n === 3 ? 'large1' : 'small1');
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
const elapsedKey = () => `imperator.elapsed.${st()?.seed ?? seed}`;
const elapsedRec = () => { try { return JSON.parse(localStorage.getItem(elapsedKey()) ?? 'null'); } catch { return null; } };
function elapsedStart() { const rec = elapsedRec() ?? { accum: 0, since: null }; if (!rec.since) { rec.since = Date.now(); try { localStorage.setItem(elapsedKey(), JSON.stringify(rec)); } catch { /* */ } } }
function elapsedStop() { const rec = elapsedRec(); if (rec?.since) { rec.accum += Date.now() - rec.since; rec.since = null; try { localStorage.setItem(elapsedKey(), JSON.stringify(rec)); } catch { /* */ } } }
function elapsedMinutes() { const rec = elapsedRec(); if (!rec) return 0; return Math.floor(((rec.accum ?? 0) + (rec.since ? Date.now() - rec.since : 0)) / 60000); }
let elapsedTimer = null;
/** The header line, shared by render() and the 30-second elapsed tick (which must not re-render the whole screen and disturb open sheets). */
const topInfoText = s => {   // v32.43 (#45): while another player's bribe-reinforce frame sits on top of my bribe-survivors frame, say so here — the ask sheet is closed and the wait would otherwise be silent
  const waiter = G.bribeWaitFor(s, meNow(s));
  return `${s.phase === 'setup' ? 'Setup' : s.phase === 'finished' ? 'Game over' : `Turn ${s.turn.number}`}${s.phase === 'turn' || s.phase === 'finished' ? ` · ${elapsedMinutes()} min` : ''} · ${isHost() ? '🌐 ' + C.NET.code : C.uiLabel.split(' · ')[0]}${C.S.test ? ` · 🧪 TEST · seed ${C.S.seed.split('#')[0]}` : ''}${waiter ? ` · Waiting for ${pn(waiter)} to reinforce…` : ''}`;
};   // v31.33: a test game is never confused with a real one; v32.6: elapsed game time in minutes
function elapsedTick() { const t = $('#topInfo'); if (!t || !C.S) return; const s = st(); if (s) t.textContent = topInfoText(s); }
/** Plays/draws on dataset `d`. Returns true when the dataset changed. */
function setData(d) {
  if (!d || data === d) return false;
  data = d; const u = mapImgM(); $('#mapImg').src = u; $('#minimap').style.backgroundImage = `url("${u}")`;
  document.body.dataset.map = data.mapId; nudge = {}; htmlCache.delete($('#tokens')); if ($('#tokens')) $('#tokens').innerHTML = '';
  if (MV?.V?.W) spreadTokens(MV.V.W);
  return true;
}
/** Plays/draws on map `id`. `win` is the v31.39 win target (8–20; null = the map default). Returns true when the map changed. */
function setMap(id, win) {
  return setData(datasetFor(id, win));
}
const fixedStartsNow = () => data.rules.fixedStarts?.[String(seats.length)] ?? null;
function mapGrpHtml() {
  const fx = fixedStartsNow();
  return `<div class="grp" id="mapGrp"><h3>Map</h3><div class="seg" id="mapSeg" role="group" aria-label="Map">${Object.values(datasets ?? {}).map(d => `<button data-map="${d.mapId}" class="${data.mapId === d.mapId ? 'on' : ''}" aria-pressed="${data.mapId === d.mapId}">${esc(d.mapName)} <small>· ${d.provinces.length} provinces · ${d.rules.winPrestige}⭐</small></button>`).join('')}</div>
    <p class="note" id="mapNote" style="margin:6px 2px 0">${mapPick ? 'Your choice' : `Default for ${seats.length} players`} · win with ${winTarget()} Prestige${fx ? ` · <span id="fixedNote">${seats.length} players on ${esc(data.mapName)}: the starts are ${fx.map(id => esc(data.provincesById[id]?.name ?? id)).join(', ')}; after the roll-off the highest roller picks first (21.f)</span>` : ''}</p></div>`;
}
/** v31.39: the Prestige-to-win picker (8–20) on the start screen; v32.16: the three options live in their own collapsible section, expanded by default. */
function winGrpHtml() {
  const opts = Array.from({ length: 13 }, (_, k) => k + 8).map(n => `<option value="${n}" ${winTarget() === n ? 'selected' : ''}>${n}</option>`).join('');
  return `<div class="grp" id="winGrp"><button class="adv" id="mWinToggle" aria-expanded="${winOpen}">Options <span>${winOpen ? '▾' : '▸'}</span></button>
    ${winOpen ? `<label class="fld">First to <select id="mWin" aria-label="Prestige needed to win">${opts}</select> Prestige wins</label>
    <label class="fld" title="Hard mode: nobody can win without conquering Roma first (12.o)"><input type="checkbox" id="mRomaReq" ${romaReq ? 'checked' : ''}> Requires Roma to be Conquered</label>
    <label class="fld" title="Borrowing native troops in battle (19.c): off by default — battles are simpler with no borrowing to decide"><input type="checkbox" id="mBorrowChk" ${borrowAllowed ? 'checked' : ''}> Allow borrowing troops from natives</label>
    <p class="note" style="margin:6px 2px 0">Applies to everyone in the game — human, AI and online seats.${winPick === null ? ` Default for this map is ${mapDefaultWin(data.mapId)}.` : ' Your pick is kept when you change maps.'}</p>` : ''}</div>`;
}

// ------------------------------------------------------------------ start screen (This phone / Host / Join, players, starts, decks, advanced)
const SEAT_NAMES = ['Vidi', 'Marcus (AI)', 'Livia (AI)'];
let seats = [{ name: 'Vidi', controller: 'human', general: 'random' }, { name: 'Marcus (AI)', controller: 'ai', difficulty: 'normal', general: 'random' }];
let startMode = 'random', playWhere = 'local', advOpen = false, winOpen = true;   // v32.16: the Options section starts expanded
let seed = 'g' + Math.floor(Math.random() * 1e6);
/** v31.11: a fresh random seed for a new game ('g' + a number up to 6 digits, as before). crypto.getRandomValues when available,
 * Math.random as the fallback — the seed is UI input only, the engine stays seeded and deterministic. */
const freshSeed = () => {
  try { const a = new Uint32Array(1); crypto.getRandomValues(a); return 'g' + (a[0] % 1000000); }
  catch { return 'g' + Math.floor(Math.random() * 1e6); }
};
const engineSeats = () => seats.map((x, i) => (x.controller === 'remote' ? { name: NETH.remoteName(i) || `Guest ${i + 1}`, controller: 'human', general: x.general } : { name: x.name.trim(), controller: x.controller, difficulty: x.controller === 'ai' ? (x.difficulty ?? 'normal') : undefined, general: x.general }));
/** v30.4: the host's seats -> the room (lobby only): this phone's seat is 'local', the Online seats 'remote', the rest 'ai'. */
const syncRoom = () => NETH.configure(seats.map((x, i) => ({ kind: x.controller === 'remote' ? 'remote' : x.controller === 'ai' ? 'ai' : 'local', name: x.name.trim() || `Player ${i + 1}` })));
/** v30.4: the Host tab's seats: seat 1 is this phone (the host), every other seat is Online or AI (at least one Online). */
let localCtl = null;   // the hot-seat controllers before the Host tab, given back when the host leaves it (an AI seat stays AI)
function hostSeats(on) {
  if (on) { if (!localCtl) localCtl = seats.map(x => x.controller); seats[0].controller = 'human'; seats.forEach((x, i) => { if (i && x.controller === 'human') x.controller = 'remote'; }); if (!seats.some(x => x.controller === 'remote')) seats[1].controller = 'remote'; }
  else { seats.forEach((x, i) => { if (x.controller === 'remote') x.controller = localCtl?.[i] && localCtl[i] !== 'remote' ? localCtl[i] : 'human'; }); if (localCtl?.[0] && seats[0]) seats[0].controller = localCtl[0]; localCtl = null; }
}
const autosaveText = () => { try { return localStorage.getItem('imperator.autosave'); } catch { return null; } };
const testAutosaveText = () => { try { return localStorage.getItem('imperator.autosave.test'); } catch { return null; } };   // v31.33: a test autosave never touches the real one
function renderStart() {
  document.body.dataset.screen = 'setup'; $('#app').hidden = true; const el = $('#start'); el.hidden = false; closeSheet(true);
  if (playWhere !== 'join') setMap(mapWanted());   // v31.2
  const fxs = fixedStartsNow(); if (fxs && startMode !== 'random') startMode = 'random';   // 21.f: fixed starts, picked in the game after the roll-off
  const gen = x => (x.general === 'random' ? null : data.generalsById[x.general]);
  const seatRow = (x, i) => { const g = gen(x);
    return `<div class="seat" data-seat="${i}" style="--c:var(--p${i + 1})"><button class="gc${g ? '' : ' rnd'}" data-gen="${i}" ${g ? `style="background-image:url('${attr(img('general.' + g.id))}')"` : ''} aria-label="Choose seat ${i + 1}'s general">${g ? '' : '?'}</button>
      <div class="t">${x.controller === 'remote' ? `<span class="rname" data-rname="${i}">${remoteLabel(i)}</span>` : `<input name="name${i}" value="${attr(x.name)}" aria-label="Seat ${i + 1} name" autocomplete="off">`}<button type="button" class="gpick" data-gen="${i}">${g ? `${esc(g.name)} · ${esc(G.generalCaption(data, g.id))}` : 'Random free general'} ▾</button></div>
      ${playWhere === 'host' && i === 0 ? '<span class="ctl you" data-ctl-you="0">📱 You (host)</span>' : `<button class="ctl" data-ctl="${i}" aria-label="Seat ${i + 1}: played by">${x.controller === 'ai' ? '🤖 AI' : x.controller === 'remote' ? '🌐 Online' : '👤 Human'} ▾</button>`}
      ${x.controller === 'ai' ? `<button type="button" class="difbtn" data-difbtn="${i}" aria-label="Seat ${i + 1} AI difficulty" title="Easy holds back against humans. Normal is the usual AI. Hard hunts the leader, holds key cards, and keeps garrisons.">${aiDifficultyLabel(x.difficulty)} ▾</button>` : ''}</div>`; };
  const online = playWhere === 'join';   // v30.4: the Host tab has the seats and the starts (the host chooses them)
  const r = checkSetup(data, engineSeats(), startMode); const errs = r.ok ? '' : r.errors.map(e => (e.seat !== null ? `Seat ${e.seat + 1}: ` : '') + e.message).join('\n');
  const auto = autosaveText(); let autoInfo = '';
  try { const o = auto && JSON.parse(auto); if (o?.snapshot) autoInfo = ` (turn ${o.snapshot.turn?.number ?? 0})`; } catch { /* */ }
  const testAuto = testAutosaveText(); let testAutoInfo = '';   // v31.33: a test autosave is resumed from its own button, never Resume
  try { const o = testAuto && JSON.parse(testAuto); if (o?.snapshot) testAutoInfo = ` (turn ${o.snapshot.turn?.number ?? 0}, seed ${String(o.seed ?? '').split('#')[0]})`; } catch { /* keep the label */ }
  el.innerHTML = `<div class="hero"><span class="ver" id="mVer">${esc(C.uiLabel.split(' · ')[0])} · mobile</span><h1>IMPERATOR</h1><p>2 or 3 players · win with ${winTarget()} Prestige</p></div>
  <div class="form">
    <div class="seg" role="group" aria-label="Where the players are">${[['local', '📱 This phone'], ['host', '🌐 Host'], ['join', '🔗 Join']].map(([k, t]) => `<button data-where="${k}" class="${playWhere === k ? 'on' : ''}" aria-pressed="${playWhere === k}">${t}</button>`).join('')}</div>
    ${playWhere === 'host' ? `<div class="grp" id="hostBox">${hostBoxHtml()}</div>` : ''}
    ${playWhere === 'join' ? joinBoxHtml() : ''}
    ${online ? '' : `<div class="grp" id="seatsGrp"><h3>Players <span class="seg" style="padding:2px;border-radius:11px">${[2, 3].map(n => `<button data-n="${n}" class="${seats.length === n ? 'on' : ''}" style="min-width:52px" aria-pressed="${seats.length === n}">${n}</button>`).join('')}</span></h3>
      ${seats.map(seatRow).join('')}</div>
    ${mapGrpHtml()}
    ${winGrpHtml()}
    <div class="grp"><h3>Start provinces</h3><div class="seg" id="startSeg">${[['random', fxs ? '🎲 Roll-off, then pick' : '🎲 Random'], ['selected', '🗺 Pick in the game']].map(([k, t]) => `<button data-mode="${k}" class="${startMode === k ? 'on' : ''}" aria-pressed="${startMode === k}" ${fxs && k === 'selected' ? 'disabled' : ''}>${t}</button>`).join('')}</div>
      ${startMode === 'selected' ? `<p class="note" style="margin:6px 2px 0">The game starts with a roll-off for turn order; then each player picks a start on the map, the last to move first.${seats.length === 2 && data.rules.twoPlayerSides ? ' With 2 players, the first to pick chooses West or East (4.g).' : ''}</p>` : ''}</div>`}
    <div class="grp"><h3>The decks</h3><div class="decks">${G.deckCatalog(data).map(d => `<button data-deck="${d.key}" style="background-image:url('${attr(img('deck.' + d.key))}')" aria-label="${attr(d.title)}: see every card"></button>`).join('')}<span>Tap a deck to see every card in it.</span></div></div>
    ${playWhere === 'join' ? '' : `<div class="grp" style="padding:0 9px"><button class="adv" id="mAdv" aria-expanded="${advOpen}">Advanced: seed, AI speed, sound <span>${advOpen ? '▾' : '▸'}</span></button>
      ${advOpen ? `<div style="padding:0 2px 10px"><label class="fld">Seed (the same seed and setup give the same game)<input type="text" id="mSeed" value="${attr(seed)}" autocomplete="off"> <button type="button" class="btn sm" id="mSeedDice" title="Roll a fresh random seed">🎲</button></label>
        <label class="fld">AI and animation speed<select id="mSpeed">${[['1.6', 'slow'], ['1', 'normal'], ['0.35', 'fast'], ['0.05', 'instant']].map(([v, t]) => `<option value="${v}" ${String(C.speed) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <div class="seg" style="margin-top:8px"><button id="mSound" class="${SND.isOn() ? 'on' : ''}" aria-pressed="${SND.isOn()}">${SND.isOn() ? '🔊 Sound on' : '🔇 Sound off'}</button></div></div>` : ''}</div>`}
    <div class="serr" id="mErr">${esc(errs)}</div>
    ${viewLinks()}
  </div>
  <div class="sfoot">${playWhere === 'join' ? `<button class="btn gold big${joinBusy ? ' busy' : ''}" id="mJoinGo">Join ▶</button>` : `<button class="btn gold big" id="mStart" ${r.ok && !online && (playWhere !== 'host' || NETH.readiness(seats).ok) ? '' : 'disabled'}>Start game ▶</button><button class="btn big" id="mTestMode" ${playWhere === 'local' ? '' : 'hidden'} title="Set up a test game: the AI plays all seats until your condition is met, then you take over one seat and tweak the board">🧪 Test Mode</button>`}${testAuto && playWhere !== 'join' ? `<button class="btn wide" id="mResumeTest">🧪 Resume test autosave${esc(testAutoInfo)}</button>` : ''}<div class="row"><button class="btn wide" id="mHow">How to Win</button><button class="btn wide" id="mWhatsNew">What's New</button><button class="btn wide" id="mResume" ${auto ? '' : 'disabled'}>${onlineSave(auto) ? '🌐 Resume online' : '↺ Resume'}${esc(autoInfo)}</button><button class="btn wide" id="mLoad">📂 Load…</button></div></div>`;
  $$('[data-where]', el).forEach(b => b.onclick = () => { if (b.dataset.where === playWhere) return; if (playWhere === 'join') { NETG.leave(); joinBusy = false; joinLobby = null; joinMsg = null; }
    if (playWhere === 'host') { NETH.leave(); hostErr = null; hostSeats(false); }
    playWhere = b.dataset.where; if (playWhere === 'host') { hostSeats(true); hostOpen(); } SND.play('button_click'); renderStart(); });
  $$('[data-n]', el).forEach(b => b.onclick = () => { const n = +b.dataset.n; while (seats.length < n) seats.push({ name: SEAT_NAMES[seats.length], controller: 'ai', difficulty: 'normal', general: 'random' }); seats.length = n; if (playWhere === 'host') { hostSeats(true); syncRoom(); } renderStart(); });
  $$('[data-ctl]', el).forEach(b => b.onclick = () => { const i = +b.dataset.ctl; const x = seats[i];
    if (playWhere === 'host') { const next = x.controller === 'remote' ? 'ai' : 'remote'; if (next === 'ai' && seats.filter(y => y.controller === 'remote').length < 2) { SND.play('error_denied'); toast('An online game needs at least one Online seat.'); return; } x.controller = next; if (next === 'ai' && !x.difficulty) x.difficulty = 'normal'; syncRoom(); }
    else { x.controller = x.controller === 'ai' ? 'human' : 'ai'; if (x.controller === 'ai' && !x.difficulty) x.difficulty = 'normal'; }   // v31.12: a seat turned AI gets a difficulty
    SND.play('button_click'); renderStart(); });
  $$('[data-difbtn]', el).forEach(b => b.onclick = () => openDifficultyPick(+b.dataset.difbtn));   // v31.24: the skill choice is a button that pops up the choices (the inline dropdown clipped on phones)
  $$('input[name^=name]', el).forEach(inp => inp.oninput = () => { seats[+inp.name.slice(4)].name = inp.value; const rr = checkSetup(data, engineSeats(), startMode); $('#mErr').textContent = rr.ok ? '' : rr.errors.map(e => (e.seat !== null ? `Seat ${e.seat + 1}: ` : '') + e.message).join('\n'); if ($('#mStart')) $('#mStart').disabled = !rr.ok || playWhere === 'join' || (playWhere === 'host' && !NETH.readiness(seats).ok); if (playWhere === 'host') syncRoom(); });
  $$('[data-gen]', el).forEach(b => b.onclick = () => openGeneralPick(+b.dataset.gen));
  $$('[data-mode]', el).forEach(b => b.onclick = () => { startMode = b.dataset.mode; renderStart(); });
  $$('[data-map]', el).forEach(b => b.onclick = () => { if (b.dataset.map === data.mapId) return; mapPick = b.dataset.map; SND.play('button_click'); renderStart(); });
  const mw = $('#mWin'); if (mw) mw.onchange = () => { winPick = +mw.value; SND.play('button_click'); renderStart(); };   // v31.39: adjustable Prestige to win (8–20)
  const mq = $('#mRomaReq'); if (mq) mq.onchange = () => { romaReq = mq.checked; SND.play('button_click'); };   // v32.6 (12.o): "Requires Roma to be Conquered" — no re-render needed, the checkbox keeps its own state
  const mb = $('#mBorrowChk'); if (mb) mb.onchange = () => { borrowAllowed = mb.checked; SND.play('button_click'); };   // v32.14 (19.c): "Allow borrowing troops from natives" — no re-render needed, the checkbox keeps its own state
  $$('[data-deck]', el).forEach(b => b.onclick = () => openDeck(b.dataset.deck));
  if ($('#mAdv')) $('#mAdv').onclick = () => { advOpen = !advOpen; renderStart(); };
  if ($('#mWinToggle')) $('#mWinToggle').onclick = () => { winOpen = !winOpen; renderStart(); };   // v32.16: the Options section collapses to one slim row (expanded by default)
  const sd = $('#mSeed'); if (sd) sd.oninput = () => { seed = sd.value; };
  const sdb = $('#mSeedDice'); if (sdb) sdb.onclick = () => { seed = freshSeed(); SND.play('button_click'); renderStart(); };   // v31.11: roll a fresh seed on demand
  const spx = $('#mSpeed'); if (spx) spx.onchange = () => { C.speed = Number(spx.value) || 1; try { localStorage.setItem('imperator.speed', String(C.speed)); } catch { /* */ } };
  const so = $('#mSound'); if (so) so.onclick = () => { SND.toggle(); renderStart(); };
  if ($('#mStart')) $('#mStart').onclick = startGame;
  const tm = $('#mTestMode'); if (tm) tm.onclick = openTestSetup;   // v31.33 Test Mode (local only)
  const rt = $('#mResumeTest'); if (rt) rt.onclick = () => { const t = testAutosaveText(); if (t) loadFrom(t); };   // v31.33: resume the test autosave
  if ($('#mHow')) $('#mHow').onclick = () => showHowToWin();
  if ($('#mWhatsNew')) $('#mWhatsNew').onclick = () => showChangelog();   // v31.24 (Update 1): player-facing changelog
  if (playWhere === 'join') wireJoin(el);
  if (playWhere === 'host') wireHostBox(el);
  $('#mResume').onclick = () => { const t = autosaveText(); if (t) loadFrom(t); };
  $('#mLoad').onclick = () => openSaves('load');
  wireViewLinks(el);
}
// v30.4: Host (the desktop's Host on this phone): the room opens when the tab is chosen; the code and the link go to the guests (a
// desktop or a phone: the link opens index.html, which sends a phone on to mobile.html); each Online seat waits for its guest, and
// Start game is enabled when every Online seat has one. The host chooses the generals and the start mode, as on the desktop.
let hostErr = null, hostBusy = false;
function hostOpen() {
  if (C.NET || hostBusy) return; hostBusy = true; hostErr = null;
  NETH.open().then(n => { hostBusy = false; if (n) syncRoom(); renderHostBox(); })
    .catch(e => { hostBusy = false; hostErr = e.message ?? String(e); renderHostBox(); });
}
const remoteLabel = i => { const r = isHost() ? C.NET.room.seats[i] : null; const nm = NETH.remoteName(i);
  return r?.token ? `${esc(nm || `Guest ${i + 1}`)} <small class="${r.connected ? 'ok' : 'bad'}">${r.connected ? '● online' : '○ away'}</small>` : `<span class="muted">waiting for a player…</span>`; };
function wakeText() {
  const w = NETH.wake();
  return w === 'on' ? '🔆 The screen stays on while you host.' : w === 'unsupported' ? '⚠ This browser cannot keep the screen on: turn Auto-Lock off (or keep tapping) while you host.'
    : w === 'denied' ? '⚠ The screen could not be kept on (low battery mode?): keep it awake while you host.' : '';
}
function hostBoxHtml() {
  const n = isHost() ? C.NET : null; const rd = NETH.readiness(seats);
  const stat = hostErr ? `<div class="jstat bad" id="hStat" role="alert">Could not open a room: ${esc(hostErr)} <button class="btn sm" id="hRetry">Try again</button></div>`
    : !n ? '<div class="jstat" id="hStat" role="status"><span class="spin">⟳</span> Opening a room…</div>'
    : `<div class="jstat${rd.ok ? ' ok' : ''}" id="hStat" role="status">${esc(rd.why)}</div>`;
  return `<h3>Host an online game</h3>
    ${n ? `<div class="hcode"><span>Room code</span><b id="hCode">${esc(n.code)}</b></div>
    <label class="fld">Join link<input type="text" id="hLink" value="${attr(joinLink(n.code))}" readonly aria-label="Join link"></label>
    <div class="row hbtns"><button class="btn" id="hCopy">📋 Copy link</button>${navigator.share ? '<button class="btn" id="hShare">📤 Share…</button>' : ''}</div>` : ''}
    ${stat}
    <p class="note hwarn" id="hWarn">📱 This phone runs the game for everyone. Keep Imperator open with the screen on until the game ends: switching apps or locking the screen pauses the game and drops the guests (they come back by themselves when you return).</p>
    <div class="note" id="hWake">${wakeText()}</div>`;
}
function renderHostBox() {
  const b = $('#hostBox'); if (!b) return;
  b.innerHTML = hostBoxHtml(); wireHostBox($('#start'));
  $$('[data-rname]').forEach(e => { e.innerHTML = remoteLabel(+e.dataset.rname); });
  const r = checkSetup(data, engineSeats(), startMode); const st0 = $('#mStart'); if (st0) st0.disabled = !r.ok || !NETH.readiness(seats).ok;
}
function wireHostBox(el) {
  const rt = $('#hRetry', el); if (rt) rt.onclick = () => { hostErr = null; renderHostBox(); hostOpen(); };
  const cp = $('#hCopy', el); if (cp) cp.onclick = async () => { const v = $('#hLink').value; try { await navigator.clipboard.writeText(v); toast('Link copied: send it to the other players'); } catch { $('#hLink').select(); toast('Select the link and copy it'); } };
  const sh = $('#hShare', el); if (sh) sh.onclick = async () => { try { await navigator.share({ title: 'Imperator', text: `Join my Imperator game: room ${C.NET.code}`, url: $('#hLink').value }); } catch { /* cancelled */ } };
}
// v30.2: Join (by the host's link, ?join=CODE[&was=OLD][&net=local], or by typing the code): the same hello, lobby and seat token as the
// desktop's Join; the host picks the generals and the starts and starts the game, and this phone then enters it as that seat.
let joinCode = '', joinWas = '', joinClaim = null, joinMsg = null, joinBusy = false, joinLobby = null;
const savedName = () => { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } };
let joinName = null;
function joinBoxHtml() {
  if (joinName === null) joinName = savedName();
  return `<div class="grp" id="joinBox"><h3>Join an online game</h3><p class="note" style="margin:0 0 4px">Open the link the host sent you, or type the room code. The host chooses the generals and the start provinces, then starts the game.</p>
    <label class="fld">Room code<input type="text" id="mJoinCode" value="${attr(joinCode)}" maxlength="400" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="ABC123" aria-label="Room code"></label>
    <label class="fld">Your name<input type="text" id="mJoinName" value="${attr(joinName)}" maxlength="20" autocomplete="nickname" enterkeyhint="go" aria-label="Your name"></label>
    <div class="jstat${joinMsg?.bad ? ' bad' : ''}" id="mJoinStatus" role="status">${esc(joinMsg?.m ?? '')}</div>
    <div id="mPick">${pickHtml()}</div>
    <div class="glob" id="mLobby">${joinLobby ? lobbyHtml(joinLobby) : ''}</div></div>`;
}
let joinPick = null;
const pickHtml = () => (joinPick?.retry ? `<div class="pick"><button type="button" class="btn wide" data-retry>Retry</button></div>` : joinPick ? `<div class="pick" role="group" aria-label="Which player are you?">${joinPick.seats.map(x => `<button type="button" class="btn wide" data-pick="${x.i}">${esc(x.name)}${x.ai ? ' <small>(AI now)</small>' : ' <small>(offline)</small>'}</button>`).join('')}</div>` : '');
function bindPick() { $$('#mPick [data-pick]').forEach(b => b.onclick = () => joinPick?.choose(+b.dataset.pick)); $$('#mPick [data-retry]').forEach(b => b.onclick = () => joinPick?.retry?.()); }
const NETGsay = m => { joinMsg = { m, bad: true }; const e = $('#mJoinStatus'); if (e) { e.textContent = m; e.classList.add('bad'); } else toast(m); };
function lobbyHtml(m) {
  const rows = (m.seats ?? []).map(x => `<li><span class="sw" style="--c:var(--p${x.i + 1})"></span><b>${esc(x.kind === 'remote' ? x.name || 'waiting for a player…' : x.name)}</b> <span class="small">${x.kind === 'local' ? '(host)' : x.kind === 'ai' ? '(AI)' : x.taken ? (x.connected ? '(online)' : '(away)') : ''}${C.NET?.client?.seat === x.i ? ' ← you' : ''}</span></li>`).join('');
  return rows ? `<b>Players</b><ul>${rows}</ul>` : '';
}
function wireJoin(el) {
  const ci = $('#mJoinCode', el), ni = $('#mJoinName', el);
  ci.oninput = () => { joinCode = ci.value; }; ni.oninput = () => { joinName = ni.value; };
  ci.onblur = () => { const v = normCode(ci.value); if (v) { ci.value = v; joinCode = v; } };
  [ci, ni].forEach(x => x.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#mJoinGo')?.click(); } }));
  // v30.5: never silent: a pasted link or "CODE-CLAIM" is read; a code that is not the link's drops its ?was=/claim; errors are shown
  $('#mJoinGo').onclick = () => { try {
    const p = parseJoin(ci.value); if (p.claim) joinClaim = p.claim; if (p.was) joinWas = p.was;
    if (p.code !== joinCode) { if (!p.claim) joinClaim = null; if (!p.was) joinWas = ''; }
    joinCode = p.code; ci.value = joinCode; joinName = ni.value; SND.play('button_click'); if (!joinName.trim()) ni.focus();
    NETG.join(joinCode, joinName, joinWas, joinClaim).catch(e => NETGsay(`Join failed: ${e.message}`));
  } catch (e) { console.error('join', e); NETGsay(`Join failed: ${e.message}`); } };
  bindPick();
}
function openGeneralPick(i) {
  const takenBy = id => seats.findIndex((y, j) => j !== i && y.general === id);
  openSheet('general', `<div class="sh-head"><span class="sw" style="--c:var(--p${i + 1});width:16px;height:16px"></span><h2>${esc(seats[i].name || 'Seat ' + (i + 1))}'s general<small>Tap a card to choose it, or Random (a free one is dealt at the start)</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body"><div class="genlist"><button class="genopt${seats[i].general === 'random' ? ' on' : ''}" data-g="random"><span style="font-size:44px;line-height:1.6">🎲</span><b>Random</b><small>a free general</small></button>
    ${data.generals.map(g => { const by = takenBy(g.id); return `<button class="genopt${seats[i].general === g.id ? ' on' : ''}" data-g="${g.id}" ${by >= 0 ? 'disabled' : ''}><img src="${attr(img('general.' + g.id))}" alt=""><b>${esc(g.name)}</b><small>${by >= 0 ? `taken by ${esc(seats[by].name)}` : esc(G.generalCaption(data, g.id))}</small></button>`; }).join('')}</div>
    <p class="note">Every perk in detail: tap a player's card during the game.</p></div>`);
  $$('#sheet [data-g]').forEach(b => b.onclick = () => { seats[i].general = b.dataset.g; SND.play('card_flip'); closeSheet(true); renderStart(); });
}
/** v31.24 (Update 2): the AI skill choice is a button that pops up the choices — the inline dropdown clipped to "No mal" on phones. */
function openDifficultyPick(i) {
  const cur = seats[i].difficulty ?? 'normal';
  openSheet('difficulty', `<div class="sh-head"><h2>${esc(seats[i].name || 'Seat ' + (i + 1))}'s AI skill<small>How this AI plays against you</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body"><div class="alist">
      <button class="arow" data-dif="easy"><span class="ic">🌱</span><span class="t"><b>Easy${cur === 'easy' ? ' ✓' : ''}</b><small>Holds Revolt! and Assassin! back against humans in the first 10 rounds, then half as often; attacks your provinces at most once per turn.</small></span><span class="go">›</span></button>
      <button class="arow" data-dif="normal"><span class="ic">🤖</span><span class="t"><b>Normal${cur === 'normal' ? ' ✓' : ''}</b><small>The usual AI, including keeping a minimum garrison after a conquest.</small></span><span class="go">›</span></button>
      <button class="arow" data-dif="hard"><span class="ic">⚔️</span><span class="t"><b>Hard${cur === 'hard' ? ' ✓' : ''}</b><small>Hunts the player closest to winning, holds Revolt! and Spy for the leader or an under-garrisoned province, attacks only at better odds, always summons an adjacent general, and builds Roads toward Roma early.</small></span><span class="go">›</span></button>
    </div></div>`);
  $$('#sheet [data-dif]').forEach(b => b.onclick = () => { seats[i].difficulty = b.dataset.dif; SND.play('button_click'); closeSheet(true); renderStart(); });
}
/** A deck's cards (art, name, copies, text): from the card data only, never the order of a deck or anyone's hand. v30.3: also in the game
 *  (Menu → The decks), with a Back to the deck list, a Battle Cards filter and a tap on a card to see it big. */
function openDeck(key, back = false, only = '') {
  const d = G.deckCatalog(data).find(x => x.key === key); if (!d) return;
  const hasBattle = d.cards.some(c => c.battle); const list = only === 'battle' ? d.cards.filter(c => c.battle) : d.cards;
  openSheet('deck', `<div class="sh-head">${back ? '<button class="iconbtn" id="dkBack" aria-label="Back to the decks">◀</button>' : ''}<h2>${esc(d.title)}<small>${d.total} cards of ${d.cards.length} kinds · what the deck holds (never its order)</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body" id="deckBox" data-deck="${attr(key)}">${hasBattle ? `<div class="seg" style="margin-bottom:8px">${[['', 'All cards'], ['battle', G.BATTLE_LABEL]].map(([k, t]) => `<button data-only="${k}" class="${only === k ? 'on' : ''}" aria-pressed="${only === k}">${esc(t)}</button>`).join('')}</div>` : ''}
    ${list.map(c => `<div class="cardrow"><button class="cardimg" data-big="${attr(c.art)}" aria-label="See ${attr(c.name)} big"><img src="${attr(img(c.art))}" alt="" loading="lazy" decoding="async"></button><div class="t"><b>${esc(c.name)} ×${c.copies}</b>${c.battle ? `<span class="pchip" style="min-height:22px;font-size:11px">${G.BATTLE_LABEL}</span> ` : ''}${esc(c.text)}</div></div>`).join('')}</div>`);
  if ($('#dkBack')) $('#dkBack').onclick = () => openDecks();
  $$('#sheet [data-only]').forEach(b => b.onclick = () => openDeck(key, back, b.dataset.only));
  $$('#sheet [data-big]').forEach(b => b.onclick = () => { const c = d.cards.find(x => x.art === b.dataset.big); if (c) openPop('cardbig', `<div class="sh-head"><h2>${esc(c.name)}<small>${esc(d.title)} · ×${c.copies}</small></h2></div><div class="sh-body"><div class="pophero"><img class="bigcard" src="${attr(img(c.art))}" alt=""></div><p class="note" style="text-align:center">${esc(c.text)}</p></div><div class="sh-foot"><button class="btn gold wide" data-popok>Close</button></div>`, { sticky: true }); });
}
/** v30.3: the decks during a game: each deck's draw pile and discard pile (counts only: both are face down or public anyway). */
function openDecks() {
  const s = C.S ? st() : null;
  openSheet('decks', `<div class="sh-head"><h2>The decks<small>Tap a deck to see every card in it</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body"><div class="alist" id="decksList">${G.deckCatalog(data).map(d => `<button class="arow deckrow" data-dk="${attr(d.key)}"><span class="deckmini" style="background-image:url('${attr(img(s && !G.deckCount(s, d.key) ? 'deck.empty' : 'deck.' + d.key))}')"></span><span class="t"><b>${esc(d.title)}</b><small>${d.total} cards${s ? ` · draw pile <b data-left="${attr(d.key)}">${G.deckCount(s, d.key)}</b> · discards ${s.discards?.[d.key]?.length ?? 0}${(s.throwaway?.[d.key]?.length ?? 0) ? ` · throwaway ${s.throwaway[d.key].length}` : ''}` : ''}</small></span><span class="go">›</span></button>`).join('')}</div>
    <p class="note">A pile that runs out is reshuffled from its discards. Cards in the throwaway pile are gone for good.</p></div>`);
  $$('#sheet [data-dk]').forEach(b => b.onclick = () => openDeck(b.dataset.dk, true));
}
function startGame() {
  const r = checkSetup(data, engineSeats(), startMode); if (!r.ok) { SND.play('error_denied'); renderStart(); return; }
  const host = playWhere === 'host';
  if (host && !NETH.readiness(seats).ok) { SND.play('error_denied'); toast(NETH.readiness(seats).why); renderStart(); return; }
  // v30.4 (as the desktop's seedNow): an online game's seed has the room's secret salt, so a guest cannot replay the dice
  setMap(data.mapId, winTarget());   // v31.39: the session is built on the dataset with the chosen win target, so config.winPrestige records it
  try { C.S = G.newSession(data, { seed: (seed.trim() || 'game') + (host ? '#' + C.NET.salt : ''), mode: startMode, seats: engineSeats(), requiresRoma: romaReq, allowNativeBorrow: borrowAllowed, uiLabel: C.uiLabel }); }
  catch (e) { $('#mErr').textContent = e.message; return; }
  if (host) NETH.started(0);
  SND.play('deck_shuffle'); enterGame(true);
  if (host) NETH.push();
}
// ------------------------------------------------------------------ v31.33 Test Mode (local only: never an online game; the desktop's testHost, mirrored)
const testHost = () => ({
  dataForMap: id => datasetFor(id, winTargetFor(id)) ?? data,   // v31.39: a test game plays at the start screen's win target (or the map default)
  mapIds: Object.keys(datasets ?? {}),
  mapId: data.mapId,
  requiresRoma: () => romaReq,   // v32.6 (12.o): a test game inherits the start screen's Roma requirement, like the win target
  allowNativeBorrow: () => borrowAllowed,   // v32.14 (19.c): a test game inherits the start screen's borrowing toggle too
  img: id => img(id),
  toast: m => toast(m),
  sound: id => SND.play(id),
  onStartTest: session => { setData(session.data); C.S = session; closeTestSetup(true); SND.play('deck_shuffle'); enterGame(true); },   // v31.39: the session's own dataset carries the win target — setMap(mapId) would drop it back to the map default
  onCancel: () => closeTestSetup(),
  getSession: () => C.S,
  applyTweak: fn => { const r = fn(C.S); if (!r.error) { C.S = r.session; render(); } return r; },
});
function openTestSetup() {
  if (playWhere !== 'local') { toast('Test Mode is for games on this phone'); return; }
  $('#start').hidden = true; $('#app').hidden = true; $('#testSetup').hidden = false;
  document.body.dataset.screen = 'test';
  renderTestSetupPage($('#testSetup'), testHost());
  SND.play('button_click');
}
function closeTestSetup(staying = false) {
  $('#testSetup').hidden = true; $('#testSetup').innerHTML = '';
  if (!staying) renderStart();
}
/** The in-game tweak panel, as a bottom sheet: the AI waits while it is open and resumes when it closes. */
function openTestPanel() {
  if (!C.S?.test) return;
  C.aiPaused = true; render();   // the AI waits while the panel is open
  openSheet('testpanel', `<div class="sh-head"><h2>🧪 Test Setup <span class="ts-testbadge">TEST MODE</span></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body"><p class="ts-panelnote">Game paused on turn ${st().turn.number} · seed ${C.S.seed.split('#')[0]}. Changes apply at once; nothing resets.</p><div id="tsPanel"></div></div>
    <div class="sh-foot"><button class="btn gold wide" data-close>Apply &amp; resume game</button></div>`);
  renderTweakPanel($('#tsPanel'), testHost());
  return new Promise(res => { closeHook = res; }).then(() => { C.aiPaused = false; render(); schedule(); });
}
function loadFrom(text, errEl = null, { local = false } = {}) {
  const on = !local && onlineSave(text);
  if (on) { askResume(on); return true; }   // v30.4 (the desktop's M14): a hosted online game: reopen the room, or play it here
  const mid = G.saveMapId(text); const w = G.saveWinPrestige(text); const md = datasetFor(mid, w);   // v31.2: a save plays on its own map (Large Map 2 too) — v31.39: and at its own win target
  if (!md) { const m = `This save is for a map this build does not have (${mid}).`; SND.play('error_denied'); if (errEl) errEl.textContent = m; else if (document.body.dataset.screen === 'setup') $('#mErr').textContent = m; else toast(m); return false; }
  let ns; try { ns = G.readSave(text, md); } catch (e) { SND.play('error_denied'); if (errEl) errEl.textContent = e.message; else if (document.body.dataset.screen === 'setup') $('#mErr').textContent = e.message; else toast(e.message); return false; }
  clearTimeout(C.aiTimer); leaveNet(); setMap(mid, w); C.S = ns; enterGame(false); toast('Game loaded'); return true;
}
/** Leave whatever online game this page is in (a guest's link or a hosted room). */
function leaveNet() { if (isHost()) NETH.leave(); else if (C.NET) NETG.leave(); joinBusy = false; joinLobby = null; joinMsg = null; hostErr = null; if (playWhere === 'host') { hostSeats(false); playWhere = 'local'; } }
// v30.4: resume a hosted online game on this phone (the desktop's resumeOnline): the same room code when it is free (the guests' links
// and seats still work: they rejoin by themselves or by opening the link again), else a new code and a link that says so (?was=OLD).
function askResume(on) {
  const t = on.snapshot?.turn?.number ?? 0;
  openSheet('resumeask', `<div class="sh-head"><h2>An online game<small>room ${esc(on.online.code)} · turn ${t}</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body" id="resumeAsk"><p>This save is an online game this phone hosted (room <b>${esc(on.online.code)}</b>, turn ${t}, ${esc((on.snapshot?.players ?? []).map(p => p.name).join(', '))}).</p>
      <p class="note">Resume online: the room opens again and the other players rejoin their seats with the same code or link.</p><div class="serr" id="raErr" role="alert"></div></div>
    <div class="sh-foot"><button class="btn gold wide" id="raOnline">🌐 Resume online</button><button class="btn wide" id="raLocal">Play it on this phone</button></div>`);
  $('#raLocal').onclick = () => { closeSheet(true); loadFrom(on, null, { local: true }); };
  $('#raOnline').onclick = async () => {
    const b = $('#raOnline'); b.disabled = true; b.textContent = 'Opening the room…';
    try {
      clearTimeout(C.aiTimer); if (C.NET) leaveNet();
      const mid = G.saveMapId(on); if (!datasets?.[mid]) throw new Error(`This save is for a map this build does not have (${mid}).`);
      const w = G.saveWinPrestige(on);   // v31.39: resume at the save's own win target
      const r = await NETH.resume(on, o => G.readSave(o, datasetFor(mid, w))); setMap(mid, w);   // v31.3: Large Map 2 online too
      playWhere = 'local'; closeSheet(true); enterGame(false); NETH.push();
      roomSheet(r.same ? 'The room is open again with the same code: the other players rejoin by themselves, or by opening the same link.'
        : `Room ${r.old} was taken, so the game has a new code. Send the other players this new link: their seats are kept.`, r.same ? null : r.old);
    } catch (e) { SND.play('error_denied'); const x = $('#raErr'); if (x) x.textContent = e.message; b.disabled = false; b.textContent = '🌐 Resume online'; }
  };
}
/** v30.4: the room's code and link during a hosted game (Menu → Room and link, after a resume). */
function roomSheet(msg = '', was = null) {
  if (!isHost()) return;
  const link = joinLink(C.NET.code, was);
  openSheet('room', `<div class="sh-head"><h2>Room ${esc(C.NET.code)}<small>send the code or the link to the other players</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body" id="roomBox">${msg ? `<p>${esc(msg)}</p>` : ''}<div class="hcode"><span>Room code</span><b id="rmCode">${esc(C.NET.code)}</b></div>
      <label class="fld">Join link<input type="text" id="rmLink" value="${attr(link)}" readonly aria-label="Join link"></label>
      <div class="row hbtns"><button class="btn" id="rmCopy">📋 Copy link</button>${navigator.share ? '<button class="btn" id="rmShare">📤 Share…</button>' : ''}</div>
      <p class="note">${wakeText() || 'Keep Imperator open with the screen on while you host.'}</p></div>
    <div class="sh-foot"><button class="btn gold wide" data-close>OK</button></div>`);
  $('#rmCopy').onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch { $('#rmLink').select(); toast('Select the link and copy it'); } };
  const sh = $('#rmShare'); if (sh) sh.onclick = async () => { try { await navigator.share({ title: 'Imperator', text: `Join my Imperator game: room ${C.NET.code}`, url: link }); } catch { /* */ } };
}
/** v30.4: the host came back after the page was in the background (another app, a locked screen): say what happened. The guests'
 *  pages reconnect by themselves (their GuestClient retries) and the host has just sent each one the whole view again. */
function hostBack(ms) {
  if (!isHost() || !inGame()) return;
  SND.play('error_denied');
  const away = C.NET.room.seats.filter(x => x.kind === 'remote' && !x.connected).map(x => x.name || `Guest ${x.i + 1}`);
  openSheet('hostback', `<div class="sh-head"><h2>⚠ You were away for ${Math.round(ms / 1000)} s<small>room ${esc(C.NET.code)}</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body" id="hostBackBox"><p>While Imperator was in the background or the screen was locked, the game was paused for everyone and the other players' links may have dropped.</p>
      <p>They reconnect to their seats by themselves now${away.length ? ` (not back yet: ${esc(away.join(', '))})` : ''}. Keep this page open, with the screen on, until the game ends.</p></div>
    <div class="sh-foot"><button class="btn gold wide" data-close>OK</button></div>`);
}
// ------------------------------------------------------------------ v30.3: saves on the phone (localStorage), as on the desktop's Save / Load
// Three slots on this phone: slot 1 is the same key as the desktop's "Save in this browser" (imperator.save.slot1), so a game saved in
// one view loads in the other; slots 2 and 3 are the phone's own. The autosave (after every move) is Resume. A file can still be exported
// and imported. A save holds the whole game, hidden hands included. A guest has nothing to save: the host keeps the online game.
const SLOTS = [1, 2, 3];
const slotKey = n => 'imperator.save.slot' + n;
const readSaveObj = k => { try { const t = localStorage.getItem(k); return t ? JSON.parse(t) : null; } catch { return null; } };
function saveLine(o) {
  if (!o?.snapshot) return null;
  const at = o.meta?.savedAt ? new Date(o.meta.savedAt).toLocaleString('en-US', { timeZone: 'America/Edmonton', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' MT' : 'no date';
  const s = o.snapshot; const over = s.phase === 'finished' ? ' · game over' : '';
  return `${at} · turn ${s.turn?.number ?? 0}${over} · ${(s.players ?? []).map(p => p.name).join(', ')}${o.online?.room ? ` · 🌐 online room ${o.online.code ?? o.online.room.code ?? ''}` : ''}${o.meta?.appVersion ? ' · ' + String(o.meta.appVersion).split(' · ')[0] : ''}`;
}
function openSaves(mode, armed = null) {
  const saving = mode === 'save'; const live = !!C.S && inGame() && st().phase !== 'finished';
  if (saving && (!C.S || isGuest())) { toast(isGuest() ? 'The host keeps the online game: nothing to save here.' : 'No game to save yet'); return; }
  const test = !!C.S?.test;   // v31.33: in a test game the menus show the test saves, never the real ones
  const autoKey = test ? 'imperator.autosave.test' : 'imperator.autosave';
  const slotK = n => test ? 'imperator.save.slot' + n + '.test' : slotKey(n);
  const auto = readSaveObj(autoKey);
  const row = (k, title, o, i) => { const info = saveLine(o); const arm = armed === k;
    const on = saving || !!info; const sub = arm ? (saving ? 'Tap again to overwrite this save' : 'Tap again: the game on screen is replaced') : info ?? 'empty';
    return `<div class="rowwrap svrow"><button class="arow${arm ? ' on' : ''}" data-sv="${attr(k)}" ${on ? '' : 'disabled'}><span class="ic">${i}</span><span class="t"><b>${esc(title)}</b><small>${esc(sub)}</small></span><span class="go">›</span></button>${!saving && info && k !== autoKey ? `<button class="iconbtn svdel" data-del="${attr(k)}" aria-label="Delete ${attr(title)}">${armed === 'del:' + k ? '✔' : '🗑'}</button>` : ''}</div>`; };
  const rows = [...(saving ? [] : [row(autoKey, 'Autosave (Resume)', auto, '↺')]), ...SLOTS.map(n => row(slotK(n), `Slot ${n}${n === 1 ? ' · shared with the desktop view' : ''}`, readSaveObj(slotK(n)), '💾'))];
  openSheet('saves', `<div class="sh-head"><h2>${saving ? 'Save the game' : 'Load a game'}<small>${saving ? 'on this phone (this browser) or as a file' : 'from this phone, or a file you saved'}</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body" id="savesBox" data-mode="${mode}"><div class="alist">${rows.join('')}
      <button class="arow" id="svFile"><span class="ic">${saving ? '⬇' : '📂'}</span><span class="t"><b>${saving ? 'Export a file (.json)' : 'Import a file…'}</b><small>${saving ? 'keep it, or open it on another device' : 'a save exported from Imperator'}</small></span><span class="go">›</span></button></div>
      <div class="serr" id="svErr" role="alert"></div>
      <p class="note">${saving ? 'A save holds everything, hidden hands included: keep it for yourself mid-game. The game also autosaves after every move (Resume).' : live ? 'Loading replaces the game on screen; it is autosaved, so save it in a slot first if you want to keep it.' : 'Slot 1 is the same save as the desktop view’s “Save in this browser”.'}</p></div>`);
  $$('#sheet [data-sv]').forEach(b => b.onclick = () => {
    const k = b.dataset.sv; const o = readSaveObj(k);
    if (saving) {
      if (o && armed !== k) { SND.play('button_click'); openSaves(mode, k); return; }
      try { localStorage.setItem(k, JSON.stringify(makeSaveNow('slot'))); } catch (e) { SND.play('error_denied'); $('#svErr').textContent = `Could not save on this phone: ${e.message}. Export a file instead.`; return; }
      SND.play('card_play'); toast(`Saved in slot ${/slot(\d)/.exec(k)?.[1] ?? '?'}`); openSaves(mode); return;
    }
    if (!o) return;
    if (live && armed !== k) { SND.play('button_click'); openSaves(mode, k); return; }
    if (loadFrom(JSON.stringify(o), $('#svErr')) && sheetKind === 'saves') closeSheet(true);
  });
  $$('#sheet [data-del]').forEach(b => b.onclick = () => { const k = b.dataset.del; if (armed !== 'del:' + k) { SND.play('button_click'); openSaves(mode, 'del:' + k); return; } try { localStorage.removeItem(k); } catch { /* */ } toast('Save deleted'); openSaves(mode); if (document.body.dataset.screen === 'setup') renderStartKeepSheet(); });
  $('#svFile').onclick = () => {
    if (!saving) { $('#importFile').click(); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(makeSaveNow('file'))], { type: 'application/json' })); a.download = G.saveFileName(st()); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); toast('Save file exported');
  };
}
/** The start screen's Resume line after a delete, without closing the open sheet. */
function renderStartKeepSheet() { const r = $('#mResume'); if (!r) return; const t = autosaveText(); r.disabled = !t; }
function enterGame(fresh) {
  document.body.dataset.screen = 'game'; $('#start').hidden = true; $('#app').hidden = false; closeSheet(true);
  C.viewer = C.NET?.me ?? null; C.aiPaused = false; C.busy = false; selected = null; document.body.dataset.netLost = ''; overShown = false; lastRoll = null; askSeen = null;
  if (popKind) closePop(); $('#cardPlays').innerHTML = ''; battleOff = null;   // nothing of the last game stays on screen
  chatLog.clear(); chatRendered = -1;   // v31.27: a new game starts with an empty chat (ephemeral, never saved)
  if (C.NET?.role === 'guest') for (const m of C.NET.client?.chatHistory ?? []) chatLog.add(m);   // v32.1 (Q240): a rejoin keeps the chat so far
  requestAnimationFrame(() => { MV.start(0.45, 0.5); });
  $('#maphint').hidden = !fresh; if (fresh) setTimeout(() => { $('#maphint').hidden = true; }, 4000);
  autosave(); render(); schedule(); guard();
  elapsedStart(); if (elapsedTimer) clearInterval(elapsedTimer); elapsedTimer = setInterval(elapsedTick, 30000);   // v32.6: keep the elapsed minutes in the top summary ticking while the game runs
}
function toStart() { elapsedStop(); if (elapsedTimer) { clearInterval(elapsedTimer); elapsedTimer = null; } unguard(); clearTimeout(C.aiTimer); if (C.NET) leaveNet(); C.S = null; seed = freshSeed();   // v31.11: every return to setup starts a fresh game, so roll a fresh seed — a leftover seed silently replayed the same game. A seed typed afterwards still sticks.
  renderStart(); renderNetBar(); }
// ------------------------------------------------------------------ v30.5 (Q181, Vidi via Boardicca): leave-protection while a game runs
// The browser's back button and the iPhone's swipe-back stay on the game (a history entry this page pushed) and ask "Leave this game?"
// (Stay / Leave); the menu's Leave / New game ask the same; an ONLINE game also warns on close/reload (beforeunload: limited on iOS
// Safari, where the saved seat brings the player back). The start screen and the lobby are never guarded; leaving keeps the saved seat.
const running = () => inGame() && !!C.S && st().phase !== 'finished';
let guarded = false, unguarding = false;
const lsx = () => { try { return localStorage; } catch { return null; } };
function guard() { if (guarded || !running()) return; try { history.pushState({ imperatorGuard: 1 }, ''); guarded = true; } catch { /* */ } }
function unguard() { if (!guarded) return; guarded = false; if (history.state?.imperatorGuard) { unguarding = true; try { history.back(); } catch { unguarding = false; } } }
function wireGuard() {
  addEventListener('popstate', () => {
    if (unguarding) { unguarding = false; return; }
    if (!guarded) return;
    guarded = false;
    if (!running()) return;   // nothing to protect: the back goes on
    guard(); askLeave();
  });
  addEventListener('beforeunload', e => { if (running() && C.NET) { e.preventDefault(); e.returnValue = ''; } });
}
const leaveText = () => (isHost() ? 'Leave this game? You host it: leaving ends the game for the other players (Resume on this phone reopens the room).'
  : isGuest() ? 'Leave this game? You can rejoin from the start screen.' : 'Leave this game? You can resume it from the start screen (it stays in the autosave).');
/** The one leave question (back button, swipe-back, Menu → Leave / New game): Stay keeps the game, Leave goes to the start screen. */
function askLeave() {
  if (!running()) { toStart(); return; }
  if (popKind && !popDone) closePop();
  openSheet('leave', `<div class="sh-head"><h2>Leave this game?</h2></div><div class="sh-body" id="leaveBox"><p id="leaveText">${esc(leaveText())}</p></div>
    <div class="sh-foot"><button class="btn gold wide" id="leaveStay">Stay</button><button class="btn wide" id="leaveGo">Leave</button></div>`, { sticky: true });
  $('#leaveStay').onclick = () => { SND.play('button_click'); closeSheet(true); };
  $('#leaveGo').onclick = () => { SND.play('button_click'); closeSheet(true); toStart(); };
}

// ------------------------------------------------------------------ the game screen
let selected = null, overShown = false, lastRoll = null, askSeen = null;
/** v32.37 (17.ab): compact unused-action Gold pill + Game-deck counter in the header; tap for the breakdown (public data only). */
function renderUnusedPill(s) {
  const w = $('#mUgWrap'); if (!w) return;
  w.hidden = !s || s.phase === 'setup';
  if (w.hidden) return;
  const u = G.unusedGoldInfo(s, data, C.viewer);
  $('#mUnused').textContent = u.label; $('#mDeck').textContent = u.deckLabel;
  $('#mUgPop').innerHTML = `<b>${esc(u.label)} per unused action</b><div class="dk">${esc(u.deckLabel)}</div><ul>${u.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
  if (!w.dataset.wired) { w.dataset.wired = '1'; const b = $('#mUnused');
    const tog = e => { e.stopPropagation(); const o = !w.classList.contains('open'); w.classList.toggle('open', o); b.setAttribute('aria-expanded', String(o)); };
    b.onclick = tog; $('#mDeck').onclick = tog;
    document.addEventListener('click', e => { if (!w.contains(e.target)) { w.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); } }); }
}
function render() {
  if (!C.S || document.body.dataset.screen !== 'game') return;
  const s = st();
  C.viewer = meNow(s);   // v30.2: a guest always sees its own seat
  const legal = mineNow();
  document.body.dataset.whoActs = whoActs(s) ?? '';
  document.body.dataset.frame = topFrame(s)?.kind ?? (s.phase === 'turn' ? 'free' : s.phase);
  document.body.dataset.viewer = C.viewer ?? '';
  document.body.dataset.humanTurn = legal.length ? '1' : '';
  $('#topInfo').textContent = topInfoText(s);
  const bt = $('#bTestSetup'); if (bt) bt.hidden = !C.S.test;   // v31.33: the tweak panel's button, only in a test game
  renderUnusedPill(s);
  $('#dieVal').textContent = lastRoll ? lastRoll.value : '–';
  const t0 = performance.now();
  renderPlayers(s); renderSteps(s, legal); renderTokens(s, legal); renderActs(s, legal); renderLogPeek(s);
  perf.renders++; perf.ms.push(performance.now() - t0); if (perf.ms.length > 400) perf.ms.shift();
  if (sheetKind === 'ask' && (!topFrame(s) || !legal.length || document.body.dataset.askFrame !== topFrame(s).id || s.battle)) closeSheet(true);
  if (['assassin', 'cardTargets', 'ally'].includes(sheetKind) && (!legal.length || topFrame(s))) closeSheet(true);
  if (sheetKind === 'province' && selected) openProvince(selected, true);
  else if (sheetKind === 'log') openLog(true);
  else if (sheetKind === 'player' && $('#genSheet')) openPlayer($('#genSheet').dataset.pid, true);
  if (sheetKind === 'chat') renderChatList();   // v31.27: new lines arrive while the chat sheet is open
  // v30.1: the battle sheet is open while a battle runs (its prompts live inside it); ▾ hides it until the gold button or the next battle
  const hideB = s.battle && G.skipBattleUi(s, s.battle.att.player, s.battle.def.player);
  if (hideB && popKind === 'battle' && !popDone) { closePop(); bv = null; }
  else if (!hideB && s.battle && !popDone && popKind !== 'battle' && battleOff !== s.battle.id && !C.hostHidden()) { if (sheetKind === 'ask') closeSheet(true); openBattle(); }
  else if (popKind === 'battle' && !popDone) { if (!s.battle) { closePop(); bv = null; } else renderBattleCtl(); }
  renderDrawCall(s); renderNetBar();
  if (s.phase === 'finished' && guarded) unguard();
  autoAsk(s, legal);
  sneakResumeCheck(legal);
  recallMoveCheck(legal);
  if (!C.busy && C.viewer && news[C.viewer]?.length) setTimeout(showNews, 0);
}
/** v31.38 (18.o): the recall-end placement, opened from render() once the apply that carried the recallEnded event
 * has finished (see the recallEnded case — the desktop page's recallMoveCheck is the same shape). The window is the
 * Game Roll frame: if it has passed, or he has nowhere to go, the pending choice is dropped silently (Later).
 * If another pop is up (an AI summary online), the check waits and retries. */
let recallMovePending = null, recallMoveRetry = null;
function recallMoveCheck(legal) {
  if (!recallMovePending || C.busy) return;
  const s = st(); const f = topFrame(s);
  const list = (legal ?? []).filter(d => d.type === 'RECALL_MOVE_GENERAL');
  const windowOpen = s.phase === 'turn' && s.turn.step === 'gameRoll' && f?.kind === 'roll' && f.purpose === 'gameRoll' && C.viewer === recallMovePending;
  if (!windowOpen || !list.length) { recallMovePending = null; return; }   // rolled, another seat, or nowhere to go (owns nothing but Roma): Later, silently
  if (popKind) {   // another pop is up (an AI summary online): wait for it, then look again
    if (!recallMoveRetry) recallMoveRetry = setTimeout(() => { recallMoveRetry = null; if (recallMovePending) render(); }, 600);
    return;
  }
  recallMovePending = null;
  SND.play('button_click');
  openList('Place your general', list, 'Free — place him in any owned province before the Game Roll (18.o). It is not an action. Closing this leaves him in Roma: move him in the Actions step instead.');
}
/** v31.10: a Sneak Attack target whose natives were rolled on selection (18.z): once the roll has landed, reopen the flow at the troops step. */
function sneakResumeCheck(legal) {
  if (!sneakResume) return;
  const s = st(); const p = s.provinces[sneakResume.target];
  if (p?.native.rolled === null) return;   // the roll has not landed yet
  const r = sneakResume; sneakResume = null;
  if (sheetKind !== 'sneak') return;   // the player dismissed the flow while the roll was in flight
  const me = s.players.find(x => x.id === s.turn.activePlayerId);
  if (s.phase !== 'turn' || s.turn.step !== 'actions' || !me?.hand.some(c => c.uid === r.uid)) return;
  const list = legal.filter(d => d.type === 'PLAY_CARD' && d.action.cardUid === r.uid);
  if (list.length) openSneakFlow(r.uid, list, { step: 'troops', from: r.from, target: r.target });
}
/** v30.4: the host's strip (the desktop's host banner and seat badges): the room code (tap: the code and the link), the guests who are
 *  away with a "→ AI" button, a guest's seat the AI plays with "← back" when that guest is connected again, and the screen-on warning. */
function renderHostBar(el) {
  const s = C.full(); const items = [];
  s.players.forEach((p, i) => { const k = NETH.seatState(i);
    const rs = '';   // v30.5.1: no per-seat links: the room code alone lets a player take a free seat
    if (k === 'away' && s.phase !== 'finished') items.push(`<span class="nbseat away">○ <b>${esc(p.name)}</b> is away <button type="button" class="btn sm" data-toai="${i}" aria-label="Give ${attr(p.name)}'s seat to the AI">→ AI</button>${rs}</span>`);
    else if (k === 'ai-away' && rs) items.push(`<span class="nbseat">🤖 <b>${esc(p.name)}</b>: AI${rs}</span>`);
    else if (k === 'ai-online' && s.phase !== 'finished') items.push(`<span class="nbseat">🤖 <b>${esc(p.name)}</b> (AI) is back <button type="button" class="btn sm gold" data-back="${i}" aria-label="Give ${attr(p.name)} their seat back">← back</button></span>`);
    else if (k === 'ai-away') items.push(`<span class="nbseat">🤖 <b>${esc(p.name)}</b>: AI</span>`); });
  const w = NETH.wake(); const warn = w === 'unsupported' || w === 'denied' ? '<span class="nbwarn">⚠ keep the screen on</span>' : '';
  const status = items.some(x => x.includes('away')) ? 'host-away' : 'host';
  document.body.dataset.netStatus = status;
  // shown only when there is something to do or to know (the code and the link are in the Menu and the top bar's 🌐 chip)
  const html = items.length || warn ? `<button type="button" class="nbroom" id="nbRoom" aria-label="Room ${attr(C.NET.code)}: the code and the link">🌐 <b>${esc(C.NET.code)}</b></button>${items.join('')}${warn}` : '';
  el.hidden = !html; el.className = 'netbar ' + status; if (!setHTML(el, html) || !html) return;
  $('#nbRoom').onclick = () => roomSheet();
  $$('[data-toai]', el).forEach(b => b.onclick = () => { const i = +b.dataset.toai; const nm = C.full().players[i]?.name; if (window.confirm(`Give ${nm}'s seat to the AI? (You can give it back when ${nm} is connected again.)`)) NETH.toAI(i); });
  $$('[data-back]', el).forEach(b => b.onclick = () => NETH.back(+b.dataset.back));
}
/** v30.2: the online strip under the top bar (the desktop's renderNetBanner, guest side): reconnecting | lost | hostAway | waiting | ai |
 *  ended; hidden while connected. body[data-net-status] is for tests. */
function renderNetBar() {
  const el = $('#netBar'); if (!el) return;
  if (isHost() && inGame()) { renderHostBar(el); return; }
  if (!isGuest() || !inGame()) { el.hidden = true; el.innerHTML = ''; document.body.dataset.netStatus = ''; return; }
  const n = C.NET, c = n.client, status = NETG.status(), i = n.info ?? {};
  document.body.dataset.netStatus = status;
  let html = '';
  if (status === 'reconnecting') html = `<span class="spin">⟳</span> <b>Reconnecting…</b> Lost the host (${esc(whyText(i.why))}). Try ${i.attempt} of ${i.of}. Your seat is kept. <button type="button" class="btn sm" id="nbNow">Try now</button>`;
  else if (status === 'lost') html = `<b>Could not reach the host.</b> Your seat is kept. A new code from the host? <input id="nbCode" size="8" maxlength="16" placeholder="${attr(c.code)}" spellcheck="false" autocapitalize="characters" aria-label="New room code"> <button type="button" class="btn sm gold" id="nbNow">Try again</button> <button type="button" class="btn sm" id="nbLeave">Leave</button>`;
  else if (status === 'hostAway') html = `<b>The host is not answering</b> (away, or their page is in the background) for ${Math.round(HOST_AWAY_MS / 1000)}+ s. Waiting… your seat is kept.`;
  else if (status === 'waiting') html = `<span class="spin">⟳</span> <b>Syncing…</b> Your move was sent: waiting for the host. Their page may be showing a popup (they must tap OK) or be in the background. You can make your move again in ${Math.round(PEND_RETRY_MS / 1000)} s.`;
  else if (status === 'ai') html = 'The host gave your seat to the <b>AI</b> for now. Stay on this page: the host can give it back.';
  else if (status === 'connected' && n.pending) html = '<span class="spin">⟳</span> <b>Syncing…</b> <span class="small">waiting for the host to confirm your move</span>';   // v32.1 (Q238)
  else if (status === 'ended') html = `<b>${esc(n.lost)}</b> <button type="button" class="btn sm" id="nbLeave">Back to the start</button>`;
  const typed = $('#nbCode')?.value ?? '', focused = document.activeElement?.id === 'nbCode';
  el.hidden = !html; el.className = 'netbar ' + status; el.innerHTML = html;
  if ($('#nbCode') && typed) { $('#nbCode').value = typed; if (focused) $('#nbCode').focus(); }
  if ($('#nbCode')) $('#nbCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('#nbNow')?.click(); });
  if ($('#nbNow')) $('#nbNow').onclick = () => { const v = normCode($('#nbCode')?.value || ''); c.retryNow(v.length >= 4 ? v : null); };
  if ($('#nbLeave')) $('#nbLeave').onclick = () => askLeave();   // v30.5 (Q181): a running game asks first; an ended one goes at once
}
/** v30.4: a host's player chips show each guest's link: ● online, ○ away (and 'you' for this phone). */
function netDot(s, p) {
  if (!isHost()) return '';
  const k = NETH.seatState(s.players.indexOf(p));
  return k === 'online' ? '<span class="ndot ok" data-net="online" title="online">●</span>' : k === 'away' ? '<span class="ndot bad" data-net="away" title="away">○</span>' : k === 'you' ? '<span class="ndot you" data-net="you" title="this phone">📱</span>' : '';
}
function renderPlayers(s) {
  const act = s.phase === 'turn' ? s.turn.activePlayerId : whoActs(s);
  $('#players').classList.toggle('n2', s.players.length === 2);
  if (!setHTML($('#players'), s.players.map(p => { const g = p.general ? data.generalsById[p.general.id] : null; const on = p.id === act;
    return `<button class="pl${on ? ' active' : ''}${p.out ? ' out' : ''}" style="--c:var(--${col(p.id)})" data-pid="${p.id}" aria-label="${attr(p.name)}${g ? ', ' + attr(g.name) : ''}: open the General">
    <span class="tag ${on ? '' : p.controller === 'ai' ? 'ai' : ''}" ${!on && p.controller !== 'ai' ? 'hidden' : ''}>${on ? '▶ TURN' : 'AI'}</span>${netDot(s, p)}
    <span class="r1"><span class="av" style="background-image:url('${attr(img(g ? 'general.' + g.id : 'back.game'))}');background-position:center 15%"></span><span class="nm">${esc(p.name)}<small>${esc(g?.name ?? 'no general yet')}</small>${g ? `<small class="cap" data-caption="${g.id}">${esc(G.generalCaption(data, g.id))}</small>` : ''}</span></span>
    <span class="r2"><span title="Gold">💰${p.gold}</span><span title="Prestige">⭐${p.prestige}<small style="color:var(--muted)">/${data.rules.winPrestige}</small></span><span title="Number of Roads, longest network to Roma (22.e)">🛣${roadNetwork(s, data, p.id).roads}</span><span title="Cards">🂠${G.handCount(p)}</span><span title="Troops">⚔${totalTroops(s, p.id)}</span>${on && s.phase === 'turn' ? `<span class="actcount" title="Actions used this turn">${G.actionsUsedLabel(s, data)}</span>` : ''}</span>
    <span class="pbar"><b style="width:${Math.min(100, p.prestige / data.rules.winPrestige * 100)}%"></b></span></button>`; }).join(''))) return;
  $$('#players .pl').forEach(b => b.onclick = () => openPlayer(b.dataset.pid));
}
function renderSteps(s, legal) {
  const actId = s.phase === 'turn' ? s.turn.activePlayerId : whoActs(s); const si = G.stepIndex(s);
  const el = $('#steps'); el.style.setProperty('--pc', `var(--${col(actId)})`);
  const names = { resources: 'Resources', gameRoll: 'Game', revoltRoll: 'Revolt', actions: 'Actions' };
  const used = s.phase === 'turn' ? G.actionsUsedLabel(s, data) : null;
  const f0 = topFrame(s);
  const rollDue = legal.find(d => d.type === 'ROLL' && f0?.purpose !== 'battleRound' && f0?.purpose !== 'loyalty');
  const rollBtn = rollDue ? `<button type="button" class="btn sm gold" id="bRollTop" ${C.busy ? 'disabled' : ''}>🎲 ${esc(rollDue.label)}</button>` : '';
  setHTML(el, (s.phase === 'setup' ? '<span class="step cur"><i>0</i>Setup</span>' : s.phase === 'finished' ? `<span class="step cur"><i>★</i>${esc(pn(s.winner))} wins</span>`
    : G.STEP_CHIPS.map(([k], i) => `<span class="step ${i < si ? 'done' : i === si ? 'cur' : ''}"><i>${i < si ? '✓' : i + 1}</i>${names[k]}</span>${i === 3 && used ? `<span class="actcount" id="actCount" title="Actions used this turn">${used}</span>` : ''}`).join('<span class="step-sep">›</span>')) + rollBtn);   // v31.22: the move counter sits right next to the "4. Actions" step, not after the row
  const rt = $('#bRollTop'); if (rt) rt.onclick = () => { if (!C.busy) act(rollDue); };
  const f = f0; const w = whoActs(s); let p;
  if (s.phase === 'finished') p = `<b>${esc(pn(s.winner))} wins the game.</b> Menu → New game to play again.`;
  else if (!legal.length) p = G.isHuman(s, w) ? `Waiting for <b>${esc(pn(w))}</b>…` : `<b>${esc(pn(w))}</b> (AI) is thinking…${C.aiPaused ? ' (AI paused: Menu → Resume AI)' : ''}`;
  else if (!f) p = `<b>Your turn, ${esc(pn(w))}.</b> <b class="actcount">${esc(G.actionsUsedLabel(s, data) ?? '')}</b> actions. Attack, Ally or Move, buy or build, play a card, or tap a province.`;
  else p = `<b>${esc(pn(w))}: ${esc(G.frameTitle(s, data))}.</b> ${esc(G.describePrompt(s, data).replace(/^.*?: /, ''))}`;
  const ban = saturnaliaActive(s);   // v32.16 (18.ah): the banner tells a human why Roman-on-Roman attacks are refused
  if (ban) p += ` <span class="satban">🎉 Saturnalia! — no Roman attacks another Roman ${esc(saturnaliaUntilPhrase(ban))}. Only neutrals and Carthage can be attacked.</span>`;
  setHTML($('#prompt'), p);
  const h = G.handFor(s, data, C.viewer);
  if (setHTML($('#handmini'), h.owner && h.cards.length ? `<span>Hand</span>${h.cards.slice(0, 4).map(c => `<button data-card="${c.uid}" style="background-image:url('${attr(img(c.art))}')" aria-label="${attr(c.name)}"></button>`).join('')}` : '')) $$('#handmini [data-card]').forEach(b => b.onclick = () => {
    const f = topFrame(st());
    if (h.owner && f && (f.kind === 'roll' || f.kind === 'draw')) {
      const why = G.cardBlockReason(st(), data, h.owner, b.dataset.card);
      SND.play('error_denied');
      toast(why || `Can't play a card now: the game is waiting for a ${f.kind === 'roll' ? 'roll' : 'draw'}.`);
    }
    openCards();
  });
}
const pickFrames = ['chooseProvince', 'setupStartProvince', 'placeTroops', 'resourceBuild', 'placeSurvivors'];
function pickSet(s, legal) {
  const f = topFrame(s);
  if (!f || !(pickFrames.includes(f.kind) || (f.kind === 'responseWindow' && f.window === 'defenceAnnounced'))) return new Set();
  return new Set(legal.map(G.mainProvince).filter(Boolean));
}
function renderTokens(s, legal) {
  const sp = data.map.map.tokenSpace; const picks = pickSet(s, legal); const gensAt = {}; const tg = reachFrom(selected, legal);
  // v31.34 (Bug 2): several generals may share a province (e.g. Roma after recalls) — keep every one, in seat order,
  // so their portraits fan out instead of the last one overwriting the rest.
  for (const pl of s.players) if (pl.general?.at && !pl.out) (gensAt[pl.general.at] ??= []).push(pl.general.id);
  renderShips(s);
  renderLinks();   // v31.31 (Update 1): the links overlay follows its own toggle, like the desktop #links
  setHTML($('#tokens'), data.provinces.map(def => {
    const id = def.id, p = s.provinces[id]; let cls = 'tok', val;
    if (id === 'roma' && !p.owner) { cls += ' roma'; val = p.troops; }
    else if (!p.owner) { cls += ' nat'; val = p.native.present ?? '?'; }
    else { val = p.troops; if (p.status === 'allied') cls += ' ally'; if (G.displayUnderGarrisoned(s, data, id)) cls += ' low'; }
    if (selected === id) cls += ' sel'; if (picks.has(id)) cls += ' pick'; if (tg.has(id)) cls += ' tgt';
    const nd = nudge[id];
    const gs = gensAt[id] ?? [];
    const num = G.provNumberLabel(s, id);   // v31.30 (Update 5): the number badge only shows while "Show Prov Numbers" is on (off by default)
    const natLbl = G.nativesLabel(s, data, id);   // v32.8 (Update 8): the natives moved out of the corner badge into this label; the badge now shows the minimum garrison
    const m = G.shownMin(s, data, id);   // v32.8 (Update 8): the corner badge shows the minimum garrison (null for Roma held / unowned)
    // v31.34 (Bug 2): one portrait per general here; when several share the province they fan out across the top of the
    // token (20 px apart, each with its own data-gen) so every one stays visible and tappable — a lone general keeps the
    // old top-right spot exactly.
    const genHtml = gs.map((g, i) => `<span class="gen" data-gen="${attr(g)}" style="background-image:url('${attr(img('general.' + g))}');background-position:center 15%${gs.length > 1 ? `;left:calc(50% - 12px + ${(i - (gs.length - 1) / 2) * 20}px);right:auto;top:-14px` : ''}"></span>`).join('');
    return `<button class="${cls}" data-id="${id}" style="left:${def.token.x / sp.w * 100}%;top:${def.token.y / sp.h * 100}%;${nd ? `translate:${nd[0]}px ${nd[1]}px;` : ''}${p.owner ? `--c:var(--${col(p.owner)})` : ''}" aria-label="${attr(def.name)}">${val}${num ? `<span class="nn">${num}</span>` : ''}${m?.min ? `<span class="minb">${m.min}</span>` : ''}${genHtml}${G.displayUnderGarrisoned(s, data, id) ? `<span class="lowb" title="${attr(G.underGarrisonTip(s, data, id))}">⚠</span>` : ''}${p.walls?.length ? '<span class="wall">🧱</span>' : ''}${p.road ? '<span class="rd">🛣</span>' : ''}<span class="lbl">${esc(def.name)}${p.status === 'allied' ? ' · ally' : ''}${id === 'carthage' && s.carthage?.neutral ? ' · Under Roma\'s control' : ''}${natLbl ? ` · ${natLbl}` : ''}</span></button>`;
  }).join(''));
}
function tokenTap(id) {
  SND.play('province_select'); selected = id; htmlCache.delete($('#tokens')); openProvince(id);
  const tg = reachFrom(id, mineNow());
  $$('#tokens .tok').forEach(t => { t.classList.toggle('sel', t.dataset.id === id); t.classList.toggle('tgt', tg.has(t.dataset.id)); });
}
/** v31.13: tapping the general's token on the map moves the general (15.j), like the ⚑ General button. Only the active player's
 *  own token opens the move picker; any other tap explains why, and never offers an illegal move.
 *  v31.34 (Bug 2): `genId` picks which general when several share the province (each portrait carries its own data-gen);
 *  without it the first general there answers, as before. */
function genTokenTap(id, genId = null) {
  const s = st(); const pl = s.players.find(p => p.general?.at === id && (!genId || p.general.id === genId)) ?? s.players.find(p => p.general?.at === id);
  if (!pl) return;
  if (pl.id !== C.viewer) { SND.play('error_denied'); toast('That is not your general.'); return; }
  const g = gateFor(pl.id);
  const list = (g.live ? g.legal : []).filter(d => d.type === 'MOVE_GENERAL' || d.type === 'RECALL_MOVE_GENERAL');
  if (list.length) { SND.play('button_click'); openList('Move your general', list, list.every(d => d.type === 'RECALL_MOVE_GENERAL') ? 'Free — place him before the Game Roll (18.o). It is not an action.' : ''); return; }
  SND.play('error_denied');
  toast(G.generalMoveWhy(s, data, pl.id) ?? 'Your general cannot move now.');
}
function renderShips(s) {
  const svg = $('#ships'); if (!svg || !data) return;
  const sp = data.map.map.tokenSpace;
  svg.setAttribute('viewBox', `0 0 ${sp.w} ${sp.h}`);
  // v32.15: a ship on a curved link is a cubic path (g.path), not a straight line — the Caledonia–Mauretania
  // ship line follows the v32.9 curve around Iberia. The marker circle rides g.mx/g.my either way.
  const seg = g => `${g.path ? `<path d="${g.path}" fill="none" stroke="var(--${col(g.player)})" stroke-width="5" stroke-linecap="round"/>` : `<line x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}" stroke="var(--${col(g.player)})" stroke-width="5" stroke-linecap="round"/>`}<circle cx="${g.mx}" cy="${g.my}" r="8" fill="var(--${col(g.player)})" stroke="#fff" stroke-width="1.5"/>`;
  svg.innerHTML = shipSegments(s, data).map(seg).join('');
}
/** v31.31 (Update 1): the links overlay — the same land/sea lines the desktop map draws (solid white land, dashed blue sea),
 *  in the same token coordinates. Built once per map (the lines depend only on the map, never on the game); the 'on' class
 *  follows the saved toggle (Menu → View), off by default like the desktop checkbox. */
let linksBuiltFor = null;
function renderLinks() {
  const svg = $('#links'); if (!svg || !data) return;
  const sp = data.map.map.tokenSpace;
  svg.setAttribute('viewBox', `0 0 ${sp.w} ${sp.h}`);
  if (linksBuiltFor !== data.mapId) {
    let links = ''; const seen = new Set();
    for (const p of data.provinces) for (const kind of ['land', 'sea']) for (const b of p[kind]) { const k = [p.id, b].sort().join('|') + kind; if (seen.has(k)) continue; seen.add(k); links += mapLinkSvg(data, p.id, b, kind); }
    svg.innerHTML = links; linksBuiltFor = data.mapId;
  }
  svg.classList.toggle('on', G.showLinksOn());
}
/** v30.3: the provinces this seat may attack, ally with or move to from `id` now (they glow while its sheet is open). */
function reachFrom(id, legal) {
  const out = new Set(); if (!id || !legal.length || topFrame(st())) return out;
  for (const t of ['ATTACK', 'ALLY', 'MOVE']) for (const to of Object.keys(G.builderTree(legal, t)[id] ?? {})) out.add(to);
  return out;
}
// ------------------------------------------------------------------ v30.3: close tokens (Macedonia and Greece are 63/1000 of the map
// apart: 25 px at fit, 42 px at the opening zoom, so two 44 px tokens would overlap). 1) spreadTokens pushes touching tokens apart at
// every zoom (a few px along the line between them, never more than 30 px), so each one is a whole 44 px target. 2) mapTap reads the
// finger's point, not just the element under it: a tap that is about as close to two tokens (or lands between them) opens a small
// "Which province?" sheet instead of guessing; a tap on the map next to a single token opens that one.
const TOK_GAP = 6, TAP_R = 34, TAP_TIE = 10;
let nudge = {};
// v31.2 (Large Map 2): the printed dots are 13.6 px (of the 1280 px art) in radius; a 44 px token covers one up to ~3.2x the art size,
// so beyond that the tokens grow with the zoom (r = 16/1280 of the map, the desktop's size), and a nudge never moves a token so far
// that its circle no longer covers its dot (cap = token r - dot r - 1). Small Map 1 is unchanged.
const LARGE_DOT_R = 13.6 / 1280, LARGE_TOK_R = 16 / 1280;
const tokR = W => (data.mapId === 'small1' ? 22 : Math.max(22, Math.round(LARGE_TOK_R * W)));
function spreadTokens(W) {
  if (!data) return; const sp = data.map.map.tokenSpace; const k = W / sp.w; const big = data.mapId !== 'small1'; const R = tokR(W);
  const tk = $('#tokens'); if (tk) { if (big) tk.style.setProperty('--tk', 2 * R + 'px'); else tk.style.removeProperty('--tk'); }
  const T = data.provinces.map(d => ({ id: d.id, x: d.token.x * k, y: d.token.y * k, r: d.id === 'roma' ? R + 2 : R, dx: 0, dy: 0 }));
  for (let it = 0; it < 8; it++) {
    let moved = false;
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
      const a = T[i], b = T[j]; let vx = (b.x + b.dx) - (a.x + a.dx), vy = (b.y + b.dy) - (a.y + a.dy); let d = Math.hypot(vx, vy);
      const need = a.r + b.r + TOK_GAP; if (d >= need) continue;
      if (d < 0.01) { vx = 1; vy = 0; d = 1; }
      const push = (need - d) / 2; a.dx -= vx / d * push; a.dy -= vy / d * push; b.dx += vx / d * push; b.dy += vy / d * push; moved = true;
    }
    if (!moved) break;
  }
  const lim = big ? Math.max(0, Math.floor(R - LARGE_DOT_R * W - 1)) : 30;
  const cap = (dx, dy) => { const d = Math.hypot(dx, dy); const f = d > lim ? lim / d : 1; return [Math.round(dx * f), Math.round(dy * f)]; };
  nudge = {}; for (const t of T) if (Math.abs(t.dx) >= 0.5 || Math.abs(t.dy) >= 0.5) nudge[t.id] = big ? cap(t.dx, t.dy) : [Math.max(-30, Math.min(30, Math.round(t.dx))), Math.max(-30, Math.min(30, Math.round(t.dy)))];
  $$('#tokens .tok').forEach(el => { const n = nudge[el.dataset.id]; el.style.translate = n ? `${n[0]}px ${n[1]}px` : ''; });
}
function tapCandidates(x, y) {
  return $$('#tokens .tok').map(el => { const r = el.getBoundingClientRect(); return { id: el.dataset.id, d: Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y) }; })
    .filter(c => c.d <= TAP_R).sort((a, b) => a.d - b.d);
}
let lastUp = null;
function mapTap(e) {
  if (e.defaultPrevented || e.target.closest('.mapctl, .minimap')) return;
  const tok = e.target.closest('.tok');
  // v31.13: tapping the general's token (the portrait circle on the province) moves the general (15.j), like the ⚑ General button
  if (!e.detail && tok) { const gen = e.target.closest('.gen'); if (gen) { genTokenTap(tok.dataset.id, gen.dataset.gen); return; } tokenTap(tok.dataset.id); return; }   // a keyboard or scripted click: the element itself
  // the finger's own point (pointerup): a browser may move a touch's click onto the nearest button (Chrome's touch adjustment)
  const p = lastUp && Math.abs(e.timeStamp - lastUp.t) < 1000 ? lastUp : { x: e.clientX, y: e.clientY }; lastUp = null;
  const genEl = document.elementFromPoint(p.x, p.y)?.closest('.gen');
  if (genEl) { const t = genEl.closest('.tok'); if (t) { genTokenTap(t.dataset.id, genEl.dataset.gen); return; } }
  const c = tapCandidates(p.x, p.y);
  if (!c.length) return;
  if (c.length > 1 && c[1].d - c[0].d < TAP_TIE) { openWhich(c.filter(x => x.d - c[0].d < TAP_TIE).slice(0, 3).map(x => x.id)); return; }
  tokenTap(c[0].id);
}
function openWhich(ids) {
  SND.play('button_click'); const s = st();
  openSheet('which', `<div class="sh-head"><h2>Which province?<small>Your tap was between ${ids.map(prov).map(esc).join(' and ')}</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body"><div class="alist" id="whichList">${ids.map(id => { const p = s.provinces[id]; return `<button class="arow" data-which="${attr(id)}"><span class="ic"><span class="sw" style="--c:${p.owner ? cvar(p.owner) : id === 'roma' ? 'var(--roma)' : 'var(--native)'};width:18px;height:18px"></span></span><span class="t"><b>${esc(prov(id))}</b><small>${p.owner ? `${esc(pn(p.owner))} · ${p.troops} troops` : `natives ${p.native.present ?? '?'}`}${p.number ? ` · number ${p.number}` : ''}</small></span><span class="go">›</span></button>`; }).join('')}</div>
    <p class="note">These two are close together on the map. Zoom in (＋ or pinch) to tap them directly.</p></div>`, { half: true });
  $$('#sheet [data-which]').forEach(b => b.onclick = () => { closeSheet(true); tokenTap(b.dataset.which); });
  ids.forEach(flashToken);
}
// ------------------------------------------------------------------ the thumb bar: every enabled button opens or plays legal moves only
const ICON = { ATTACK: '⚔', ALLY: '🤝', MOVE: '➜', BUY_TROOP: '🛒', BUY_GAME_CARD: '🂠', BUY_PRESTIGE: '👑', BUY_CATAPULT: '🏹', BUILD_ROAD: '🛣', BUILD_WALL: '🧱', USE_SAVED_RESOURCE: '🏛', PLAY_CARD: '🂠', PREVIEW_TARGET: '🔎', END_TURN: '✓', SELL_CARD: '💰', MOVE_GENERAL: '⚑', ROLL: '🎲', DRAW_CARD: '🂠' };
const TITLES = { ATTACK: 'Attack', ALLY: 'Ally', MOVE: 'Move troops' };
function barModel(s, legal) {
  const f = topFrame(s); const c = G.categorize(legal); const free = !f && s.phase === 'turn' && legal.length > 0;
  const rolls = legal.filter(d => d.type === 'ROLL'), draws = legal.filter(d => d.type === 'DRAW_CARD');
  const h = G.handFor(s, data, C.viewer); const more = [...c.scout, ...c.general, ...c.sell, ...c.other];
  const mv = t => ({ k: t.toLowerCase(), ic: ICON[t], t: { ATTACK: 'Attack', ALLY: 'Ally', MOVE: 'Move' }[t], on: free && c.move.some(d => d.type === t), go: () => openMoves(t) });
  let gold;
  if (s.battle && (legal.length || popKind !== 'battle')) gold = { k: 'battle', ic: '⚔', t: rolls.length ? 'Roll' : legal.length ? 'Answer' : 'Battle', on: true, due: legal.length > 0, go: () => { battleOff = null; openBattle(); } };
  else if (rolls.length) gold = { k: 'roll', ic: '🎲', t: rolls.length === 1 ? 'Roll' : 'Roll…', on: !C.busy, due: true, go: () => (rolls.length === 1 ? act(rolls[0]) : openList('Roll', rolls)) };
  else if (draws.length) gold = { k: 'draw', ic: '🂠', t: 'Draw', on: !C.busy, due: true, go: () => (draws.length === 1 ? act(draws[0]) : openList('Draw a card', draws)) };
  else if (f && legal.length) gold = { k: 'answer', ic: '❗', t: 'Answer', on: true, due: true, go: () => openAsk() };
  else gold = { k: 'end', ic: '✓', t: 'End turn', on: free && c.end.length > 0, go: () => act(c.end[0]) };
  return [mv('ATTACK'), mv('ALLY'), mv('MOVE'),
    { k: 'buy', ic: '🛒', t: 'Buy', on: free && c.buy.length > 0, go: () => openBuy() },
    { k: 'build', ic: '🏛', t: 'Build', on: free && c.build.length > 0, go: () => openBuildList() },
    { k: 'cards', ic: '🂠', t: 'Cards', on: !!h.owner, badge: h.cards.length, go: () => openCards() },
    { k: 'more', ic: '⋯', t: 'More', on: free && more.length > 0, go: () => openList('More actions', more) },
    gold];
}
let bar = [];
function renderActs(s, legal) {
  bar = barModel(s, legal);
  if (!setHTML($('#acts'), bar.map((b, i) => `<button class="act${i === 7 ? ' gold' : ''}${b.due ? ' due' : ''}" id="act-${b.k}" data-i="${i}" ${b.on && !C.busy ? '' : 'disabled'} aria-label="${attr(b.t)}"><span class="ic">${b.ic}</span>${esc(b.t)}${b.badge ? `<span class="badge">${b.badge}</span>` : ''}</button>`).join(''))) return;
  $$('#acts .act').forEach(el => el.onclick = () => { const b = bar[+el.dataset.i]; if (!b?.on || C.busy) { SND.play('error_denied'); return; } SND.play('button_click'); b.go(); });
}
function freezeControls() { htmlCache.delete($('#acts')); $$('#acts .act, #sheet .arow, #sheet .btn.gold, #pop #bCtl .btn, #pop .bccheck, #pop .arow, #gvActs .gvbtn').forEach(b => { b.disabled = true; }); }
function renderLogPeek(s) {
  const l = G.logFor(s, data, 1, C.viewer, { uiLabel: C.uiLabel })[0];
  setHTML($('#logLast'), l ? `<span class="sw" style="--c:${l.cls === 'sys' ? 'var(--muted)' : `var(--${l.cls})`};margin-right:6px"></span>${esc(l.text)}` : 'The game log');
}

// ------------------------------------------------------------------ bottom sheets
let sheetKind = null, sheetSticky = false;
let tc = null;   // {frame, placed: [{province, n}], n, province} — v32.41 (#40): the troop chooser state, reset when the frame changes
function openSheet(kind, html, { half = false, side = false, sticky = false } = {}) {
  if (sheetKind === 'testpanel' && closeHook) { const h = closeHook; closeHook = null; h(); }   // v31.33: a sheet replacing the test panel resumes the AI
  const sh = $('#sheet'); sheetKind = kind; sheetSticky = sticky;
  sh.className = 'sheet' + (half ? ' half' : '') + (side ? ' side' : ''); sh.dataset.kind = kind;
  sh.innerHTML = '<div class="handle"><i></i></div>' + html;
  $('#scrim').classList.toggle('light', half); $('#scrim').classList.add('on');
  requestAnimationFrame(() => sh.classList.add('on'));
  $$('[data-close]', sh).forEach(b => b.onclick = () => closeSheet());
  document.body.dataset.sheet = kind;
}
function closeSheet(quiet = false) {
  const was = sheetKind; sheetKind = null; sheetSticky = false;
  $('#sheet').classList.remove('on'); $('#scrim').classList.remove('on', 'light'); document.body.dataset.sheet = '';
  if (was === 'province') { selected = null; htmlCache.delete($('#tokens')); $$('#tokens .tok.sel, #tokens .tok.tgt').forEach(t => t.classList.remove('sel', 'tgt')); }
  if (!quiet && was && closeHook) { const h = closeHook; closeHook = null; h(); }
}
let closeHook = null;
/** One row per legal descriptor (with a − / + stepper for a number), each a real engine move. */
function rowsHtml(list, off = false) {
  return `<div class="alist">${list.map((d, i) => {
    const def = d.action.cardUid ? st().cards[d.action.cardUid]?.def : null;
    const label = d.range ? d.label.replace(/\s*\(\d+-\d+\)$/, '') : d.label;
    return `<div class="rowwrap" data-i="${i}"><button class="arow${d.type === 'SUMMON_GENERAL' ? ' summon-hl' : ''}" data-i="${i}"${off ? ' disabled' : ''}><span class="ic">${def ? `<img src="${attr(img('card.' + def))}" alt="" style="width:26px;border-radius:3px">` : ICON[d.type] ?? '•'}</span><span class="t"><b>${esc(label)}</b>${d.range ? `<small>${esc(d.range.field)}: <span class="rv">${d.range.max}</span> (${d.range.min}–${d.range.max})</small>` : ''}</span><span class="go">›</span></button>
      ${d.range && d.range.max > d.range.min && !off ? `<div class="stepper" data-i="${i}"><button data-d="-1" aria-label="Fewer">−</button><b class="rv">${d.range.max}</b><button data-d="1" aria-label="More">＋</button></div>` : ''}</div>`;
  }).join('')}</div>`;
}
function wireRows(root, list) {
  const val = {}; list.forEach((d, i) => { if (d.range) val[i] = d.range.max; });
  $$('.stepper', root).forEach(sp => { const i = +sp.dataset.i; const d = list[i];
    $$('[data-d]', sp).forEach(b => b.onclick = () => { val[i] = Math.max(d.range.min, Math.min(d.range.max, val[i] + +b.dataset.d)); $$(`.rowwrap[data-i="${i}"] .rv`, root).forEach(x => { x.textContent = val[i]; }); }); });
  $$('.arow[data-i]', root).forEach(b => b.onclick = () => { const i = +b.dataset.i; const d = list[i]; if (!d || C.busy) return;
    if (d.type === 'ALLY' && sheetKind === 'moves') { openAllyConfirm(d); return; }   // v30.1: the Ally confirm sheet (natives, troops needed)
    if (root.id === 'sheet' || root.closest?.('#sheet')) closeSheet(true); act(d.range ? { ...d, _v: val[i] } : d); });
}
/** v31.22: the survivors slider popup (approved mockup; the desktop's wireSurvivors, sending through act() instead of human()). */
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
    SND.play('button_click'); if (after) after(); act(d.range ? { ...d, _v: back } : d);
  };
  sync();
}

/** v32.41 (#40): the split troop placement chooser (approved mockup). Mirrors the desktop wiring, but submits
 *  through act(d), which validates the final action against the legal list — so the submitted split must
 *  match a legal descriptor (canonical order, see G.troopChooserCanonical). */
function wireTroopChooser(root, legal, f, after) {
  if (!root) return;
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
        act(d);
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
function openBuildList() {
  const all = G.categorize(mineNow()).build;
  const buys = all.filter(d => d.type === 'BUY_MERCHANT_SHIP');
  const rest = all.filter(d => d.type !== 'BUY_MERCHANT_SHIP');
  if (!rest.length) { if (buys.length) openShipBuy(); return; }
  openList('Build', rest, 'Roads, Walls, the Catapult, and moving a Merchant ship. A saved Road or Wall card builds for free.');
  if (!buys.length) return;
  $('#sheet .sh-body')?.insertAdjacentHTML('afterbegin', `<button type="button" class="btn gold wide" id="mShipBuy">Buy Merchant ship · ${goldPrice(shipCost(st(), data, whoActs(st())))}</button>`);
  const b = $('#mShipBuy'); if (b) b.onclick = () => openShipBuy();
}
/** Buy a Merchant ship: picture, then one of your coastal provinces, then a sea-linked partner. */
function openShipBuy() {
  const cost = shipCost(st(), data, whoActs(st()));   // v32.30 (Q271/Q273): 0 = free for Pompey
  let first = null, second = null;
  const draw = () => {
    const s = st(); const pid = whoActs(s);
    const buys = mineNow().filter(d => d.type === 'BUY_MERCHANT_SHIP');
    const step1 = shipBuyProvinces(s, data, pid);
    if (first && !step1.includes(first)) { first = null; second = null; }
    const step2 = first ? shipBuyProvinces(s, data, pid, first) : [];
    if (second && !step2.includes(second)) second = null;
    const chips = (ids, step, picked) => ids.map(id => `<button type="button" class="btn${id === picked ? ' gold' : ''}" data-ship-step="${step}" data-prov="${id}">${esc(prov(id))}</button>`).join('') || `<p class="note">${step === 1 ? 'No coastal province of yours can take a new ship.' : first ? 'No open sea link from there.' : 'Pick the first province.'}</p>`;
    openSheet('ship', `<div class="sh-head"><h2>Buy a Merchant ship<small>${goldPrice(cost)} · 1 action</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
      <div class="sh-body"><img class="shipart" src="assets/ships/merchant_ship.png" alt="Merchant ship"><p class="note">1 · Your coastal province</p><div class="opts" id="shipStep1">${chips(step1, 1, first)}</div><p class="note">2 · The province it connects to</p><div class="opts" id="shipStep2">${chips(step2, 2, second)}</div></div>
      <div class="sh-foot"><button class="btn gold wide" id="shipConfirm" type="button"${first && second ? '' : ' disabled'}>Buy${cost === 0 ? ' (free)' : ' for ' + cost + ' Gold'}</button></div>`);
    $$('#sheet [data-ship-step]').forEach(b => b.onclick = () => {
      if (b.dataset.shipStep === '1') { if (first !== b.dataset.prov) second = null; first = b.dataset.prov; }
      else second = b.dataset.prov;
      flashToken(b.dataset.prov); draw();
    });
    const ok = $('#shipConfirm');
    if (ok) ok.onclick = () => {
      const [a, b] = first < second ? [first, second] : [second, first];
      const d = buys.find(x => x.action.a === a && x.action.b === b);
      if (!d) return;
      closeSheet(true); act(d);
    };
  };
  draw();
}
/** v31.31 (Update 3): the Buy sheet asks WHAT first, then WHERE — like desktop (openBuy/renderBuy in src/ui/game/app.js).
 *  It walks G.buySteps: step 1 picks the item (prices shown, greyed with a reason), step 2 picks the province, step 3
 *  confirms and pays. The descriptor paid is the same one the old flat list acted on, so the cost (1 action + the Gold
 *  shown) is unchanged. A WHAT choice with exactly one legal province skips step 2 — the province is named on the
 *  confirm step, and Back there returns to step 1. Nothing is spent until Pay is tapped. */
const BUY_ICON = { troop: '🛒', troops2: '🛒', troops3: '🛒', gameCard: '🂠', prestige: '👑' };
let buySel = null;
function openBuy() {
  buySel = { item: null, province: null, skippedWhere: false };
  drawBuy();
}
function drawBuy() {
  const s = st(); const legal = mineNow();
  const m = G.buySteps(s, data, legal);
  let it = buySel.item ? m.items.find(x => x.item === buySel.item) : null;
  if (buySel.item && !it) { buySel = { item: null, province: null, skippedWhere: false }; it = null; }
  const pv = it && buySel.province ? it.provinces.find(x => x.id === buySel.province) : null;
  const stepNo = !it ? 1 : it.provinces.length === 0 ? 3 : !pv ? 2 : 3;
  const n = it?.n ?? 1;
  const what = stepNo === 3 ? it.item === 'prestige' ? '1 Prestige — banked and permanent (22.g)' : it.item === 'gameCard' ? `1 Game Card, paying a troop from ${pv.name}` : pv ? `${n} troop${n === 1 ? '' : 's'} in ${pv.name}` : `${n} troops — choose where they go` : '';   // v32.41 (#40): a pack has no province yet — the chooser follows
  const head = stepNo === 1 ? `Buy<small>${m.gold} Gold · ${m.actionsLeft} action${m.actionsLeft === 1 ? '' : 's'} left · step 1 of 3: what?</small>`
    : stepNo === 2 ? `Buy ${esc(it.name)}<small>step 2 of 3: where does it go?</small>`
    : `Buy ${esc(what)}<small>step 3 of 3: pay</small>`;
  let body = '';
  if (stepNo === 1) {
    body = `<div class="alist">${m.items.map(x => `<button class="arow" data-item="${x.item}"${x.enabled ? '' : ' disabled'}><span class="ic">${BUY_ICON[x.item] ?? '🛒'}</span><span class="t"><b>${esc(x.name)}</b><small>${esc(x.costText)}${x.reason ? ' · ' + esc(x.reason) : ''}</small></span><span class="go">›</span></button>`).join('')}</div>
    <p class="note">Each costs an action unless it says free. A Game Card comes from the deck; 1 Prestige is banked and permanent (22.g).</p>`;
  } else if (stepNo === 2) {
    const q = it.item === 'gameCard' ? 'Which province pays the troop? At least 1 must stay there (17.s, 17.f).' : `Which province gets ${n === 1 ? 'the new troop' : 'all ' + n + ' troops'}?`;
    body = `<p class="note">${q}</p><div class="alist">${it.provinces.map(x => `<button class="arow" data-prov="${x.id}"${x.enabled ? '' : ' disabled'}><span class="t"><b>${esc(x.name)}</b><small>${x.troops} troop${x.troops === 1 ? '' : 's'}${x.reason ? ' · ' + esc(x.reason) : it.item === 'gameCard' ? ` → ${x.troops - 1}` : ` → ${x.troops + n}`}</small></span><span class="go">›</span></button>`).join('')}</div>`;
  } else {
    body = `<p><b>${esc(what)}</b></p><p class="note">${it.item === 'prestige' ? 'Bought Prestige is banked and permanent — it is never lost when the Gold is spent or confiscated (22.g).' : 'No card makes this free, so it is paid in Gold.'} The whole purchase uses 1 of your ${data.rules.actionsPerTurn} actions.</p><p class="note">You have ${m.gold} Gold; ${m.gold - it.cost} left after.</p>`;
  }
  const back = stepNo > 1 ? '<button class="btn" id="buyBack">◀ Back</button>' : '';
  const pay = stepNo === 3 ? `<button class="btn gold wide" id="buyPay">Pay ${it.cost} Gold${it.item === 'gameCard' ? ' + 1 troop' : ''} (1 action) ▶</button>` : '';
  openSheet('buy', `<div class="sh-head"><h2>${head}</h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body">${body}</div>
    <div class="sh-foot">${back}<span class="spacer"></span><button class="btn" data-close>Cancel</button>${pay}</div>`);
  $$('#sheet [data-item]').forEach(b => b.onclick = () => {
    const pick = m.items.find(x => x.item === b.dataset.item); if (!pick?.enabled) return;
    SND.play('button_click');
    buySel = { item: pick.item, province: null, skippedWhere: false };
    const ok = pick.provinces.filter(x => x.enabled);
    if (pick.provinces.length && ok.length === 1) { buySel.province = ok[0].id; buySel.skippedWhere = true; }
    drawBuy();
  });
  $$('#sheet [data-prov]').forEach(b => b.onclick = () => {
    const pick = it.provinces.find(x => x.id === b.dataset.prov); if (!pick?.enabled) return;
    SND.play('province_select'); flashToken(b.dataset.prov);
    buySel.province = pick.id; drawBuy();
  });
  const bk = $('#buyBack'); if (bk) bk.onclick = () => {
    SND.play('button_click');
    if (buySel.province && !buySel.skippedWhere) buySel.province = null;
    else buySel = { item: null, province: null, skippedWhere: false };
    drawBuy();
  };
  const go = $('#buyPay'); if (go) go.onclick = () => {
    if (C.busy) return;
    const m2 = G.buySteps(st(), data, mineNow());
    const it2 = m2.items.find(x => x.item === buySel.item);
    const pv2 = it2 && buySel.province ? it2.provinces.find(x => x.id === buySel.province) : null;
    const d = pv2?.paid ?? it2?.paid;
    if (!d) { SND.play('error_denied'); toast('That purchase is no longer possible.'); closeSheet(true); return; }
    SND.play('button_click'); closeSheet(true); act(d);
  };
}
function openList(title, list, note = '') {
  openSheet('list', `<div class="sh-head"><h2>${esc(title)}<small>${list.length} possible now · each costs an action unless it says free</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body">${rowsHtml(list)}${note ? `<p class="note">${esc(note)}</p>` : ''}</div>`);
  wireRows($('#sheet'), list);
}
/** Attack / Ally / Move: from where, then to where, then how (the engine's builder tree: only legal origins and targets). */
function openMoves(type, from = null) {
  const tree = G.builderTree(mineNow(), type);
  if (!from) {
    const origins = Object.keys(tree);
    if (origins.length === 1) { openMoves(type, origins[0]); return; }
    openSheet('moves', `<div class="sh-head"><h2>${TITLES[type]}: from where?<small>Tap a province here or on the map</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
      <div class="sh-body"><div class="alist">${origins.map(o => `<button class="arow" data-from="${o}"><span class="ic"><span class="sw" style="--c:${cvar(st().provinces[o].owner)};width:16px;height:16px"></span></span><span class="t"><b>${esc(prov(o))}</b><small>${st().provinces[o].troops} troops · ${esc(G.garrisonStayText(st(), data, o))} · to ${Object.keys(tree[o]).map(prov).map(esc).join(', ')}</small></span><span class="go">›</span></button>`).join('')}</div></div>`, { half: true });
    $$('#sheet [data-from]').forEach(b => b.onclick = () => openMoves(type, b.dataset.from));
    return;
  }
  const list = Object.values(tree[from] ?? {}).flat();
  const dests = [...new Set(list.map(d => d.action.to ?? d.action.target).filter(Boolean))];
  const stay = [G.garrisonStayText(st(), data, from), ...dests.map(id => G.garrisonStayText(st(), data, id))].filter(Boolean).join(' ');
  openSheet('moves', `<div class="sh-head"><h2>${TITLES[type]} from ${esc(prov(from))}<small>${list.length} possible · the engine's legal moves only</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body">${stay ? `<p class="note garrison-note" id="garStay">${esc(stay)}</p>` : ''}${rowsHtml(list)}</div>`, { half: true });
  wireRows($('#sheet'), list);
}
function openCards() {
  const s = st(); const h = G.handFor(s, data, C.viewer); const legal = mineNow();
  const p = h.owner ? G.playerById(s, h.owner) : null;
  const row = (c, tag = '') => {
    const pv = G.cardPlayView(s, data, legal, c.uid); const sell = legal.find(d => d.type === 'SELL_CARD' && d.action.cardUid === c.uid);
    const plays = legal.filter(d => (d.type === 'PLAY_CARD' || d.type === 'USE_SAVED_RESOURCE') && d.action.cardUid === c.uid);
    const why = !plays.length ? (G.cardBlockReason(s, data, h.owner, c.uid) ?? (c.battle ? 'A Battle Card: commit it in a battle (18.i).' : pv.reason ?? 'Not playable now.')) : '';
    return `<div class="cardrow" data-uid="${c.uid}"><img src="${attr(img(c.art))}" alt=""><div class="t"><b>${tag}${esc(c.name)}</b>${c.subtitle ? `<i>${esc(c.subtitle)}</i> ` : ''}${esc(c.text)}${why ? `<div class="note" style="margin-top:4px">${esc(why)}</div>` : ''}
      <div class="btns">${plays.length ? `<button class="btn gold" data-play="${c.uid}">${plays.length === 1 ? 'Play it' : `Play: choose (${plays.length})`}</button>` : ''}${sell ? `<button class="btn" data-sell="${c.uid}">Sell +${sellGold(s, data, whoActs(s), c.uid)} Gold</button>` : ''}</div></div></div>`;
  };
  openSheet('cards', `<div class="sh-head"><h2>${p ? `${esc(p.name)}'s hand` : 'Hands'}<small>${p ? `Only ${esc(p.name)} may look · ${h.cards.length} card(s)` : 'AI hands are always hidden'}</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body">${G.cardSlotNote(s) ? `<p class="note" id="extraPlayNote"><b>${esc(G.cardSlotNote(s))}</b></p>` : ''}${h.cards.length ? h.cards.map(c => row(c)).join('') : '<p class="note">No cards in hand.</p>'}${h.saved.map(c => row(c, 'saved: ')).join('')}${h.inPlay.map(c => row(c, 'in play: ')).join('')}${p ? stolenSection(p) : ''}
    <p class="note">${s.players.filter(x => x.id !== h.owner).map(x => `${esc(x.name)}: ${G.handCount(x)} card(s), hidden`).join(' · ')}</p></div>`);
  $$('#sheet .cardrow').forEach(row => row.onclick = ev => {
    if (ev.target.closest('button')) return;
    const why = row.querySelector('.note')?.textContent;
    if (!why) return;
    const f = topFrame(st());
    if (f && (f.kind === 'roll' || f.kind === 'draw')) { SND.play('error_denied'); toast(why); }
  });
  $$('#sheet [data-play]').forEach(b => b.onclick = () => { const uid = b.dataset.play; const ds = mineNow().filter(d => (d.type === 'PLAY_CARD' || d.type === 'USE_SAVED_RESOURCE') && d.action.cardUid === uid); if (ds.length === 1) { closeSheet(true); act(ds[0]); } else openCardTargets(uid, ds); });
  $$('#sheet [data-sell]').forEach(b => b.onclick = () => { const d = mineNow().find(x => x.type === 'SELL_CARD' && x.action.cardUid === b.dataset.sell); if (d) { closeSheet(true); SND.play('gold_gain'); act(d); } });
}
/** v31.24 (Update 4): pick which of your provinces attacks the target — then the normal troops step takes over. */
function openAttackOrigins(target, origins) {
  const s = st(); const me = whoActs(s);
  const tree = G.builderTree(mineNow(), 'ATTACK');
  openSheet('attackfrom', `<div class="sh-head"><h2>Attack ${esc(prov(target))} from…<small>Pick one of your provinces that can attack it</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body"><div class="alist">${origins.map(o => {
      const p = s.provinces[o]; const sea = data.provincesById[o].sea.includes(target);
      const g = G.playerById(s, me)?.general?.at === o;
      return `<button class="arow" data-origin="${attr(o)}"><span class="ic">⚔</span><span class="t"><b>${esc(prov(o))}</b><small>${p.troops} troops${sea ? ' · by sea' : ''}${g ? ` · ${esc(data.generalsById[G.playerById(s, me).general.id]?.name ?? 'general')} here` : ''}</small></span><span class="go">›</span></button>`;
    }).join('')}</div></div>`, { half: true });
  $$('#sheet [data-origin]').forEach(b => b.onclick = () => {
    const from = b.dataset.origin;
    const list = (tree[from]?.[target] ?? []);
    openSheet('attacktroops', `<div class="sh-head"><h2>Attack ${esc(prov(target))} from ${esc(prov(from))}<small>How many troops, and with the general?</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
      <div class="sh-body">${rowsHtml(list)}</div>`, { half: true });
    wireRows($('#sheet'), list);
  });
}
function openProvince(id, refresh = false) {
  const s = st(); const p = s.provinces[id]; const def = data.provincesById[id]; const legal = mineNow();
  const m = G.shownMin(s, data, id); const under = G.displayUnderGarrisoned(s, data, id);   // v31.30 (Update 4): one helper — allied below its shown minimum counts too
  const here = G.provinceSheetActs(legal, id);   // v31.31 (Updates 4–5): no ATTACK rows (use "Attack here from …" below) and no Assassin! rows (play the card from your hand); Revolt!/Bribe/Ally/Move stay
  // v31.24 (Update 4): target-first attack — "Attack here from ..." when at least one of your provinces can attack this one.
  const atkOrigins = G.attackOriginsForTarget(legal, id);
  const owner = p.owner ? pn(p.owner) : null;
  const nb = [...def.land.map(x => [x, 'land']), ...def.sea.map(x => [x, 'sea'])];
  const gens = s.players.filter(pl => pl.general?.at === id).map(pl => data.generalsById[pl.general.id].name); const reach = reachFrom(id, legal);
  const html = `<div class="sh-head"><span class="sw" style="--c:${p.owner ? cvar(p.owner) : id === 'roma' ? 'var(--roma)' : 'var(--native)'};width:16px;height:16px"></span><h2>${esc(def.name)}<small>${id === 'carthage' && s.carthage?.neutral ? "Under Roma's control" : owner ? `${esc(owner)}'s province` : id === 'roma' ? 'Roma · no holder' : 'Unowned · natives'} · number ${p.number ?? '–'} · reward ${esc(p.reward ?? '–')}</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body" id="provBody" data-id="${id}">
      <div class="stats"><div class="stat"><small>Troops</small><b>${p.owner || id === 'roma' ? p.troops : '–'}</b></div><div class="stat"><small>Natives</small><b>${p.native.count === null ? (id === 'roma' ? '–' : '?') : `${p.native.present}/${p.native.count}`}</b></div><div class="stat"><small>Min garrison</small><b class="${under ? 'warn' : 'ok'}">${m ? m.min : '–'}${p.owner ? (under ? ' ✗' : ' ✓') : ''}</b></div></div>
      <div class="chips" style="margin-bottom:4px"><span class="pchip">🧱 ${p.walls?.length ? 'Wall — all sides (19.k)' : 'No wall'}</span><span class="pchip">🛣 ${p.road ? 'Road' : 'No road'}</span><span class="pchip">⚑ ${gens.length ? esc(gens.join(', ')) + ' here' : 'No general'}</span><span class="pchip">${esc(p.status)}</span>${G.revoltRiskTip(s, data, id) ? `<span class="pchip revolt-risk" title="Revolt! (18.m)">⚠ ${esc(G.revoltRiskTip(s, data, id))}</span>` : ''}${under && p.owner ? `<span class="pchip">⚠ ${esc(G.underGarrisonTip(s, data, id))}</span>` : ''}${id === 'carthage' && s.carthage?.neutral ? (s.carthage?.destroyedForGood ? '<span class="pchip">🏛 Under Roma\'s control · destroyed for good: no decrees until Roma falls (16.o)</span>' : '<span class="pchip">🏛 Under Roma\'s control (16.n)</span>') : ''}</div>
      <div class="sec">Borders (⚓ by sea)</div>
      <div class="chips" id="provBorders">${nb.map(([x, k]) => { const o = s.provinces[x].owner; const t = reach.has(x); return `<button class="pchip${t ? ' tg' : ''}" data-goprov="${attr(x)}" aria-label="Open ${attr(prov(x))}"><span class="sw" style="--c:${o ? cvar(o) : x === 'roma' ? 'var(--roma)' : 'var(--native)'}"></span>${esc(prov(x))}${k === 'sea' ? ' ⚓' : ''}<small>${o || x === 'roma' ? s.provinces[x].troops : s.provinces[x].native.present ?? '?'}</small></button>`; }).join('')}</div>
      ${reach.size ? `<p class="note" style="margin:6px 2px 0">Gold ring = you can attack, ally with or move there from ${esc(def.name)} now (it glows on the map).</p>` : ''}
      <div class="sec">${here.length ? `What you can do here (${here.length})` : 'Nothing to do here right now'}</div>
      ${here.length ? rowsHtml(here) : `<p class="note">${legal.length ? 'Your possible moves are on the action bar.' : C.busy ? 'Wait a moment…' : 'It is not your move.'}</p>`}
      ${atkOrigins.length ? `<div class="sec">Attack here</div><button class="arow" id="atkHere" style="width:100%"><span class="ic">⚔</span><span class="t"><b>Attack here from …</b><small>${atkOrigins.length} of your provinces can attack ${esc(def.name)}</small></span><span class="go">›</span></button>` : ''}
    </div>`;
  if (refresh && sheetKind === 'province') { $('#sheet').innerHTML = '<div class="handle"><i></i></div>' + html; $$('#sheet [data-close]').forEach(b => b.onclick = () => closeSheet()); }
  else openSheet('province', html, { half: true });
  wireRows($('#sheet'), here);
  { const ah = $('#atkHere'); if (ah) ah.onclick = () => openAttackOrigins(id, atkOrigins); }
  $$('#provBorders [data-goprov]').forEach(b => b.onclick = () => tokenTap(b.dataset.goprov));
  const [fx, fy] = [def.token.x / data.map.map.tokenSpace.w, def.token.y / data.map.map.tokenSpace.h];
  if (!refresh) requestAnimationFrame(() => MV.reveal(fx, fy, matchMedia('(orientation: portrait)').matches ? $('#sheet').offsetHeight - $('#acts').offsetHeight - 50 : 0));
}
/** The generic prompt sheet: every frame without a sheet of its own (setup choices, battle cards, perks, responses, placements...)
 *  lists its legal moves, so a prompt can never leave the phone stuck. Map-pick frames open it half-height: tap a row or the map. */
function openAsk(auto = false) {
  const s = st(); const f = topFrame(s); const legal = mineNow(); if (!f || !legal.length) return;
  if (s.battle && !G.skipBattleUi(s, s.battle.att.player, s.battle.def.player)) { battleOff = null; openBattle(); return; }   // v30.1: a battle's prompts are answered inside the battle sheet
  const half = pickFrames.includes(f.kind); const g = gateFor(whoActs(s));
  const kind = f.kind === 'responseWindow' ? f.window : f.kind;
  openSheet('ask', `<div class="sh-head"><h2>${esc(G.frameTitle(s, data))}<small>${esc(pn(whoActs(s)))} · ${esc(G.describePrompt(s, data).replace(/^.*?: /, ''))}</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Hide for now">✕</button></div>
    <div class="sh-body" id="askBody" data-ask="${attr(kind)}">${gateNote(g)}${askBody(s, f, legal, g)}${half ? '<p class="note">You can also tap a glowing province on the map.</p>' : ''}<p class="note">Hidden for now? The gold “Answer” button opens this again.</p></div>`, { half });
  wireRows($('#sheet'), legal);
  if (f.kind === 'placeSurvivors') wireSurvivors($('#sheet'), legal, G.survivorsSplit(s, data, f), () => closeSheet(true));   // v31.22
  if (f.kind === 'placeTroops') wireTroopChooser($('#tcBox'), legal, f, () => closeSheet(true));   // v32.41 (#40)
  $$('#sheet [data-ai]').forEach(b => b.onclick = () => { closeSheet(true); act(legal[+b.dataset.ai]); });
  $$('#sheet [data-ak]').forEach(b => b.onclick = () => { const d = legal.find(x => G.descKey(x) === b.dataset.ak); if (d) { closeSheet(true); act(d); } });
  document.body.dataset.askFrame = f.id;
}
function autoAsk(s, legal) {
  const f = topFrame(s);
  if (!f || !legal.length || C.busy || s.battle || popKind || ['roll', 'draw'].includes(f.kind)) return;
  const key = f.id + '|' + C.viewer; if (askSeen === key) return; askSeen = key;
  if (!sheetKind || sheetKind === 'ask') setTimeout(() => { if (topFrame(st())?.id === f.id && !C.busy) openAsk(true); }, 0);
}
// v30.3: the log view: grouped by turn (newest first), filters (All, Battles, Cards, Rolls, a seat's own lines) and "Show older". The lines
// are G.logFor's (the desktop's log: public, plus this seat's own private Horn line); the turn and kind come from the same events.
const LOG_KINDS = [['all', 'All'], ['battle', '⚔ Battles'], ['card', '🂠 Cards'], ['roll', '🎲 Rolls'], ['mine', '👤 Mine']];
const logKind = t => (/battle|attack|retreat|conquer|decree|fled|horn|survivor/i.test(t) ? 'battle' : /card|displeased|assassin|bribe|resource|sell/i.test(t) ? 'card' : /dice|roll|revolt/i.test(t) ? 'roll' : 'other');
let logFilter = 'all', logLimit = 150;
function logRows(s, limit) {
  const lines = G.logFor(s, data, limit, C.viewer, { uiLabel: C.uiLabel });
  const raw = s.log.slice(-limit * 2).filter(e => e.type !== 'actionSpent' && !(e.type === 'hornSkipped' && !(C.viewer && e.privTo?.includes(C.viewer) && e.priv))).reverse().slice(0, limit);
  return lines.map((l, i) => ({ ...l, turn: raw[i]?.turn ?? 0, kind: logKind(raw[i]?.type ?? ''), actor: raw[i]?.actor ?? null }));
}
function openLog(refresh = false) {
  const s = st(); const all = logRows(s, logLimit); const me = C.viewer;
  const rows = all.filter(l => logFilter === 'all' || (logFilter === 'mine' ? l.actor && l.actor === me : l.kind === logFilter));
  let lastT = null; const out = [];
  for (const l of rows) {
    if (l.turn !== lastT) { lastT = l.turn; out.push(`<li class="lt" data-turn="${l.turn}"><b>${l.turn ? `Turn ${l.turn}` : 'Setup'}</b></li>`); }
    out.push(`<li class="${l.cls}" data-kind="${l.kind}"><span class="sw" style="--c:${l.cls === 'sys' ? 'var(--muted)' : `var(--${l.cls})`}"></span><span>${esc(l.text)}${l.rule ? ` <small style="width:auto">${esc(l.rule)}</small>` : ''}</span></li>`);
  }
  const more = s.log.length > logLimit * 2 || all.length >= logLimit;
  const body = `<div class="seg logf" id="logFilter" role="group" aria-label="Show">${LOG_KINDS.filter(([k]) => k !== 'mine' || me).map(([k, t]) => `<button data-lf="${k}" class="${logFilter === k ? 'on' : ''}" aria-pressed="${logFilter === k}">${t}</button>`).join('')}</div>
    <ul class="loglist" id="log">${out.join('') || '<li class="sys"><span>Nothing of this kind yet.</span></li>'}</ul>${more ? '<button class="btn wide" id="logMore" style="margin-top:8px;width:100%">Show older lines</button>' : ''}`;
  const html = `<div class="sh-head"><h2>Game log<small>newest first · what everyone may see</small></h2><button class="btn sm" id="bExportLog" type="button">Export complete game log</button><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body" id="logBody">${body}</div>`;
  if (refresh) { const b = $('#logBody'); if (b) { const top = b.scrollTop; b.innerHTML = body; b.scrollTop = top; wireLog(); } return; }
  openSheet('log', html, { side: true }); wireLog();
}
function showHowToWin() {
  const w = G.HOW_TO_WIN;
  openSheet('how', `<div class="sh-head"><h2>${esc(w.title)}</h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div><div class="sh-body">${w.paragraphs.map(p => `<p>${esc(p)}</p>`).join('')}<p><b>${esc(w.prestige)}</b></p></div><div class="sh-foot"><button class="btn gold wide" data-close>Close</button></div>`);
}
/** v31.24 (Update 1): the player-facing changelog — plain-language version history, newest first, same data file as the desktop. */
let changelogCache = null;
async function showChangelog() {
  let entries = changelogCache;
  if (!entries) {
    try {
      const r = await fetch('data/changelog.json', { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      entries = await r.json(); changelogCache = entries;
    } catch (e) {
      openSheet('changelog', `<div class="sh-head"><h2>What's New</h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div><div class="sh-body"><p>Could not load the changelog (${esc(e.message)}).</p></div>`);
      return;
    }
  }
  const body = entries.map(en => `<h3 style="margin:12px 0 2px">v${esc(en.version)} · ${esc(en.title)}</h3><p class="small" style="margin:0 0 4px;color:var(--ink2)">${esc(en.date ?? '')}</p><ul class="rolllines">${en.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>${en.note ? `<p class="small" style="color:var(--ink2)">${esc(en.note)}</p>` : ''}`).join('');
  openSheet('changelog', `<div class="sh-head"><h2>What's New<small>What changed in each version, in plain language</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div><div class="sh-body"><p class="small">The record starts at v31.9.</p>${body}</div><div class="sh-foot"><button class="btn gold wide" data-close>Close</button></div>`);
}
function exportFullLog() {
  if (!C.S) { toast('No game to export yet'); return; }
  const exp = G.fullLogText(st(), data, { uiLabel: C.uiLabel });
  const name = `imperator-log-${st().gameId ?? 'game'}.txt`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exp.text], { type: 'text/plain' })); a.download = name; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast(`Exported ${exp.count} log lines`);
}
function wireLog() {
  const ex = $('#bExportLog'); if (ex) ex.onclick = () => exportFullLog();
  $$('#logFilter [data-lf]').forEach(b => b.onclick = () => { logFilter = b.dataset.lf; SND.play('button_click'); openLog(true); $('#logBody').scrollTop = 0; });
  const m = $('#logMore'); if (m) m.onclick = () => { logLimit += 150; openLog(true); };
}
const SPEEDS = [['1.6', 'Slow'], ['1', 'Normal'], ['0.35', 'Fast'], ['0.05', 'Instant']];
/** v31.27 (Update 2): the player chat — Menu → 💬 Chat opens this sheet (the phone has no Which Die? panel to replace).
 *  Same rules as the desktop panel: in-game only, ephemeral (never the log, never a save, a new game starts empty);
 *  online the host relays every line to every screen; a guest renders its own line when the host broadcasts it back.
 *  Hot-seat: the shared screen, sender = the player whose turn/view it is (meNow). Solo vs AI: the box stays visible
 *  but disabled, with a note. Emoji taps send at once; an emoji-only line renders big. */
let chatLog = Chat.createChatLog();
let chatRendered = -1, chatSoloShown = null;
const chatSolo = () => !C.S || G.humans(st()).length < 2;
function addChat(m) { if (chatLog.add(m)) renderChatList(); }
function sendChat(text) {
  const clean = Chat.cleanChatText(text);
  if (!clean || !C.S || chatSolo()) return false;
  const me = C.NET?.me ?? meNow(st());
  const m = Chat.makeChatMessage({ from: me ?? null, name: G.nameOf(st(), me), text: clean });
  if (C.NET?.role === 'host') { addChat(m); C.NET.room.broadcastChat(m); return true; }
  if (C.NET?.role === 'guest') return NETG.chat(clean);   // the line renders when the host broadcasts it back
  addChat(m); return true;   // hot-seat: the shared screen
}
function chatListHtml() {
  const s = C.S ? st() : null;
  if (!chatLog.list.length) return '<p class="note">No messages yet — say hello, or tap an emoji below.</p>';
  return chatLog.list.map(m => m.emoji
    ? `<div style="line-height:1.4;margin:2px 0"><b style="color:var(--${s ? col(m.from) : 'p1'})">${esc(m.name)}</b> <span style="font-size:1.7em;line-height:1">${esc(m.text)}</span></div>`
    : `<div style="line-height:1.35;margin:2px 0"><b style="color:var(--${s ? col(m.from) : 'p1'})">${esc(m.name)}</b> <span>${esc(m.text)}</span></div>`).join('');
}
function renderChatList() {
  const list = $('#mChatList'); if (!list) return;
  const solo = chatSolo();
  if (chatRendered === chatLog.version && chatSoloShown === solo) return;
  chatRendered = chatLog.version; chatSoloShown = solo;
  list.innerHTML = chatListHtml();
  list.scrollTop = list.scrollHeight;
  const inp = $('#mChatInput'), btn = $('#mChatSend'), em = $('#mChatEmojis'), note = $('#mChatNote');
  if (inp) inp.disabled = solo;
  if (btn) btn.disabled = solo;
  if (em) em.style.opacity = solo ? '0.4' : '';
  if (note) { note.hidden = !solo; if (solo) note.textContent = 'Only you in this game — chat needs another human player (online or pass-and-play).'; }
}
function openChat() {
  if (!inGame()) return;
  openSheet('chat', `<div class="sh-head"><h2>💬 Chat<small>in-game only · not saved</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body"><div id="mChatList" style="min-height:120px;max-height:46vh;overflow-y:auto"></div>
    <div id="mChatEmojis" style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">${Chat.CHAT_EMOJIS.map(e => `<button type="button" data-emoji="${e}" aria-label="Send ${e}" style="font-size:1.5em;line-height:1;padding:4px 8px">${e}</button>`).join('')}</div>
    <p class="note" id="mChatNote" hidden></p></div>
    <div class="sh-foot"><input id="mChatInput" type="text" maxlength="200" placeholder="Message the other players…" autocomplete="off" style="flex:1;min-width:0"><button class="btn gold" id="mChatSend">Send</button></div>`);
  chatRendered = -1; renderChatList();
  $$('#mChatEmojis [data-emoji]').forEach(b => b.onclick = () => { if (sendChat(b.dataset.emoji)) SND.play('button_click'); });
  const go = () => { const inp = $('#mChatInput'); if (inp && sendChat(inp.value)) { inp.value = ''; SND.play('button_click'); } };
  $('#mChatSend').onclick = go;
  $('#mChatInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
}
function openMenu() {
  // v30.3: grouped (Game, Settings, View); a guest (v30.2) has nothing to save, load or pause: the host keeps the game
  const sec = (t, items) => `<div class="sec">${t}</div><div class="alist">${items.map(([k, t2, sub]) => `<button class="arow" data-m="${k}"><span class="t"><b>${t2}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`).join('')}</div>`;
  const game = isGuest() ? [['chat', '💬 Chat', 'messages to the other players'], ['decks', '🂠 The decks', 'every card in each deck · cards left'], ['whatsnew', "📰 What's New", 'what changed in each version']]
    : [['chat', '💬 Chat', 'messages to the other players'], ['save', '💾 Save…', 'on this phone (3 slots) or as a file'], ['load', '📂 Load…', 'a saved game, the autosave or a file'], ['decks', '🂠 The decks', 'every card in each deck · cards left'], ['whatsnew', "📰 What's New", 'what changed in each version'], ...(C.S && st().phase !== 'finished' ? [['pause', C.aiPaused ? '▶ Resume the AI' : '⏸ Pause the AI', '']] : [])];
  const speed = `<div class="seg" id="mnSpeed" role="group" aria-label="AI and animation speed">${SPEEDS.map(([v, t]) => `<button data-speed="${v}" class="${String(C.speed) === v ? 'on' : ''}" aria-pressed="${String(C.speed) === v}">${t}</button>`).join('')}</div>`;
  // v31.31 (Update 1): the View section is for everyone — a guest used to get an 'Online' section instead of 'View' and so had
  // no Prov Numbers toggle at all, and nobody on mobile had the links / min-garrison toggles. The view-switch rows stay
  // host/local only: a guest switching views mid-game would drop out of the room.
  const view = [['provnum', `${G.showProvNumbersOn() ? '✓ ' : ''}Show Prov Numbers`, 'Game Roll number on each province'],
    ['links', `${G.showLinksOn() ? '✓ ' : ''}Show links`, 'land and sea connections on the map'],
    ['mingarr', `${G.showMinGarrisonOn() ? '✓ ' : ''}Min garrison on map`, 'minimum garrison under each province']];
  const viewItems = isGuest() ? view : [['desktop', '🖥 Use desktop view', ''], ['auto', '↺ Automatic view', 'phone → mobile, computer → desktop'], ...view];
  openSheet('menu', `<div class="sh-head"><h2>Menu<small>${esc(C.uiLabel)}</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body menu">${sec('Game', game)}
      ${sec('Settings', [['sound', SND.isOn() ? '🔇 Sound off' : '🔊 Sound on', '']])}<div class="note" style="margin:8px 2px 4px">AI and animation speed</div>${speed}
      ${isHost() ? sec('Online', [['room', '🌐 Room and link', `room ${C.NET.code} · send it to the other players`]]) : ''}
      ${sec('View', viewItems)}
      ${isGuest() ? sec('Online', [['leave', '🚪 Leave the online game', `room ${C.NET.code}`]]) : `${sec('New', [['new', isHost() ? '⟲ End hosting, new game' : '⟲ New game', isHost() ? 'the other players are told; Resume reopens the room' : 'this game stays in Resume']])}`}
      <p class="note">${isGuest() ? `Online game, room ${esc(C.NET.code)}: the host keeps the game. Reloading this page puts you back in your seat.` : isHost() ? `This phone hosts room ${esc(C.NET.code)}: the game is saved after every move, with the room, so Resume (or a save) reopens it for the same players.` : 'The game is saved after every move: switching views or reloading keeps it (Resume).'}</p></div>`);
  $$('#sheet [data-speed]').forEach(b => b.onclick = () => { C.speed = Number(b.dataset.speed) || 1; try { localStorage.setItem('imperator.speed', String(C.speed)); } catch { /* */ } SND.play('button_click'); $$('#sheet [data-speed]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); });
  $$('#sheet [data-m]').forEach(b => b.onclick = () => {
    const k = b.dataset.m; closeSheet(true);
    if (k === 'chat') openChat();
    else if (k === 'save') openSaves('save');
    else if (k === 'load') openSaves('load');
    else if (k === 'decks') openDecks();
    else if (k === 'whatsnew') showChangelog();   // v31.38 (Update 1): the top bar is crowded, so What's New lives in Menu → Game
    else if (k === 'pause') { C.aiPaused = !C.aiPaused; render(); schedule(); }
    else if (k === 'sound') SND.toggle();
    else if (k === 'provnum') { G.setShowProvNumbers(!G.showProvNumbersOn()); if (C.S) render(); openMenu(); }   // v31.30 (Update 5): mobile has no map-tools bar, so the toggle lives in Menu → View; same localStorage key as desktop
    else if (k === 'links') { G.setShowLinks(!G.showLinksOn()); if (C.S) render(); openMenu(); }   // v31.31 (Update 1): same pattern — re-render applies the overlay class, reopening the menu refreshes the ✓
    else if (k === 'mingarr') { G.setShowMinGarrison(!G.showMinGarrisonOn()); if (C.S) render(); openMenu(); }   // v31.31 (Update 1): re-render applies the "min N" labels
    else if (k === 'room') roomSheet();
    else if (k === 'new' || k === 'leave') askLeave();   // v30.5 (Q181): the same question as the back button
    else if (k === 'desktop' || k === 'auto') { if (isHost() && !window.confirm('Switch views? The other players are told the host left; the desktop view can resume the online game from its autosave.')) return; autosave(); goView(k); }
  });
}
function displeasedAlert(f) {
  const s = st(); const p = G.playerById(s, f.player); const can = C.displeasedDraw(f);
  SND.play('error_denied');
  return new Promise(res => {
    if (popDone) closePop();
    const el = $('#pop'); popKind = 'displeased'; popSticky = true; el.className = 'sheet pop'; el.dataset.kind = 'displeased'; el.dataset.sticky = '1';
    el.innerHTML = `<div class="handle"><i></i></div>${whoBar(f.player, 'must draw')}<div class="sh-head"><h2>⚠ Rome is displeased<small>${esc(p?.name ?? f.player)} must draw a Rome Is Displeased card</small></h2></div>
      <div class="sh-body"><div class="pophero"><img src="${attr(img('back.displeased'))}" alt=""></div><p class="note" style="text-align:center">${esc(G.displeasedReason(s, data, f.player))}</p></div>
      <div class="sh-foot">${can ? '<button class="btn red wide" id="dispDraw">Draw the card now</button>' : ''}<button class="btn gold wide" id="dispOk">OK, I understand</button></div>`;
    $('#popScrim').classList.add('on'); requestAnimationFrame(() => el.classList.add('on')); document.body.dataset.popup = 'displeased';
    const done = v => { closePop(); res(v); };
    $('#dispOk').onclick = () => done(false); const d = $('#dispDraw'); if (d) d.onclick = () => done(true);
  });
}
function showGameOver() {
  const s = st(); if (s.phase !== 'finished' || overShown) return; overShown = true;
  const w = G.playerById(s, s.winner); SND.play(G.soundsFor({ type: 'gameWon', pub: { player: s.winner } }, s)[0]);
  const won = [...s.log].reverse().find(e => e.type === 'gameWon' && e.pub.player === s.winner);
  const how = `${w.prestige} Prestige`;
  const rows = [...s.players].sort((a, b) => b.prestige - a.prestige).map(p => `<tr><td><span class="sw" style="--c:var(--${col(p.id)})"></span> ${esc(p.name)}</td><td>${p.prestige}</td><td>${ownedBy(s, p.id).length}</td><td>${totalTroops(s, p.id)}</td><td>${p.gold}</td></tr>`).join('');
  const vic = w.general ? img('ui.victory_' + w.general.id + '_mobile') : null;   // v31.34 (Update 2): the winner's own victory image, on top (portrait art capped so the table stays reachable); a missing file hides itself
  openSheet('over', `${vic ? `<img src="${vic}" alt="" style="width:100%;max-height:320px;object-fit:cover;object-position:center top;display:block" onerror="this.style.display='none'">` : ''}<div class="sh-head"><h2>IMPERATOR!<small id="winnerName">${esc(w.name)} wins with ${esc(how)} on turn ${s.turn.number}</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Look at the board">✕</button></div>
    <div class="sh-body over"><table><tr><th>Player</th><th>⭐</th><th>Prov.</th><th>⚔</th><th>💰</th></tr>${rows}</table></div>
    <div class="sh-foot"><button class="btn gold wide" id="ovNew">New game</button><button class="btn wide" data-close>Look at the board</button></div>`);
  document.body.dataset.over = s.winner; $('#ovNew').onclick = () => toStart();
}
/**
 * v30.1: the Assassin as the desktop's step flow (v28 item 4), in a sheet: 1. a province -> 2. how many to kill there -> 3. with 1, the
 * second province -> confirm. Only the engine's legal targets; Back and Cancel on every step; nothing is played until the last button.
 */
function openAssassinFlow(uid, list) {
  const s = st(); const nm = data.cardDefsById.assassin?.name ?? 'Assassin!';
  const acts = list.filter(d => d.action.kills);
  const k = Math.max(...acts.map(d => d.action.kills.reduce((t, x) => t + x.n, 0)));
  const provs = [...new Set(acts.flatMap(d => d.action.kills.map(x => x.province)))];
  const find = kills => acts.find(d => d.action.kills.length === kills.length && kills.every(x => d.action.kills.some(y => y.province === x.province && y.n === x.n)));
  const whose = id => { const p = s.provinces[id]; return p.owner ? `${pn(p.owner)}${p.status === 'allied' ? ' (allied)' : ''}` : 'natives'; };
  const troops = id => { const p = s.provinces[id]; return p.owner ? p.troops : (p.native.present ?? 0); };
  const row = (id, a) => `<button class="arow as-prov" ${a}><span class="ic"><span class="sw" style="--c:${s.provinces[id].owner ? cvar(s.provinces[id].owner) : 'var(--native)'};width:16px;height:16px"></span></span><span class="t"><b>${esc(prov(id))}</b><small>${esc(whose(id))} · ${troops(id)} troops</small></span><span class="go">›</span></button>`;
  let z = { step: 'first', a: null, n: null, b: null };
  const g = gateFor(whoActs(s));
  const draw = () => {
    const { step, a, n, b } = z; let body = '', go = '';
    const of = k === 2 ? 3 : 2;
    if (step === 'first') body = `<p class="note">Step 1 of ${of}: choose a province to strike. ${k === 2 ? 'The Assassin kills 2 troops: 2 in one province, or 1 each in two provinces' : 'The Assassin kills 1 troop (only 1 can be killed now)'}; at least 1 troop always stays (18.e). Only legal targets are shown.</p><div class="alist">${provs.map(id => row(id, `data-as-first="${attr(id)}"`)).join('')}</div>`;
    else if (step === 'count') {
      const opts = [find([{ province: a, n: 2 }]) ? 2 : null, acts.some(d => d.action.kills.length === 2 && d.action.kills.some(x => x.province === a)) ? 1 : null].filter(Boolean);
      body = `<p class="note">Step 2 of 3: how many troops to kill in <b>${esc(prov(a))}</b> (${troops(a)} troops)?</p><div class="alist as-count">${opts.map(m => `<button class="arow" data-as-n="${m}"><span class="ic">🗡</span><span class="t"><b>${m === 2 ? 'Kill 2 here' : 'Kill 1 here'}</b><small>${m === 2 ? 'both kills in this province' : 'then choose a second province'}</small></span><span class="go">›</span></button>`).join('')}</div>`;
    } else if (step === 'second') {
      const partners = provs.filter(id => id !== a && find([{ province: a, n: 1 }, { province: id, n: 1 }]));
      body = `<p class="note">Step 3 of 3: 1 troop dies in <b>${esc(prov(a))}</b>. Choose the province for the second kill.</p><div class="alist">${partners.map(id => row(id, `data-as-second="${attr(id)}"`)).join('')}</div>`;
    } else {
      z.kills = n === 2 || k === 1 ? [{ province: a, n: k === 1 ? 1 : 2 }] : [{ province: a, n: 1 }, { province: b, n: 1 }];
      body = `<p class="as-sum" id="asSum">Kill <b>${z.kills.map(x => `${x.n} in ${esc(prov(x.province))}`).join('</b> and <b>')}</b>.</p><p class="note">The card is spent when you press Play.</p>`;
      go = `<button class="btn gold wide" id="asGo"${g.live ? '' : ' disabled'}>Play ${esc(nm)} ▶</button>`;
    }
    openSheet('assassin', `<div class="sh-head"><img src="${attr(img('card.assassin'))}" alt="" style="width:34px;border-radius:4px"><h2>${esc(nm)}<small>${esc(pn(whoActs(s)))} · choose the targets</small></h2></div>
      <div class="sh-body" id="assassinFlow" data-step="${step}">${gateNote(g)}${body}</div>
      <div class="sh-foot"><button class="btn" id="asBack">◀ Back</button><button class="btn" id="asCancel">Cancel</button>${go}</div>`, { sticky: true });
    $$('#sheet [data-as-first]').forEach(x => x.onclick = () => { SND.play('province_select'); flashToken(x.dataset.asFirst); z = { step: k === 2 ? 'count' : 'confirm', a: x.dataset.asFirst, n: k === 2 ? null : 1, b: null }; draw(); });
    $$('#sheet [data-as-n]').forEach(x => x.onclick = () => { SND.play('province_select'); z = { ...z, n: +x.dataset.asN, step: +x.dataset.asN === 2 ? 'confirm' : 'second' }; draw(); });
    $$('#sheet [data-as-second]').forEach(x => x.onclick = () => { SND.play('province_select'); flashToken(x.dataset.asSecond); z = { ...z, b: x.dataset.asSecond, step: 'confirm' }; draw(); });
    $('#asCancel').onclick = () => closeSheet();
    $('#asBack').onclick = () => {
      if (z.step === 'first') { openCards(); return; }
      if (z.step === 'count') z = { step: 'first', a: null, n: null, b: null };
      else if (z.step === 'second') z = { ...z, step: 'count', n: null };
      else z = k === 1 ? { step: 'first', a: null, n: null, b: null } : z.n === 2 ? { ...z, step: 'count', n: null } : { ...z, step: 'second', b: null };
      draw();
    };
    const gb = $('#asGo'); if (gb) gb.onclick = () => { const d = find(z.kills); if (!d) return; closeSheet(true); act(d); };
  };
  draw();
}
/**
 * Sneak Attack from the Sea! as the desktop's step flow (18.z), in a sheet: 1. coastal origin -> 2. any coastal target -> 3. troops (+ general) -> Play.
 * Only the engine's legal pairs; Back and Cancel on every step; nothing is played until the last button.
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
  const troops = id => { const p = s.provinces[id]; return p.owner ? p.troops : (p.native.present ?? p.native.count ?? 0); };
  const unrolled = id => { const p = st().provinces[id]; return !p.owner && p.native.rolled === null && id !== 'carthage'; };
  const defText = id => { const p = st().provinces[id]; return p.owner ? `${p.troops} troops` : `${p.native.present ?? p.native.count ?? '?'} natives`; };
  const landlocked = data.provinceIds.filter(id => !(data.provincesById[id]?.sea?.length)).map(id => prov(id)).join(', ');
  const row = (id, a, sub) => `<button class="arow as-prov" ${a}><span class="ic"><span class="sw" style="--c:${s.provinces[id].owner ? cvar(s.provinces[id].owner) : 'var(--native)'};width:16px;height:16px"></span></span><span class="t"><b>${esc(prov(id))}</b><small>${sub}</small></span><span class="go">›</span></button>`;
  let z = start ? { step: start.step, from: start.from, target: start.target, troops: null, withGeneral: false } : { step: 'origin', from: null, target: null, troops: null, withGeneral: false };
  const g = gateFor(whoActs(s));
  const draw = () => {
    const { step, from, target } = z; let body = '', go = '';
    if (step === 'origin') body = `<p class="note">Step 1 of 3: sail from one of your coastal provinces. It needs a Road — unless Pompey attacks with his army (15.d). A sea attack, 1 action, no borrowing (18.z).</p><div class="alist">${origins.map(id => { const p = s.provinces[id]; return row(id, `data-sn-origin="${attr(id)}"`, `${p.troops} troops · ${p.road ? 'Road' : 'no Road (Pompey)'} · can send up to ${maxFor(id)}`); }).join('')}</div>`;
    else if (step === 'target') body = `<p class="note">Step 2 of 3: attack ANY coastal province from <b>${esc(prov(from))}</b> — anywhere on the map. ${esc(landlocked)} have no sea link (18.z).</p><div class="alist">${targetsFor(from).map(id => row(id, `data-sn-target="${attr(id)}"`, `${esc(whose(id))} · ${unrolled(id) ? 'natives · not rolled yet (rolled when you pick it)' : `${troops(id)} troops`}${id === 'roma' ? ' · needs a Battlefield Imperator' : ''}`)).join('')}</div>`;
    else if (step === 'rolling') body = `<p class="note">Rolling the natives of <b>${esc(prov(target))}</b>… (a d6 roll, 17.h). The attack continues once the roll lands.</p>`;
    else {
      const max = maxFor(from);
      body = `<p class="note">Step 3 of 3: how many troops sail from <b>${esc(prov(from))}</b> to <b>${esc(prov(target))}</b>? (1–${max}; at least 1 stays behind.) Defenders in ${esc(prov(target))}: <b>${esc(defText(target))}</b>. A sea attack: 2 dice, 3 with Pompey, an extra die with Scipio.</p>
        <div class="alist"><div class="arow"><span class="ic">⚔️</span><span class="t"><b>Troops: <span id="snTroopsV">${z.troops ?? max}</span></b><small>slide to choose</small></span><input type="range" min="1" max="${max}" value="${z.troops ?? max}" id="snTroops" style="flex:1;min-width:110px"></div>
        ${hasGen(from, target) ? `<button class="arow" id="snGenBtn"><span class="ic">⚑</span><span class="t"><b>Bring the general</b><small>${z.withGeneral ? 'the general sails with the attack' : 'the general stays behind'}</small></span><span class="go">${z.withGeneral ? '●' : '○'}</span></button>` : ''}</div>`;
      go = `<button class="btn gold wide" id="snGo"${g.live ? '' : ' disabled'}>Play ${esc(nm)} ▶</button>`;
    }
    openSheet('sneak', `<div class="sh-head"><img src="${attr(img('card.sneak_attack_sea'))}" alt="" style="width:34px;border-radius:4px"><h2>${esc(nm)}<small>${esc(pn(whoActs(s)))} · choose the attack</small></h2></div>
      <div class="sh-body" id="sneakFlow" data-step="${step}">${gateNote(g)}${body}</div>
      <div class="sh-foot"><button class="btn" id="snBack">◀ Back</button><button class="btn" id="snCancel">Cancel</button>${go}</div>`, { sticky: true });
    $$('#sheet [data-sn-origin]').forEach(x => x.onclick = () => { SND.play('province_select'); flashToken(x.dataset.snOrigin); z = { step: 'target', from: x.dataset.snOrigin, target: null, troops: null, withGeneral: false }; draw(); });
    $$('#sheet [data-sn-target]').forEach(x => x.onclick = () => {
      SND.play('province_select'); flashToken(x.dataset.snTarget); const id = x.dataset.snTarget;
      if (unrolled(id)) {   // v31.10: roll the natives on selection, then resume at the troops step
        sneakResume = { uid, from: z.from, target: id };
        z = { ...z, step: 'rolling', target: id, troops: null, withGeneral: false }; draw();
        const scouted = human({ action: { type: 'PREVIEW_TARGET', playerId: whoActs(st()), target: id, sneak: true } });
        Promise.resolve(scouted).then(ok => { if (ok === false && sneakResume?.target === id) { sneakResume = null; z = { step: 'target', from: z.from, target: null, troops: null, withGeneral: false }; draw(); } });
        return;
      }
      z = { ...z, step: 'troops', target: id, troops: maxFor(z.from), withGeneral: false }; draw();
    });
    const rg = $('#snTroops'); if (rg) rg.oninput = () => { $('#snTroopsV').textContent = rg.value; z.troops = +rg.value; };
    const gb2 = $('#snGenBtn'); if (gb2) gb2.onclick = () => { z.withGeneral = !z.withGeneral; draw(); };
    $('#snCancel').onclick = () => { sneakResume = null; closeSheet(); };
    $('#snBack').onclick = () => {
      if (z.step === 'origin') { openCards(); return; }
      if (z.step === 'target') z = { step: 'origin', from: null, target: null, troops: null, withGeneral: false };
      else if (z.step === 'rolling') { sneakResume = null; z = { ...z, step: 'target', target: null, troops: null, withGeneral: false }; }
      else z = { ...z, step: 'target', target: null, troops: null, withGeneral: false };
      draw();
    };
    const gb = $('#snGo'); if (gb) gb.onclick = () => { const d = find(z.from, z.target, z.withGeneral); if (!d) return; closeSheet(true); act({ ...d, _v: z.troops ?? maxFor(z.from) }); };
  };
  draw();
}
/** v30.1: a card with several targets (Revolt!, Bribe the Ally!, ...): pick one row, then the gold Play button. */
function openCardTargets(uid, list) {
  const s = st(); const def = s.cards[uid].def;
  if (def === 'assassin' && list.some(d => d.action.kills)) { openAssassinFlow(uid, list); return; }
  if (def === 'sneak_attack_sea') { openSneakFlow(uid, list); return; }
  const nm = data.cardDefsById[def]?.name ?? def; const g = gateFor(whoActs(s)); let pick = null;
  const intro = def === 'revolt' ? "Choose the enemy province to inspire a revolt in: a rival's conquered province with fewer than 10 troops; never a starting or allied province, never Roma, never a province where its owner's general is stationed, never a province of a player with 2 or fewer provinces (17.c, 17.r, 18.m)."
    : def === 'bribe_the_ally' ? 'Bribe a province allied to a rival (pay its native count in Gold) — never one whose owner has 2 or fewer provinces — or pay 1 Gold to turn one of YOUR OWN allies into a conquered province (it keeps its troops, +1 Prestige) (18.v, 19.r). After a rival bribe you may move troops in from any one of your provinces (18.v).' : 'Choose the target.';
  openSheet('cardTargets', `<div class="sh-head"><img src="${attr(img('card.' + def))}" alt="" style="width:34px;border-radius:4px"><h2>${esc(nm)}<small>${list.length} possible target(s)</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body" id="cardTargets">${gateNote(g)}<p class="note">${esc(intro)}</p><div class="alist">${list.map((d, i) => { const id = G.mainProvince(d); return `<button class="arow tgt" data-ti="${i}"${id ? ` data-prov="${attr(id)}"` : ''}><span class="ic">🎯</span><span class="t"><b>${esc(d.label)}</b></span><span class="go">○</span></button>`; }).join('')}</div></div>
    <div class="sh-foot"><button class="btn" data-close>Cancel</button><button class="btn gold wide" id="cardGo" disabled>Choose a target first</button></div>`, { half: false });
  $$('#sheet [data-ti]').forEach(b => b.onclick = () => { pick = list[+b.dataset.ti]; SND.play('province_select'); if (b.dataset.prov) flashToken(b.dataset.prov);
    $$('#sheet [data-ti]').forEach(x => { x.classList.toggle('on', x === b); $('.go', x).textContent = x === b ? '●' : '○'; });
    const go = $('#cardGo'); go.disabled = !g.live; go.textContent = `Play ${nm} ▶`; });
  $('#cardGo').onclick = () => { if (!pick) return; closeSheet(true); act(pick); };
}

/** v30.1: the General sheet (the desktop's General popup, v29): the general's card and perks, and EVERY button of that seat
 *  (Roll, Draw card, Attack, Ally, Move, Buy, Build, Card, Sell, General, More, End turn), live only when G.seatActsGate says this
 *  seat may act now on this screen; otherwise greyed with the reason. */
function genActs(pid) {
  const s = st(); const g = gateFor(pid); const legal = g.live ? g.legal : []; const f = topFrame(s);
  const c = G.categorize(legal); const free = !f && s.phase === 'turn' && legal.length > 0;
  const recall = G.recallMoveTargets(s, data, pid);   // v31.38 (18.o): the pre-roll placement offer for this seat, if any
  const rolls = legal.filter(d => d.type === 'ROLL' && !(f?.purpose === 'battleRound')), draws = legal.filter(d => d.type === 'DRAW_CARD');
  const heldCards = G.handCards(G.playerById(s, pid)).length > 0;
  const B = (k, ic, t, on, go, why) => ({ k, ic, t, on: !!on, go, why });
  const no = w => (g.live ? w : g.why);
  return [
    B('roll', '🎲', rolls.length === 1 ? rolls[0].label : 'Roll', rolls.length, () => (rolls.length === 1 ? act(rolls[0]) : openList('Roll', rolls)), no('No roll is due for this player now.')),
    B('draw', '🂠', draws.length === 1 ? draws[0].label : 'Draw card', draws.length, () => (draws.length === 1 ? act(draws[0]) : openList('Draw a card', draws)), no('No draw is due for this player now.')),
    ...(f && legal.length && !rolls.length && !draws.length ? [B('answer', '❗', `${G.frameTitle(s, data)}…`, true, () => (s.battle ? (battleOff = null, openBattle()) : openAsk()), '')] : []),
    ...['ATTACK', 'ALLY', 'MOVE'].map(t => B(t.toLowerCase(), ICON[t], { ATTACK: 'Attack', ALLY: 'Ally', MOVE: 'Move' }[t], free && c.move.some(d => d.type === t), () => openMoves(t), no(f ? 'Finish the current step first.' : `No ${t.toLowerCase()} is possible right now.`))),
    B('buy', '🛒', 'Buy', free && c.buy.length, () => openBuy(), no(f ? 'Finish the current step first.' : 'Nothing to buy now.')),
    B('build', '🏛', 'Build', free && c.build.length, () => openBuildList(), no(f ? 'Finish the current step first.' : 'Nothing to build now.')),
    B('card', '🂠', 'Card', g.live && heldCards && pid === C.viewer, () => openCards(), no('No card to play.')),
    B('sell', '💰', 'Sell', free && c.sell.length, () => openList('Sell a card', c.sell), no('No card to sell.')),
    B('general', '⚑', 'General', (free || recall.length) && c.general.length, () => openList('Move your general', c.general, recall.length ? 'Free — place him before the Game Roll (18.o). It is not an action.' : ''), no(f && !recall.length ? 'Finish the current step first.' : (G.generalMoveWhy(s, data, pid) ?? 'The general cannot move now.'))),   // v31.13: the button stays visible until End Turn, greyed with the reason; v31.38 (18.o): the recall placement is offered while the Game Roll frame is up
    B('more', '⋯', 'More', free && (c.scout.length + c.other.length), () => openList('More actions', [...c.scout, ...c.other]), no('No other action now.')),
    B('end', '✓', 'End turn', free && c.end.length, () => act(c.end[0]), no(f ? 'Finish the current step first.' : 'You cannot end the turn now.')),
  ];
}
/** v32.6: the "Cards lost" section — every card Spy in the Tent! stole from this player (18.af) and every card the Emperor's tax took (18.u), not just the most recent. */
function stolenSection(p) {
  const stolen = (p.stolenCards ?? []);
  const line = r => r.source === 'tax' ? `taken by the Emperor's tax · turn ${r.turn}` : `stolen by ${esc(pn(r.thief))} · turn ${r.turn}`;
  return `<div class="sec">Cards lost by ${esc(p.name)}</div>${stolen.length ? stolen.map(r => `<div class="cardrow"><img src="${attr(img('card.' + r.def))}" alt=""><div class="t"><b>${esc(data.cardDefsById[r.def]?.name ?? r.def)}</b><div class="note" style="margin-top:4px">${line(r)}</div></div></div>`).join('') : '<p class="note">No card has been lost by them yet.</p>'}`;
}
/** v32.6: the Merchant Bonus + Bandits history section — the desktop's Roads popup, inline in the player sheet (22.b, 18.ae). */
function merchantSection(s, p) {
  const roads = roadNetwork(s, data, p.id).roads;
  const bonus = merchantBonusFor(s, data, p.id, roads);
  const collected = p.merchantBonusCollected ?? 0;   // v32.11 (22.b): total Merchant Bonus actually collected, all game (old saves: 0)
  const losses = (p.banditsLosses ?? []);
  const lostThisTurn = losses.filter(l => l.turn === s.turn.number).reduce((a, l) => a + l.gold, 0);
  return `<div class="sec">Merchant Bonus</div>
    <p class="note">${roads} Road${roads === 1 ? '' : 's'} reaching Roma — expected Merchant Bonus <b>+${bonus} Gold</b> a turn (22.b)${p.general?.id === 'augustus' && bonus > 0 ? ' (includes Augustus +2, v32.30)' : ''}.${p.noMerchantBonus ? ' <b>No Merchant Bonus next turn</b> — Bandits on the Road! was played on them.' : ''}${lostThisTurn ? ` <b>Lost ${lostThisTurn} Gold to Bandits on the Road! this turn.</b>` : ''}</p>
    <p class="note">Merchant Bonus collected so far this game: <b>${collected} Gold</b> (22.b).</p>
    ${losses.length ? losses.map(l => `<p class="note"><b>${l.gold} Gold</b> — stolen by ${esc(pn(l.thief))} · turn ${l.turn}${l.turn === s.turn.number ? ' · <b>this turn</b>' : ''}</p>`).join('') : '<p class="note">No Gold has been stolen by Bandits on the Road! yet.</p>'}`;
}
/** v32.11 (Vidi 2026-11-28): the AI skill in the player sheet cycles Easy → Normal → Hard, mid-game — the mobile half of
 * the desktop badge toggle. Same rule: local games and the online host can change it; a guest sees plain text. The AI reads
 * its difficulty live on every move, so the next move already uses the new level. */
const DIF_CYCLE = ['easy', 'normal', 'hard'];
function cycleDifficulty(pid) {
  if (!C.S || isGuest()) return;
  const p = C.full().players.find(x => x.id === pid);
  if (!p || p.controller !== 'ai') return;
  const next = DIF_CYCLE[(DIF_CYCLE.indexOf(p.difficulty) + 1) % DIF_CYCLE.length];
  const c = current(C.S);
  C.S = { ...C.S, steps: [...C.S.steps.slice(0, -1), { ...c, state: { ...c.state, players: c.state.players.map(x => (x.id === pid ? { ...x, difficulty: next } : x)) } }] };
  if (isHost()) NETH.push();
  toast(`${p.name} is now ${aiDifficultyLabel(next)} (AI skill changed mid-game)`);
  autosave(); render(); schedule();
}
function openPlayer(pid, refresh = false) {
  const s = st(); const p = G.playerById(s, pid); const g = p.general ? G.generalView(data, p.general.id) : null;
  const gate = gateFor(pid); const btns = s.phase === 'finished' ? [] : genActs(pid);
  // v32.11 (Vidi 2026-11-28): the AI skill in the sheet header cycles Easy → Normal → Hard, mid-game — the mobile half of
  // the desktop badge toggle. Local games and the online host can change it; a guest (and a finished game) sees plain text.
  const difSmall = p.controller !== 'ai' ? 'Human'
    : (isGuest() || s.phase === 'finished') ? `AI · ${aiDifficultyLabel(p.difficulty)}`
    : `<button type="button" class="difcycle" data-difcycle="${attr(pid)}" title="Tap to change the AI skill (now ${aiDifficultyLabel(p.difficulty)})">AI · ${aiDifficultyLabel(p.difficulty)}</button>`;
  const html = `<div class="sh-head"><span class="sw" style="--c:var(--${col(pid)});width:16px;height:16px"></span><h2>${esc(p.name)}<small>${difSmall} · ${p.gold} Gold · ${p.prestige}/${data.rules.winPrestige} Prestige · ${ownedBy(s, pid).length} provinces · ${totalTroops(s, pid)} troops · ${G.handCount(p)} cards</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body" id="genSheet" data-pid="${attr(pid)}" data-live="${gate.live ? '1' : ''}">
      ${s.config?.requiresRoma && p.prestige >= data.rules.winPrestige && s.provinces.roma.owner !== p.id ? `<p class="note" style="color:#8a6d1b">🏛 At the win target, but Roma is not held — the game goes on (12.o).</p>` : ''}
      ${btns.length ? `<div class="sec">Roll, draw and actions${gate.live ? '' : ''}</div>${gateNote(gate)}<div class="gvacts" id="gvActs">${btns.map((b, i) => `<button class="gvbtn${b.on && gate.live ? ' live' : ''}${b.k === 'roll' || b.k === 'draw' || b.k === 'answer' ? ' gold' : ''}" id="gv-${b.k}" data-gi="${i}"${b.on && gate.live ? '' : ` disabled title="${attr(b.why)}"`}><span class="ic">${b.ic}</span><span>${esc(b.t)}</span></button>`).join('')}</div>` : ''}
      ${g ? `<div class="cardrow"><img src="${attr(img('general.' + g.id))}" alt=""><div class="t"><b>${esc(g.name)} · ${esc(g.title)}</b>${esc(g.summary)}${p.general?.at ? `<div class="note">Now in ${esc(prov(p.general.at))}.</div>` : ''}</div></div>
      <div class="gvdetails">${g.perks.map(x => `<details class="gvperk"><summary>${esc(x.name)}</summary><div class="note" style="margin:0 0 4px">When: ${esc(x.when)}</div><ul>${x.detail.map(l => `<li>${esc(l.text)} <small>(${esc(l.rules)})</small></li>`).join('')}</ul></details>`).join('')}</div>
      ${adviceScrollHtml(generalAdvice(s, data, pid))}` : '<p class="note">No general yet.</p>'}${merchantSection(s, p)}${stolenSection(p)}</div>`;
  if (refresh) { $('#sheet').innerHTML = '<div class="handle"><i></i></div>' + html; $$('#sheet [data-close]').forEach(b => b.onclick = () => closeSheet()); }
  else openSheet('player', html);
  $$('#gvActs [data-gi]').forEach(el => el.onclick = () => { const b = btns[+el.dataset.gi]; if (!b?.on || !gateFor(pid).live) { SND.play('error_denied'); toast(b?.why || gateFor(pid).why); return; } SND.play('button_click'); if (!['roll', 'draw', 'end'].includes(b.k)) closeSheet(true); b.go(); });
  $$('#sheet [data-difcycle]').forEach(b => b.onclick = () => { SND.play('button_click'); cycleDifficulty(b.dataset.difcycle); });   // v32.11: the AI skill in the sheet header cycles Easy → Normal → Hard
}

/** v30.1: the dedicated prompt sheets; every other frame falls back to the generic list (openAsk). All rows go through act() (the gate). */
function askBody(s, f, legal, g) {
  const dis = g.live ? '' : ' disabled';
  if (f.kind === 'setupGeneral') return `<div class="genlist" id="askGenerals">${legal.map((d, i) => { const gg = data.generalsById[d.action.general]; return `<button class="genopt" data-ai="${i}"${dis}><img src="${attr(img(gg ? 'general.' + gg.id : 'back.game'))}" alt=""><b>${esc(gg?.name ?? 'Random')}</b><small>${esc(gg ? G.generalCaption(data, gg.id) : 'a random free general')}</small></button>`; }).join('')}</div>`;
  if (f.kind === 'responseWindow' && f.window === 'revoltResponse') {
    const id = f.province ?? G.mainProvince(legal[0]) ?? null; const p = id ? s.provinces[id] : null;
    const kill = legal.filter(d => d.type === 'PLAY_CARD'), pass = legal.filter(d => d.type !== 'PLAY_CARD');
    return `<div class="cardrow" id="revoltAsk"><img src="${attr(img('card.kill_revolt_leader'))}" alt=""><div class="t"><b>${id ? `${esc(prov(id))} is about to revolt!` : 'A province is about to revolt!'}</b>${p ? `${p.troops} troops · ${p.native?.count ?? '?'} natives. ` : ''}Play Kill Revolt leader! to stop it (18.g), or let it revolt.</div></div>
      <div class="alist">${kill.map(d => `<button class="arow" data-ak="${attr(G.descKey(d))}"${dis}><span class="ic">🗡</span><span class="t"><b>${esc(d.label)}</b></span><span class="go">›</span></button>`).join('')}${pass.map(d => `<button class="arow" data-ak="${attr(G.descKey(d))}"${dis}><span class="ic">↷</span><span class="t"><b>${d.type === 'PASS' ? 'Let it revolt' : esc(d.label)}</b></span><span class="go">›</span></button>`).join('')}</div>`;
  }
  if (f.kind === 'responseWindow' && f.window === 'displeasedResponse') {
    const card = f.def ? G.cardView(data, f.def) : null;
    return `${card ? `<div class="cardrow" id="dispAsk"><img src="${attr(img(card.art))}" alt=""><div class="t"><b>${esc(card.name)}</b>${esc(card.text)}</div></div>` : ''}<p class="note">You may answer with Busy Little Bee (18.p), or let it happen.</p>${rowsHtml(legal, !g.live)}`;
  }
  const threat = (s.battle?.def?.player && (f.player === s.battle.def.player || (f.kind === 'chooseBattleCards' && f.role === 'defender'))) ? incomingHtml(f.player) : '';
  const threatBox = threat ? `<div class="incoming" id="incomingAsk">${threat}</div>` : '';
  if (f.kind === 'placeSurvivors') return G.placeSurvivorsHtml(s, data, f);   // v31.22: the slider popup (approved mockup), wired in openAsk
  if (f.kind === 'placeTroops') {   // v32.41 (#40): the split placement chooser, wired in openAsk
    if (!tc || tc.frame !== f.id) tc = { frame: f.id, placed: [], n: f.count, province: null };
    const note = [...new Set(f.allowed ?? [])].map(id => G.garrisonStayText(s, data, id)).filter(Boolean).join(' ');
    return `${note ? `<p class="note garrison-note" id="garStay">${esc(note)}</p>` : ''}<div id="tcBox">${G.troopChooserHtml(s, data, f, tc)}</div>`;
  }
  // v31.27 (18.v): the bribe leaves just 1 troop in the new ally — this prompt moves more in, from any one province.
  if (f.kind === 'chooseProvince' && f.purpose === 'bribeReinforce') return `${threatBox}<p class="note">The bribe leaves just 1 troop in ${esc(prov(f.target))} — move more in now from any ONE of your provinces, however far away (no route needed). Set 0 to move none. Part of the bribe, not a second action (18.v).</p>${rowsHtml(legal, !g.live)}`;
  if (f.kind === 'returnReinforcements') {
    const ids = [f.target, f.origin, f.from, ...(f.allowed ?? [])].filter(Boolean);
    const note = [...new Set(ids)].map(id => G.garrisonStayText(s, data, id)).filter(Boolean).join(' ');
    return `${note ? `<p class="note garrison-note" id="garStay">${esc(note)}</p>` : ''}${f.kind === 'returnReinforcements' ? '<p class="note">Sending them home is optional: 0 leaves every survivor in the defended province (18.y).</p>' : ''}${rowsHtml(legal, !g.live)}`;
  }
  if (f.kind === 'discardCards') return `${threatBox}<p class="note">The Emperor takes the card(s) at random: you cannot choose or protect them (18.u).</p>${rowsHtml(legal, !g.live)}`;   // v31.37: legacy saves only
  if (f.kind === 'chooseBattleCards' || legal.every(d => d.action.cardUid)) return threatBox + rowsHtml(legal, !g.live);
  return threatBox + rowsHtml(legal, !g.live);
}
/** The Ally confirm (natives, the troops they need, a stepper): opened from the Ally list rows. */
function openAllyConfirm(d) {
  const s = st(); const t = s.provinces[d.action.target]; const g = gateFor(d.playerId);
  openSheet('ally', `<div class="sh-head"><h2>🤝 Ally with ${esc(prov(d.action.target))}<small>from ${esc(prov(d.action.from))} · ${t.native.present ?? '?'} natives · needs ${d.range?.min ?? d.action.troops} troop(s)</small></h2><div class="spacer"></div><button class="iconbtn" data-close aria-label="Close">✕</button></div>
    <div class="sh-body" id="allyAsk">${gateNote(g)}<p class="note">Your troops join the natives there (17.b); the province becomes your ally. ${esc(pn(d.playerId))} keeps at least the minimum in ${esc(prov(d.action.from))}.</p>${rowsHtml([d], !g.live)}</div>`, { half: true });
  wireRows($('#sheet'), [d]);
}
// The Game Roll draw call (v28 item 1): at one screen with 2+ humans, a public "X draws a Game Card" sheet; only X's Draw is live.
let drawCallHidden = null;
function renderDrawCall(s) {
  const f = topFrame(s); const humans = s.players.filter(p => G.isHuman(s, p.id)).length;
  const on = !!f && f.kind === 'draw' && f.deck === 'game' && f.reason === 'reward' && humans >= 2 && !C.busy && drawCallHidden !== f.id && !popKind && !G.offTurnDraw(s, data);   // v31.22: an off-turn reward draw resolves itself, so there is no Draw button to show
  if (!on) { if (sheetKind === 'drawcall') closeSheet(true); return; }
  if (sheetKind === 'drawcall' && $('#sheet').dataset.frame === f.id) return;
  const g = gateFor(f.player); const d = g.legal.find(x => x.type === 'DRAW_CARD');
  openSheet('drawcall', `${whoBar(f.player, 'must draw')}<div class="sh-head"><h2 id="dcTitle">${esc(pn(f.player))} draws a Game Card<small>Game Roll reward (16.k, 16.l)</small></h2></div>
    <div class="sh-body"><div class="cardrow"><img src="${attr(img('back.game'))}" alt=""><div class="t">${esc(pn(f.player))}'s province came up in the Game Roll, so ${esc(pn(f.player))} must draw a Game Card now.</div></div>${gateNote(g)}</div>
    <div class="sh-foot">${d ? `<button class="btn gold wide" id="dcDraw"${g.live ? '' : ' disabled'}>🂠 Draw the Game Card</button>` : `<span class="waitnote">Waiting for ${esc(pn(f.player))}…</span>`}<button class="btn" id="dcHide">Hide</button></div>`, { sticky: true });
  $('#sheet').dataset.frame = f.id; document.body.dataset.drawCall = f.player;
  $('#dcHide').onclick = () => { drawCallHidden = f.id; closeSheet(true); };
  const b = $('#dcDraw'); if (b) b.onclick = () => { closeSheet(true); act(d); };
}

// ------------------------------------------------------------------ v30.1: event popups as mobile sheets (a second, modal sheet layer: #pop)
// The same model.js popups as the desktop (gameRollPopup, revoltRollPopup, revoltPopup, displeasedPopup, assassinPopups, battleSummary,
// battleResultPopup, cardPlayPopup) on the same events. Sticky ones (a human at this screen is hit) wait for OK; the rest close themselves.
let popKind = null, popDone = null, popTimer = null, popSticky = false;
function openPop(kind, html, { sticky = true, autoMs = 0 } = {}) {
  if (popDone) closePop();
  const el = $('#pop'); popKind = kind; popSticky = sticky;
  el.className = 'sheet pop'; el.dataset.kind = kind; el.dataset.sticky = sticky ? '1' : '';
  el.innerHTML = '<div class="handle"><i></i></div>' + html;
  $('#popScrim').classList.add('on'); requestAnimationFrame(() => el.classList.add('on'));
  document.body.dataset.popup = kind;
  $$('[data-popok]', el).forEach(b => b.onclick = () => { SND.play('button_click'); closePop(); });
  return new Promise(res => {
    popDone = res;
    if (C.hostHidden()) closePop();
    else if (!sticky) popTimer = setTimeout(() => { if (popKind === kind) closePop(); }, autoMs || spd(5200));
  });
}
function closePop() {
  clearTimeout(popTimer); popTimer = null; const d = popDone; popDone = null; popKind = null; popSticky = false;
  $('#pop').classList.remove('on'); $('#popScrim').classList.remove('on'); document.body.dataset.popup = '';
  if (d) d();
}
const whoBar = (pid, sub) => (pid ? `<div class="whobar" data-who="${attr(pid)}" style="--c:${cvar(pid)}"><b class="wb-name">${esc(pn(pid))}</b>${sub ? `<span class="wb-sub">${esc(sub)}</span>` : ''}</div>` : '');
const BATTLE_DICE = new Set(['battleRound', 'battleAttack', 'battleDefence']);
/** Game Roll / Revolt Roll / revolt / Rome Is Displeased result popups (the desktop's rollPopup). */
async function rollSheet(p) {
  if (!p) return;
  if (C.NET && p.sticky && p.players?.length && !p.players.includes(C.viewer)) p = { ...p, sticky: false };   // v26.1: online, only your own waits for OK
  for (const m of p.matched ?? []) flashToken(m.id);
  if (p.province) flashToken(p.province);
  const lines = p.matched ? p.lines.filter(l => !l.startsWith(`Number ${p.value}: `)) : p.lines;
  const hit = p.matched ? `<div class="sec">Province${p.matched.length === 1 ? '' : 's'} with number ${esc(p.value)}</div><div class="chips" id="rollProv">${p.matched.length ? p.matched.map(m => `<span class="pchip" data-prov="${m.id}"><span class="sw" style="--c:${m.owner ? cvar(m.owner) : 'var(--native)'}"></span><b>${esc(m.name)}</b>&nbsp;<small>${esc(m.holder)}</small></span>`).join('') : '<span class="pchip">none</span>'}</div>` : '';
  const html = `${p.kind === 'displeased' && p.player ? whoBar(p.player, 'drew Rome Is Displeased') : ''}<div class="sh-head"><h2 id="popTitle">${esc(p.title)}</h2></div>
    <div class="sh-body"><div class="pophero">${p.value !== undefined ? `<div class="d10"><b>${esc(p.value)}</b></div>` : ''}<img src="${attr(img(p.art))}" alt=""></div>${hit}
    <ul class="poplines">${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>
    <div class="sh-foot">${p.sticky ? '<span class="waitnote">Tap OK to continue.</span>' : ''}<button class="btn gold wide" data-popok id="popOk">OK</button></div>`;
  await openPop(p.kind, html, { sticky: !!p.sticky });
}
/** Hot-seat (as on the desktop): a popup for a human who is not at the screen now waits as "While you were away". */
const news = {};
const NEWS_KINDS = new Set(['revolt', 'battle', 'displeased']);
function queueNews(p) { if (!p || !NEWS_KINDS.has(p.kind) || !G.isHuman(st(), p.player)) return false; if (p.player !== meNow(st())) { if (!C.NET) (news[p.player] ??= []).push(p); return true; } return false; }   // online: another seat's news is shown once, not kept
async function deliver(p) { if (!p) return; if (queueNews(p)) await rollSheet({ ...p, sticky: false }); else await rollSheet(p); }
async function showNews() {
  const list = C.viewer && news[C.viewer]; if (!list?.length || C.busy) return;
  delete news[C.viewer]; C.busy = true; document.body.dataset.busy = '1';
  for (const p of list) await rollSheet({ ...p, title: `While you were away: ${p.title}`, sticky: true });
  C.busy = false; document.body.dataset.busy = ''; render(); schedule();
}
async function assassinSheet(p) {
  for (const x of p.strikes) flashToken(x.province);
  SND.play('error_denied');
  await openPop('assassin', `<div class="banner red">🗡 ASSASSINS STRIKE! 🗡</div><div class="sh-head"><h2 id="assAlert"><span style="color:${cvar(p.attacker)}">${esc(p.attackerName)}</span>'s assassins strike <span style="color:${cvar(p.victim)}">${esc(p.victimName)}</span>!</h2></div>
    <div class="sh-body"><div class="pophero"><img src="${attr(img('card.assassin'))}" alt=""></div><ul class="poplines">${p.strikes.map(x => `<li data-prov="${x.province}"><b>${esc(x.name)}</b>: ${x.killed} killed · ${x.left} left</li>`).join('')}</ul>${p.lines.map(l => `<p class="note">${esc(l)}</p>`).join('')}</div>
    <div class="sh-foot"><button class="btn gold wide" data-popok id="assOk">OK, I understand</button></div>`, { sticky: true });
}
/** A card drawn by a human (or any public draw): the card, big, for a moment (the desktop's flip).
 *  v31.32: the reveal waits for OK or the desktop's fixed CARD_VIEW_MS (16 s) — never the old speed-scaled spd(4400).
 *  At "instant" speed the old timer was 220 ms: the card flashed unreadably and the next sheet (the resourceBuild /
 *  placeTroops decision for the card just drawn) opened over it at once — Tomas's video, Turn 3, Build the Wall. An
 *  AI's draw keeps the desktop's shorter spd(3800) look. */
async function drawSheet(deck, def, who, caption, mine = true) {
  const c = G.cardView(data, def);
  await openPop('draw', `${whoBar(who, caption)}<div class="sh-head"><h2 id="drawName">${esc(c.name)}<small>${esc(G.DECK_TITLES[deck]?.[0] ?? deck)}</small></h2></div>
    <div class="sh-body"><div class="pophero"><img class="bigcard" src="${attr(img(c.art))}" alt=""></div>${c.subtitle ? `<p class="note" style="text-align:center;font-style:italic">${esc(c.subtitle)}</p>` : ''}<p class="note" style="text-align:center">${esc(c.text)}</p><p class="note" style="text-align:center">Closes on its own — tap OK, or outside, to dismiss it now.</p></div>
    <div class="sh-foot"><button class="btn gold wide" data-popok>OK</button></div>`, { sticky: false, autoMs: mine ? CARD_VIEW_MS : spd(3800) });
}
/** v27: the "card played" popup, non-blocking: a card at the top that says whose it is and what it did; closes after 16 s or on Close. */
let cpSeq = 0;
const CARD_VIEW_MS = 16000;
function showCardPlay(p) {
  if (!p || C.hostHidden()) return;
  const box = $('#cardPlays');
  const el = document.createElement('div'); el.className = 'cplay'; el.id = 'cp' + (++cpSeq); el.dataset.def = p.def; el.dataset.who = p.player;
  el.innerHTML = `${whoBar(p.player, `${p.verb} ${p.name}`)}<div class="cp-body"><img src="${attr(img('card.' + p.def))}" alt=""><div class="cp-txt"><b>${esc(p.name)}</b><ul>${p.outcome.slice(0, 4).map(l => `<li>${esc(l)}</li>`).join('')}</ul></div><button class="iconbtn" data-cpclose aria-label="Close">✕</button></div>`;
  box.prepend(el); while (box.children.length > 2) box.lastElementChild.remove();
  el.querySelector('[data-cpclose]').onclick = () => el.remove();
  setTimeout(() => el.remove(), CARD_VIEW_MS);
}
function flashToken(id) { const t = $(`#tokens .tok[data-id="${id}"]`); if (!t) return; t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); }

// ------------------------------------------------------------------ v30.1: the battle sheet (the desktop's battle popup): sides, perks, cards, every round's dice
let bv = null, battleOff = null;
const gname = pid => { const g = G.playerById(st(), pid)?.general; return g ? data.generalsById[g.id]?.name ?? '' : ''; };
function bvFromState(s) {
  const b = s.battle; if (!b) return null;
  const perks = () => ({ a: new Map(), d: new Map() });
  if (b.mode === 'decree') return { id: b.id, title: 'SENATE DECREE', sub: `${b.att.own} legion(s) attack Carthage (16.n)`, att: 'Senate legions', attCls: 'p1', def: 'Carthage', defCls: 'nat', aCount: b.att.own, dCount: s.provinces.carthage.native.present, borrowed: 0, attId: null, defId: null, aGen: 'no general (16.n)', dGen: 'natives', perks: perks(), rounds: [], cards: { a: [], d: [] }, decree: true };
  const t = s.provinces[b.target];
  return { id: b.id, title: `BATTLE for ${prov(b.target)}`, sub: `${prov(b.att.from)} → ${prov(b.target)}${b.sea ? ' by sea ⚓' : ''}`, att: pn(b.att.player), attCls: col(b.att.player),
    def: b.def.player ? pn(b.def.player) : b.target === 'roma' ? 'Roma' : `${prov(b.target)} natives`, defCls: b.def.player ? col(b.def.player) : 'nat',
    aCount: b.att.own + (b.att.borrowed ?? 0), dCount: b.def.player || b.target === 'roma' ? t.troops : (t.native.present ?? 0), borrowed: b.att.borrowed ?? 0, attId: b.att.player, defId: b.def.player,
    aGen: b.att.general ? `General ${gname(b.att.player)} leads the army` : 'no general', dGen: b.def.general ? `General ${gname(b.def.player)} defends` : b.def.player ? 'no general here' : 'no general', perks: perks(), rounds: [], cards: { a: [], d: [] } };
}
const sideCol = cls => (cls === 'nat' ? 'var(--native)' : `var(--${cls})`);
function incomingHtml(viewer) {
  const info = G.incomingAttack(st(), data, viewer ?? C.viewer);
  if (!info) return '';
  // v31.24 (Update 7): the full brief — who attacks, what is attacked, what you hold there, where your general is.
  const who = info.you ? 'you' : pn(info.defender);
  const gen = info.defenderGeneral
    ? (info.defenderGeneral.here ? `${info.you ? 'Your' : 'Their'} general ${esc(info.defenderGeneral.name)} is here.` : `${info.you ? 'Your' : 'Their'} general ${esc(info.defenderGeneral.name)} is in ${esc(prov(info.defenderGeneral.at))}.`)
    : 'No general.';
  const wall = info.wall ? `Wall — ${who} roll${info.you ? '' : 's'} ${info.defenderDice} dice.` : `No Wall — ${who} roll${info.you ? '' : 's'} ${info.defenderDice} dice.`;
  const min = info.minGarrison != null ? ` (min ${info.minGarrison})` : '';
  return `<b>${esc(info.attackerName)}</b> attacks <b>${esc(info.targetName)}</b> from ${esc(prov(info.from))} with <b class="n" id="attTroops">${esc(info.troopText)}</b>. <span class="cards" id="attCards">Cards against ${esc(who)}: ${esc(info.cardText)}.</span><br>${who === 'you' ? 'You hold' : `${esc(pn(info.defender))} holds`} <b>${esc(info.targetName)}</b> with <b>${info.defenderTroops} troop${info.defenderTroops === 1 ? '' : 's'}</b>${min}. ${wall} ${gen}`;
}
function battleHtml() {
  const side = (k, name, cls, count, gen) => `<div class="bside ${k}" style="--c:${sideCol(cls)}"><b class="bname" id="${k}Name">${esc(name)}</b><small>${k === 'a' ? 'attacker' : 'defender'}</small>
    <span class="bcount" id="${k}Count">${count ?? '–'}</span><small id="${k}Gen">${esc(gen)}</small><ul class="bperks" id="${k}Perks"></ul><div class="bcards" id="${k}Cards"></div></div>`;
  const inc = incomingHtml(bv.defId);
  return `<div class="sh-head"><h2 id="bTitle">⚔ ${esc(bv.title)}<small>${esc(bv.sub ?? '')}</small></h2><div class="spacer"></div><button class="iconbtn" id="bHide" aria-label="Look at the map">▾</button></div>
    <div class="sh-body bbody">${inc ? `<div class="incoming" id="incoming">${inc}</div>` : ''}<div class="bsides">${side('a', bv.att, bv.attCls, bv.aCount, bv.aGen)}<div class="bvs">VS</div>${side('d', bv.def, bv.defCls, bv.dCount, bv.dGen)}</div>
    <div class="brounds" id="bRounds">${bv.rounds.length ? '' : '<p class="note" id="bNone">No round rolled yet.</p>'}</div><div class="bask" id="bAsk"></div><div class="bres" id="bRes"></div></div>
    <div class="sh-foot" id="bCtl"></div>`;
}
function openBattle() {
  const next = bvFromState(st());
  const stale = !!(next && bv && G.battleSheetNeedsRebuild(bv.id, next.id));
  if (next && (!bv || stale)) bv = next;
  if (!bv) return;
  refreshFightToDeath();   // v31.13: re-list Fight to the Death (15.h) after a rebuild (bvFromState starts with empty perks)
  if (popKind === 'battle' && !stale) return;
  if (popDone) closePop();
  battleOff = null;
  const el = $('#pop'); popKind = 'battle'; popSticky = true; el.className = 'sheet pop battle'; el.dataset.kind = 'battle'; el.dataset.sticky = '1';
  el.innerHTML = '<div class="handle"><i></i></div>' + battleHtml();
  $('#popScrim').classList.add('on'); requestAnimationFrame(() => el.classList.add('on'));
  document.body.dataset.popup = 'battle';
  $('#bHide').onclick = () => { battleOff = st().battle?.id ?? 'x'; $('#pop').classList.remove('on'); $('#popScrim').classList.remove('on'); popKind = null; document.body.dataset.popup = ''; render(); };
  renderPerks(); for (const k of ['a', 'd']) $(`#${k}Cards`).innerHTML = bv.cards[k].map(c => `<span class="pchip bc">${esc(c)}</span>`).join('');
  for (const r of bv.rounds) $('#bRounds').insertAdjacentHTML('beforeend', r.html);
  renderBattleCtl();
}
function addPerk(side, text, key = text, replace = false) { if (!bv || !text) return; if (replace || !bv.perks[side].has(key)) bv.perks[side].set(key, text); renderPerks(); }
/** v31.13: list Fight to the Death (15.h) in the battle sheet from the start of the battle, with its live state — the engine only
 *  fires the perk through battleDiceAdjusted, after a roll. An adjustment label that already fired is the record of this round's
 *  die and is never overwritten by the generic line. */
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
function renderPerks() { if (!bv || popKind !== 'battle') return; for (const k of ['a', 'd']) { const m = bv.perks[k]; $(`#${k}Perks`).innerHTML = m.size ? [...m.values()].map(x => `<li>${esc(x)}</li>`).join('') : ''; } }
function setCount(k, n) { if (!bv) return; bv[k + 'Count'] = n; const el = popKind === 'battle' && $(`#${k}Count`); if (el) { if (el.textContent !== String(n)) { el.textContent = n; el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); } } }
const dieSpans = (arr, cls) => arr.map(v => `<span class="d ${cls}">${v}</span>`).join('');
async function animRound(e) {
  if (!bv) bv = bvFromState(st()) ?? { title: 'Battle', att: pn(e.pub.attacker.player), attCls: col(e.pub.attacker.player), def: 'Defender', defCls: 'nat', perks: { a: new Map(), d: new Map() }, rounds: [], cards: { a: [], d: [] } };
  openBattle(); $('#bNone')?.remove();
  const plain = /^(land attack: |defender: \d dice|only \d+ )/;
  for (const r of e.pub.attacker.reasons ?? []) if (!plain.test(r)) addPerk('a', r);
  for (const r of e.pub.defender.reasons ?? []) if (!plain.test(r)) addPerk('d', r);
  const a = e.pub.attacker.dice, d = e.pub.defender.dice;
  const row = document.createElement('div'); row.className = 'bround'; row.dataset.r = e.pub.round;
  row._rawA = [...a]; row._rawD = [...d];   // v31.13: the dice as rolled, for the adjustment badges at resolve
  row.innerHTML = `<span class="rn">R${e.pub.round}</span><span class="dice ca">${dieSpans(a.map(() => '?'), 'a rolling')}</span><span class="vs">v</span><span class="dice cd">${dieSpans(d.map(() => '?'), 'n rolling')}</span><span class="cl"></span>`;
  $('#bRounds').append(row); row.scrollIntoView({ block: 'nearest' });
  SND.play('dice_roll_d6', { vol: 0.6 });
  const ds = $$('.d', row); const t0 = Date.now();
  while (Date.now() - t0 < spd(600)) { ds.forEach(x => { x.textContent = 1 + Math.floor(Math.random() * 6); }); await sleep(60); }
  $$('.ca .d', row).forEach((x, i) => { x.classList.remove('rolling'); x.textContent = a[i]; });
  $$('.cd .d', row).forEach((x, i) => { x.classList.remove('rolling'); x.textContent = d[i]; });
  SND.play('dice_land'); await sleep(spd(250));
}
async function animResolved(e) {
  const p = e.pub; const row = $(`#bRounds .bround[data-r="${p.round}"]`);
  if (row) {
    const dA = $$('.ca .d', row), dD = $$('.cd .d', row);
    dA.forEach((x, i) => { x.textContent = p.attackerFinal[i] ?? x.textContent; }); dD.forEach((x, i) => { x.textContent = p.defenderFinal[i] ?? x.textContent; });
    p.pairs.forEach((q, i) => { const aw = q.winner === 'attacker'; dA[i]?.classList.add(aw ? 'win' : 'lose'); dD[i]?.classList.add(aw ? 'lose' : 'win'); });
    dA.slice(p.pairs.length).forEach(x => x.classList.add('unused')); dD.slice(p.pairs.length).forEach(x => x.classList.add('unused'));
    // v31.13: mark the die a perk adjusted — the final die minus the die as rolled, per die (15.h, 18.b, 18.c). The badge goes into
    // the snapshot pushed below, so it survives the sheet being closed and reopened.
    const badge = (cells, raw, fin) => { const ds = G.dieBadges(raw, fin); cells.forEach((x, i) => { if (ds[i] > 0) { x.classList.add('boost'); x.insertAdjacentHTML('beforeend', `<span class="adj">+${ds[i]}</span>`); } }); };
    badge(dA, row._rawA, p.attackerFinal); badge(dD, row._rawD, p.defenderFinal);
    $('.cl', row).innerHTML = `<b class="loss">−${p.attackerLoss}</b>/<b class="loss">−${p.defenderLoss}</b> → ${p.attackerTroopsAfter}:${p.defenderTroopsAfter}`;
    if (bv) bv.rounds.push({ html: row.outerHTML });
  }
  if (p.defenderLoss > p.attackerLoss) SND.play('battle_attacker_win_round'); else if (p.attackerLoss > p.defenderLoss) SND.play('battle_defender_win_round');
  setCount('a', p.attackerTroopsAfter); setCount('d', p.defenderTroopsAfter);
  await sleep(spd(550));
}
/** The result at the foot of the battle sheet: waits for OK when a human at this screen fought, otherwise closes itself. */
async function battleResult(sum, sticky) {
  if (popKind !== 'battle') openBattle(); if (popKind !== 'battle') return;
  $('#bAsk').innerHTML = '';
  $('#bRes').innerHTML = sum ? `<h3 id="bResTitle">${esc(sum.title)}</h3><ul class="poplines">${sum.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : '';
  $('#bCtl').innerHTML = `${sticky ? '<span class="waitnote">Tap OK to continue.</span>' : ''}<button class="btn gold wide" id="bpOk">OK</button>`;
  $('#bRes').scrollIntoView({ block: 'nearest' });
  await new Promise(res => {
    popDone = res; popSticky = sticky;
    $('#bpOk').onclick = () => { SND.play('button_click'); closePop(); };
    if (C.hostHidden()) closePop(); else if (!sticky) popTimer = setTimeout(() => { if (popKind === 'battle') closePop(); }, spd(7000));
  });
  bv = null;
}
/** The battle's prompts inside the battle sheet (battle cards, borrow, the Horn, Roll a round, continue or retreat, perks), gated. */
function renderBattleCtl() {
  if (popKind !== 'battle' || popDone) return;
  const s = st(); const f = topFrame(s); const ask = $('#bAsk'), ctl = $('#bCtl'); if (!ask || !ctl) return;
  const w = whoActs(s); const g = w ? gateFor(w) : { live: false, why: 'Nobody can act right now.', legal: [] }; const legal = g.legal;
  ask.innerHTML = ''; ctl.innerHTML = '';
  const inc = $('#incoming'); if (inc && s.battle) { const html = incomingHtml(s.battle.def?.player); if (html) inc.innerHTML = html; }
  if (!f || !s.battle) { ctl.innerHTML = '<span class="waitnote">…</span>'; return; }
  const title = `<div class="sec">${esc(G.frameTitle(s, data))} · <b style="color:${cvar(w)}">${esc(pn(w))}</b></div>`;
  if (!legal.length) { ask.innerHTML = title + gateNote(g); ctl.innerHTML = `<span class="waitnote" id="bWait">${G.isHuman(s, w) ? `Waiting for ${esc(pn(w))}…` : `${esc(pn(w))} (AI) is deciding…`}</span>`; return; }
  const dis = g.live ? '' : ' disabled';
  if (f.kind === 'roll' || f.kind === 'battleContinue') {
    ask.innerHTML = title + gateNote(g);
    const auto = legal.find(d => d.type === 'BATTLE_AUTO');   // v32.16: the auto-battle row is a number input + button, not a plain choice
    const rest = legal.filter(d => d.type !== 'BATTLE_AUTO');
    ctl.innerHTML = rest.map((d, i) => `<button class="btn ${d.type === 'BATTLE_RETREAT' ? '' : 'gold'} wide" data-bi="${i}" id="${d.type === 'BATTLE_RETREAT' ? 'bRetreat' : d.type === 'BATTLE_CONTINUE' ? 'bContinue' : 'bRoll'}"${dis}>${d.type === 'ROLL' ? '🎲 ' : ''}${esc(d.type === 'BATTLE_CONTINUE' ? 'Continue' : d.type === 'BATTLE_RETREAT' ? 'Retreat' : d.label)}</button>`).join('')
      + (auto ? `<div class="autorow"><label>Auto-battle until <input type="number" id="autoLimit" min="0" max="${auto.range.max}" value="0" aria-label="Troops remaining to stop auto-battle"> troops remain</label><button class="btn gold wide" id="autoGo"${dis}>Auto-battle ▶</button></div>` : '');
    $$('[data-bi]', ctl).forEach(b => b.onclick = () => {
      const d = rest[+b.dataset.bi];
      if (d?.type === 'BATTLE_RETREAT' && b.dataset.confirm !== 'yes') {
        b.dataset.confirm = 'yes'; b.textContent = 'Confirm retreat?';
        SND.play('error_denied'); toast('Retreat sends your survivors home. Tap Confirm retreat to go ahead.');
        return;
      }
      act(d);
    });
    const ag = $('#autoGo'); if (ag) ag.onclick = () => { auto._v = +($('#autoLimit')?.value ?? 0); act(auto); };   // v32.16: the chosen limit rides on the descriptor (act() clamps it to the range)
    return;
  }
  if (f.kind === 'chooseBattleCards') {
    const items = G.battleCardChecklist(data, f.held);
    const summon = legal.find(d => d.type === 'SUMMON_GENERAL');
    ask.innerHTML = title + gateNote(g) + `<div class="bcchecks" id="bcChecks">${items.map(c => `<button class="bccheck" data-bc="${attr(c.def)}" aria-pressed="false"${dis}><img src="${attr(img(c.art))}" alt=""><span><b>${esc(c.name)}</b><small>${esc(c.text)}</small></span><i class="tick">✓</i></button>`).join('')}</div>
      <p class="note" id="bcSum"></p>${G.battleCardsHint(data, f.role) ? `<p class="note" id="bcHint">${esc(G.battleCardsHint(data, f.role))}</p>` : ''}`;
    // v31.29 (Update 3): the summon is its own row above the commit button — it sends SUMMON_GENERAL and leaves the frame
    // (and the checklist) in place, so the defender can still commit cards afterwards.
    ctl.innerHTML = `${summon ? G.summonButtonHtml(legal, { cls: 'btn wide', id: 'bcSummon', disabled: !g.live }) : ''}<button class="btn gold wide" id="bcConfirm"${dis}>Fight without battle cards ▶</button>`;
    const sync = () => { const t = $$('.bccheck.on', ask).map(b => b.dataset.bc); $('#bcSum').textContent = t.length ? `${t.length} card(s) ticked: ${t.map(d => data.cardDefsById[d]?.name ?? d).join(', ')}.` : 'No card ticked: you fight without battle cards.'; $('#bcConfirm').textContent = t.length ? `Use ${t.length} card(s) ▶` : 'Fight without battle cards ▶'; };
    $$('.bccheck', ask).forEach(b => b.onclick = () => { b.classList.toggle('on'); b.setAttribute('aria-pressed', b.classList.contains('on')); SND.play('button_click'); sync(); });
    const sb = $('#bcSummon'); if (sb) sb.onclick = () => act(summon);
    $('#bcConfirm').onclick = () => { const d = G.battleCardsChoice(legal, $$('.bccheck.on', ask).map(b => b.dataset.bc)); if (!d) { SND.play('error_denied'); toast('That combination cannot be played'); return; } act(d); };
    sync(); return;
  }
  // v31.29 (Update 3): the note only exists when a Horn is actually held — the announcement frame now also appears without one.
  const horn = f.kind === 'responseWindow' && f.window === 'defenceAnnounced' && f.card ? `<p class="note" id="hornNote">Horn of Titus Pullus: bring any number of troops from ONE bordering province of yours (allied ones too); at least 1 stays there. One Horn per battle (18.y).</p>` : '';
  // v31.30 (17.aa): the flee cost, up front on the announcement screen, and the destination choice on the picker.
  const fleeNote = f.kind === 'responseWindow' && f.window === 'defenceAnnounced' && G.fleeBrief(s, data) ? `<p class="note" id="fleeNote">${esc(G.fleeNoteHtml(s, data))}</p>` : '';
  const fleeDestNote = f.kind === 'chooseProvince' && f.purpose === 'fleeDestination' ? `<p class="note" id="fleeDestNote">${esc(G.fleeDestinationNoteHtml(s, data))}</p>` : '';
  ask.innerHTML = title + gateNote(g) + horn + fleeNote + fleeDestNote + rowsHtml(legal, !g.live);
  wireRows(ask, legal);
  ctl.innerHTML = `<span class="waitnote">Choose above · ▾ to look at the map</span>`;
}

// ------------------------------------------------------------------ events -> sheets, animations and sounds (the desktop's playEvents, on a phone)
async function playEvents(events, before = null) {
  const s = st(); const plan = G.soundPlan(events, s); const shownRevolts = new Set();
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (G.battleEventHidden(s, e)) {
      if (e.type === 'battleEnded') { const sum = G.battleSummary(events, i, s, data); toast(`${sum.title}. ${sum.lines[0] ?? ''}`); }
      if (G.battleChromeClear(e, s, true)) { if (popKind === 'battle') closePop(); bv = null; }
      continue;
    }
    for (const n of plan[i]) SND.play(n, { vol: e.type === 'diceRolled' ? 0.7 : 1 });
    switch (e.type) {
      case 'diceRolled': {
        lastRoll = { die: e.pub.die, value: e.pub.value, purpose: e.pub.purpose };
        if (BATTLE_DICE.has(e.pub.purpose)) break;
        const chip = $('#dieChip'), v = $('#dieVal'); chip.classList.add('rolling'); const t0 = Date.now(); const n = parseInt(String(e.pub.die).slice(1), 10) || 6;
        while (Date.now() - t0 < spd(420)) { v.textContent = 1 + Math.floor(Math.random() * n); await sleep(60); }
        chip.classList.remove('rolling'); v.textContent = e.pub.value; break;
      }
      case 'gameRollResolved': await rollSheet(G.gameRollPopup(events, i, s, data)); break;
      case 'revoltRoll': {
        const p = G.revoltRollPopup(events, i, s, data);
        for (let k = i + 1; k < events.length && events[k].type !== 'revoltRoll'; k++) if (events[k].type === 'provinceRevolted') { shownRevolts.add(k); flashToken(events[k].pub.province); queueNews(G.revoltPopup(events, k, s, data)); }
        await rollSheet(p); break;
      }
      case 'provinceRevolted': if (!shownRevolts.has(i)) await deliver(G.revoltPopup(events, i, s, data)); break;
      case 'attackDeclared': {
        const prev = bv?.id ?? null;
        bv = null; bv = bvFromState(s) ?? bvFromState(before ?? s);
        if (popKind === 'battle' && G.battleSheetNeedsRebuild(prev, bv?.id)) { popKind = null; }
        if (bv) openBattle();
        break;
      }
      case 'merchantBonus': toast(`${pn(e.pub.player)}: Merchant Bonus, ${e.pub.roads} Roads reaching Roma, +${e.pub.gold} Gold`); break;
      case 'winBlockedByRoma': toast(`${pn(e.pub.player)} is at ${e.pub.prestige} Prestige but does not hold Roma — the game goes on`); break;
      case 'generalSummoned': {
        if (bv) {
          const name = data.generalsById[e.pub.general]?.name ?? 'General';
          const line = `General ${name} summoned to the battle`;
          if (e.pub.side === 'defender') bv.dGen = line; else bv.aGen = line;
          if (popKind === 'battle') { const el = e.pub.side === 'defender' ? $('#dGen') : $('#aGen'); if (el) el.textContent = line; }
          refreshFightToDeath();   // v32.17 (#30): a summoned Germanicus brings his perks — list them at once, not at the next resolved round
          const b = st().battle;   // v32.17 (#30): same for the Wall line — a summoned Germanicus ignores it from the summon (15.h), and addPerk is a no-op when it is already listed
          if (b?.wallRollsIgnored) addPerk('a', b.wallRollsIgnored >= 99 ? 'Wall bonus ignored for the whole battle (15.h)' : `Wall bonus ignored for the first ${b.wallRollsIgnored} roll(s)`, 'wallIgnored');
        }
        break;
      }
      case 'decreeBattle': bv = bvFromState(s); if (!bv) bv = { title: 'SENATE DECREE', sub: `${e.pub.legions} legion(s) attack Carthage`, att: 'Senate legions', attCls: 'p1', def: 'Carthage', defCls: 'nat', aCount: e.pub.legions, dCount: e.pub.carthage, perks: { a: new Map(), d: new Map() }, rounds: [], cards: { a: [], d: [] }, decree: true }; openBattle(); break;
      case 'decreeResolved': if (bv?.decree) { const r = e.pub; await battleResult({ title: r.result === 'destroyed' ? 'CARTHAGE DESTROYED' : r.result === 'held' ? 'CARTHAGE HOLDS' : 'NO BATTLE', lines: [r.result === 'destroyed' ? `${r.survivors} legion(s) return to Roma.` : r.result === 'held' ? `Carthage has ${r.carthage} troop(s) left.` : 'No legion was sent.'] }, false); } else if (bv) bv = null; break;   // v32.43 (#43): drop a stale non-decree view when the decree resolves
      case 'battleStarted': if (e.pub.mode === 'decree' || s.battle?.mode === 'decree') bv = bvFromState(s) ?? { title: 'SENATE DECREE', sub: `${e.pub.attacker} legion(s) attack Carthage`, att: 'Senate legions', attCls: 'p1', def: 'Carthage', defCls: 'nat', aCount: e.pub.attacker, dCount: e.pub.defender, perks: { a: new Map(), d: new Map() }, rounds: [], cards: { a: [], d: [] }, decree: true };   // v32.43 (#43): never trust a stale bv for a decree — rebuild from this battle's own counts (the decreeBattle event may have been skipped)
        else if (!bv) bv = bvFromState(s) ?? bvFromState(before ?? s); openBattle();
        setCount('a', e.pub.attacker); setCount('d', e.pub.defender);
        if (e.pub.perk === 'extraDie') addPerk('a', 'Scipio: an extra die (15.c)', 'scipio');
        if (e.pub.wallRollsIgnored) addPerk('a', e.pub.wallRollsIgnored >= 99 ? 'Wall bonus ignored for the whole battle (15.h)' : `Wall bonus ignored for the first ${e.pub.wallRollsIgnored} roll(s)`, 'wallIgnored');
        refreshFightToDeath();   // v31.13: list Fight to the Death (15.h) up front, with its live state
        await sleep(spd(400)); break;
      case 'enemyFled': addPerk(e.pub.side === 'defender' ? 'a' : 'd', 'Caesar: one enemy troop flees before the battle (15.b)'); break;
      case 'generalPerkTriggered': addPerk(bv && e.actor === bv.defId && bv.defId ? 'd' : 'a', `${data.generalsById[e.pub.general]?.name ?? e.pub.general}: ${e.pub.reason ?? e.pub.effect} (${e.rule})`); break;
      // v32.28 (Package A): lossCapped is no longer emitted (no last-stand cap); old logs still list it in the console only
      case 'cardPlayed': {
        if (bv && data.cardDefsById[e.pub.def]?.type === 'battle') { const k = s.battle && s.battle.def.player === e.pub.player ? 'd' : 'a'; const nm = data.cardDefsById[e.pub.def].name; bv.cards[k].push(nm); const box = popKind === 'battle' && $(`#${k}Cards`); if (box) box.insertAdjacentHTML('beforeend', `<span class="pchip bc">${esc(nm)}</span>`); }
        showCardPlay(G.cardPlayPopup(events, i, s, data)); break;
      }
      case 'resourceApplied': case 'resourceCardUsed': case 'coinMasterBonus': showCardPlay(G.cardPlayPopup(events, i, s, data)); break;   // v31.37: + the Coin Master shown (18.aa, 18.ab)
      case 'battleRoundRolled': await animRound(e); break;
      case 'battleDiceAdjusted': for (const x of e.pub.adjustments ?? []) addPerk(x.side === 'defender' ? 'd' : 'a', G.adjustmentLabel(x, data), x.source, true); break;
      case 'battleRoundResolved': await animResolved(e); refreshFightToDeath(); break;   // v31.13: the perk's live state may have changed this round
      case 'battleEnded': {
        await sleep(spd(300));
        const p = G.battleResultPopup(events, i, s, data); const away = p ? queueNews(p) : false;
        const sum = G.battleSummary(events, i, s, data);
        const look = [e.actor, e.pub.defender].filter(x => x && G.isHuman(s, x) && x === meNow(s));
        await battleResult(p && !away && p.player === meNow(s) ? { ...sum, title: p.title, lines: p.lines } : sum, look.length > 0);
        break;
      }
      case 'displeasedDrawn': await drawSheet('displeased', e.pub.def, e.pub.player, 'draws from Rome Is Displeased', G.isHuman(s, e.pub.player)); break;
      case 'cardDrawn': {
        if (e.pub.autoPlay) break;   // v31.3: an auto-played Prestige / Garrison card is shown by its cardPlayed popup
        const def = e.pub.def ?? (e.priv && e.pub.player === C.viewer ? e.priv.def : null);
        if (def && (G.isHuman(s, e.pub.player) || e.pub.deck !== 'game')) await drawSheet(e.pub.deck, def, e.pub.player, `draws a ${e.pub.deck === 'game' ? 'Game' : 'Resource'} card`, G.isHuman(s, e.pub.player));
        else toast(`${pn(e.pub.player)} draws a ${e.pub.deck === 'game' ? 'Game Card (hidden)' : e.pub.deck + ' card'}`);
        break;
      }
      case 'troopsAssassinated': {
        const prev = events[i - 1];
        if (!(prev?.type === 'troopsAssassinated' && prev.pub.player === e.pub.player)) for (const p of G.assassinPopups(events, i, s, data)) if (!C.NET || p.victim === C.viewer) await assassinSheet(p);   // online: the victim's screen only
        break;
      }
      case 'provinceAllied': flashToken(e.pub.province); await rollSheet({ kind: 'ally', title: `${prov(e.pub.province)} is now allied`, art: 'back.game', lines: [`${pn(e.pub.player)} allies with ${prov(e.pub.province)}: its natives join ${pn(e.pub.player)}'s side.`], sticky: false }); break;
      case 'revoltBlocked': toast(`Kill Revolt leader!: ${prov(e.pub.province)} does not revolt`); break;
      case 'revoltRollSkipped': toast(`${pn(e.pub.player)}: no Revolt Roll (fewer than 2 conquered provinces, 17.c)`); break;
      case 'provinceConquered': flashToken(e.pub.province); toast(`${pn(e.pub.player)} conquers ${prov(e.pub.province)}!`); break;
      case 'turnStarted': toast(`Turn ${e.pub.number}: ${pn(e.pub.player)}`); break;
      case 'romeTaxPaid': {
        // v31.34 (Update 7): the shared helper decides whether this seat is owed a notice — null for the Roma pile,
        // the holder's own roll and the troop variant. soundsFor('romeTaxPaid') is [] and toast() plays no sound,
        // so this one gold_gain is the only ding the holder hears.
        const msg = G.romaTaxNotice(s, meNow(s), e);
        if (msg) { SND.play('gold_gain'); toast(msg); }
        break;
      }
      case 'recallEnded': {
        // v31.34 (Update 3): the recall ran through turn e.pub.throughTurn and the general is still in Roma; the
        // engine fires this exactly once per recall, at the recalled player's next turn start. Only the recalled
        // human on this screen sees it — AI seats and other humans (hot-seat or online) are filtered out here.
        // v31.38 (18.o): "Move general" now places him before the Game Roll. The choice is only remembered here
        // (recallMovePending); the picker opens from render(), once this apply has finished — playEvents runs inside
        // apply(), while the controller is busy, so no move can be sent from here. Later leaves him in Roma.
        if (e.pub.player !== meNow(s)) break;
        const pl = G.playerById(s, e.pub.player);
        const gname = pl?.general ? data.generalsById[pl.general.id]?.name ?? 'Your general' : 'Your general';
        const p = openPop('recallEnded', `<div class="sh-head"><h2>Your recall is over!</h2></div><div class="sh-body"><p>${esc(gname)} is free to move again — the recall that ran through turn ${esc(e.pub.throughTurn)} has ended.</p><p class="note">Leaving Roma he may go to any owned province (18.o). Move him now, before the Game Roll — free, and not an action — or leave him in Roma and move him in the Actions step.</p></div><div class="sh-foot"><button class="btn gold wide" id="recallMove">Move general</button><button class="btn wide" data-popok>Later</button></div>`, { sticky: true });
        $('#recallMove').onclick = () => { SND.play('button_click'); recallMovePending = e.pub.player; closePop(); };
        await p; break;
      }
      case 'playerEliminated': toast(`${pn(e.pub.player)} is out of the game`); break;
      default: if (G.isDispleasedResult(e)) await deliver(G.displeasedPopup(events, i, s, data)); break;
    }
  }
  await maybeAiTurnSummary(events);
  maybeWithheldCardsPopup(events);
}
/** v31.30: the desktop's withheld-cards popup, as a sheet. When the Game deck has gone through once, the withheld cards
 *  join the draw pile (core.js drawTop). Fires on every screen that plays the reshuffle, exactly once per game, and never
 *  blocks: non-sticky, never awaited, so the host's apply loop and a guest's drain run on while it is up.
 *  v31.34 (Bug 4): the auto-close is a FLAT 10 s, never spd(...) — at "instant" speed the old spd(9000) was 450 ms
 *  and the sheet flashed unreadably, the same bug class as the v31.32 Draw popup (fixed there with a fixed 16 s). */
function maybeWithheldCardsPopup(events) {
  const e = events?.find(x => x.type === 'withheldCardsReleased');
  if (!e) return;
  const parts = Object.entries(e.pub.released ?? {}).map(([def, n]) => `${n} ${data.cardDefsById[def]?.name ?? def}`).join(' and ');
  openPop('withheld', `<div class="sh-head"><h2>The withheld cards join the deck!</h2></div><div class="sh-body"><p>The Game deck has gone through once, so the cards held back at the start are shuffled in: <b>${esc(parts)}</b> — from now on the full deck is in play.</p><p class="note">Closes by itself in 10 s — tap OK, or outside, to dismiss it now.</p></div><div class="sh-foot"><button class="btn gold wide" data-popok id="withheldOk">OK</button></div>`, { sticky: false, autoMs: 10000 });
}
/** v31.7: the desktop's AI turn summary. Offline only, so an online guest is not held up and the host does not stall the room.
 *  v31.28: online too, but never blocking: the same sheet, non-sticky, so it closes itself after a FIXED 10 s (v32.8,
 *  Update 6: the old spd(9000) was ~450 ms at instant speed, so the sheet flashed by unreadably — the same bug class
 *  as the v31.32 Draw popup and the v31.34 withheld-cards popup) and
 *  playEvents never awaits it, so the host's apply loop and a guest's drain run on while the sheet is up. Both screens
 *  see it (host and guest); only AI turns are summarised, never another human's. */
async function maybeAiTurnSummary(events) {
  if (!events?.some(e => e.type === 'turnEnded')) return;
  const ended = [...events].reverse().find(e => e.type === 'turnEnded');
  const pid = ended?.pub?.player; const s = st(); const pl = s?.players?.find(p => p.id === pid);
  if (!pl || pl.controller !== 'ai') return;
  const sum = G.aiTurnSummary(G.eventsOfTurn(s.log, pid), s, data, pid);
  if (sum.skip) return;
  const body = sum.sections.map(sec => `<div class="sec">${esc(sec.title)}</div><ul class="poplines">${sec.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`).join('');
  if (C.NET) {   // v31.28: online, never wait for OK — the sheet closes itself; playEvents does not await it
    openPop('aiTurn', `<div class="sh-head"><h2>${esc(sum.name)}<small>Turn ${sum.turn ?? ''} · what the AI did</small></h2></div><div class="sh-body">${body}<p class="note">Closes by itself in 10 s — tap OK, or outside, to dismiss it now.</p></div><div class="sh-foot"><button class="btn gold wide" data-popok id="aiSumOk">OK</button></div>`, { sticky: false, autoMs: 10000 });
    return;
  }
  await openPop('aiTurn', `<div class="sh-head"><h2>${esc(sum.name)}<small>Turn ${sum.turn ?? ''} · what the AI did</small></h2></div><div class="sh-body">${body}<p class="note">OK, or tap outside, to go on.</p></div><div class="sh-foot"><button class="btn gold wide" data-popok id="aiSumOk">OK</button></div>`, { sticky: true });
}

// ------------------------------------------------------------------ test hook (the same shape as the desktop page's)
window.__imperator = {
  state: () => (C.S ? st() : null), busy: () => C.busy || C.autoRoll, viewer: () => C.viewer, legal: () => (C.S ? mineNow() : []),
  suggest: () => (C.S && !isGuest() ? G.aiMove(C.S) : null), play: a => C.apply(a), sounds: () => SND.played.slice(-80), label: () => C.uiLabel, ui: 'mobile',
  mapFocus: (fx, fy, z) => MV.focus(fx, fy, z), rerender: () => render(), perfReset: () => { perf.renders = 0; perf.ms = []; },
  map: () => ({ ...MV.V }), nudge: () => ({ ...nudge }), perf: () => { const a = [...perf.ms].sort((x, y) => x - y); return { renders: perf.renders, n: a.length, avg: a.reduce((t, x) => t + x, 0) / (a.length || 1), p95: a[Math.floor(a.length * 0.95)] ?? 0, max: a[a.length - 1] ?? 0 }; }, steps: () => C.S?.steps.length ?? null,
  popup: () => popKind, sheet: () => sheetKind, gate: pid => (C.S ? gateFor(pid) : null), battleOpen: () => popKind === 'battle',
  setSpeed: v => { C.speed = v; },
  // v30.2 (the desktop's online hooks, guest side): the link state; a dropped link (as if the network went away); a page that fails
  // to apply its next update (v26.1: it must ask the host for the whole view)
  net: () => (isGuest() ? { role: 'guest', code: C.NET.code, me: C.NET.me, pending: !!C.NET.pending, seats: C.NET.client.lobby?.seats ?? [], queued: C.NET.q.length, status: C.NET.client.status,
    hostAway: !!C.NET.client.hostAway, ai: !!C.NET.client.ai, lost: C.NET.lost ?? null, statuses: C.NET.statuses ?? [], reconnects: C.NET.client.reconnects ?? 0, seat: C.NET.client.seat,
    seq: C.NET.client.seq, shown: C.NET.shown ?? null, resyncs: C.NET.client.resyncs, resynced: C.NET.resynced ?? 0, broke: C.NET.broke ?? 0 }
    // v30.4 (the desktop's host hooks): the room, its seats, the guests' moves waiting, the wake lock
    : isHost() ? { role: 'host', code: C.NET.code, me: C.NET.me, salt: C.NET.salt, inbox: C.NET.inbox.length, started: C.NET.room.started, ready: C.NET.room.ready(), wake: NETH.wake(),
      seats: C.NET.room.seats.map(x => ({ i: x.i, kind: x.kind, name: x.name, taken: !!x.token, connected: !!x.connected, peer: !!x.peer })), seq: C.NET.room.last?.seq ?? null, resyncs: C.NET.room.resyncs ?? 0 } : null),
  hostQuiet: on => { if (isHost()) C.NET.quiet = !!on; },
  netDrop: () => { const c = isGuest() && C.NET.client; if (c) { try { c.transport.close(); } catch { /* */ } c.linkLost('LINK_LOST'); } },
  netBreak: () => { if (isGuest()) C.NET.throwOnce = true; },
  keyOf: a => { const d = C.S && G.findDesc(mineNow(), a); return d ? G.descKey(d) : null; },
};
$('#popScrim').onclick = () => { if (popKind === 'aiTurn' || popKind === 'gameRoll') { closePop(); return; } if (popKind && !popSticky) closePop(); };
boot();
