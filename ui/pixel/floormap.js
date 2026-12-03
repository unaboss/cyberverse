// The office floor in pixel art: the organisation's rooms seen from above,
// in the three-quarter view of an old RPG interior. Each room has its back
// wall (with its name on a plaque), a floor, desks with people and AI agents
// at work, and its machines standing against the wall. Rooms the floor has
// not opened yet sit with the lights off.
//
// It has the same API as the SVG map in ui/floor.js, so app.js can use
// either. Everything is drawn into a small world canvas, then blown up onto
// the screen canvas by the camera: drag to pan, scroll or +/- to zoom.

import { PAL, rect, px, dither, makeCanvas, outline, rng } from './art.js';
import { drawMini, MINI } from './hire-mini.js';
import { sfx } from '../sound.js';

const CELL = 28; // world pixels per map cell
const CAP = 2; // the top of a wall, seen from above
const WALLH = 22; // a room's back wall, seen face on
const MARGIN = 84; // world pixels round the grid, for the outside
const PAD = { x: 12, top: 10, bottom: 24 }; // corridor between the rooms and the outer wall

/** The same tints as the SVG map, so captions that name a room match it. */
const TINTS = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f472b6', '#22d3ee', '#fb923c', '#818cf8', '#a3e635', '#f87171', '#2dd4bf', '#e879f9', '#facc15', '#60a5fa', '#4ade80', '#fb7185'];
const SEV_RANK = { low: 1, medium: 2, high: 3, critical: 4 };
const SEV_COL = { low: '#7fd8ff', medium: '#ffd447', high: '#ff8a4a', critical: '#ff3b4e' };
const YELLOW = '#ffe066';

const SHAPE = {
  server: 'rack', directory: 'rack', file: 'rack', backup: 'rack', storage: 'rack', git: 'rack', security: 'rack',
  web: 'rack', mail: 'rack', ai: 'rack', database: 'db', desktop: 'tower', workstation: 'tower', laptop: 'laptop',
  router: 'router', iot: 'router', pos: 'till', ot: 'rack', decoy: 'rack',
};
/** Each kind of rack has its own colour, so they read apart at a glance. */
const RACK = {
  security: { body: ['#1f5a3a', '#2f8a56', '#4fc07a'], accent: '#7dffb0' },
  web: { body: ['#1d3a5a', '#2c5d8a', '#4a8ac0'], accent: '#7fd8ff' },
  mail: { body: ['#5a4a1c', '#8a722c', '#c0a24a'], accent: '#ffe066' },
  git: { body: ['#5a2f1c', '#8a4a2c', '#c0704a'], accent: '#ffa36b' },
  storage: { body: ['#3a2a5a', '#5a428a', '#8a6ac0'], accent: '#c9a8ff' },
  ai: { body: ['#4a1c4a', '#7a2c7a', '#b04ab0'], accent: '#ff8af0' },
  ot: { body: ['#4a3a1c', '#7a5a2c', '#a8843c'], accent: '#ffb347' },
  default: { body: [PAL.metal0, PAL.metal1, PAL.metal2], accent: '#9fe6ff' },
};

const DECOR_W = { meeting: 24, cabinet: 9, cooler: 7, printer: 14, sofa: 26, coffee: 16, bins: 11 };
const DECOR_BY_ROOM = {
  'strategy-leadership': ['meeting'],
  'trust-risk': ['cabinet', 'bins'],
  growth: ['sofa', 'cooler'],
  'data-insights': ['cabinet', 'printer'],
  operations: ['printer', 'coffee', 'cabinet'],
  academy: ['sofa', 'cooler'],
};
const DECOR_CHOICE = [['coffee', 'cooler'], ['printer', 'bins'], ['sofa'], ['cabinet', 'cooler']];

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const now = () => performance.now() / 1000;
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------ a tiny font

// Three by five pixels a letter: small enough to put a room's name on its wall.
const GLYPHS = {
  A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'], C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'], E: ['111', '100', '110', '100', '111'], F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'], H: ['101', '101', '111', '101', '101'], I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'], K: ['101', '101', '110', '101', '101'], L: ['100', '100', '100', '100', '111'],
  M: ['10001', '11011', '10101', '10001', '10001'], N: ['1001', '1101', '1011', '1001', '1001'], O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'], Q: ['010', '101', '101', '110', '011'], R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'], T: ['111', '010', '010', '010', '010'], U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'], W: ['10001', '10001', '10101', '11011', '10001'], X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'], Z: ['111', '001', '010', '100', '111'],
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['110', '001', '010', '100', '111'],
  3: ['110', '001', '010', '001', '110'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '110', '001', '110'],
  6: ['011', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '110'],
  '&': ['010', '101', '010', '101', '011'], ':': ['0', '1', '0', '1', '0'], '.': ['0', '0', '0', '0', '1'],
  "'": ['1', '1', '0', '0', '0'], '-': ['000', '000', '111', '000', '000'], ' ': ['00', '00', '00', '00', '00'],
  '?': ['110', '001', '010', '000', '010'], '!': ['1', '1', '1', '0', '1'], '/': ['001', '001', '010', '100', '100'],
  '+': ['000', '010', '111', '010', '000'],
};
const glyph = (ch) => GLYPHS[ch] ?? GLYPHS['?'];

function tinyWidth(str) {
  let w = 0;
  for (const ch of str.toUpperCase()) w += glyph(ch)[0].length + 1;
  return Math.max(0, w - 1);
}

const tinyCache = new Map();
/** A word in the tiny font, as a canvas. */
function tiny(str, color) {
  const key = `${str}|${color}`;
  let c = tinyCache.get(key);
  if (c) return c;
  const s = str.toUpperCase();
  const made = makeCanvas(Math.max(1, tinyWidth(s)), 5);
  let x = 0;
  for (const ch of s) {
    const rows = glyph(ch);
    rows.forEach((row, y) => [...row].forEach((bit, i) => bit === '1' && px(made.g, x + i, y, color)));
    x += rows[0].length + 1;
  }
  c = made.c;
  tinyCache.set(key, c);
  return c;
}

/** Long names on two lines when one line won't fit the wall. */
function plaqueLines(name, room) {
  const one = name.toUpperCase();
  if (tinyWidth(one) <= room) return [one];
  const words = one.split(' ');
  let best = [one];
  let bestW = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    const w = Math.max(tinyWidth(a), tinyWidth(b));
    if (w < bestW) {
      bestW = w;
      best = [a, b];
    }
  }
  return best;
}

// ------------------------------------------------------------ colours

function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, t) {
  const x = hex(a);
  const y = hex(b);
  const m = x.map((v, i) => Math.round(v + (y[i] - v) * t));
  return `#${m.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

// Floors and walls, a different one for each room.
const FINISH = ['wood', 'carpet', 'tile', 'check', 'carpet', 'wood'];
const WALLS = [
  ['#3a3f5c', '#4a5070', '#5c6386'],
  ['#3c4a52', '#4c5e68', '#62767f'],
  ['#4a3c52', '#5e4c68', '#76627f'],
  ['#3f4a3c', '#505e4c', '#677a62'],
];

// ------------------------------------------------------------ sprites

/** A machine, standing on the floor. Returns { c, w, h, leds: [{x, y}] , screen? }. */
function machineSprite(shape, kind) {
  const leds = [];
  let screen = null;
  let w, h, draw;
  if (shape === 'rack') {
    const col = RACK[kind] ?? RACK.default;
    const [d0, d1, d2] = col.body;
    w = 14;
    h = 17;
    draw = (g) => {
      rect(g, 0, 0, 14, 17, d1);
      rect(g, 0, 0, 14, 2, d2);
      rect(g, 0, 2, 1, 15, d2);
      rect(g, 13, 2, 1, 15, d0);
      rect(g, 0, 15, 14, 2, d0);
      rect(g, 2, 0, 10, 1, col.accent);
      for (let i = 0; i < 4; i++) {
        const y = 3 + i * 3;
        rect(g, 2, y, 10, 2, PAL.ink);
        rect(g, 3, y, 5, 1, d0);
        leds.push({ x: 10, y });
      }
      if (kind === 'storage') for (let i = 0; i < 4; i++) rect(g, 3, 4 + i * 3, 5, 1, col.body[2]);
      if (kind === 'ai') rect(g, 3, 13, 8, 1, col.accent);
      if (kind === 'mail') {
        rect(g, 4, 13, 6, 1, col.accent);
      }
    };
  } else if (shape === 'db') {
    w = 14;
    h = 15;
    draw = (g) => {
      rect(g, 1, 2, 12, 11, PAL.metal1);
      rect(g, 0, 3, 14, 9, PAL.metal1);
      rect(g, 1, 2, 2, 11, PAL.metal2);
      rect(g, 2, 0, 10, 4, PAL.metal3);
      rect(g, 1, 1, 12, 2, PAL.metal3);
      rect(g, 1, 6, 12, 1, PAL.metal0);
      rect(g, 1, 9, 12, 1, PAL.metal0);
      rect(g, 2, 12, 10, 3, PAL.metal0);
      leds.push({ x: 10, y: 7 }, { x: 10, y: 10 });
    };
  } else if (shape === 'laptop') {
    w = 18;
    h = 15;
    screen = { x: 4, y: 0, w: 10, h: 6 };
    draw = (g) => {
      // A little side table with the laptop open on it, screen to us.
      rect(g, 0, 8, 18, 3, PAL.wood2);
      rect(g, 0, 8, 18, 1, PAL.wood3);
      rect(g, 0, 11, 18, 1, PAL.wood0);
      rect(g, 1, 12, 2, 3, PAL.wood0);
      rect(g, 15, 12, 2, 3, PAL.wood0);
      rect(g, 3, 0, 12, 8, PAL.metal1);
      rect(g, 4, 1, 10, 6, PAL.screen);
      rect(g, 2, 8, 14, 2, PAL.metal2);
    };
  } else if (shape === 'tower') {
    w = 9;
    h = 13;
    draw = (g) => {
      rect(g, 0, 0, 9, 13, PAL.metal1);
      rect(g, 0, 0, 9, 1, PAL.metal2);
      rect(g, 2, 2, 5, 1, PAL.ink);
      rect(g, 2, 4, 5, 1, PAL.ink);
      leds.push({ x: 2, y: 9 });
    };
  } else if (shape === 'router') {
    w = 14;
    h = 10;
    draw = (g) => {
      rect(g, 2, 0, 1, 5, PAL.metal3);
      rect(g, 11, 0, 1, 5, PAL.metal3);
      rect(g, 0, 5, 14, 5, PAL.metal1);
      rect(g, 0, 5, 14, 1, PAL.metal2);
      for (let i = 0; i < 4; i++) leds.push({ x: 2 + i * 3, y: 7 });
    };
  } else {
    // A till.
    w = 12;
    h = 11;
    screen = { x: 2, y: 1, w: 8, h: 3 };
    draw = (g) => {
      rect(g, 1, 0, 10, 5, PAL.metal1);
      rect(g, 2, 1, 8, 3, PAL.screen);
      rect(g, 0, 6, 12, 5, PAL.metal2);
      rect(g, 2, 7, 8, 2, PAL.metal0);
    };
  }
  const { c, g } = makeCanvas(w + 2, h + 2);
  g.translate(1, 1);
  draw(g);
  g.setTransform(1, 0, 0, 1, 0, 0);
  outline(c);
  return { c, w: w + 2, h: h + 2, leds: leds.map((l) => ({ x: l.x + 1, y: l.y + 1 })), screen: screen && { ...screen, x: screen.x + 1, y: screen.y + 1 } };
}

/** A person at a desk, seen from behind. kind: 'human' | 'agent' | 'founder'. */
function workerSprite(kind, seed) {
  const r = rng(seed * 31 + 5);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const { c, g } = makeCanvas(14, 13);
  g.translate(1, 1);
  if (kind === 'agent') {
    // A small robot: round metal head, an antenna, a glowing seam down its back.
    rect(g, 5, 0, 1, 2, PAL.metal3);
    rect(g, 3, 2, 6, 5, PAL.metal2);
    rect(g, 3, 2, 6, 1, PAL.metal3);
    rect(g, 2, 3, 1, 3, PAL.metal1);
    rect(g, 9, 3, 1, 3, PAL.metal1);
    rect(g, 1, 7, 10, 4, PAL.metal1);
    rect(g, 1, 7, 10, 1, PAL.metal2);
    rect(g, 5, 8, 2, 3, PAL.cyanD);
  } else {
    const founder = kind === 'founder';
    const hair = founder ? PAL.hair0 : pick(['#120e0c', '#3a2418', '#6b4a2a', '#2a201b', '#c9b48a']);
    const shirt = founder ? '#d9a03a' : pick(['#d9e0ec', '#e0484e', '#2f7dff', '#3ccf86', '#8a5ae0', '#ff8a4a']);
    const skin = pick(['#7c4e34', '#5e3a28', '#a8734f', '#c68a5e']);
    rect(g, 3, 1, 6, 5, hair);
    rect(g, 4, 0, 4, 1, hair);
    if (founder) rect(g, 5, -1, 2, 2, PAL.hair1); // a bun
    rect(g, 2, 3, 1, 2, skin);
    rect(g, 9, 3, 1, 2, skin);
    rect(g, 5, 6, 2, 1, skin);
    rect(g, 1, 7, 10, 4, shirt);
    rect(g, 1, 7, 10, 1, mix(shirt, '#ffffff', 0.25));
    rect(g, 5, 8, 2, 3, mix(shirt, '#000000', 0.2));
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  outline(c);
  return c;
}

const CHAIR = (() => {
  const { c, g } = makeCanvas(14, 7);
  rect(g, 1, 1, 12, 4, '#2a2a3a');
  rect(g, 1, 1, 12, 1, '#3e3e55');
  rect(g, 6, 5, 2, 2, '#1a1a24');
  outline(c);
  return c;
})();

// ------------------------------------------------------------ the map

export class PixelFloor {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ onHost: (key: string) => void, onRoom: (deptId: string, event: MouseEvent) => void, onEmpty?: () => void }} handlers
   */
  constructor(canvas, handlers) {
    this.canvas = canvas;
    this.screen = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d', { alpha: false }));
    this.handlers = handlers;
    this.rooms = new Map(); // dept id -> layout
    this.shells = new Map();
    this.hostRoom = new Map();
    this.hostSpots = new Map(); // host key -> { x, y, w, h, room }
    this.anchors = new Map();
    this.extra = new Set();
    this.opts = { map: null, known: null, intro: false };
    this.pending = [];
    this.lights = new Map(); // room -> when its lights came on
    this.heat = new Map();
    this.pulses = [];
    this.sparks = [];
    this.flash = null; // a room you just clicked
    this.glow = null; // { room, host, until }
    this.selected = null;
    this.hover = null;
    this.time = '';
    this.org = null;
    this.layoutKey = '';
    this.cam = null; // { x, y, z }: the world point in the middle of the view, and device pixels per world pixel
    this.auto = true;
    this.anim = null;
    this.walkers = [];
    this.tip = document.createElement('div');
    this.tip.className = 'pf-tip';
    this.tip.hidden = true;
    canvas.parentElement?.appendChild(this.tip);
    this.bind();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  // ------------------------------------------------------------- scope

  prepare({ map = null, known = null, intro = false } = {}) {
    this.opts = { map, known, intro };
    this.extra.clear();
    this.layoutKey = '';
    this.cam = null;
    this.auto = true;
    this.org = null;
    this.pending = [];
    this.lights.clear();
    this.heat.clear();
    this.pulses = [];
    this.sparks = [];
    this.glow = null;
    this.selected = null;
  }

  scope(org, role) {
    const all = org.departments.map((d) => d.id);
    const wanted = this.opts.map?.rooms;
    if (role === 'predator' || !wanted || wanted.length === 0) return new Set(all);
    return new Set(all.filter((id) => wanted.includes(id) || this.extra.has(id)));
  }

  newRooms(org, role) {
    const known = this.opts.known;
    const scope = this.scope(org, role);
    if (!known) return [...scope];
    return [...scope].filter((id) => !known.includes(id));
  }

  roomOf(hostKey) {
    return this.hostRoom.get(hostKey) ?? null;
  }

  tint(deptId) {
    return this.tints?.get(deptId) ?? 'var(--accent)';
  }

  has(deptId) {
    return this.rooms.has(deptId);
  }

  reveal(deptId) {
    if (!deptId || this.rooms.has(deptId) || !this.org) return null;
    const dept = this.org.departments.find((d) => d.id === deptId);
    if (!dept) return null;
    this.extra.add(deptId);
    this.layoutKey = '';
    this.render(this.org, this.role, { raise: [deptId] });
    if (this.auto) this.fit({ animate: true });
    else this.show([deptId], { animate: true });
    return dept.name;
  }

  get waiting() {
    return this.pending.length > 0;
  }

  // ------------------------------------------------------------- layout

  render(org, role, { raise = [] } = {}) {
    this.hostRoom.clear();
    for (const dept of org.departments) for (const host of dept.hosts) this.hostRoom.set(host.key, dept.id);
    const scope = this.scope(org, role);
    const map = role === 'predator' ? null : this.opts.map;
    const key = JSON.stringify([org.id, role, [...scope], map, org.departments.map((d) => [d.id, d.revealed, d.hosts.map((h) => h.key), d.people.length])]);
    const firstDraw = this.org?.id !== org.id || !this.cam;
    this.org = org;
    this.role = role;
    this.hosts = new Map(org.departments.flatMap((d) => d.hosts.map((h) => [h.key, h])));
    if (key === this.layoutKey) return;
    this.layoutKey = key;
    this.tints = new Map(org.departments.map((d, i) => [d.id, TINTS[i % TINTS.length]]));
    this.build(org, scope, map);

    const holding = (this.opts.intro && firstDraw ? this.newRooms(org, role) : this.pending).filter((id) => this.rooms.has(id));
    this.pending = holding;
    for (const id of raise) this.lightsOn([id], 0);

    if (firstDraw) {
      this.resize();
      const known = holding.length > 0 && holding.length < this.rooms.size ? [...this.rooms.keys()].filter((id) => !holding.includes(id)) : null;
      if (known) this.show(known, { animate: false, tight: true });
      else if (holding.length > 0) this.fit({ animate: false, zoom: 1.6 });
      else this.fit({ animate: false });
    }
  }

  /** Work out where everything goes, then paint the parts that never move. */
  build(org, scope, map) {
    const depts = org.departments;
    const gw = Math.max(...depts.map((d) => d.room.x + d.room.w), 4);
    const gh = Math.max(...depts.map((d) => d.room.y + d.room.h), 4);
    this.WW = gw * CELL + MARGIN * 2;
    this.WH = gh * CELL + MARGIN * 2;
    const rectOf = (d) => ({ x: MARGIN + d.room.x * CELL, y: MARGIN + d.room.y * CELL, w: d.room.w * CELL, h: d.room.h * CELL });

    const open = depts.filter((d) => scope.has(d.id));
    const box = open.length
      ? open.map((d) => d.room).reduce((a, r) => ({ x0: Math.min(a.x0, r.x), y0: Math.min(a.y0, r.y), x1: Math.max(a.x1, r.x + r.w), y1: Math.max(a.y1, r.y + r.h) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity })
      : { x0: 0, y0: 0, x1: 4, y1: 4 };
    const inBox = (r) => r.x >= box.x0 && r.y >= box.y0 && r.x + r.w <= box.x1 && r.y + r.h <= box.y1;
    this.plate = {
      x: MARGIN + box.x0 * CELL - PAD.x,
      y: MARGIN + box.y0 * CELL - PAD.top,
      w: (box.x1 - box.x0) * CELL + PAD.x * 2,
      h: (box.y1 - box.y0) * CELL + PAD.top + PAD.bottom,
    };

    this.rooms.clear();
    this.shells.clear();
    this.hostSpots.clear();
    depts.forEach((d, i) => {
      const lit = scope.has(d.id);
      if (!lit && !inBox(d.room)) return;
      const lay = this.layout(d, rectOf(d), i, org.home === d.id && this.role === 'prey');
      (lit ? this.rooms : this.shells).set(d.id, lay);
      if (lit) for (const h of lay.hosts) this.hostSpots.set(h.key, { x: h.x, y: h.y, w: h.sprite.w, h: h.sprite.h, room: d.id });
    });

    // Outside the walls.
    const outside = map ? (map.outside ?? ['internet', 'partners']) : ['internet', 'partners'];
    const p = this.plate;
    this.anchors.clear();
    if (outside.includes('internet')) this.anchors.set('internet', { x: p.x - 44, y: p.y + p.h - 30 });
    if (outside.includes('partners')) this.anchors.set('partner', { x: p.x + p.w + 44, y: p.y + 30 });
    this.firewall = map?.perimeter ? { x: p.x - 4, y: p.y + p.h - 46 } : null;
    if (this.firewall) this.anchors.set('firewall', { x: this.firewall.x + 3, y: this.firewall.y + 10 });

    // What the camera frames: the building and whatever stands outside it.
    let b = { x0: p.x - 6, y0: p.y - 6, x1: p.x + p.w + 6, y1: p.y + p.h + 8 };
    for (const a of this.anchors.values()) b = { x0: Math.min(b.x0, a.x - 26), y0: Math.min(b.y0, a.y - 22), x1: Math.max(b.x1, a.x + 26), y1: Math.max(b.y1, a.y + 22) };
    this.content = b;

    // People in the corridor along the front.
    this.walkers = [0, 1].map((n) => ({ sprite: workerFront(n + 3), speed: (n ? -1 : 1) * (9 + n * 4), phase: n * 0.37 }));

    this.paint();
  }

  /** Where the furniture, machines and people go in one room. */
  layout(dept, r, index, home) {
    const floorTop = r.y + CAP + WALLH;
    const x0 = r.x + CAP + 3;
    const x1 = r.x + r.w - CAP - 3;
    const hosts = [];
    // Machines stand against the back wall, from the right-hand corner.
    let x = x1;
    let row = 0;
    for (const host of dept.hosts) {
      const shape = SHAPE[host.kind] ?? 'rack';
      const sprite = machineSprite(shape, host.kind);
      if (x - sprite.w < x0 + 34 && hosts.length > 0) {
        // No room left on the wall: a second row, in front.
        row++;
        x = x1;
      }
      x -= sprite.w;
      const base = floorTop + 5 + row * 22;
      hosts.push({ key: host.key, kind: host.kind, shape, sprite, x, y: base - sprite.h, base });
      x -= 3;
    }
    // Desks, one for each person, in a row in front of the machines.
    const people = dept.people.map((p, i) => ({ kind: p.kind === 'agent' ? 'agent' : /founder|director/i.test(p.role ?? '') ? 'founder' : 'human', name: p.name, seed: index * 17 + i }));
    if (home) people.push({ kind: 'you', name: 'You', seed: 0 });
    const floorH = r.y + r.h - floorTop;
    const deskTop = floorTop + 18 + row * 22 + Math.max(0, Math.floor((floorH - 64 - row * 22) / 3));
    const desks = [];
    let dx = x0 + 2;
    let dy = deskTop;
    for (const person of people) {
      if (dx + 22 > x1) {
        dx = x0 + 2;
        dy += 30;
      }
      desks.push({ x: dx, y: dy, person, sprite: person.kind === 'you' ? null : workerSprite(person.kind, person.seed), phase: (person.seed * 0.37) % 1, rate: 3 + ((person.seed * 7) % 5) });
      dx += 25;
    }
    const lines = plaqueLines(dept.name, r.w - 12);
    const pw = Math.max(...lines.map(tinyWidth)) + 6;
    const ph = lines.length * 6 + 4;
    const plaque = { x: r.x + CAP + 4, y: r.y + CAP + 2, w: pw, h: ph, lines };
    const player = home ? { x: desks.at(-1).x + 26, y: r.y + r.h - 5 } : null;
    if (player && player.x + MINI.w > x1) player.x = x1 - MINI.w;
    // Furniture along the front, either side of the door.
    const decor = [];
    const front = r.y + r.h - 4;
    const frontTop = (desks.at(-1)?.y ?? floorTop) + 21;
    if (front - frontTop >= 12) {
      const want = DECOR_BY_ROOM[dept.id] ?? DECOR_CHOICE[index % DECOR_CHOICE.length];
      const door = { x0: r.x + Math.round(r.w / 2) - 10, x1: r.x + Math.round(r.w / 2) + 10 };
      const busy = [door, ...(player ? [{ x0: player.x - 3, x1: player.x + MINI.w + 3 }] : [])];
      const free = (a, b) => busy.every((z) => b <= z.x0 || a >= z.x1);
      let lx = x0 + 15;
      for (const kind of want) {
        const w = DECOR_W[kind];
        let at = lx;
        while (at + w <= x1 - 15 && !free(at, at + w)) at += 2;
        if (at + w > x1 - 15) break;
        decor.push({ kind, x: at, y: front });
        busy.push({ x0: at - 2, x1: at + w + 2 });
        lx = at + w + 4;
      }
    }
    return { id: dept.id, name: dept.name, dept, r, floorTop, x0, x1, hosts, desks, plaque, player, decor, index, home, tint: this.tints.get(dept.id) ?? TINTS[0] };
  }

  // ------------------------------------------------------------- the still parts

  paint() {
    const { c, g } = makeCanvas(this.WW, this.WH);
    this.still = c;
    const frame = makeCanvas(this.WW, this.WH);
    this.frameC = frame.c;
    this.frameG = frame.g;
    this.backdrop(g);
    this.building(g);
    for (const lay of this.shells.values()) this.room(g, lay);
    for (const lay of this.shells.values()) this.dark(g, lay.r, 0.78);
    for (const lay of this.rooms.values()) this.room(g, lay);
    this.outside(g);
  }

  /** The city far below, between the buildings. */
  backdrop(g) {
    rect(g, 0, 0, this.WW, this.WH, '#0b0f22');
    const r = rng(41);
    for (let y = 6; y < this.WH; y += 38) rect(g, 0, y, this.WW, 2, '#10162e');
    for (let x = 10; x < this.WW; x += 54) rect(g, x, 0, 2, this.WH, '#10162e');
    for (let i = 0; i < (this.WW * this.WH) / 260; i++) {
      const x = Math.floor(r() * this.WW);
      const y = Math.floor(r() * this.WH);
      px(g, x, y, r() > 0.8 ? '#4a3f2a' : r() > 0.5 ? '#1f2a52' : '#182042');
    }
  }

  /** The floor plate: a corridor round the rooms, and the outer wall with its windows. */
  building(g) {
    const p = this.plate;
    rect(g, p.x + 4, p.y + 5, p.w, p.h, '#05070f'); // its shadow
    rect(g, p.x, p.y, p.w, p.h, '#2b3048');
    dither(g, p.x, p.y, p.w, p.h, '#30364f');
    // The outer wall: thick, with glass all round.
    const wall = '#4b5272';
    const glass = ['#3e7fb0', '#6cb4e0'];
    rect(g, p.x, p.y, p.w, 4, wall);
    rect(g, p.x, p.y + p.h - 4, p.w, 4, wall);
    rect(g, p.x, p.y, 4, p.h, wall);
    rect(g, p.x + p.w - 4, p.y, 4, p.h, wall);
    for (let x = p.x + 8; x < p.x + p.w - 16; x += 16) {
      rect(g, x, p.y + 1, 10, 2, glass[0]);
      px(g, x + 1, p.y + 1, glass[1]);
      rect(g, x, p.y + p.h - 3, 10, 2, glass[0]);
      px(g, x + 1, p.y + p.h - 3, glass[1]);
    }
    for (let y = p.y + 8; y < p.y + p.h - 16; y += 16) {
      rect(g, p.x + 1, y, 2, 10, glass[0]);
      px(g, p.x + 1, y + 1, glass[1]);
      rect(g, p.x + p.w - 3, y, 2, 10, glass[0]);
      px(g, p.x + p.w - 3, y + 1, glass[1]);
    }
    g.strokeStyle = PAL.ink;
    g.lineWidth = 1;
    g.strokeRect(p.x - 0.5, p.y - 0.5, p.w + 1, p.h + 1);
    // The lift and the stairs, by the front door.
    const lx = p.x + p.w - 30;
    const ly = p.y + p.h - 18;
    rect(g, lx, ly, 18, 12, '#3a4058');
    rect(g, lx + 1, ly + 1, 8, 10, '#8a95b3');
    rect(g, lx + 9, ly + 1, 8, 10, '#7a85a3');
    rect(g, lx + 8, ly + 1, 2, 10, PAL.ink);
    px(g, lx + 19, ly + 5, '#3ccf86');
  }

  /** One room: walls, floor, the plaque with its name, furniture and machines. */
  room(g, lay) {
    const { r, floorTop, index } = lay;
    const finish = FINISH[index % FINISH.length];
    const [w0, w1, w2] = WALLS[index % WALLS.length];
    // Floor.
    const fy = floorTop;
    const fh = r.y + r.h - fy;
    this.floorFinish(g, finish, r.x, fy, r.w, fh, lay.tint, index);
    // A rug in the room's colour under the desks.
    if (lay.desks.length) {
      const d0 = lay.desks[0];
      const d1 = lay.desks.at(-1);
      const rx = d0.x - 3;
      const ry = d0.y - 2;
      const rw = d1.x + 25 - rx;
      const rh = Math.min(r.y + r.h - 6, d1.y + 24) - ry;
      rect(g, rx, ry, rw, rh, mix(lay.tint, '#151826', 0.68));
      dither(g, rx + 1, ry + 1, rw - 2, rh - 2, mix(lay.tint, '#151826', 0.58));
      rect(g, rx + 2, ry + 2, rw - 4, 1, mix(lay.tint, '#151826', 0.45));
      rect(g, rx + 2, ry + rh - 3, rw - 4, 1, mix(lay.tint, '#151826', 0.45));
    }
    // The back wall, face on.
    const wy = r.y + CAP;
    rect(g, r.x, wy, r.w, WALLH, w1);
    rect(g, r.x, wy, r.w, 1, w2);
    for (let x = r.x + 6; x < r.x + r.w; x += 12) rect(g, x, wy + 2, 1, WALLH - 6, mix(w1, w0, 0.4));
    rect(g, r.x, wy + WALLH - 3, r.w, 3, w0); // skirting
    rect(g, r.x, wy + WALLH, r.w, 1, '#0b0d14');
    // The name on a plaque, in the room's colour.
    const pl = lay.plaque;
    rect(g, pl.x, pl.y, pl.w, pl.h, PAL.ink);
    rect(g, pl.x + 1, pl.y + 1, pl.w - 2, pl.h - 2, '#151a2c');
    rect(g, pl.x + 1, pl.y + 1, 1, pl.h - 2, lay.tint);
    pl.lines.forEach((line, i) => g.drawImage(tiny(line, '#f4f6fb'), pl.x + 4, pl.y + 3 + i * 6));
    // Things on the wall, in the gap between the plaque and the machines.
    const left = lay.hosts.filter((h) => h.base < floorTop + 10).reduce((m, h) => Math.min(m, h.x), lay.x1);
    this.wallThings(g, lay, pl.x + pl.w + 4, left - 3, wy);
    // The tops of the walls, seen from above, with a door in the front one.
    const cap = '#5a6384';
    rect(g, r.x, r.y, r.w, CAP, cap);
    rect(g, r.x, r.y, CAP, r.h, cap);
    rect(g, r.x + r.w - CAP, r.y, CAP, r.h, cap);
    rect(g, r.x, r.y + r.h - CAP, r.w, CAP, cap);
    const door = { x: r.x + Math.round(r.w / 2) - 7, w: 14 };
    rect(g, door.x, r.y + r.h - CAP, door.w, CAP, this.floorColour(finish, lay.tint));
    rect(g, door.x - 1, r.y + r.h - CAP - 1, 1, CAP + 1, '#8a93b4');
    rect(g, door.x + door.w, r.y + r.h - CAP - 1, 1, CAP + 1, '#8a93b4');
    // Furniture: desks, then the machines on top of the wall's foot.
    for (const d of lay.desks) this.desk(g, d);
    for (const h of lay.hosts) g.drawImage(h.sprite.c, h.x, h.y);
    for (const d of lay.decor) this.decor(g, d.kind, d.x, d.y, lay);
    // A plant in a front corner.
    if (r.w >= CELL * 3) this.plant(g, r.x + 4, r.y + r.h - 4, index);
    if (lay.home) this.plant(g, r.x + r.w - 15, r.y + r.h - 4, index + 1);
    g.strokeStyle = PAL.ink;
    g.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  }

  floorColour(finish, tint) {
    if (finish === 'wood') return PAL.wood1;
    if (finish === 'carpet') return mix(tint, '#1f2236', 0.78);
    if (finish === 'tile') return '#4a5068';
    return '#3a3f58';
  }

  floorFinish(g, finish, x, y, w, h, tint, seed) {
    const base = this.floorColour(finish, tint);
    rect(g, x, y, w, h, base);
    if (finish === 'wood') {
      const r = rng(seed + 3);
      for (let j = 0; j < h; j += 4) {
        rect(g, x, y + j, w, 1, PAL.wood0);
        for (let i = Math.floor(r() * 16); i < w; i += 16 + Math.floor(r() * 10)) rect(g, x + i, y + j + 1, 1, 3, PAL.wood0);
        if (j % 8 === 0) rect(g, x, y + j + 1, w, 1, mix(PAL.wood1, PAL.wood2, 0.5));
      }
    } else if (finish === 'carpet') {
      dither(g, x, y, w, h, mix(tint, '#1f2236', 0.7));
    } else if (finish === 'tile') {
      for (let j = 0; j < h; j += 8) rect(g, x, y + j, w, 1, '#3a3f55');
      for (let i = 0; i < w; i += 8) rect(g, x + i, y, 1, h, '#3a3f55');
      for (let j = 1; j < h; j += 8) for (let i = 1; i < w; i += 8) px(g, x + i, y + j, '#5a6080');
    } else {
      for (let j = 0; j < h; j += 7) for (let i = (j / 7) % 2 ? 7 : 0; i < w; i += 14) rect(g, x + i, y + j, 7, 7, '#454b66');
    }
  }

  wallThings(g, lay, from, to, wy) {
    let x = from;
    const r = rng(lay.index * 13 + 2);
    const order = lay.home ? ['clock', 'board', 'poster'] : r() > 0.5 ? ['window', 'poster', 'board'] : ['board', 'window', 'shelf'];
    for (const kind of order) {
      const w = { clock: 22, board: 24, poster: 10, window: 20, shelf: 18 }[kind];
      if (x + w > to) continue;
      if (kind === 'clock') {
        // A digital clock: the time goes on it as the round runs.
        rect(g, x, wy + 4, 22, 9, PAL.ink);
        rect(g, x + 1, wy + 5, 20, 7, '#0a1a12');
        lay.clock = { x: x + 2, y: wy + 6 };
      } else if (kind === 'board') {
        rect(g, x, wy + 3, 24, 13, '#9aa3bb');
        rect(g, x + 1, wy + 4, 22, 11, '#eef1f7');
        rect(g, x + 3, wy + 6, 10, 1, '#2f7dff');
        rect(g, x + 3, wy + 8, 14, 1, '#e0484e');
        rect(g, x + 3, wy + 10, 7, 1, '#2f7dff');
        rect(g, x + 14, wy + 10, 6, 3, '#3ccf86');
        rect(g, x + 2, wy + 16, 20, 1, '#5c6683');
      } else if (kind === 'poster') {
        const col = ['#e0484e', '#2f7dff', '#ffd447', '#3ccf86'][Math.floor(r() * 4)];
        rect(g, x, wy + 3, 10, 13, PAL.ink);
        rect(g, x + 1, wy + 4, 8, 11, col);
        rect(g, x + 2, wy + 6, 6, 4, '#f4f6fb');
        rect(g, x + 2, wy + 12, 6, 1, '#f4f6fb');
      } else if (kind === 'window') {
        rect(g, x, wy + 3, 20, 13, '#2a2f45');
        rect(g, x + 1, wy + 4, 18, 11, '#7fc4ec');
        dither(g, x + 1, wy + 10, 18, 5, '#a8dcf4');
        rect(g, x + 4, wy + 6, 5, 2, '#f4f6fb');
        rect(g, x + 10, wy + 4, 1, 11, '#2a2f45');
        rect(g, x + 1, wy + 9, 18, 1, '#2a2f45');
      } else if (kind === 'shelf') {
        rect(g, x, wy + 10, 18, 2, PAL.wood2);
        ['#e0484e', '#2f7dff', '#ffd447', '#8a5ae0', '#3ccf86'].forEach((col, i) => rect(g, x + 2 + i * 3, wy + 4 + (i % 2), 2, 6 - (i % 2), col));
      }
      x += w + 5;
    }
  }

  desk(g, d) {
    const { x, y } = d;
    // Monitor (its screen is drawn live), on a stand.
    rect(g, x + 5, y - 9, 13, 9, PAL.ink);
    rect(g, x + 6, y - 8, 11, 7, PAL.screen);
    rect(g, x + 10, y - 1, 3, 2, PAL.metal1);
    // The desk top and its front.
    rect(g, x - 1, y, 25, 7, PAL.ink);
    rect(g, x, y, 23, 6, PAL.wood2);
    rect(g, x, y, 23, 1, PAL.wood3);
    rect(g, x, y + 6, 23, 3, PAL.wood0);
    rect(g, x + 1, y + 9, 2, 3, PAL.wood0);
    rect(g, x + 20, y + 9, 2, 3, PAL.wood0);
    rect(g, x + 7, y + 3, 9, 2, '#c9cfdd'); // keyboard
    rect(g, x + 18, y + 3, 2, 2, '#e9ecf3'); // a mug
    if (d.person.kind === 'you') {
      // Your desk: an empty chair, a fresh name card.
      g.drawImage(CHAIR, x + 4, y + 10);
      rect(g, x + 1, y + 2, 4, 3, '#f4f6fb');
      px(g, x + 2, y + 3, '#2f7dff');
    }
  }

  /** Furniture standing on the floor, its feet at y. */
  decor(g, kind, x, y, lay) {
    const { c, g: d } = makeCanvas(DECOR_W[kind] + 2, 20);
    const b = 18; // the feet, inside the little canvas
    d.translate(1, 0);
    if (kind === 'meeting') {
      // A round table with chairs.
      rect(d, 4, b - 13, 6, 3, '#2a2a3a');
      rect(d, 14, b - 13, 6, 3, '#2a2a3a');
      rect(d, 0, b - 10, 24, 6, PAL.wood2);
      rect(d, 1, b - 11, 22, 1, PAL.wood3);
      rect(d, 0, b - 4, 24, 2, PAL.wood0);
      rect(d, 6, b - 9, 5, 3, '#f4f6fb');
      rect(d, 15, b - 8, 3, 2, '#e9ecf3');
      rect(d, 4, b - 2, 6, 2, '#2a2a3a');
      rect(d, 14, b - 2, 6, 2, '#2a2a3a');
    } else if (kind === 'cabinet') {
      rect(d, 0, b - 14, 9, 14, PAL.metal2);
      rect(d, 0, b - 14, 9, 1, PAL.metal3);
      for (let i = 0; i < 3; i++) {
        rect(d, 1, b - 12 + i * 4, 7, 3, PAL.metal1);
        rect(d, 3, b - 11 + i * 4, 3, 1, PAL.metal3);
      }
    } else if (kind === 'cooler') {
      rect(d, 1, b - 16, 5, 6, '#7fc4ec');
      rect(d, 1, b - 16, 2, 6, '#b8e4fa');
      rect(d, 0, b - 10, 7, 10, '#d9dde8');
      rect(d, 0, b - 10, 7, 1, '#f4f6fb');
      px(d, 2, b - 7, '#2f7dff');
      px(d, 4, b - 7, '#e0484e');
    } else if (kind === 'printer') {
      rect(d, 0, b - 6, 14, 6, PAL.metal1);
      rect(d, 0, b - 10, 14, 5, '#d9dde8');
      rect(d, 0, b - 10, 14, 1, '#f4f6fb');
      rect(d, 3, b - 12, 8, 2, '#f4f6fb');
      rect(d, 2, b - 7, 10, 1, PAL.ink);
      px(d, 12, b - 9, '#3ccf86');
    } else if (kind === 'sofa') {
      const col = mix(lay.tint, '#2a2a3a', 0.45);
      rect(d, 0, b - 11, 26, 5, mix(col, '#ffffff', 0.12));
      rect(d, 0, b - 7, 26, 5, col);
      rect(d, 0, b - 11, 3, 9, mix(col, '#000000', 0.2));
      rect(d, 23, b - 11, 3, 9, mix(col, '#000000', 0.2));
      rect(d, 1, b - 2, 2, 2, PAL.ink);
      rect(d, 23, b - 2, 2, 2, PAL.ink);
    } else if (kind === 'coffee') {
      rect(d, 0, b - 8, 16, 8, PAL.wood1);
      rect(d, 0, b - 8, 16, 1, PAL.wood3);
      rect(d, 2, b - 15, 7, 7, PAL.metal1);
      rect(d, 3, b - 14, 5, 2, PAL.metal3);
      rect(d, 4, b - 10, 2, 2, '#e9ecf3');
      rect(d, 11, b - 10, 2, 2, '#e0484e');
      rect(d, 13, b - 10, 2, 2, '#2f7dff');
    } else if (kind === 'bins') {
      rect(d, 0, b - 8, 5, 8, '#3a7a4a');
      rect(d, 6, b - 8, 5, 8, '#3a5a9a');
      rect(d, 0, b - 8, 5, 1, '#5aa06a');
      rect(d, 6, b - 8, 5, 1, '#5a7aba');
    }
    d.setTransform(1, 0, 0, 1, 0, 0);
    outline(c);
    g.drawImage(c, x - 1, y - b);
  }

  plant(g, x, y, seed) {
    const r = rng(seed * 5 + 1);
    rect(g, x + 2, y - 5, 7, 5, PAL.pot1);
    rect(g, x + 2, y - 5, 7, 1, PAL.pot0);
    for (let i = 0; i < 9; i++) {
      const lx = x + Math.floor(r() * 10);
      const ly = y - 6 - Math.floor(r() * 8);
      rect(g, lx, ly, 2, 2, i % 3 ? PAL.leaf1 : PAL.leaf2);
    }
    px(g, x + 5, y - 13, PAL.leaf2);
  }

  /** Lights off: the room darkened, its shapes still there. */
  dark(g, r, amount) {
    g.save();
    g.globalAlpha = amount;
    g.fillStyle = '#05070f';
    g.fillRect(r.x, r.y, r.w, r.h);
    g.restore();
  }

  outside(g) {
    const net = this.anchors.get('internet');
    if (net) {
      const { x, y } = net;
      // A globe.
      for (let j = -9; j <= 9; j++) {
        const half = Math.floor(Math.sqrt(81 - j * j + 6));
        rect(g, x - half, y + j, half * 2 + 1, 1, '#1d5aa0');
      }
      rect(g, x - 4, y - 6, 5, 4, '#3ccf86');
      rect(g, x + 2, y - 1, 5, 5, '#3ccf86');
      rect(g, x - 6, y + 3, 3, 3, '#3ccf86');
      rect(g, x - 9, y, 19, 1, '#4a8ac0');
      rect(g, x, y - 9, 1, 19, '#4a8ac0');
      g.drawImage(tiny('INTERNET', '#9fc3ff'), x - 15, y + 13);
    }
    const partner = this.anchors.get('partner');
    if (partner) {
      const { x, y } = partner;
      rect(g, x - 12, y - 10, 10, 18, '#3a4058');
      rect(g, x - 1, y - 6, 12, 14, '#4b5272');
      for (let j = 0; j < 4; j++) {
        rect(g, x - 10, y - 8 + j * 4, 2, 2, PAL.litY);
        rect(g, x - 6, y - 8 + j * 4, 2, 2, PAL.litY);
        if (j < 3) rect(g, x + 2, y - 4 + j * 4, 2, 2, PAL.litB), rect(g, x + 6, y - 4 + j * 4, 2, 2, PAL.litB);
      }
      g.drawImage(tiny('PARTNERS', '#c9b0ff'), x - 15, y + 12);
    }
    if (this.firewall) {
      const { x, y } = this.firewall;
      for (let j = 0; j < 7; j++) {
        rect(g, x, y + j * 4, 7, 4, '#8a3a2a');
        rect(g, x, y + j * 4, 7, 1, '#b0503a');
        px(g, x + (j % 2 ? 2 : 5), y + j * 4 + 1, '#5a2418');
      }
      g.strokeStyle = PAL.ink;
      g.strokeRect(x - 0.5, y - 0.5, 8, 29);
      g.drawImage(tiny('FIREWALL', '#ffb38a'), x - 36, y + 31);
    }
  }

  // ------------------------------------------------------------- every frame

  loop() {
    requestAnimationFrame(this.loop);
    if (!this.still || !this.canvas.isConnected || this.canvas.offsetParent === null || document.hidden) return;
    const t = now();
    this.step(t);
    const g = this.frameG;
    g.drawImage(this.still, 0, 0);
    this.live(g, t);
    this.blit();
  }

  /** Move the camera along, and the free part of the screen with it. */
  step(t) {
    const goal = this.viewGoal();
    const v = this.viewNow();
    if (this.view !== null || this.viewTarget) {
      const k = 1 - Math.exp(-(t - (this.lastStep ?? t)) * 14);
      const next = { x: v.x + (goal.x - v.x) * k, y: v.y + (goal.y - v.y) * k, w: v.w + (goal.w - v.w) * k, h: v.h + (goal.h - v.h) * k };
      const done = Math.abs(next.x - goal.x) + Math.abs(next.y - goal.y) + Math.abs(next.w - goal.w) + Math.abs(next.h - goal.h) < 1;
      this.view = done ? (this.viewTarget ? { ...goal } : null) : next;
    }
    this.lastStep = t;
    const a = this.anim;
    if (!a) return;
    const k = Math.min(1, (t - a.t0) / a.dur);
    const e = ease(k);
    const lz = Math.log(a.from.z) + (Math.log(a.to.z) - Math.log(a.from.z)) * e;
    this.cam = { x: a.from.x + (a.to.x - a.from.x) * e, y: a.from.y + (a.to.y - a.from.y) * e, z: Math.exp(lz) };
    if (k >= 1) {
      this.cam = { ...a.to };
      this.anim = null;
    }
  }

  blit() {
    const s = this.screen;
    const W = this.canvas.width;
    const H = this.canvas.height;
    s.imageSmoothingEnabled = false;
    s.fillStyle = '#0b0f22';
    s.fillRect(0, 0, W, H);
    const { ox, oy, z } = this.origin();
    if (Math.abs(z - Math.round(z)) < 1e-3 && z >= 1) {
      s.drawImage(this.frameC, ox, oy, this.WW * z, this.WH * z);
      return;
    }
    // Between whole sizes: blow the visible part up to the next whole size with
    // hard edges, then scale that down smoothly. Every pixel stays square and even.
    const k = Math.max(1, Math.ceil(z));
    const x0 = Math.max(0, Math.floor(-ox / z));
    const y0 = Math.max(0, Math.floor(-oy / z));
    const x1 = Math.min(this.WW, Math.ceil((W - ox) / z));
    const y1 = Math.min(this.WH, Math.ceil((H - oy) / z));
    const sw = x1 - x0;
    const sh = y1 - y0;
    if (sw <= 0 || sh <= 0) return;
    if (!this.up || this.up.c.width < sw * k || this.up.c.height < sh * k) {
      this.up = makeCanvas(Math.max(sw * k, this.up?.c.width ?? 0), Math.max(sh * k, this.up?.c.height ?? 0));
    }
    const u = this.up.g;
    u.imageSmoothingEnabled = false;
    u.drawImage(this.frameC, x0, y0, sw, sh, 0, 0, sw * k, sh * k);
    s.imageSmoothingEnabled = true;
    s.imageSmoothingQuality = 'medium';
    s.drawImage(this.up.c, 0, 0, sw * k, sh * k, ox + x0 * z, oy + y0 * z, sw * z, sh * z);
  }

  /** Where the world's (0, 0) lands on the screen, snapped to whole pixels. */
  origin() {
    const cam = this.cam ?? { x: this.WW / 2, y: this.WH / 2, z: 1 };
    const z = cam.z;
    const v = this.viewNow();
    return { ox: Math.round(v.x + v.w / 2 - cam.x * z), oy: Math.round(v.y + v.h / 2 - cam.y * z), z };
  }

  /** Everything that moves: screens, people, lights, alarms, sparks, pointers. */
  live(g, t) {
    const org = this.org;
    if (!org) return;
    // People walking along the corridor in front of the rooms.
    const p = this.plate;
    const lane = p.y + p.h - 6;
    const span = p.w - 60;
    for (const w of this.walkers) {
      const d = (((t * w.speed) / span + w.phase) % 2 + 2) % 2;
      const along = d < 1 ? d : 2 - d;
      const dir = (d < 1 ? 1 : -1) * Math.sign(w.speed);
      const x = Math.round(p.x + 12 + along * span);
      const f = w.sprite[Math.floor(t * 6) % 2];
      if (dir >= 0) g.drawImage(f, x, lane - f.height);
      else {
        g.save();
        g.translate(x + f.width, lane - f.height);
        g.scale(-1, 1);
        g.drawImage(f, 0, 0);
        g.restore();
      }
    }

    for (const lay of this.rooms.values()) this.liveRoom(g, lay, t);
    for (const lay of this.shells.values()) {
      // A slow red light shows a room with an alert even with its lights off.
      if (this.heat.get(lay.id)) this.siren(g, lay, t);
    }

    // Lights coming on, and rooms still waiting for the intro.
    for (const id of this.pending) {
      const lay = this.rooms.get(id);
      if (lay) this.dark(g, lay.r, 0.82);
    }
    for (const [id, at] of this.lights) {
      const lay = this.rooms.get(id);
      const k = t - at;
      if (!lay || k > 1.6) {
        if (k > 1.6) this.lights.delete(id);
        continue;
      }
      if (k < 0) {
        this.dark(g, lay.r, 0.82);
        continue;
      }
      // Fluorescent tubes: a flicker, then on.
      const flick = [0.82, 0.2, 0.82, 0.5, 0.82, 0.1, 0.3, 0][Math.min(7, Math.floor(k / 0.07))];
      if (flick > 0) this.dark(g, lay.r, flick);
      if (k > 0.4) this.frame(g, lay.r, lay.tint, Math.floor(k * 10) % 2 === 0);
    }

    // An alert just landed: the room flashes in its severity's colour.
    this.pulses = this.pulses.filter((pl) => t - pl.at < pl.dur);
    for (const pl of this.pulses) {
      const lay = this.rooms.get(pl.room);
      if (!lay || Math.floor((t - pl.at) * 4) % 2) continue;
      g.save();
      g.globalAlpha = 0.22;
      g.fillStyle = SEV_COL[pl.severity] ?? SEV_COL.medium;
      g.fillRect(lay.r.x, lay.r.y, lay.r.w, lay.r.h);
      g.restore();
    }

    // Traffic.
    this.sparks = this.sparks.filter((sp) => t - sp.at < sp.dur + 0.4);
    for (const sp of this.sparks) this.drawSpark(g, sp, t);

    // The firewall's flames.
    if (this.firewall) {
      const { x, y } = this.firewall;
      for (let i = 0; i < 3; i++) {
        const h = 2 + ((Math.floor(t * 8) + i * 2) % 3);
        rect(g, x + 1 + i * 2, y - h, 2, h, i === 1 ? '#ffd447' : '#ff8a4a');
      }
    }

    // You clicked a room: its edges blink once.
    if (this.flash && t - this.flash.at < 0.5) {
      const lay = this.rooms.get(this.flash.room);
      if (lay && Math.floor((t - this.flash.at) * 8) % 2 === 0) this.frame(g, lay.r, '#f4f6fb', true);
    }

    // Hover.
    if (this.hover?.host) {
      const s = this.hostSpots.get(this.hover.host);
      if (s && this.selected !== this.hover.host) this.brackets(g, s, '#c9d4ff', 0);
    } else if (this.hover?.room && this.rooms.has(this.hover.room)) {
      const lay = this.rooms.get(this.hover.room);
      this.frame(g, lay.r, mix(lay.tint, '#ffffff', 0.4), false);
    }

    // The machine you have open.
    if (this.selected) {
      const s = this.hostSpots.get(this.selected);
      if (s) this.brackets(g, s, '#f4f6fb', Math.floor(t * 3) % 2);
    }

    // "Show me": blinking yellow corners and a bouncing arrow.
    if (this.glow && t < this.glow.until) {
      const on = Math.floor(t * 4) % 3 !== 2;
      const bob = Math.round(Math.abs(Math.sin(t * 6)) * 3);
      if (this.glow.room && this.rooms.has(this.glow.room)) {
        const lay = this.rooms.get(this.glow.room);
        if (on) this.frame(g, lay.r, YELLOW, true, 2);
        if (!this.glow.host) this.arrow(g, lay.plaque.x + Math.floor(lay.plaque.w / 2), lay.r.y - 2 - bob);
      }
      if (this.glow.host && this.hostSpots.has(this.glow.host)) {
        const s = this.hostSpots.get(this.glow.host);
        if (on) this.brackets(g, s, YELLOW, 1);
        this.arrow(g, s.x + Math.floor(s.w / 2), s.y - 3 - bob);
      }
    } else if (this.glow) {
      this.glow = null;
    }
  }

  liveRoom(g, lay, t) {
    const lit = !this.pending.includes(lay.id);
    // Screens.
    for (const d of lay.desks) {
      const sx = d.x + 6;
      const sy = d.y - 8;
      if (d.person.kind === 'you') {
        // Your screen saver, waiting for you.
        const k = Math.floor(t * 2) % 8;
        px(g, sx + 1 + k, sy + 3, '#3a6aa0');
        continue;
      }
      this.code(g, sx, sy, 11, 7, t * d.rate + d.phase * 10, d.person.kind === 'agent' ? 1 : 0, lay.index + d.phase);
    }
    // People at work: a little bob as they type, the agents' antennas blink.
    for (const d of lay.desks) {
      if (!d.sprite) continue;
      const typing = Math.floor(t * d.rate + d.phase * 7) % 2;
      const bob = d.person.kind === 'agent' ? Math.round(Math.sin(t * 2.4 + d.phase * 6)) : typing;
      g.drawImage(d.sprite, d.x + 4, d.y + 3 + bob);
      if (d.person.kind === 'agent') {
        const blink = Math.floor(t * 1.5 + d.phase * 3) % 3 === 0;
        px(g, d.x + 4 + 6, d.y + 3 + bob, blink ? '#7dffb0' : '#2f8a56');
      }
      g.drawImage(CHAIR, d.x + 4, d.y + 11);
    }
    // You, by your desk.
    if (lay.player) {
      const blink = (t % 3.4) < 0.12;
      const sel = this.selected ? this.hostSpots.get(this.selected) : null;
      const look = sel ? { x: Math.sign(sel.x - lay.player.x), y: sel.y < lay.player.y - 30 ? 1 : 0 } : { x: Math.sin(t * 0.5) > 0.6 ? 1 : 0, y: 0 };
      const mini = drawMini({ legs: 'stand', box: false, look, face: blink ? 'blink' : 'smile', bob: Math.floor(t * 1.6) % 2 });
      g.drawImage(mini, lay.player.x, lay.player.y - MINI.feetY);
    }
    // Machines: blinking lights, their state, and any alerts on them.
    for (const hs of lay.hosts) {
      const host = this.hosts.get(hs.key);
      if (!host) continue;
      const down = host.status === 'down' || host.status === 'encrypted';
      hs.sprite.leds.forEach((l, i) => {
        const on = Math.floor(t * (2 + ((i * 7 + hs.x) % 5)) + i) % 3 !== 0;
        const col = down ? '#ff3b4e' : host.status === 'rebuilding' ? '#7fd8ff' : on ? (i % 3 === 2 ? '#ffd447' : '#3ccf86') : '#1a3a28';
        rect(g, hs.x + l.x, hs.y + l.y, 2, 1, col);
      });
      if (hs.sprite.screen) {
        const sc = hs.sprite.screen;
        if (down) rect(g, hs.x + sc.x, hs.y + sc.y, sc.w, sc.h, '#3a0a12');
        else this.code(g, hs.x + sc.x, hs.y + sc.y, sc.w, sc.h, t * 3, 0, hs.x);
      }
      if (host.critical) {
        // A gold tag: business critical.
        rect(g, hs.x - 1, hs.base - 4, 3, 3, PAL.ink);
        px(g, hs.x, hs.base - 3, '#ffd447');
      }
      if (down) {
        for (let i = 0; i < 5; i++) {
          px(g, hs.x + 4 + i, hs.y + 4 + i, '#ff3b4e');
          px(g, hs.x + 8 - i, hs.y + 4 + i, '#ff3b4e');
        }
        // Smoke.
        const k = (t * 0.8) % 1;
        dither(g, hs.x + 4, Math.round(hs.y - 4 - k * 8), 5, 3, '#5c6683', Math.floor(t * 4) % 2);
      }
      if (host.status === 'isolated') {
        // Hazard tape round its feet.
        for (let i = 0; i < hs.sprite.w + 4; i++) px(g, hs.x - 2 + i, hs.base + 1, (Math.floor(i / 2) + Math.floor(t * 4)) % 2 ? '#ffd447' : PAL.ink);
      }
      if (host.status === 'rebuilding') {
        const k = (t * 0.6) % 1;
        rect(g, hs.x + 1, hs.base + 1, Math.round((hs.sprite.w - 2) * k), 1, '#7fd8ff');
      }
      if (host.alerts > 0) this.badge(g, hs.x + hs.sprite.w - 4, hs.y - 9 - Math.round(Math.abs(Math.sin(t * 5)) * 2), host.alerts);
    }
    // The clock on your wall.
    if (lay.clock && this.time) g.drawImage(tiny(this.time.slice(0, 5), '#3ccf86'), lay.clock.x + 1, lay.clock.y);
    // Alarm: a red light turning on the wall, and a red wash.
    const sev = this.heat.get(lay.id);
    if (sev && lit) this.siren(g, lay, t);
  }

  siren(g, lay, t) {
    const sev = this.heat.get(lay.id);
    const col = SEV_COL[sev] ?? SEV_COL.medium;
    const x = lay.r.x + lay.r.w - 9;
    const y = lay.r.y + 3;
    const on = Math.floor(t * 3) % 2 === 0;
    rect(g, x - 1, y - 1, 6, 5, PAL.ink);
    rect(g, x, y, 4, 3, on ? col : mix(col, '#000000', 0.6));
    if (on) {
      g.save();
      g.globalAlpha = sev === 'critical' || sev === 'high' ? 0.14 : 0.08;
      g.fillStyle = col;
      g.fillRect(lay.r.x, lay.r.y, lay.r.w, lay.r.h);
      g.restore();
    }
  }

  /** Lines of code on a screen, scrolling. */
  code(g, x, y, w, h, k, style, seed) {
    const cols = style ? ['#35d0e0', '#7dffb0', '#1a7f8c'] : ['#3be3a0', '#4cc3ff', '#7d8aa3', '#ffd27a'];
    const off = Math.floor(k);
    for (let row = 0; row < h; row += 2) {
      const n = row / 2 + off;
      const len = 2 + ((n * 7 + Math.floor(seed * 13)) % (w - 3));
      const indent = (n * 3) % 3;
      rect(g, x + indent, y + row, Math.min(len, w - indent), 1, cols[(n + Math.floor(seed)) % cols.length]);
    }
    // A cursor.
    if (Math.floor(k * 0.7) % 2) px(g, x + w - 2, y + h - 1, '#f4f6fb');
  }

  badge(g, x, y, count) {
    const label = count > 9 ? '9+' : String(count);
    const w = Math.max(7, tinyWidth(label) + 4);
    rect(g, x - 1, y - 1, w + 2, 9, PAL.ink);
    rect(g, x, y, w, 7, '#ff3b4e');
    rect(g, x, y, w, 1, '#ff8a8a');
    px(g, x + 1, y + 8, PAL.ink);
    px(g, x + 2, y + 8, PAL.ink);
    rect(g, x + 1, y + 7, 2, 1, '#ff3b4e');
    g.drawImage(tiny(label, '#ffffff'), x + Math.floor((w - tinyWidth(label)) / 2), y + 1);
  }

  /** Corner brackets round a machine, game-style. */
  brackets(g, s, col, grow) {
    const x0 = s.x - 2 - grow;
    const y0 = s.y - 2 - grow;
    const x1 = s.x + s.w + 1 + grow;
    const y1 = s.y + s.h + 1 + grow;
    const arm = 3;
    for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
      rect(g, Math.min(x, x + dx * (arm - 1)), y, arm, 1, col);
      rect(g, x, Math.min(y, y + dy * (arm - 1)), 1, arm, col);
    }
  }

  /** A rectangle round a room. */
  frame(g, r, col, on = true, w = 1) {
    if (!on) return;
    rect(g, r.x, r.y, r.w, w, col);
    rect(g, r.x, r.y + r.h - w, r.w, w, col);
    rect(g, r.x, r.y, w, r.h, col);
    rect(g, r.x + r.w - w, r.y, w, r.h, col);
  }

  /** A yellow arrow pointing down at (x, y). */
  arrow(g, x, y) {
    const rows = [7, 7, 5, 3, 1];
    rows.forEach((w, i) => {
      rect(g, x - Math.floor(w / 2) - 1, y - 6 + i - 1, w + 2, 3, PAL.ink);
    });
    rows.forEach((w, i) => rect(g, x - Math.floor(w / 2), y - 6 + i, w, 1, i < 2 ? '#fff3a8' : YELLOW));
  }

  drawSpark(g, sp, t) {
    const k = Math.min(1, (t - sp.at) / sp.dur);
    const col = sp.hostile ? '#ff3b4e' : '#35d0e0';
    const pt = (u) => {
      const a = sp.a;
      const b = sp.b;
      const m = sp.mid;
      const x = (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * m.x + u * u * b.x;
      const y = (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * m.y + u * u * b.y;
      return { x: Math.round(x), y: Math.round(y) };
    };
    const fade = t - sp.at > sp.dur ? 1 - (t - sp.at - sp.dur) / 0.4 : 1;
    // The trail: dots every few pixels behind the spark.
    for (let i = 1; i <= 8; i++) {
      const u = k - i * 0.035;
      if (u <= 0) break;
      if (fade < 1 && i > 8 * fade) break;
      const p = pt(u);
      px(g, p.x, p.y, i < 3 ? col : mix(col, '#0b0f22', 0.5));
    }
    if (k < 1) {
      const p = pt(k);
      rect(g, p.x - 1, p.y - 1, 3, 3, PAL.ink);
      rect(g, p.x - 1, p.y, 3, 1, col);
      rect(g, p.x, p.y - 1, 1, 3, col);
      px(g, p.x, p.y, '#ffffff');
    }
  }

  // ------------------------------------------------------------- state from the app

  setTime(text) {
    this.time = text ?? '';
  }

  setHeat(alerts) {
    const worst = new Map();
    for (const a of alerts) {
      if (!a.room || a.status === 'closed') continue;
      if ((SEV_RANK[a.severity] ?? 0) > (SEV_RANK[worst.get(a.room)] ?? 0)) worst.set(a.room, a.severity);
    }
    this.heat = worst;
  }

  select(key) {
    this.selected = key ?? null;
  }

  highlight({ room, host } = {}) {
    if (!room && !host) {
      this.glow = null;
      return;
    }
    const r = room && this.rooms.has(room) ? room : host ? this.roomOf(host) : null;
    this.glow = { room: r && this.rooms.has(r) ? r : null, host: host && this.hostSpots.has(host) ? host : null, until: now() + 6 };
    const ids = this.glow.room ? [this.glow.room] : [];
    if (ids.length || this.glow.host) this.show(ids, { animate: true, hosts: this.glow.host ? [this.glow.host] : [], onlyIfHidden: true });
  }

  pulse(deptId, severity) {
    if (!this.rooms.has(deptId) && !this.shells.has(deptId)) return;
    this.pulses.push({ room: deptId, severity, at: now(), dur: severity === 'critical' ? 4.6 : 3.8 });
  }

  point(id) {
    if (this.anchors.has(id)) return this.anchors.get(id);
    const lay = this.rooms.get(id) ?? this.shells.get(id);
    return lay ? { x: lay.r.x + lay.r.w / 2, y: lay.r.y + lay.r.h / 2 + 4 } : null;
  }

  spark(from, to, hostile) {
    if (this.sparks.length > 40) return;
    const a = this.point(from);
    const b = this.point(to);
    if (!a || !b) return;
    const gate = from === 'internet' && this.anchors.get('firewall');
    const mid = gate ? { x: gate.x, y: gate.y } : { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 30 };
    this.sparks.push({ a, b, mid, hostile, at: now(), dur: hostile ? 0.9 : 1.3 });
  }

  playIntro() {
    const ids = this.pending;
    if (ids.length === 0) return;
    this.lightsOn(ids, 0.4);
    this.pending = [];
    setTimeout(() => this.fit({ animate: true, ms: 1300 }), 200);
  }

  lightsOn(ids, delay) {
    const t = now();
    ids.forEach((id, n) => {
      this.lights.set(id, t + delay + n * 0.35);
      setTimeout(() => sfx('light'), (delay + n * 0.35) * 1000);
    });
  }

  // ------------------------------------------------------------- camera

  /**
   * The part of the canvas the windows leave free, in CSS pixels from the
   * canvas's corner (null for all of it). The map frames itself in there, and
   * glides over when it changes.
   */
  setViewport(r) {
    this.resize();
    const dpr = this.dpr || 1;
    this.viewTarget = r && r.width > 40 && r.height > 40 ? { x: r.left * dpr, y: r.top * dpr, w: r.width * dpr, h: r.height * dpr } : null;
    if (!this.view || !this.cam || reduced()) this.view = this.viewTarget && { ...this.viewTarget };
    if (this.cam && this.content && this.auto) this.fit({ animate: true, ms: 360 });
  }

  /** The free part of the canvas now (v) and where it is going (t), in device pixels. */
  viewNow() {
    return this.view ?? { x: 0, y: 0, w: this.canvas.width, h: this.canvas.height };
  }

  viewGoal() {
    return this.viewTarget ?? { x: 0, y: 0, w: this.canvas.width, h: this.canvas.height };
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.dpr = dpr;
  }

  /** The zoom where a box fills the view, snapped to whole pixels when it can be. */
  zoomFor(b, pad = 0.92) {
    const { w: W, h: H } = this.viewGoal();
    const z = Math.min((W * pad) / (b.x1 - b.x0), (H * pad) / (b.y1 - b.y0));
    return this.snapZ(z, 'down');
  }

  /** Whole sizes look best: take one when it is close. */
  snapZ(z, how = 'near') {
    if (z < 1) return z;
    const whole = how === 'down' ? Math.floor(z) : Math.round(z);
    return Math.abs(whole - z) / z < (how === 'down' ? 0.12 : 0.08) ? whole : z;
  }

  limits() {
    const fitZ = this.content ? this.zoomFor(this.content) : 1;
    const max = Math.max(fitZ * 3, 8 * (this.dpr || 1));
    return { min: Math.min(fitZ, 1) * 0.6, max: Math.min(max, 14 * (this.dpr || 1)) };
  }

  clampCam(c) {
    const b = this.content;
    if (!b) return c;
    const { min, max } = this.limits();
    const z = Math.max(min, Math.min(max, c.z));
    return { x: Math.max(b.x0, Math.min(b.x1, c.x)), y: Math.max(b.y0, Math.min(b.y1, c.y)), z };
  }

  animateTo(target, ms = 700) {
    const to = this.clampCam(target);
    if (!this.cam || reduced() || ms <= 0) {
      this.cam = to;
      this.anim = null;
      return;
    }
    this.anim = { from: { ...this.cam }, to, t0: now(), dur: ms / 1000 };
  }

  fit({ animate = true, ms = 700, zoom = 1 } = {}) {
    if (!this.content) return;
    this.resize();
    this.auto = true;
    const b = this.content;
    const z = this.snapZ(this.zoomFor(b) * zoom, zoom === 1 ? 'down' : 'near');
    const target = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z };
    if (animate) this.animateTo(target, ms);
    else {
      this.cam = this.clampCam(target);
      this.anim = null;
    }
  }

  /** Bring rooms (and machines) into view. */
  show(ids, { animate = true, tight = false, hosts = [], onlyIfHidden = false, keepZoom = false } = {}) {
    let b = null;
    const add = (r) => {
      b = b ? { x0: Math.min(b.x0, r.x), y0: Math.min(b.y0, r.y), x1: Math.max(b.x1, r.x + r.w), y1: Math.max(b.y1, r.y + r.h) } : { x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h };
    };
    for (const id of ids) {
      const lay = this.rooms.get(id);
      if (lay) add({ x: lay.r.x, y: lay.r.y - 10, w: lay.r.w, h: lay.r.h + 10 });
    }
    for (const key of hosts) {
      const s = this.hostSpots.get(key);
      if (s) add({ x: s.x - 6, y: s.y - 16, w: s.w + 12, h: s.h + 22 });
    }
    if (!b || !this.cam) return;
    if (onlyIfHidden && this.inView(b)) return;
    this.resize();
    const grow = tight ? 8 : 24;
    const box = { x0: b.x0 - grow, y0: b.y0 - grow, x1: b.x1 + grow, y1: b.y1 + grow };
    let z = this.zoomFor(box);
    // Never closer than you already are when it all fits; never wildly close.
    if (!tight) z = Math.min(z, Math.max(this.cam.z, this.zoomFor(this.content)));
    if (keepZoom) z = this.cam.z;
    this.auto = false;
    this.animateTo({ x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2, z }, animate ? 650 : 0);
  }

  inView(b) {
    const v = this.viewGoal();
    const cam = this.anim ? this.anim.to : this.cam;
    const z = cam.z;
    const ox = v.x + v.w / 2 - cam.x * z;
    const oy = v.y + v.h / 2 - cam.y * z;
    return ox + b.x0 * z >= v.x && oy + b.y0 * z >= v.y && ox + b.x1 * z <= v.x + v.w && oy + b.y1 * z <= v.y + v.h;
  }

  zoomBy(f) {
    if (!this.cam) return;
    const v = this.viewGoal();
    this.zoomAround(f, v.x + v.w / 2, v.y + v.h / 2);
  }

  /** One zoom step in or out, keeping the point under (sx, sy) where it is. */
  zoomAround(f, sx, sy) {
    const base = this.anim ? this.anim.to : this.cam;
    let z = this.snapZ(f > 1 ? base.z * 1.3 : base.z / 1.3);
    const { min, max } = this.limits();
    z = Math.max(min, Math.min(max, z));
    if (z === base.z) return;
    // The world point under the pointer stays under it.
    const v = this.viewGoal();
    const cx = v.x + v.w / 2;
    const cy = v.y + v.h / 2;
    const wx = base.x + (sx - cx) / base.z;
    const wy = base.y + (sy - cy) / base.z;
    this.auto = false;
    this.animateTo({ x: wx - (sx - cx) / z, y: wy - (sy - cy) / z, z }, 220);
  }

  /** A screen point (CSS pixels from the canvas corner) to the world. */
  toWorld(cx, cy) {
    const dpr = this.dpr || 1;
    const { ox, oy, z } = this.origin();
    return { x: (cx * dpr - ox) / z, y: (cy * dpr - oy) / z };
  }

  /** What's under a world point: a machine, a room, or a dark room. */
  hit(w) {
    for (const [key, s] of this.hostSpots) {
      if (w.x >= s.x - 2 && w.x <= s.x + s.w + 2 && w.y >= s.y - 2 && w.y <= s.y + s.h + 2) return { host: key, room: s.room };
    }
    for (const [id, lay] of this.rooms) {
      const r = lay.r;
      if (w.x >= r.x && w.x < r.x + r.w && w.y >= r.y && w.y < r.y + r.h) return { room: id };
    }
    for (const [id, lay] of this.shells) {
      const r = lay.r;
      if (w.x >= r.x && w.x < r.x + r.w && w.y >= r.y && w.y < r.y + r.h) return { shell: id };
    }
    return null;
  }

  bind() {
    const cv = this.canvas;
    this.pointers = new Map();
    this.dragged = false;
    cv.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      this.dragged = false;
      this.startPan = { x: event.clientX, y: event.clientY, cam: this.cam && { ...this.cam } };
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cam: this.cam && { ...this.cam } };
      }
    });
    cv.addEventListener('pointermove', (event) => {
      if (!this.pointers.has(event.pointerId)) {
        this.hoverAt(event);
        return;
      }
      if (!this.cam) return;
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const dpr = this.dpr || 1;
      if (this.pointers.size >= 2 && this.pinch?.cam) {
        const [a, b] = [...this.pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const { min, max } = this.limits();
        this.cam = this.clampCam({ ...this.pinch.cam, z: Math.max(min, Math.min(max, this.pinch.cam.z * (d / Math.max(1, this.pinch.d)))) });
        this.dragged = true;
        return;
      }
      const start = this.startPan;
      if (!start?.cam) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (!this.dragged && Math.hypot(dx, dy) < 5) return;
      if (!this.dragged) {
        this.dragged = true;
        cv.setPointerCapture?.(event.pointerId);
        cv.classList.add('grabbing');
        this.anim = null;
        this.hideTip();
      }
      this.auto = false;
      this.cam = this.clampCam({ ...start.cam, x: start.cam.x - (dx * dpr) / start.cam.z, y: start.cam.y - (dy * dpr) / start.cam.z });
    });
    const end = (event) => {
      this.pointers.delete(event.pointerId);
      if (this.pointers.size < 2) this.pinch = null;
      if (this.pointers.size === 0) {
        cv.classList.remove('grabbing');
        if (this.cam && this.pinch === null && this.dragged) this.cam = { ...this.cam, z: this.snapZ(this.cam.z) };
        if (this.dragged) setTimeout(() => (this.dragged = false), 0);
      }
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('pointerleave', () => {
      this.hover = null;
      this.hideTip();
    });
    cv.addEventListener('click', (event) => {
      if (this.dragged) return;
      const box = cv.getBoundingClientRect();
      const hit = this.hit(this.toWorld(event.clientX - box.left, event.clientY - box.top));
      if (hit?.host) {
        this.flash = null;
        sfx('select');
        this.handlers.onHost(hit.host);
      } else if (hit?.room) {
        this.flash = { room: hit.room, at: now() };
        sfx('room');
        this.handlers.onRoom(hit.room, event);
      } else {
        this.handlers.onEmpty?.();
      }
    });
    cv.addEventListener('dblclick', (event) => {
      const box = cv.getBoundingClientRect();
      const hit = this.hit(this.toWorld(event.clientX - box.left, event.clientY - box.top));
      if (hit?.room && !hit.host) this.show([hit.room], { animate: true, tight: true });
      else if (!hit?.host) this.zoomAround(1.5, (event.clientX - box.left) * (this.dpr || 1), (event.clientY - box.top) * (this.dpr || 1));
    });
    let wheelAcc = 0;
    cv.addEventListener('wheel', (event) => {
      if (!this.cam) return;
      event.preventDefault();
      wheelAcc += event.deltaY * (event.ctrlKey ? 6 : 1);
      if (Math.abs(wheelAcc) < 40) return;
      const box = cv.getBoundingClientRect();
      const dpr = this.dpr || 1;
      this.zoomAround(wheelAcc < 0 ? 1.3 : 1 / 1.3, (event.clientX - box.left) * dpr, (event.clientY - box.top) * dpr);
      wheelAcc = 0;
    }, { passive: false });
    new ResizeObserver(() => {
      this.resize();
      if (!this.cam || !this.content) return;
      if (this.auto && !this.anim) this.fit({ animate: false });
      else this.cam = this.clampCam(this.cam);
    }).observe(cv);
  }

  hoverAt(event) {
    const box = this.canvas.getBoundingClientRect();
    const cx = event.clientX - box.left;
    const cy = event.clientY - box.top;
    const hit = this.hit(this.toWorld(cx, cy));
    this.hover = hit;
    this.canvas.style.cursor = hit?.host || hit?.room ? 'pointer' : '';
    if (!hit) {
      this.hideTip();
      return;
    }
    let title;
    let sub;
    if (hit.host) {
      const host = this.hosts.get(hit.host);
      title = host?.name ?? hit.host;
      const room = this.rooms.get(hit.room);
      sub = `${host?.kind === 'laptop' ? 'Laptop' : 'Machine'} in ${room?.name ?? ''}${host?.alerts ? ` · ${host.alerts} alert${host.alerts === 1 ? '' : 's'}` : ''}`;
    } else if (hit.room) {
      const lay = this.rooms.get(hit.room);
      title = lay.name;
      sub = `${lay.dept.people.length} at work · ${lay.dept.hosts.length} machine${lay.dept.hosts.length === 1 ? '' : 's'}`;
    } else {
      title = 'Lights off';
      sub = 'This room opens up later';
    }
    this.tip.replaceChildren(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('small'), { textContent: sub }));
    this.tip.hidden = false;
    const parent = this.tip.parentElement?.getBoundingClientRect() ?? box;
    const x = event.clientX - parent.left + 14;
    const y = event.clientY - parent.top + 16;
    const w = this.tip.offsetWidth;
    this.tip.style.left = `${Math.round(Math.min(x, parent.width - w - 6))}px`;
    this.tip.style.top = `${Math.round(Math.min(y, parent.height - this.tip.offsetHeight - 6))}px`;
  }

  /** Pan (never zoom) so a machine is on screen. */
  keepInView(key) {
    if (!this.hostSpots.has(key)) return;
    this.resize();
    this.show([], { animate: true, hosts: [key], onlyIfHidden: true, keepZoom: true });
  }

  /** Where a room or a machine is on the page, in client pixels (for tours and tests). */
  clientPoint({ room, host }) {
    let w = null;
    if (host && this.hostSpots.has(host)) {
      const s = this.hostSpots.get(host);
      w = { x: s.x + s.w / 2, y: s.y + s.h / 2 };
    } else if (room && this.rooms.has(room)) {
      const r = this.rooms.get(room).r;
      w = { x: r.x + r.w / 2, y: r.y + r.h - 10 };
    }
    if (!w) return null;
    const { ox, oy, z } = this.origin();
    const box = this.canvas.getBoundingClientRect();
    const dpr = this.dpr || 1;
    return { x: box.left + (ox + w.x * z) / dpr, y: box.top + (oy + w.y * z) / dpr };
  }

  /** A room's box on the page, in client pixels. */
  roomClientRect(id) {
    const lay = this.rooms.get(id);
    if (!lay) return null;
    const { ox, oy, z } = this.origin();
    const box = this.canvas.getBoundingClientRect();
    const dpr = this.dpr || 1;
    const left = box.left + (ox + lay.r.x * z) / dpr;
    const top = box.top + (oy + lay.r.y * z) / dpr;
    const width = (lay.r.w * z) / dpr;
    const height = (lay.r.h * z) / dpr;
    return { left, top, width, height, right: left + width, bottom: top + height };
  }

  hideTip() {
    this.tip.hidden = true;
  }
}

/** A person walking along the corridor, seen from the side, two frames. */
function workerFront(seed) {
  const r = rng(seed * 101 + 7);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const K = { H: pick(['#120e0c', '#3a2418', '#6b4a2a']), s: pick(['#7c4e34', '#5e3a28', '#a8734f']), e: PAL.ink, S: pick(['#d9e0ec', '#e0484e', '#2f7dff', '#3ccf86', '#ffd447']), P: pick(['#22305a', '#1a1a20', '#4a3a2a']), k: PAL.shoe0 };
  const top = ['..HHH.', '.HHHH.', '.Hsse.', '.ssss.', '..ss..', '.SSSS.', 'SSSSSS', 'sSSSSs', '.SSSS.'];
  const legs = [['.PPPP.', '.P..P.', 'P....P', 'k....k'], ['.PPPP.', '..PP..', '..PP..', '..kk..']];
  return legs.map((l) => {
    const rows = [...top, ...l];
    const { c, g } = makeCanvas(8, rows.length + 2);
    rows.forEach((row, y) => [...row].forEach((ch, x) => ch !== '.' && px(g, x + 1, y + 1, K[ch])));
    outline(c);
    return c;
  });
}

/** A machine's sprite on its own canvas, for the machine window's title. */
export function machineIcon(kind) {
  const s = machineSprite(SHAPE[kind] ?? 'rack', kind);
  const { c, g } = makeCanvas(s.w, s.h);
  g.drawImage(s.c, 0, 0);
  for (const l of s.leds) rect(g, l.x, l.y, 2, 1, '#3ccf86');
  if (s.screen) rect(g, s.screen.x + 1, s.screen.y + 1, s.screen.w - 3, 1, '#3be3a0');
  c.className = 'px-icon';
  return c;
}
