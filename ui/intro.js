// The opening scene: day one at DataQuant. A new hire hops in, somebody
// throws him his laptop, and the moment it touches the network the SOC lights
// up. It plays over the start screen when the page opens, takes about five
// seconds, and any key, "Skip" or the alert's button gets you to the town.
// Everything is inline SVG and CSS keyframes (style.css, "intro"), so there
// are no files or packages to ship. With reduced motion it opens on the last
// frame.

import { alertSound, unlockSound } from './sound.js';

// Drawn facing the viewer, feet at (0, 0), about 150 units tall.
const EMPLOYEE = `
  <ellipse class="iv-shadow" cx="0" cy="2" rx="30" ry="6"/>
  <g class="iv-squash">
    <g class="iv-legs">
      <rect x="-17" y="-48" width="13" height="44" rx="5" fill="#1e293b"/>
      <rect x="4" y="-48" width="13" height="44" rx="5" fill="#1e293b"/>
      <path d="M-22 0 q0 -9 9 -9 h8 v9 z" fill="#0f172a"/>
      <path d="M22 0 q0 -9 -9 -9 h-8 v9 z" fill="#0f172a"/>
    </g>
    <g class="iv-torso">
      <rect x="-26" y="-104" width="52" height="62" rx="14" fill="#e8eef6"/>
      <path d="M-26 -60 h52 v10 q0 8 -8 8 h-36 q-8 0 -8 -8 z" fill="#cbd5e1"/>
      <path d="M-9 -104 l9 12 l9 -12" fill="none" stroke="#94a3b8" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M0 -92 l-5 6 l5 28 l5 -28 z" fill="#ef4444"/>
      <path d="M-15 -104 q15 30 15 30 q0 0 15 -30" fill="none" stroke="#38bdf8" stroke-width="2.5"/>
      <g class="iv-badge">
        <rect x="-10" y="-76" width="20" height="25" rx="3" fill="#fde047"/>
        <rect x="-6" y="-72" width="12" height="7" rx="1.5" fill="#a16207" opacity=".55"/>
        <text x="0" y="-56" text-anchor="middle" font-size="7" font-weight="800" fill="#422006" font-family="system-ui, sans-serif">NEW</text>
      </g>
    </g>
    <g class="iv-arm iv-arm-left"><rect x="-37" y="-100" width="12" height="46" rx="6" fill="#e8eef6"/><circle cx="-31" cy="-52" r="7" fill="#8d5a3b"/></g>
    <g class="iv-arm iv-arm-right"><rect x="25" y="-100" width="12" height="46" rx="6" fill="#e8eef6"/><circle cx="31" cy="-52" r="7" fill="#8d5a3b"/></g>
    <g class="iv-held">
      <g class="iv-box-art" transform="translate(0 -72)"></g>
      <circle cx="-33" cy="-70" r="7" fill="#8d5a3b"/>
      <circle cx="33" cy="-70" r="7" fill="#8d5a3b"/>
    </g>
    <g class="iv-head">
      <rect x="-7" y="-112" width="14" height="10" fill="#7a4d32"/>
      <circle cx="0" cy="-130" r="25" fill="#8d5a3b"/>
      <ellipse cx="-25" cy="-128" rx="4" ry="6" fill="#7a4d32"/>
      <ellipse cx="25" cy="-128" rx="4" ry="6" fill="#7a4d32"/>
      <path d="M-25 -134 q0 -24 25 -24 q25 0 25 24 q-6 -12 -25 -12 q-19 0 -25 12 z" fill="#111827"/>
      <g class="iv-eyes">
        <g class="iv-blink">
          <ellipse cx="-9" cy="-130" rx="4.2" ry="5" fill="#fff"/>
          <ellipse cx="9" cy="-130" rx="4.2" ry="5" fill="#fff"/>
          <g class="iv-pupils"><circle cx="-8.5" cy="-129" r="2.4" fill="#111827"/><circle cx="9.5" cy="-129" r="2.4" fill="#111827"/></g>
        </g>
      </g>
      <path class="iv-brows" d="M-14 -139 q5 -3 10 0 M4 -139 q5 -3 10 0" fill="none" stroke="#111827" stroke-width="2" stroke-linecap="round"/>
      <path class="iv-smile" d="M-8 -118 q8 8 16 0" fill="none" stroke="#3b1f12" stroke-width="2.6" stroke-linecap="round"/>
      <ellipse class="iv-gasp" cx="0" cy="-116" rx="4.5" ry="5.5" fill="#3b1f12"/>
      <circle cx="-17" cy="-121" r="3.5" fill="#f87171" opacity=".35"/>
      <circle cx="17" cy="-121" r="3.5" fill="#f87171" opacity=".35"/>
      <path class="iv-sweat" d="M30 -146 q5 8 0 11 q-5 -3 0 -11 z" fill="#7dd3fc"/>
    </g>
    <g class="iv-shock">
      <path d="M0 -196 v18" stroke="#ef4444" stroke-width="6" stroke-linecap="round"/>
      <circle cx="0" cy="-168" r="3.5" fill="#ef4444"/>
    </g>
  </g>`;

// The laptop box, centred on (0, 0).
const BOX = `
  <rect x="-34" y="-25" width="68" height="50" rx="3" fill="#c08b52"/>
  <rect x="-34" y="-25" width="68" height="11" fill="#d6a46a"/>
  <rect x="-6" y="-25" width="12" height="50" fill="#e9d3a9" opacity=".75"/>
  <rect x="-30" y="-6" width="48" height="17" rx="2" fill="#f8fafc"/>
  <text x="-6" y="3" text-anchor="middle" font-size="7" font-weight="800" fill="#0f172a" font-family="ui-monospace, monospace">LAPTOP</text>
  <text x="-6" y="9.5" text-anchor="middle" font-size="4.6" fill="#475569" font-family="ui-monospace, monospace">IT ASSET · 0143</text>
  <path d="M20 4 l5 -8 l5 8 z" fill="none" stroke="#7c2d12" stroke-width="1.5"/>`;

const SCENE = `
<svg class="iv-scene" viewBox="0 0 800 420" role="img" aria-labelledby="iv-desc">
  <desc id="iv-desc">A new employee with a NEW badge hops into the office. Someone throws him a boxed laptop, he catches it, and the moment it connects a critical security alert goes off.</desc>
  <defs>
    <linearGradient id="iv-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0e2338"/><stop offset="1" stop-color="#173a57"/></linearGradient>
    <radialGradient id="iv-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ef4444" stop-opacity=".55"/><stop offset="1" stop-color="#ef4444" stop-opacity="0"/></radialGradient>
  </defs>

  <g class="iv-room">
    <rect x="0" y="0" width="800" height="372" fill="#0f151d"/>
    <g opacity=".5" stroke="#1b2633" stroke-width="1">
      ${Array.from({ length: 16 }, (_, i) => `<line x1="${i * 52}" y1="0" x2="${i * 52}" y2="372"/>`).join('')}
    </g>
    <g class="iv-window">
      <rect x="70" y="60" width="210" height="150" rx="6" fill="url(#iv-sky)" stroke="#2b3a4c" stroke-width="6"/>
      <path d="M76 210 v-38 h22 v-26 h18 v40 h16 v-62 h26 v62 h14 v-30 h20 v-22 h16 v52 h18 v-34 h22 v58 z" fill="#0b1a2a"/>
      <g fill="#fde68a" opacity=".55">
        <rect x="140" y="160" width="4" height="4"/><rect x="148" y="174" width="4" height="4"/><rect x="104" y="186" width="4" height="4"/>
        <rect x="226" y="170" width="4" height="4"/><rect x="250" y="190" width="4" height="4"/><rect x="190" y="182" width="4" height="4"/>
      </g>
      <line x1="175" y1="60" x2="175" y2="210" stroke="#2b3a4c" stroke-width="4"/>
    </g>
    <g class="iv-sign">
      <rect x="586" y="130" width="150" height="34" rx="6" fill="#141b23" stroke="#243040"/>
      <rect x="600" y="141" width="12" height="12" rx="2" fill="#38bdf8" transform="rotate(45 606 147)"/>
      <text x="622" y="152" font-size="15" font-weight="700" fill="#dbe4ee" font-family="system-ui, sans-serif">DataQuant</text>
    </g>
    <g class="iv-desk">
      <rect x="548" y="196" width="150" height="96" rx="6" fill="#0b0f14" stroke="#2f3d50" stroke-width="5"/>
      <g class="iv-code" stroke-linecap="round" stroke-width="4">
        <line x1="562" y1="214" x2="620" y2="214" stroke="#34d399"/>
        <line x1="562" y1="228" x2="660" y2="228" stroke="#38bdf8" opacity=".7"/>
        <line x1="562" y1="242" x2="600" y2="242" stroke="#8b9aab" opacity=".6"/>
        <line x1="572" y1="256" x2="640" y2="256" stroke="#38bdf8" opacity=".7"/>
        <line x1="562" y1="270" x2="612" y2="270" stroke="#34d399"/>
      </g>
      <g class="iv-screen-alert">
        <rect x="551" y="199" width="144" height="90" rx="4" fill="#3b0d0d"/>
        <path d="M623 216 l22 40 h-44 z" fill="none" stroke="#ef4444" stroke-width="5" stroke-linejoin="round"/>
        <line x1="623" y1="230" x2="623" y2="243" stroke="#ef4444" stroke-width="5" stroke-linecap="round"/>
        <circle cx="623" cy="250" r="2.8" fill="#ef4444"/>
      </g>
      <rect x="614" y="292" width="18" height="22" fill="#243040"/>
      <rect x="520" y="312" width="230" height="12" rx="3" fill="#2a3442"/>
      <rect x="532" y="324" width="10" height="46" fill="#1d2632"/>
      <rect x="728" y="324" width="10" height="46" fill="#1d2632"/>
      <path d="M600 306 h46 l6 6 h-58 z" fill="#1a232d"/>
      <g transform="translate(712 290)"><rect x="-9" y="0" width="18" height="22" rx="3" fill="#f8fafc"/><path d="M9 6 q8 0 8 6 q0 6 -8 6" fill="none" stroke="#f8fafc" stroke-width="3"/><path class="iv-steam" d="M-3 -4 q-4 -6 0 -12 q4 -6 0 -12" fill="none" stroke="#8b9aab" stroke-width="2" stroke-linecap="round"/></g>
    </g>
    <rect x="0" y="370" width="800" height="50" fill="#0b1016"/>
    <line x1="0" y1="370" x2="800" y2="370" stroke="#243040" stroke-width="2"/>
    <g class="iv-plant" transform="translate(300 370)">
      <rect x="-14" y="-28" width="28" height="28" rx="4" fill="#334155"/>
      <path d="M0 -28 q-22 -18 -14 -44 q10 18 14 44 M0 -28 q20 -22 10 -50 q-12 22 -10 50 M0 -28 q-4 -30 0 -56 q6 26 0 56" fill="#166534"/>
    </g>
  </g>

  <rect class="iv-redwash" x="0" y="0" width="800" height="420" fill="url(#iv-glow)"/>

  <g class="iv-who">
    <g class="iv-move"><g class="iv-react"><g transform="scale(1.35)">${EMPLOYEE}</g></g></g>
  </g>

  <g transform="translate(436 96)"><g class="iv-bubble iv-bubble-hi">
    <path d="M0 0 h150 a10 10 0 0 1 10 10 v26 a10 10 0 0 1 -10 10 h-118 l-22 16 l4 -16 h-14 a10 10 0 0 1 -10 -10 v-26 a10 10 0 0 1 10 -10 z" fill="#f8fafc"/>
    <text x="80" y="29" text-anchor="middle" font-size="16" font-weight="700" fill="#0f172a" font-family="system-ui, sans-serif">First day! Hi, team!</text>
  </g></g>

  <g transform="translate(616 36)"><g class="iv-bubble iv-bubble-catch">
    <path d="M0 0 h158 a10 10 0 0 1 10 10 v26 a10 10 0 0 1 -10 10 h-4 l12 18 l-26 -18 h-130 a10 10 0 0 1 -10 -10 v-26 a10 10 0 0 1 10 -10 z" fill="#fde047"/>
    <text x="79" y="29" text-anchor="middle" font-size="15" font-weight="800" fill="#422006" font-family="system-ui, sans-serif">Catch! Your laptop!</text>
  </g></g>

  <g class="iv-fly-x"><g class="iv-fly-y"><g class="iv-spin">${BOX}</g></g></g>

  <g class="iv-burst" transform="translate(400 272)">
    <g stroke="#fde047" stroke-width="5" stroke-linecap="round">
      <line x1="50" y1="0" x2="74" y2="0"/><line x1="40" y1="-34" x2="58" y2="-52"/><line x1="40" y1="34" x2="58" y2="52"/>
      <line x1="6" y1="-50" x2="10" y2="-72"/><line x1="6" y1="50" x2="10" y2="72"/>
    </g>
  </g>
</svg>`;

export function playIntro({ onDone } = {}) {
  const old = document.getElementById('intro');
  old?.remove();

  const root = document.createElement('div');
  root.id = 'intro';
  root.className = 'intro';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Day one at DataQuant');
  root.innerHTML = `
    <div class="iv-top">
      <div class="iv-clock mono"><span class="iv-dot"></span>MON 08:02 · DataQuant HQ · Day one</div>
      <button type="button" class="ghost iv-skip">Skip intro</button>
    </div>
    <div class="iv-stage">
      ${SCENE}
      <div class="iv-alert" role="alert" aria-live="assertive">
        <div class="iv-alert-head"><span class="iv-sev">Critical</span><span class="mono">08:03:17</span></div>
        <h2>Unknown device just joined the network</h2>
        <p class="mono">laptop-newhire-01 · 10.88.0.143 · not in the asset register</p>
        <p class="iv-quip">Welcome to the SOC. This one is yours.</p>
        <div class="iv-actions">
          <button type="button" class="ghost iv-replay">Watch again</button>
          <button type="button" class="primary iv-go">Take the alert</button>
        </div>
      </div>
    </div>`;
  root.querySelector('.iv-held .iv-box-art').innerHTML = BOX;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) root.classList.add('still');

  let closed = false;
  const alarm = setTimeout(() => alertSound('high'), root.classList.contains('still') ? 0 : 4300);
  const close = () => {
    if (closed) return;
    closed = true;
    clearTimeout(alarm);
    document.removeEventListener('keydown', keys, true);
    root.classList.add('leaving');
    const gone = () => {
      root.remove();
      onDone?.();
    };
    if (root.classList.contains('still')) gone();
    else setTimeout(gone, 420);
  };
  const keys = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  };

  root.querySelector('.iv-skip').addEventListener('click', close);
  root.querySelector('.iv-go').addEventListener('click', () => {
    unlockSound();
    close();
  });
  root.querySelector('.iv-replay').addEventListener('click', () => {
    unlockSound();
    clearTimeout(alarm);
    closed = true;
    document.removeEventListener('keydown', keys, true);
    root.remove();
    playIntro({ onDone });
  });
  // A click anywhere wakes the sound, so the alarm can sound on a replay.
  root.addEventListener('pointerdown', () => unlockSound(), { once: true });
  document.addEventListener('keydown', keys, true);

  document.body.append(root);
  root.querySelector('.iv-skip').focus({ preventScroll: true });
  return close;
}
