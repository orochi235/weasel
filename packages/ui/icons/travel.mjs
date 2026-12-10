import { n } from '../../icons/scripts/lib/base.mjs';

// ── landing, takeoff ─────────────────────────────────────────────────────
// Airport signage's arrivals and departures: a plane seen from above over the ground. The plane is solid, as on the
// signs: its fuselage is under two stroke widths across, so an outline of it would fuse into one blob at chrome size.

// Half the plane, nose along +x, centered on the origin; the other half mirrors it across the x axis.
const HALF = [
  [5.6, -0.95], // the nose's shoulder, where its round begins
  [1.6, -0.95], // the wing's leading root
  [-1.4, -6.7], // the wing's leading tip
  [-3.1, -6.7], // the wing's trailing tip
  [-1.9, -0.95], // the wing's trailing root
  [-5, -0.95], // the tailplane's leading root
  [-6.6, -3.3], // the tailplane's leading tip
  [-7.5, -3.3], // the tailplane's trailing tip
  [-6.9, -0.95], // the tail's end
];
const NOSE = 7.2;

/** The plane's closed outline turned `deg` (clockwise: positive puts the nose down) about the origin and moved to `at`:
 *  up the top edge from the tail, round the nose, back along the bottom edge. */
function planeOutline(at, deg) {
  const t = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(t), Math.sin(t)];
  const p = ([x, y]) => `${n(at[0] + x * c - y * s)} ${n(at[1] + x * s + y * c)}`;
  const top = [...HALF].reverse().map(p); // tail's end to the nose's shoulder
  const bottom = HALF.map(([x, y]) => p([x, -y])); // the nose's shoulder to the tail's end
  return `M${top.join('L')}Q${p([NOSE, -0.95])} ${p([NOSE, 0])}Q${p([NOSE, 0.95])} ${bottom.join('L')}Z`;
}

const GROUND = 'M2.75 16.75H17.25';
const glyph = (at, deg) => `
    <path d="${planeOutline(at, deg)}" fill="currentColor" stroke="none"/>
    <path d="${GROUND}"/>`;

export const TRAVEL = {
  // Nose down toward the ground on the right: arrivals.
  landing: glyph([9.4, 8.6], 35),
  // Nose up away from the ground on the left: departures.
  takeoff: glyph([10.6, 8.6], -35),
};
