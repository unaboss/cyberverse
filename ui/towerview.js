// Inside a tower. Click a tower on the street and it opens to fill the
// screen: a pixel-art close-up of the new hire standing in front of that very
// tower (looking up at it, its storeys lit by how far you've got), and the
// tower's floors on the right, top floor first, each with a button to play
// it. Back (or Esc) closes it again. Styles: style.css, "tower view".

import { h } from './dom.js';
import { nextFloor, towerStatus } from './town.js';
import { PixelScreen } from './pixel/screen.js';
import { PAL, rect, px, dither, disc, rng } from './pixel/art.js';
import { drawTower, STOREYS } from './pixel/buildings.js';
import { drawHire, HIRE_FEET } from './pixel/hire.js';

// The close-up scene: 160 x 100 game pixels, so everything is twice as chunky
// as on the street, and the tower is drawn at double size behind him.
const SW = 160;
const SH = 100;
const GROUND = 90;
const TOWER_X = 4;
const HIM = { x: 60, y: 97 };

function towerCells(tower, done) {
  const next = nextFloor(tower, done);
  const byFloor = new Map(tower.floors.map((f) => [f.floor, f]));
  const maxFloor = Math.max(-1, ...tower.floors.map((f) => f.floor));
  const storeys = Math.max(STOREYS[tower.tier] ?? 8, maxFloor + 1);
  const cells = [];
  for (let k = 0; k < storeys; k++) {
    const f = byFloor.get(k) ?? null;
    const state = !f ? 'dark' : !f.practical ? 'coming' : done.has(f.practical) ? 'done' : f === next ? 'next' : 'open';
    cells.push({ state, order: k });
  }
  return { storeys, cells };
}

/** The scene behind the floor list, drawn every frame. */
class CloseUp {
  constructor(host, tower, done) {
    this.tower = tower;
    this.screen = new PixelScreen(host, { w: SW, h: SH, minW: 96, focusX: 50 });
    // Put his speech bubble just above his head.
    const root = host.parentElement;
    const place = () => {
      const p = this.screen.toCss(HIM.x - 4, HIM.y - 50);
      root?.style.setProperty('--say-x', `${p.x}px`);
      root?.style.setProperty('--say-y', `${p.y}px`);
    };
    this.screen.onfit = place;
    place();
    const { storeys, cells } = towerCells(tower, done);
    this.d = { tier: tower.tier, role: tower.role, storeys, cells, built: tower.floors.length > 0 };
    this.t0 = performance.now();
    const tick = (now) => {
      this.raf = requestAnimationFrame(tick);
      this.draw(Math.max(0, (now - this.t0) / 1000));
    };
    this.raf = requestAnimationFrame(tick);
  }

  draw(t) {
    const { ctx: g, W, H, ox, oy } = this.screen;
    // Night sky in dithered bands, stars, moon.
    const bands = ['#05070f', PAL.sky0, PAL.sky1, PAL.sky2, '#3a2f6e'];
    rect(g, 0, 0, W, H, bands[0]);
    bands.forEach((col, i) => {
      const y = oy - 10 + i * 18;
      rect(g, 0, y, W, H, col);
      if (i) dither(g, 0, y, W, 2, bands[i - 1]);
    });
    const r = rng(9);
    for (let i = 0; i < 30; i++) {
      const x = Math.floor(r() * W);
      const y = Math.floor(r() * (oy + 50));
      if (Math.floor((t + r() * 4) * 0.8) % 3) px(g, x, y, PAL.star);
    }
    disc(g, ox + 128, oy + 14, 6, PAL.moon);
    disc(g, ox + 131, oy + 12, 5, bands[1]);
    // The rest of the street, dim, to the right.
    const rr = rng(4);
    for (let x = ox + 86; x < W; ) {
      const bw = 10 + Math.floor(rr() * 16);
      const bh = 24 + Math.floor(rr() * 36);
      rect(g, x, oy + GROUND - bh, bw, bh, PAL.city0);
      rect(g, x, oy + GROUND - bh, bw, 1, PAL.city1);
      for (let wy = oy + GROUND - bh + 3; wy < oy + GROUND - 2; wy += 4) {
        for (let wx = x + 2; wx < x + bw - 2; wx += 4) if (rr() > 0.75) rect(g, wx, wy, 2, 2, '#6b5a3a');
      }
      x += bw + 2;
    }
    // His tower, twice the size, looming up out of the top of the screen.
    drawTower(g, ox + TOWER_X, oy + GROUND, this.d, { s: 2, clock: t, seed: 17, side: 1, lit: () => true });
    // Pavement.
    rect(g, 0, oy + GROUND, W, H - oy - GROUND, '#262d3c');
    rect(g, 0, oy + GROUND, W, 1, '#384055');
    for (let y = GROUND + 5; y < SH + 20; y += 5) rect(g, 0, oy + y, W, 1, '#1e2432');
    for (let x = ((ox % 14) + 14) % 14 - 14; x < W; x += 14) rect(g, x, oy + GROUND, 1, H, '#1e2432');
    // A glow from the lobby onto the pavement.
    dither(g, ox + TOWER_X + 20, oy + GROUND + 1, 36, 4, 'rgba(255,217,138,0.15)');

    // Him, close up: holding his laptop, looking at the floors, breathing and blinking.
    const blink = t % 3.6 < 0.13;
    const breathe = Math.floor(t * 1.1) % 2;
    const pose = { hold: true, crouch: breathe, look: { x: 1, y: t % 7 < 2 ? -1 : 0 }, face: blink ? 'blink' : 'smile' };
    dither(g, ox + HIM.x - 9, oy + HIM.y - 1, 18, 2, 'rgba(0,0,0,0.6)');
    const sprite = drawHire(pose);
    g.drawImage(sprite, ox + HIM.x - HIRE_FEET.x, oy + HIM.y - HIRE_FEET.y + 1);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.screen.dispose();
  }
}

const TIER_NAME = { intro: 'Intro', intermediate: 'Intermediate', advanced: 'Advanced' };

export class TowerView {
  /**
   * @param {{ practical: (id: string) => any, onPlay: (practical: any) => void, done: () => Set<string> }} handlers
   */
  constructor(handlers) {
    this.handlers = handlers;
    this.root = null;
    this.keys = (event) => {
      if (event.key === 'Escape' && this.root && !document.querySelector('.modal:not([hidden])')) {
        event.preventDefault();
        this.close();
      }
    };
  }

  get open() {
    return this.root !== null;
  }

  /**
   * @param {{ id: string, name: string, role: string, tier: string, blurb?: string, floors: any[] }} tower
   * @param {DOMRect | null} from  the tower on the street, so it can grow out of it
   */
  show(tower, from = null) {
    this.root?.remove();
    const done = this.handlers.done();
    const next = nextFloor(tower, done);
    const side = tower.role === 'prey' ? 'Defend' : 'Attack';
    const floors = [...tower.floors].sort((a, b) => b.floor - a.floor);

    const back = h('button', { class: 'px-btn tv-back', type: 'button' }, '← Back to the street');
    back.addEventListener('click', () => this.close());

    const list = h(
      'ol',
      { class: 'tower-floors tv-floors' },
      ...floors.map((f, i) => this.row(f, done, next, i)),
    );

    this.root = h(
      'div',
      { class: `tower-view px-ui ${tower.role} ${tower.tier}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': tower.name },
      h('div', { class: 'tv-bg', 'aria-hidden': 'true' }),
      h(
        'div',
        { class: 'tv-left' },
        back,
        h('p', { class: 'tv-say' }, next ? `Floor ${next.floor} next. Let's do this.` : floors.length ? 'All done here. Again?' : 'Nothing to climb here yet.'),
      ),
      h(
        'section',
        { class: 'tv-right' },
        h(
          'header',
          { class: 'tv-head' },
          h('div', { class: 'chips' }, h('span', { class: `chip ${tower.role}` }, side), h('span', { class: 'chip tier' }, TIER_NAME[tower.tier] ?? tower.tier)),
          h('h2', {}, tower.name),
          tower.blurb ? h('p', { class: 'note' }, tower.blurb) : null,
          h('small', { class: 'tower-status' }, towerStatus(tower, done)),
        ),
        floors.length ? list : h('p', { class: 'note' }, "This tower's floors are still being designed."),
      ),
    );

    // Grow out of the tower on the street.
    if (from) {
      const r = from;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      this.root.style.setProperty('--from', `inset(${Math.max(0, r.top)}px ${Math.max(0, vw - r.right)}px ${Math.max(0, vh - r.bottom)}px ${Math.max(0, r.left)}px round 6px)`);
    }
    document.body.append(this.root);
    document.addEventListener('keydown', this.keys, true);
    // The pixel close-up behind everything: him, in front of this tower.
    this.scene = new CloseUp(this.root.querySelector('.tv-bg'), tower, done);
    const first = this.root.querySelector('.floor-row.next button') ?? this.root.querySelector('.floor-row button') ?? back;
    setTimeout(() => first.focus({ preventScroll: true }), 500);
    this.root.querySelector('.floor-row.next')?.scrollIntoView({ block: 'center' });
  }

  row(f, done, next, i) {
    const p = f.practical ? this.handlers.practical(f.practical) : null;
    const isDone = !!p && done.has(p.id);
    const isNext = next === f;
    const dur = p ? (p.durationMin > 0 ? `${p.durationMin} min` : 'no time limit') : '';
    return h(
      'li',
      { class: `floor-row ${p ? 'open' : 'coming'}${isDone ? ' done' : ''}${isNext ? ' next' : ''}`, style: `--n:${i}` },
      h('span', { class: 'floor-no mono' }, isDone ? '✓' : String(f.floor)),
      h(
        'div',
        { class: 'floor-info' },
        h('b', {}, `Floor ${f.floor}: ${f.title}`, p?.status === 'placeholder' ? h('span', { class: 'tag' }, '  placeholder') : null),
        f.teaches ? h('small', {}, f.teaches) : null,
        p ? h('small', { class: 'meta' }, `${p.orgName} · starts ${p.startTime} · ${dur}${p.guided ? ' · guided' : ''}`) : null,
      ),
      p
        ? h('button', { class: isNext ? 'px-btn px-btn-red' : 'px-btn', type: 'button', onclick: () => this.handlers.onPlay(p) }, isDone ? 'Play again' : isNext ? 'Start here' : 'Play')
        : h('span', { class: 'coming-tag' }, 'Coming'),
    );
  }

  close(now = false) {
    const root = this.root;
    if (!root) return;
    this.root = null;
    document.removeEventListener('keydown', this.keys, true);
    const scene = this.scene;
    this.scene = null;
    setTimeout(() => scene?.dispose(), now ? 0 : 380);
    if (now) {
      root.remove();
      return;
    }
    root.classList.add('leaving');
    setTimeout(() => root.remove(), 380);
  }
}
