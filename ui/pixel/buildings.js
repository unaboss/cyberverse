// The three kinds of tower, as real-looking pixel buildings, drawn at any
// whole-number size s (1 on the street, 2 in the tower view):
//
//   intro         an old red-brick block: stone lintels and sills, AC units,
//                 a striped shop awning, a water tank on the roof
//   intermediate  a stone office: pilasters, floor bands, a set-back top
//                 with a lit sign, columns and steps at the door
//   advanced      a glass skyscraper: curtain wall with reflections, LED
//                 edges in the team colour, a stepped crown and a spire
//
// Each storey is a floor of the game: its windows show its state (open in the
// team colour, done green, next flashing yellow), and people work, sit and
// walk about inside the lit ones.

import { PAL, rect, px, dither, rng } from './art.js';

export const TEAM = {
  prey: { lit: '#2bb3c8', litD: '#187b8c', trim: '#35d0e0', glow: 'rgba(53,208,224,0.35)' },
  predator: { lit: '#e0484e', litD: '#882c2e', trim: '#ff5a5f', glow: 'rgba(255,90,95,0.35)' },
};
const DONE = ['#3ccf86', '#1f8a56'];
const NEXT = [['#ffe066', '#b59a2a'], ['#b59a2a', '#7a6a20']];
const COMING = '#1f2a3a';
const DARK = '#0a0f16';

// The defend towers (bar the glass one) are dark, like the DataQuant office in
// the middle of the street, so their windows stand out.
const BRICK = {
  light: { body: '#6b3528', mortar: '#55291f', a: '#7a4031', b: '#5e2e23', shade: '#4e261c', stone: '#a89a84', stoneD: '#8a7e6a', stoneE: '#6f6656', shop: '#2a1a16' },
  dark: { body: '#1c2436', mortar: '#161d2c', a: '#222b40', b: '#182032', shade: '#141a28', stone: '#2c3650', stoneD: '#232c42', stoneE: '#101522', shop: '#121826' },
};
const STONE = {
  light: { crown: '#3c4356', trim: '#8a8f9c', body: '#454c5e', edge: '#2e3442', shade: '#353b4b', pil: '#525a6e', pilHi: '#5e677d', band: '#3a4050', lobby: '#2e3442', col: '#a7adbb', colD: '#7a8092', step: '#7a8092', stepD: '#5e6476' },
  dark: { crown: '#161d2c', trim: '#2c3650', body: '#1c2436', edge: '#101522', shade: '#141a28', pil: '#222b40', pilHi: '#28324a', band: '#141a28', lobby: '#121826', col: '#2c3650', colD: '#1c2436', step: '#2c3650', stepD: '#1c2436' },
};
const darkTower = (d) => d.role === 'prey' && d.tier !== 'advanced';

/** Base sizes, in pixels at s = 1. */
export const SIZE = { w: 38, storey: 7, lobby: 12 };
export const STOREYS = { intro: 8, intermediate: 10, advanced: 12 };

/** How tall a tower is, from the ground to the top of its roof line (not the mast). */
export function towerHeight(tier, storeys, s = 1) {
  const crown = tier === 'advanced' ? 8 : tier === 'intermediate' ? 7 : 3;
  return (SIZE.lobby + storeys * SIZE.storey + crown) * s;
}

/**
 * Draw one tower with its bottom-left corner at (X, ground).
 * d: { tier, role, storeys, cells: { state, order }[], built }
 * o: { s, clock, lit: (cell) => boolean, seed, side: 1 | -1 (which way the street's middle is), people: true }
 */
export function drawTower(g, X, ground, d, o) {
  const s = o.s || 1;
  const w = SIZE.w * s;
  const team = TEAM[d.role] ?? TEAM.prey;
  const top = ground - towerHeight(d.tier, d.storeys, s);
  const ctx = { g, X, ground, s, w, team, top, clock: o.clock || 0, lit: o.lit || (() => true), seed: o.seed || 1, side: o.side || 1, d };
  if (!d.built) return construction(ctx);
  if (d.tier === 'advanced') glass(ctx);
  else if (d.tier === 'intermediate') stone(ctx);
  else brick(ctx);
  return { top, w };
}

/** The colour of a storey's windows right now. */
function storeyColour(ctx, cell) {
  if (!ctx.lit(cell)) return DARK;
  const blink = Math.abs(Math.floor(ctx.clock * 2)) % 2;
  switch (cell.state) {
    case 'open': return ctx.team.litD;
    case 'done': return DONE[1];
    case 'next': return NEXT[blink][1];
    case 'coming': return COMING;
    default: return DARK;
  }
}
function storeyLight(ctx, cell) {
  if (!ctx.lit(cell)) return null;
  const blink = Math.abs(Math.floor(ctx.clock * 2)) % 2;
  switch (cell.state) {
    case 'open': return ctx.team.lit;
    case 'done': return DONE[0];
    case 'next': return NEXT[blink][0];
    default: return null;
  }
}

/**
 * One window: the room colour, a lighter ceiling line, and now and then a
 * person (sitting at a desk with a screen, or walking across).
 */
function pane(ctx, x, y, w, h, cell, k, c) {
  const { g, s } = ctx;
  const base = storeyColour(ctx, cell);
  const light = storeyLight(ctx, cell);
  rect(g, x, y, w, h, base);
  if (!light) {
    // A dark window still catches a little sky.
    if (base === DARK) px(g, x + w - 1, y, '#1a2236');
    return;
  }
  rect(g, x, y, w, Math.max(1, s - 1) || 1, light);
  const r = rng(ctx.seed * 977 + k * 31 + c * 7 + 3);
  const a = r();
  const b = r();
  // Blinds on some windows.
  if (a > 0.86) {
    for (let yy = y + s; yy < y + h; yy += 2 * s) rect(g, x, yy, w, 1, 'rgba(11,13,20,0.35)');
    return;
  }
  if (a > 0.62 || h < 4) return; // an empty room
  const ink = 'rgba(11,13,20,0.62)';
  // Where the person is: some sit still at a screen, some walk to and fro.
  const room = w - 2 * s - 1;
  let at = Math.floor(b * room);
  if (a < 0.2) {
    const span = room + 1;
    const step = Math.floor((ctx.clock + b * 9) * (1.2 / s)) % (span * 2);
    at = step < span ? step : span * 2 - step - 1;
  }
  const head = s === 1 ? 1 : s + 1;
  const body = s === 1 ? 2 : 2 * s + 1;
  const hx = x + s + at;
  const hy = y + s;
  rect(g, hx, hy, head, head, ink);
  rect(g, hx - (body - head) / 2, hy + head, body, h - (hy - y) - head, ink);
  if (a >= 0.2 && s > 1) {
    // A desk with a glowing screen in front of the sitter.
    const sx = hx + head + s;
    if (sx + 2 * s < x + w) {
      rect(g, sx, y + h - 2 * s, 2 * s, s, PAL.code1);
      rect(g, x + s, y + h - s, w - 2 * s, 1, 'rgba(11,13,20,0.5)');
    }
  }
}

// ------------------------------------------------------------------ intro

function brick(ctx) {
  const { g, X, ground, s, w, team, top, d } = ctx;
  const lobby = SIZE.lobby * s;
  const H = ground - top;
  const P = darkTower(d) ? BRICK.dark : BRICK.light;
  // Brick body, mortar courses and a few darker bricks.
  rect(g, X, top, w, H, P.body);
  for (let y = top + 2 * s; y < ground - lobby; y += 2 * s) rect(g, X, y, w, 1, P.mortar);
  const r = rng(ctx.seed);
  const count = Math.floor((w * H) / (s * s * 14));
  for (let i = 0; i < count; i++) {
    const bx = X + Math.floor(r() * (w - 2 * s));
    const by = top + Math.floor(r() * (H - lobby));
    rect(g, bx, by, 2 * s, s, r() > 0.5 ? P.a : P.b);
  }
  // Shade on the side away from the street light.
  rect(g, ctx.side > 0 ? X : X + w - s, top, s, H, P.shade);
  // Cornice with dentils.
  rect(g, X - s, top, w + 2 * s, 2 * s, P.stone);
  for (let x = X; x < X + w; x += 2 * s) rect(g, x, top + 2 * s, s, s, P.stoneD);
  rect(g, X - s, top + 2 * s - 1, w + 2 * s, 1, P.stoneE);

  // Windows: four a storey, stone lintel above, sill below, an AC box under some.
  const cols = 4;
  const ww = 5 * s;
  const wh = 4 * s;
  const gap = Math.floor((w - cols * ww) / (cols + 1));
  d.cells.forEach((cell, k) => {
    const y1 = ground - lobby - k * SIZE.storey * s;
    const wy = y1 - SIZE.storey * s + 2 * s;
    for (let c = 0; c < cols; c++) {
      const wx = X + gap + c * (ww + gap);
      rect(g, wx - Math.max(1, s - 1), wy - s, ww + 2 * Math.max(1, s - 1), s, P.stone);
      pane(ctx, wx, wy, ww, wh, cell, k, c);
      rect(g, wx - 1, wy + wh, ww + 2, Math.max(1, s - 1), P.stoneD);
      if (rng(ctx.seed + k * 13 + c)() > 0.8 && k > 0) {
        rect(g, wx + s, wy + wh + s, 3 * s, 2 * s, '#8a95b3');
        rect(g, wx + s, wy + wh + s, 3 * s, 1, '#c9d0e0');
      }
    }
  });

  // Ground floor: a shop with a striped awning in the team colour.
  const ly = ground - lobby;
  rect(g, X, ly, w, lobby, P.shop);
  rect(g, X + 2 * s, ly + 5 * s, w - 4 * s, lobby - 5 * s, '#3a3420');
  dither(g, X + 2 * s, ly + 5 * s, w - 4 * s, lobby - 5 * s, '#8a7440');
  for (let x = X + s, i = 0; x < X + w - s; x += 2 * s, i++) {
    rect(g, x, ly + s, 2 * s, 3 * s, i % 2 ? PAL.white : team.trim);
  }
  for (let x = X + s, i = 0; x < X + w - s; x += 2 * s, i++) px(g, x + (i % 2) * s, ly + 4 * s, i % 2 ? '#c9d0e0' : team.litD);
  const door = X + Math.floor(w / 2) - 3 * s;
  rect(g, door, ly + 5 * s, 6 * s, lobby - 5 * s, '#1a1210');
  rect(g, door + s, ly + 6 * s, 4 * s, lobby - 6 * s, '#c9a65a');
  rect(g, door + 3 * s, ly + 6 * s, 1, lobby - 6 * s, '#1a1210');

  // Roof: a wooden water tank on legs, a vent.
  const tx = ctx.side > 0 ? X + w - 12 * s : X + 4 * s;
  rect(g, tx + s, top - 3 * s, s, 3 * s, '#3b4258');
  rect(g, tx + 6 * s, top - 3 * s, s, 3 * s, '#3b4258');
  rect(g, tx, top - 9 * s, 8 * s, 6 * s, '#6a4a32');
  for (let i = 1; i < 4; i++) rect(g, tx, top - 9 * s + i * 2 * s - 1, 8 * s, 1, '#4a3424');
  rect(g, tx - s, top - 11 * s, 10 * s, 2 * s, '#4a3424');
  rect(g, tx + s, top - 12 * s, 6 * s, s, '#4a3424');
  const vx = ctx.side > 0 ? X + 4 * s : X + w - 8 * s;
  rect(g, vx, top - 3 * s, 4 * s, 3 * s, '#5c6683');
  rect(g, vx, top - 3 * s, 4 * s, 1, '#8a95b3');
}

// ------------------------------------------------------------ intermediate

function stone(ctx) {
  const { g, X, ground, s, w, team, top, d } = ctx;
  const lobby = SIZE.lobby * s;
  const P = darkTower(d) ? STONE.dark : STONE.light;
  const crown = 7 * s;
  const body = top + crown;
  // The set-back top: narrower, with a lit sign in the team colour.
  const inset = 5 * s;
  rect(g, X + inset, top, w - 2 * inset, crown, P.crown);
  rect(g, X + inset - s, top, w - 2 * inset + 2 * s, s, P.trim);
  rect(g, X + inset + 2 * s, top + 2 * s, w - 2 * inset - 4 * s, 3 * s, '#141826');
  rect(g, X + inset + 3 * s, top + 3 * s, w - 2 * inset - 6 * s, s, Math.floor(ctx.clock * 0.7) % 4 ? team.trim : team.litD);
  // Main body: pale stone at night.
  rect(g, X, body, w, ground - body, P.body);
  rect(g, X - s, body, w + 2 * s, 2 * s, P.trim);
  rect(g, X - s, body + 2 * s, w + 2 * s, 1, P.edge);
  rect(g, ctx.side > 0 ? X : X + w - s, body, s, ground - body, P.shade);

  // Five window columns between pilasters, a spandrel band each storey.
  const cols = 5;
  const ww = 5 * s;
  const wh = 4 * s;
  const pil = Math.floor((w - cols * ww) / (cols + 1));
  for (let c = 0; c <= cols; c++) {
    const x = X + c * (ww + pil);
    rect(g, x, body + 3 * s, pil, ground - lobby - body - 3 * s, P.pil);
    rect(g, x, body + 3 * s, 1, ground - lobby - body - 3 * s, P.pilHi);
  }
  d.cells.forEach((cell, k) => {
    const y1 = ground - lobby - k * SIZE.storey * s;
    const wy = y1 - SIZE.storey * s + 2 * s;
    rect(g, X, y1 - s, w, s, P.band);
    for (let c = 0; c < cols; c++) {
      const wx = X + pil + c * (ww + pil);
      pane(ctx, wx, wy, ww, wh, cell, k, c);
      // A mullion down the middle of each window.
      if (s > 1) rect(g, wx + Math.floor(ww / 2), wy, 1, wh, 'rgba(11,13,20,0.45)');
    }
  });

  // Ground floor: columns, steps, a revolving door, warm light.
  const ly = ground - lobby;
  rect(g, X, ly, w, lobby, P.lobby);
  rect(g, X - s, ly, w + 2 * s, 2 * s, P.trim);
  rect(g, X + 2 * s, ly + 2 * s, w - 4 * s, lobby - 4 * s, '#3a3420');
  dither(g, X + 2 * s, ly + 2 * s, w - 4 * s, lobby - 4 * s, '#8a7440');
  for (let i = 0; i < 4; i++) {
    const cx = X + 3 * s + Math.round((i * (w - 8 * s)) / 3);
    rect(g, cx, ly + 2 * s, 2 * s, lobby - 4 * s, P.col);
    rect(g, cx + 2 * s - 1, ly + 2 * s, 1, lobby - 4 * s, P.colD);
  }
  const mid = X + Math.floor(w / 2);
  rect(g, mid - 3 * s, ly + 4 * s, 6 * s, lobby - 6 * s, '#c9a65a');
  rect(g, mid, ly + 4 * s, 1, lobby - 6 * s, '#5a4a2a');
  rect(g, X - s, ground - 2 * s, w + 2 * s, s, P.step);
  rect(g, X - 2 * s, ground - s, w + 4 * s, s, P.stepD);
  // Team-colour banner beside the door.
  rect(g, X + 2 * s, ly + 3 * s, 2 * s, 5 * s, team.litD);
  rect(g, X + w - 4 * s, ly + 3 * s, 2 * s, 5 * s, team.litD);

  // Roof: a satellite dish and a vent on the set-back.
  const dx = X + inset + s;
  rect(g, dx, top - 2 * s, s, 2 * s, '#5c6683');
  rect(g, dx - s, top - 5 * s, 3 * s, 3 * s, '#c9d0e0');
  px(g, dx + s, top - 5 * s, PAL.white);
  rect(g, X + w - inset - 5 * s, top - 3 * s, 4 * s, 3 * s, '#5c6683');
}

// ---------------------------------------------------------------- advanced

function glass(ctx) {
  const { g, X, ground, s, w, team, top, d } = ctx;
  const lobby = SIZE.lobby * s;
  const crown = 8 * s;
  const body = top + crown;
  // Stepped crown: two set-backs with LED edges.
  const steps = [
    [6 * s, top, 4 * s],
    [3 * s, top + 4 * s, 4 * s],
  ];
  for (const [inset, y, h] of steps) {
    rect(g, X + inset, y, w - 2 * inset, h, '#1a2740');
    dither(g, X + inset, y, w - 2 * inset, h, '#22345a');
    rect(g, X + inset, y, w - 2 * inset, 1, team.trim);
  }
  // Spire and beacon.
  const mid = X + Math.floor(w / 2);
  rect(g, mid, top - 14 * s, s, 14 * s, '#8a95b3');
  rect(g, mid - s, top - 4 * s, 3 * s, 4 * s, '#5c6683');
  const on = Math.floor(ctx.clock * 1.25 + (d.role === 'prey' ? 0 : 0.5)) % 2 === 0;
  rect(g, mid - s, top - 16 * s, 3 * s, 2 * s, on ? PAL.red2 : PAL.red0);

  // The curtain wall: dark blue glass, diagonal sky reflections, mullions.
  rect(g, X, body, w, ground - body, '#14203a');
  for (let i = -w; i < ground - body; i += 14 * s) {
    for (let k = 0; k < 4 * s; k++) {
      const y0 = body + i + k;
      for (let x = 0; x < w; x++) {
        const y = y0 + Math.floor(x * 0.6);
        if (y >= body && y < ground - lobby) px(g, X + x, y, k < s ? '#2a3d66' : '#1c2b4c');
      }
    }
  }
  // Floors and lights, then the mullion grid over them.
  const cols = 6;
  const cw = Math.floor((w - (cols + 1) * s) / cols);
  d.cells.forEach((cell, k) => {
    const y1 = ground - lobby - k * SIZE.storey * s;
    const wy = y1 - SIZE.storey * s + s;
    const lit = storeyLight(ctx, cell);
    for (let c = 0; c < cols; c++) {
      const wx = X + s + c * (cw + s);
      if (lit) pane(ctx, wx, wy + s, cw, SIZE.storey * s - 3 * s, cell, k, c);
      else if (cell.state === 'coming' && ctx.lit(cell)) dither(g, wx, wy + s, cw, SIZE.storey * s - 3 * s, COMING);
    }
    rect(g, X, y1 - s, w, s, '#0c1426');
  });
  for (let c = 0; c <= cols; c++) rect(g, X + c * (cw + s), body, s, ground - lobby - body, '#0c1426');
  // LED strips up the corners, breathing slowly.
  const glow = Math.floor(ctx.clock * 1.5) % 3 ? team.trim : team.litD;
  rect(g, X, body, s, ground - body, glow);
  rect(g, X + w - s, body, s, ground - body, glow);

  // Double-height glass lobby with the team mark.
  const ly = ground - lobby;
  rect(g, X, ly, w, lobby, '#0c1426');
  rect(g, X + s, ly + s, w - 2 * s, lobby - s, '#2a3a20');
  dither(g, X + s, ly + s, w - 2 * s, lobby - s, '#8a7a40');
  for (let c = 1; c < 6; c++) rect(g, X + Math.round((c * w) / 6), ly + s, s, lobby - s, '#0c1426');
  const mx = mid - 3 * s;
  rect(g, mx, ly + 2 * s, 6 * s, 3 * s, '#0c1426');
  for (let i = 0; i < 2 * s; i++) rect(g, mx + 3 * s - i - 1, ly + 2 * s + Math.floor(i / 1.5), 2 * (i + 1), 1, team.trim);
  rect(g, mid - 2 * s, ly + 6 * s, 4 * s, lobby - 6 * s, '#ffe6a8');
  rect(g, mid, ly + 6 * s, 1, lobby - 6 * s, '#5a4a2a');
}

// ------------------------------------------------------------ construction

function construction(ctx) {
  const { g, X, ground, s, w, top, d } = ctx;
  const lobby = SIZE.lobby * s;
  for (let k = 0; k <= d.storeys; k++) rect(g, X, ground - lobby - k * SIZE.storey * s, w, s, '#3b4258');
  for (let c = 0; c <= 4; c++) rect(g, X + Math.round((c * (w - s)) / 4), top, s, ground - top, '#3b4258');
  for (let k = 0; k < d.storeys; k += 2) {
    const y0 = ground - lobby - k * SIZE.storey * s;
    for (let x = 0; x < w; x++) px(g, X + x, y0 - Math.floor((x * 2 * SIZE.storey * s) / w), '#2c3142');
  }
  rect(g, X, ground - lobby, w, lobby, '#2c3142');
  for (let x = X, i = 0; x < X + w; x += 3 * s, i++) rect(g, x, ground - 3 * s, 3 * s, 2 * s, i % 2 ? PAL.sun : PAL.ink);
  const mx = X + Math.floor(w / 2);
  rect(g, mx, top - 26 * s, 2 * s, 26 * s, PAL.sun);
  rect(g, mx - 10 * s * ctx.side, top - 26 * s, 34 * s, 2 * s, PAL.sun);
  rect(g, mx + 20 * s, top - 24 * s, s, 10 * s, PAL.metal2);
  return { top, w };
}
