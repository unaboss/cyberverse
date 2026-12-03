// Mentor portraits for the guide card: a 32 x 32 head-and-shoulders in the
// pixel style, with frames for blinking and talking. Ayanda (the founder)
// has her own look; anyone else gets one made from their name.

import { PAL, rect, px, makeCanvas, outline, rng } from './art.js';

export const PORTRAIT = 32;

const LOOKS = {
  ayanda: { skin: ['#5e3a28', '#7c4e34', '#9a6544'], hair: ['#120e0c', '#2a201b'], bun: true, top: ['#b07a1e', '#d9a03a', '#f0c060'], under: '#f4f6fb', ear: '#ffd447' },
};

function lookFor(name) {
  const first = (name ?? '').split(/\s+/)[0].toLowerCase();
  if (LOOKS[first]) return LOOKS[first];
  let seed = 7;
  for (const ch of name ?? '') seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const r = rng(seed);
  const pick = (list) => list[Math.floor(r() * list.length)];
  return {
    skin: pick([['#5e3a28', '#7c4e34', '#9a6544'], ['#8a5a3c', '#a8734f', '#c68a5e'], ['#b8875e', '#d8a77a', '#ecc49a']]),
    hair: pick([['#120e0c', '#2a201b'], ['#3a2418', '#5a3a26'], ['#6b4a2a', '#8a6a3a']]),
    bun: r() > 0.6,
    top: pick([['#1d3a5a', '#2c5d8a', '#4a8ac0'], ['#2f5a3a', '#3f7a4a', '#5aa06a'], ['#4a2a5a', '#6a3a7a', '#8a5aa0']]),
    under: '#f4f6fb',
    ear: r() > 0.5 ? '#ffd447' : null,
  };
}

const cache = new Map();

/**
 * One frame of a mentor's portrait.
 * mouth: 0 shut, 1 a little open, 2 open; blink: eyes shut.
 */
export function portrait(name, { mouth = 0, blink = false } = {}) {
  const key = `${name}|${mouth}|${blink}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const L = lookFor(name);
  const { c, g } = makeCanvas(PORTRAIT, PORTRAIT);
  const [s0, s1, s2] = L.skin;
  const [h0, h1] = L.hair;
  // Shoulders and jacket.
  rect(g, 4, 25, 24, 7, L.top[1]);
  rect(g, 5, 24, 22, 2, L.top[1]);
  rect(g, 4, 25, 2, 7, L.top[0]);
  rect(g, 26, 25, 2, 7, L.top[0]);
  rect(g, 6, 24, 20, 1, L.top[2]);
  // An open collar.
  rect(g, 13, 24, 6, 8, L.under);
  rect(g, 12, 25, 2, 4, L.top[2]);
  rect(g, 18, 25, 2, 4, L.top[2]);
  px(g, 15, 30, L.top[0]);
  // Neck.
  rect(g, 13, 21, 6, 4, s0);
  rect(g, 14, 21, 4, 2, s1);
  // Hair behind.
  rect(g, 8, 6, 16, 12, h0);
  if (L.bun) {
    rect(g, 12, 0, 8, 5, h0);
    rect(g, 13, 1, 3, 2, h1);
  }
  // Face.
  rect(g, 10, 8, 12, 13, s1);
  rect(g, 11, 21, 10, 1, s0);
  rect(g, 9, 11, 1, 6, s1);
  rect(g, 22, 11, 1, 6, s1);
  rect(g, 20, 9, 2, 11, s0); // the shaded side
  rect(g, 11, 9, 2, 4, s2);
  // Ears and earrings.
  rect(g, 8, 13, 2, 3, s0);
  rect(g, 22, 13, 2, 3, s0);
  if (L.ear) {
    px(g, 8, 17, L.ear);
    px(g, 23, 17, L.ear);
    px(g, 8, 18, L.ear);
    px(g, 23, 18, L.ear);
  }
  // Hairline.
  rect(g, 10, 6, 12, 3, h0);
  rect(g, 10, 9, 3, 1, h0);
  rect(g, 19, 9, 3, 1, h0);
  rect(g, 12, 6, 6, 1, h1);
  // Brows.
  rect(g, 11, 11, 3, 1, h0);
  rect(g, 18, 11, 3, 1, h0);
  // Eyes.
  if (blink) {
    rect(g, 12, 14, 2, 1, PAL.ink);
    rect(g, 18, 14, 2, 1, PAL.ink);
  } else {
    rect(g, 12, 13, 2, 2, PAL.ink);
    rect(g, 18, 13, 2, 2, PAL.ink);
    px(g, 12, 13, '#f4f6fb');
    px(g, 18, 13, '#f4f6fb');
  }
  // Nose and cheeks.
  rect(g, 15, 15, 2, 2, s0);
  px(g, 11, 17, PAL.blush);
  px(g, 20, 17, PAL.blush);
  // Mouth.
  if (mouth === 0) {
    rect(g, 14, 18, 4, 1, PAL.mouth);
    px(g, 13, 17, PAL.mouth);
    px(g, 18, 17, PAL.mouth);
  } else if (mouth === 1) {
    rect(g, 14, 18, 4, 2, PAL.mouth);
    rect(g, 15, 19, 2, 1, PAL.tongue);
  } else {
    rect(g, 14, 18, 4, 3, PAL.mouth);
    rect(g, 14, 18, 4, 1, '#f4f6fb');
    rect(g, 15, 20, 2, 1, PAL.tongue);
  }
  outline(c);
  cache.set(key, c);
  return c;
}

/**
 * A live portrait on a canvas: it blinks now and then, and moves its mouth
 * while `talking` is true. Returns { canvas, talk(on), stop() }.
 */
export function livePortrait(name) {
  const canvas = document.createElement('canvas');
  canvas.width = PORTRAIT;
  canvas.height = PORTRAIT;
  canvas.className = 'px-portrait';
  const g = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  let talking = false;
  let raf = 0;
  let last = '';
  const draw = () => {
    raf = requestAnimationFrame(draw);
    if (!canvas.isConnected) return;
    const t = performance.now() / 1000;
    const blink = t % 4.2 < 0.13;
    const mouth = talking ? [0, 1, 2, 1][Math.floor(t * 12) % 4] : 0;
    const key = `${blink}|${mouth}`;
    if (key === last) return;
    last = key;
    g.clearRect(0, 0, PORTRAIT, PORTRAIT);
    g.drawImage(portrait(name, { mouth, blink }), 0, 0);
  };
  draw();
  return {
    canvas,
    talk(on) {
      talking = on;
    },
    stop() {
      cancelAnimationFrame(raf);
    },
  };
}
