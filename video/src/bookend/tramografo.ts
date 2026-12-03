import type { PlateSpec } from "./plate";

/**
 * The Tramógrafo, model 57: the device the film is watched through. Our own
 * design, a 1950s desk instrument for keeping time: part punch clock, part valve
 * radio. Cream bakelite, teal enamel, brass trim, a wide green phosphor visor, a
 * split-flap counter, a section dial and a pilot lamp.
 *
 * It is drawn as plates on the same contract as the 3D bookends (see plate.ts):
 * the room with the set off, the light its screen throws, and what its glass
 * reflects. Everything that moves or carries text (counter, lamp, dial pointer,
 * name plate) is drawn on top by TramografoDecor, in these same plate pixels.
 */

export const PLATE_W = 3840;
export const PLATE_H = 2160;

/** The visor: a 16:9 rounded rectangle, in plate pixels. */
export const SCREEN = { x: 1000, y: 640, width: 1440, height: 810 } as const;
export const SCREEN_RADIUS = 64;

const BODY = { x: 880, y: 250, width: 2080, height: 1540, r: 150 } as const;

/** Where the moving parts sit, in plate pixels: TramografoDecor draws them there. */
export const PARTS = {
  counter: { x: 1430, y: 330, width: 580, height: 230 },
  lamp: { cx: 2705, cy: 445, r: 54 },
  dial: { cx: 2705, cy: 980, r: 140, ring: 192 },
  nameplate: { x: 1420, y: 1530, width: 600, height: 170 },
} as const;

/** The six positions of the dial, left to right across its upper arc (degrees, 0 = up). */
export const DIAL_ANGLES = [-75, -45, -15, 15, 45, 75] as const;

const { x: SX, y: SY, width: SW, height: SH } = SCREEN;

const svgUrl = (body: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PLATE_W} ${PLATE_H}" width="${PLATE_W}" height="${PLATE_H}">${body}</svg>`,
  )}`;

/** Tiny pictograms around the dial: time, team, metrics, payments, history, themes. */
const dialIcon = (index: number, cx: number, cy: number): string => {
  const s = `stroke="#2a2418" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  switch (index) {
    case 0: // clock
      return `<circle cx="${cx}" cy="${cy}" r="22" ${s}/><path d="M${cx} ${cy - 12}V${cy}l9 7" ${s}/>`;
    case 1: // two people
      return `<circle cx="${cx - 11}" cy="${cy - 8}" r="8" ${s}/><circle cx="${cx + 13}" cy="${cy - 6}" r="7" ${s}/><path d="M${cx - 27} ${cy + 20}c2-14 30-14 32 0M${cx + 3} ${cy + 20}c2-11 22-11 24 0" ${s}/>`;
    case 2: // bars
      return `<path d="M${cx - 18} ${cy + 20}V${cy + 4}M${cx} ${cy + 20}V${cy - 18}M${cx + 18} ${cy + 20}V${cy - 6}" ${s}/>`;
    case 3: // coin
      return `<circle cx="${cx}" cy="${cy}" r="22" ${s}/><path d="M${cx} ${cy - 14}v28M${cx + 8} ${cy - 8}c-6-5-17-3-17 3s17 5 17 11-11 8-17 3" ${s}/>`;
    case 4: // list
      return `<path d="M${cx - 16} ${cy - 14}h32M${cx - 16} ${cy}h32M${cx - 16} ${cy + 14}h22" ${s}/>`;
    default: // palette
      return `<path d="M${cx} ${cy - 22}a22 22 0 1 0 2 44c6 0 6-7 2-10-3-3-1-9 5-9h7c8 0 10-6 10-11 0-8-11-14-26-14z" ${s}/><circle cx="${cx - 9}" cy="${cy - 6}" r="3" fill="#2a2418"/><circle cx="${cx + 4}" cy="${cy - 11}" r="3" fill="#2a2418"/>`;
  }
};

const DEFS = `
  <defs>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#121819"/><stop offset="1" stop-color="#090c0d"/>
    </linearGradient>
    <radialGradient id="key" cx="0.18" cy="0.22" r="0.7">
      <stop offset="0" stop-color="#6b5030" stop-opacity="0.5"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
    </radialGradient>
    <pattern id="atoms" width="300" height="300" patternUnits="userSpaceOnUse">
      <g fill="none" stroke="#1d2628" stroke-width="5" opacity="0.8">
        <ellipse cx="150" cy="150" rx="46" ry="16"/><ellipse cx="150" cy="150" rx="46" ry="16" transform="rotate(60 150 150)"/><ellipse cx="150" cy="150" rx="46" ry="16" transform="rotate(-60 150 150)"/>
      </g>
      <circle cx="150" cy="150" r="7" fill="#1d2628"/>
      <path d="M40 40l6 14 14 6-14 6-6 14-6-14-14-6 14-6z" fill="#182022"/>
    </pattern>
    <linearGradient id="desk" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#4a2e1a"/><stop offset="0.12" stop-color="#3a2414"/><stop offset="1" stop-color="#150d07"/>
    </linearGradient>
    <linearGradient id="bakelite" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#efe4c8"/><stop offset="0.55" stop-color="#dccb9f"/><stop offset="1" stop-color="#b9a578"/>
    </linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.25" stop-color="#fff" stop-opacity="0.32"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="enamel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#22716d"/><stop offset="1" stop-color="#123f3e"/>
    </linearGradient>
    <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f3d993"/><stop offset="0.35" stop-color="#c9a35a"/><stop offset="0.7" stop-color="#8a6a2e"/><stop offset="1" stop-color="#d8b466"/>
    </linearGradient>
    <linearGradient id="chrome" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f1f4f5"/><stop offset="0.45" stop-color="#a9b1b4"/><stop offset="0.55" stop-color="#6f787b"/><stop offset="1" stop-color="#cfd5d7"/>
    </linearGradient>
    <radialGradient id="knob" cx="0.38" cy="0.32" r="0.75">
      <stop offset="0" stop-color="#4a3a22"/><stop offset="0.6" stop-color="#2a2014"/><stop offset="1" stop-color="#120d07"/>
    </radialGradient>
    <pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse">
      <circle cx="8" cy="8" r="3.2" fill="#000" opacity="0.16"/>
    </pattern>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="1"/>
    </linearGradient>
    <mask id="lowerShade"><rect width="${PLATE_W}" height="${PLATE_H}" fill="url(#fade)"/></mask>
  </defs>`;

const room = `
  <rect width="${PLATE_W}" height="${PLATE_H}" fill="url(#wall)"/>
  <rect width="${PLATE_W}" height="1800" fill="url(#atoms)" opacity="0.55"/>
  <rect width="${PLATE_W}" height="${PLATE_H}" fill="url(#key)"/>
  <rect x="0" y="1790" width="${PLATE_W}" height="${PLATE_H - 1790}" fill="url(#desk)"/>
  <rect x="0" y="1788" width="${PLATE_W}" height="7" fill="#8a5a33" opacity="0.55"/>
  <ellipse cx="1920" cy="1812" rx="1180" ry="42" fill="#000" opacity="0.65"/>
  <!-- A stack of punch cards and a pencil on the desk. -->
  <g transform="translate(360 1700) rotate(-4)">
    ${[0, 1, 2, 3, 4].map((i) => `<rect x="${i * 3}" y="${-i * 9}" width="420" height="96" rx="10" fill="${i === 4 ? "#efe3c4" : "#d9cba5"}" stroke="#9c8a62" stroke-width="3"/>`).join("")}
    ${Array.from({ length: 18 }, (_, i) => `<rect x="${44 + i * 19}" y="-${20 - (i % 3) * 12}" width="8" height="14" rx="2" fill="#6d5c3c"/>`).join("")}
    <rect x="12" y="-30" width="396" height="10" fill="#c94b3c" opacity="0.8"/>
  </g>
  <g transform="translate(2990 1800) rotate(-9)">
    <rect x="0" y="-16" width="420" height="22" rx="6" fill="#d9a531"/><path d="M420 -16l44 11-44 11z" fill="#e7cba0"/><path d="M448 -9l16 4-16 4z" fill="#2a2418"/><rect x="-30" y="-16" width="34" height="22" rx="4" fill="#c97a8a"/>
  </g>`;

const body = `
  <!-- Feet. -->
  <rect x="1010" y="1770" width="190" height="52" rx="20" fill="url(#chrome)"/>
  <rect x="2640" y="1770" width="190" height="52" rx="20" fill="url(#chrome)"/>

  <!-- The punch card, waiting in its slot on top. -->
  <g transform="rotate(-3 2430 250)">
    <rect x="2330" y="96" width="200" height="190" rx="10" fill="#f1e6c9" stroke="#a8946a" stroke-width="4"/>
    <rect x="2346" y="118" width="168" height="14" fill="#c94b3c" opacity="0.85"/>
    ${Array.from({ length: 24 }, (_, i) => `<rect x="${2356 + (i % 8) * 20}" y="${150 + Math.floor(i / 8) * 34 + ((i * 7) % 3) * 6}" width="9" height="16" rx="2" fill="#6d5c3c"/>`).join("")}
  </g>

  <!-- Cabinet. -->
  <rect x="${BODY.x}" y="${BODY.y}" width="${BODY.width}" height="${BODY.height}" rx="${BODY.r}" fill="url(#bakelite)"/>
  <rect x="${BODY.x}" y="${BODY.y}" width="${BODY.width}" height="${BODY.height}" rx="${BODY.r}" fill="url(#dots)" opacity="0.45" mask="url(#lowerShade)"/>
  <rect x="${BODY.x + 40}" y="${BODY.y + 18}" width="${BODY.width - 80}" height="60" rx="30" fill="url(#sheen)"/>
  <rect x="2300" y="${BODY.y - 6}" width="260" height="34" rx="12" fill="#1a1510"/>
  <rect x="${BODY.x}" y="${BODY.y + BODY.height - 70}" width="${BODY.width}" height="70" rx="35" fill="#000" opacity="0.12"/>

  <!-- Top band: the counter's housing and the lamp's bezel. -->
  <rect x="1400" y="300" width="640" height="290" rx="34" fill="url(#brass)"/>
  <rect x="1424" y="324" width="592" height="242" rx="22" fill="#15120d"/>
  <circle cx="2705" cy="445" r="84" fill="url(#chrome)"/>
  <circle cx="2705" cy="445" r="62" fill="#26301a"/>
  <circle cx="2685" cy="425" r="16" fill="#fff" opacity="0.22"/>
  ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${1010 + i * 60}" y="360" width="30" height="170" rx="15" fill="#b4a074" opacity="0.7"/>`).join("")}

  <!-- Enamel front with the visor and the controls. -->
  <rect x="2470" y="600" width="440" height="890" rx="60" fill="url(#enamel)"/>
  <rect x="2470" y="600" width="440" height="890" rx="60" fill="url(#dots)" opacity="0.5"/>
  <rect x="${SX - 46}" y="${SY - 46}" width="${SW + 92}" height="${SH + 92}" rx="${SCREEN_RADIUS + 40}" fill="url(#brass)"/>
  <rect x="${SX - 18}" y="${SY - 18}" width="${SW + 36}" height="${SH + 36}" rx="${SCREEN_RADIUS + 14}" fill="#0d100c"/>
  <rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" rx="${SCREEN_RADIUS}" fill="#0a0d08"/>

  <!-- The section dial: icons on its upper arc, the fluted knob. -->
  <circle cx="${PARTS.dial.cx}" cy="${PARTS.dial.cy}" r="${PARTS.dial.ring + 42}" fill="#e3d4ac" opacity="0.96"/>
  <circle cx="${PARTS.dial.cx}" cy="${PARTS.dial.cy}" r="${PARTS.dial.ring + 42}" fill="none" stroke="url(#brass)" stroke-width="14"/>
  ${DIAL_ANGLES.map((a, i) => {
    const rad = (a * Math.PI) / 180;
    const cx = PARTS.dial.cx + Math.sin(rad) * PARTS.dial.ring;
    const cy = PARTS.dial.cy - Math.cos(rad) * PARTS.dial.ring;
    return dialIcon(i, cx, cy);
  }).join("")}
  ${Array.from({ length: 36 }, (_, i) => {
    const a = (i * 10 * Math.PI) / 180;
    return `<circle cx="${PARTS.dial.cx + Math.sin(a) * (PARTS.dial.r + 6)}" cy="${PARTS.dial.cy - Math.cos(a) * (PARTS.dial.r + 6)}" r="13" fill="#1a140c"/>`;
  }).join("")}
  <circle cx="${PARTS.dial.cx}" cy="${PARTS.dial.cy}" r="${PARTS.dial.r}" fill="url(#knob)"/>
  <circle cx="${PARTS.dial.cx}" cy="${PARTS.dial.cy}" r="${PARTS.dial.r - 46}" fill="url(#brass)" opacity="0.9"/>

  <!-- Power toggle on a chrome plate. -->
  <rect x="2625" y="1270" width="160" height="150" rx="24" fill="url(#chrome)"/>
  <circle cx="2705" cy="1345" r="34" fill="#2b2b28"/>
  <path d="M2693 1345l-14-86 52 0-14 86z" fill="url(#chrome)" stroke="#5b6366" stroke-width="5"/>
  <circle cx="2705" cy="1258" r="22" fill="url(#chrome)" stroke="#5b6366" stroke-width="5"/>

  <!-- Bottom band: speaker grille, name plate (its letters come from the decor layer), clock-card scale. -->
  ${Array.from({ length: 7 }, (_, i) => `<rect x="1000" y="${1545 + i * 24}" width="360" height="12" rx="6" fill="#7d6b48" opacity="0.75"/>`).join("")}
  <rect x="${PARTS.nameplate.x}" y="${PARTS.nameplate.y}" width="${PARTS.nameplate.width}" height="${PARTS.nameplate.height}" rx="20" fill="url(#brass)"/>
  <rect x="${PARTS.nameplate.x + 14}" y="${PARTS.nameplate.y + 14}" width="${PARTS.nameplate.width - 28}" height="${PARTS.nameplate.height - 28}" rx="12" fill="none" stroke="#6f5424" stroke-width="5"/>
  ${[PARTS.nameplate.x + 34, PARTS.nameplate.x + PARTS.nameplate.width - 34].map((x) => `<circle cx="${x}" cy="${PARTS.nameplate.y + PARTS.nameplate.height / 2}" r="9" fill="#6f5424"/>`).join("")}
  <rect x="2080" y="1556" width="440" height="120" rx="16" fill="#13110c"/>
  ${Array.from({ length: 13 }, (_, i) => `<rect x="${2104 + i * 31}" y="${i % 3 === 0 ? 1578 : 1596}" width="6" height="${i % 3 === 0 ? 76 : 58}" fill="#d8c597"/>`).join("")}
`;

const plateOff = svgUrl(DEFS + room + body);

/** The screen as the only light in the room: on the enamel, the brass and the desk. */
const plateSpill = svgUrl(`
  <defs>
    <radialGradient id="g" cx="${(SX + SW / 2) / PLATE_W}" cy="${(SY + SH / 2) / PLATE_H}" r="0.42">
      <stop offset="0" stop-color="#fff" stop-opacity="0.7"/><stop offset="0.4" stop-color="#fff" stop-opacity="0.22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="d" cx="0.45" cy="0.86" r="0.4">
      <stop offset="0" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${PLATE_W}" height="${PLATE_H}" fill="#000"/>
  <rect width="${PLATE_W}" height="${PLATE_H}" fill="url(#g)"/>
  <rect width="${PLATE_W}" height="${PLATE_H}" fill="url(#d)"/>
  <rect x="${SX - 46}" y="${SY - 46}" width="${SW + 92}" height="${SH + 92}" rx="${SCREEN_RADIUS + 40}" fill="none" stroke="#fff" stroke-opacity="0.6" stroke-width="30"/>
  <circle cx="${PARTS.dial.cx}" cy="${PARTS.dial.cy}" r="${PARTS.dial.ring + 42}" fill="none" stroke="#fff" stroke-opacity="0.25" stroke-width="20"/>
`);

const plateReflection = svgUrl(`
  <defs>
    <linearGradient id="r" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.18"/><stop offset="0.3" stop-color="#fff" stop-opacity="0.04"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="c"><rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" rx="${SCREEN_RADIUS}"/></clipPath>
  </defs>
  <rect width="${PLATE_W}" height="${PLATE_H}" fill="#000"/>
  <g clip-path="url(#c)">
    <rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" fill="url(#r)"/>
    <path d="M${SX + 120} ${SY - 20}l260 0-420 ${SH + 40}-260 0z" fill="#fff" opacity="0.05"/>
    <ellipse cx="${SX + 260}" cy="${SY + 130}" rx="240" ry="80" fill="#fff" opacity="0.08" transform="rotate(-22 ${SX + 260} ${SY + 130})"/>
  </g>
`);

export const TRAMOGRAFO_PLATE: PlateSpec = {
  width: PLATE_W,
  height: PLATE_H,
  screen: SCREEN,
  cornerRadius: SCREEN_RADIUS,
  images: { off: plateOff, spill: plateSpill, matte: null, reflection: plateReflection },
  standIn: false,
};
