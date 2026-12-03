// DataQuant's office at night, in pixel art: a window on the city, the door
// he comes through, the company sign, a lamp, and a desk whose two monitors
// scroll code until the alarm turns them red. The still parts are drawn once;
// draw() adds what moves.

import { PAL, rect, px, dither, disc, thick, makeCanvas, outline, text, rng } from './art.js';
import { SCENE_W, SCENE_H } from './screen.js';

export const FLOOR_Y = 146;
const WIN = { x: 40, y: 24, w: 92, h: 78 };
const DOOR = { x: 4, y: 62, w: 26, h: 84 };
const MON = [
  { x: 206, y: 74, w: 40, h: 28 },
  { x: 252, y: 70, w: 44, h: 32 },
];
const DESK_Y = 108;
const BEACON = { x: 272, y: 26 };

export class Office {
  constructor() {
    this.still = this.paintStill();
    const r = rng(7);
    // City windows that blink on and off.
    this.blinkers = Array.from({ length: 14 }, () => ({
      x: WIN.x + 4 + Math.floor(r() * (WIN.w - 8)),
      y: WIN.y + 44 + Math.floor(r() * 26),
      c: [PAL.litY, PAL.litB, PAL.litP][Math.floor(r() * 3)],
      p: 1.5 + r() * 4,
      o: r() * 6,
    }));
    this.code = MON.map((m, i) => {
      const rr = rng(40 + i);
      return Array.from({ length: 40 }, () => ({
        in: Math.floor(rr() * 3) * 2,
        w: 4 + Math.floor(rr() * (m.w - 14)),
        c: [PAL.code0, PAL.code1, PAL.code2, PAL.code2, PAL.code3][Math.floor(rr() * 5)],
      }));
    });
  }

  /** The backdrop past the scene's edges, so any screen shape is filled. */
  backdrop(g, ox, oy, W, H) {
    rect(g, 0, 0, W, H, PAL.wall1);
    rect(g, 0, 0, W, oy + 12, PAL.ceil);
    for (let x = ((ox % 40) + 40) % 40; x < W; x += 40) rect(g, x, oy + 12, 1, FLOOR_Y - 12 + 0, PAL.wall0);
    rect(g, 0, oy + FLOOR_Y - 4, W, 4, PAL.base);
    rect(g, 0, oy + FLOOR_Y - 4, W, 1, PAL.metal1);
    rect(g, 0, oy + FLOOR_Y, W, H - oy - FLOOR_Y, PAL.floor1);
    for (let y = FLOOR_Y + 5, row = 0; y < H - oy; y += 6, row++) {
      rect(g, 0, oy + y, W, 1, PAL.floor0);
      for (let x = ((ox + row * 23) % 48) - 48; x < W; x += 48) rect(g, x, oy + y - 5, 1, 5, PAL.floor0);
    }
    rect(g, 0, oy + FLOOR_Y, W, 1, PAL.floorHi);
  }

  paintStill() {
    const { c, g } = makeCanvas(SCENE_W, SCENE_H);

    // Ceiling beam and soft wall shading near the ceiling.
    rect(g, 0, 10, SCENE_W, 2, PAL.metal0);
    dither(g, 0, 12, SCENE_W, 6, PAL.wall0);

    // The window: night sky in dithered bands, moon, stars, two rows of city.
    const { x, y, w, h } = WIN;
    rect(g, x - 4, y - 4, w + 8, h + 8, PAL.frame1);
    rect(g, x - 4, y - 4, w + 8, 1, PAL.frame2);
    const bands = [PAL.sky0, PAL.sky1, PAL.sky2, PAL.sky3];
    const bh = Math.ceil(h / bands.length);
    bands.forEach((col, i) => {
      rect(g, x, y + i * bh, w, bh, col);
      if (i) dither(g, x, y + i * bh, w, 2, bands[i - 1]);
    });
    const r = rng(3);
    for (let i = 0; i < 18; i++) px(g, x + 2 + Math.floor(r() * (w - 4)), y + 2 + Math.floor(r() * 30), r() > 0.7 ? PAL.white : PAL.star);
    disc(g, x + 68, y + 14, 6, PAL.moon);
    disc(g, x + 71, y + 12, 5, PAL.sky0);
    // Far city.
    for (let bx = x - 2; bx < x + w; ) {
      const bw = 6 + Math.floor(r() * 10);
      const top = y + 34 + Math.floor(r() * 18);
      rect(g, bx, top, bw, y + h - top, PAL.city1);
      if (r() > 0.6) rect(g, bx + Math.floor(bw / 2), top - 5, 1, 5, PAL.city1);
      bx += bw + Math.floor(r() * 3);
    }
    // Near city, with lit windows.
    for (let bx = x - 3; bx < x + w; ) {
      const bw = 8 + Math.floor(r() * 12);
      const top = y + 46 + Math.floor(r() * 16);
      rect(g, bx, top, bw, y + h - top, PAL.city0);
      rect(g, bx, top, bw, 1, PAL.city2);
      for (let wy = top + 3; wy < y + h - 2; wy += 3) {
        for (let wx = bx + 2; wx < bx + bw - 1; wx += 3) {
          if (r() > 0.72) px(g, wx, wy, [PAL.litY, PAL.litY, PAL.litB, PAL.litP][Math.floor(r() * 4)]);
        }
      }
      bx += bw + 1;
    }
    // Keep the city inside the frame.
    rect(g, x - 4, y + h, w + 8, 4, PAL.frame1);
    rect(g, x - 4, y - 4, 4, h + 8, PAL.frame1);
    rect(g, x + w, y - 4, 4, h + 8, PAL.frame1);
    rect(g, x - 4, y - 4, w + 8, 4, PAL.frame1);
    rect(g, x - 4, y - 4, w + 8, 1, PAL.frame2);
    // Mullions and a glint on the glass.
    rect(g, x + w / 2 - 1, y, 2, h, PAL.frame1);
    rect(g, x, y + 40, w, 2, PAL.frame1);
    thick(g, x + 6, y + 30, x + 22, y + 6, 1, 'rgba(255,255,255,0.18)');
    thick(g, x + 12, y + 32, x + 28, y + 8, 1, 'rgba(255,255,255,0.10)');
    // Sill with a small plant.
    rect(g, x - 7, y + h + 4, w + 14, 3, PAL.wood2);
    rect(g, x - 7, y + h + 7, w + 14, 1, PAL.wood0);
    const pot = makeCanvas(14, 16);
    rect(pot.g, 4, 10, 6, 5, PAL.pot1);
    rect(pot.g, 8, 10, 2, 5, PAL.pot0);
    thick(pot.g, 7, 10, 3, 3, 2, PAL.leaf1);
    thick(pot.g, 7, 10, 10, 2, 2, PAL.leaf2);
    thick(pot.g, 7, 10, 7, 1, 1, PAL.leaf1);
    outline(pot.c);
    g.drawImage(pot.c, x + 6, y + h - 8);

    // The doorway he comes in through.
    const d = DOOR;
    rect(g, d.x - 3, d.y - 3, d.w + 6, d.h + 3, PAL.frame1);
    rect(g, d.x - 3, d.y - 3, d.w + 6, 1, PAL.frame2);
    rect(g, d.x, d.y, d.w, d.h, PAL.ceil);
    dither(g, d.x, d.y, d.w, d.h, PAL.wall0);
    // The open door, folded back against the wall.
    rect(g, d.x + d.w + 3, d.y, 5, d.h, PAL.wood1);
    rect(g, d.x + d.w + 7, d.y, 1, d.h, PAL.wood0);
    px(g, d.x + d.w + 5, d.y + 44, PAL.lampD);
    // EXIT-style sign over the door.
    rect(g, d.x + 3, d.y - 13, 20, 8, PAL.ink);
    g.drawImage(text('IN', PAL.code0), d.x + 9, d.y - 11);

    // The company sign.
    const sx = 152;
    const sy = 32;
    rect(g, sx, sy, 76, 16, PAL.ink);
    rect(g, sx + 1, sy + 1, 74, 14, PAL.metal0);
    rect(g, sx + 1, sy + 1, 74, 1, PAL.metal1);
    // The DataQuant diamond.
    const dx = sx + 9;
    const dy = sy + 8;
    for (let i = 0; i < 4; i++) rect(g, dx - i, dy - 3 + i, i * 2 + 1, 1, i < 2 ? PAL.cyan : PAL.cyanD);
    for (let i = 0; i < 3; i++) rect(g, dx - 2 + i, dy + 1 + i, 5 - i * 2, 1, PAL.cyanD);
    g.drawImage(text('DATAQUANT', PAL.white), sx + 16, sy + 5);

    // A poster: "THINK BEFORE YOU CLICK".
    rect(g, 236, 30, 22, 28, PAL.ink);
    rect(g, 237, 31, 20, 26, PAL.paper);
    rect(g, 239, 33, 16, 10, PAL.red1);
    rect(g, 246, 35, 2, 4, PAL.white);
    px(g, 246, 40, PAL.white);
    for (let i = 0; i < 4; i++) rect(g, 239, 46 + i * 3, 10 + ((i * 5) % 7), 1, PAL.metal2);

    // The desk.
    rect(g, 192, DESK_Y, 122, 4, PAL.wood3);
    rect(g, 192, DESK_Y + 4, 122, 3, PAL.wood1);
    rect(g, 192, DESK_Y + 7, 122, 1, PAL.wood0);
    rect(g, 196, DESK_Y + 8, 3, FLOOR_Y - DESK_Y - 8, PAL.metal1);
    rect(g, 284, DESK_Y + 8, 26, FLOOR_Y - DESK_Y - 8, PAL.wood1);
    rect(g, 284, DESK_Y + 8, 26, 1, PAL.wood0);
    rect(g, 286, DESK_Y + 18, 22, 1, PAL.wood0);
    rect(g, 286, DESK_Y + 28, 22, 1, PAL.wood0);
    rect(g, 294, DESK_Y + 12, 6, 1, PAL.metal3);
    rect(g, 294, DESK_Y + 22, 6, 1, PAL.metal3);
    // Monitors: bezel, stand.
    for (const m of MON) {
      rect(g, m.x - 2, m.y - 2, m.w + 4, m.h + 4, PAL.ink);
      rect(g, m.x - 1, m.y - 1, m.w + 2, m.h + 2, PAL.metal1);
      rect(g, m.x + m.w / 2 - 2, m.y + m.h + 2, 4, DESK_Y - m.y - m.h - 2, PAL.metal1);
      rect(g, m.x + m.w / 2 - 6, DESK_Y - 1, 12, 1, PAL.metal2);
    }
    // Keyboard, mouse, mug.
    rect(g, 222, DESK_Y - 2, 34, 2, PAL.metal2);
    for (let i = 0; i < 16; i++) px(g, 223 + i * 2, DESK_Y - 2, PAL.metal3);
    rect(g, 262, DESK_Y - 2, 4, 2, PAL.metal2);
    rect(g, 300, DESK_Y - 7, 6, 7, PAL.white);
    rect(g, 304, DESK_Y - 7, 2, 7, PAL.paper);
    rect(g, 306, DESK_Y - 5, 2, 1, PAL.white);
    rect(g, 307, DESK_Y - 5, 1, 3, PAL.white);
    rect(g, 301, DESK_Y - 4, 3, 2, PAL.red1);

    // The alarm beacon on the wall (dark until it goes off).
    rect(g, BEACON.x - 4, BEACON.y + 3, 9, 3, PAL.metal1);
    disc(g, BEACON.x, BEACON.y + 2, 3, PAL.red0);
    rect(g, BEACON.x - 3, BEACON.y + 3, 7, 1, PAL.red0);

    // A tall plant beside the desk.
    const plant = makeCanvas(26, 44);
    const pg = plant.g;
    rect(pg, 7, 32, 12, 11, PAL.pot1);
    rect(pg, 15, 32, 4, 11, PAL.pot0);
    rect(pg, 6, 31, 14, 2, PAL.pot0);
    const leaves = [
      [13, 31, 4, 8], [13, 31, 21, 6], [13, 31, 2, 20], [13, 31, 24, 18],
      [13, 31, 9, 2], [13, 31, 17, 3], [13, 31, 13, 0],
    ];
    leaves.forEach(([a, b, cx, cy], i) => thick(pg, a, b, cx, cy, 3, i % 2 ? PAL.leaf1 : PAL.leaf0));
    leaves.forEach(([a, b, cx, cy]) => thick(pg, (a + cx) / 2, (b + cy) / 2, cx, cy, 1, PAL.leaf2));
    outline(plant.c);
    g.drawImage(plant.c, 166, FLOOR_Y - 43);

    // A ceiling lamp; its light is drawn in draw() so it can flicker.
    rect(g, 120, 0, 1, 18, PAL.metal1);
    rect(g, 114, 18, 13, 2, PAL.metal2);
    rect(g, 112, 20, 17, 3, PAL.metal1);
    rect(g, 116, 23, 9, 1, PAL.lamp);

    return c;
  }

  /**
   * Draw the office at time t (seconds). alarm: seconds since the alarm went
   * off, or null.
   */
  draw(g, ox, oy, W, H, t, alarm) {
    this.backdrop(g, ox, oy, W, H);
    g.drawImage(this.still, ox, oy);

    // Lamp light: a dithered cone widening down to a pool on the floor.
    for (let yy = 24; yy < FLOOR_Y; yy++) {
      const half = Math.floor(5 + (yy - 24) * 0.42);
      dither(g, ox + 120 - half, oy + yy, half * 2, 1, 'rgba(255,230,168,0.07)');
    }
    dither(g, ox + 62, oy + FLOOR_Y, 116, 2, 'rgba(255,230,168,0.14)');

    // Blinking windows in the city.
    for (const b of this.blinkers) {
      if (Math.floor((t + b.o) / b.p) % 2 === 0) px(g, ox + b.x, oy + b.y, b.c);
    }

    // Steam off the mug, three wisps on a loop.
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.6 + i / 3) % 1;
      const sy = oy + DESK_Y - 9 - Math.floor(p * 12);
      const sx = ox + 302 + Math.round(Math.sin((p + i) * 6) * 1.5);
      if (p < 0.85) px(g, sx, sy, 'rgba(201,212,255,0.55)');
    }

    // Monitors.
    MON.forEach((m, i) => {
      const x = ox + m.x;
      const y = oy + m.y;
      if (alarm === null || alarm < 0) {
        rect(g, x, y, m.w, m.h, PAL.screen);
        const scroll = Math.floor(t * (i ? 5 : 3.5));
        const rows = Math.floor((m.h - 4) / 3);
        for (let r = 0; r < rows; r++) {
          const line = this.code[i][(r + scroll) % this.code[i].length];
          rect(g, x + 3 + line.in, y + 3 + r * 3, Math.min(line.w, m.w - 6 - line.in), 1, line.c);
        }
        // Blinking cursor.
        if (Math.floor(t * 2) % 2) rect(g, x + 3, y + 3 + rows * 3 - 3, 2, 1, PAL.white);
        dither(g, x, y, m.w, 1, 'rgba(255,255,255,0.08)');
      } else {
        const on = Math.floor(alarm * 4) % 2 === 0;
        rect(g, x, y, m.w, m.h, on ? PAL.red1 : PAL.red0);
        dither(g, x, y, m.w, m.h, on ? PAL.red2 : PAL.red1, Math.floor(alarm * 8) % 2);
        // A warning triangle with "!".
        const cx = x + Math.floor(m.w / 2);
        const cy = y + 4;
        for (let k = 0; k < 13; k++) {
          const half = Math.floor(k * 0.55);
          rect(g, cx - half - 1, cy + k, half * 2 + 3, 1, PAL.ink);
          if (k > 1 && k < 12) rect(g, cx - half + 1, cy + k, Math.max(1, half * 2 - 1), 1, on ? PAL.sun : PAL.red3);
        }
        rect(g, cx, cy + 4, 1, 4, PAL.ink);
        px(g, cx, cy + 9, PAL.ink);
        if (i === 1) {
          const word = text('BREACH', on ? PAL.white : PAL.red3);
          g.drawImage(word, x + Math.floor((m.w - word.width) / 2), y + m.h - 8);
        }
      }
    });

    // The beacon and the red alarm wash over the room.
    if (alarm !== null && alarm >= 0) {
      const phase = Math.floor(alarm * 6) % 3;
      disc(g, ox + BEACON.x, oy + BEACON.y + 2, 3, phase === 0 ? PAL.red3 : PAL.red2);
      rect(g, ox + BEACON.x - 3, oy + BEACON.y + 3, 7, 1, PAL.red1);
      // Beams sweep left and right.
      const dir = phase === 1 ? -1 : 1;
      for (let k = 1; k < 6; k++) dither(g, ox + BEACON.x + dir * k * 6, oy + BEACON.y - 1 + k, 6, 3 + k, 'rgba(255,59,78,0.5)', k);
    }
  }

  /** The red wash, drawn last so it tints him too. */
  wash(g, W, H, alarm) {
    if (alarm === null || alarm < 0) return;
    // A hard flash, then a slow throb.
    const strong = alarm < 1.2 ? Math.floor(alarm * 5) % 2 === 0 : Math.floor(alarm * 1.6) % 2 === 0;
    g.fillStyle = strong ? 'rgba(255,40,60,0.16)' : 'rgba(255,40,60,0.07)';
    g.fillRect(0, 0, W, H);
    if (alarm < 1.2 && strong) dither(g, 0, 0, W, H, 'rgba(255,40,60,0.10)');
  }
}

export const SPOTS = { door: DOOR, window: WIN, monitors: MON, deskY: DESK_Y, beacon: BEACON };
