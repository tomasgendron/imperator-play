// v32.31 (Q274 UI, Vidi 2026-12-04): "Advice from [General]" — a parchment scroll on the General card (Variant A).
// Advice only: it reads the game state and the engine's own cost / garrison / Road-network selectors and never changes
// the rules or the engine. It uses only public board information (provinces, troops, Roads, ships, Gold, Prestige, the
// general's position) — never a hand, a deck or the RNG — so it is safe to show on any screen, including online guests.
import {
  provincesOf, neighbours, isUnderGarrisoned, hasWall, roadNetwork, merchantBonusFor, merchantBonusGold, roadCost, shipCost, roadNoAction,
  seaLinks, hasShip, shipTouchesOwnCoast, generalRecalled, generalPerksActive, totalTroops,
} from '../../engine/index.js';

/** Latin genitive of each general's name, for the heading "Consilium [genitive]". */
export const LATIN_GENITIVE = { caesar: 'Caesaris', scipio: 'Scipionis', pompey: 'Pompeii', germanicus: 'Germanici', augustus: 'Augusti' };

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const word = n => (n >= 0 && n < WORDS.length ? WORDS[n] : String(n));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const list = arr => (arr.length <= 1 ? (arr[0] ?? '') : arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1]);
const b = s => `<b>${s}</b>`;
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const pname = (data, id) => esc(data.provincesById[id]?.name ?? id);
const gold = n => `${n} Gold`;

/** Roads in the player's Roma-reaching network if `change` (a Road built, or a ship added) were applied — on a shallow copy. */
function roadsAfter(state, data, pid, change) {
  let s = state;
  if (change.road) s = { ...s, provinces: { ...s.provinces, [change.road]: { ...s.provinces[change.road], road: true } } };
  if (change.ship) s = { ...s, ships: [...(s.ships ?? []), { player: pid, a: change.ship.a, b: change.ship.b }] };
  return roadNetwork(s, data, pid).roads;
}

/** Is `pid`'s Game Roll still ahead this turn (resources or gameRoll step, or the Game Roll prompt)? */
function gameRollAhead(state, pid) {
  if (state.phase !== 'turn' || state.turn?.activePlayerId !== pid) return false;
  return state.turn.step === 'resources' || state.turn.step === 'gameRoll';   // the turn's steps run resources -> gameRoll -> revoltRoll -> actions (17.a)
}

/**
 * The advice for `pid`'s general. Returns { general, latin, name, lines: [{id, icon, html, priority}], sign, from }.
 * lines has 2–4 entries, most urgent first (ties keep the fixed trigger order, so the result is deterministic).
 */
export function generalAdvice(state, data, pid) {
  const pl = state.players.find(p => p.id === pid);
  const gid = pl?.general?.id ?? null;
  const g = gid ? data.generalsById[gid] : null;
  const name = g?.name ?? 'Your general';
  const active = generalPerksActive(state, pid);
  const recalled = generalRecalled(state, pid);
  const mine = provincesOf(state, pid);
  const rivals = state.players.filter(p => p.id !== pid);
  // A rival is named by their general ("Caesar masses six troops…"), else by their player name.
  const rivalName = id => { const r = state.players.find(p => p.id === id); const gn = r?.general?.id ? data.generalsById[r.general.id]?.name : null; return esc(gn && r.general.id !== gid ? gn : r?.name ?? 'The enemy'); };   // same general on both sides: use the player name
  const costs = data.rules.costs;
  const rCost = roadCost(state, data, pid), sCost = shipCost(state, data, pid), wCost = costs.wall;
  const net = roadNetwork(state, data, pid);
  const cands = [];
  const add = (id, icon, priority, html) => cands.push({ id, icon, priority, html, order: cands.length });

  // 1. Provinces under minimum garrison (revolt risk)
  const under = mine.filter(id => isUnderGarrisoned(state, data, id));
  if (under.length) {
    const names = list(under.slice(0, 3).map(id => b(pname(data, id))));
    add('garrison', 'garrison', 90, `${names} ${under.length === 1 ? 'stands' : 'stand'} thinly guarded, Commander. Reinforce ${under.length === 1 ? 'it' : 'them'} before the barbarians notice.`);
  }

  // 5. An enemy army massed next to a weak province
  let threat = null;
  for (const id of mine) {
    const own = state.provinces[id].troops;
    for (const n of neighbours(data, id)) {
      const q = state.provinces[n];
      if (!q || !q.owner || q.owner === pid) continue;
      if (q.troops >= 3 && q.troops > own && (!threat || q.troops - own > threat.gap)) threat = { id, n, owner: q.owner, enemy: q.troops, own, gap: q.troops - own };
    }
  }
  if (threat) {
    const weak = isUnderGarrisoned(state, data, threat.id) || threat.own <= 2;
    add('threat', 'threat', 85, `${b(rivalName(threat.owner))} masses ${word(threat.enemy)} troops in ${b(pname(data, threat.n))}, on the border of ${b(pname(data, threat.id))}. ${weak ? 'That garrison will not hold.' : `We have ${word(threat.own)} there; strengthen it before they march.`}`);
  }

  // 8. Rome Roll risk (only while this player's Game Roll is still ahead this turn)
  if (gameRollAhead(state, pid)) {
    const th = data.rules.displeasedThreshold ?? {};
    const qualifies = (th.prestige != null && pl.prestige >= th.prestige) || (th.troops != null && totalTroops(state, pid) >= th.troops);
    if (under.length) add('rome', 'rome', 72, `The Rome Roll looms, and ${word(under.length)} of your provinces sit${under.length === 1 ? 's' : ''} under ${under.length === 1 ? 'its' : 'their'} garrison minimum. Rome notices weakness, Commander.`);
    else if (qualifies) add('rome', 'rome', 45, `The Rome Roll looms, Commander. You are known in Rome now${pl.gold < (data.rules.romeRollTaxGold ?? 1) ? ', and the treasury cannot pay the tax in Gold' : ''}; keep a steady hand.`);
  }

  // 7. Prestige within reach
  const win = data.rules.winPrestige, pCost = costs.prestige;
  const gap = win - pl.prestige;
  if (gap > 0 && gap <= 4) {
    const buys = Math.floor(pl.gold / pCost);
    add('prestige', 'prestige', 70, `${cap(word(pl.prestige))} Prestige, Commander — ${word(gap)} more and the Senate may name you Imperator. ${buys >= gap ? 'The treasury can bear it.' : buys > 0 ? `The treasury can buy ${word(buys)} of them.` : 'Win them on the field, for the treasury cannot buy them yet.'}`);
  }

  // 2. A province without a Road, cut off from the Merchant Bonus
  const noRoad = mine.filter(id => !state.provinces[id].road);
  const useful = noRoad.map(id => ({ id, gain: roadsAfter(state, data, pid, { road: id }) - net.roads })).filter(x => x.gain > 0);
  const roadPick = useful[0] ?? (noRoad.length ? { id: noRoad[0], gain: 0 } : null);
  if (roadPick) {
    const price = rCost === 0 ? (roadNoAction(state, data, pid) ? ' A Road costs us neither Gold nor an action.' : ' A Road costs us nothing.') :   // v32.32 (Q277)
      pl.gold >= rCost ? ` A Road costs ${gold(rCost)}, and the treasury can bear it.` : '';
    add('road', 'road', roadPick.gain > 0 ? 62 : 50, roadPick.gain > 0
      ? `${b(pname(data, roadPick.id))} has no Road, and so cannot join the Merchant’s path to Roma.${price}`
      : `${b(pname(data, roadPick.id))} has no Road.${price || ' Lay one when we can, so it may one day join the Merchant’s path to Roma.'}`);
  }

  // 3. A ship that could link Roads across the sea for the Merchant Bonus
  let shipPick = null;
  for (const link of seaLinks(data)) {
    if (hasShip(state, pid, link.a, link.b) || !shipTouchesOwnCoast(state, data, pid, link.a, link.b)) continue;
    const gain = roadsAfter(state, data, pid, { ship: link }) - net.roads;
    if (gain > 0 && (!shipPick || gain > shipPick.gain)) shipPick = { ...link, gain };
  }
  if (shipPick) {
    const price = sCost === 0 ? ' It costs us nothing.' : pl.gold >= sCost ? ` It costs ${gold(sCost)}.` : '';
    add('ship', 'ship', 60, `A single ship would join your Roads across the sea and extend the Merchant Bonus.${price}`);
  }

  // 10. An affordable Wall (or Road) left unbuilt — a Wall on a threatened or border province
  const border = mine.filter(id => neighbours(data, id).some(n => { const q = state.provinces[n]; return q && q.owner && q.owner !== pid; }));
  const wallPick = (threat && border.includes(threat.id) ? threat.id : border[0]) ?? null;
  if (wallPick && !hasWall(state, wallPick) && pl.gold >= wCost) {
    add('wall', 'wall', 40, `${b(pname(data, wallPick))} has Gold enough for a Wall (${gold(wCost)}). A third die on the defence is cheap${threat && threat.id === wallPick ? `, if you build it before ${b(rivalName(threat.owner))} comes` : ''}.`);
  }

  // 4. Unspent Gold
  if (pl.gold >= pCost) {
    add('gold', 'gold', 35, `${cap(word(pl.gold))} Gold sits idle in the treasury. Prestige is bought with coin, not caution.`);
  }

  // 6. The general is far from the front (battle perks need him with the army)
  const battlePerk = gid === 'caesar' || gid === 'scipio' || gid === 'pompey' || gid === 'germanicus';
  const at = pl.general?.at ?? null;
  if (battlePerk && active && at && border.length && !border.includes(at)) {
    // steps from the general to the nearest border province, through any provinces
    const dist = { [at]: 0 }; const q = [at];
    while (q.length) { const c = q.shift(); for (const n of neighbours(data, c)) if (dist[n] === undefined) { dist[n] = dist[c] + 1; q.push(n); } }
    const d = Math.min(...border.map(id => dist[id] ?? 99));
    if (d >= 2) {
      const perk = gid === 'scipio' ? 'My extra die is thrown only when I march with the attacking army.'
        : gid === 'caesar' ? 'The enemy flees only when I attack with the army.'
        : gid === 'pompey' ? 'My sea die and free sea passage need me with the attacking army.'
        : 'Fight to the Death needs me with the army.';
      add('far', 'far', 42, `I remain in ${b(pname(data, at))}, far from the fight. ${perk}`);
    }
  }

  // 9. The general's own perk reminder (v32.30 perks)
  const perkLine = perkReminder(state, data, pid, gid, active, recalled, rCost, sCost);
  if (perkLine) add('perk', 'perk', recalled ? 80 : 25, perkLine);

  // Rank: most urgent first; ties keep trigger order. Keep 2–4.
  cands.sort((x, y) => y.priority - x.priority || x.order - y.order);
  let lines = cands.slice(0, 4);
  // The general's own perk reminder keeps the last of the four places when it would otherwise be crowded out.
  const perk = cands.find(c => c.id === 'perk');
  if (perk && lines.length === 4 && !lines.includes(perk)) lines = [...lines.slice(0, 3), perk];
  if (lines.length < 2) {
    const fill = { id: 'steady', icon: 'perk', priority: 0, html: `All is quiet on our borders, Commander. Keep the legions ready and the treasury full.` };
    lines = [...lines, fill].slice(0, 2);
  }
  const from = recalled ? 'Roma' : at ? pname(data, at) : 'Roma';   // a recalled general is in Rome (18.o)
  return { general: gid, name, latin: LATIN_GENITIVE[gid] ?? name, lines, sign: `— ${name}, from ${from}` };
}

function perkReminder(state, data, pid, gid, active, recalled, rCost, sCost) {
  if (!gid) return null;
  if (recalled) return `I am recalled to Rome, Commander, and none of my perks serve us until I return.`;
  if (gid === 'caesar') {
    const min = data.generalsById.caesar?.perks?.[0]?.params?.minEnemyTroops ?? data.rules.caesarFleeMinEnemy ?? 3;
    return `Remember: when I <b>attack</b> with the army, one enemy troop flees before the fight, if the enemy has ${word(min)} or more. If we win, that troop is lost and does not join us.`;
  }
  if (gid === 'scipio') return `My extra die is thrown only when we <b>attack</b>, and only if I march with the army. I am no help on the defence.`;
  if (gid === 'pompey') return `Remember: my sea attacks need no Road and roll an extra die, with me in the army; our garrisons need one troop fewer.${sCost === 0 ? ' And my Merchant ships cost us nothing.' : ''}`;
  if (gid === 'germanicus') return `Remember: Fight to the Death strengthens my dice when few of us remain, and when I <b>attack</b> with the army the enemy’s Wall is ignored.`;
  if (gid === 'augustus') {
    const bonus = merchantBonusFor(state, data, pid, 2) - merchantBonusGold(2, data);   // Augustus's extra Gold on top of the base 2-Road bonus
    const extra = Math.max(0, bonus);
    return `Remember: ${rCost === 0 ? (roadNoAction(state, data, pid) ? 'my Roads cost neither Gold nor an action, however many we lay in a turn' : 'my Roads are free') : `my Roads cost ${gold(rCost)}`}${extra > 0 ? `, and I add ${word(extra)} Gold to every Merchant Bonus we earn` : ''}. Build the Merchant’s path to Roma.`;
  }
  return null;
}

// ------------------------------------------------------------------ markup (shared by the classic and mobile pages)
const ICON = {
  garrison: '<path d="M8.6 10.6h2.1v-2h2.2v2h2.4v-2h2.2v2h2.1v11.2H8.6Z" fill="#f6e8c4"/><rect x="12.5" y="14.6" width="3" height="7.2" fill="#8a1f22"/><rect x="17.4" y="12.8" width="1.7" height="1.7" fill="#8a1f22"/>',
  road: '<rect x="10.5" y="7.8" width="7" height="3.15" rx=".65" fill="#f6e8c4"/><rect x="8.8" y="12.2" width="10.4" height="3.35" rx=".65" fill="#f6e8c4"/><rect x="7" y="16.8" width="14" height="3.55" rx=".65" fill="#f6e8c4"/>',
  ship: '<path d="M6.4 16.6c3.4 3.4 11.8 3.4 15.2 0l-1.2-.6H7.6z" fill="#f6e8c4"/><path d="M6.4 16.6 4.8 15.8l2.2-.5" fill="#f6e8c4"/><path d="M13.7 16 V8.3" stroke="#f6e8c4" stroke-width="1.2" stroke-linecap="round"/><path d="M14 8.5 20.2 15.8H14z" fill="#f6e8c4"/><path d="M8.4 19.6 7 21.4M11 19.8l-.8 1.8M17 19.8l.8 1.8M19.6 19.6 21 21.4" stroke="#f6e8c4" stroke-width=".75" stroke-linecap="round"/>',
  perk: '<rect x="8.5" y="8.5" width="11" height="11" rx="1.6" fill="#f6e8c4"/><circle cx="11.8" cy="11.8" r="1.05" fill="#8a1f22"/><circle cx="16.2" cy="11.8" r="1.05" fill="#8a1f22"/><circle cx="16.2" cy="16.2" r="1.05" fill="#8a1f22"/>',
  threat: '<path d="M9 7.5v13" stroke="#f6e8c4" stroke-width="1.4" stroke-linecap="round"/><path d="M10 8.2h9l-2.2 3 2.2 3h-9z" fill="#f6e8c4"/>',
  gold: '<circle cx="14" cy="14" r="5.6" fill="#f6e8c4"/><circle cx="14" cy="14" r="3.4" fill="none" stroke="#8a1f22" stroke-width="1"/>',
  prestige: '<path d="M14 7.6l1.9 3.9 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6z" fill="#f6e8c4"/>',
  rome: '<path d="M8 11.5 14 7.8l6 3.7z" fill="#f6e8c4"/><rect x="9.2" y="12.4" width="1.8" height="6.4" fill="#f6e8c4"/><rect x="13.1" y="12.4" width="1.8" height="6.4" fill="#f6e8c4"/><rect x="17" y="12.4" width="1.8" height="6.4" fill="#f6e8c4"/><rect x="8" y="19.4" width="12" height="1.6" fill="#f6e8c4"/>',
  wall: '<path d="M7.5 9h13v11h-13z" fill="#f6e8c4"/><path d="M7.5 12.6h13M7.5 16.3h13M12 9v3.6M16 9v3.6M9.8 12.6v3.7M14 12.6v3.7M18.2 12.6v3.7M12 16.3V20M16 16.3V20" stroke="#8a1f22" stroke-width=".8"/>',
  far: '<circle cx="14" cy="14" r="6" fill="none" stroke="#f6e8c4" stroke-width="1.3"/><path d="M14 9.5 15.6 14 14 18.5 12.4 14z" fill="#f6e8c4"/>',
};
let uid = 0;
function medallion(icon) {
  const id = 'adv-m' + (++uid);
  return `<svg class="medallion" viewBox="0 0 28 28" aria-hidden="true"><defs><radialGradient id="${id}" cx="38%" cy="32%"><stop offset="0%" stop-color="#b32424"/><stop offset="100%" stop-color="#6a1214"/></radialGradient></defs><circle cx="14" cy="14" r="13" fill="url(#${id})" stroke="#c9a34a" stroke-width="1.6"/><circle cx="14" cy="14" r="10.6" fill="none" stroke="#f0d090" stroke-width=".5" opacity=".55"/>${ICON[icon] ?? ICON.perk}</svg>`;
}
const SEAL = `<svg class="seal" viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="adv-wax" cx="38%" cy="32%"><stop offset="0%" stop-color="#e05646"/><stop offset="45%" stop-color="#b32424"/><stop offset="100%" stop-color="#6a1012"/></radialGradient></defs><path fill="url(#adv-wax)" d="M32 2c6 0 8 3 12 3 4 0 6-2 10 1 3 3 1 6 2 10 1 3 4 5 4 10s-3 7-3 12c0 4 3 6 0 10-3 4-7 2-11 4-3 2-4 6-10 6s-7-4-11-5c-4-1-8 2-11-2-3-4 0-7-1-11-1-4-5-6-5-11s4-7 5-11c1-4-2-7 2-10 4-4 7-1 11-2 3-1 5-4 11-4z"/><circle cx="32" cy="32" r="21.5" fill="none" stroke="#f0d090" stroke-width="1.35" opacity=".8"/><circle cx="32" cy="32" r="18.5" fill="none" stroke="#7a1818" stroke-width=".7" opacity=".45"/><text x="32" y="29.5" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-size="9.2" font-weight="700" fill="#f6e4b0" letter-spacing="1.5">SPQR</text><path d="M18 36c4 3 9 5 14 5s10-2 14-5" fill="none" stroke="#f0d090" stroke-width="1.1" stroke-linecap="round" opacity=".85"/><path d="M22 39.5c3 1.6 6.5 2.5 10 2.5s7-0.9 10-2.5" fill="none" stroke="#f0d090" stroke-width=".8" stroke-linecap="round" opacity=".7"/></svg>`;
const LAUREL = `<svg class="laurel" width="46" height="36" viewBox="0 0 46 36" aria-hidden="true"><g fill="none" stroke="#a8842c" stroke-width="1.15" stroke-linecap="round"><path d="M23 32c-7-2-14-9-16-18"/><path d="M23 32c7-2 14-9 16-18"/></g><g fill="#c9a34a" stroke="#8a6a2a" stroke-width=".4"><ellipse transform="rotate(-55 13 22)" cx="13" cy="22" rx="3.2" ry="1.6"/><ellipse transform="rotate(-40 11 16.5)" cx="11" cy="16.5" rx="3.1" ry="1.55"/><ellipse transform="rotate(-22 12 11.5)" cx="12" cy="11.5" rx="2.9" ry="1.45"/><ellipse transform="rotate(55 33 22)" cx="33" cy="22" rx="3.2" ry="1.6"/><ellipse transform="rotate(40 35 16.5)" cx="35" cy="16.5" rx="3.1" ry="1.55"/><ellipse transform="rotate(22 34 11.5)" cx="34" cy="11.5" rx="2.9" ry="1.45"/></g><circle cx="23" cy="32" r="1.3" fill="#a8842c"/></svg>`;
const GRAIN = `<svg class="grain" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" aria-hidden="true"><filter id="adv-grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="4" seed="7"/></filter><rect width="100%" height="100%" filter="url(#adv-grain)"/></svg>`;

/** The parchment scroll (Variant A) for an advice result. Line html is produced by generalAdvice (already escaped). */
export function adviceScrollHtml(adv) {
  if (!adv || !adv.lines?.length) return '';
  return `<div class="advice-scroll" id="adviceScroll" data-general="${esc(adv.general ?? '')}">
    <div class="roller roller-top"></div>
    <div class="scroll-body">
      ${GRAIN}
      <div class="scroll-watermark" aria-hidden="true">SPQR</div>
      <div class="advice-kicker">${SEAL}<div class="kicker-text"><div class="latin">CONSILIUM ${esc(String(adv.latin).toUpperCase())}</div><div class="eng">Advice from ${esc(adv.name)}</div></div>${LAUREL}</div>
      <ul class="advice-list">${adv.lines.map(l => `<li data-advice="${esc(l.id)}">${medallion(l.icon)}<p>${l.html}</p></li>`).join('')}</ul>
      <p class="colophon">${esc(adv.sign)}</p>
    </div>
    <div class="roller roller-bottom"></div>
  </div>`;
}
