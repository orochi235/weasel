import { n } from '../../icons/scripts/lib/base.mjs';

// ── landing, takeoff ─────────────────────────────────────────────────────
// Airport signage's arrivals and departures: a plane in profile over the ground. The body hides the far wing and most
// of the near one, which shows as a swept sliver under it. Solid, as on the signs: the body is under two stroke widths
// deep, so an outline of it would fuse into one blob at chrome size.

// The profile as one outline, nose along +x and y down, centered on the origin: from the tail up the fin, along the
// top edge to the nose, round it (two quadratic curves through `NOSE`), back along the belly and down round the near
// wing's swept sliver, then up into the tail. The body hides the rest of that wing and all of the far one. The fin and
// wing roots sit on the body's straight edges, so the outline is their union exactly.
const TO_NOSE = [
  [-7.4, -0.9], // the tail's top end
  [-8.6, -3.5], // the fin's trailing tip, swept back as an airliner's is
  [-7.4, -3.5], // the fin's leading tip
  [-4.8, -0.97], // the fin's leading root, on the top edge
  [5.2, -1.1], // the nose's upper shoulder
];
const NOSE = [[7.4, -1.1], [7.5, 0.05], [7.4, 1.2], [5.2, 1.2]];
const FROM_NOSE = [
  [1.4, 1.2], // the wing's leading root, on the belly
  [-1.4, 3.7], // the wing's leading tip
  [-3.6, 3.7], // the wing's trailing tip
  [-2.6, 1.2], // the wing's trailing root
  [-4.2, 1.2], // where the belly sweeps up toward the tail
  [-7.6, -0.2], // the tail's lower end
];

/** The plane's outline turned `deg` (clockwise: positive puts the nose down) about the origin and moved to `at`. */
function profile(at, deg) {
  const t = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(t), Math.sin(t)];
  const p = ([x, y]) => `${n(at[0] + x * c - y * s)} ${n(at[1] + x * s + y * c)}`;
  const [c1, tip, c2, shoulder] = NOSE.map(p);
  return `M${TO_NOSE.map(p).join('L')}Q${c1} ${tip}Q${c2} ${shoulder}L${FROM_NOSE.map(p).join('L')}Z`;
}

const GROUND = 'M2.75 16.75H17.25';
const glyph = (at, deg) => `
    <path d="${profile(at, deg)}" fill="currentColor" stroke="none"/>
    <path d="${GROUND}"/>`;

export const TRAVEL = {
  // Gliding in, nose down toward the ground: arrivals.
  landing: glyph([10, 9.2], 15),
  // Climbing away, nose up: departures.
  takeoff: glyph([10, 9.6], -20),
};
