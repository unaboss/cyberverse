// The new hire, in pixel art. He is built from parts (head, shirt, arms,
// legs) drawn straight onto a small buffer for each pose, then given a
// one-pixel ink outline, so every frame is clean pixel art. About 46 pixels
// tall, facing the viewer.

import { PAL, rect, px, thick, makeCanvas, outline, sprite } from './art.js';

// Buffer size and where his feet go in it.
const BW = 48;
const BH = 64;
const FX = 24;
const FY = 60;

const HEAD = sprite(
  [
    '....HHHHHH....',
    '..HHHhHHHHHH..',
    '.HHHhHHHHHhHH.',
    '.HHHHHHHHHHHH.',
    'HHHHhhHHHHHHHH',
    'HHsssssssssHHH',
    'Hssssssssssssh',
    'sssssssssssss2',
    'Ssssssssssss22',
    'Ssssssssssss22',
    '.sssssssssss2.',
    '.ssssssssss22.',
    '..sssssssss2..',
    '....222222....',
  ],
  { H: PAL.hair0, h: PAL.hair1, s: PAL.skin1, S: PAL.skin2, 2: PAL.skin0 },
);
const EAR = sprite(['s.', 'ss', 's.'], { s: PAL.skin0 });

const BOX = (() => {
  const rows = [
    '3333333333333',
    '2222233322222',
    '2222233322222',
    '1111133311110',
    '11WWWW3311110',
    '11WkkW3311110',
    '11WWWW3311110',
    '1111133311110',
    '1111133311110',
    '0000033300000',
  ];
  return sprite(rows, { 0: PAL.box0, 1: PAL.box1, 2: PAL.box2, 3: PAL.tape, W: PAL.white, k: PAL.lanyard });
})();

/** The boxed laptop on its own, outlined. */
export function boxSprite() {
  const { c, g } = makeCanvas(BOX.width + 2, BOX.height + 2);
  g.drawImage(BOX, 1, 1);
  outline(c);
  return c;
}

/**
 * One frame of him.
 * pose: {
 *   crouch: 0..4 pixels of bent knees, air: true when his feet are off the ground,
 *   armL, armR: { s, e } shoulder and elbow angles in degrees (0 = hanging down, 90 = out sideways, 180 = straight up),
 *   look: { x: -1..1, y: -1..1 }, face: 'smile' | 'grin' | 'o' | 'blink' | 'worry',
 *   hold: true to carry the box, sweat: true for a drop of sweat, lean: -2..2 pixels,
 * }
 * Returns a canvas; draw it with its feet at (x - 24, y - 60).
 */
export function drawHire(pose) {
  const { c, g } = makeCanvas(BW, BH);
  const crouch = Math.round(pose.crouch || 0);
  const lean = Math.round(pose.lean || 0);
  const air = !!pose.air;

  // Legs: hips come down when he crouches; knees go out.
  const hipY = FY - 18 + crouch;
  const hips = [FX - 3 + lean, FX + 2 + lean];
  const feet = air
    ? [
        [FX - 4, FY - 4],
        [FX + 3, FY - 4],
      ]
    : [
        [FX - 4 - (crouch > 1 ? 1 : 0), FY - 3],
        [FX + 3 + (crouch > 1 ? 1 : 0), FY - 3],
      ];
  const knee = (i) => {
    const [hx, fx] = [hips[i], feet[i][0]];
    const out = i === 0 ? -1 : 1;
    const bend = air ? 2 : Math.min(3, crouch);
    return [Math.round((hx + fx) / 2 + out * bend), Math.round((hipY + feet[i][1]) / 2)];
  };
  for (const i of [0, 1]) {
    const k = knee(i);
    thick(g, hips[i], hipY, k[0], k[1], 4, PAL.pants1);
    thick(g, k[0], k[1], feet[i][0], feet[i][1], 4, PAL.pants1);
    // A lighter crease down the front of each leg.
    thick(g, hips[i] + (i ? 0 : 0), hipY + 1, k[0], k[1], 1, PAL.pants2);
    thick(g, k[0], k[1], feet[i][0], feet[i][1] - 2, 1, PAL.pants2);
    // Shoes.
    const [fx, fy] = feet[i];
    const toe = i === 0 ? -1 : 0;
    rect(g, fx - 2 + toe, fy + 1, 6, 2, PAL.shoe0);
    rect(g, fx - 2 + toe, fy + 1, 6, 1, PAL.shoe1);
    px(g, fx - 2 + toe + (i ? 5 : 0), fy + 2, PAL.white);
  }

  // Shirt, tucked into a belt.
  const top = hipY - 12;
  rect(g, FX - 6 + lean, top, 12, 13, PAL.shirt1);
  rect(g, FX + 3 + lean, top + 1, 3, 12, PAL.shirt0);
  rect(g, FX - 6 + lean, top, 12, 1, PAL.shirt2);
  rect(g, FX - 6 + lean, hipY, 12, 1, PAL.pants0);
  px(g, FX - 1 + lean, hipY, PAL.metal3);
  // Collar and the lanyard down to his NEW badge.
  px(g, FX - 2 + lean, top, PAL.skin1);
  px(g, FX - 1 + lean, top, PAL.skin1);
  px(g, FX - 1 + lean, top + 1, PAL.skin0);
  px(g, FX - 3 + lean, top + 1, PAL.shirt2);
  px(g, FX + lean, top + 1, PAL.shirt2);
  thick(g, FX - 3 + lean, top + 1, FX - 2 + lean, top + 6, 1, PAL.lanyard);
  thick(g, FX + 1 + lean, top + 1, FX + lean, top + 6, 1, PAL.lanyard);
  rect(g, FX - 3 + lean, top + 6, 4, 4, PAL.badge);
  rect(g, FX - 3 + lean, top + 9, 4, 1, PAL.badgeD);
  px(g, FX - 2 + lean, top + 7, PAL.ink);
  px(g, FX - 1 + lean, top + 7, PAL.ink);

  // Head on a short neck.
  const headY = top - 14;
  const bob = 0;
  rect(g, FX - 2 + lean, top - 1, 4, 2, PAL.skin0);
  const hx = FX - 7 + lean;
  g.drawImage(EAR, hx - 1, headY + 7 + bob);
  g.save();
  g.translate(hx + 15, headY + 7 + bob);
  g.scale(-1, 1);
  g.drawImage(EAR, 0, 0);
  g.restore();
  g.drawImage(HEAD, hx, headY + bob);
  face(g, hx, headY + bob, pose);

  // Arms, drawn over the shirt.
  const shoulderY = top + 2;
  const arm = (side, a) => {
    const sx = side < 0 ? FX - 7 + lean : FX + 6 + lean;
    const r1 = (a.s * Math.PI) / 180;
    const r2 = ((a.s + a.e) * Math.PI) / 180;
    const ex = sx + side * Math.sin(r1) * 6;
    const ey = shoulderY + Math.cos(r1) * 6;
    const hxp = ex + side * Math.sin(r2) * 5;
    const hyp = ey + Math.cos(r2) * 5;
    thick(g, sx, shoulderY, ex, ey, 3, PAL.shirt1);
    thick(g, ex, ey, hxp, hyp, 3, PAL.shirt1);
    thick(g, sx + (side > 0 ? 1 : 0), shoulderY + 1, ex + (side > 0 ? 1 : 0), ey, 1, PAL.shirt0);
    rect(g, Math.round(hxp) - 1, Math.round(hyp) - 1, 3, 3, PAL.skin1);
    px(g, Math.round(hxp) + (side > 0 ? 1 : -1), Math.round(hyp) + 1, PAL.skin0);
    return [Math.round(hxp), Math.round(hyp)];
  };

  if (pose.hold) {
    // Carrying the box in front of his chest, a hand on each side.
    const by = top + 1;
    arm(-1, { s: 20, e: -40 });
    arm(1, { s: 20, e: -40 });
    g.drawImage(BOX, FX - 6 + lean, by);
    rect(g, FX - 8 + lean, by + 4, 3, 3, PAL.skin1);
    rect(g, FX + 6 + lean, by + 4, 3, 3, PAL.skin1);
    px(g, FX - 8 + lean, by + 6, PAL.skin0);
    px(g, FX + 8 + lean, by + 6, PAL.skin0);
  } else {
    arm(-1, pose.armL || { s: 8, e: 4 });
    arm(1, pose.armR || { s: 8, e: 4 });
  }

  outline(c);

  // A drop of sweat sits outside the outline.
  if (pose.sweat) {
    const sx = hx + 15;
    const sy = headY + 3 + (pose.sweatY || 0);
    px(g, sx, sy, PAL.litB);
    rect(g, sx - 1, sy + 1, 3, 2, PAL.litB);
    px(g, sx, sy + 1, PAL.white);
  }
  return c;
}

function face(g, hx, hy, pose) {
  const lx = Math.round(Math.max(-1, Math.min(1, pose.look?.x || 0)));
  const ly = pose.look?.y < -0.3 ? -1 : pose.look?.y > 0.3 ? 1 : 0;
  const f = pose.face || 'smile';
  const ex = [hx + 3 + lx, hx + 9 + lx];
  const ey = hy + 7 + ly;
  // Brows.
  const browY = f === 'o' || f === 'worry' ? ey - 3 : ey - 2;
  for (const x of ex) {
    rect(g, x, browY, 2, 1, PAL.hair0);
    if (f === 'worry') px(g, x === ex[0] ? x + 1 : x, browY - 1, PAL.hair0);
  }
  // Eyes.
  for (const x of ex) {
    if (f === 'blink') {
      rect(g, x, ey + 1, 2, 1, PAL.ink);
    } else if (f === 'grin') {
      // Happy closed eyes: little arches.
      px(g, x, ey + 1, PAL.ink);
      px(g, x + 1, ey, PAL.ink);
      px(g, x + 2, ey + 1, PAL.ink);
    } else {
      rect(g, x, ey, 2, 2 + (f === 'o' ? 1 : 0), PAL.ink);
      px(g, x, ey, PAL.white);
    }
  }
  // Cheeks.
  px(g, hx + 2, hy + 10, PAL.blush);
  px(g, hx + 11, hy + 10, PAL.blush);
  // Mouth.
  const mx = hx + 6 + (lx > 0 ? 1 : 0);
  const my = hy + 10 + (ly > 0 ? 1 : 0);
  if (f === 'o') {
    rect(g, mx, my, 2, 3, PAL.mouth);
    rect(g, mx, my, 2, 1, PAL.ink);
  } else if (f === 'grin') {
    rect(g, mx - 1, my, 4, 2, PAL.mouth);
    rect(g, mx - 1, my, 4, 1, PAL.white);
    rect(g, mx, my + 1, 2, 1, PAL.tongue);
  } else if (f === 'worry') {
    rect(g, mx, my + 1, 2, 1, PAL.ink);
    px(g, mx - 1, my + 2, PAL.ink);
    px(g, mx + 2, my + 2, PAL.ink);
  } else {
    px(g, mx - 1, my, PAL.ink);
    rect(g, mx, my + 1, 2, 1, PAL.ink);
    px(g, mx + 2, my, PAL.ink);
  }
}

export const HIRE_FEET = { x: FX, y: FY };
