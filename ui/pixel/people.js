// People on the pavement: small side-on walkers in different clothes, two
// frames of walk each, outlined like everything else.

import { PAL, sprite, makeCanvas, outline, rng } from './art.js';

const TOP = ['...HHH..', '..HHHH..', '..Hsse..', '..ssss..', '...ss...', '..SSSS..', '..SSSS..', '..SSsS..', '..SSSS..'];
const LEGS = [
  ['..PPPP..', '..P..P..', '.P....P.', '.k....kk'],
  ['..PPPP..', '...PP...', '...PP...', '...kkk..'],
];
const HAIR = ['#120e0c', '#3a2418', '#6b4a2a', '#c9b48a', '#2a201b'];
const SKIN = ['#7c4e34', '#5e3a28', '#a8734f', '#c68a5e', '#e0b48a'];
const SHIRT = ['#d9e0ec', '#e0484e', '#2f7dff', '#3ccf86', '#ffd447', '#8a5ae0', '#ff8a4a', '#5c6683'];
const PANTS = ['#22305a', '#1a1a20', '#4a3a2a', '#5c6683', '#2a4a3a'];

/** A walker: { frames, speed (pixels a second, + right / - left), lane (feet y), x0 } */
export function makeWalker(seed) {
  const r = rng(seed * 101 + 7);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const keys = { H: pick(HAIR), s: pick(SKIN), e: PAL.ink, S: pick(SHIRT), P: pick(PANTS), k: PAL.shoe0 };
  const bag = r() > 0.6;
  const frames = LEGS.map((legs) => {
    const raw = sprite([...TOP, ...legs], keys);
    const { c, g } = makeCanvas(raw.width + 2, raw.height + 2);
    g.drawImage(raw, 1, 1);
    if (bag) {
      g.fillStyle = r() > 0.5 ? '#4a3424' : '#262a38';
      g.fillRect(6, 8, 2, 3);
    }
    outline(c);
    return c;
  });
  const dir = r() > 0.5 ? 1 : -1;
  return { frames, speed: dir * (7 + r() * 7), lane: 0, x0: r() * 400, phase: r() };
}

/** Draw a walker at feet (x, y), facing the way it walks. */
export function drawWalker(g, wk, x, y, clock) {
  const f = wk.frames[Math.floor((clock + wk.phase) * 5) % 2];
  const fx = Math.round(x - f.width / 2);
  const fy = Math.round(y - f.height + 1);
  if (wk.speed >= 0) {
    g.drawImage(f, fx, fy);
  } else {
    g.save();
    g.translate(fx + f.width, fy);
    g.scale(-1, 1);
    g.drawImage(f, 0, 0);
    g.restore();
  }
}
