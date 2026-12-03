// M8 (playtest batch 3, item 1): the AI's tunable numbers, kept apart from the rules (ruleset.json holds rules only, each with a rules.md label).
// One difficulty level (Q94). chooseAction(state, data, {config}) may override any of these (tests, future levels).
export const AI_CONFIG = Object.freeze({
  attack: Object.freeze({
    minWin: 0.6,            // start a battle only with at least this chance to conquer (fighting to the end, exact dice odds)
    minWinRoma: 0.7,        // a higher bar for Roma (Walls on all sides, Ingrained Loyalty, 12.i, 12.j) ... (Q108, Vidi 2026-10-22: 70%, was 80%)
    minWinCarthage: 0.7,    // ... and for Carthage (Walls on all sides, 16.n) (Q108: 70%, was 75%)
    minWinRival: 0.6,       // a rival's province: the same 60% as natives (Q108: "keep 60% for everything else"; was 62%)
    exposedOrigin: 0.25,    // + this when the attack leaves the origin under its minimum garrison (17.q) — v32.8 (#7): was 0.08, too weak to stop the drain (9–18 attacks/game left the origin at 1 troop); a rival attack now needs ~85% odds to drain, so the AI only empties a province for a near-certain win
    revoltRisk: 0.05,       // + this when it leaves a conquered origin open to a revolt (under 10 troops, 2+ conquered, 17.c, 19.h) ...
    counterAttack: 0.08,    // + this when a rival army next door (with a Road, 19.b) would then outnumber what stays behind
    maxBar: 0.92,           // the bar never goes above this
    burnBar: 0.1,           // v31.14: keep fighting (instead of retreating) while the defender has Elephants/Moral boosts an early retreat would refund (17.k) — v31.15: only when the AI's reserves cover the expected bleed, see ai.js battleContinue
    burnLossPerRound: 2,    // v31.15: expected attacker losses per round while fighting on to round 4 to burn the defender's cards — Tomas's own number: 8 troops over 4 rounds
    fleeBar: 0.15,          // v31.30 (17.aa): the AI defender flees when its chance of HOLDING the province falls below this — stricter than the attacker's 0.30 continue bar, because fleeing concedes the province and the Prestige outright and only saves half the force plus the general
  }),
  // v32.13 (AI only, no rules line): desperation — when the prestige leader is a turn or two from winning, a losing
  // AI gambles on payoff attacks (Roma, Carthage, the leader's provinces) at odds it would normally refuse. The
  // bar is the minimum win chance for a payoff attack while desperate; the continue bar is how low a desperate
  // battle may sink before the AI retreats. Easy never gambles (its design is to be gentle, v31.12).
  desperation: Object.freeze({
    within: 1,          // the leader is desperate-about when their board Prestige + what Gold could buy (22.g) is within this of the win target
    bar: 0.4,           // gamble on a payoff attack at 40% — 40% × ~60% game-if-won beats the ~5% of standing pat
    continueBar: 0.1,  // keep fighting a desperate battle down to 10% (a retreat abandons the only winning path)
  }),
  // v31.4: a rival this close to the win (public Prestige only) is a threat. Large Map 2 wins at 11, so ≥8; Small Map 1 wins at 8, so ≥5.
  threat: Object.freeze({
    within: 3,
    attackBias: 180,        // prefer that rival's Prestige-earning provinces; the win-chance bar above is not lowered
  }),
  // v31.4: surplus Gold with a free action should become troops instead of sitting in the pile
  spend: Object.freeze({
    surplusGold: 20,
    troopBias: 6,
  }),
  // v31.12: Easy (a gentler AI for a human opponent): the same bars and scores as Normal, but it holds back against HUMAN
  // players only — never Revolt!/Assassin! in the first 10 rounds, then a 50% coin flip each time it would play one, and at
  // most one attack on a human-owned province per turn. Against AI rivals it plays exactly like Normal.
  easy: Object.freeze({
    cardRestraintRounds: 10,   // no Revolt!/Assassin! vs a human before round 11 (a round = every player having had a turn)
    cardCoinFlip: 0.5,         // after that, half the time it holds the card instead
    maxHumanAttacksPerTurn: 1, // at most one attack on a human-owned province per turn (one battle = one attack)
  }),
  // v32.5 Hard (Vidi 2026-11-24): Normal plus tighter fight bars, could-buy threat math, and the scored biases below.
  // Fair play only — these numbers never need a hidden hand or the deck order.
  hard: Object.freeze({
    attack: Object.freeze({
      minWin: 0.62, minWinRival: 0.66, minWinRoma: 0.75, minWinCarthage: 0.75,
    }),
    threat: Object.freeze({
      leaderBias: 80,            // extra attack value against the prestige leader's provinces
    }),
    spend: Object.freeze({
      surplusGold: 16,           // start buying troops a bit earlier when not close to a win
      troopBias: 8,
    }),
    cardSwing: 0.04,             // commit battle cards when the odds move this much (Normal uses 0.1)
    alwaysStackBig: true,        // in a fight vs a rival / Roma / Carthage, commit every battle card
    roadEarlyBonus: 10,          // extra value for a Road that grows the Roma-reaching network
    roadEarlyRounds: 12,         // "early" = through this round
    borderBias: 6,               // prefer moving / buying troops on a province next to a strong rival
    // v32.26 (Vidi 2026-12-02, Q262 "Build A for Hard"): a two-step search inside the Actions step. The top `topN` deterministic
    // action-costing candidates (move, buy troops, road, wall, catapult, ship) are applied on a clone and credited with the best
    // follow-up action of the same turn (move-then-attack, spend-then-fight), counted only where it beats what the other candidates
    // already offer. Draw / roll / hidden-info actions (cards, Game Roll, END_TURN) keep their fixed estimates and are never expanded.
    // Hard only; Normal and Easy never read this. depth 1 = off.
    lookahead: Object.freeze({ depth: 2, topN: 6, weight: 1 }),
  }),
});
export const aiConfig = (opts = {}) => (opts.config ? { ...AI_CONFIG, ...opts.config, attack: { ...AI_CONFIG.attack, ...(opts.config.attack ?? {}) } } : AI_CONFIG);
