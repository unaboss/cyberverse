// A pixel-art screen: a small canvas (a scene is 320 x 180 game pixels unless
// it says otherwise)
// blown up by a whole number so every game pixel is a crisp square. The
// canvas grows past the scene to fill any window shape; the scene sits in the
// middle and the backdrop (wall, floor) is drawn out to the edges.

export const SCENE_W = 320;
export const SCENE_H = 180;

export class PixelScreen {
  /**
   * @param {HTMLElement} host
   * @param {{ minW?: number }} [opts] minW: the narrowest slice of the scene
   *   that must stay visible on a tall screen (it is centred on focusX).
   */
  constructor(host, { minW = 230, focusX = SCENE_W / 2, w = SCENE_W, h = SCENE_H } = {}) {
    this.host = host;
    this.sw = w;
    this.sh = h;
    this.minW = minW;
    this.focusX = focusX;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'px-canvas';
    this.ctx = /** @type {CanvasRenderingContext2D} */ (this.canvas.getContext('2d', { alpha: false }));
    host.prepend(this.canvas);
    this.fit = this.fit.bind(this);
    this.fit();
    window.addEventListener('resize', this.fit);
  }

  /** Size the canvas to the window: whole-number scale, game pixels as squares. */
  fit() {
    const dpr = window.devicePixelRatio || 1;
    const vw = this.host.clientWidth || window.innerWidth;
    const vh = this.host.clientHeight || window.innerHeight;
    const scale = Math.max(1, Math.floor(Math.min((vw * dpr) / this.minW, (vh * dpr) / this.sh)));
    this.scale = scale;
    this.W = Math.ceil((vw * dpr) / scale);
    this.H = Math.ceil((vh * dpr) / scale);
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.canvas.style.width = `${(this.W * scale) / dpr}px`;
    this.canvas.style.height = `${(this.H * scale) / dpr}px`;
    // Where the scene's (0, 0) lands on the canvas.
    const wide = this.W >= this.sw;
    this.ox = wide ? Math.floor((this.W - this.sw) / 2) : Math.round(this.W / 2 - this.focusX);
    this.oy = Math.floor((this.H - this.sh) / 2);
    this.ctx.imageSmoothingEnabled = false;
    // One game pixel in CSS pixels, so HTML on top can match the art.
    this.host.style.setProperty('--px', `${scale / dpr}px`);
    this.onfit?.();
  }

  /** A scene point to CSS pixels from the host's top-left. */
  toCss(x, y) {
    const k = this.scale / (window.devicePixelRatio || 1);
    return { x: (this.ox + x) * k, y: (this.oy + y) * k };
  }

  dispose() {
    window.removeEventListener('resize', this.fit);
    this.canvas.remove();
  }
}
