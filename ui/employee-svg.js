// The flat SVG drawing of the new hire (and his boxed laptop), used by the
// street and the tower view until those pages get their pixel-art versions.
// Drawn facing the viewer, feet at (0, 0), about 150 units tall.
export const EMPLOYEE = `
  <ellipse class="iv-shadow" cx="0" cy="2" rx="30" ry="6"/>
  <rect class="iv-anchor" x="-1" y="-158" width="2" height="158" fill="none"/>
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
export const BOX = `
  <rect x="-34" y="-25" width="68" height="50" rx="3" fill="#c08b52"/>
  <rect x="-34" y="-25" width="68" height="11" fill="#d6a46a"/>
  <rect x="-6" y="-25" width="12" height="50" fill="#e9d3a9" opacity=".75"/>
  <rect x="-30" y="-6" width="48" height="17" rx="2" fill="#f8fafc"/>
  <text x="-6" y="3" text-anchor="middle" font-size="7" font-weight="800" fill="#0f172a" font-family="ui-monospace, monospace">LAPTOP</text>
  <text x="-6" y="9.5" text-anchor="middle" font-size="4.6" fill="#475569" font-family="ui-monospace, monospace">IT ASSET · 0143</text>
  <path d="M20 4 l5 -8 l5 8 z" fill="none" stroke="#7c2d12" stroke-width="1.5"/>`;
