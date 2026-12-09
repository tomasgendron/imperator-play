// The turn machine and everything that happens inside a turn (PLAN 4.1 to 4.4; rules 16, 17, 18.k, 18.t, 19, 20).
// Steps: resources -> gameRoll -> revoltRoll -> actions (17.a). The settle hook moves the turn along and stops whenever a frame
// (a dice click, a deck click, a choice) is waiting. `turn.sub` records which step has already started this turn.
import { fail, check, emit, roll, pushFrame, popFrame, topFrame, mustPlayer, playerOf, orderFrom, awardPrestige, toDiscard, drawTop, shuffleIn, onSettle } from './core.js';
import { shuffle } from './rng.js';
import { define, defineRoll } from './actions.js';
import * as S from './selectors.js';

const isInt = n => Number.isInteger(n);
const nm = (data, id) => data.provincesById[id]?.name ?? id;

// ------------------------------------------------------------------ small shared mutations
export function changeTroops(ctx, id, delta, reason = null) {
  const { state, data } = ctx;
  const p = state.provinces[id];
  if (id === 'roma' && delta > 0) {                                   // Roma's cap of 20: any troop above it is simply lost (12.k)
    const room = Math.max(0, data.rules.romaMaxTroops - p.troops);
    if (delta > room) { emit(ctx, 'romaCapLost', { rule: '12.k', pub: { lost: delta - room, cap: data.rules.romaMaxTroops, reason } }); delta = room; }
    if (!delta) return 0;
  }
  const wasUnder = S.isUnderGarrisoned(state, data, id);
  p.troops += delta;
  const nowUnder = S.isUnderGarrisoned(state, data, id);
  if (wasUnder !== nowUnder) emit(ctx, 'garrisonStatusChanged', { rule: '17.q', pub: { province: id, own: p.troops, min: S.minGarrison(state, data, id).min, underGarrisoned: nowUnder } });
  return delta;
}
/** Player-chosen additions to Roma may not overflow its cap (Q77 default: refused, not silently lost). */
export const checkRomaRoom = (ctx, id, n) => check(id !== 'roma' || n <= S.romaRoom(ctx.state, ctx.data), 'ROMA_CAP', `Roma can hold at most ${ctx.data.rules.romaMaxTroops} troops; it has room for ${S.romaRoom(ctx.state, ctx.data)} more (12.k).`, '12.k');

/** v31.30 (19.k): a built Wall defends its province from ALL sides — there is no facing any more. `walls` is filled
 * with every neighbouring province (sorted), so any non-empty list means "walled" (see S.hasWall); one Wall per province (19.l). */
function buildPiece(ctx, pid, piece, province, { free }) {
  const { state, data } = ctx;
  check(S.controls(state, pid, province), 'NOT_YOURS', `${nm(data, province)} is not one of your provinces.`, '19.f');
  const p = state.provinces[province];
  if (piece === 'road') {
    check(!p.road, 'ROAD_EXISTS', `${nm(data, province)} already has a Road.`, '19.f');
    p.road = true;
    emit(ctx, 'roadBuilt', { actor: pid, rule: '19.f', pub: { player: pid, province, free } });
  } else {
    check(!p.walls.length, 'WALL_EXISTS', `${nm(data, province)} already has a Wall (19.l: one per province).`, '19.l');
    p.walls = [...S.neighbours(data, province)].sort();
    emit(ctx, 'wallBuilt', { actor: pid, rule: '19.k', pub: { player: pid, province, free } });
  }
}

export function spendAction(ctx, what) {
  const { state, data } = ctx; const t = state.turn; const cap = S.effectiveActionsPerTurn(state, data);
  check(t.actionsUsed < cap, 'NO_ACTIONS_LEFT', `You have already used your ${cap} actions this turn.`, '17.e');
  t.actionsUsed += 1;
  emit(ctx, 'actionSpent', { rule: '17.e', pub: { player: t.activePlayerId, action: what, used: t.actionsUsed, of: cap } });
}

// ------------------------------------------------------------------ start of a turn: Resources step (17.d, 20.b, 20.c)
function beginResources(ctx) {
  const { state, data } = ctx; const t = state.turn; const pid = t.activePlayerId;
  for (const id of Object.keys(state.provinces).sort()) {    // natives heal when their timer is up (17.v, Q27)
    const p = state.provinces[id];
    if (p.healAtTurn !== null && t.number >= p.healAtTurn) {
      p.healAtTurn = null;
      if (p.native.count !== null && p.native.present !== p.native.count) { p.native.present = p.native.count; emit(ctx, 'nativesHealed', { rule: '17.v', pub: { province: id, present: p.native.count } }); }
    }
  }
  t.bonusTroopsGained = [];
  for (const id of S.provincesOf(state, pid)) {
    if (!S.earnsBonusTroop(state, data, id)) continue;
    changeTroops(ctx, id, 1);
    t.bonusTroopsGained.push({ province: id, n: 1 });
    emit(ctx, 'bonusTroopsGranted', { actor: pid, rule: state.provinces[id].status === 'allied' ? '19.r' : '20.b', pub: { player: pid, province: id, n: 1, ...(state.provinces[id].status === 'allied' ? { allied: true } : {}) } });
  }
  const pl = mustPlayer(state, pid);
  // v31.24 (18.r, 18.x): a Bee-redirected steal waiting for this player fires now — their bonus troops were just
  // granted above, so they all go to Roma. Resource Card troops placed later this turn are not taken: the penalty
  // lands at the beginning of the turn, as Tomas specified.
  turnHooks.pendingStealToRoma?.(ctx, pid);
  if (pl.startIncome && pl.startProvince && state.provinces[pl.startProvince].status === 'starting' && state.provinces[pl.startProvince].owner === pid) {
    pl.gold += data.rules.startProvinceGold;                           // +1 Gold while the start province is held and never defeated (17.d, 20.k)
    emit(ctx, 'startProvinceGold', { actor: pid, rule: '20.k', pub: { player: pid, province: pl.startProvince, gold: data.rules.startProvinceGold } });
  }
  const net = S.roadNetwork(state, data, pid);                         // Merchant Bonus: longest Roma-reaching Road network only (22.b)
  const bonus = S.merchantBonusFor(state, data, pid, net.roads);
  if (pl.noMerchantBonus) {                                            // v31.40 (18.ae): Bandits on the Road! — no Merchant Bonus this turn; the flag is consumed
    pl.noMerchantBonus = false;
    emit(ctx, 'merchantBonusBlocked', { actor: pid, rule: '18.ae', pub: { player: pid, roads: net.roads, gold: bonus } });
  } else if (bonus) {
    pl.gold += bonus;
    pl.merchantBonusCollected = (pl.merchantBonusCollected ?? 0) + bonus;   // v32.11 (22.b): running total for the Roads popup (old saves start at 0; a Bandits-blocked turn pays 0 and adds nothing)
    emit(ctx, 'merchantBonus', { actor: pid, rule: '22.b', pub: { player: pid, roads: net.roads, gold: bonus, provinces: net.provinces } });
  }
  pushFrame(ctx, { kind: 'draw', deck: 'resource', reason: 'resourcesStep', player: pid });
}

// ------------------------------------------------------------------ drawing cards (PLAN 4.1 row 2)
function drawCard(ctx, f) {
  const { state, data } = ctx; const pid = f.player; const pl = mustPlayer(state, pid);
  popFrame(ctx);
  let uid = drawTop(ctx, f.deck);                                     // an empty pile is rebuilt from its discard pile first (18.l)
  if (uid === null) { emit(ctx, 'deckEmpty', { actor: pid, rule: '18.l, Q46', pub: { deck: f.deck, player: pid } }); return; }
  // v32.38 (18.ag): a Treason!-forced draw must be a DIFFERENT punishment from Recall General — a Recall that comes up is
  // set aside and drawn again. Set aside, don't shuffle back at once: each Recall drawn shrinks the pile, and drawTop
  // rebuilds it from the discards when empty (18.l), so the loop always terminates (10 of the 12 RID cards are not
  // Recall, and they are always in the draw pile or the discards, never held). The set-aside cards are shuffled back after.
  if (f.deck === 'displeased' && f.excludeDef) {
    const aside = [];
    for (let guard = 0; state.cards[uid].def === f.excludeDef; guard++) {
      aside.push(uid);
      emit(ctx, 'treasonRedrawn', { actor: pid, rule: '18.ag', pub: { player: pid, def: f.excludeDef } });
      if (guard > 200) { for (const u of aside) shuffleIn(state, u); emit(ctx, 'deckEmpty', { actor: pid, rule: '18.ag', pub: { deck: f.deck, player: pid, reason: 'guard' } }); return; }
      uid = drawTop(ctx, f.deck);
      if (uid === null) { for (const u of aside) shuffleIn(state, u); emit(ctx, 'deckEmpty', { actor: pid, rule: '18.l, Q46', pub: { deck: f.deck, player: pid } }); return; }
    }
    for (const u of aside) shuffleIn(state, u);
  }
  // max 1 held: a 2nd Garrison Requirement, Battlefield Imperator or Horn of Titus Pullus is shuffled back and the player draws again (18.t, 18.w)
  const blockedFor = u => data.rules.uniqueHeldCards.includes(state.cards[u].def) && S.holdsUnique(state, pid, state.cards[u].def);
  for (let guard = 0; f.deck === 'game' && blockedFor(uid); guard++) {
    const blocked = state.cards[uid].def;
    shuffleIn(state, uid);
    emit(ctx, 'cardReshuffled', { actor: pid, rule: { garrison_requirement: '18.t', battlefield_imperator: '18.w', horn_of_titus_pullus: '18.y' }[blocked] ?? '18.l', pub: { player: pid, def: blocked, reason: 'max 1 held; shuffled back, drawing again' } });
    if (!state.decks.game.some(u => !blockedFor(u))) {
      // Q78 (Vidi 2026-10-21): only unholdable cards left in the draw pile -> shuffle the discard pile, draw a valid card from it,
      // and put the rest of that shuffled discard pile UNDERNEATH the cards left in the draw pile (18.l)
      const pile = shuffle(state.rng, state.discards.game); state.discards.game = [];
      const i = pile.findIndex(u => !blockedFor(u));
      state.decks.game.push(...(i < 0 ? pile : [...pile.slice(0, i), ...pile.slice(i + 1)]));
      if (i < 0) { emit(ctx, 'deckEmpty', { actor: pid, rule: '18.t, Q78', pub: { deck: 'game', player: pid, reason: 'only cards you may not hold are left' } }); return; }
      emit(ctx, 'discardShuffledUnder', { actor: pid, rule: '18.l, Q78', pub: { deck: 'game', player: pid, underneath: pile.length - 1 } });
      uid = pile[i]; break;
    }
    if (guard > 200) { emit(ctx, 'deckEmpty', { actor: pid, rule: '18.t, Q78', pub: { deck: 'game', player: pid, reason: 'guard' } }); return; }
    uid = drawTop(ctx, 'game');
  }
  const defId = state.cards[uid].def; const def = data.cardDefsById[defId];
  if (f.deck === 'resource') {
    const e = def.effect;
    emit(ctx, 'cardDrawn', { actor: pid, rule: '20.c', pub: { player: pid, deck: 'resource', def: defId, uid, reason: f.reason } });
    if (e.handler === 'gainResources') {
      const { gold = 0, troops = 0 } = e.params;
      pl.gold += gold;
      emit(ctx, 'resourceApplied', { actor: pid, rule: '20.g', pub: { player: pid, def: defId, gold, troops } });
      toDiscard(state, uid);
      // v32.41 (#40): the chooser only opens when every troop fits somewhere — a lone Roma with less room than
      // the count cannot take them, so the troops are lost to the cap like the old no-allowed case (12.k).
      const room = S.troopPlaceRoom(state, data, pid);
      if (troops > 0 && room.total >= troops) pushFrame(ctx, { kind: 'placeTroops', player: pid, count: troops, allowed: room.allowed, reason: 'resourceCard' });
      else if (troops > 0) emit(ctx, 'romaCapLost', { rule: '12.k', pub: { lost: troops, cap: data.rules.romaMaxTroops, reason: 'resourceCard' } });
    } else {   // freeBuild: build now or save (20.f); the card waits in savedResources so it is never lost (13.1)
      pl.savedResources.push({ uid, drawnOnTurn: state.turn.number });
      pushFrame(ctx, { kind: 'resourceBuild', player: pid, card: uid, piece: e.params.piece });
    }
    return;
  }
  if (f.deck === 'displeased') {
    emit(ctx, 'displeasedDrawn', { actor: pid, rule: f.reason === 'treason' ? '18.ag' : f.reason === 'saturnalia' ? '18.ah' : '16.m', pub: { player: pid, def: defId, uid, reason: f.reason, ...(f.noRedirect ? { noRedirect: true } : {}) } });
    toDiscard(state, uid);
    turnHooks.displeased(ctx, pid, defId, { noRedirect: !!f.noRedirect });   // displeased.js: the Busy Little Bee! window, then the effect (18.o-18.u, 18.x) — skipped for Treason! (18.ag)
    return;
  }
  // game deck
  // v31.3: an auto-played Game Card (Prestige 18.k, Garrison Requirement 18.t) is still a draw: say so first, in public (the card is shown
  // face up at once), so the log never loses 'X draws a Game Card' for a Game Roll reward (16.c, 16.l) or a battle or purchase draw
  if (def.onDraw === 'autoPlay' || def.onDraw === 'autoPlayInPlay') emit(ctx, 'cardDrawn', { actor: pid, rule: '18.j', pub: { player: pid, deck: 'game', reason: f.reason, def: defId, uid, autoPlay: true } });
  if (def.onDraw === 'autoPlay') {                      // Prestige: played at once, +1, to the bottom (18.k)
    emit(ctx, 'cardPlayed', { actor: pid, rule: '18.k', pub: { player: pid, def: defId, uid, auto: true } });
    toDiscard(state, uid);
    awardPrestige(ctx, pid, def.effect.params.amount, 'prestigeCard', '18.g');
    return;
  }
  if (def.onDraw === 'autoPlayInPlay') {                // Garrison Requirement -1: in play at once, one per player (a duplicate was shuffled back above, 18.t, Q11)
    pl.inPlay.push({ uid, since: state.turn.number });
    emit(ctx, 'cardPlayed', { actor: pid, rule: '18.t', pub: { player: pid, def: defId, uid, auto: true, inPlay: true } });
    return;
  }
  pl.hand.push({ uid, drawnOnTurn: state.turn.number });
  emit(ctx, 'cardDrawn', { actor: pid, rule: '18.j', pub: { player: pid, deck: 'game', reason: f.reason }, priv: { uid, def: defId }, privTo: [pid] });
}
define('DRAW_CARD', { frame: ['draw'], run: (ctx) => drawCard(ctx, topFrame(ctx.state)) });

// ------------------------------------------------------------------ placement and building frames
define('PLACE_TROOPS', {
  frame: ['placeTroops'],
  run(ctx, a) {
    const { state, data } = ctx; const f = topFrame(state);
    check(Array.isArray(a.placements) && a.placements.length, 'BAD_PLACEMENT', 'placements: [{province, n}] is required.');
    let total = 0;
    for (const x of a.placements) {
      check(isInt(x.n) && x.n >= 1, 'BAD_PLACEMENT', 'Each placement needs a whole number n >= 1.');
      check(f.allowed.includes(x.province), 'NOT_ALLOWED', `${nm(data, x.province)} is not a legal place for these troops.`, '20.j');
      total += x.n;
    }
    check(total === f.count, 'WRONG_COUNT', `Place exactly ${f.count} troop(s) (you placed ${total}).`, '20.j');
    for (const x of a.placements) checkRomaRoom(ctx, x.province, a.placements.filter(y => y.province === x.province).reduce((t, y) => t + y.n, 0));
    popFrame(ctx);
    for (const x of a.placements) {
      const n = changeTroops(ctx, x.province, x.n);
      emit(ctx, 'troopsPlaced', { actor: f.player, rule: '20.j', pub: { player: f.player, province: x.province, n: x.n, reason: f.reason } });
      if (f.reason === 'resourceCard' && f.player === state.turn.activePlayerId && n) state.turn.bonusTroopsGained.push({ province: x.province, n, source: 'resourceCard' });   // 18.r, Q41
    }
    // v32.41 (#40): a bought pack is paid for up front and placed through this frame, so the purchase is only
    // logged once the troops land — with the split, so the summary can name every province (17.p).
    if (f.reason === 'buyTroops') emit(ctx, 'troopsBought', { actor: f.player, rule: '17.p', pub: { player: f.player, province: a.placements[0].province, n: total, gold: f.gold, placements: a.placements } });
  },
});

function takeSavedCard(ctx, pid, uid) {
  const pl = mustPlayer(ctx.state, pid);
  const i = pl.savedResources.findIndex(c => c.uid === uid);
  check(i >= 0, 'NO_SUCH_CARD', 'That saved Resource card is not yours.');
  pl.savedResources.splice(i, 1);
  toDiscard(ctx.state, uid);
}
const pieceOf = (ctx, uid) => ctx.data.cardDefsById[ctx.state.cards[uid].def].effect.params.piece;
/** v27: a Resource card (Road / Wall) is used to build; the public event the "card played" popup shows (20.f). */
const usedEvent = (ctx, pid, uid, a) => emit(ctx, 'resourceCardUsed', { actor: pid, rule: '20.f', pub: { player: pid, def: ctx.state.cards[uid].def, uid, piece: pieceOf(ctx, uid), province: a.province } });

define('RESOURCE_BUILD', {
  frame: ['resourceBuild'],
  run(ctx, a) {
    const f = topFrame(ctx.state);
    check(['build', 'save'].includes(a.mode), 'BAD_MODE', 'mode must be "build" or "save".');
    if (a.mode === 'build') {
      usedEvent(ctx, f.player, f.card, a);
      buildPiece(ctx, f.player, f.piece, a.province, { free: true });
      takeSavedCard(ctx, f.player, f.card);
    } else emit(ctx, 'resourceSaved', { actor: f.player, rule: '20.f', pub: { player: f.player, piece: f.piece } });
    popFrame(ctx);
  },
});
define('USE_SAVED_RESOURCE', {
  turn: true,
  run(ctx, a) {
    const pid = ctx.state.turn.activePlayerId;
    const pl = mustPlayer(ctx.state, pid);
    check(pl.savedResources.some(c => c.uid === a.cardUid), 'NO_SUCH_CARD', 'That saved Resource card is not yours.');
    usedEvent(ctx, pid, a.cardUid, a);
    buildPiece(ctx, pid, pieceOf(ctx, a.cardUid), a.province, { free: true });   // free, not an action (20.f, 19.p)
    takeSavedCard(ctx, pid, a.cardUid);
  },
});

// ------------------------------------------------------------------ free general move (15.j, 17.e, 17.z; Vidi 2026-10-22; v31.17: as many times as you want in a turn)
/** Where the active player's general may go with the free move right now ([] when it is not available). A recalled general is
 * under house arrest in Rome until the recall ends (18.o, v31.17, Tomas's ruling). */
export function generalMoveTargets(state, data, pid) {
  const o = data.rules.generalMove ?? { free: true, oncePerTurn: false, chainOnly: true };
  const pl = state.players.find(p => p.id === pid); const at = pl?.general?.at;
  if (!o.free || !at || S.generalRecalled(state, pid) || (o.oncePerTurn && state.turn.generalMoved)) return [];
  return S.provincesOf(state, pid).filter(id => id !== at && (!o.chainOnly || S.generalMoveRoute(state, data, pid, at, id))).sort();
}
/** v31.38 (18.o): where the general may be PLACED on the turn his recall ends — any owned province, before the Game Roll is
 * rolled. [] outside that window: the recall must have just ended (turn.sub.recallMove, set in nextTurn), the turn must be
 * at the Game Roll frame, and the general must still be in Roma. Leaving Roma he may go to any owned province (generalMoveRoute). */
export function recallMoveTargets(state, data, pid) {
  if (state.phase !== 'turn' || state.turn.step !== 'gameRoll' || !state.turn.sub?.recallMove) return [];
  const pl = state.players.find(p => p.id === pid);
  if (pl?.general?.at !== 'roma') return [];
  return generalMoveTargets(state, data, pid);
}
define('MOVE_GENERAL', {
  turn: true,
  run(ctx, a) {
    const { state, data } = ctx; const pid = active(ctx); const pl = mustPlayer(state, pid); const o = data.rules.generalMove;
    const g = data.generalsById[pl.general?.id]?.name ?? 'Your general';
    check(pl.general?.at, 'NO_GENERAL', `${g} is not on the map.`, '15.j');
    check(!S.generalRecalled(state, pid), 'GENERAL_RECALLED', `${g} is recalled to Rome until the end of turn ${pl.generalRecalledThroughTurn}: he cannot leave Rome (18.o).`, '18.o');
    check(!(o.oncePerTurn && state.turn.generalMoved), 'GENERAL_MOVED', `${g} already moved this turn: the free general move is once per turn (15.j).`, '15.j');
    mustControl(ctx, a.to, pid);
    check(a.to !== pl.general.at, 'SAME_PROVINCE', `${g} is already in ${nm(data, a.to)}.`);
    const route = S.generalMoveRoute(state, data, pid, pl.general.at, a.to);
    if (o.chainOnly) check(route, 'NO_ROUTE', `No chain of your own provinces connects ${nm(data, pl.general.at)} and ${nm(data, a.to)} (15.j, 17.z).`, '15.j');
    const from = pl.general.at; pl.general.at = a.to; state.turn.generalMoved = true;   // free: no action, no Gold, no troops (15.j); as many times as you want per turn (v31.17)
    emit(ctx, 'generalMoved', { actor: pid, rule: '15.j', pub: { player: pid, from, to: a.to, path: route?.path ?? [from, a.to] } });
  },
});
// ------------------------------------------------------------------ the recall-end placement (18.o, v31.38): on the turn a recall ends, the general
// may be placed in any owned province BEFORE the Game Roll is rolled — free, not an action, and it does not use the
// Actions step. The gate (apply.js `preRoll`) allows it only at the Game Roll frame; the run also needs the flag
// nextTurn set when the recall ended, and the general still in Roma. Placing him spends the offer for this turn.
define('RECALL_MOVE_GENERAL', {
  preRoll: true,
  run(ctx, a) {
    const { state, data } = ctx; const pid = active(ctx); const pl = mustPlayer(state, pid);
    const g = data.generalsById[pl.general?.id]?.name ?? 'Your general';
    check(pl.general?.at === 'roma', 'NOT_IN_ROMA', `${g} is not in Roma.`, '18.o');
    check(state.turn.sub?.recallMove, 'NO_RECALL_MOVE', 'The recall placement is only offered on the turn a recall ends, before the Game Roll (18.o).', '18.o');
    check(!S.generalRecalled(state, pid), 'GENERAL_RECALLED', `${g} is recalled to Rome until the end of turn ${pl.generalRecalledThroughTurn}: he cannot leave Rome (18.o).`, '18.o');
    check(recallMoveTargets(state, data, pid).includes(a.to), 'NO_RECALL_TARGET', `${g} cannot be placed in ${nm(data, a.to)} now (18.o).`, '18.o');
    pl.general.at = a.to; state.turn.generalMoved = true; state.turn.sub.recallMove = false;   // free: no action, no Gold, no troops (15.j, 18.o)
    emit(ctx, 'generalMoved', { actor: pid, rule: '18.o', pub: { player: pid, from: 'roma', to: a.to, path: ['roma', a.to] } });
  },
});

// ------------------------------------------------------------------ selling cards (20.p, 17.o; Vidi 2026-10-22)
/** Cards the active player may sell right now: Game Cards in hand and saved Resource cards; 2 Gold each from the bank. */
export function sellableCards(state, data, pid) {
  const o = data.rules.sellCard; const pl = state.players.find(p => p.id === pid);
  if (!o || !pl) return [];
  const out = [];
  for (const c of pl.hand) if (o.decks.includes(state.cards[c.uid].deck)) out.push(c.uid);
  if (o.fromSaved) for (const c of pl.savedResources) if (o.decks.includes(state.cards[c.uid].deck)) out.push(c.uid);
  return out;
}
define('SELL_CARD', {
  turn: true,
  run(ctx, a) {
    const { state, data } = ctx; const pid = active(ctx); const pl = mustPlayer(state, pid);
    check(sellableCards(state, data, pid).includes(a.cardUid), 'NO_SUCH_CARD', 'Pick a Game Card or Resource card from your hand to sell (20.p).', '20.p');
    const gold = S.sellGold(state, data, pid, a.cardUid);   // v31.37 (18.aa): 3 while holding Coin Master (Selling a Card); v32.12: also when selling that Coin Master itself (3, then the bonus ends)
    const bonus = gold - data.rules.sellCard.gold;
    const saved = pl.savedResources.some(c => c.uid === a.cardUid);
    const list = saved ? pl.savedResources : pl.hand;
    list.splice(list.findIndex(c => c.uid === a.cardUid), 1);
    toDiscard(state, a.cardUid);
    pl.gold += gold;   // from the bank, never Roma's Gold pile (12.k); not an action (17.e, 17.o)
    emit(ctx, 'cardSold', { actor: pid, rule: '20.p', pub: { player: pid, card: state.cards[a.cardUid].def, deck: state.cards[a.cardUid].deck, gold, saved, ...(bonus ? { coinMaster: bonus } : {}) } });
    if (bonus) emit(ctx, 'coinMasterBonus', { actor: pid, rule: '18.aa', pub: { player: pid, def: 'coin_master_selling', gold: bonus, reason: 'sale', sold: state.cards[a.cardUid].def, ...(state.cards[a.cardUid].def === 'coin_master_selling' ? { self: true } : {}) } });   // shown, then back to the hand (v32.12: unless it is the card sold — then it is gone and the bonus ends)
  },
});

// ------------------------------------------------------------------ Game Roll (16.c to 16.n, 17.b)
export function romaConvert(ctx) {
  const { state, data } = ctx; const per = data.rules.romaGoldPerTroop;
  while (state.roma.goldPile >= per) {
    state.roma.goldPile -= per; changeTroops(ctx, 'roma', 1, 'goldPile');
    emit(ctx, 'romaGoldConverted', { rule: '12.k', pub: { goldPile: state.roma.goldPile, romaTroops: state.provinces.roma.troops } });
  }
}

function afterTax(ctx, pid) {
  const { state, data } = ctx;
  if (S.displeasedQualifies(state, data, pid)) pushFrame(ctx, { kind: 'draw', deck: 'displeased', reason: 'romeRoll', player: pid });
  else emit(ctx, 'displeasedSkipped', { actor: pid, rule: '16.m', pub: { player: pid, prestige: playerOf(state, pid).prestige, troops: S.totalTroops(state, pid), reason: 'does not qualify (needs 4 Prestige or 20 troops)' } });
}

function romeRoll(ctx, pid, number) {
  const { state, data } = ctx; const pl = mustPlayer(state, pid); const holder = S.romaHolder(state);
  emit(ctx, 'romeRoll', { actor: pid, rule: '16.d', pub: { roller: pid, number, carthageDefeated: state.carthage.defeated } });
  const tax = data.rules.romeRollTaxGold;
  if (holder === pid) emit(ctx, 'romeTaxPaid', { actor: pid, rule: '12.l', pub: { player: pid, nothing: true, reason: 'the holder of Roma pays nothing' } });
  else if (pl.gold >= tax) {
    pl.gold -= tax;
    if (holder) mustPlayer(state, holder).gold += tax; else { state.roma.goldPile += tax; }
    emit(ctx, 'romeTaxPaid', { actor: pid, rule: '16.j', pub: { player: pid, gold: tax, to: holder ?? 'roma' } });
    if (!holder) romaConvert(ctx);
  } else {
    const options = S.sparingProvinces(state, data, pid);
    if (!options.length) emit(ctx, 'taxTroopSkipped', { actor: pid, rule: '16.j', pub: { player: pid, reason: 'merciful' } });
    else { pushFrame(ctx, { kind: 'chooseProvince', purpose: 'taxTroop', player: pid, options }); return; }
  }
  afterTax(ctx, pid);
}

defineRoll('gameRoll', (ctx, f) => {
  const { state, data } = ctx; const pid = f.player;
  state.turn.sub.recallMove = false;   // v31.38 (18.o): the roll is made — the recall placement offer is spent, placed or not
  let v = roll(ctx, data.rules.dice.gameRoll, 'gameRoll', pid);
  const pl = mustPlayer(state, pid); const eg = data.rules.earlyGameRerolls;
  if (pl.gameRollsTaken < eg.gameRollsPerPlayer) {                   // early-game protection: re-roll 1, 2, 9, 10 in a player's first 2 Game Rolls (16.d, 17.b)
    for (let guard = 0; eg.reroll.includes(v) && guard < 100; guard++) {
      emit(ctx, 'gameRollRerolled', { actor: pid, rule: '16.d', pub: { value: v, rollNo: pl.gameRollsTaken + 1, reason: 'early-game protection' } });
      v = roll(ctx, data.rules.dice.gameRoll, 'gameRoll', pid);
    }
  }
  pl.gameRollsTaken += 1;
  popFrame(ctx);
  // Rolls 2 and 9 follow who controls Carthage now. carthage.defeated is history and does not decide this.
  // v32.16 (16.n/16.o): when a player controls Carthage, or Carthage is destroyed for good (carthage.destroyedForGood,
  // set in battle.js finishDecree, cleared only when Roma falls, 12.g), a 2 or 9 is no longer a dead turn — the Game Roll
  // is made again until it is not 2 or 9, mirroring the early-game re-roll guard (16.d). The new value then resolves
  // normally (a Rome Roll or a province number). Otherwise neutral or unowned Carthage (fresh, after a revolt, or back
  // after Roma) raises a Senate Decree. 1 and 10 stay Rome Rolls.
  const playerControlsCarthage = state.players.some(p => S.controls(state, p.id, 'carthage'));
  const closed = !!state.carthage.destroyedForGood;
  if (data.rules.decreeNumbers.includes(v) && (playerControlsCarthage || closed)) {
    const rule = closed && !playerControlsCarthage ? '16.o' : '16.n';
    for (let guard = 0; data.rules.decreeNumbers.includes(v) && guard < 100; guard++) {
      emit(ctx, 'gameRollRerolled', { actor: pid, rule, pub: { value: v, rollNo: pl.gameRollsTaken, reason: 'senateSatisfied' } });
      v = roll(ctx, data.rules.dice.gameRoll, 'gameRoll', pid);
    }
  }
  if (data.rules.romeRollNumbers.includes(v)) { emit(ctx, 'gameRollResolved', { actor: pid, rule: '16.d', pub: { value: v, kind: 'rome' } }); romeRoll(ctx, pid, v); return; }
  if (data.rules.decreeNumbers.includes(v)) {
    emit(ctx, 'gameRollResolved', { actor: pid, rule: '16.n', pub: { value: v, kind: 'decree' } });
    emit(ctx, 'senateDecree', { actor: pid, rule: '16.n', pub: { number: v } });
    turnHooks.startDecree(ctx, pid);                              // battle.js: legions, one combined battle (16.n, M2)
    return;
  }
  const matches = Object.keys(state.provinces).sort().filter(id => state.provinces[id].number === v && state.provinces[id].owner !== null);
  emit(ctx, 'gameRollResolved', { actor: pid, rule: '16.c', pub: { value: v, kind: 'number', owners: matches.map(id => ({ province: id, owner: state.provinces[id].owner })) } });
  const cards = [];
  for (const who of orderFrom(state, pid)) {                    // turn order from the active player (16.c, 16.l)
    let got = false;
    for (const id of matches.filter(m => state.provinces[m].owner === who)) {
      if (!S.earnsReward(state, data, id)) { emit(ctx, 'rewardDenied', { actor: who, rule: '17.q', pub: { player: who, province: id, reason: 'below the garrison needed (17.q, 19.g)', need: S.rewardNeed(state, data, id), own: state.provinces[id].troops } }); continue; }   // v32.1 (Q233): need/own for the on-screen reason
      const p = state.provinces[id];
      if (p.reward === 'gold') mustPlayer(state, who).gold += 1; else changeTroops(ctx, id, 1);   // a reward troop goes into the province that earned it (Q6)
      emit(ctx, 'rewardGranted', { actor: who, rule: '16.k', pub: { player: who, province: id, reward: p.reward, number: v } });
      got = true;
    }
    if (got) cards.push(who);                                   // one Game Card per player per roll, even with two matching provinces (16.l)
  }
  for (const who of cards.reverse()) pushFrame(ctx, { kind: 'draw', deck: 'game', reason: 'reward', player: who });   // first player ends on top
});

// ------------------------------------------------------------------ Revolt Roll and revolt (17.c, 17.r, 18.m)
export function moveSurvivors(ctx, pid, from, survivors, withGeneral, dest, rule = '17.c') {   // rule: 17.c revolt, 18.v Bribe the Ally!, 18.q Removed from Province (v31.3)
  const { state } = ctx; const pl = mustPlayer(state, pid);
  if (survivors > 0) { changeTroops(ctx, dest, survivors); emit(ctx, 'survivorsMoved', { actor: pid, rule, pub: { player: pid, from, to: dest, n: survivors, general: withGeneral } }); }
  if (withGeneral && pl.general) pl.general.at = dest;
}

export function resolveRevolt(ctx, pid, id, rest, source = 'revoltRoll', by = null) {
  const { state, data } = ctx; const pl = mustPlayer(state, pid); const p = state.provinces[id];
  const min = S.minGarrison(state, data, id).min;                                  // Pompey's lowered minimum when he is the owner (17.c, 15.d)
  const killed = Math.min(p.troops, Math.floor(min / 2) + 1);
  const survivors = p.troops - killed;
  const generalHere = pl.general?.at === id;
  Object.assign(p, { owner: null, status: 'native', startingOf: null, troops: 0, healAtTurn: null });   // roads and walls stay (17.c)
  if (p.native.count !== null) p.native.present = p.native.count;
  // v32.38 (18.m): a revolt fired by the Revolt! card resets the province's natives to 5 — harder to retake than the
  // province's own count (3–5, 17.h). The dice Revolt Roll (17.c) and extra revolt rolls are unchanged: natives restore
  // to the province's own count. Carthage keeps its own rule below: a revolted Carthage regains its spirit with 10
  // (16.n), which overrides this reset.
  const nativesReset = source === 'revoltCard' ? 5 : null;
  if (nativesReset !== null) p.native = { rolled: nativesReset, count: nativesReset, present: nativesReset };
  let regained = false;
  if (id === 'carthage' && state.carthage.defeated) {
    state.carthage.defeated = false; state.carthage.decreeLegionsLost = 0;
    const n = data.rules.carthageNative[0]; p.native = { rolled: n, count: n, present: n }; regained = true;
  }
  emit(ctx, 'provinceRevolted', { actor: pid, rule: '17.c', pub: { player: pid, province: id, minimum: min, killed, survivors, carthageRegainedSpirit: regained, source, by, general: generalHere, ...(nativesReset !== null && !regained ? { nativesReset } : {}) } });
  if (regained) emit(ctx, 'carthageRegainedSpirit', { rule: '16.n', pub: {} });
  // v31.28 (Tomas 2026-11-14, 12.f): losing Carthage to a revolt costs 2 Prestige, not 1.
  awardPrestige(ctx, pid, -(id === 'carthage' ? data.rules.prestige.carthage : data.rules.prestige.loss), 'revolt', '12.f');
  if (survivors > 0 || generalHere) {
    const cand = S.nearestOwned(state, data, pid, id);
    if (!cand.length) {
      emit(ctx, 'survivorsLost', { actor: pid, rule: '17.c', pub: { player: pid, from: id, n: survivors, reason: 'no other province to move to' } });
      if (generalHere) pl.general.at = null;
    } else if (cand.length === 1) moveSurvivors(ctx, pid, id, survivors, generalHere, cand[0]);
    else { pushFrame(ctx, { kind: 'chooseProvince', purpose: 'revoltSurvivors', player: pid, options: cand, from: id, survivors, general: generalHere, rest, source, by }); return false; }
  }
  return true;
}

/**
 * Resolves the revolts in `queue` one by one. Before each one, an owner who holds a Kill Revolt leader! is asked whether to block it
 * (18.f, 18.m: instant, any revolt aimed at its owner, no hold-a-turn, no card slot). `source` names what caused it (revoltRoll,
 * extraRevoltRoll, revoltCard). `asked` is the province whose question was just answered "let it happen".
 */
export function processRevolts(ctx, pid, queue, { source = 'revoltRoll', asked = null, by = null } = {}) {
  const { state, data } = ctx;
  const q = [...queue];
  while (q.length) {
    const id = q.shift();
    if (state.phase !== 'turn') return;
    if (state.provinces[id].owner !== pid || state.provinces[id].status !== 'conquered') continue;
    if (!S.canRevolt(state, data, id)) {   // 10+ troops, or the owner's general is stationed here: cannot revolt (17.c, muse batch)
      emit(ctx, 'revoltImmune', { actor: pid, rule: '17.c', pub: { player: pid, province: id, troops: state.provinces[id].troops, reason: S.revoltImmuneReason(state, data, id), general: S.generalProtects(state, id) } });
      continue;
    }
    const krl = id === asked ? null : mustPlayer(state, pid).hand.find(c => state.cards[c.uid].def === 'kill_revolt_leader');
    if (krl && data.rules.killRevoltLeaderAsked !== false) {
      pushFrame(ctx, { kind: 'responseWindow', window: 'revoltResponse', player: pid, province: id, rest: [...q], source, by, card: krl.uid, options: ['PLAY_CARD', 'PASS'] });
      return;
    }
    if (!resolveRevolt(ctx, pid, id, [...q], source, by)) return;           // a choice is needed: the frame carries the rest of the queue
  }
}
/** Response windows answered by PLAY_CARD / PASS, by `frame.window` (cards.js and battle.js fill this). */
export const responseWindows = {};

/**
 * At most 1 province revolts per Revolt Roll (17.c, 19.h; Vidi 2026-10-25): when 2+ provinces that can revolt share the number, one is
 * picked at random with equal odds by a die with as many sides as tied provinces (the game RNG, so the host decides online).
 * Returns { hit: [the one province] or [], tied: [all that could revolt], pick: die value or null }.
 */
export function pickRevolt(ctx, pid, cand) {
  const tied = [...cand].sort();
  if (tied.length < 2) return { hit: tied, tied, pick: null };
  const v = roll(ctx, tied.length, 'revoltPick', pid);
  return { hit: [tied[v - 1]], tied, pick: v };
}
export function revoltPickedEvent(ctx, pid, r, extra = false) {
  if (r.pick === null) return;
  emit(ctx, 'revoltPicked', { actor: pid, rule: extra ? '19.h' : '17.c', pub: { player: pid, provinces: r.tied, die: 'd' + r.tied.length, value: r.pick, province: r.hit[0], extra } });
}
defineRoll('revoltRoll', (ctx, f) => {
  const { state, data } = ctx; const pid = f.player;
  const v = roll(ctx, data.rules.dice.revoltRoll, 'revoltRoll', pid);
  popFrame(ctx);
  const match = S.revoltCandidates(state, pid).filter(id => state.provinces[id].number === v);
  const r = pickRevolt(ctx, pid, match.filter(id => S.canRevolt(state, data, id)));   // at most 1 revolts (17.c)
  const hit = r.hit;
  emit(ctx, 'revoltRoll', { actor: pid, rule: '17.c', pub: { player: pid, value: v, provinces: hit, ...(r.pick !== null ? { tied: r.tied } : {}) } });
  revoltPickedEvent(ctx, pid, r);
  for (const id of match.filter(m => !S.canRevolt(state, data, m))) emit(ctx, 'revoltImmune', { actor: pid, rule: '17.c', pub: { player: pid, province: id, troops: state.provinces[id].troops, reason: S.revoltImmuneReason(state, data, id), general: S.generalProtects(state, id) } });
  processRevolts(ctx, pid, hit);
});

// ------------------------------------------------------------------ choosing a province
/** Other modules (battle.js: decree legions) add purposes here. */
export const provinceChoiceHandlers = {};
/** Late-bound hooks set by battle.js (avoids a circular import). */
export const turnHooks = { startDecree: () => {}, displeased: () => {} };
define('CHOOSE_PROVINCE', {
  frame: ['chooseProvince'],
  run(ctx, a) {
    const { state, data } = ctx; const f = topFrame(state);
    check(f.options.includes(a.province), 'NOT_AN_OPTION', `${nm(data, a.province)} is not one of the choices (${f.options.map(o => nm(data, o)).join(', ')}).`, f.purpose === 'taxTroop' ? '16.j' : '17.c');
    popFrame(ctx);
    if (f.purpose === 'taxTroop') {
      const pid = f.player;
      check(S.keepsFloor(state, data, a.province, 1), 'TAX_NO_SPARE', `${nm(data, a.province)} must keep 1 troop.`, '17.f');
      changeTroops(ctx, a.province, -1); changeTroops(ctx, 'roma', 1, 'taxTroop');
      emit(ctx, 'romeTaxPaid', { actor: pid, rule: '16.j', pub: { player: pid, troop: true, from: a.province, to: 'roma' } });
      afterTax(ctx, pid);
    } else if (f.purpose === 'revoltSurvivors') {
      moveSurvivors(ctx, f.player, f.from, f.survivors, f.general, a.province);
      processRevolts(ctx, f.player, f.rest, { source: f.source ?? 'revoltRoll', by: f.by ?? null });
    } else if (provinceChoiceHandlers[f.purpose]) provinceChoiceHandlers[f.purpose](ctx, f, a);
    else fail('NOT_IMPLEMENTED', `chooseProvince purpose "${f.purpose}" is not built yet (milestone M3).`);
  },
});

// ------------------------------------------------------------------ turn actions
const mustControl = (ctx, id, who) => {
  check(ctx.data.provincesById[id], 'UNKNOWN_PROVINCE', `Unknown province "${id}".`);
  check(S.controls(ctx.state, who, id), 'NOT_YOURS', `${nm(ctx.data, id)} is not one of your provinces.`);
};
export const active = ctx => ctx.state.turn.activePlayerId;
export { mustControl };

define('MOVE', {
  turn: true,
  run(ctx, a) {
    const { state, data } = ctx; const pid = active(ctx); const pl = mustPlayer(state, pid);
    mustControl(ctx, a.from, pid); mustControl(ctx, a.to, pid);
    check(a.from !== a.to, 'SAME_PROVINCE', 'Pick two different provinces.');
    const n = a.troops ?? 0; const withGeneral = !!a.withGeneral;
    check(isInt(n) && n >= 0, 'BAD_TROOPS', 'troops must be a whole number >= 0.');
    const route = S.moveRoute(state, data, pid, a.from, a.to);
    check(route, 'NO_ROUTE', `No chain of your own provinces connects ${nm(data, a.from)} and ${nm(data, a.to)} (land or sea, 17.z).`, '17.z');
    check(n >= 1 || !withGeneral || !ctx.data.rules.generalMove?.free, 'GENERAL_MOVE_IS_FREE', 'Moving the general on his own is free and not an action: use Move general (15.j).', '15.j');
    check(n >= 1 || withGeneral, 'NOTHING_TO_MOVE', 'Move at least 1 troop (the general alone moves for free, 15.j).', '17.z');
    if (withGeneral) check(pl.general?.at === a.from, 'GENERAL_NOT_THERE', `${data.generalsById[pl.general?.id]?.name ?? 'Your general'} is not in ${nm(data, a.from)}.`, '17.m');
    if (withGeneral) check(!S.generalRecalled(state, pid), 'GENERAL_RECALLED', `${data.generalsById[pl.general?.id]?.name ?? 'Your general'} is recalled to Rome until the end of turn ${pl.generalRecalledThroughTurn}: he cannot leave Rome (18.o).`, '18.o');
    const max = S.maxMove(state, data, a.from);
    check(n <= max, state.provinces[a.from].status === 'held' ? 'ROMA_FLOOR' : 'PROVINCE_FLOOR',
      `${nm(data, a.from)} can send at most ${max} troop(s): it must keep ${state.provinces[a.from].status === 'held' ? data.rules.romaFloorOnHold : data.rules.provinceFloor} (${state.provinces[a.from].status === 'held' ? '12.l' : '17.f'}).`, state.provinces[a.from].status === 'held' ? '12.l' : '17.f');
    checkRomaRoom(ctx, a.to, n);
    check(pl.gold >= route.cost, 'NEED_GOLD', `Crossing ${route.crossed.map(i => nm(data, i)).join(', ')} costs ${route.cost} Gold (19.t); you have ${pl.gold}.`, '19.t');
    spendAction(ctx, 'move');
    if (route.cost) { pl.gold -= route.cost; emit(ctx, 'allyCrossingPaid', { actor: pid, rule: '19.t', pub: { player: pid, gold: route.cost, crossed: route.crossed } }); }
    if (n) { changeTroops(ctx, a.from, -n); changeTroops(ctx, a.to, n); }
    if (withGeneral) pl.general.at = a.to;
    emit(ctx, 'troopsMoved', { actor: pid, rule: '17.z', pub: { player: pid, from: a.from, to: a.to, troops: n, general: withGeneral, path: route.path } });
  },
});

define('BUY_TROOP', {
  turn: true,
  run(ctx, a) {
    const { state, data } = ctx; const pid = active(ctx); const pl = mustPlayer(state, pid); const c = data.rules.costs;
    const n = a.n ?? 1;
    const cost = n === 3 ? c.troops3 : n === 2 ? c.troops2 : c.troop;
    check(n === 1 || n === 2 || n === 3, 'BAD_PACK', 'Buy 1 troop (2 Gold), 2 troops (5 Gold) or 3 troops (10 Gold).', '17.p');
    check(pl.gold >= cost, 'NEED_GOLD', `${n} troop${n === 1 ? '' : 's'} cost ${cost} Gold; you have ${pl.gold}.`, '17.p');
    if (n === 1) {   // a single troop still goes straight to its province, as before
      mustControl(ctx, a.province, pid);
      checkRomaRoom(ctx, a.province, n);
      spendAction(ctx, 'buyTroop');
      pl.gold -= cost; changeTroops(ctx, a.province, n);
      emit(ctx, 'troopsBought', { actor: pid, rule: '17.p', pub: { player: pid, province: a.province, n, gold: cost } });
      return;
    }
    // v32.41 (#40): a pack is paid for here and placed through the chooser frame (17.p) — the player picks
    // where each troop goes, split across provinces if they like. The purchase is logged when the troops land
    // (PLACE_TROOPS, reason 'buyTroops'), so the frame must be resolvable: refuse the buy when the troops
    // cannot all fit (a lone Roma with too little room under the cap).
    const room = S.troopPlaceRoom(state, data, pid);
    check(room.total >= n, 'ROMA_CAP', `Those ${n} troops need somewhere to go; Roma has room for ${S.romaRoom(state, data)} more (12.k).`, '12.k');
    spendAction(ctx, 'buyTroop');
    pl.gold -= cost;
    pushFrame(ctx, { kind: 'placeTroops', player: pid, count: n, allowed: room.allowed, reason: 'buyTroops', gold: cost });
  },
});

define('BUY_PRESTIGE', {
  turn: true,
  run(ctx, a) {
    const { state, data } = ctx; const pid = active(ctx); const pl = mustPlayer(state, pid); const cost = data.rules.costs.prestige;
    check(pl.gold >= cost, 'NEED_GOLD', `1 Prestige costs ${cost} Gold; you have ${pl.gold}.`, '22.g');
    spendAction(ctx, 'buyPrestige');
    pl.gold -= cost;
    emit(ctx, 'prestigeBought', { actor: pid, rule: '22.g', pub: { player: pid, gold: cost } });
    awardPrestige(ctx, pid, 1, 'bought', '22.g');   // banked, permanent: bought Prestige is never lost when the Gold is spent
  },
});

define('BUY_GAME_CARD', {
  turn: true,
  run(ctx, a) {
    const { state, data } = ctx; const pid = active(ctx); const pl = mustPlayer(state, pid); const c = data.rules.costs;
    check(!state.turn.gameCardBought, 'GAME_CARD_LIMIT', 'You may buy at most 1 Game Card per turn.', '17.s');
    check(pl.gold >= c.gameCardGold, 'NEED_GOLD', `A Game Card costs ${c.gameCardGold} Gold and ${c.gameCardTroops} troop; you have ${pl.gold} Gold.`, '17.s');
    mustControl(ctx, a.fromProvince, pid);
    const p = state.provinces[a.fromProvince];
    check(S.keepsFloor(state, data, a.fromProvince, c.gameCardTroops), p.status === 'held' ? 'ROMA_FLOOR' : 'PROVINCE_FLOOR', `${nm(data, a.fromProvince)} cannot pay a troop and still keep ${p.status === 'held' ? data.rules.romaFloorOnHold : 1}.`, '17.s');
    spendAction(ctx, 'buyGameCard');
    pl.gold -= c.gameCardGold; changeTroops(ctx, a.fromProvince, -c.gameCardTroops); state.turn.gameCardBought = true;
    emit(ctx, 'gameCardBought', { actor: pid, rule: '17.s', pub: { player: pid, from: a.fromProvince, gold: c.gameCardGold, troops: c.gameCardTroops } });
    pushFrame(ctx, { kind: 'draw', deck: 'game', reason: 'purchase', player: pid });
  },
});

define('BUILD_ROAD', {
  turn: true,
  run(ctx, a) {
    const { state, data } = ctx; const pid = active(ctx); const pl = mustPlayer(state, pid);     const cost = S.roadCost(state, data, pid);
    mustControl(ctx, a.province, pid);
    check(!state.provinces[a.province].road, 'ROAD_EXISTS', `${nm(data, a.province)} already has a Road.`, '19.f');
    check(pl.gold >= cost, 'NEED_GOLD', `A Road costs ${cost} Gold; you have ${pl.gold}.`, '19.j');
    if (!S.roadNoAction(state, data, pid)) spendAction(ctx, 'buildRoad');   // v32.32 (Q277): Augustus's Roads cost no action
    pl.gold -= cost; buildPiece(ctx, pid, 'road', a.province, { free: false });
  },
});
define('BUY_MERCHANT_SHIP', {
  turn: true,
  run(ctx, a) {
    const { state, data } = ctx; const pid = active(ctx); const pl = mustPlayer(state, pid);
    const cost = S.shipCost(state, data, pid);   // v32.30 (Q271/Q273): 0 for Pompey
    check(a.a && a.b && a.a !== a.b, 'BAD_LINK', 'Name the two provinces the sea link joins (22.c).', '22.c');
    const [x, y] = a.a < a.b ? [a.a, a.b] : [a.b, a.a];
    check(S.isSeaLink(data, x, y), 'NOT_A_SEA_LINK', `${nm(data, x)} and ${nm(data, y)} are not joined by sea (22.c).`, '22.c');
    check(S.shipTouchesOwnCoast(state, data, pid, x, y), 'NEED_OWN_COAST', `One end of the sea link must be one of your own coastal provinces (22.c).`, '22.c');
    check(!S.hasShip(state, pid, x, y), 'SHIP_EXISTS', `You already have a Merchant ship on ${nm(data, x)}–${nm(data, y)} (22.d).`, '22.d');
    check(pl.gold >= cost, 'NEED_GOLD', `A Merchant ship costs ${cost} Gold; you have ${pl.gold}.`, '22.c');
    spendAction(ctx, 'merchantShip');
    pl.gold -= cost;
    (state.ships ??= []).push({ player: pid, a: x, b: y });
    state.ships.sort((p, q) => (p.a < q.a ? -1 : p.a > q.a ? 1 : p.b < q.b ? -1 : p.b > q.b ? 1 : p.player < q.player ? -1 : 1));
    emit(ctx, 'merchantShipBought', { actor: pid, rule: '22.c', pub: { player: pid, a: x, b: y, gold: cost } });
  },
});
define('MOVE_MERCHANT_SHIP', {
  turn: true,
  run(ctx, a) {
    const { state, data } = ctx; const pid = active(ctx);
    check(a.a && a.b && a.toA && a.toB, 'BAD_LINK', 'Name the sea link the ship leaves and the sea link it moves to.', '22.c');
    const [x, y] = a.a < a.b ? [a.a, a.b] : [a.b, a.a];
    const [nx, ny] = a.toA < a.toB ? [a.toA, a.toB] : [a.toB, a.toA];
    check(S.hasShip(state, pid, x, y), 'NO_SHIP', `You have no Merchant ship on ${nm(data, x)}–${nm(data, y)}.`, '22.d');
    check(!(x === nx && y === ny), 'SAME_LINK', 'The ship is already on that sea link.', '22.c');
    check(S.isSeaLink(data, nx, ny), 'NOT_A_SEA_LINK', `${nm(data, nx)} and ${nm(data, ny)} are not joined by sea (22.c).`, '22.c');
    check(S.shipTouchesOwnCoast(state, data, pid, nx, ny), 'NEED_OWN_COAST', `One end of the sea link must be one of your own coastal provinces (22.c).`, '22.c');
    check(!S.hasShip(state, pid, nx, ny), 'SHIP_EXISTS', `You already have a Merchant ship on ${nm(data, nx)}–${nm(data, ny)} (22.d).`, '22.d');
    spendAction(ctx, 'moveMerchantShip');
    const i = (state.ships ?? []).findIndex(s => s.player === pid && s.a === x && s.b === y);
    if (i >= 0) state.ships.splice(i, 1);
    (state.ships ??= []).push({ player: pid, a: nx, b: ny });
    state.ships.sort((p, q) => (p.a < q.a ? -1 : p.a > q.a ? 1 : p.b < q.b ? -1 : p.b > q.b ? 1 : p.player < q.player ? -1 : 1));
    emit(ctx, 'merchantShipMoved', { actor: pid, rule: '22.c', pub: { player: pid, fromA: x, fromB: y, a: nx, b: ny, gold: 0 } });
  },
});
define('BUILD_WALL', {
  turn: true,
  run(ctx, a) {
    const { state, data } = ctx; const pid = active(ctx); const pl = mustPlayer(state, pid); const cost = data.rules.costs.wall;
    mustControl(ctx, a.province, pid);
    check(!state.provinces[a.province].walls.length, 'WALL_EXISTS', `${nm(data, a.province)} already has a Wall (19.l: one per province).`, '19.l');
    check(pl.gold >= cost, 'NEED_GOLD', `A Wall costs ${cost} Gold; you have ${pl.gold}.`, '19.j');
    spendAction(ctx, 'buildWall');
    pl.gold -= cost; buildPiece(ctx, pid, 'wall', a.province, { free: false });
  },
});

// ---- natives preview and Ally (no fight, so it lives in M1; the Attack is M2)
defineRoll('nativeRoll', (ctx, f) => {
  const { state, data } = ctx;
  const v = roll(ctx, data.rules.dice.native, 'nativeRoll', f.player);
  const count = data.rules.nativeRollTable.find(r => r.d6.includes(v)).count;
  state.provinces[f.target].native = { rolled: count, count, present: count };
  popFrame(ctx);
  emit(ctx, 'nativesRolled', { actor: f.player, rule: '17.h', pub: { player: f.player, province: f.target, d6: v, count } });
});

function checkTargetable(ctx, pid, target) {
  const { state, data } = ctx;
  check(data.provincesById[target], 'UNKNOWN_PROVINCE', `Unknown province "${target}".`);
  const t = state.provinces[target];
  check(t.owner === null, 'TARGET_OWNED', `${nm(data, target)} already belongs to someone.`);
  check(target !== 'roma', 'TARGET_ROMA', 'Roma is attacked, never allied (12.g).', '12.g');
}

define('PREVIEW_TARGET', {
  turn: true,
  run(ctx, a) {
    const { state, data } = ctx; const pid = active(ctx);
    checkTargetable(ctx, pid, a.target);
    // a.sneak (18.z, v31.10): a Sneak Attack target anywhere on the map is scouted when picked, so it need not border your provinces; ordinary scouting still needs an adjacent target (16.i)
    check(a.sneak || S.provincesOf(state, pid).some(id => S.isNeighbour(data, id, a.target)), 'NOT_ADJACENT', `${nm(data, a.target)} does not border any of your provinces (16.i).`, '16.i');
    const t = state.provinces[a.target];
    check(t.native.rolled === null && a.target !== 'carthage', 'ALREADY_ROLLED', `${nm(data, a.target)}'s natives are already known (${t.native.present}).`, '17.h');
    pushFrame(ctx, { kind: 'roll', die: 'd' + data.rules.dice.native, purpose: 'nativeRoll', player: pid, target: a.target });
  },
});

define('ALLY', {
  turn: true,
  run(ctx, a) {
    const { state, data } = ctx; const pid = active(ctx); const pl = mustPlayer(state, pid);
    mustControl(ctx, a.from, pid);
    check(!(a.target === 'carthage'), 'CARTHAGE_CANNOT_ALLY', 'Carthage can never be allied: it can only be attacked or fought in a Senate Decree (17.j).', '17.j');
    checkTargetable(ctx, pid, a.target);
    check(S.isNeighbour(data, a.from, a.target), 'NOT_ADJACENT', `${nm(data, a.target)} does not border ${nm(data, a.from)} (16.i).`, '16.i');
    const from = state.provinces[a.from], t = state.provinces[a.target];
    const poolSea = S.linkType(data, a.from, a.target) === 'sea';
    const pompeySea = poolSea && !!a.withGeneral && pl.general?.id === 'pompey' && pl.general.at === a.from && S.generalPerksActive(state, pid);   // 15.d
    check(from.road || pompeySea, 'NEED_ROAD', `${nm(data, a.from)} needs a Road to act from it (19.b, 19.i).`, '19.b');
    check(t.native.rolled !== null, 'NATIVES_NOT_ROLLED', `Roll ${nm(data, a.target)}'s natives first (PREVIEW_TARGET, 17.h).`, '17.h');
    const n = a.troops;
    check(isInt(n) && n >= 1, 'BAD_TROOPS', 'troops must be a whole number >= 1.');
    check(n <= from.troops - data.rules.provinceFloor, 'PROVINCE_FLOOR', `${nm(data, a.from)} can send at most ${Math.max(0, from.troops - 1)} troop(s): it keeps 1 (17.f, Q64).`, '17.f');
    check(n > t.native.present, 'NOT_ENOUGH_TROOPS', `You need more than ${t.native.present} troops (your own, not borrowed) to ally with ${nm(data, a.target)} (17.j).`, '17.j');
    if (a.withGeneral) check(!S.generalRecalled(state, pid), 'GENERAL_RECALLED', `${data.generalsById[pl.general?.id]?.name ?? 'Your general'} is recalled to Rome until the end of turn ${pl.generalRecalledThroughTurn}: he cannot leave Rome (18.o).`, '18.o');
    spendAction(ctx, 'ally');
    changeTroops(ctx, a.from, -n);
    Object.assign(t, { owner: pid, status: 'allied', troops: n, startingOf: null });
    t.native.present = t.native.count; t.healAtTurn = null;
    if (a.withGeneral && pl.general?.at === a.from) pl.general.at = a.target;
    emit(ctx, 'provinceAllied', { actor: pid, rule: '17.j', pub: { player: pid, province: a.target, from: a.from, troops: n } });
  },
});

// ------------------------------------------------------------------ End Turn (17.o)
export function nextTurn(ctx) {
  const { state, data } = ctx; const t = state.turn; const prev = t.activePlayerId;
  const order = state.turnOrder;
  let i = order.indexOf(prev);
  do i = (i + 1) % order.length; while (playerOf(state, order[i]).out && order[i] !== prev);   // eliminated players are skipped (12.m)
  const next = order[i];
  state.turn = { number: t.number + 1, round: Math.ceil((t.number + 1) / order.length), activePlayerId: next, step: 'resources', actionsUsed: 0, forcedMarch: false, cardPlays: 0, nonBattleCardPlayed: false, gameCardBought: false, bonusTroopsGained: [], revoltRollsExtra: 0, generalMoved: false, aiHumanAttacks: {}, sub: {} };
  emit(ctx, 'turnStarted', { actor: next, rule: '17.a', pub: { number: state.turn.number, round: state.turn.round, player: next } });
  // v31.34 (Update 3, 18.o): the recall is over on the recalled player's first turn after its through-turn — tell them, once,
  // so they know the general is free to move again. Clearing here is safe: the recalled label (app.js) and the move lock
  // (selectors generalRecalled) both read turn.number <= throughTurn, already false, and a later second recall recomputes
  // via Math.max (displeased.js, null counts as 0). Only when the general is still in Roma: if he already left (e.g. a
  // Test Mode free), there is nothing to announce and the flag is left for the next recall to recompute.
  const pl = playerOf(state, next);
  if (pl?.generalRecalledThroughTurn !== null && pl?.generalRecalledThroughTurn !== undefined && state.turn.number > pl.generalRecalledThroughTurn && pl.general?.at === 'roma') {
    const through = pl.generalRecalledThroughTurn;
    pl.generalRecalledThroughTurn = null;
    state.turn.sub.recallMove = true;   // v31.38 (18.o): the placement offer — any owned province, before the Game Roll is rolled
    emit(ctx, 'recallEnded', { actor: next, rule: '18.o', pub: { player: next, throughTurn: through } });
  }
}
define('END_TURN', {
  turn: true,
  run(ctx) {
    const { state, data } = ctx; const t = state.turn; const pid = t.activePlayerId; const pl = mustPlayer(state, pid);
    // +1 Gold per unused action (17.o, replaces the pass bonus); v31.37 (18.ab): +1 once more while holding Coin Master (Unused Actions)
    const { unused, gold: ug, coinMaster } = S.unusedGold(state, data, pid);
    if (unused) {
      pl.gold += ug;
      emit(ctx, 'unusedActionGold', { actor: pid, rule: '17.o', pub: { player: pid, unused, gold: ug - coinMaster, ...(coinMaster ? { coinMaster } : {}) } });
      if (coinMaster) emit(ctx, 'coinMasterBonus', { actor: pid, rule: '18.ab', pub: { player: pid, def: 'coin_master_unused', gold: coinMaster, reason: 'unusedActions', unused } });
    }
    // v32.14 (22.f removed): held Gold no longer adds Prestige at the end of the turn — the win is board
    // Prestige only (12.e), checked when Prestige is gained (core.js awardPrestige). Gold is purely spendable
    // now; the only way it becomes Prestige is buying it (22.g). So the turn simply ends here.
    emit(ctx, 'turnEnded', { actor: pid, rule: '17.a', pub: { number: t.number, player: pid, actionsUsed: t.actionsUsed } });
    nextTurn(ctx);
  },
});

// ------------------------------------------------------------------ the turn state machine (settle hook)
onSettle(ctx => {
  const { state, data } = ctx;
  if (state.phase !== 'turn' || state.pending.length || state.battle || state.decree) return false;   // a battle or decree in progress drives itself (battle.js)
  const t = state.turn; const pid = t.activePlayerId;
  const stepStart = step => emit(ctx, 'stepStarted', { actor: pid, rule: '17.a', pub: { step, player: pid, number: t.number } });
  if (t.step === 'resources') {
    if (!t.sub.resources) { t.sub.resources = 1; stepStart('resources'); beginResources(ctx); return true; }
    t.step = 'gameRoll'; return true;
  }
  if (t.step === 'gameRoll') {
    if (!t.sub.gameRoll) { t.sub.gameRoll = 1; stepStart('gameRoll'); pushFrame(ctx, { kind: 'roll', die: 'd' + data.rules.dice.gameRoll, purpose: 'gameRoll', player: pid }); return true; }
    t.step = 'revoltRoll'; return true;
  }
  if (t.step === 'revoltRoll') {
    if (!t.sub.revolt) {
      t.sub.revolt = 1; stepStart('revoltRoll');
      if (S.revoltEligible(state, data, pid)) pushFrame(ctx, { kind: 'roll', die: 'd' + data.rules.dice.revoltRoll, purpose: 'revoltRoll', player: pid });
      else emit(ctx, 'revoltRollSkipped', { actor: pid, rule: '17.c', pub: { player: pid, conquered: S.conqueredOf(state, pid).length, reason: 'fewer than 2 conquered provinces' } });
      return true;
    }
    t.step = 'actions'; stepStart('actions'); return true;
  }
  return false;
});

// ------------------------------------------------------------------ Catapult (19.u, 19.j, 19.p): 5 Gold, an action, permanent
define('BUY_CATAPULT', {
  turn: true,
  run(ctx) {
    const { state, data } = ctx; const pid = active(ctx); const pl = mustPlayer(state, pid); const cost = data.itemsById.catapult.cost.gold;
    check(pl.gold >= cost, 'NEED_GOLD', `A Catapult costs ${cost} Gold; you have ${pl.gold}.`, '19.j');
    spendAction(ctx, 'buyCatapult');
    pl.gold -= cost; pl.items.catapult += 1;
    emit(ctx, 'catapultBought', { actor: pid, rule: '19.u', pub: { player: pid, gold: cost, catapults: pl.items.catapult } });
  },
});

// ------------------------------------------------------------------ Elimination (12.m): no province at all = out of the game
export function eliminate(ctx, pid) {
  const { state } = ctx; const pl = mustPlayer(state, pid);
  pl.out = true;
  pl.pendingStealToRoma = null;   // v31.24 (18.r, 18.x): a deferred steal dies with its victim — no next turn to fire on
  for (const c of [...pl.hand, ...pl.inPlay, ...pl.savedResources]) toDiscard(state, c.uid);
  pl.hand = []; pl.inPlay = []; pl.savedResources = [];
  if (pl.general) pl.general.at = null;
  state.pending = state.pending.filter(f => f.player !== pid);
  emit(ctx, 'playerEliminated', { actor: pid, rule: '12.m', pub: { player: pid } });
  const left = state.players.filter(p => !p.out);
  if (ctx.data.rules.lastStandingWins && left.length === 1 && state.winner === null) {                  // last player standing wins (Q76 default)
    state.winner = left[0].id; state.phase = 'finished'; state.pending = [];
    emit(ctx, 'gameWon', { actor: left[0].id, rule: '12.m, Q76', pub: { player: left[0].id, prestige: left[0].prestige, lastStanding: true } });
  }
}
onSettle(ctx => {
  const { state, data } = ctx;
  if (state.phase !== 'turn' || !data.rules.eliminateWithoutProvinces) return false;
  let changed = false;
  // every real player had a start province (setup); bare test scenarios without one are skipped
  for (const p of state.players) if (!p.out && p.startProvince !== null && state.phase === 'turn' && !S.provincesOf(state, p.id).length) { eliminate(ctx, p.id); changed = true; }
  if (state.phase === 'turn' && mustPlayer(state, state.turn.activePlayerId).out && !state.pending.length) {
    emit(ctx, 'turnEnded', { actor: state.turn.activePlayerId, rule: '12.m', pub: { number: state.turn.number, player: state.turn.activePlayerId, eliminated: true } });
    nextTurn(ctx); changed = true;
  }
  return changed;
});
