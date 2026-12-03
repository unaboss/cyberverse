// The new hire at town size: about 22 pixels tall, for scenes where he
// stands next to buildings. Same look as the close-up (ui/pixel/hire.js):
// black hair, white shirt, blue lanyard, navy trousers, his laptop box.

import { PAL, px, rect, sprite, makeCanvas, outline } from './art.js';

const K = {
  H: PAL.hair0, h: PAL.hair1, s: PAL.skin1, 2: PAL.skin0, S: PAL.skin2,
  w: PAL.shirt1, W: PAL.shirt0, b: PAL.lanyard, y: PAL.badge,
  p: PAL.pants1, P: PAL.pants0, k: PAL.shoe0,
  X: PAL.box2, x: PAL.box1, o: PAL.box0, T: PAL.tape,
};

const HEAD = sprite(
  [
    '..HHHHHH..',
    '.HHHhHHHH.',
    'HHHhHHHHHH',
    'HHssssssHH',
    'HSssssss22',
    'sSssssss22',
    'ssssssss22',
    '.ssssss22.',
    '..222222..',
  ],
  K,
);

const BODY = {
  box: sprite(
    [
      '.wwwbbwww.',
      'sXXXXTXXXs',
      'WxxxxTxxxW',
      '.xxxxTxxo.',
      '.ooooooooo',
      '.PPPPPPPP.',
    ],
    K,
  ),
  free: sprite(
    [
      '.wwwbbwww.',
      'wwwwbbwwWW',
      'wwwwyywwWW',
      'swwwwwwwWs',
      '.wwwwwwwW.',
      '.PPPPPPPP.',
    ],
    K,
  ),
};

const LEGS = {
  stand: sprite(['..ppp.ppP.', '..ppp.ppP.', '..ppP.ppP.', '..ppP.ppP.', '.kkkk.kkkk'], K),
  a: sprite(['..ppp.ppP.', '..ppP.ppP.', '..ppP.ppP.', '.kkkk.ppP.', '......kkkk'], K),
  b: sprite(['..ppp.ppP.', '..ppp.ppP.', '..ppp.ppP.', '..ppp.kkkk', '.kkkk.....'], K),
};

export const MINI = { w: 14, h: 24, feetX: 7, feetY: 22 };

/**
 * One frame of him at town size.
 * pose: { legs: 'stand' | 'a' | 'b', box: bool, look: { x: -1..1, y: -1..1 }, face: 'smile' | 'o' | 'blink', bob: 0 | 1 }
 * Draw the result with its feet at (x - MINI.feetX, y - MINI.feetY).
 */
export function drawMini(pose = {}) {
  const { c, g } = makeCanvas(MINI.w, MINI.h);
  const bob = pose.bob ? 1 : 0;
  const ox = 2;
  const legs = LEGS[pose.legs || 'stand'];
  g.drawImage(legs, ox, 17);
  g.drawImage(pose.box === false ? BODY.free : BODY.box, ox, 11 + bob);
  g.drawImage(HEAD, ox, 2 + bob);
  // Eyes, mouth.
  const lx = Math.round(Math.max(-1, Math.min(1, pose.look?.x || 0)));
  const up = (pose.look?.y || 0) > 0.3 ? 1 : 0;
  const ey = 2 + bob + 5 - up;
  if (pose.face === 'blink') {
    rect(g, ox + 2 + lx, ey + 1, 2, 1, PAL.ink);
    rect(g, ox + 6 + lx, ey + 1, 2, 1, PAL.ink);
  } else {
    rect(g, ox + 2 + lx, ey, 1, 2, PAL.ink);
    rect(g, ox + 6 + lx, ey, 1, 2, PAL.ink);
  }
  const my = 2 + bob + 7;
  if (pose.face === 'o') {
    rect(g, ox + 4 + lx, my, 2, 1, PAL.mouth);
  } else {
    px(g, ox + 4 + lx, my, PAL.ink);
    px(g, ox + 5 + lx, my, PAL.ink);
  }
  outline(c);
  return c;
}
