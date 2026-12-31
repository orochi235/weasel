import type { SnapDebugWriter } from '@weasel-js/routing';
import { fromPlane, type PlaneMap } from 'core/viewport/parallax';
/** A snap session's one-dimensional path: an angle about a pivot, snapped by
 *  the same resolver as a point, with reach carried through the radius. */
import { RAD_TO_DEG, wrapPositive } from '@weasel-js/geom';
import { resolveSnap, type SnapCandidate } from '@weasel-js/geom/nd';
import type { SnapMods } from 'interactions/actions/depTypes/snapDep';
import { distinct, markFromPlane } from './marks';
import { screenOf } from './screen';
import { snapDetail } from './detail';
import { stepAngles } from './stepAngles';
import type { Session2dInputs } from './session2d';
import type { SnapOutcomeWriter } from './outcomeStore';
import type { AngleCollect, SnapMark, SnapMarks, SnapSource } from './types';

const TURN = Math.PI * 2;
const PROBE = 'angle';
/** A press near the pivot turns px reach into a wide angle; it reaches no
 *  further than this. */
const MAX_REACH_RAD = Math.PI / 6;

/** Where `theta` lands, and what it met. Writes the outcome through `out`. */
export function snapAngle(
  inputs: Session2dInputs, sources: readonly SnapSource[], theta: number, mods: SnapMods, out: SnapOutcomeWriter, radius?: number, debug?: SnapDebugWriter,
): { theta: number; marks: readonly SnapMark[] } {
  const { req } = inputs;
  const constraint = req.constrain;
  const theta0 = req.theta0 ?? 0;
  const stepped = !mods.hold && mods.constrain && typeof constraint === 'object';
  const base = mods.hold ? closestTurn(theta0, theta) : stepped ? stepAngles(theta, constraint.step)[1]! : theta;
  const plane = req.plane?.() ?? null;
  const radiusPx = req.reachRad !== undefined ? 1 : tangentPx(inputs, base, plane);
  // No radius, no reach: only a required angle can win, and required angles rank by nearness in radians.
  const reachless = !(radiusPx > 0);
  const scale = reachless ? 1 : radiusPx;
  const reachOf = (s: SnapSource) => (reachless ? -Infinity : req.reachRad
    ?? Math.min(s.reachPx ?? inputs.reachPx, MAX_REACH_RAD * scale));
  const candidates = mods.hold || mods.suspend ? [] : collectAngles(inputs, sources, theta, base, mods, reachOf, radius);
  const res = resolveSnap({
    probes: [{ id: PROBE, at: [0], role: 'pointer' }],
    input: { at: [base], dirs: mods.hold || stepped ? [] : [[1]] },
    delta0: [theta],
    candidates,
    toScreen: ([t]) => [t * scale],
  });
  const landed = res.delta[0];
  if (debug?.enabled()) {
    const accepted = new Set(res.satisfied);
    debug.write(candidates.map((candidate) => {
      const point = rayEnd(req, accepted.has(candidate) ? landed : candidate.locus.at[0]!);
      return { point: plane ? fromPlane(plane, point) : point, accepted: accepted.has(candidate) };
    }));
  }
  const marks = distinct(res.satisfied.flatMap((c) => {
    const m = c.mark ?? rayMarks(inputs, landed);
    return 'kind' in m ? [m] : m;
  }));
  const shown = stepped && res.satisfied.length === 0 ? rayMarks(inputs, landed) : marks;
  out.write(plane ? shown.map((m) => markFromPlane(m, plane)) : shown, res.satisfied.length > 0);
  return { theta: landed, marks: shown };
}

function collectAngles(
  inputs: Session2dInputs, sources: readonly SnapSource[], theta: number, base: number, mods: SnapMods,
  reachOf: (s: SnapSource) => number, radius: number | undefined,
): SnapCandidate<SnapMarks>[] {
  const { req } = inputs;
  const theta0 = req.theta0 ?? 0;
  const out: SnapCandidate<SnapMarks>[] = [];
  const q: AngleCollect = {
    pivot: req.pivot ?? req.press,
    press: req.press,
    theta0,
    theta,
    ...(radius !== undefined ? { radius } : {}),
    ids: req.ids ?? [],
    exclude: inputs.exclude ?? [],
    mods,
    ...(req.also ? { also: req.also } : {}),
    ...(inputs.scene ? { scene: inputs.scene } : {}),
    ...snapDetail(inputs),
    ...(inputs.rotationOf ? { rotationOf: inputs.rotationOf } : {}),
  };
  // Runs across sources and their yields: an earlier source, then an earlier
  // yield, wins a tie.
  let order = 0;
  sources.forEach((source) => {
    if (!source.angles) return;
    const reachPx = reachOf(source);
    for (const a of source.angles(q)) {
      // The whole turn of the angle nearest `theta`: 0 catches 359°.
      const at = closestTurn(a.angle, base);
      out.push({
        probe: PROBE, locus: { at: [at], dirs: [] }, source: source.id, order: order++, tier: source.tier ?? 'target', reachPx,
        ...(a.required ? { required: true } : {}),
        ...(a.mark ? { mark: a.mark } : {}),
      });
    }
  });
  return out;
}

function closestTurn(angle: number, base: number): number {
  return angle + TURN * Math.round((base - angle) / TURN);
}

function tangentPx(inputs: Session2dInputs, theta: number, plane: PlaneMap | null): number {
  const { req } = inputs;
  const pivot = req.pivot ?? req.press;
  const { x, y } = angleOffset(req, theta);
  const toScreen = screenOf(inputs.view(), plane);
  const [ax, ay] = toScreen([pivot.x, pivot.y]);
  const [bx, by] = toScreen([pivot.x - y, pivot.y + x]);
  return Math.hypot(bx - ax, by - ay);
}

function angleOffset(req: Session2dInputs['req'], theta: number) {
  const pivot = req.pivot ?? req.press;
  const x = req.press.x - pivot.x, y = req.press.y - pivot.y;
  const angle = theta - (req.theta0 ?? 0);
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: x * c - y * s, y: x * s + y * c };
}

function rayEnd(req: Session2dInputs['req'], theta: number) {
  const pivot = req.pivot ?? req.press;
  const { x, y } = angleOffset(req, theta);
  return { x: pivot.x + x, y: pivot.y + y };
}

/** A ray from the pivot out to the press radius, along where the pointer
 *  lands at `theta`, labeled with `theta` in degrees. */
function rayMarks(inputs: Session2dInputs, theta: number): SnapMark[] {
  const { req } = inputs;
  const pivot = req.pivot ?? req.press;
  const end = rayEnd(req, theta);
  const deg = wrapPositive(Math.round(theta * RAD_TO_DEG), 360);
  return [
    { kind: 'line', from: pivot, to: end },
    { kind: 'point', at: end, glyph: 'quadrant', label: `${deg}°` },
  ];
}
