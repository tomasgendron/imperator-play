// legalActions (PLAN 4.5): the list of things the player who must act can do right now, as concrete actions with a label.
// It is built from candidate actions and every candidate is DRY-RUN through applyAction, so the list can never offer an illegal action
// (the engine is the one source of truth; an action that errors is simply dropped). ROLL is not dry-run (it needs dice) and is always legal when its frame is on top.
// Descriptor: { type, playerId, label, action, range? } where range = { field, min, max } marks a numeric parameter the console may vary
// (the `action` carries a sensible default, the maximum).
import { applyAction } from './apply.js';
import { sideLabel } from './setup.js';
import { topFrame } from './core.js';
import * as S from './selectors.js';
import { attackBlock, attackTargets, attForce, summonGeneralTarget, fleeOptions } from './battle.js';
import { generalMoveTargets, recallMoveTargets, sellableCards } from './turn.js';
import { TURN_PLAYS, heldLongEnough, revoltTargets, bribeTargets, bribeOwnTargets, maxBribeReinforce, assassinTargets, assassinKills, strikeTroops, sneakAttacks, banditTargets, spyTargets, treasonTargets } from './cards.js';

const nm = (data, id) => data.provincesById[id]?.name ?? id;
/** How many troops must stay so the province remains at its minimum (and the global floor). Shown wherever troops are asked to move. */
function stayNote(state, data, id) {
  const p = state.provinces[id];
  if (!p?.owner) return '';
  const min = S.minGarrison(state, data, id).min;
  const floor = p.status === 'held' ? data.rules.romaFloorOnHold : data.rules.provinceFloor;
  const must = Math.max(min, floor);
  const may = Math.max(0, p.troops - must);
  return p.troops < min ? `${nm(data, id)} minimum ${min}, already under it (${p.troops} here; at least ${floor} must stay)` : `${nm(data, id)} minimum ${min}: keep ${must} to stay at minimum (${may} may leave)`;
}
/** v32.1 (Q235): the attack origin's note — how many may be SENT (all but the floor, 17.g), not the move-style "keep N to stay
 *  at minimum (M may leave)", which read as if only M could attack. Logic unchanged: the slider max is still maxLeaving. */
export function attackSendNote(state, data, id) {
  const p = state.provinces[id];
  if (!p?.owner) return '';
  const floor = p.status === 'held' ? data.rules.romaFloorOnHold : data.rules.provinceFloor;
  const max = S.maxLeaving(state, data, id);
  const min = S.minGarrison(state, data, id).min;
  const may = Math.max(0, p.troops - Math.max(min, floor));
  const warn = p.status === 'conquered' && p.troops >= min && max > may ? `; sending more than ${may} leaves ${nm(data, id)} under its minimum of ${min} (no perks until refilled, 17.q)` : '';
  return `Send up to ${max} (${floor} must stay)${warn}`;
}
/**
 * v32.1 (Q236): what summoning the general would add to THIS battle, read from the general data (generals.json perk params)
 * and the battle's own state, e.g. "+1 die" (Scipio attacking, before the first roll). Scipio's die only counts while the
 * battle has not started (no round rolled yet); Caesar's flee and Germanicus's Disciplined Advance count whenever he is
 * summoned (15.k, v32.8: a summoned general brings his battle-start perks with him); per-roll perks always do.
 */
export function summonBonusText(state, data, pid, side) {
  const b = state.battle; const pl = state.players.find(p => p.id === pid);
  const g = data.generalsById[pl?.general?.id]; if (!b || !g) return '';
  const att = side === 'att'; const started = (b.round ?? 0) >= 1 || (b.rounds?.length ?? 0) > 0;
  const R = data.rules.battle ?? {};
  const out = [];
  for (const pk of g.perks ?? []) {
    const pr = pk.params ?? {};
    if (pk.id === 'enemy_flees' && att) out.push(`−${pr.enemyLoses ?? 1} enemy troop (flees)`);
    if (pk.id === 'extra_die' && att && !started) out.push(`+${pr.extraDice ?? 1} die`);
    if (pk.id === 'sea_master' && att && b.sea) out.push(`+${Math.max(1, (R.pompeyDiceSea ?? 3) - (R.attackerDiceSea ?? 2))} die at sea`);
    if (pk.id === 'fight_to_the_death') out.push(`+${pr.delta ?? 2} per die at ${pr.whenOwnTroops ?? 1} troop`);
    if (pk.id === 'disciplined_advance' && att && b.mode === 'attack' && state.provinces[b.target]?.walls?.length) out.push('ignores the Wall');
  }
  return out.join(', ');
}
function maybeSummon(state, data, who, add) {
  const g = summonGeneralTarget(state, data, who);
  if (!g) return;
  const pl = state.players.find(p => p.id === who);
  const name = data.generalsById[pl?.general?.id]?.name ?? 'General';
  const bonus = summonBonusText(state, data, who, g.side);   // v32.1 (Q236): the bonus he brings, on the button itself
  add({ type: 'SUMMON_GENERAL' }, `Summon ${name} to battle${g.already ? '' : ` (from ${nm(data, g.from)})`}${bonus ? ` · ${bonus}` : ' · no battle bonus here'}`);
}

/** Who has to act now: the top frame's player, else the active player (null when the game is over). */
export function whoActs(state) {
  if (state.phase === 'finished') return null;
  const f = topFrame(state);
  if (f) return f.resolvableBy?.[0] ?? f.player ?? state.players[0].id;
  return state.phase === 'turn' ? state.turn.activePlayerId : null;
}

const ROLL_LABEL = {
  gameRoll: () => 'Game Roll', revoltRoll: () => 'Revolt Roll', extraRevoltRoll: () => 'extra Revolt Roll, 19.d', loyalty: () => 'Ingrained Loyalty, 12.j',
  battleRound: f => `battle round ${f.round}: ${f.dice.attacker} vs ${f.dice.defender} dice`,
};

export function legalActions(state, data) {
  const who = whoActs(state);
  if (!who) return [];
  const out = [];
  const add = (action, label, range) => out.push({ type: action.type, playerId: who, label, action: { ...action, playerId: who }, ...(range ? { range } : {}) });
  const f = topFrame(state);

  if (f) {
    switch (f.kind) {
      case 'roll':
        add({ type: 'ROLL' }, `Roll the ${f.die}${ROLL_LABEL[f.purpose] ? ' (' + ROLL_LABEL[f.purpose](f) + ')' : ''}`);
        // v31.38 (18.o): on the turn a recall ends, the general may be placed in any owned province before the Game Roll
        // is rolled — free, not an action. The descriptors sit beside the Roll, so the move is offered while it is legal.
        if (f.purpose === 'gameRoll') for (const to of recallMoveTargets(state, data, who)) add({ type: 'RECALL_MOVE_GENERAL', to }, `Place the general in ${nm(data, to)} before the Game Roll (free, not an action, 18.o)`);
        // Q142: the attacker may retreat once the cards are committed, before round 1 is rolled (the defender takes its cards back, 18.i)
        if (f.purpose === 'battleRound' && f.round === 1 && state.battle?.mode === 'attack' && !state.battle.rounds?.length && data.rules.earlyRetreatCardsBack?.retreatBeforeRound1 !== false)
          add({ type: 'BATTLE_RETREAT' }, `Retreat before rolling (survivors go home${keepsCards(state, data) ? '; the defender keeps its battle cards' : ''})`);
        // v32.16 (CI fix): auto-battle is offered ONLY at the battleContinue prompt, never at a roll prompt — the roll
        // prompts are pinned (m13 Q142): round 1 offers retreat + roll, later rounds offer roll alone, and the
        // retreat-flag-off round-1 prompt offers roll alone. The continue prompt after every rolled round is where
        // the attacker picks auto-battle, so nothing is lost: the first chance comes right after round 1 is rolled.
        maybeSummon(state, data, who, add);
        break;
      case 'setupGeneral': {
        const taken = new Set(state.players.filter(p => p.general).map(p => p.general.id));
        for (const g of data.generals) if (!taken.has(g.id)) add({ type: 'CHOOSE_GENERAL', general: g.id }, `Choose ${g.name}`);
        add({ type: 'CHOOSE_GENERAL', general: 'random' }, 'Choose a random general');
        break;
      }
      case 'setupSide': for (const side of ['west', 'east']) add({ type: 'CHOOSE_SIDE', side }, `Start in the ${sideLabel(data, side)}; the other player gets the other side (4.g)`); break;
      case 'setupStartProvince': for (const id of data.provinceIds) add({ type: 'CHOOSE_START_PROVINCE', province: id }, `Start in ${nm(data, id)}`); break;
      case 'draw': add({ type: 'DRAW_CARD' }, `Draw a ${f.deck === 'displeased' ? 'Rome Is Displeased' : f.deck === 'resource' ? 'Resource' : 'Game'} card`); break;
      case 'placeTroops': {
        // v32.41 (#40): the chooser submits one full split, so every split the player can build must be a legal
        // action — all-in-one, 1+1 pairs (count 2), and for count 3 the 2+1 ordered pairs and 1+1+1 triples.
        // A placement in Roma is only offered when it fits under the cap (12.k).
        const room = S.romaRoom(state, data);
        const fits = (id, n) => id !== 'roma' || n <= room;
        const split = (placements, label) => { if (placements.every(x => fits(x.province, x.n))) add({ type: 'PLACE_TROOPS', placements }, label); };
        for (const id of f.allowed) split([{ province: id, n: f.count }], `Place ${f.count} troop(s) in ${nm(data, id)}`);
        if (f.count === 2) for (let i = 0; i < f.allowed.length; i++) for (let j = i + 1; j < f.allowed.length; j++)
          split([{ province: f.allowed[i], n: 1 }, { province: f.allowed[j], n: 1 }], `Place 1 in ${nm(data, f.allowed[i])} and 1 in ${nm(data, f.allowed[j])}`);
        if (f.count === 3) {
          for (let i = 0; i < f.allowed.length; i++) for (let j = 0; j < f.allowed.length; j++) { if (i === j) continue;
            // the placements sit in allowed order (the chooser's canonical order, so findDesc matches) even
            // though the 2 goes to the i-th province and the 1 to the j-th
            const pair = [{ province: f.allowed[i], n: 2 }, { province: f.allowed[j], n: 1 }];
            pair.sort((a, b) => f.allowed.indexOf(a.province) - f.allowed.indexOf(b.province));
            split(pair, `Place 2 in ${nm(data, f.allowed[i])} and 1 in ${nm(data, f.allowed[j])}`); }
          for (let i = 0; i < f.allowed.length; i++) for (let j = i + 1; j < f.allowed.length; j++) for (let k = j + 1; k < f.allowed.length; k++)
            split([{ province: f.allowed[i], n: 1 }, { province: f.allowed[j], n: 1 }, { province: f.allowed[k], n: 1 }], `Place 1 in ${nm(data, f.allowed[i])}, 1 in ${nm(data, f.allowed[j])} and 1 in ${nm(data, f.allowed[k])}`);
        }
        break;
      }
      case 'resourceBuild': {
        add({ type: 'RESOURCE_BUILD', mode: 'save' }, `Save the ${f.piece} card for later`);
        for (const id of S.provincesOf(state, who)) {
          if (f.piece === 'road') add({ type: 'RESOURCE_BUILD', mode: 'build', province: id }, `Build the Road in ${nm(data, id)}`);
          else if (!state.provinces[id].walls.length) add({ type: 'RESOURCE_BUILD', mode: 'build', province: id }, `Build the Wall in ${nm(data, id)} (defends from all sides, 19.k)`);
        }
        break;
      }
      case 'chooseProvince': for (const id of f.options) {
        // v31.27 (18.v): after a rival bribe, move troops into the new ally from ONE own province — 0 is allowed (decline),
        // up to the move limit, no route needed. The slider (desktop optionsHtml / mobile rowsHtml) carries the count.
        if (f.purpose === 'bribeReinforce') { const max = maxBribeReinforce(state, data, id); add({ type: 'CHOOSE_PROVINCE', province: id, troops: max }, `Reinforce ${nm(data, f.target)} from ${nm(data, id)}: move 0-${max} troops (no route needed; ${stayNote(state, data, id)})`, { field: 'troops', min: 0, max }); continue; }
        add({ type: 'CHOOSE_PROVINCE', province: id }, `${{ taxTroop: 'Pay the tax troop from', decreeLegion: 'Send the Decree legion from', removedProvince: 'The Emperor restores', removedTroops: 'Move the troops to', fleeDestination: 'Flee to' }[f.purpose] ?? 'Send the survivors to'} ${nm(data, id)}`);
      } break;
      // battles (M2)
      case 'chooseBorrow':
        add({ type: 'CHOOSE_BORROW', count: f.max }, `Borrow natives from ${nm(data, f.from)} (0-${f.max})`, { field: 'count', min: 0, max: f.max });
        maybeSummon(state, data, who, add);
        break;
      case 'chooseBattleCards': {
        const kinds = Object.keys(f.held); let combos = [{}];
        // v31.43 (18.b): at most two Elephants! per side per battle.
        const cap = k => k === 'elephants' ? Math.min(f.held[k], data.rules.battle?.elephantsMaxPerBattle ?? 2) : f.held[k];
        for (const k of kinds) combos = combos.flatMap(c => Array.from({ length: cap(k) + 1 }, (_, n) => ({ ...c, ...(n ? { [k]: n } : {}) })));
        for (const c of combos) {
          const txt = Object.entries(c).map(([k, n]) => `${n} ${data.cardDefsById[k]?.name ?? k}`).join(' + ');
          add({ type: 'CHOOSE_BATTLE_CARDS', cards: c }, txt ? `Commit ${txt} (${f.role})` : `No battle cards (${f.role})`);
        }
        maybeSummon(state, data, who, add);
        break;
      }
      case 'choosePerk': for (const o of f.options.filter(x => x === 'extraDie')) add({ type: 'CHOOSE_PERK', perk: o }, 'Scipio: an extra attack die'); break;   // only an old save can still hold this frame (15.c, 2026-10-24)
      case 'responseWindow':
        // v31.40 (18.ac): the Panic window offers ONLY Panic + Pass — no summon, no other battle card. It is handled before
        // maybeSummon, because the summon is already decided by the time battle cards are committed.
        if (f.window === 'elephantPanic') {
          const b = state.battle; const opp = f.side === 'att' ? 'def' : 'att';
          const oppName = b?.[opp].player ? state.players.find(p => p.id === b[opp].player)?.name ?? b[opp].player : 'the natives';
          add({ type: 'PLAY_CARD', cardUid: f.card }, `Play Elephant Panic!: one of ${oppName}'s ${b?.[opp].elephants ?? 0} Elephants! is thrown away and doesn't help in this fight`);
          add({ type: 'PASS' }, 'Let the elephants fight (keep the card)');
          break;
        }
        maybeSummon(state, data, who, add);
        if (f.window === 'revoltResponse') {
          add({ type: 'PLAY_CARD', cardUid: f.card }, `Kill Revolt leader!: ${nm(data, f.province)} does not revolt`);
          add({ type: 'PASS' }, `Let ${nm(data, f.province)} revolt (keep the card)`);
          break;
        }
        if (f.window === 'displeasedResponse') {
          const who2 = id => state.players.find(p => p.id === id)?.name ?? id;
          for (const t of f.targets) add({ type: 'PLAY_CARD', cardUid: f.card, targetPlayer: t }, `Busy Little Bee!: send ${data.cardDefsById[f.def]?.name ?? f.def} to ${who2(t)} (1 Gold)`);
          add({ type: 'PASS' }, `Suffer ${data.cardDefsById[f.def]?.name ?? f.def} (keep the Bee)`);
          break;
        }
        add({ type: 'PASS' }, 'Pass (no Horn of Titus Pullus)');
        // v31.30 (17.aa): flee or fight, decided here — after seeing the attacker's battle cards, before committing
        // any of the defender's own. The cost is shown up front; with one route the flee resolves at once, with
        // several it opens a destination picker (chooseProvince fleeDestination).
        if (f.window === 'defenceAnnounced') {
          const fl = fleeOptions(state, data);
          if (fl) add({ type: 'FLEE_BATTLE' }, `Flee the battle — lose ${fl.losses} of ${fl.troops} troops, ${fl.survivors} retreat${fl.destinations.length === 1 ? ` to ${nm(data, fl.destinations[0])}` : ' to a bordering province of yours'}${fl.general ? ', the general retreats with them' : ''} (17.aa)`);
        }
        for (const src of f.sources ?? []) {
          add({ type: 'CALL_REINFORCEMENTS', from: src.province, troops: src.max }, `Horn: reinforce from ${nm(data, src.province)} (${stayNote(state, data, src.province)})`, { field: 'troops', min: 1, max: src.max });
          if (src.general && !S.generalRecalled(state, who)) add({ type: 'CALL_REINFORCEMENTS', from: src.province, troops: src.max, withGeneral: true }, `Horn: reinforce from ${nm(data, src.province)} with the general (${stayNote(state, data, src.province)})`, { field: 'troops', min: 1, max: src.max });
        }
        break;
      case 'battleContinue':
        add({ type: 'BATTLE_CONTINUE' }, `Continue the battle (${f.attacker} vs ${f.defender})`);
        add({ type: 'BATTLE_RETREAT' }, `Retreat (survivors go home${keepsCards(state, data) ? '; the defender keeps its unused battle cards' : ''})`);
        if (state.battle?.mode === 'attack' && who === state.battle.att.player && state.players.find(p => p.id === who)?.controller !== 'ai')   // v32.16: auto-battle
          add({ type: 'BATTLE_AUTO', limit: attForce(state.battle) }, 'Auto-battle: roll every round until only N of your troops remain (0 = fight to the bitter end)', { field: 'limit', min: 0, max: attForce(state.battle) });
        maybeSummon(state, data, who, add);
        break;
      case 'discardCards':   // v31.37 (18.u): random tax — only a legacy frame from an older save reaches here; no card choice is offered
        add({ type: 'DISCARD_CARDS' }, `Emperor's tax: lose ${f.count} random card${f.count === 1 ? '' : 's'} (18.u)`);
        break;
      case 'returnReinforcements': {
        const note = `${stayNote(state, data, f.target)}. ${stayNote(state, data, f.from)}`;
        const rng = f.max >= 1 ? { field: 'back', min: 0, max: f.max } : undefined;
        const sv = f.max >= 1 ? `send 0-${f.max} back to ${nm(data, f.from)} (optional)` : `no troop can go back`;
        if (!f.general) add({ type: 'RETURN_REINFORCEMENTS', back: 0 }, `Horn troops: ${sv}. ${note}`, rng);
        else {
          add({ type: 'RETURN_REINFORCEMENTS', back: 0, generalBack: false }, `General stays in ${nm(data, f.target)}; ${sv}. ${note}`, rng);
          add({ type: 'RETURN_REINFORCEMENTS', back: 0, generalBack: true }, `General goes back to ${nm(data, f.from)}; ${sv}. ${note}`, rng);
        }
        break;
      }
      case 'placeSurvivors': {
        const rng = f.maxBack >= 1 ? { field: 'back', min: 0, max: f.maxBack } : undefined;
        const sv = f.maxBack >= 1 ? `send 0-${f.maxBack} survivor(s) back to ${nm(data, f.origin)}` : `no survivor can go back`;
        const mins = `${stayNote(state, data, f.target)}. ${stayNote(state, data, f.origin)}`;
        if (!f.general) add({ type: 'PLACE_SURVIVORS', back: 0 }, `Survivors: ${sv}. ${mins}`, rng);
        else {   // 17.y: after a win the general stays in the conquered province or goes back to the origin
          add({ type: 'PLACE_SURVIVORS', back: 0, generalBack: false }, `General stays in ${nm(data, f.target)}; ${sv}. ${mins}`, rng);
          add({ type: 'PLACE_SURVIVORS', back: 0, generalBack: true }, `General goes back to ${nm(data, f.origin)}; ${sv}. ${mins}`, rng);
        }
        break;
      }
      default: break;
    }
  } else if (state.phase === 'turn' && state.turn.step === 'actions') {
    const mine = S.provincesOf(state, who);
    const unused = Math.max(0, S.effectiveActionsPerTurn(state, data) - state.turn.actionsUsed);
    const ug = S.unusedGold(state, data, who);   // v31.37 / v32.4 (18.ab): includes Coin Master +1 per unused action
    add({ type: 'END_TURN' }, unused ? `End Turn (+${ug.gold} Gold for ${unused} unused action${unused > 1 ? 's' : ''}${ug.coinMaster ? `, Coin Master +${ug.coinMaster}` : ''})` : 'End Turn');
    // cheap pruning before the dry runs (M3, for the M4 AI): every action below costs one of the actions (17.e; 3 with a played Forced March!, 18.ad) and the buys have
    // fixed Gold prices (data.rules.costs), so candidates that must fail are not generated at all. The dry run still has the last word.
    const me = state.players.find(p => p.id === who); const gold = me.gold; const c = data.rules.costs;
    const act = unused > 0;
    if (act && gold >= data.itemsById.catapult.cost.gold) add({ type: 'BUY_CATAPULT' }, `Buy a Catapult (${data.itemsById.catapult.cost.gold} Gold)`);
    if (act && gold >= c.prestige) add({ type: 'BUY_PRESTIGE' }, `Buy 1 Prestige (${c.prestige} Gold)`);
    const shipC = S.shipCost(state, data, who);   // v32.30 (Q271/Q273): 0 for Pompey
    if (act && gold >= shipC) for (const link of S.seaLinks(data)) {
      if (S.hasShip(state, who, link.a, link.b) || !S.shipTouchesOwnCoast(state, data, who, link.a, link.b)) continue;
      add({ type: 'BUY_MERCHANT_SHIP', a: link.a, b: link.b }, `Merchant ship ${nm(data, link.a)}–${nm(data, link.b)} (${shipC === 0 ? 'free' : shipC + ' Gold'})`);
    }
    if (act) for (const ship of S.shipsOf(state, who)) for (const link of S.seaLinks(data)) {
      if (ship.a === link.a && ship.b === link.b) continue;
      if (S.hasShip(state, who, link.a, link.b) || !S.shipTouchesOwnCoast(state, data, who, link.a, link.b)) continue;
      add({ type: 'MOVE_MERCHANT_SHIP', a: ship.a, b: ship.b, toA: link.a, toB: link.b }, `Move Merchant ship ${nm(data, ship.a)}–${nm(data, ship.b)} → ${nm(data, link.a)}–${nm(data, link.b)} (free)`);
    }
    // v32.41 (#40): troop packs are one menu entry each — the provinces are picked in the chooser that follows
    // (17.p). Offered only when the troops can all fit somewhere (a lone Roma with too little room under the
    // cap cannot take them).
    const placeRoom = S.troopPlaceRoom(state, data, who);
    if (act && gold >= c.troops2 && placeRoom.total >= 2) add({ type: 'BUY_TROOP', n: 2 }, `Buy 2 troops (${c.troops2} Gold) — choose where they go`);
    if (act && gold >= c.troops3 && placeRoom.total >= 3) add({ type: 'BUY_TROOP', n: 3 }, `Buy 3 troops (${c.troops3} Gold) — choose where they go`);
    for (const id of mine) {
      if (act && gold >= c.troop) add({ type: 'BUY_TROOP', province: id }, `Buy 1 troop in ${nm(data, id)} (${c.troop} Gold)`);
      if (act && gold >= c.gameCardGold && state.provinces[id].troops > c.gameCardTroops) add({ type: 'BUY_GAME_CARD', fromProvince: id }, `Buy a Game Card — Cost: ${c.gameCardGold} Gold + ${c.gameCardTroops} troop (the troop from ${nm(data, id)})`);
      const road = S.roadCost(state, data, who);
      // v32.32 (Q277): Augustus's Roads cost no action either, so they are offered even when no actions are left
      const roadFreeAct = S.roadNoAction(state, data, who);
      if ((act || roadFreeAct) && gold >= road && !state.provinces[id].road) add({ type: 'BUILD_ROAD', province: id }, `Build a Road in ${nm(data, id)} (${road === 0 ? 'free' : road + ' Gold'}${roadFreeAct ? ', no action' : ''})`);
      if (act && gold >= c.wall && !state.provinces[id].walls.length) add({ type: 'BUILD_WALL', province: id }, `Build a Wall in ${nm(data, id)} (${c.wall} Gold, defends from all sides, 19.k)`);
    }
    // cards played by hand in the Actions step (18.h): not an action, two per turn, held since an earlier turn
    if (S.cardSlotOpen(state, null) || !state.turn.forcedMarch) {   // v32.11: Forced March! itself is free, so it is listed whenever it has not been played yet — even after both slots are used
      const seen = new Set();
      for (const e of me.hand) {
        const def = state.cards[e.uid].def;
        if (seen.has(def) || !TURN_PLAYS[def] || !heldLongEnough(state, data, e) || !S.cardSlotOpen(state, def)) continue;
        seen.add(def);
        const owner = id => { const o = state.provinces[id].owner; return state.players.find(p => p.id === o)?.name ?? o; };
        if (def === 'revolt') for (const t of revoltTargets(state, data, who)) add({ type: 'PLAY_CARD', cardUid: e.uid, target: t }, `Play Revolt! on ${owner(t)}'s ${nm(data, t)}`);
        if (def === 'bribe_the_ally') for (const t of bribeTargets(state, data, who)) if (gold >= t.cost) add({ type: 'PLAY_CARD', cardUid: e.uid, target: t.province }, `Play Bribe the Ally! on ${owner(t.province)}'s ${nm(data, t.province)} (${t.cost} Gold)`);
        if (def === 'bribe_the_ally') for (const t of bribeOwnTargets(state, data, who)) if (gold >= t.cost) add({ type: 'PLAY_CARD', cardUid: e.uid, target: t.province }, `Play Bribe the Ally! on your own allied ${nm(data, t.province)}: it becomes conquered (${t.cost} Gold, 18.v)`);
        if (def === 'assassin') {
          const k = assassinKills(state, data, who); const ts = assassinTargets(state, who, data);
          const whose = t => (state.provinces[t].owner ? `${owner(t)}'s ${nm(data, t)}` : `${nm(data, t)} (natives)`);
          for (const t of ts) if (strikeTroops(state, t) - 1 >= k) add({ type: 'PLAY_CARD', cardUid: e.uid, kills: [{ province: t, n: k }] }, `Play Assassin! on ${whose(t)} (${k} troop${k > 1 ? 's' : ''})`);
          if (k === 2) for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++)
            add({ type: 'PLAY_CARD', cardUid: e.uid, kills: [{ province: ts[i], n: 1 }, { province: ts[j], n: 1 }] }, `Play Assassin! on ${nm(data, ts[i])} and ${nm(data, ts[j])} (1 each)`);
        }
        if (def === 'forced_march') add({ type: 'PLAY_CARD', cardUid: e.uid }, 'Play Forced March!: take 3 actions this turn instead of 2 (March itself does not count as a card play, 18.ad)');
        if (def === 'bandits_on_the_road') for (const t of banditTargets(state, data, who)) add({ type: 'PLAY_CARD', cardUid: e.uid, targetPlayer: t.player }, `Play Bandits on the Road! on ${state.players.find(p => p.id === t.player)?.name ?? t.player}: steal their ${t.bonus} Gold Merchant Bonus right away, and they get none on their next turn`);
        if (def === 'spy_in_the_tent') for (const t of spyTargets(state, data, who)) add({ type: 'PLAY_CARD', cardUid: e.uid, targetPlayer: t }, `Play Spy in the Tent! on ${state.players.find(p => p.id === t)?.name ?? t}: steal 1 random Game Card from their hand, unseen`);
        if (def === 'treason') for (const t of treasonTargets(state, data, who)) add({ type: 'PLAY_CARD', cardUid: e.uid, targetPlayer: t }, `Play Treason! on ${state.players.find(p => p.id === t)?.name ?? t}: the leader draws a Rome Is Displeased card, and Busy Little Bee! cannot redirect it`);
        if (def === 'sneak_attack_sea') for (const s of sneakAttacks(state, data, who)) {
          add({ type: 'PLAY_CARD', cardUid: e.uid, from: s.from, target: s.target, troops: s.max }, `Play Sneak Attack from the Sea! — attack ${nm(data, s.target)} from ${nm(data, s.from)} (sea attack)`, { field: 'troops', min: 1, max: s.max });
          if (me.general?.at === s.from && !S.generalRecalled(state, who)) add({ type: 'PLAY_CARD', cardUid: e.uid, from: s.from, target: s.target, troops: s.max, withGeneral: true }, `Play Sneak Attack from the Sea! — attack ${nm(data, s.target)} from ${nm(data, s.from)} with the general (sea attack)`, { field: 'troops', min: 1, max: s.max });
        }
      }
    }
    const gen = state.players.find(p => p.id === who).general;
    if (act) for (const from of mine) for (const to of mine) {
      if (from === to) continue;
      const max = S.maxMove(state, data, from);
      if (max >= 1) add({ type: 'MOVE', from, to, troops: max }, `Move troops ${nm(data, from)} → ${nm(data, to)} (${stayNote(state, data, from)}; ${stayNote(state, data, to)})`, { field: 'troops', min: 1, max });
      if (gen?.at === from && !S.generalRecalled(state, who)) {
        if (max >= 1) add({ type: 'MOVE', from, to, troops: max, withGeneral: true }, `Move the general with troops ${nm(data, from)} → ${nm(data, to)} (${stayNote(state, data, from)}; ${stayNote(state, data, to)})`, { field: 'troops', min: 1, max });
      }
    }
    // free, not actions: the general's own move (15.j) and selling cards for 2 Gold (20.p)
    for (const to of generalMoveTargets(state, data, who)) add({ type: 'MOVE_GENERAL', to }, `Move the general to ${nm(data, to)} (free, as many times as you want)`);
    for (const uid of sellableCards(state, data, who)) { const g = S.sellGold(state, data, who, uid); add({ type: 'SELL_CARD', cardUid: uid }, `Sell ${data.cardDefsById[state.cards[uid].def].name} for ${g} Gold${g > data.rules.sellCard.gold ? ' (Coin Master +1)' : ''}`); }
    for (const c of state.players.find(p => p.id === who).savedResources) {
      const piece = data.cardDefsById[state.cards[c.uid].def].effect.params.piece;
      for (const id of mine) {
        if (piece === 'road') add({ type: 'USE_SAVED_RESOURCE', cardUid: c.uid, province: id }, `Use the saved Road card in ${nm(data, id)} (free)`);
        else if (!state.provinces[id].walls.length) add({ type: 'USE_SAVED_RESOURCE', cardUid: c.uid, province: id }, `Use the saved Wall card in ${nm(data, id)} (free, defends from all sides, 19.k)`);
      }
    }
    if (act) for (const from of mine) {
      const max = S.maxLeaving(state, data, from);
      if (max < 1) continue;
      for (const t of attackTargets(state, data, who, from)) {
        const what = `${nm(data, t.id)}${state.provinces[t.id].owner ? '' : ' (natives)'} from ${nm(data, from)}${t.via ? ' via ' + nm(data, t.via) : ''}`;
        add({ type: 'ATTACK', from, target: t.id, troops: max }, `ATTACK ${what} (${attackSendNote(state, data, from)})`, { field: 'troops', min: 1, max });
        if (gen?.at === from && !S.generalRecalled(state, who)) add({ type: 'ATTACK', from, target: t.id, troops: max, withGeneral: true }, `ATTACK ${what} with the general (${attackSendNote(state, data, from)})`, { field: 'troops', min: 1, max });
      }
    }
    if (!act) for (const from of mine) {   // v32.43 (#46): a Battlefield Imperator makes the Roma attack free — it is the only attack legal with no actions left, so it is offered even when the action-gated list above is empty. attackBlock is the authority: it returns null exactly when the Imperator pays for the attack (card held a turn, slot open, Road, route), so no other attack can leak in here.
      const max = S.maxLeaving(state, data, from);
      if (max < 1) continue;
      if (attackBlock(state, data, who, from, 'roma', { troops: max }) !== null) continue;
      add({ type: 'ATTACK', from, target: 'roma', troops: max }, `ATTACK Roma from ${nm(data, from)} (free: Battlefield Imperator, 18.w)`, { field: 'troops', min: 1, max });
      if (gen?.at === from && !S.generalRecalled(state, who)) add({ type: 'ATTACK', from, target: 'roma', troops: max, withGeneral: true }, `ATTACK Roma from ${nm(data, from)} with the general (free: Battlefield Imperator, 18.w)`, { field: 'troops', min: 1, max });
    }
    for (const target of data.provinceIds) {
      const t = state.provinces[target];
      if (t.owner !== null || target === 'roma') continue;
      if (t.native.rolled === null && target !== 'carthage') add({ type: 'PREVIEW_TARGET', target }, `Roll the natives of ${nm(data, target)} (look before you leap)`);
      if (target === 'carthage' || t.native.rolled === null) continue;
      if (act) for (const from of mine) {
        const room = state.provinces[from].troops - 1, need = t.native.present + 1;
        if (room >= need) add({ type: 'ALLY', from, target, troops: need }, `Ally with ${nm(data, target)} from ${nm(data, from)} (${stayNote(state, data, from)})`, { field: 'troops', min: need, max: room });
      }
    }
  }

  // dry-run everything except ROLL: the engine decides what is legal
  const probe = { ...state, log: [] };   // the log is not needed to judge legality, and cloning it for every candidate would be slow
  return out.filter(d => d.type === 'ROLL' || !applyAction(probe, d.action, { data }).error);
}

/** Batch 6 (Q141-Q142): would a retreat now give the defender battle cards back? Only committed cards count (public: cardPlayed). */
function keepsCards(state, data) {
  const b = state.battle; const R = data.rules.earlyRetreatCardsBack;
  if (!b?.def?.player || !R?.enabled || (b.rounds?.length ?? 0) > R.maxRounds) return false;
  return !!(b.def.queue?.length || b.def.played?.some(c => c.def === 'elephants' ? data.rules.returnCommittedElephantsOnEarlyRetreat : c.round > b.rounds.length));
}
