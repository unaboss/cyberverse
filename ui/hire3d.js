// The new hire in 3D. The model (ui/models/new-hire.glb) is built in Blender
// by models/new-hire.blender.py: rounded parts hung on named joints (Hips,
// Spine, Neck, Head, Look, UpperArm_L, ForeArm_L, Thigh_L, Shin_L, and the
// _R side). The moves are made here, in code, as keyframed clips on those
// joints, so they are easy to tune without going back to Blender.
//
// A Puppet draws him on a transparent canvas laid over a scene, and follows an
// anchor element in that scene (a thin rect from his feet to the top of his
// head), so the scene's own movement (hops, walks, zooms) carries him along.
// Clips play in layers that touch different joints, so he can walk while he
// holds the box, or look up while his legs stand still:
//   legs: stand, walk, hop        arms: rest, wave, hold, up
//   head: idle, up, side          body: breathe, stagger
// If WebGL is missing, nothing is drawn and the flat drawing stays.

import * as THREE from './vendor/three/build/three.module.js';
import { GLTFLoader } from './vendor/three/examples/jsm/loaders/GLTFLoader.js';

const MODEL_URL = 'models/new-hire.glb';

let modelPromise = null;
function loadModel() {
  modelPromise ??= new GLTFLoader().loadAsync(MODEL_URL).then((gltf) => gltf.scene);
  return modelPromise;
}

/** True when this browser can draw WebGL. */
export function canDraw3d() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------ clips

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

/** A quaternion from rotations about x, then z, then y (radians). */
function q(x = 0, z = 0, y = 0) {
  const out = new THREE.Quaternion().setFromAxisAngle(X, x);
  out.premultiply(new THREE.Quaternion().setFromAxisAngle(Z, z));
  out.premultiply(new THREE.Quaternion().setFromAxisAngle(Y, y));
  return out;
}

/** A rotation track: joint name, times (s), and [x, z, y] angles per key. */
function rot(joint, times, angles, rest) {
  const values = [];
  for (const [x, z, y] of angles) {
    const r = q(x, z, y);
    if (rest) r.premultiply(rest);
    values.push(r.x, r.y, r.z, r.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${joint}.quaternion`, times, values);
}

function scaleTrack(joint, times, scales) {
  return new THREE.VectorKeyframeTrack(`${joint}.scale`, times, scales.flat());
}

function buildClips() {
  const c = {};
  const clip = (name, duration, tracks) => (c[name] = new THREE.AnimationClip(name, duration, tracks));

  // Legs.
  clip('legs.stand', 1, [
    rot('Thigh_L', [0], [[0, 0, 0]]), rot('Thigh_R', [0], [[0, 0, 0]]),
    rot('Shin_L', [0], [[0, 0, 0]]), rot('Shin_R', [0], [[0, 0, 0]]),
  ]);
  const w = [0, 0.15, 0.3, 0.45, 0.6];
  clip('legs.walk', 0.6, [
    rot('Thigh_L', w, [[-0.5, 0, 0], [0, 0, 0], [0.45, 0, 0], [0, 0, 0], [-0.5, 0, 0]]),
    rot('Thigh_R', w, [[0.45, 0, 0], [0, 0, 0], [-0.5, 0, 0], [0, 0, 0], [0.45, 0, 0]]),
    rot('Shin_L', w, [[0.2, 0, 0], [0.7, 0, 0], [0.1, 0, 0], [0.15, 0, 0], [0.2, 0, 0]]),
    rot('Shin_R', w, [[0.1, 0, 0], [0.15, 0, 0], [0.2, 0, 0], [0.7, 0, 0], [0.1, 0, 0]]),
  ]);
  const hp = [0, 0.12, 0.26, 0.4, 0.53];
  clip('legs.hop', 0.53, [
    rot('Thigh_L', hp, [[0, 0, 0], [-0.9, 0.12, 0], [-1.0, 0.15, 0], [-0.4, 0.05, 0], [0, 0, 0]]),
    rot('Thigh_R', hp, [[0, 0, 0], [-0.9, -0.12, 0], [-1.0, -0.15, 0], [-0.4, -0.05, 0], [0, 0, 0]]),
    rot('Shin_L', hp, [[0, 0, 0], [1.3, 0, 0], [1.4, 0, 0], [0.5, 0, 0], [0, 0, 0]]),
    rot('Shin_R', hp, [[0, 0, 0], [1.3, 0, 0], [1.4, 0, 0], [0.5, 0, 0], [0, 0, 0]]),
  ]);

  // Arms. L is his left, on the viewer's right.
  clip('arms.rest', 1, [
    rot('UpperArm_L', [0], [[0, 0.06, 0]]), rot('UpperArm_R', [0], [[0, -0.06, 0]]),
    rot('ForeArm_L', [0], [[-0.1, 0, 0]]), rot('ForeArm_R', [0], [[-0.1, 0, 0]]),
  ]);
  const sw = [0, 0.3, 0.6];
  clip('arms.swing', 0.6, [
    rot('UpperArm_L', sw, [[0.4, 0.06, 0], [-0.4, 0.06, 0], [0.4, 0.06, 0]]),
    rot('UpperArm_R', sw, [[-0.4, -0.06, 0], [0.4, -0.06, 0], [-0.4, -0.06, 0]]),
    rot('ForeArm_L', [0], [[-0.3, 0, 0]]), rot('ForeArm_R', [0], [[-0.3, 0, 0]]),
  ]);
  const wv = [0, 0.18, 0.36, 0.54, 0.72];
  clip('arms.wave', 0.72, [
    rot('UpperArm_L', wv, [[0, 2.5, 0], [0, 2.75, 0], [0, 2.5, 0], [0, 2.75, 0], [0, 2.5, 0]]),
    rot('ForeArm_L', wv, [[0, 0.5, 0], [0, -0.2, 0], [0, 0.5, 0], [0, -0.2, 0], [0, 0.5, 0]]),
    rot('UpperArm_R', [0], [[0, -0.06, 0]]), rot('ForeArm_R', [0], [[-0.1, 0, 0]]),
  ]);
  clip('arms.hold', 1, [
    rot('UpperArm_L', [0], [[-0.55, -0.05, 0]]), rot('UpperArm_R', [0], [[-0.55, 0.05, 0]]),
    rot('ForeArm_L', [0], [[-0.95, -0.15, 0]]), rot('ForeArm_R', [0], [[-0.95, 0.15, 0]]),
  ]);
  clip('arms.up', 1, [
    rot('UpperArm_L', [0], [[0, 0.9, 0]]), rot('UpperArm_R', [0], [[0, -0.9, 0]]),
    rot('ForeArm_L', [0], [[0, 0.3, 0]]), rot('ForeArm_R', [0], [[0, -0.3, 0]]),
  ]);

  // Head (on the Head joint; the Look joint above it is turned by code).
  const hi = [0, 1.5, 3];
  clip('head.idle', 3, [rot('Head', hi, [[0, 0.03, 0], [0.02, -0.03, 0], [0, 0.03, 0]])]);
  clip('head.up', 1, [rot('Head', [0], [[-0.38, 0, 0]])]);
  clip('head.side', 1, [rot('Head', [0], [[0, 0, 0.45]])]);

  // Body.
  clip('body.breathe', 3, [scaleTrack('Spine', [0, 1.5, 3], [[1, 1, 1], [1.015, 1.02, 1.015], [1, 1, 1]])]);
  const st = [0, 0.1, 0.3, 0.6];
  clip('body.stagger', 0.6, [rot('Spine', st, [[0, 0, 0], [0.28, 0, 0], [-0.08, 0, 0], [0, 0, 0]])]);
  return c;
}

let CLIPS = null;

// ------------------------------------------------------------------ puppet

export class Puppet {
  /**
   * @param {HTMLElement} host   the element his canvas covers (position: relative or fixed)
   * @param {{ anchor?: () => Element | null, fit?: { height: number, bottom: number } }} options
   *   anchor: follow this element (feet at its bottom, head at its top)
   *   fit: or stand him in the host, `height` and `bottom` as fractions of the host's height
   */
  constructor(host, { anchor = null, fit = null } = {}) {
    this.host = host;
    this.anchor = anchor;
    this.fit = fit;
    this.layers = {};
    this.look = { x: 0, y: 0, tx: 0, ty: 0 };
    this.alive = true;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'puppet-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    host.append(this.canvas);
    this.ready = this.init();
  }

  async init() {
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true, premultipliedAlpha: true });
    } catch {
      this.canvas.remove();
      return false;
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(0, 1, 0, -1, -20000, 20000);
    this.camera.position.set(0, 0, 10);
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.6);
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(2, 3, 5);
    const rim = new THREE.DirectionalLight(0x7dd3fc, 1.6);
    rim.position.set(-3, 2, -4);
    this.scene.add(hemi, key, rim);

    const source = await loadModel().catch(() => null);
    if (!source || !this.alive) return false;
    CLIPS ??= buildClips();
    this.model = source.clone(true);
    this.scene.add(this.model);
    // His height, soles to the top of his hair, with the box out of the way.
    const box = this.model.getObjectByName('Box');
    if (box) box.visible = false;
    this.height = new THREE.Box3().setFromObject(this.model).max.y || 1.3;
    this.joints = {};
    this.model.traverse((node) => {
      this.joints[node.name] = node;
      if (node.isMesh) node.frustumCulled = false;
    });
    this.rest = {};
    for (const name of ['Head', 'Spine']) this.rest[name] = this.joints[name]?.quaternion.clone();
    this.mixer = new THREE.AnimationMixer(this.model);
    this.set({ legs: 'stand', arms: 'rest', head: 'idle', body: 'breathe' }, 0);
    this.prop('box', false);
    this.prop('gasp', false);
    this.blinkAt = performance.now() + 1500;
    this.timer = new THREE.Timer();
    this.loop = () => {
      if (!this.alive) return;
      this.frame();
      this.raf = requestAnimationFrame(this.loop);
    };
    this.raf = requestAnimationFrame(this.loop);
    return true;
  }

  /** Change one or more layers, cross-fading over `fade` seconds. */
  set(layers, fade = 0.25) {
    if (!this.mixer) {
      this.pending = { ...(this.pending ?? {}), ...layers };
      void this.ready.then((ok) => ok && this.pending && (this.set(this.pending, 0), (this.pending = null)));
      return;
    }
    for (const [layer, name] of Object.entries(layers)) {
      const clip = CLIPS[`${layer}.${name}`];
      if (!clip) continue;
      const was = this.layers[layer];
      if (was?.getClip() === clip) continue;
      const next = this.mixer.clipAction(clip);
      next.reset();
      next.setLoop(name === 'stagger' ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
      next.clampWhenFinished = true;
      next.enabled = true;
      next.setEffectiveWeight(1);
      next.play();
      if (was) {
        if (fade > 0) next.crossFadeFrom(was, fade, false);
        else was.stop();
      }
      this.layers[layer] = next;
    }
  }

  /** Play a one-off move on a layer, then go back to `after`. */
  once(layer, name, after) {
    this.set({ [layer]: name }, 0.08);
    const action = this.layers[layer];
    if (!action || !this.mixer) return;
    const done = (event) => {
      if (event.action !== action) return;
      this.mixer.removeEventListener('finished', done);
      this.set({ [layer]: after }, 0.2);
    };
    this.mixer.addEventListener('finished', done);
  }

  /** Show or hide a part: 'box' (the laptop) or 'gasp' (open mouth). */
  prop(name, on) {
    this.props = { ...(this.props ?? {}), [name]: on };
    if (!this.joints) return;
    if (name === 'box') this.joints.Box && (this.joints.Box.visible = on);
    if (name === 'gasp') {
      this.joints.MouthO && (this.joints.MouthO.visible = on);
      this.joints.Mouth && (this.joints.Mouth.visible = !on);
    }
  }

  /** Turn his head: x from -1 (his right, viewer's left) to 1, y from -1 (down) to 1 (up). */
  lookAt(x, y = 0) {
    this.look.tx = Math.max(-1, Math.min(1, x));
    this.look.ty = Math.max(-1, Math.min(1, y));
  }

  frame() {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.1);
    this.mixer.update(dt);
    if (this.props) for (const [k, v] of Object.entries(this.props)) this.prop(k, v);
    this.props = null;
    // Ease his look towards its target, on the Look joint.
    const L = this.look;
    L.x += (L.tx - L.x) * Math.min(1, dt * 6);
    L.y += (L.ty - L.y) * Math.min(1, dt * 6);
    this.joints.Look?.quaternion.copy(q(-L.y * 0.35, 0, -L.x * 0.55));
    // Blink now and then.
    const now = performance.now();
    const eyes = [this.joints.EyeL, this.joints.EyeR, this.joints.ShineL, this.joints.ShineR];
    const closing = now > this.blinkAt && now < this.blinkAt + 130;
    for (const e of eyes) if (e) e.scale.y = closing ? 0.12 : 1;
    if (now > this.blinkAt + 130) this.blinkAt = now + 2200 + Math.random() * 2800;

    if (!this.place()) {
      this.canvas.style.visibility = 'hidden';
      return;
    }
    this.canvas.style.visibility = '';
    this.renderer.render(this.scene, this.camera);
  }

  /** Size the canvas to the host, and stand him where the anchor says. */
  place() {
    const box = this.host.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) return false;
    const w = Math.round(box.width);
    const h = Math.round(box.height);
    if (w !== this.w || h !== this.h) {
      this.w = w;
      this.h = h;
      this.renderer.setSize(w, h, false);
      this.camera.left = 0;
      this.camera.right = w;
      this.camera.top = 0;
      this.camera.bottom = -h;
      this.camera.updateProjectionMatrix();
    }
    let feetX;
    let feetY;
    let height;
    if (this.anchor) {
      const a = this.anchor();
      if (!a) return false;
      const r = a.getBoundingClientRect();
      if (r.height < 1) return false;
      feetX = r.left + r.width / 2 - box.left;
      feetY = r.bottom - box.top;
      height = r.height;
    } else {
      const f = this.fit ?? { height: 0.8, bottom: 0.02 };
      height = h * f.height;
      feetX = w / 2;
      feetY = h * (1 - f.bottom);
    }
    const s = height / this.height;
    this.model.scale.setScalar(s);
    this.model.position.set(feetX, -feetY, 0);
    return true;
  }

  dispose() {
    this.alive = false;
    cancelAnimationFrame(this.raf);
    this.mixer?.stopAllAction();
    this.renderer?.dispose();
    this.canvas.remove();
  }
}
