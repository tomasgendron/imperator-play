// M8 (playtest batch 3, item 1): exact win odds of a battle for the AI, with everything the real battle code applies (battle.js):
// troops (and borrowed natives, 19.c), dice per side (land 3 / sea 2, 17.e, 17.n; defender 2, or 3 behind a Wall, 19.k, 12.i, 16.n),
// rolls with the Wall cancelled by Catapults and Germanicus (19.u, 15.h), Scipio (+1 on a tied pairing or an extra die, 15.c, 15.g),
// Pompey at sea (15.d), Germanicus' Fight to the Death (15.h, both sides), (v32.28 Package A: no die floor and no loss cap any more; the +2 at 1 troop is once per battle), Caesar's fleeing troop (15.b, attacking only), Roma's Ingrained
// Loyalty roll (12.j, cap 20, 12.k), Elephants (+1 on odd rounds for the first card, even rounds for the second, 18.b, v31.43) and Moral Boost (+1 for one round each, 18.c, queued one per round),
// ties to the defender (Q16) and "both sides at 0: the defender keeps 1" (Q20).
// It is a dynamic program over (attackers, defenders, round) with exact per-round loss tables (sorted-dice multisets), so a call costs
// well under a millisecond once warm. It never peeks: a rival's hidden battle cards / Horn are not counted.
// v31.43 (18.b): Elephants! cover only half the rounds — the first card the odd rounds, a second the even rounds — so the
// per-round elephant bonus depends on the round's parity, and the memo key carries that parity (the steady state past the
// last moral/wall round is a 2-round cycle, not a single round).
import { playerOf } from './core.js';
import * as S from './selectors.js';
import { attackPreview, battleCardsHeld, borrowLimit, attForce, defForce, wallsActive, elephantParity } from './battle.js';

// ---- sorted multisets of n six-sided dice, descending, with their probabilities
const msets = new Map();
function multisets(n) {
  if (msets.has(n)) return msets.get(n);
  const out = []; const fact = k => (k <= 1 ? 1 : k * fact(k - 1)); const total = 6 ** n;
  const rec = (start, left, acc) => {
    if (!left) { const c = {}; for (const v of acc) c[v] = (c[v] ?? 0) + 1; let ways = fact(n); for (const k of Object.values(c)) ways /= fact(k); out.push({ dice: [...acc], p: ways / total }); return; }
    for (let v = start; v >= 1; v--) { acc.push(v); rec(v, left - 1, acc); acc.pop(); }
  };
  rec(6, n, []); msets.set(n, out); return out;
}
// ---- one round: distribution of (attacker losses, defender losses)
const tables = new Map();
// v32.29 (Q268, Vidi 2026-12-03): Pompey's reroll of his lowest die (first round). Dice in a multiset are sorted highest-first, so the last one is the lowest.
const rerolled = (n, on) => {
  const base = multisets(n); if (!on) return base;
  const m = new Map();
  for (const x of base) for (let v = 1; v <= 6; v++) { const dice = [...x.dice.slice(0, -1), v].sort((p, q) => q - p); const k = dice.join(','); const e = m.get(k); if (e) e.p += x.p / 6; else m.set(k, { dice, p: x.p / 6 }); }
  return [...m.values()];
};
function roundTable(nA, nD, net, rrA = false, rrD = false) {
  const key = `${nA},${nD},${net},${rrA ? 1 : 0}${rrD ? 1 : 0}`;
  if (tables.has(key)) return tables.get(key);
  const acc = new Map();
  for (const A0 of rerolled(nA, rrA)) for (const D0 of rerolled(nD, rrD)) {
    // net = attacker bonus - defender bonus; only relative differences decide a pairing. (v32.28: the Germanicus die floor is gone.)
    const A = A0.dice.map(v => v + net);            // net = attacker bonus - defender bonus (both apply to every die of a side)
    const D = D0.dice.map(v => v);
    let aL = 0, dL = 0; for (let k = 0; k < Math.min(nA, nD); k++) { if (A[k] > D[k]) dL++; else aL++; }
    const kk = aL * 10 + dL; acc.set(kk, (acc.get(kk) ?? 0) + A0.p * D0.p);
  }
  const t = [...acc].map(([kk, p]) => ({ aL: Math.floor(kk / 10), dL: kk % 10, p }));
  tables.set(key, t); return t;
}

/**
 * Exact odds of a battle fought to the end. p: {a, d, round (next round to roll, 1 = first), maxA (attacker dice before the force
 * limit), defDice, wall, ignore (rolls 1..ignore have the Wall cancelled), defWallDice, attEleOdd/attEleEven/defEleOdd/defEleEven
 * (Elephants: the first card covers the odd rounds, a second the even rounds, 18.b, v31.43),
 * attMoralUntil/defMoralUntil (+1 in rounds <= this), germAtt/germDef (Fight to the Death, 15.h, v32.28 Package A: +1 to each die at
 * 2 troops; +2 at 1 troop ONCE per battle — attUsed/defUsed say it was already spent). No die floor and no loss cap any more.
 * An attacker qualifies only after starting at 3 or more (attStart, default the troop count these odds begin with) and then falling to 2 or 1.
 * A defender qualifies at 2 or 1 even if the battle started there. delta is unused; the +1/+2 are fixed.
 * Returns {p: P(conquest), surv: E[attacker survivors on a conquest] (not conditional), lose: 1 - p}.
 */
export function fightOdds(q) {
  const P = { round: 1, maxA: 3, defDice: 2, wall: false, ignore: 0, defWallDice: 3, attEleOdd: false, attEleEven: false, defEleOdd: false, defEleEven: false, attMoralUntil: 0, defMoralUntil: 0, germAtt: false, germDef: false, attLost: false, defLost: false, delta: 2, ...q };
  const a0 = Math.max(0, Math.min(80, Math.round(P.a))), d0 = Math.max(0, Math.min(80, Math.round(P.d)));
  const rMax = Math.max(P.ignore, P.attMoralUntil, P.defMoralUntil, P.round, 3) + 1;   // v32.29: keep rounds 1-2 distinct (Augustus Road Defence, Pompey's first-round reroll)
  const memo = new Map();
  const f = (a, d, r, au = 0, du = 0) => {
    if (d <= 0) return a > 0 ? [1, a] : [0, 0];
    if (a <= 0) return [0, 0];
    const rc = Math.min(r, rMax); const key = ((((a * 128 + d) * 64 + rc) * 2 + (r % 2)) * 2 + au) * 2 + du;
    const m = memo.get(key); if (m) return m;
    const nA = Math.min(P.maxA, a);
    let nD = Math.min(P.wall && rc > P.ignore ? P.defWallDice : P.defDice, d);
    if (P.augRoadDef && r <= 2) nD = Math.min(Math.max(nD, P.defWallDice), d);   // v32.29 (Q268): Augustus Road Defence — 3 dice in rounds 1-2
    const rrA = !!P.pompRerollAtt && r === 1, rrD = !!P.pompRerollDef && r === 1;   // v32.29 (Q268): Pompey rerolls his lowest die in round 1
    // v31.43 (18.b): the elephant bonus follows the round's parity — the true round r, not the clamped rc.
    let net = (r % 2 === 1 ? (P.attEleOdd ? 1 : 0) - (P.defEleOdd ? 1 : 0) : (P.attEleEven ? 1 : 0) - (P.defEleEven ? 1 : 0))
      + (rc <= P.attMoralUntil ? 1 : 0) - (rc <= P.defMoralUntil ? 1 : 0);
    const attStart = P.attStart ?? a0;
    // v32.28 (Package A): the +2 at 1 troop applies once per side per battle (au / du = already used this battle).
    let au2 = au, du2 = du;
    if (P.germAtt && attStart >= 3 && a < attStart) { if (a === 2) net += 1; else if (a === 1 && !au) { net += 2; au2 = 1; } }
    if (P.germDef) { if (d === 2) net -= 1; else if (d === 1 && !du) { net -= 2; du2 = 1; } }
    net = Math.max(-7, Math.min(7, net));
    let pw = 0, sv = 0;
    for (const o of roundTable(nA, nD, net, rrA, rrD)) {
      const aL = o.aL, dL = o.dL, a2 = a - aL, d2 = d - dL;   // v32.28: no last-stand loss cap any more
      const [w, s] = a2 <= 0 ? [0, 0] : f(a2, d2, r + 1, au2, du2);   // the true round: parity must keep alternating past the clamp (v31.43, 18.b)
      pw += o.p * w; sv += o.p * s;
    }
    const res = [pw, sv]; memo.set(key, res); return res;
  };
  const [p, surv] = f(a0, d0, P.round, P.attUsed ? 1 : 0, P.defUsed ? 1 : 0);
  return { p, surv, lose: 1 - p };
}

const gen = (state, pid) => playerOf(state, pid)?.general ?? null;
const perksOn = (state, pid, id) => gen(state, pid)?.id === id && S.generalPerksActive(state, pid);

/** Mixes the Roma loyalty roll (12.j: d6 troops defect, at most romaLoyaltyMaxDefect, they join Roma up to 20) into fightOdds. */
function withLoyalty(data, q) {
  let p = 0, surv = 0; const max = data.rules.romaLoyaltyMaxDefect; const cap = data.rules.romaMaxTroops;
  for (let v = 1; v <= 6; v++) {
    const n = Math.min(v, max, q.a);
    if (n >= q.a) continue;                                  // the whole army defects: lost
    const o = fightOdds({ ...q, a: q.a - n, d: Math.min(cap, q.d + n) });
    p += o.p / 6; surv += o.surv / 6;
  }
  return { p, surv, lose: 1 - p };
}

/**
 * Win chance of an ATTACK the player is about to declare (action: {playerId, from, target, troops, withGeneral}), counting what it would
 * really use: opts.borrow (default: the full borrow limit, as the AI borrows when it helps), every battle card in its hand (opts.cards
 * false to leave them out), and for Scipio the better of his two perks. Returns {ok, p, surv, perk, params, reason}.
 */
export function attackOdds(state, data, action, opts = {}) {
  const pid = action.playerId ?? state.turn?.activePlayerId;
  const pv = attackPreview(state, data, { ...action, playerId: pid });
  if (!pv.ok) return { ok: false, p: 0, surv: 0, reason: pv.reason };
  const R = data.rules.battle; const t = state.provinces[action.target];
  const withGeneral = !!action.withGeneral && gen(state, pid)?.at === action.from;
  const on = id => withGeneral && perksOn(state, pid, id);
  const borrow = action.sneak ? 0 : (opts.borrow ?? borrowLimit(state, data, action.from, action.troops));
  let a = action.troops + borrow;
  let d = t.owner === null && action.target !== 'roma' ? (t.native.present ?? t.native.count ?? 0) : t.troops;
  if (opts.extraDefenders) d += opts.extraDefenders;
  const held = opts.cards === false ? {} : battleCardsHeld(state, data, pid);
  const minFlee = data.generalsById.caesar?.perks?.[0]?.params?.minEnemyTroops ?? data.rules.caesarFleeMinEnemy;
  const delta = data.generalsById.germanicus?.perks?.find(x => x.handler === 'fightToTheDeath')?.params?.delta ?? 2;
  const defPid = t.owner; const dg = defPid ? gen(state, defPid) : null;
  const defGen = id => !!(defPid && dg?.at === action.target && dg.id === id && S.generalPerksActive(state, defPid));
  if (on('caesar')) { if (d >= minFlee) d -= 1; }                          // 15.b: one enemy troop flees
  // 15.b (v32.28, Package A): a defending Caesar makes no attacker flee
  const eleHeld = held.elephants?.length ?? 0;   // v31.43 (18.b): one held elephant covers the odd rounds, a second the even ones
  const base = {
    a, d, round: 1, maxA: pv.sea ? (on('pompey') ? Math.max(R.attackerDiceSea, R.pompeyDiceSea) : R.attackerDiceSea) : R.attackerDiceLand,
    defDice: R.defenderDice, defWallDice: R.defenderDiceWithWall, wall: pv.wall, ignore: pv.wallRollsIgnored,
    attEleOdd: eleHeld >= 1, attEleEven: eleHeld >= 2, attMoralUntil: held.moral_boost?.length ?? 0, germAtt: on('germanicus'), germDef: defGen('germanicus'), delta,
    pompRerollAtt: on('pompey'), pompRerollDef: defGen('pompey'), augRoadDef: defGen('augustus') && !!t.road,   // v32.29 (Q268)
  };
  const run = q => (action.target === 'roma' ? withLoyalty(data, q) : fightOdds(q));
  let best = { ...run(base), perk: null, params: base };
  if (on('scipio')) {                                                       // 15.c (Vidi 2026-10-24): his only perk, the extra die, applies by itself
    const extra = { ...base, maxA: pv.sea ? R.scipioExtraDieSea : R.scipioExtraDieLand };
    best = { ...run(extra), perk: 'extraDie', params: extra };
  }
  return { ok: true, ...best };
}

/** Odds of the battle in progress (state.battle), from the next round on, as the AI would fight it to the end. */
export function liveOdds(state, data, b = state.battle, over = {}) {
  const R = data.rules.battle; const ap = b.att.player;
  const on = id => b.att.general && perksOn(state, ap, id);
  const nextRound = Math.max(1, b.round + (b.stage === 'continue' || b.round === 0 ? 1 : 0));
  let maxA;
  if (b.mode === 'decree') maxA = R.attackerDiceLand;
  else if (b.att.perk === 'extraDie') maxA = b.sea ? R.scipioExtraDieSea : R.scipioExtraDieLand;
  else maxA = b.sea ? (on('pompey') ? Math.max(R.attackerDiceSea, R.pompeyDiceSea) : R.attackerDiceSea) : R.attackerDiceLand;
  const moralLeft = side => b[side].queue.filter(u => state.cards[u].def === 'moral_boost').length;
  const dp = b.def.player; const delta = data.generalsById.germanicus?.perks?.find(x => x.handler === 'fightToTheDeath')?.params?.delta ?? 2;
  const aP = elephantParity(b, 'att'), dP = elephantParity(b, 'def');   // v31.43 (18.b): committed elephants by round parity
  const q = {
    a: attForce(b), d: defForce(state, b), round: nextRound, maxA, defDice: R.defenderDice, defWallDice: R.defenderDiceWithWall,
    wall: wallsActive(state, data, b), ignore: b.wallRollsIgnored, attEleOdd: aP.odd, attEleEven: aP.even, defEleOdd: dP.odd, defEleEven: dP.even,
    attMoralUntil: nextRound - 1 + moralLeft('att'), defMoralUntil: nextRound - 1 + moralLeft('def'),
    germAtt: b.mode === 'attack' && on('germanicus'), germDef: b.mode === 'attack' && !!(dp && b.def.general && perksOn(state, dp, 'germanicus')), delta,
    pompRerollAtt: b.mode === 'attack' && on('pompey'), pompRerollDef: b.mode === 'attack' && !!(dp && b.def.general && perksOn(state, dp, 'pompey')),
    augRoadDef: b.mode === 'attack' && !!(dp && b.def.general && perksOn(state, dp, 'augustus')) && !!state.provinces[b.target]?.road,   // v32.29 (Q268)
    attStart: b.att.started ?? attForce(b), defStart: b.def.started ?? defForce(state, b),
    attUsed: !!b.fttdOnce?.att, defUsed: !!b.fttdOnce?.def,   // v32.28: Fight to the Death's +2 at 1 troop is once per battle
    attLost: b.rounds.some(r => r.attackerLoss > 0), defLost: b.rounds.some(r => r.defenderLoss > 0), ...over,
  };
  return fightOdds(q);
}
