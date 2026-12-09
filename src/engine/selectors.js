// Pure derived facts about a state (PLAN 3.2 "derived, never stored", 3.6). No mutation, no randomness. Provinces iterate by sorted id.
import { OWNED_STATUSES, effectiveActionsPerTurn } from './state.js';   // v31.40 (18.ad): re-exported so the turn/battle/legal code reads the cap as S.effectiveActionsPerTurn
export { effectiveActionsPerTurn };

/**
 * v32.17 (18.h, Vidi 2026-11-30): TWO non-battle Game Cards may be played per turn. Forced March! never counts as a card
 * play (v32.11) — it only gives a 3rd action now; the extra card play it used to open (v32.1, v32.12) is gone, so a March
 * turn plays March + up to 2 other non-battle cards, the same 2 any turn allows. `state.turn.cardPlays` counts the slot
 * uses this turn (0 at turn start; old saves have no such field, so `nonBattleCardPlayed` — kept in sync by useCardSlot,
 * true once at least one slot card was played — stands in for 1). The extra play costs no action (18.h), like any card
 * play. Battle cards, Horn, Kill Revolt!, Elephant Panic!, Prestige, Garrison and both Coin Masters never use the slot,
 * so they never ask. Forced March! itself is always open while it has not been played yet this turn (once per turn,
 * ALREADY_MARCHING): it never uses a card slot (v32.11), so used slots never block it. `def` is kept for callers
 * (null = "any card").
 */
export const CARDS_PER_TURN = 2;   // v32.17 (18.h): two non-battle Game Cards per turn
/** Is the turn's card slot open for `def` right now: fewer than two non-battle cards played this turn (18.h)? Forced
 * March! has its own branch — it is open exactly while it has not been played yet this turn (once per turn,
 * ALREADY_MARCHING), whatever the count says, so a 2nd copy in hand is never listed as playable. */
export const cardSlotOpen = (state, def) => def === 'forced_march'
  ? !state.turn?.forcedMarch
  : ((state.turn?.cardPlays ?? (state.turn?.nonBattleCardPlayed ? 1 : 0)) < CARDS_PER_TURN);
/** Non-battle card plays still open this turn (0, 1 or 2). */
export const cardPlaysLeft = state => CARDS_PER_TURN - (state.turn?.cardPlays ?? (state.turn?.nonBattleCardPlayed ? 1 : 0));

export const neighbours = (data, id) => [...data.provincesById[id].land, ...data.provincesById[id].sea];
export const isNeighbour = (data, a, b) => neighbours(data, a).includes(b);
export const linkType = (data, a, b) => (data.provincesById[a].land.includes(b) ? 'land' : data.provincesById[a].sea.includes(b) ? 'sea' : null);
/** Does this province have a sea link? Germanica and Swiss are the only landlocked provinces (18.z). */
export const isCoastal = (data, id) => (data.provincesById[id]?.sea?.length ?? 0) > 0;

export const provincesOf = (state, pid) => Object.keys(state.provinces).sort().filter(id => state.provinces[id].owner === pid);
export const conqueredOf = (state, pid) => provincesOf(state, pid).filter(id => state.provinces[id].status === 'conquered');
export const controls = (state, pid, id) => state.provinces[id]?.owner === pid && OWNED_STATUSES.includes(state.provinces[id].status);
export const totalTroops = (state, pid) => provincesOf(state, pid).reduce((t, id) => t + state.provinces[id].troops, 0);
export const romaHolder = state => state.provinces.roma.owner;
export const hasStartingProvince = (state, pid) => provincesOf(state, pid).some(id => state.provinces[id].status === 'starting');

/** Shortest path length over ALL land and sea links of the map graph (13 or 20 provinces; Roma is a wall — never passed through when counting distances, Carthage may be passed; ruled by Vidi 2026-11-27, Q55). Distances TO Roma still count (a neighbour is 1 away); only routes THROUGH Roma are excluded. */
export function distances(data, from) {
  const dist = { [from]: 0 }; const q = [from];
  while (q.length) { const c = q.shift(); if (c === 'roma' && c !== from) continue; for (const n of neighbours(data, c)) if (dist[n] === undefined) { dist[n] = dist[c] + 1; q.push(n); } }
  return dist;
}

/** Is `pid`'s general recalled to Rome right now (18.o, v31.17)? True while the current turn is at or before the recall's\n * through-turn. A player with no general is never recalled. */
export const generalRecalled = (state, pid) => {
  const p = state.players.find(x => x.id === pid);
  return !!p?.general && p.generalRecalledThroughTurn !== null && p.generalRecalledThroughTurn !== undefined && state.turn.number <= p.generalRecalledThroughTurn;
};
export const generalPerksActive = (state, pid) => {
  const p = state.players.find(x => x.id === pid);
  return !!p?.general && !generalRecalled(state, pid);   // 18.o
};
/** v32.16 (18.ah): is Saturnalia! in force right now? The ban runs until turn `untilTurn` (the start of that turn). A
 * single Saturnalia! lasts one complete round — until the start of the drawer's next turn, a full cycle of turns
 * (turn.number advances once per player-turn). A second Saturnalia! drawn while a ban is already in force extends it by
 * one more complete round (v32.34, Q285). Returns the ban ({untilTurn, by}) or null. */
export const saturnaliaActive = state => {
  const b = state.saturnalia;
  if (!b || state.turn.number >= b.untilTurn) return null;
  return b;
};
/** v32.34 (Q285, 18.ah): when the ban lifts, as a phrase — "until turn N". Stays correct when a second Saturnalia! has
 *  extended the ban past the original drawer's next turn. */
export const saturnaliaUntilPhrase = ban => `until turn ${ban?.untilTurn}`;
/** Route for the general's free move (15.j). Leaving Roma, after a recall or whenever he is there, is an escort:
 * Roma takes him to any province his owner controls, linked or not (18.o, Vidi's ruling t641u). */
export function generalMoveRoute(state, data, pid, from, to) {
  if (from !== 'roma') return moveRoute(state, data, pid, from, to);
  if (!controls(state, pid, to) || to === 'roma') return null;
  return { cost: 0, path: ['roma', to] };
}
/** v31.37 (18.aa, 18.ab): does the player hold this Coin Master in hand (a lasting bonus, never played)? */
export const holdsInHand = (state, pid, def) => state.players.find(x => x.id === pid)?.hand.some(c => state.cards[c.uid].def === def) ?? false;
/** v31.37 (20.p, 18.aa): the Gold a sale of `uid` pays now — 2, or 3 while holding Coin Master (Selling a Card). v32.12 (Vidi 2026-11-29): selling the Coin Master (Selling a Card) ITSELF also pays 3 (it is still in the hand when sold, so it gives its own +1 once; the bonus ends with the sale). */
export function sellGold(state, data, pid, uid) {
  const base = data.rules.sellCard.gold;
  return base + (holdsInHand(state, pid, 'coin_master_selling') ? 1 : 0);
}
/** v31.37 / v32.4 (17.o, 18.ab): unused-action Gold for ending the Actions step with `used` actions taken —
 * +1 per unused action (17.o), and while holding Coin Master (Unused Actions) +1 bonus Gold per unused action on top
 * (Vidi 2026-11-24; was a flat +1 if any action was unused). So 1 unused = 2, 2 unused = 4, and a Forced March! 3rd
 * unused action (18.ad) counts the same way: 3 unused = 6. */
export function unusedGold(state, data, pid, used = state.turn.actionsUsed) {
  const unused = Math.max(0, effectiveActionsPerTurn(state, data) - used);
  if (!unused) return { unused, gold: 0, coinMaster: 0 };
  const cm = holdsInHand(state, pid, 'coin_master_unused') ? unused : 0;
  return { unused, gold: unused * unusedActionRate(state, data) + cm, coinMaster: cm };
}
/** v32.37 (17.ab): completed Game-deck reshuffles so far (0 on old saves). Public. */
export const gameDeckReshuffles = state => state?.gameDeckReshuffles ?? 0;
/** v32.37 (17.ab): the base unused-action Gold per unused action — 17.o's base plus +1 per completed Game-deck reshuffle, no cap.
 *  Coin Master (Unused Actions) (18.ab) is NOT included here; it adds its own +1 per unused action on top (unusedGold). */
export function unusedActionRate(state, data) {
  return data.rules.unusedActionGold + gameDeckReshuffles(state);
}
/** v32.37 (17.ab): public Game-deck status for the top bar — which pass through the deck this is, cards left in the draw pile
 *  (works on a full state or a guest view where decks are { count }), the current rate and the rate after the next reshuffle. */
export function gameDeckStatus(state, data) {
  const d = state?.decks?.game;
  const left = Array.isArray(d) ? d.length : (d?.count ?? 0);
  const reshuffles = gameDeckReshuffles(state);
  const rate = unusedActionRate(state, data);
  return { pass: reshuffles + 1, left, reshuffles, base: data.rules.unusedActionGold, rate, next: rate + 1 };
}
export const hasGarrisonCard = (state, pid) => state.players.find(x => x.id === pid)?.inPlay.some(c => state.cards[c.uid].def === 'garrison_requirement') ?? false;
export const pompeyLowers = (state, pid) => state.players.find(x => x.id === pid)?.general?.id === 'pompey' && generalPerksActive(state, pid);

/**
 * Minimum garrison of an owned province for perks (17.f, 17.t, 15.d, 18.t, 16.n, 12.l) with the lines that explain it (PLAN 10.3).
 * Returns {min, lines[]}. `min` is never below the global floor (Vidi, Q57/Q64). Unowned provinces have no minimum (min 0).
 */
export function minGarrison(state, data, id) {
  const p = state.provinces[id]; const floor = data.rules.provinceFloor; const lines = [];
  if (!p || p.owner === null) return { min: 0, lines: ['unowned: no garrison minimum'] };
  if (p.status === 'starting') return { min: data.rules.startingProvinceMinGarrison, lines: ['starting province: flat minimum 1 (17.t); Pompey and the Garrison card never lower it'] };
  if (p.status === 'held') return { min: floor, lines: ['held Roma: no revolt-based minimum (12.l); its holder can never move troops out below 10 (12.l)'] };
  if (p.status === 'allied') return { min: floor, lines: ['allied: no minimum of its own (19.r), but the global floor of 1 applies (17.f)'] };
  const nat = p.native.count ?? 0; const card = hasGarrisonCard(state, p.owner), pomp = pompeyLowers(state, p.owner);
  let min;
  if (id === 'carthage') {
    min = data.rules.carthageFlatMin; lines.push(`Carthage: flat minimum ${min} (16.n)`);
    if (card) { min -= 1; lines.push('Garrison Requirement -1! (18.t): -1'); }
    if (pomp) { min -= 1; lines.push('Pompey: all minimums -1 (15.d)'); }
  } else {
    min = nat + data.rules.minGarrisonBonus; lines.push(`native count ${nat} + 1 = ${min} (17.f)`);
    if (card) { min = Math.max(nat, min - 1); lines.push('Garrison Requirement -1! (18.t): -1, never below the native count'); }
    if (pomp) { min -= 1; lines.push('Pompey: all minimums -1, may go below the native count (15.d)'); }
  }
  if (min < floor) { min = floor; lines.push(`never below the global floor of ${floor} (17.f)`); }
  return { min, lines };
}
export const isUnderGarrisoned = (state, data, id) => {
  const p = state.provinces[id];
  return p.owner !== null && (p.status === 'conquered') && p.troops < minGarrison(state, data, id).min;
};

/** v31.30 (19.k): a Wall defends its province from all sides — a province either has a Wall or it does not.
 * `walls` holds every neighbouring province when a Wall is built (19.k/19.l), so any non-empty list is a Wall;
 * a one-sided list in an old save still counts (readSave normalises it to all neighbours). */
export const hasWall = (state, id) => (state.provinces[id]?.walls?.length ?? 0) > 0;

/** Move route over provinces `pid` controls, land or sea (17.z). Fewest ally crossings wins; each ally crossed on the way (not the destination) costs 1 Gold (19.t). */
export function moveRoute(state, data, pid, from, to) {
  if (!controls(state, pid, from) || !controls(state, pid, to) || from === to) return null;
  const best = { [from]: { cost: 0, path: [from] } };
  const open = [from];
  while (open.length) {
    open.sort((a, b) => best[a].cost - best[b].cost || (a < b ? -1 : 1));
    const c = open.shift();
    for (const n of neighbours(data, c).slice().sort()) {
      const passNeutral = n === 'carthage' && state.carthage?.neutral && n !== to;   // neutral Carthage: move through, never stop (16.i, 16.n, 17.z)
      if (!controls(state, pid, n) && !passNeutral) continue;
      const step = (state.provinces[n].status === 'allied' && n !== to) ? 1 : 0;
      const cost = best[c].cost + step;
      if (!best[n] || cost < best[n].cost) { best[n] = { cost, path: [...best[c].path, n] }; if (!open.includes(n)) open.push(n); }
    }
  }
  const r = best[to];
  if (!r) return null;
  return { cost: r.cost, path: r.path, crossed: r.path.slice(1, -1).filter(id => state.provinces[id].status === 'allied') };
}

/** Troops that may LEAVE a province by choice (global floor of 1, Q60/Q64; a held Roma keeps 10, 12.l). */
export const maxMove = (state, data, id) => {
  const p = state.provinces[id];
  if (!p || p.owner === null) return 0;
  const keep = p.status === 'held' ? data.rules.romaFloorOnHold : data.rules.provinceFloor;
  return Math.max(0, p.troops - keep);
};
export const keepsFloor = (state, data, id, n) => { const p = state.provinces[id]; return p.troops - n >= (p.status === 'held' ? data.rules.romaFloorOnHold : data.rules.provinceFloor); };
/** Provinces that can spare a tax troop or a decree legion: troops >= 2 (Q64). */
export const sparingProvinces = (state, data, pid) => provincesOf(state, pid).filter(id => keepsFloor(state, data, id, 1));

export const displeasedQualifies = (state, data, pid) => {
  const p = state.players.find(x => x.id === pid);
  return p.prestige >= data.rules.displeasedThreshold.prestige || totalTroops(state, pid) >= data.rules.displeasedThreshold.troops;   // 16.m
};

/** Conquered provinces that count toward the 2-province threshold and can revolt: status "conquered" only (not starting, allied or held Roma; a captured start province IS conquered, Q62). */
export const revoltCandidates = (state, pid) => conqueredOf(state, pid);
export const revoltEligible = (state, data, pid) => revoltCandidates(state, pid).length >= data.rules.extraRevoltMinConqueredProvinces;

/**
 * Troops an allied province needs for its Game Roll reward (19.g, 19.r, 15.d, 18.t; Vidi 2026-10-22): native troops + 1; the Garrison
 * Requirement -1! card makes it 1 less but never below the native count on its own; Pompey's perk makes it 1 less and may go below
 * the native count (so both together: native - 1); never below 1 troop.
 */
export function alliedRewardNeed(state, data, id) {
  const p = state.provinces[id]; const nat = p.native.rolled ?? p.native.count ?? 0;
  let need = nat + data.rules.minGarrisonBonus;
  if (p.owner && hasGarrisonCard(state, p.owner)) need = Math.max(nat, need - 1);
  if (p.owner && pompeyLowers(state, p.owner)) need -= 1;
  return Math.max(data.rules.provinceFloor, need);
}
/** Does a province pay its Game Roll reward right now? (16.k, 17.t, 19.e, 19.g, 19.r, Q26) */
export function earnsReward(state, data, id) {
  const p = state.provinces[id];
  if (!p || p.owner === null || p.number === null) return false;
  if (p.status === 'starting') return true;
  if (p.status === 'allied') return p.troops >= alliedRewardNeed(state, data, id);
  return p.status === 'conquered' && p.troops >= minGarrison(state, data, id).min;
}
/** v32.1 (Q233, 17.q): the troops a held province needs to collect a Game Roll reward (an allied province: its ally reward need, 19.r). */
export function rewardNeed(state, data, id) {
  const p = state.provinces[id];
  if (!p?.owner || p.status === 'starting') return 0;
  return p.status === 'allied' ? alliedRewardNeed(state, data, id) : minGarrison(state, data, id).min;
}
/** Does the province give its Resources-step bonus troop? (20.b, 20.k, 17.q) Allied provinces do when the owner's own troops reach
 *  the Game Roll reward minimum, natives + 1 with Pompey / Garrison card applied (19.r, 17.d; Vidi 2026-10-25). */
export function earnsBonusTroop(state, data, id) {
  const p = state.provinces[id];
  if (!p || p.owner === null) return false;
  if (p.status === 'starting' || p.status === 'held') return true;
  if (p.status === 'allied') return p.troops >= alliedRewardNeed(state, data, id);
  return p.status === 'conquered' && p.troops >= minGarrison(state, data, id).min;
}

/** Owned provinces of `pid` nearest to `from` (graph distance over ALL links), excluding `from`. */
export function nearestOwned(state, data, pid, from) {
  const d = distances(data, from);
  const owned = provincesOf(state, pid).filter(id => id !== from && OWNED_STATUSES.includes(state.provinces[id].status));
  if (!owned.length) return [];
  const m = Math.min(...owned.map(id => d[id] ?? 99));
  return owned.filter(id => (d[id] ?? 99) === m);
}

/** Room left under Roma's cap of 20 (12.k). */
export const romaRoom = (state, data) => Math.max(0, data.rules.romaMaxTroops - state.provinces.roma.troops);
/** v32.41 (#40): where a player's troops may be placed, and how many fit in total. `allowed` is every owned province
 *  that can take at least 1 troop (Roma only while it has room under the cap); `total` is the number that fits —
 *  unbounded when any non-Roma province is owned (no other province has a cap), else Roma's remaining room.
 *  The buy flow and the +2 Resource card both refuse to open the chooser when total < count. */
export const troopPlaceRoom = (state, data, pid) => {
  const allowed = provincesOf(state, pid).filter(id => id !== 'roma' || romaRoom(state, data) > 0);
  const total = allowed.some(id => id !== 'roma') ? Infinity : romaRoom(state, data);
  return { allowed, total };
};
/** A province is protected from revolt and from being bribed when its OWNER'S general is stationed there (muse batch, 2026-11-07).
 * A recalled general protects nothing (18.o, v31.17): his perks are off AND his token is in Roma — the perks check here is the
 * second layer, so a recalled general left on a province by an old save still protects nothing. */
export const generalProtects = (state, id) => {
  const p = state.provinces[id];
  if (!p || p.owner === null) return false;
  return state.players.find(x => x.id === p.owner)?.general?.at === id && generalPerksActive(state, p.owner);
};
/** Can this conquered province revolt right now? 10+ troops never revolts (17.c, 18.m, 19.d); it still counts toward the threshold. */
export const canRevolt = (state, data, id) => state.provinces[id].troops < data.rules.revoltImmuneAtTroops && !generalProtects(state, id);
/** Small-empire protection (18.m, 18.v; decided by Vidi 2026-11-11): a player holding 2 or fewer provinces cannot be targeted by
 * Revolt! or by a rival's Bribe the Ally!. The count is every province they own — starting, conquered and allied, plus Roma if held
 * (provincesOf includes a held Roma: its owner is the holder). This does NOT change the Revolt Roll (17.c, 18.m). */
export const isSmallEmpire = (state, pid) => provincesOf(state, pid).length <= 2;
/** Why a province cannot revolt right now (for the log): the general's protection, or the 10+ rule. */
export const revoltImmuneReason = (state, data, id) => generalProtects(state, id)
  ? 'the general is stationed here, so it cannot revolt'
  : `${data.rules.revoltImmuneAtTroops} or more troops never revolt`;
/** Max-1-held cards: Garrison Requirement (in play) and Battlefield Imperator (in hand) (18.t, 18.w). */
export const holdsUnique = (state, pid, defId) => { const p = state.players.find(x => x.id === pid); return [...p.hand, ...p.inPlay].some(c => state.cards[c.uid].def === defId); };
/**
 * Own troops that may leave an attack origin (17.g, Vidi 2026-10-21): everything above the floor of 1 (a held Roma keeps 10, 12.l).
 * Replaces "troops above the origin's minimum garrison". Borrowed natives are extra (19.c). Used by ATTACK in M2.
 */
export const maxLeaving = (state, data, id) => maxMove(state, data, id);
/**
 * Borrowing limit at declaration (19.c, 17.q, Q73 default): floor(native.count / 2) from a conquered or starting origin that is NOT
 * under-garrisoned BEFORE the attackers leave; never from an allied province or Roma. Leaving the origin below its minimum afterwards
 * does not cancel the borrow (Q73).
 */
export function maxBorrow(state, data, id) {
  if (!state.config?.allowNativeBorrow) return 0;   // v32.14 (19.c): the start-screen toggle — borrowing is off unless the game was set up with it on (the engine default is on; the setup screen defaults it off)
  const p = state.provinces[id];
  if (!p || p.owner === null || !['conquered', 'starting'].includes(p.status) || id === 'roma') return 0;
  if (isUnderGarrisoned(state, data, id)) return 0;
  return Math.floor((p.native.count ?? 0) / 2);
}

/** Canonical key for an undirected sea link (22.c). `a` and `b` are province ids. */
export const shipKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
/** Every sea link on the map, each once, endpoints sorted. */
export function seaLinks(data) {
  const seen = new Set(); const out = [];
  for (const p of data.provinces) for (const q of p.sea || []) {
    const key = shipKey(p.id, q); if (seen.has(key)) continue; seen.add(key);
    const [a, b] = p.id < q ? [p.id, q] : [q, p.id];
    out.push({ a, b, key });
  }
  return out.sort((x, y) => (x.key < y.key ? -1 : 1));
}
export const isSeaLink = (data, a, b) => !!(data.provincesById[a] && data.provincesById[b] && data.provincesById[a].sea?.includes(b));
export const shipsOf = (state, pid = null) => (state.ships ?? []).filter(s => !pid || s.player === pid);
export const hasShip = (state, pid, a, b) => shipsOf(state, pid).some(s => shipKey(s.a, s.b) === shipKey(a, b));
/** One end of the sea link is a coastal province this player controls (22.c). The other end may be anyone's, Roma included. */
export function shipTouchesOwnCoast(state, data, pid, a, b) {
  if (!isSeaLink(data, a, b)) return false;
  const ownCoast = id => controls(state, pid, id) && isCoastal(data, id);
  return ownCoast(a) || ownCoast(b);
}
/**
 * Buy-a-ship picker (22.c). With no `first`, the coastal provinces this player controls that still
 * have an open sea link (one they do not already have a ship on). With `first`, the other end of
 * each such link, whoever owns it. A new `first` is a fresh list, so the previous second pick is not kept.
 * Moves use the same ownership rule through the legal MOVE_MERCHANT_SHIP list.
 */
export function shipBuyProvinces(state, data, pid, first = null) {
  const owned = new Set(provincesOf(state, pid).filter(id => isCoastal(data, id)));
  const open = seaLinks(data).filter(link => !hasShip(state, pid, link.a, link.b) && shipTouchesOwnCoast(state, data, pid, link.a, link.b));
  if (!first) {
    const ends = new Set();
    for (const link of open) {
      if (owned.has(link.a)) ends.add(link.a);
      if (owned.has(link.b)) ends.add(link.b);
    }
    return [...ends].sort();
  }
  if (!owned.has(first)) return [];
  const seconds = [];
  for (const link of open) {
    if (link.a === first) seconds.push(link.b);
    else if (link.b === first) seconds.push(link.a);
  }
  return seconds.sort();
}
/**
 * The player's Roads that form one connected network reaching Roma (22.b, 22.e).
 * A node is a province this player still controls that has a Road. A revolt or a loss drops that province out of the
 * network even though the Road piece stays on the board (17.c): the piece is not a bridge for the old owner.
 * Land borders connect two of those provinces. A sea hop connects them only when THIS player has a Merchant ship on
 * that sea link and still owns both ends. A ship is not a Road and is not counted.
 * The network counts only when some province in it still reaches Roma (it is Roma, it borders Roma by land, or it has
 * this player's ship on its sea link to Roma). Returns the single longest such network (two equal ones count once).
 */
export function roadNetwork(state, data, pid) {
  const ownedRoad = id => {
    const p = state.provinces[id];
    return !!p && p.owner === pid && p.road && OWNED_STATUSES.includes(p.status);
  };
  const mine = Object.keys(state.provinces).filter(ownedRoad).sort();
  const neighbours = id => {
    const def = data.provincesById[id]; const out = [];
    for (const q of def.land || []) if (ownedRoad(q)) out.push(q);
    for (const q of def.sea || []) if (ownedRoad(q) && hasShip(state, pid, id, q)) out.push(q);
    return out;
  };
  const reachesRoma = id => id === 'roma'
    || (data.provincesById[id].land || []).includes('roma')
    || ((data.provincesById[id].sea || []).includes('roma') && hasShip(state, pid, id, 'roma') && ownedRoad(id));
  let best = [];
  const seen = new Set();
  for (const start of mine) {
    if (seen.has(start)) continue;
    const comp = []; const q = [start]; seen.add(start);
    while (q.length) {
      const c = q.shift(); comp.push(c);
      for (const n of neighbours(c)) if (!seen.has(n)) { seen.add(n); q.push(n); }
    }
    if (!comp.some(reachesRoma)) continue;
    if (comp.length > best.length) best = comp;
  }
  return { roads: best.length, provinces: best.slice().sort() };
}
/** Merchant Bonus Gold (22.b): 0 below 2 Roads; from 2 up, Gold = Roads − 1 (2 → 1, 3 → 2, 4 → 3, 5 → 4, …). No cap. */
export function merchantBonusGold(roads, data) {
  const rule = data?.rules?.merchantBonus;
  const min = rule?.minRoads ?? 2;
  const per = rule?.perExtraRoad ?? 1;
  const n = roads ?? 0;
  if (n < min) return 0;
  return (n - min + 1) * per;
}
/** Augustus adds +2 (v32.30, Q271/Q273; before: +1) only to a Merchant Bonus that was actually earned. */
export function merchantBonusFor(state, data, pid, roads) {
  const base = merchantBonusGold(roads, data);
  const pl = state.players?.find(p => p.id === pid);
  if (base > 0 && pl?.general?.id === 'augustus' && generalPerksActive(state, pid)) return base + 2;   // v32.30 (Q271/Q273): +2 Gold in total on top, was +1
  return base;
}
/** Augustus builds Roads for free (v32.30, Q271/Q273; before: 1 Gold). Everyone else pays the ruleset price. */
export function roadCost(state, data, pid) {
  const pl = state.players?.find(p => p.id === pid);
  const g = pl?.general ? data.generalsById?.[pl.general.id] : null;
  if (g?.perks?.some(pk => pk.params?.roadNoGold === true) && generalPerksActive(state, pid)) return 0;   // v32.30 (Q271/Q273): Augustus's Roads are free, was 1 Gold. v32.32 (Q277): read from the perk params (roadNoGold)
  return data.rules.costs.road;
}
/** v32.32 (Q277, 15.e / 19.j): true when this player's Roads cost no action (no limit per turn). Read from the general's
 * perk params in data/generals.json (Augustus, Perk 2 "The Builder": roadNoAction), so no name is hardcoded here. */
export function roadNoAction(state, data, pid) {
  const gid = state.players?.find(p => p.id === pid)?.general?.id;
  const g = gid ? data.generalsById?.[gid] : null;
  return !!g?.perks?.some(pk => pk.params?.roadNoAction === true) && generalPerksActive(state, pid);
}
/** v32.30 (Q271/Q273, 15.d): Pompey's Merchant ships — the sea links that join his Roads for Merchant Bonuses — cost him nothing.
 * Moving a ship was already free, and sea moves and sea attacks are unchanged. */
export function shipCost(state, data, pid) {
  const pl = state.players?.find(p => p.id === pid);
  if (pl?.general?.id === 'pompey' && generalPerksActive(state, pid)) return 0;
  return data.rules.costs.merchantShip;
}
/** v32.14 (22.f removed): Gold a player COULD turn into Prestige by buying it (22.g) — one per full 20 Gold.
 * Used by the AI only, to judge who is closest to winning (ai.js towardWin); held Gold no longer grants
 * Prestige by itself at the end of a turn. */
export function goldPrestige(gold, data) {
  const per = data?.rules?.goldPrestigeGold ?? 20;
  return per > 0 ? Math.floor((gold ?? 0) / per) : 0;
}
/** Merchant ships to draw, offset so several players on one sea link stay visible (22.d). Coordinates are token-space.
 *  v32.15: a ship on a curved sea link follows the same cubic Bézier as the link itself (data.map.linkCurves,
 *  v32.9) instead of cutting straight through land — the Caledonia–Mauretania ship line arcs around Iberia.
 *  The curve's control points take the same perpendicular offset as the endpoints, so several ships on one
 *  curved link stay parallel; the marker sits at the Bézier midpoint (t=0.5), not the straight chord's.
 *  The path always runs in the link's own direction — from the province that comes first in data.provinces
 *  order (the first occurrence wins the links overlay's dedup), with the control points as authored — so the
 *  ship line IS the link line whichever way the ship was stored. Straight links are unchanged (no `path` field). */
export function shipSegments(state, data) {
  const groups = new Map();
  for (const s of shipsOf(state)) {
    const key = shipKey(s.a, s.b);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  }
  const out = [];
  for (const list of groups.values()) {
    list.sort((p, q) => (p.player < q.player ? -1 : 1));
    const A = data.provincesById[list[0].a]?.token; const B = data.provincesById[list[0].b]?.token;
    if (!A || !B) continue;
    const curve = data.map?.linkCurves?.[shipKey(list[0].a, list[0].b)];
    const dx = B.x - A.x, dy = B.y - A.y; const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    list.forEach((s, i) => {
      const off = (i - (list.length - 1) / 2) * 8;
      const ox = nx * off, oy = ny * off;
      const x1 = A.x + ox, y1 = A.y + oy, x2 = B.x + ox, y2 = B.y + oy;
      if (curve) {
        const order = Array.isArray(data.provinces) ? data.provinces : [];
        const ia = order.findIndex(p => p.id === list[0].a), ib = order.findIndex(p => p.id === list[0].b);
        // The path always runs in the link's own direction — from the province that comes first in
        // data.provinces order, with the control points as authored — so the ship line IS the link line
        // whichever way the ship was stored (the control points are never swapped, only the endpoints are).
        const aFirst = ia === -1 || ib === -1 ? true : ia < ib;
        const [sx1, sy1, sx2, sy2] = aFirst ? [x1, y1, x2, y2] : [x2, y2, x1, y1];
        const pc1x = curve.c1[0] + ox, pc1y = curve.c1[1] + oy, pc2x = curve.c2[0] + ox, pc2y = curve.c2[1] + oy;
        // Bézier midpoint at t=0.5: (P0 + 3·P1 + 3·P2 + P3) / 8.
        const mx = (sx1 + 3 * pc1x + 3 * pc2x + sx2) / 8, my = (sy1 + 3 * pc1y + 3 * pc2y + sy2) / 8;
        out.push({ player: s.player, a: s.a, b: s.b, x1, y1, x2, y2, mx, my, path: `M ${sx1} ${sy1} C ${pc1x} ${pc1y}, ${pc2x} ${pc2y}, ${sx2} ${sy2}` });
      } else {
        out.push({ player: s.player, a: s.a, b: s.b, x1, y1, x2, y2, mx: (A.x + B.x) / 2 + ox, my: (A.y + B.y) / 2 + oy });
      }
    });
  }
  return out;
}
/** v32.9: the SVG for one map link — a straight line, or the cubic curve in data.map.linkCurves when the link has one
 *  (key: the sorted "a|b" pair; c1/c2 are cubic control points in token-space coordinates, so the line can bend around
 *  land instead of cutting through it — the Caledonia–Mauretania sea link curves around Iberia). Sea links are dashed
 *  light blue, land links solid white, as before. */
export function mapLinkSvg(data, a, b, kind) {
  const A = data.provincesById[a]?.token, B = data.provincesById[b]?.token;
  if (!A || !B) return '';
  const stroke = kind === 'sea' ? '#bde3ff' : '#fff';
  const dash = kind === 'sea' ? ' stroke-dasharray="5 4"' : '';
  const curve = kind === 'sea' ? data.map?.linkCurves?.[[a, b].sort().join('|')] : null;
  if (curve) return `<path d="M ${A.x} ${A.y} C ${curve.c1[0]} ${curve.c1[1]}, ${curve.c2[0]} ${curve.c2[1]}, ${B.x} ${B.y}" fill="none" stroke="${stroke}" stroke-width="1.6"${dash} opacity=".85"/>`;
  return `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="${stroke}" stroke-width="1.6"${dash} opacity=".85"/>`;
}

export const holdsCard = (state, pid, defId) => state.players.find(p => p.id === pid).hand.some(c => state.cards[c.uid].def === defId);
export const handCounts = (state, pid) => {
  const o = {}; for (const c of state.players.find(p => p.id === pid).hand) { const d = state.cards[c.uid].def; o[d] = (o[d] || 0) + 1; } return o;
};
