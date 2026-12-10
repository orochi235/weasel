import { n } from '../../icons/scripts/lib/base.mjs';

// ── landing, takeoff ─────────────────────────────────────────────────────
// Airport signage's arrivals and departures: a plane in profile over the ground. The body hides the far wing and most
// of the near one, which shows as a swept sliver under it. Solid, as on the signs: the body is under two stroke widths
// deep, so an outline of it would fuse into one blob at chrome size.

// The profile, nose along +x and y down, centered on the origin. The body runs up its top edge from the tail, rounds
// the nose through `NOSE` (two quadratic curves), and comes back along the belly, which sweeps up into the tail.
const BODY_TOP = [[-7.4, -0.9], [5.2, -1.1]];
const NOSE = [[7.4, -1.1], [7.5, 0.05], [7.4, 1.2], [5.2, 1.2]];
const BODY_BOTTOM = [[-4.2, 1.2], [-7.6, -0.2]];
// The tail fin, its root sunk into the body so no seam shows where they meet.
const FIN = [[-3.2, 0], [-6.3, -5], [-7.8, -5], [-7.3, -0.3]];
// The near wing's swept sliver below the body; the rest of it, and the far wing, are behind the body.
const WING = [[1.6, 0], [-1.6, 0], [-3.8, 3.4], [-2.4, 3.4]];

/** The plane's body, fin and wing turned `deg` (clockwise: positive puts the nose down) about the origin and moved to
 *  `at`, as path data each: apart, so their overlaps cannot cancel under the nonzero fill rule. */
function profile(at, deg) {
  const t = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(t), Math.sin(t)];
  const p = ([x, y]) => `${n(at[0] + x * c - y * s)} ${n(at[1] + x * s + y * c)}`;
  const poly = (pts) => `M${pts.map(p).join('L')}Z`;
  const [c1, tip, c2, shoulder] = NOSE.map(p);
  const body = `M${BODY_TOP.map(p).join('L')}Q${c1} ${tip}Q${c2} ${shoulder}L${BODY_BOTTOM.map(p).join('L')}Z`;
  return [body, poly(FIN), poly(WING)];
}

const GROUND = 'M2.75 16.75H17.25';
const glyph = (at, deg) => `
    ${profile(at, deg).map((d) => `<path d="${d}" fill="currentColor" stroke="none"/>`).join('')}
    <path d="${GROUND}"/>`;

export const TRAVEL = {
  // Gliding in, nose down toward the ground: arrivals.
  landing: glyph([10, 9.2], 15),
  // Climbing away, nose up: departures.
  takeoff: glyph([10, 9.6], -20),
};
