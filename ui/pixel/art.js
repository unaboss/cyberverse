// Small drawing kit for the pixel art: the palette, rectangles, chunky lines,
// checkerboard dithering, a one-pixel ink outline, and crisp text from the
// pixel fonts in ui/fonts. Everything snaps to whole pixels.

export const PAL = {
  ink: '#0b0d14',
  // The office at night.
  ceil: '#141826', wall0: '#1a2032', wall1: '#212a40', wall2: '#2a3550', wallHi: '#34415f',
  base: '#2c3142', floor0: '#231d2c', floor1: '#2e2639', floor2: '#3a3047', floorHi: '#4a3d5a',
  sky0: '#10143a', sky1: '#1c1f52', sky2: '#2d2a66', sky3: '#4a347a',
  city0: '#0c1030', city1: '#161c46', city2: '#222a5e',
  litY: '#ffd27a', litB: '#7fd8ff', litP: '#ff7ab6', moon: '#efe9cf', moonD: '#cfc6a4', star: '#c9d4ff',
  frame0: '#2a2335', frame1: '#3d3350', frame2: '#574a70',
  wood0: '#3e2a22', wood1: '#5a3d2e', wood2: '#7a5640', wood3: '#946a4c',
  metal0: '#262a38', metal1: '#3b4258', metal2: '#5c6683', metal3: '#8a95b3',
  screen: '#0a1820', code0: '#3be3a0', code1: '#4cc3ff', code2: '#7d8aa3', code3: '#ffd27a',
  red0: '#5a0f1c', red1: '#a3162c', red2: '#ff3b4e', red3: '#ff8a8a',
  lamp: '#ffe6a8', lampD: '#c9a65a', glow: '#3a3550',
  leaf0: '#14402c', leaf1: '#1f6a42', leaf2: '#38a05c', pot0: '#7a3f2c', pot1: '#a95a3c',
  cyan: '#35d0e0', cyanD: '#1a7f8c', white: '#f4f6fb', paper: '#d9dde8',
  // The new hire.
  skin0: '#5e3a28', skin1: '#7c4e34', skin2: '#9a6544', blush: '#b4584e',
  hair0: '#120e0c', hair1: '#2a201b',
  shirt0: '#9eaac2', shirt1: '#d9e0ec', shirt2: '#f4f6fb',
  pants0: '#151d36', pants1: '#22305a', pants2: '#33447a',
  shoe0: '#101014', shoe1: '#2a2a33',
  lanyard: '#2f7dff', badge: '#ffd447', badgeD: '#c9932a', mouth: '#5a1420', tongue: '#d8505c',
  // The laptop box.
  box0: '#7a4c26', box1: '#a8703a', box2: '#c98f52', box3: '#e0b276', tape: '#e9dcb4',
  sun: '#ffe066',
};

export const rect = (g, x, y, w, h, c) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
};

export const px = (g, x, y, c) => rect(g, x, y, 1, 1, c);

/** A chunky line: a square brush of size w stamped along it. */
export function thick(g, x0, y0, x1, y1, w, c) {
  g.fillStyle = c;
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  const h = Math.floor(w / 2);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n);
    const y = Math.round(y0 + ((y1 - y0) * i) / n);
    g.fillRect(x - h, y - h, w, w);
  }
}

/** Checkerboard fill: every other pixel, the classic pixel-art half-tone. */
export function dither(g, x, y, w, h, c, phase = 0) {
  g.fillStyle = c;
  x = Math.round(x);
  y = Math.round(y);
  for (let j = 0; j < h; j++) {
    for (let i = (j + phase + x + y) & 1; i < w; i += 2) g.fillRect(x + i, y + j, 1, 1);
  }
}

/** A filled circle, pixel by pixel. */
export function disc(g, cx, cy, r, c) {
  g.fillStyle = c;
  for (let y = -r; y <= r; y++) {
    const half = Math.floor(Math.sqrt(r * r - y * y + r * 0.8));
    g.fillRect(Math.round(cx - half), Math.round(cy + y), half * 2 + 1, 1);
  }
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { willReadFrequently: true }));
  g.imageSmoothingEnabled = false;
  return { c, g };
}

/** Give everything drawn on the canvas a one-pixel ink outline. */
export function outline(c, color = PAL.ink) {
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { willReadFrequently: true }));
  const { width: w, height: h } = c;
  const img = g.getImageData(0, 0, w, h);
  const a = img.data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
  const add = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) add.push(x, y);
    }
  }
  g.fillStyle = color;
  for (let i = 0; i < add.length; i += 2) g.fillRect(add[i], add[i + 1], 1, 1);
}

/** A sprite from rows of letters, each letter a palette key in `keys` ('.' is empty). */
export function sprite(rows, keys) {
  const { c, g } = makeCanvas(rows[0].length, rows.length);
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch !== '.' && keys[ch]) px(g, x, y, keys[ch]);
    });
  });
  return c;
}

// Pixel fonts, from ui/fonts (all SIL Open Font License).
const FONTS = [
  ['Silkscreen', 'silkscreen.woff2'],
  ['Press Start 2P', 'press-start-2p.woff2'],
  ['Pixelify Sans', 'pixelify-sans.woff2'],
];
let fontsReady = null;
export function loadFonts() {
  if (!fontsReady) {
    fontsReady = Promise.all(
      FONTS.map(([family, file]) => {
        if (typeof FontFace === 'undefined') return null;
        const face = new FontFace(family, `url(${new URL(`../fonts/${file}`, import.meta.url)})`);
        return face.load().then((f) => document.fonts.add(f)).catch(() => null);
      }),
    );
  }
  return fontsReady;
}

const textCache = new Map();
/**
 * Crisp pixel text: drawn with the pixel font, then every pixel made fully on
 * or fully off so it never goes blurry. Silkscreen at 8px is 5 pixels tall.
 */
export function text(str, color, { font = '8px Silkscreen', shadow = null } = {}) {
  const key = `${str}|${color}|${font}|${shadow}`;
  const hit = textCache.get(key);
  if (hit) return hit;
  const probe = makeCanvas(1, 1).g;
  probe.font = font;
  const size = parseInt(font, 10) || 8;
  const w = Math.ceil(probe.measureText(str).width) + 2;
  const h = size + 4;
  const { c, g } = makeCanvas(w, h);
  g.font = font;
  g.textBaseline = 'top';
  g.fillStyle = color;
  g.fillText(str, 0, 1);
  const img = g.getImageData(0, 0, w, h);
  const [r, gg, b] = hex(color);
  for (let i = 0; i < img.data.length; i += 4) {
    const on = img.data[i + 3] > 110;
    img.data[i] = r;
    img.data[i + 1] = gg;
    img.data[i + 2] = b;
    img.data[i + 3] = on ? 255 : 0;
  }
  g.putImageData(img, 0, 0);
  // Trim to the lit pixels so callers can centre text exactly.
  const out = trim(c);
  // Until the pixel font has loaded the browser draws a stand-in: don't keep that.
  const keep = typeof document === 'undefined' || document.fonts.check(font);
  if (shadow) {
    const { c: s, g: sg } = makeCanvas(out.width + 1, out.height + 1);
    sg.drawImage(tint(out, shadow), 1, 1);
    sg.drawImage(out, 0, 0);
    if (keep) textCache.set(key, s);
    return s;
  }
  if (keep) textCache.set(key, out);
  return out;
}

function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function tint(src, color) {
  const { c, g } = makeCanvas(src.width, src.height);
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, src.width, src.height);
  return c;
}

function trim(src) {
  const g = /** @type {CanvasRenderingContext2D} */ (src.getContext('2d', { willReadFrequently: true }));
  const { width: w, height: h } = src;
  const a = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (a[(y * w + x) * 4 + 3]) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return makeCanvas(1, 1).c;
  const { c, g: og } = makeCanvas(x1 - x0 + 1, y1 - y0 + 1);
  og.drawImage(src, -x0, -y0);
  return c;
}

/** A tiny seeded random generator, so the city looks the same every time. */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
