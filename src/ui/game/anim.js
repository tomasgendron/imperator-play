// v32.19 (CDER-12): card-play, Senate Decree and victory animations (Cardista's kit, assets/animations/).
// PRESENTATION ONLY. Nothing here reads or writes game state, the engine, the net layer or a save: the page calls these helpers
// from the event player (playEvents) and from showGameOver, after the engine has already moved on. Every call resolves (it never
// rejects, never throws) — on the end of the scene, on a click / tap / key (skip), on a missing file, or on a hard timeout — so a
// broken or slow animation can never stall the AI, an online guest or the host.
// The "Use animations" Yes/No option (start-screen Options, default Yes) is a per-browser preference in localStorage, like the sound
// on/off switch. When it is No, nothing plays and no animation sound is made.

export const ANIM_KEY = 'imperator.animations';
export const ANIM_ROOT = 'assets/animations/';
/** At the "instant" speed (0.05) nothing waits for a scene — the AI-vs-AI smoke tests and fast play stay fast. */
export const MIN_SPEED = 0.2;
/** A scene that has not ended this long after its own duration is cut off (a hidden tab pauses requestAnimationFrame). */
export const GRACE_MS = 2500;

/**
 * Card id -> scene file, by deck. A card id that is not listed has no scene yet: sceneFor() answers null and the page plays the card
 * exactly as before. To add a scene: drop `<id>.js` into assets/animations/card_play/scenes/ (Game cards) or
 * assets/animations/card_play/displeased/scenes/ (Rome Is Displeased) and add the id here — tests/anim.test.js checks the files exist.
 */
export const SCENES = {
  game: ['bandits_on_the_road', 'battlefield_imperator', 'bribe_the_ally', 'busy_little_bee', 'coin_master_selling', 'coin_master_unused', 'elephant_panic', 'elephants', 'forced_march', 'garrison_requirement', 'horn_of_titus_pullus', 'kill_revolt_leader', 'moral_boost', 'revolt', 'sneak_attack_sea', 'spy_in_the_tent', 'treason'],
  displeased: ['confiscates_gold', 'recalled_to_rome', 'removed_from_province', 'steals_troops', 'taxes_you'],
};
/**
 * v32.20 (CDER-13): Assassin! and Prestige! have no card-art scene; they keep their original effect from the same kit
 * (ImperatorCards, the "old effect" demo_v2 plays). Loaded on first use, behind the same option.
 */
export const EFFECTS = { game: { assassin: 'Assassin!', prestige: 'Prestige!' } };
export const EFFECT_FILES = ['card_play/imperator-cards.js', 'card_play/imperator-cards-game.js'];
export const EFFECT_CSS = 'card_play/imperator-cards.css';
/** The original effect for a card with no scene, or null. */
export function effectFor(deck, id) { const b = EFFECTS[deck]?.[id]; return b ? { deck, id, effect: id, banner: b } : null; }
/** The alternate battle screen plays at slow, normal and fast (v32.21: Vidi 2026-12-01 10:36 PM MT, "play it on Fast too"); only "instant" (0.05)
 *  keeps the classic popup. Same threshold as the card scenes (MIN_SPEED), so both agree on what "instant" means. */
export const BATTLE_MIN_SPEED = MIN_SPEED;
const DIRS = { game: 'card_play/scenes/', displeased: 'card_play/displeased/scenes/' };

/** The scene for a card, or null when it has none (an unknown deck or id is simply "no scene"). */
export function sceneFor(deck, id, root = ANIM_ROOT) {
  const list = SCENES[deck]; if (!list || !list.includes(id)) return null;
  return { deck, id, file: `${root}${DIRS[deck]}${id}.js`, global: deck === 'game' ? 'CardScenes' : 'RIDScenes' };
}

/** Senate Decree (16.n): the scroll plays when the decree is rolled, the burn when Carthage is destroyed. */
export const DECREE_VARIANTS = { rolled: 'scroll', destroyed: 'burn' };

// ---- the preference (default Yes; saved in this browser) ----
export function animationsOn(storage = (() => { try { return localStorage; } catch { return null; } })()) {
  try { return storage?.getItem(ANIM_KEY) !== 'off'; } catch { return true; }
}
export function setAnimationsOn(on, storage = (() => { try { return localStorage; } catch { return null; } })()) {
  try { storage?.setItem(ANIM_KEY, on ? 'on' : 'off'); } catch { /* private mode: the choice lasts for this page only */ }
  return !!on;
}

/**
 * The animator. `enabled()` = the Use animations option, `soundOn()` = the game's own sound switch, `speed()` = the game speed
 * multiplier (1 normal, 0.05 instant), `hidden()` = a host page in a background tab. All four are read at call time.
 */
export function createAnimator({ doc = document, root = ANIM_ROOT, enabled = () => true, soundOn = () => true, speed = () => 1, hidden = () => false } = {}) {
  const win = doc.defaultView ?? (typeof window !== 'undefined' ? window : {});
  const loaded = new Map();
  let current = null;       // the overlay on screen: { finish }
  const audios = new Set(); // media elements started while a scene is on screen, paused when it ends or is skipped
  let tracking = false;

  // Scenes make their own <audio>; remember what starts while an overlay is up so a skip also cuts the sound.
  try {
    const proto = win.HTMLMediaElement?.prototype;
    if (proto && !proto.__imperatorAnimPatched) {
      const orig = proto.play;
      proto.play = function () { try { if (tracking) audios.add(this); } catch { /* */ } return orig.apply(this, arguments); };
      Object.defineProperty(proto, '__imperatorAnimPatched', { value: true });
    }
  } catch { /* no media support: nothing to track */ }

  const canPlay = () => { try { return !!enabled() && !hidden() && !doc.hidden && Number(speed()) >= MIN_SPEED; } catch { return false; } };

  function loadScript(url) {
    if (!loaded.has(url)) loaded.set(url, new Promise(res => {
      try {
        const s = doc.createElement('script'); s.src = url; s.async = true;
        s.onload = () => res(true); s.onerror = () => { loaded.delete(url); res(false); };
        doc.head.appendChild(s);
      } catch { res(false); }
    }));
    return loaded.get(url);
  }

  function stopAudio() { for (const a of audios) { try { a.pause(); } catch { /* */ } } audios.clear(); }

  /** One overlay at a time. `build(stage, done)` starts the scene and returns a promise (or nothing); `stop()` is called on skip. */
  function overlay({ maxMs, full = false, label, build, stop }) {
    return new Promise(resolve => {
      if (current) current.finish();
      let over = false, timer = 0;
      const ov = doc.createElement('div'); ov.className = 'animov' + (full ? ' full' : ''); ov.setAttribute('role', 'presentation');
      ov.dataset.anim = label || '';
      const stage = doc.createElement('div'); stage.className = 'animstage';
      const hint = doc.createElement('div'); hint.className = 'animhint'; hint.textContent = 'Click to skip';
      ov.append(stage, hint); doc.body.appendChild(ov);
      requestAnimationFrame(() => ov.classList.add('on'));
      const finish = () => {
        if (over) return; over = true; clearTimeout(timer); tracking = false;
        doc.removeEventListener('keydown', onKey, true); ov.removeEventListener('click', finish);
        try { stop?.(stage); } catch { /* */ }
        stopAudio(); ov.remove(); if (current && current.finish === finish) current = null;
        resolve(true);
      };
      const onKey = e => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') finish(); };
      ov.addEventListener('click', finish); doc.addEventListener('keydown', onKey, true);
      current = { finish };
      timer = setTimeout(finish, maxMs);
      tracking = true;
      try { Promise.resolve(build(stage)).then(finish, finish); } catch { finish(); }
    });
  }

  const loadedCss = new Set();
  function loadCss(url) {
    if (loadedCss.has(url)) return;
    loadedCss.add(url);
    try { const l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = url; doc.head.appendChild(l); } catch { /* the effect still plays, unstyled */ }
  }

  /** Assassin! / Prestige!: the original effect (ImperatorCards.play), same overlay, skip and sound rules as a scene. */
  async function cardEffect(ef, face) {
    loadCss(root + EFFECT_CSS);
    for (const f of EFFECT_FILES) if (!(await loadScript(root + f))) return false;
    const IC = win.ImperatorCards; if (!IC?.prepare) return false;
    if (!canPlay()) return false;
    let session = null;
    return overlay({
      label: `effect:${ef.id}`, maxMs: 3400 + GRACE_MS,
      build: async stage => {
        IC.setMuted(!soundOn()); if (soundOn()) { try { IC.unlock?.(); } catch { /* */ } }
        session = IC.prepare(stage, { face, effect: ef.effect, banner: ef.banner, sound: soundOn() });
        await session.ready; return session.play();
      },
      stop: () => { try { session?.destroy(); } catch { /* */ } },
    });
  }

  /** A Game or Rome Is Displeased card was played (or resolved). Resolves true when a scene ran, false when nothing played.
   * `extra` (v32.40) is passed through to the scene's play opts — scenes that need more than the face use it
   * (Treason! passes { leaderName } for its subtitle). */
  async function card(deck, id, face, extra) {
    try {
      if (!canPlay()) return false;
      const sc = sceneFor(deck, id, root);
      if (!sc) { const ef = effectFor(deck, id); return ef ? await cardEffect(ef, face) : false; }
      if (!(await loadScript(sc.file))) return false;
      const scene = win[sc.global]?.[id]; if (!scene || typeof scene.play !== 'function') return false;
      if (!canPlay()) return false;
      return await overlay({
        label: `${deck}:${id}`, maxMs: (Number(scene.duration) || 4000) + GRACE_MS,
        build: stage => scene.play(stage, { face, muted: !soundOn(), ...(extra || {}) }),
        stop: stage => { try { win[sc.global]?.[id]?.destroy?.(stage); stage.__cardScene?.destroy?.(); } catch { /* */ } },
      });
    } catch { return false; }
  }

  /** Carthage Must Be Destroyed! (16.n): variant 'scroll' (rolled; `roll` is the 2 or 9) or 'burn' (Carthage destroyed). */
  async function decree(variant, roll) {
    try {
      if (!canPlay()) return false;
      if (!(await loadScript(`${root}decree/decree.js`))) return false;
      const D = win.ImperatorDecree; if (!D?.play) return false;
      if (!canPlay()) return false;
      D.setMuted(!soundOn());
      return await overlay({
        label: `decree:${variant}`, maxMs: 3600 + GRACE_MS,
        build: stage => D.play(stage, { variant, roll: roll === 2 || roll === 9 ? roll : undefined, duration: 3200 }),
        stop: stage => { try { D.stop(stage); } catch { /* */ } },
      });
    } catch { return false; }
  }

  /** The victory animation, on top of the victory screen; it fades out by itself and leaves the screen. Never awaited by the page. */
  async function victory({ player, color } = {}) {
    try {
      if (!canPlay()) return false;
      if (!(await loadScript(`${root}victory/imperator-victory.js`))) return false;
      const V = win.ImperatorVictory; if (!V?.playGameWin) return false;
      if (!canPlay()) return false;
      V.setMuted(!soundOn());
      return await overlay({
        label: 'victory', full: true, maxMs: 9000,
        build: stage => V.playGameWin(stage, { player, color }),
        stop: stage => { try { V.stop(stage); } catch { /* */ } },
      });
    } catch { return false; }
  }

  return { canPlay, card, decree, victory, skip: () => { if (current) current.finish(); }, isPlaying: () => !!current };
}
