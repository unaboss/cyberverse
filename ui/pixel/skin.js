// The pixel skin for the isometric office (ui/floor.js).
//
// The SVG map stays exactly as it is: it still lays out the rooms, desks,
// people and machines, and still takes every click and hover. The skin draws
// the same picture again as pixel art, on a canvas under it:
//
//   - The SVG is copied into an image at a low resolution with hard edges
//     (shape-rendering: crispEdges), so every slope steps in whole pixels.
//   - It is baked eight times, once per frame of a small pixel animation:
//     people typing, robots bobbing, lights blinking, alarms turning, trees
//     swaying. The frames loop at six a second, the way sprite games move.
//   - The live SVG goes see-through, apart from its words and the effects that
//     fly over the map (sparks, beacons, the alert badges).
//   - Behind it all, a city at night: the buildings across the way, out of
//     focus, with lit windows going on and off, beacons, a plane, and traffic.
//
// When the map changes (a room opens, a machine goes down, the time of day
// moves on) the skin bakes again; a moving camera just moves the picture.

import { rng } from './art.js';

const NS = 'http://www.w3.org/2000/svg';
const FRAMES = 8;
const FPS = 6;
/**
 * Screen pixels (CSS) per art pixel the skin aims for: about one and a third
 * on a computer, about one on a phone, so desks, machines and people read
 * clearly and it still looks like pixel art.
 */
const pixelFor = (k) => Math.min(1.75, Math.max(1, 0.9 + 0.5 * k));
/** What the live map keeps on show over the pixel art. */
const LIVE = '.fx, .labels, .badge, .skin-live';

let cssCache = null;
/** Every plain style rule on the page, for the baked image to use. */
function pageCss() {
  if (cssCache) return cssCache;
  let out = '';
  for (const sheet of document.styleSheets) {
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of rules) if (rule.type === 1) out += `${rule.cssText}\n`;
  }
  cssCache = out;
  return out;
}

/** The CSS for one frame of the pixel animation; u is one art pixel in map units. */
function frameCss(i, u) {
  const at = (list) => list[i % list.length];
  const y = (n) => `transform:translateY(${(n * u).toFixed(2)}px)`;
  const ledOn = [i % 2 === 0, i % 4 < 2, i % 4 >= 2, i !== 3 && i !== 7];
  const smoke = [1, 2, 3, 4, 5]
    .map((n) => {
      const p = (i / FRAMES + n * 0.2) % 1;
      return `.fx-smoke circle:nth-child(${n}){opacity:${(0.75 * (1 - p)).toFixed(2)};transform:translate(${(4 * p).toFixed(1)}px,${(-30 * p).toFixed(1)}px) scale(${(0.6 + 1.2 * p).toFixed(2)})}`;
    })
    .join('');
  const wash = at([0.06, 0.12, 0.18, 0.24, 0.24, 0.18, 0.12, 0.06]);
  return `
.person.seated{${y(at([0, 0, -1, 0, 0, 0, -1, 0]))}}
.bot{${y(at([0, -1, -1, -2, -2, -2, -1, 0]))}}
.bot-eye{opacity:${i === 5 ? 0.15 : 1}}
.bot-tip{opacity:${i < 4 ? 1 : 0.15}}
.holo-ring{opacity:${at([0.35, 0.5, 0.7, 0.9, 0.9, 0.7, 0.5, 0.35])}}
${ledOn.map((on, k) => `.host .led.blink.lb${k}{opacity:${on ? 1 : 0.15}}`).join('\n')}
${smoke}
.fx-fire{transform:${i % 2 ? 'scale(1.05,1.15)' : 'scale(0.85,0.8)'}}
.host.encrypted .fx-lock{${y(at([0, -1, -2, -1]))}}
.host.isolated .fx-hazard{stroke-dashoffset:${(-i * 2.25).toFixed(2)}}
.host.rebuilding .fx-spinner{stroke-dashoffset:${(-i * 4.5).toFixed(2)}}
.host.owned .fx-owned{opacity:${at([0.35, 0.6, 0.9, 0.6])}}
.alarm-dome{${i % 4 < 2 ? '' : 'fill:#7f1d1d!important'}}
.alarm-glow{opacity:${at([0.55, 0.36, 0.18, 0])}}
.alarm-beams{transform:rotate(${i * 45}deg)}
.room.hot-high .room-alert,.room.hot-critical .room-alert{opacity:${wash}}
.room.hot-medium .room-alert{opacity:${(wash * 0.66).toFixed(3)}}
.room.glow .room-floor{fill:${i % 4 < 2 ? '#1f2a1a' : '#4a4214'}}
.screen-text.st0{opacity:${i % 4 === 3 ? 0 : 1}}
.screen-text.st1{opacity:${i < 2 ? 0 : 1}}
.screen-text.st2{opacity:${i === 5 || i === 6 ? 0 : 1}}
.tree-crown.tc0{transform:translateX(${(at([0, 0, 1, 1, 1, 0, 0, 0]) * u).toFixed(2)}px)}
.tree-crown.tc1{transform:translateX(${(at([1, 1, 0, 0, 0, 0, 1, 1]) * u).toFixed(2)}px)}
.tree-crown.tc2{transform:translateX(${(at([0, 1, 1, 0, 0, 0, 0, 0]) * u).toFixed(2)}px)}
`;
}

export class PixelSkin {
  /**
   * @param {SVGSVGElement} svg the live isometric map
   * @param {HTMLCanvasElement} canvas a canvas filling the stage, under the map
   */
  constructor(svg, canvas) {
    this.svg = svg;
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.on = false;
    this.frames = null; // { list: canvas[], x, y, s } once baked
    this.dirty = false;
    this.baking = false;
    this.city = new City();
    this.observer = new MutationObserver((records) => this.changed(records));
    this.loop = this.loop.bind(this);
    this.camIdle = 0;
  }

  /** Turn the skin on or off for this round's map. */
  enable(on) {
    if (on === this.on) return;
    this.on = on;
    this.svg.classList.toggle('skin', on);
    this.canvas.style.display = on ? '' : 'none';
    if (on) {
      this.observer.observe(this.svg, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'transform', 'points', 'd'] });
      this.request();
      requestAnimationFrame(this.loop);
    } else {
      this.observer.disconnect();
      this.frames = null;
    }
  }

  /** Something on the map changed: bake again, unless it is only the live layer. */
  changed(records) {
    for (const r of records) {
      const t = r.target;
      if (t === this.svg && r.type === 'attributes') {
        if (r.attributeName !== 'class') continue;
        const key = this.rootKey();
        if (key === this.lastRootKey) continue;
        this.request();
        return;
      }
      if (t instanceof Element && t.closest(LIVE)) continue;
      if (r.type === 'childList' && [...r.addedNodes, ...r.removedNodes].every((n) => n instanceof Element && n.matches(`${LIVE}, ${LIVE} *`))) continue;
      this.request();
      return;
    }
  }

  /** The map's own classes that change the picture (time of day), not the camera's. */
  rootKey() {
    return [...this.svg.classList].filter((c) => !['grabbing', 'zoomed', 'skin'].includes(c)).sort().join(' ');
  }

  request() {
    if (!this.on) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.bake(), 40);
  }

  /** How many art pixels per map unit suit the camera now. */
  wantScale() {
    const m = this.svg.getScreenCTM();
    if (!m || !m.a) return 0.5;
    const s = m.a / pixelFor(m.a);
    // Whole half-octave steps, so a small zoom doesn't bake the map again.
    const q = 2 ** (Math.round(Math.log2(s) * 2) / 2);
    return Math.min(2, Math.max(0.18, q));
  }

  async bake() {
    if (!this.on) return;
    if (this.baking) {
      this.dirty = true;
      return;
    }
    if (!this.svg.firstElementChild || this.svg.getBoundingClientRect().width === 0) return;
    this.baking = true;
    this.dirty = false;
    try {
      // Rooms dropping in during the intro stay vector until they land.
      for (const room of this.svg.querySelectorAll('.room')) {
        const moving = room.getAnimations().some((a) => a.playState === 'running' || a.playState === 'pending');
        if (moving && !room.classList.contains('skin-live')) {
          this.quiet(() => room.classList.add('skin-live'));
          Promise.all(room.getAnimations().map((a) => a.finished)).then(
            () => this.quiet(() => room.classList.remove('skin-live')) || this.request(),
            () => this.quiet(() => room.classList.remove('skin-live')) || this.request(),
          );
        }
      }
      this.lastRootKey = this.rootKey();
      // The back corner of the lawn: the city's horizon sits just behind it.
      const lawns = [...this.svg.querySelectorAll('.lawn')].map((n) => n.getBBox());
      const back = lawns.length ? Math.min(...lawns.map((b) => b.y)) : null;
      let s = this.wantScale();
      const box = this.svg.getBBox();
      const pad = 16;
      const bx = Math.floor(box.x - pad);
      const by = Math.floor(box.y - pad);
      let bw = box.width + pad * 2;
      let bh = box.height + pad * 2;
      // Keep the bitmaps a sensible size.
      const most = 3.2e6;
      if (bw * s * bh * s > most) s = Math.sqrt(most / (bw * bh));
      const w = Math.ceil(bw * s);
      const h = Math.ceil(bh * s);
      bw = w / s;
      bh = h / s;

      const clone = /** @type {SVGSVGElement} */ (this.svg.cloneNode(true));
      clone.classList.remove('skin', 'grabbing');
      clone.setAttribute('width', String(w));
      clone.setAttribute('height', String(h));
      clone.setAttribute('viewBox', `${bx} ${by} ${bw} ${bh}`);
      clone.setAttribute('preserveAspectRatio', 'none');
      for (const n of clone.querySelectorAll(LIVE)) n.remove();
      for (const n of clone.querySelectorAll('text, .ground')) n.remove();
      clone.querySelectorAll('.led.blink').forEach((n, k) => n.classList.add(`lb${(k * 7 + (k >> 2)) % 4}`));
      clone.querySelectorAll('.screen-text').forEach((n, k) => n.classList.add(`st${(k * 5 + (k >> 1)) % 3}`));
      clone.querySelectorAll('.tree-crown').forEach((n, k) => n.classList.add(`tc${k % 3}`));
      const style = document.createElementNS(NS, 'style');
      style.textContent = '@@CSS@@';
      clone.insertBefore(style, clone.firstChild);
      const base = `${pageCss()}
#floor{background:none!important}
*{animation:none!important;transition:none!important;shape-rendering:crispEdges}
`;
      const [head, tail] = new XMLSerializer().serializeToString(clone).split('@@CSS@@');
      const u = 1 / s;
      const list = await Promise.all(
        Array.from({ length: FRAMES }, async (_, i) => {
          const img = new Image();
          img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(head + base + frameCss(i, u) + tail)}`;
          await img.decode();
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const g = c.getContext('2d');
          g.drawImage(img, 0, 0, w, h);
          return c;
        }),
      );
      if (this.on) this.frames = { list, x: bx, y: by, s, w, h, back: back ?? by + 40 };
    } catch (error) {
      console.warn('pixel skin: bake failed', error);
    } finally {
      this.baking = false;
      if (this.dirty) this.request();
    }
  }

  /** Change the map without baking again for it. */
  quiet(fn) {
    fn();
    this.observer.takeRecords();
  }

  loop(now) {
    if (!this.on) return;
    requestAnimationFrame(this.loop);
    if (document.hidden || this.canvas.offsetParent === null) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    const W = Math.round(rect.width * dpr);
    const H = Math.round(rect.height * dpr);
    if (!W || !H) return;
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
    const m = this.svg.getScreenCTM();
    const g = this.g;
    // Where the map's units land on this canvas, in device pixels.
    const k = (m?.a ?? 1) * dpr;
    const ex = ((m?.e ?? 0) - rect.left) * dpr;
    const ey = ((m?.f ?? 0) - rect.top) * dpr;
    this.city.draw(g, W, H, now / 1000, { k, ex, ey, box: this.frames, time: this.rootKey(), dpr });
    const f = this.frames;
    if (f) {
      const frame = f.list[Math.floor((now / 1000) * FPS) % f.list.length];
      this.blit(g, frame, Math.round(f.x * k + ex), Math.round(f.y * k + ey), k / f.s, W, H);
    }
    // Bake again at a better size once the camera settles at a new zoom.
    if (f && m) {
      const want = this.wantScale();
      const key = `${m.a.toFixed(4)}`;
      if (key !== this.camKey) {
        this.camKey = key;
        this.camIdle = now;
      } else if (want !== f.s && now - this.camIdle > 260 && !this.baking && Math.abs(Math.log2(want / f.s)) > 0.4) {
        this.camIdle = Infinity;
        this.request();
      }
    }
  }

  /**
   * Draw the art at z device pixels per art pixel. Between whole sizes it is blown
   * up to the next whole size with hard edges, then scaled down smoothly, so every
   * pixel stays square and even.
   */
  blit(g, img, ox, oy, z, W, H) {
    const iw = img.width;
    const ih = img.height;
    if (z >= 1 && Math.abs(z - Math.round(z)) < 1e-3) {
      g.imageSmoothingEnabled = false;
      g.drawImage(img, ox, oy, iw * z, ih * z);
      return;
    }
    const k = Math.max(1, Math.ceil(z));
    const x0 = Math.max(0, Math.floor(-ox / z));
    const y0 = Math.max(0, Math.floor(-oy / z));
    const x1 = Math.min(iw, Math.ceil((W - ox) / z));
    const y1 = Math.min(ih, Math.ceil((H - oy) / z));
    const sw = x1 - x0;
    const sh = y1 - y0;
    if (sw <= 0 || sh <= 0) return;
    if (!this.up || this.up.width < sw * k || this.up.height < sh * k) {
      this.up = document.createElement('canvas');
      this.up.width = Math.max(sw * k, this.up?.width ?? 0);
      this.up.height = Math.max(sh * k, this.up?.height ?? 0);
      this.upG = this.up.getContext('2d');
    }
    const u = this.upG;
    u.imageSmoothingEnabled = false;
    u.clearRect(0, 0, sw * k, sh * k);
    u.drawImage(img, x0, y0, sw, sh, 0, 0, sw * k, sh * k);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'medium';
    g.drawImage(this.up, 0, 0, sw * k, sh * k, ox + x0 * z, oy + y0 * z, sw * z, sh * z);
  }
}

// ------------------------------------------------------------------ the city

const SKIES = {
  night: { top: '#060818', mid: '#0e1233', low: '#251c46', haze: '#4a2a58', ground: '#080b18', far: '#141a3a', near: '#0b0f26', stars: true },
  dusk: { top: '#0d1030', mid: '#2a2050', low: '#6b3458', haze: '#c2664a', ground: '#0c0e1e', far: '#2a2148', near: '#151633', stars: false },
  day: { top: '#173252', mid: '#28507a', low: '#5d86a8', haze: '#9bb8c9', ground: '#0d1522', far: '#40607e', near: '#2a405a', stars: false },
};
const LIT = ['#ffd27a', '#ffd27a', '#ffe6a8', '#fff3d1', '#7fd8ff', '#ff9a5c'];
const NEON = ['#ff4fa3', '#35d0e0', '#b26bff', '#ffd447'];

/**
 * The buildings across the street, out of focus behind the office: drawn as small
 * pixel art, blurred, then blown up soft. Windows go on and off, beacons blink on
 * the roofs, a plane crosses now and then, and traffic runs along the bottom.
 */
class City {
  constructor() {
    this.low = document.createElement('canvas');
    this.lowG = this.low.getContext('2d');
    this.soft = document.createElement('canvas');
    this.softG = this.soft.getContext('2d');
    this.built = 0;
    this.lastDraw = -1;
  }

  /** Lay the skyline out: two rows of buildings, each with its windows. */
  build(width) {
    const r = rng(7331);
    const rows = [];
    for (const [layer, minH, maxH, minW, maxW] of [
      [0, 18, 46, 8, 20],
      [1, 22, 64, 10, 26],
    ]) {
      const list = [];
      let x = -20;
      while (x < width + 40) {
        const w = Math.round(minW + r() * (maxW - minW));
        const h = Math.round(minH + r() * (maxH - minH));
        const b = { x, w, h, layer, wins: [], top: r(), neon: r() < 0.18 ? NEON[Math.floor(r() * NEON.length)] : null, beacon: r() < 0.25, phase: r() * 3 };
        // Windows on a grid; most dark, some lit. The near row's are bigger.
        const step = layer ? 4 : 2;
        const size = layer ? 2 : 1;
        for (let wy = 3; wy < h - 2; wy += step) {
          for (let wx = 2; wx < w - size; wx += step) {
            if (r() < (layer ? 0.42 : 0.3)) b.wins.push({ x: wx, y: wy, size, c: LIT[Math.floor(r() * LIT.length)], seed: r(), rate: 6 + r() * 30 });
          }
        }
        list.push(b);
        x += w + Math.round(r() * (layer ? 4 : 1));
      }
      rows.push(list);
    }
    this.rows = rows;
    this.span = width;
    this.cars = Array.from({ length: 14 }, () => ({ at: r(), speed: (0.012 + r() * 0.02) * (r() < 0.5 ? 1 : -1), red: r() < 0.5 }));
    this.stars = Array.from({ length: 60 }, () => ({ x: r(), y: r(), tw: r() * 6 }));
  }

  draw(g, W, H, t, { k, ex, ey, box, time, dpr }) {
    const phase = /t-day/.test(time) ? 'day' : /t-dusk/.test(time) ? 'dusk' : 'night';
    const sky = SKIES[phase];
    // The city is drawn small, one art pixel to every four screen pixels.
    const P = 4 * dpr;
    const lw = Math.ceil(W / P) + 2;
    const lh = Math.ceil(H / P) + 2;
    if (!this.rows || this.span < lw + 200) this.build(lw + 400);
    // Where the horizon sits: a little below the back corner of the office, so
    // the buildings rise up behind it.
    const backY = box ? (box.back + 14) * k + ey : H * 0.4;
    const horizon = Math.round(Math.min(lh * 0.7, Math.max(lh * 0.14, backY / P)));
    // A small drift with the camera, so the city feels far away.
    const drift = box ? -((ex - W / 2) / P) * 0.06 : 0;
    // Redraw the small city ten times a second; it moves slowly.
    const tick = Math.floor(t * 10);
    if (tick !== this.lastDraw || this.low.width !== lw || this.low.height !== lh || this.lastPhase !== phase || Math.abs((this.lastHorizon ?? 0) - horizon) > 0 || Math.abs((this.lastDrift ?? 0) - drift) > 0.5) {
      this.lastDraw = tick;
      this.lastPhase = phase;
      this.lastHorizon = horizon;
      this.lastDrift = drift;
      this.paint(lw, lh, horizon, drift, t, sky);
    }
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(this.soft, 0, 0, lw, lh, -P, -P, lw * P, lh * P);
  }

  paint(lw, lh, horizon, drift, t, sky) {
    if (this.low.width !== lw || this.low.height !== lh) {
      this.low.width = lw;
      this.low.height = lh;
      this.soft.width = lw;
      this.soft.height = lh;
    }
    const g = this.lowG;
    g.imageSmoothingEnabled = false;
    // Sky.
    const grad = g.createLinearGradient(0, 0, 0, horizon);
    grad.addColorStop(0, sky.top);
    grad.addColorStop(0.55, sky.mid);
    grad.addColorStop(0.9, sky.low);
    grad.addColorStop(1, sky.haze);
    g.fillStyle = grad;
    g.fillRect(0, 0, lw, horizon + 1);
    if (sky.stars) {
      for (const s of this.stars) {
        const y = Math.floor(s.y * horizon * 0.7);
        const on = Math.sin(t * 1.3 + s.tw * 7) > -0.3;
        if (!on) continue;
        g.fillStyle = s.tw > 4.5 ? '#c9d4ff' : '#6f7bb0';
        g.fillRect(Math.floor(s.x * lw), y, 1, 1);
      }
    }
    // A plane crossing high up, every forty seconds or so.
    const pt = (t % 40) / 40;
    if (pt < 0.5) {
      const x = Math.floor(lw * (1.1 - pt * 2.4));
      const y = Math.floor(horizon * 0.22 + pt * 6);
      g.fillStyle = Math.floor(t * 2) % 2 ? '#ff4a4a' : '#ffffff';
      g.fillRect(x, y, 1, 1);
      g.fillStyle = '#8fa0c8';
      g.fillRect(x + 2, y, 1, 1);
    }
    // Buildings: the far row, then the near row, each sitting on the horizon.
    for (const row of this.rows) {
      for (const b of row) {
        const x = Math.round(b.x + drift * (b.layer ? 1 : 0.5) - 100);
        if (x > lw || x + b.w < 0) continue;
        const h = b.layer ? b.h : Math.round(b.h * 0.8);
        const y = horizon - h + (b.layer ? 2 : 0);
        g.fillStyle = b.layer ? sky.near : sky.far;
        g.fillRect(x, y, b.w, h + 4);
        // A lighter edge on the left, for a bit of shape.
        g.fillStyle = b.layer ? 'rgb(255 255 255 / 0.05)' : 'rgb(255 255 255 / 0.04)';
        g.fillRect(x, y, 1, h);
        // Roof detail.
        if (b.top < 0.3) {
          g.fillStyle = b.layer ? sky.near : sky.far;
          g.fillRect(x + Math.floor(b.w / 2) - 1, y - 4, 2, 4);
        }
        if (b.beacon && Math.floor(t * 1.2 + b.phase) % 2 === 0) {
          g.fillStyle = '#ff3b4e';
          g.fillRect(x + Math.floor(b.w / 2) - 1, y - (b.top < 0.3 ? 5 : 1), 1, 1);
        }
        for (const w of b.wins) {
          // Each window turns on and off on its own slow clock.
          const on = Math.sin(t / w.rate + w.seed * 40) > -0.55;
          if (!on) continue;
          g.globalAlpha = b.layer ? 0.95 : 0.6;
          g.fillStyle = w.c;
          g.fillRect(x + w.x, y + w.y, w.size, w.size === 2 ? 1 + (w.seed > 0.5 ? 1 : 0) : 1);
        }
        g.globalAlpha = 1;
        if (b.neon) {
          const lit = Math.sin(t * 2 + b.phase * 5) > -0.8;
          g.fillStyle = lit ? b.neon : sky.near;
          g.fillRect(x + 2, y + 4, Math.max(2, b.w - 4), 2);
        }
      }
    }
    // Our side of the street: dark ground, a glow along the far kerb, and traffic.
    const gg = g.createLinearGradient(0, horizon, 0, lh);
    gg.addColorStop(0, sky.near);
    gg.addColorStop(0.12, sky.ground);
    gg.addColorStop(1, '#04060d');
    g.fillStyle = gg;
    g.fillRect(0, horizon + 2, lw, lh - horizon);
    for (const c of this.cars) {
      const at = (((c.at + t * c.speed) % 1) + 1) % 1;
      const x = Math.floor(at * (lw + 20)) - 10;
      g.fillStyle = c.speed > 0 ? '#fff1c4' : '#ff4a4a';
      g.fillRect(x, horizon + 3 + (c.speed > 0 ? 0 : 1), 2, 1);
    }

    // Out of focus: blur the small city before it is blown up.
    const s = this.softG;
    s.clearRect(0, 0, lw, lh);
    s.filter = 'blur(1px)';
    s.drawImage(this.low, 0, 0);
    s.filter = 'none';
    // Soft glows from the brightest lights, like a lens would show them.
    s.globalCompositeOperation = 'lighter';
    s.globalAlpha = 0.18;
    s.filter = 'blur(3px)';
    s.drawImage(this.low, 0, 0);
    s.filter = 'none';
    s.globalAlpha = 1;
    s.globalCompositeOperation = 'source-over';
  }
}
