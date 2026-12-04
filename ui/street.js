// The start screen's town, in pixel art. The new hire from the intro walks
// out of DataQuant's doors onto the pavement and looks up at six towers: blue
// on the left defend, red on the right attack, intro nearest him and advanced
// furthest out. Each storey is a floor; its windows show how far you've got.
// Click (or Tab to and press Enter on) a tower to go inside.
//
// It's a 320 x 180 pixel canvas (ui/pixel/screen.js) scaled up by a whole
// number. HTML buttons sit over the towers for clicks, keyboard and screen
// readers, and carry each tower's name and progress.
//
// enter() plays the walk out: the doors slide open, he walks out to the kerb,
// looks up ("Whoa."), the view pulls back from him to the whole street, and
// the windows come on storey by storey. Styles: style.css, "street".

import { nextFloor, towerStatus } from './town.js';
import { PixelScreen } from './pixel/screen.js';
import { PAL, rect, px, dither, disc, text, makeCanvas, outline, rng, loadFonts } from './pixel/art.js';
import { drawMini, MINI } from './pixel/hire-mini.js';
import { drawTower, towerHeight, STOREYS, TEAM, SIZE } from './pixel/buildings.js';
import { makeWalker, drawWalker } from './pixel/people.js';

const GROUND = 150; // where the buildings meet the pavement
const KERB = 163;
const TIER_NAME = { intro: 'Intro', intermediate: 'Intermediate', advanced: 'Advanced' };
// Left edge and width of each tower on the defend (left) side; attack mirrors it.
const SITE = {
  intro: { x: 88, w: SIZE.w },
  intermediate: { x: 46, w: SIZE.w },
  advanced: { x: 4, w: SIZE.w },
};
const HUE = {
  prey: { trim: '#35d0e0', name: 'Defend', team: 'BLUE TEAM' },
  predator: { trim: '#ff5a5f', name: 'Attack', team: 'RED TEAM' },
};

// He stands here, facing you, in front of the doors.
const HOME = { x: 160, y: 160 };
/**
 * A strip of black-and-yellow construction tape from (x0, y0) to (x1, y1),
 * four pixels wide with diagonal stripes, sagging a touch and stirring in the wind.
 */
function tape(g, x0, y0, x1, y1, clock) {
  const span = x1 - x0;
  for (let i = 0; i <= span; i++) {
    const f = i / span;
    const sag = Math.round(Math.sin(f * Math.PI) * (3 + Math.sin(clock * 1.7) * 0.6));
    const x = x0 + i;
    const y = Math.round(y0 + (y1 - y0) * f) + sag;
    rect(g, x, y - 1, 1, 1, PAL.ink);
    for (let k = 0; k < 4; k++) px(g, x, y + k, Math.floor((i + k) / 3) % 2 ? PAL.ink : PAL.sun);
    rect(g, x, y + 4, 1, 1, PAL.ink);
  }
}

/** Sides of the street that aren't open yet: drawn out of focus, under a "Coming soon" sign. */
const SOON = new Set(['predator']);
const DOOR = { x: 152, y: 128, w: 16, h: 22 };
const OFFICE = { x: 130, y: 112, w: 60 };

// The walk out, in seconds.
const BEAT = { open: 0.3, walk: 0.9, out: 2.4, shut: 2.4, look: 2.5, pull: 2.9, pulled: 4.1, lights: 3.9, labels: 4.2, done: 6 };
const ZOOM = 1.45;

const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
const clamp01 = (u) => Math.max(0, Math.min(1, u));

function storeyState(floor, done, next) {
  if (!floor) return 'dark';
  if (!floor.practical) return 'coming';
  if (done.has(floor.practical)) return 'done';
  return floor === next ? 'next' : 'open';
}

export class Street {
  /**
   * @param {HTMLElement} wrap  holds the street's canvas and tower buttons
   * @param {{ onOpen: (towerId: string, from: DOMRect) => void }} handlers
   */
  constructor(wrap, handlers) {
    this.wrap = wrap;
    this.handlers = handlers;
    wrap.replaceChildren();
    wrap.classList.add('px-ui');
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'The street. Blue towers on the left defend, red towers on the right attack. Each storey is a floor.');
    this.screen = new PixelScreen(wrap, { minW: 200, focusX: 160 });
    this.layer = document.createElement('div');
    this.layer.className = 'st-buttons';
    wrap.append(this.layer);
    this.buf = makeCanvas(1, 1);
    this.still = this.paintSky();
    this.towers = [];
    this.done = new Set();
    this.drawn = []; // towers as drawn: { tower, x, w, top, storeys, cells }
    this.hover = null;
    this.lookX = 0;
    this.t0 = performance.now() - BEAT.done * 1000; // the walk out has "already happened"
    this.animated = false;
    this.screen.onfit = () => {
      this.still = this.paintSky();
      this.place();
    };
    this.car = { at: 4, every: 11 };
    // People out on the pavement, behind him.
    this.walkers = [1, 2, 3, 4, 5, 6].map((n, i) => ({ ...makeWalker(n), lane: GROUND + 3 + (i % 3) * 2 }));
    void loadFonts().then(() => {
      this.still = this.paintSky();
    });
    const tick = (now) => {
      this.raf = requestAnimationFrame(tick);
      if (this.wrap.classList.contains('holding') || !this.wrap.offsetParent) return;
      this.draw((now - this.t0) / 1000, now / 1000);
    };
    this.raf = requestAnimationFrame(tick);
  }

  /** Hide the street until enter() plays (the intro is in front of it). */
  hold() {
    this.wrap.classList.add('holding');
  }

  /** Walk out onto the street: animated, or straight to the last frame. */
  enter(animated = true) {
    this.wrap.classList.remove('holding');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.animated = animated && !still;
    this.t0 = performance.now() - (this.animated ? 0 : BEAT.done * 1000);
    this.wrap.classList.toggle('entering', this.animated);
    clearTimeout(this.timer);
    if (this.animated) this.timer = setTimeout(() => this.wrap.classList.remove('entering'), BEAT.labels * 1000 + 600);
    this.centre();
  }

  /** The 3D new hire isn't used on the pixel street. */
  puppetIn() {}

  /** Kept for app.js: the canvas always fills the page, so there's nothing to scroll. */
  centre() {}

  /** His eyes follow whichever tower you point at. */
  look(cx) {
    this.lookX = Math.max(-1, Math.min(1, (cx - HOME.x) / 80));
  }

  // ---------------------------------------------------------------- towers

  /**
   * @param {{ id: string, name: string, role: 'prey' | 'predator', tier: string, floors: { floor: number, title: string, teaches?: string, practical: string | null }[] }[]} towers
   * @param {{ done: Set<string> }} options
   */
  render(towers, { done }) {
    this.towers = towers;
    this.done = done;
    this.drawn = [];
    let order = 0;
    for (const tier of ['advanced', 'intermediate', 'intro']) {
      for (const role of ['prey', 'predator']) {
        const tower = towers.find((t) => t.role === role && t.tier === tier);
        if (!tower) continue;
        const site = SITE[tower.tier] ?? SITE.intro;
        const x = role === 'prey' ? site.x : 320 - site.x - site.w;
        const maxFloor = Math.max(-1, ...tower.floors.map((f) => f.floor));
        const storeys = Math.max(STOREYS[tower.tier] ?? 8, maxFloor + 1);
        const top = GROUND - towerHeight(tower.tier, storeys);
        const next = nextFloor(tower, done);
        const byFloor = new Map(tower.floors.map((f) => [f.floor, f]));
        const cells = [];
        for (let k = 0; k < storeys; k++) cells.push({ state: storeyState(byFloor.get(k) ?? null, done, next), order: order++ });
        this.drawn.push({ tower, x, w: site.w, top, storeys, cells, built: tower.floors.length > 0, status: SOON.has(role) ? 'Coming soon' : towerStatus(tower, done), soon: SOON.has(role), seed: order + (role === 'prey' ? 11 : 29) });
      }
    }
    this.buttons();
  }

  /** One button per tower, over the art, with its name and progress. */
  buttons() {
    this.layer.replaceChildren();
    for (const d of this.drawn) {
      const { tower, status } = d;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `st-tower ${tower.role} ${tower.tier}${d.soon ? ' soon' : ''}`;
      b.dataset.towerId = tower.id;
      b.setAttribute('aria-label', d.soon ? `${tower.name}. Coming soon.` : `${tower.name}. ${status}. Open it to see its floors.`);
      if (d.soon) b.setAttribute('aria-disabled', 'true');
      b.title = `${tower.name}: ${status}`;
      b.innerHTML = `<span class="st-tl"><b>${TIER_NAME[tower.tier] ?? tower.tier}</b><small>${status}</small></span>`;
      // A tower that's coming soon doesn't open yet.
      const open = () => !d.soon && this.handlers.onOpen(tower.id, b.getBoundingClientRect());
      b.addEventListener('click', open);
      const on = () => {
        if (d.soon) return;
        this.hover = tower.id;
        this.look(d.x + d.w / 2);
      };
      const off = () => {
        if (this.hover === tower.id) this.hover = null;
      };
      b.addEventListener('pointerenter', on);
      b.addEventListener('focus', on);
      b.addEventListener('pointerleave', off);
      b.addEventListener('blur', off);
      d.button = b;
      this.layer.append(b);
    }
    this.place();
  }

  /** Line the buttons up with the towers on screen. */
  place() {
    for (const d of this.drawn) {
      if (!d.button) continue;
      const roof = d.top - (d.tower.tier === 'advanced' ? 16 : d.tower.tier === 'intermediate' ? 6 : 12);
      const a = this.screen.toCss(d.x, roof);
      const b = this.screen.toCss(d.x + d.w, GROUND);
      Object.assign(d.button.style, { left: `${a.x}px`, top: `${a.y}px`, width: `${b.x - a.x}px`, height: `${b.y - a.y}px` });
    }
  }

  // ---------------------------------------------------------------- drawing

  /** Sky, moon, the far skyline: drawn once per screen size. */
  paintSky() {
    const { W, H, ox, oy } = this.screen;
    const { c, g } = makeCanvas(W, H);
    const bands = ['#05070f', PAL.sky0, PAL.sky1, PAL.sky2, '#3a2f6e'];
    const top = oy - 20;
    rect(g, 0, 0, W, H, bands[0]);
    bands.forEach((col, i) => {
      const y = top + i * 28;
      rect(g, 0, y, W, H, col);
      if (i) dither(g, 0, y, W, 2, bands[i - 1]);
    });
    // Moon.
    disc(g, ox + 172, oy + 16, 7, PAL.moon);
    disc(g, ox + 175, oy + 14, 6, bands[1]);
    // Far skyline: dim blocks with a few lit windows.
    const r = rng(11);
    for (let x = -4; x < W; ) {
      const bw = 8 + Math.floor(r() * 14);
      const h = 26 + Math.floor(r() * 40);
      const y = oy + GROUND - h;
      rect(g, x, y, bw, h + 40, PAL.city0);
      rect(g, x, y, bw, 1, PAL.city1);
      if (r() > 0.6) rect(g, x + Math.floor(bw / 2), y - 6, 1, 6, PAL.city0);
      for (let wy = y + 3; wy < oy + GROUND - 2; wy += 4) {
        for (let wx = x + 2; wx < x + bw - 1; wx += 3) if (r() > 0.88) px(g, wx, wy, r() > 0.5 ? '#6b5a3a' : '#3a4a6a');
      }
      x += bw + Math.floor(r() * 2);
    }
    // Side titles: one line over each side of the street.
    for (const [role, cx] of [['prey', 66], ['predator', 254]]) {
      const h = HUE[role];
      const name = text(h.name.toUpperCase(), h.trim, { shadow: PAL.ink });
      const team = text(`· ${h.team}`, '#8a95b3', { shadow: PAL.ink });
      const wdt = name.width + 4 + team.width;
      const x = ox + cx - Math.floor(wdt / 2);
      g.drawImage(name, x, oy + 36);
      g.drawImage(team, x + name.width + 4, oy + 36);
    }
    return c;
  }

  draw(t, clock) {
    const s = this.screen;
    const { W, H, ox, oy } = s;
    if (this.buf.c.width !== W || this.buf.c.height !== H) this.buf = makeCanvas(W, H);
    const g = this.buf.g;
    const anim = this.animated;
    const at = anim ? t : BEAT.done + clock; // after the walk out, keep the clock running for idle life

    g.drawImage(this.still, 0, 0);
    // Twinkling stars.
    const r = rng(5);
    for (let i = 0; i < 40; i++) {
      const x = Math.floor(r() * W);
      const y = Math.floor(r() * (oy + 70));
      const p = r() * 4;
      if (Math.floor((clock + p) * 0.8) % 3) px(g, x, y, r() > 0.8 ? PAL.white : PAL.star);
    }

    // Towers, furthest first.
    for (const d of this.drawn) this.drawTower(g, ox, oy, d, at, clock);
    this.drawSoon(g, ox, oy);

    this.drawStreet(g, ox, oy, W, H, at, clock);
    this.drawOffice(g, ox, oy, at);
    const span = W + 40;
    for (const wk of [...this.walkers].sort((a, b) => a.lane - b.lane)) {
      const x = ((((wk.x0 + clock * wk.speed) % span) + span) % span) - 20;
      drawWalker(g, wk, x, oy + wk.lane, clock);
    }
    this.drawHim(g, ox, oy, at, clock);

    // The pull back: from close on him to the whole street.
    let z = 1;
    if (anim && t < BEAT.pulled) z = t < BEAT.pull ? ZOOM : 1 + (ZOOM - 1) * (1 - ease(clamp01((t - BEAT.pull) / (BEAT.pulled - BEAT.pull))));
    const out = s.ctx;
    if (z === 1) {
      out.drawImage(this.buf.c, 0, 0);
    } else {
      const fx = ox + HOME.x;
      const fy = oy + HOME.y - 6;
      const sw = W / z;
      const sh = H / z;
      out.fillStyle = '#05070f';
      out.fillRect(0, 0, W, H);
      out.drawImage(this.buf.c, fx - (fx * 1) / z, fy - (fy * 1) / z, sw, sh, 0, 0, W, H);
    }
  }

  /** A sign hung over the side of the street that isn't open yet. */
  drawSoon(g, ox, oy) {
    const soon = this.drawn.filter((d) => d.soon);
    if (soon.length === 0) return;
    // Construction tape strung across the whole row of towers, in sharp focus.
    const X0 = ox + Math.min(...soon.map((d) => d.x)) - 6;
    const X1 = ox + Math.max(...soon.map((d) => d.x + d.w)) + 6;
    const clock = performance.now() / 1000;
    tape(g, X0, oy + GROUND - 78, X1, oy + GROUND - 52, clock);
    tape(g, X0, oy + GROUND - 44, X1, oy + GROUND - 72, clock + 0.7);
    tape(g, X0, oy + GROUND - 26, X1, oy + GROUND - 22, clock + 1.4);
    if (!this.soonSign) {
      const t = text('COMING SOON', PAL.ink);
      const { c, g: sg } = makeCanvas(t.width + 10, t.height + 7);
      rect(sg, 0, 0, c.width, c.height, PAL.ink);
      rect(sg, 1, 1, c.width - 2, c.height - 2, PAL.sun);
      rect(sg, 1, c.height - 3, c.width - 2, 2, PAL.badgeD);
      sg.drawImage(t, 5, 2);
      this.soonSign = c;
    }
    const c = this.soonSign;
    g.drawImage(c, ox + 254 - Math.floor(c.width / 2), oy + 84);
  }

  drawTower(g, ox, oy, d, at, clock) {
    const { tower, x, w, top, storeys, cells, built } = d;
    const side = tower.role === 'prey' ? 1 : -1;
    const lit = (cell) => !this.animated || at >= BEAT.lights + cell.order * 0.028;
    if (d.soon) {
      // Out of focus and dimmed: drawn on its own, then blurred onto the street.
      const W = g.canvas.width;
      const H = g.canvas.height;
      if (!this.soonBuf || this.soonBuf.c.width !== W || this.soonBuf.c.height !== H) this.soonBuf = makeCanvas(W, H);
      const s = this.soonBuf.g;
      s.clearRect(0, 0, W, H);
      drawTower(s, ox + x, oy + GROUND, { tier: tower.tier, role: tower.role, storeys, cells, built }, { s: 1, clock, lit, seed: d.seed, side });
      g.save();
      g.filter = 'blur(1.6px) saturate(0.55) brightness(0.7)';
      g.globalAlpha = 0.9;
      g.drawImage(this.soonBuf.c, 0, 0);
      g.restore();
      return;
    }
    drawTower(g, ox + x, oy + GROUND, { tier: tower.tier, role: tower.role, storeys, cells, built }, { s: 1, clock, lit, seed: d.seed, side });
    if (this.hover === tower.id) {
      // A blinking frame around the tower you're pointing at.
      const c = Math.floor(clock * 4) % 2 ? PAL.white : TEAM[tower.role].trim;
      const Y = oy + top - 3;
      rect(g, ox + x - 3, Y, w + 6, 1, c);
      rect(g, ox + x - 3, oy + GROUND, w + 6, 1, c);
      rect(g, ox + x - 3, Y, 1, oy + GROUND - Y, c);
      rect(g, ox + x + w + 2, Y, 1, oy + GROUND - Y, c);
    }
  }

  drawStreet(g, ox, oy, W, H, at, clock) {
    // Pavement.
    rect(g, 0, oy + GROUND, W, KERB - GROUND, '#262d3c');
    for (let y = GROUND + 4; y < KERB; y += 4) rect(g, 0, oy + y, W, 1, '#1e2432');
    for (let x = ((ox % 12) + 12) % 12 - 12; x < W; x += 12) rect(g, x, oy + GROUND, 1, KERB - GROUND, '#1e2432');
    rect(g, 0, oy + GROUND, W, 1, '#384055');
    // Kerb and road.
    rect(g, 0, oy + KERB, W, 2, '#4a5470');
    rect(g, 0, oy + KERB + 2, W, H, '#11151f');
    for (let x = ((ox % 24) + 24) % 24 - 24; x < W; x += 24) rect(g, x + 6, oy + KERB + 9, 10, 1, '#4a5470');

    // A car now and then.
    const k = (at - this.car.at) % this.car.every;
    if (at > this.car.at && k < 6) {
      const cxp = Math.round(-30 + k * 70);
      this.drawCar(g, cxp, oy + KERB + 4);
    }

    // Street lamps either side of the office, with pools of light.
    for (const lx of [124, 196]) {
      // A pool of light: wider rows towards the kerb.
      for (let r = 0; r < KERB - GROUND - 1; r++) {
        const half = 6 + r;
        dither(g, ox + lx + 1 - half, oy + GROUND + 1 + r, half * 2, 1, 'rgba(255,230,168,0.07)');
      }
      rect(g, ox + lx, oy + 116, 2, KERB - 116, PAL.metal1);
      rect(g, ox + lx - 1, oy + KERB - 2, 4, 2, PAL.metal1);
      const arm = lx < 160 ? -1 : 1;
      rect(g, ox + lx + (arm < 0 ? -6 : 2), oy + 116, 6, 1, PAL.metal1);
      rect(g, ox + lx + (arm < 0 ? -8 : 6), oy + 117, 4, 2, PAL.lamp);
    }
  }

  drawCar(g, x, y) {
    const { c, g: cg } = makeCanvas(30, 12);
    rect(cg, 1, 4, 27, 5, '#5a7ae0');
    rect(cg, 6, 1, 14, 4, '#5a7ae0');
    rect(cg, 8, 2, 5, 2, '#9fc0ff');
    rect(cg, 14, 2, 5, 2, '#9fc0ff');
    rect(cg, 1, 8, 27, 1, '#3a4fa0');
    rect(cg, 4, 8, 4, 3, PAL.ink);
    rect(cg, 20, 8, 4, 3, PAL.ink);
    outline(c);
    rect(cg, 28, 5, 2, 2, PAL.lamp);
    px(cg, 0, 5, PAL.red2);
    g.drawImage(c, x, y);
    dither(g, x + 30, y + 5, 10, 1, 'rgba(255,230,168,0.35)');
  }

  drawOffice(g, ox, oy, at) {
    const { x, y, w } = OFFICE;
    const X = ox + x;
    const Y = oy + y;
    const h = GROUND - y;
    rect(g, X, Y, w, h, '#1c2436');
    rect(g, X, Y, w, 1, '#2c3650');
    rect(g, X, Y + h - 24, w, 1, '#141a28');
    // Upstairs windows, warm.
    for (let c = 0; c < 6; c++) {
      rect(g, X + 4 + c * 9, Y + 5, 7, 7, '#3a3420');
      dither(g, X + 4 + c * 9, Y + 5, 7, 7, '#8a7440');
      px(g, X + 4 + c * 9, Y + 5, PAL.lamp);
    }
    // The sign on the roof.
    const sign = text('DATAQUANT', PAL.white);
    const sw = sign.width + 14;
    const sx = X + Math.floor((w - sw) / 2);
    rect(g, sx, Y - 11, sw, 10, PAL.ink);
    rect(g, sx + 1, Y - 10, sw - 2, 8, PAL.metal0);
    for (let i = 0; i < 3; i++) rect(g, sx + 5 - i, Y - 8 + i, i * 2 + 1, 1, PAL.cyan);
    for (let i = 0; i < 2; i++) rect(g, sx + 4 + i, Y - 5 + i, 3 - i * 2, 1, PAL.cyanD);
    g.drawImage(sign, sx + 10, Y - 8);
    rect(g, sx + 4, Y - 1, 1, 1, PAL.metal1);
    rect(g, sx + sw - 5, Y - 1, 1, 1, PAL.metal1);

    // The doorway: warm light, two glass doors that slide apart.
    const D = { x: ox + DOOR.x, y: oy + DOOR.y };
    rect(g, D.x - 2, D.y - 2, DOOR.w + 4, DOOR.h + 2, PAL.metal1);
    rect(g, D.x, D.y, DOOR.w, DOOR.h, '#ffd98a');
    dither(g, D.x, D.y, DOOR.w, DOOR.h, '#e8b860');
    const open = this.doorOpen(at);
    const half = DOOR.w / 2;
    const slide = Math.round(open * (half - 1));
    for (const s of [-1, 1]) {
      const dx = s < 0 ? D.x - slide : D.x + half + slide;
      rect(g, dx, D.y, half, DOOR.h, 'rgba(127,216,255,0.35)');
      rect(g, dx, D.y, half, 1, '#9fb0d0');
      rect(g, dx + (s < 0 ? half - 1 : 0), D.y, 1, DOOR.h, '#9fb0d0');
      rect(g, dx + (s < 0 ? half - 3 : 2), D.y + 9, 1, 4, PAL.white);
    }
    // Cover the doors where they slide behind the wall.
    rect(g, D.x - 2 - half, D.y, half, DOOR.h, '#1c2436');
    rect(g, D.x + DOOR.w + 2, D.y, half, DOOR.h, '#1c2436');
    rect(g, D.x - 2, D.y, 2, DOOR.h, PAL.metal1);
    rect(g, D.x + DOOR.w, D.y, 2, DOOR.h, PAL.metal1);
    // Light spilling onto the pavement while the doors are open.
    if (open > 0) dither(g, D.x - 4, oy + GROUND, DOOR.w + 8, 8, `rgba(255,217,138,${(0.25 * open).toFixed(2)})`);
  }

  doorOpen(at) {
    if (!this.animated) return 0;
    if (at < BEAT.open) return 0;
    if (at < BEAT.open + 0.5) return Math.floor(((at - BEAT.open) / 0.5) * 4) / 4;
    if (at < BEAT.shut) return 1;
    if (at < BEAT.shut + 0.5) return 1 - Math.floor(((at - BEAT.shut) / 0.5) * 4) / 4;
    return 0;
  }

  drawHim(g, ox, oy, at, clock) {
    const anim = this.animated;
    let x = HOME.x;
    let y = HOME.y;
    let legs = 'stand';
    let bob = 0;
    let look = { x: this.lookX, y: 0.5 };
    let face = 'smile';
    if (anim && at < BEAT.walk) return; // still inside
    if (anim && at < BEAT.out) {
      // Walking out of the door, towards you, a step every sixth of a second.
      const u = (at - BEAT.walk) / (BEAT.out - BEAT.walk);
      y = Math.round(GROUND - 1 + (HOME.y - GROUND + 1) * u);
      const step = Math.floor(at * 6) % 4;
      legs = ['a', 'stand', 'b', 'stand'][step];
      bob = step % 2 ? 0 : 1;
      look = { x: 0, y: 0 };
    } else if (anim && at < BEAT.pulled) {
      look = { x: 0, y: 1 };
      face = at < BEAT.look + 0.15 ? 'smile' : 'o';
    } else {
      if (clock % 3.7 < 0.12) face = 'blink';
    }
    // Shadow, then him.
    dither(g, ox + x - 6, oy + y - 1, 12, 2, 'rgba(0,0,0,0.6)');
    const sprite = drawMini({ legs, bob, look, face, box: true });
    // Walking out: the door frame hides his feet until he's through.
    g.drawImage(sprite, ox + x - MINI.feetX, oy + y - MINI.feetY + 1);

    // "Whoa." as he looks up.
    if (anim && at >= BEAT.look + 0.1 && at < BEAT.look + 1.6) this.bubble(g, ox + x + 8, oy + y - 34, 'WHOA.');
  }

  bubble(g, x, y, str) {
    const label = text(str, PAL.ink);
    const w = label.width + 8;
    const h = label.height + 6;
    rect(g, x + 1, y, w - 2, h, PAL.ink);
    rect(g, x, y + 1, w, h - 2, PAL.ink);
    rect(g, x + 1, y + 1, w - 2, h - 2, PAL.white);
    rect(g, x + 2, y + h - 1, 3, 1, PAL.white);
    rect(g, x + 1, y + h - 1, 1, 2, PAL.ink);
    rect(g, x + 2, y + h, 1, 2, PAL.white);
    px(g, x + 1, y + h + 1, PAL.ink);
    px(g, x + 3, y + h, PAL.ink);
    px(g, x + 2, y + h + 2, PAL.ink);
    g.drawImage(label, x + 4, y + 3);
  }
}
