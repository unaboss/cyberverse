// The opening scene, in pixel art: day one at DataQuant. A new hire hops in
// through the door, waves, somebody throws him his laptop, and the moment he
// catches it the office alarm goes off and a Critical card says "Start
// hacking". About five seconds; Esc, "Skip" or the card's button moves on.
//
// The scene is a 320 x 180 pixel canvas scaled up by a whole number
// (ui/pixel/). Everything moves on a 12-frames-a-second beat, like a
// hand-animated sprite, while the camera-free room stays still. With reduced
// motion it opens on the last frame.

import { alertSound, sfx, unlockSound } from './sound.js';
import { PixelScreen } from './pixel/screen.js';
import { PAL, rect, px, dither, text, loadFonts } from './pixel/art.js';
import { Office, FLOOR_Y } from './pixel/office.js';
import { drawHire, boxSprite, HIRE_FEET } from './pixel/hire.js';

const FPS = 12;
// The beats, in seconds from the start.
const T = {
  hop: 0.35, // three hops in through the door
  land: 1.95,
  hi: 2.0, // waves: "First day! Hi, team!"
  lookRight: 2.75,
  shout: 2.95, // from off-screen: "Catch! Your laptop!"
  throw: 3.15,
  catch: 3.6,
  alarm: 4.15,
  card: 4.45,
  done: 5.2,
};
const START_X = 14; // in the doorway
const STAND_X = 150;
const HOPS = 3;

/** Where he is and what he's doing at time t. */
function frameAt(t) {
  const beat = Math.floor(t * FPS) / FPS; // the sprite's own frame time
  const f = {
    x: STAND_X,
    lift: 0,
    shadow: 1,
    show: t >= T.hop - 0.05,
    pose: { crouch: 0, armL: { s: 8, e: 4 }, armR: { s: 8, e: 4 }, look: { x: 0, y: 0 }, face: 'smile' },
    box: null,
    bubbles: [],
    burst: 0,
    alarm: t >= T.alarm ? t - T.alarm : null,
  };
  const p = f.pose;

  if (t < T.land) {
    // Hopping in: crouch, spring up with arms in the air, land.
    const hopLen = (T.land - T.hop) / HOPS;
    const u = Math.max(0, beat - T.hop);
    const i = Math.min(HOPS - 1, Math.floor(u / hopLen));
    const v = (u - i * hopLen) / hopLen;
    const from = START_X + ((STAND_X - START_X) * i) / HOPS;
    const to = START_X + ((STAND_X - START_X) * (i + 1)) / HOPS;
    p.face = 'grin';
    if (t < T.hop) {
      f.x = START_X;
    } else if (v < 0.18) {
      f.x = from;
      p.crouch = 3;
      p.armL = { s: 30, e: -10 };
      p.armR = { s: 30, e: -10 };
    } else if (v < 0.86) {
      const a = (v - 0.18) / 0.68;
      f.x = from + (to - from) * a;
      f.lift = Math.round(Math.sin(Math.PI * a) * 18);
      f.shadow = 1 - f.lift / 30;
      p.air = true;
      p.armL = { s: 150, e: 15 };
      p.armR = { s: 150, e: 15 };
    } else {
      f.x = to;
      p.crouch = 2;
      p.armL = { s: 45, e: 10 };
      p.armR = { s: 45, e: 10 };
    }
    return f;
  }

  // Standing at his spot from here on.
  if (t < T.land + 0.1) p.crouch = 1;
  if (t < T.shout) {
    // Waving hello.
    p.face = 'grin';
    const swing = Math.floor(beat * FPS) % 4;
    p.armR = { s: 150, e: [-25, 0, 25, 0][swing] };
    if (t >= T.lookRight) p.look = { x: 1, y: 0 };
    f.bubbles.push({ text: 'FIRST DAY! HI, TEAM!', x: STAND_X + 2, y: FLOOR_Y - 66, t: t - T.hi, tail: 'down' });
    return f;
  }

  p.look = { x: 1, y: 0 };
  if (t < T.catch) {
    // Somebody off to the right throws his laptop.
    f.bubbles.push({ text: 'CATCH! YOUR LAPTOP!', x: 'right', y: 14, t: t - T.shout, tail: 'right', loud: true });
    if (t >= T.throw) {
      p.face = 'o';
      p.armL = { s: 70, e: 30 };
      p.armR = { s: 70, e: 30 };
      const a = Math.min(1, (beat - T.throw) / (T.catch - T.throw));
      const sx = 340;
      const sy = 70;
      const ex = STAND_X;
      const ey = FLOOR_Y - 36;
      f.box = {
        x: Math.round(sx + (ex - sx) * a),
        y: Math.round(sy + (ey - sy) * a - Math.sin(Math.PI * a) * 26),
        turn: Math.floor(a * 7) % 4,
      };
    }
    return f;
  }

  // Caught it! A stagger back, a little burst, then he's holding it.
  const since = t - T.catch;
  p.hold = true;
  f.x = STAND_X + (since < 0.08 ? -3 : since < 0.17 ? -2 : since < 0.25 ? -1 : 0);
  p.crouch = since < 0.12 ? 2 : since < 0.2 ? 1 : 0;
  f.burst = since < 0.3 ? since : 0;
  p.face = since < 0.5 ? 'grin' : 'smile';
  p.look = { x: 0, y: 1 };

  if (f.alarm !== null) {
    // The alarm: he looks at the red screens, then up at the card, worried.
    p.face = f.alarm < 0.3 ? 'o' : 'worry';
    p.look = f.alarm < 0.3 ? { x: 1, y: 0 } : { x: -1, y: -1 };
    p.sweat = f.alarm > 0.6;
    p.sweatY = Math.floor((f.alarm * 3) % 3);
    p.lean = f.alarm < 0.12 ? -1 : 0;
    // Breathing: a pixel up and down.
    if (f.alarm > 1 && Math.floor(t * 1.6) % 2) p.crouch = 1;
    // Blinks now and then.
    if (f.alarm > 1.5 && t % 3.1 < 0.12) p.face = 'blink';
  }
  return f;
}

/** A speech bubble with pixel text; tail 'down' points at him, 'right' off-screen. */
function bubble(g, W, ox, oy, b) {
  if (b.t < 0) return;
  const label = text(b.text, PAL.ink);
  const w = label.width + 10;
  const h = label.height + 8;
  let x = b.x === 'right' ? W - w - 6 : ox + b.x - Math.floor(w / 2);
  let y = oy + b.y;
  // Pops in over two frames.
  if (b.t < 1 / FPS) {
    x += 3;
    y += 3;
  }
  const bg = b.loud ? PAL.sun : PAL.white;
  rect(g, x + 1, y, w - 2, h, PAL.ink);
  rect(g, x, y + 1, w, h - 2, PAL.ink);
  rect(g, x + 2, y + 1, w - 4, h - 2, bg);
  rect(g, x + 1, y + 2, w - 2, h - 4, bg);
  rect(g, x + 2, y + h - 2, w - 4, 1, b.loud ? '#d9b23a' : PAL.paper);
  if (b.tail === 'down') {
    const tx = ox + b.x - 3;
    for (let i = 0; i < 4; i++) {
      rect(g, tx + i - 1, y + h - 1 + i, 1, 1, PAL.ink);
      rect(g, tx + i, y + h - 1 + i, 4 - i, 1, bg);
      rect(g, tx + 4, y + h - 1 + i, 1, 1, i ? PAL.ink : bg);
    }
  } else {
    for (let i = 0; i < 4; i++) {
      rect(g, x + w - 1 + i, y + h - 6 + i, 1, 4 - i, bg);
      px(g, x + w - 1 + i, y + h - 7 + i, PAL.ink);
      px(g, x + w - 1 + i, y + h - 2, PAL.ink);
    }
  }
  g.drawImage(label, x + 5, y + 4);
  // A shake on loud lines.
  if (b.loud && b.t < 0.3) {
    for (let i = 0; i < 3; i++) rect(g, x - 5 - i * 3, y + 2 + i * 4, 3, 1, PAL.sun);
  }
}

/** A phone or tablet: no mouse to hover with, a finger to point. */
export const onTouch = () => window.matchMedia('(hover: none) and (pointer: coarse)').matches;

/**
 * On a phone, go full screen and hold the screen sideways, where the browser
 * allows it (Android; an iPhone keeps its bars and shows "turn your phone"
 * instead). A computer is left as it is: full screen is the player's choice.
 */
export function phoneLandscape() {
  if (!onTouch()) return;
  const el = document.documentElement;
  const lock = () => screen.orientation?.lock?.('landscape').catch(() => {});
  if (document.fullscreenElement || !el.requestFullscreen) {
    lock();
    return;
  }
  el.requestFullscreen({ navigationUI: 'hide' }).then(lock, () => {});
}

/** Go full screen (browsers only allow it straight after a click or key). */
export function goFullScreen() {
  const el = document.documentElement;
  if (document.fullscreenElement || !el.requestFullscreen) return;
  el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}

/**
 * The title card before the intro: one click (or key) wakes the sound, then
 * the intro plays. Full screen is the player's choice (the button top right).
 */
export function startGate({ onDone } = {}) {
  void loadFonts();
  const gate = document.createElement('div');
  gate.className = 'gate px-ui';
  gate.setAttribute('role', 'dialog');
  gate.setAttribute('aria-label', 'Cyberverse');
  gate.innerHTML = `
    <div class="gate-brand"><span class="px-diamond" aria-hidden="true"></span>CYBERVERSE</div>
    <p class="gate-sub">Day one at DataQuant</p>
    <button type="button" class="gate-go">Click to start</button>
    <p class="gate-hint">Sound on · Esc skips the intro</p>`;
  const go = (event) => {
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    document.removeEventListener('keydown', go, true);
    phoneLandscape();
    unlockSound();
    gate.classList.add('leaving');
    setTimeout(() => gate.remove(), 350);
    playIntro({ onDone });
  };
  gate.addEventListener('click', go);
  document.addEventListener('keydown', go, true);
  document.body.append(gate);
  gate.querySelector('.gate-go').focus({ preventScroll: true });
}

export function playIntro({ onDone } = {}) {
  document.getElementById('intro')?.dispatchEvent(new Event('intro:gone'));
  document.getElementById('intro')?.remove();

  const root = document.createElement('div');
  root.id = 'intro';
  root.className = 'intro px-ui';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Day one at DataQuant');
  root.innerHTML = `
    <p class="px-sr">A new employee with a NEW badge hops into the office. Someone throws him a boxed laptop, he catches it, and a critical alert goes off.</p>
    <div class="iv-top">
      <div class="iv-clock"><span class="iv-dot"></span>MON 08:02 · DATAQUANT HQ · DAY ONE</div>
      <button type="button" class="px-btn iv-skip">Skip intro</button>
    </div>
    <div class="iv-alert" role="alert" aria-live="assertive" hidden>
      <div class="iv-alert-head"><span class="iv-sev">Critical</span><span class="iv-time">08:03:17</span></div>
      <h2>Start hacking</h2>
      <div class="iv-actions">
        <button type="button" class="px-btn iv-replay">Watch again</button>
        <button type="button" class="px-btn px-btn-red iv-go">Let's go</button>
      </div>
    </div>`;

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) root.classList.add('still');
  document.body.append(root);

  // Frame him and the desk on a tall screen.
  const screen = new PixelScreen(root, { minW: 200, focusX: 196 });
  const office = new Office();
  const box = boxSprite();
  const card = /** @type {HTMLElement} */ (root.querySelector('.iv-alert'));

  let closed = false;
  let raf = 0;
  let t0 = 0;
  const fired = new Set();
  const once = (key, fn) => {
    if (!fired.has(key)) {
      fired.add(key);
      fn();
    }
  };

  const render = (t) => {
    const { ctx: g, W, H, ox, oy } = screen;
    const f = frameAt(t);
    office.draw(g, ox, oy, W, H, t, f.alarm);

    if (f.show) {
      // His shadow, then him.
      const sw = Math.max(6, Math.round(16 * f.shadow));
      dither(g, ox + f.x - sw / 2, oy + FLOOR_Y - 1, sw, 3, 'rgba(0,0,0,0.6)');
      rect(g, ox + f.x - sw / 2 + 2, oy + FLOOR_Y, sw - 4, 1, 'rgba(0,0,0,0.35)');
      const sprite = drawHire(f.pose);
      g.drawImage(sprite, ox + Math.round(f.x) - HIRE_FEET.x, oy + FLOOR_Y - f.lift - HIRE_FEET.y + 1);
    }

    if (f.box) {
      g.save();
      g.translate(ox + f.box.x, oy + f.box.y);
      g.rotate((f.box.turn * Math.PI) / 2);
      g.drawImage(box, -Math.floor(box.width / 2), -Math.floor(box.height / 2));
      g.restore();
      // Speed lines behind it.
      for (let i = 1; i < 4; i++) rect(g, ox + f.box.x + 8 + i * 5, oy + f.box.y - 4 + i * 2, 3, 1, PAL.white);
    }

    if (f.burst) {
      const k = f.burst < 0.15 ? 0 : 1;
      const cx = ox + f.x;
      const cy = oy + FLOOR_Y - 34;
      const rays = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [-1, 0], [1, 0]];
      for (const [dx, dy] of rays) {
        const d0 = 11 + k * 4;
        rect(g, cx + dx * d0, cy + dy * d0, 2, 2, PAL.sun);
        rect(g, cx + dx * (d0 + 3), cy + dy * (d0 + 3), 1, 1, PAL.white);
      }
    }

    for (const b of f.bubbles) bubble(g, W, ox, oy, b);
    office.wash(g, W, H, f.alarm);

    // Sounds and the card, each once, on their beat.
    if (!still) {
      for (let i = 0; i < HOPS; i++) {
        const at = T.hop + ((T.land - T.hop) / HOPS) * i;
        if (t >= at + 0.06) once(`hop${i}`, () => sfx('hop'));
        if (t >= at + ((T.land - T.hop) / HOPS) * 0.86) once(`land${i}`, () => sfx('land'));
      }
      if (t >= T.hi) once('hi', () => sfx('talk'));
      if (t >= T.throw) once('throw', () => sfx('throw'));
      if (t >= T.catch) once('catch', () => sfx('catch'));
      if (t >= T.alarm) once('alarm', () => alertSound('high'));
    }
    if (t >= T.alarm) root.classList.add('iv-alarm');
    if (t >= T.card) once('card', () => {
      card.hidden = false;
      root.classList.add('carded');
    });
  };

  // ?introAt=3.4 holds the scene on one moment, for tuning the art.
  const held = Number(new URLSearchParams(location.search).get('introAt')) || 0;
  const tick = (now) => {
    if (closed) return;
    if (!t0) t0 = now;
    render(held || (now - t0) / 1000);
    raf = requestAnimationFrame(tick);
  };

  const start = () => {
    if (closed) return;
    if (still) {
      // One quiet frame at the end, then keep the room alive (steam, code) without his moves.
      t0 = performance.now() - T.done * 1000;
    }
    raf = requestAnimationFrame(tick);
  };
  // Wait for the pixel fonts (they're tiny and local) so the first text is crisp.
  void loadFonts().then(start);

  const stop = () => {
    cancelAnimationFrame(raf);
    screen.dispose();
  };
  const close = (how = 'skip') => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', keys, true);
    root.classList.add('leaving');
    const gone = () => {
      root.dispatchEvent(new Event('intro:gone'));
      root.remove();
      onDone?.(how);
    };
    if (still) gone();
    else setTimeout(gone, how === 'go' ? 260 : 420);
  };
  const keys = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close('skip');
    }
  };

  root.addEventListener('intro:gone', stop, { once: true });
  root.querySelector('.iv-skip').addEventListener('click', () => close('skip'));
  root.querySelector('.iv-go').addEventListener('click', () => {
    unlockSound();
    close('go');
  });
  root.querySelector('.iv-replay').addEventListener('click', () => {
    unlockSound();
    closed = true;
    document.removeEventListener('keydown', keys, true);
    root.dispatchEvent(new Event('intro:gone'));
    root.remove();
    playIntro({ onDone });
  });
  // A click anywhere wakes the sound, so the alarm can sound on a replay.
  root.addEventListener('pointerdown', () => unlockSound(), { once: true });
  document.addEventListener('keydown', keys, true);
  root.querySelector('.iv-skip').focus({ preventScroll: true });
  return close;
}

// For tests and tuning: the timeline without a page.
export const _frameAt = frameAt;
export const _beats = T;
