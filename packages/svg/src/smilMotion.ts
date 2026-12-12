/**
 * `<animateMotion>` as keys: the path it moves along, from `<mpath>`, `path`, or its values as points, each stop a
 * point of the path and each curve's control points its stops' handles, timed by distance so it moves at one speed.
 */
type Warn = (message: string) => void;
import type { ClipKey } from '@weasel-js/animator';
import { forEachSegment, lengthAtAnchor, lengthTable, lerp, pathFromD, PATH_C, PATH_L, PATH_M, PATH_Q, PATH_Z, type LengthRun } from '@weasel-js/geom';
import { nameOf } from './smilElement';
import { tagOf } from './svgTag';

/** One stop of a motion path: where it is, the handles a curve arrives and leaves it by, and whether it starts a subpath. */
interface Stop {
  at: [number, number];
  in?: [number, number];
  out?: [number, number];
  /** The pen lifted to reach it, which covers no distance. */
  jump: boolean;
}

/** The path data `el` moves along: its `<mpath>`'s path, else its `path`; null where it has neither. */
export function motionPathOf(el: Element): string | null {
  for (const child of Array.from(el.children)) {
    if (tagOf(child) !== 'mpath') continue;
    const href = child.getAttribute('href') ?? child.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
    const ref = href?.startsWith('#') ? el.ownerDocument.getElementById(href.slice(1)) : null;
    return ref && tagOf(ref) === 'path' ? ref.getAttribute('d') : null;
  }
  return el.getAttribute('path');
}

/** A point `x,y` or `x y` of an `<animateMotion>`'s values, as a list; null where it is not one. */
export function readPoint(raw: string): number[] | null {
  const parts = raw.trim().split(/[\s,]+/).map(Number);
  return parts.length === 2 && parts.every(Number.isFinite) ? parts : null;
}

const minus = (a: readonly number[], b: readonly number[]): [number, number] => [a[0] - b[0], a[1] - b[1]];
const toward = (from: readonly number[], to: readonly number[], f: number): [number, number] => [lerp(from[0], to[0], f), lerp(from[1], to[1], f)];

/** `d` as stops, every coordinate in the user space it is written in; null, warned, where it draws nothing. */
function stopsOf(d: string, name: string, warn: Warn): Stop[] | null {
  const path = pathFromD(d, (m) => warn(`${name}'s path: ${m}`));
  if (path.kind !== 'polygon') return null;
  const ox = path.origin?.x ?? 0;
  const oy = path.origin?.y ?? 0;
  const { commands, coords } = path;
  const pt = (i: number): [number, number] => [coords[i] + ox, coords[i + 1] + oy];
  const stops: Stop[] = [];
  let start: [number, number] | null = null;
  let lifted = false;
  forEachSegment(commands, coords, (cmd, ci, penX, penY, _i, opens) => {
    const pen: [number, number] = [penX + ox, penY + oy];
    if (cmd === PATH_M) {
      start = pt(ci);
      lifted = stops.length > 0;
      if (stops.length === 0) stops.push({ at: start, jump: false });
      return;
    }
    if (opens) start = pen;
    if (lifted) {
      stops.push({ at: start!, jump: true });
      lifted = false;
    }
    const prev = stops[stops.length - 1];
    if (cmd === PATH_L) stops.push({ at: pt(ci), jump: false });
    else if (cmd === PATH_Z) {
      if (start && (start[0] !== pen[0] || start[1] !== pen[1])) stops.push({ at: start, jump: false });
    } else if (cmd === PATH_C) {
      const end = pt(ci + 4);
      prev.out = minus(pt(ci), prev.at);
      stops.push({ at: end, in: minus(pt(ci + 2), end), jump: false });
    } else if (cmd === PATH_Q) {
      // A quadratic is the cubic whose control points lie two thirds of the way to its one.
      const q = pt(ci);
      const end = pt(ci + 2);
      prev.out = minus(toward(prev.at, q, 2 / 3), prev.at);
      stops.push({ at: end, in: minus(toward(end, q, 2 / 3), end), jump: false });
    }
  });
  return stops.length > 0 ? stops : null;
}

/** How far along the path each stop is, a lifted pen covering no distance. */
function distancesOf(stops: readonly Stop[]): number[] {
  const runs: LengthRun[] = [];
  let run: Stop[] = [];
  const close = (): void => {
    if (run.length === 0) return;
    const controls = run.slice(1).map((s, i) => (run[i].out || s.in ? [...(run[i].out ? [run[i].at[0] + run[i].out[0], run[i].at[1] + run[i].out[1]] : run[i].at), ...(s.in ? [s.at[0] + s.in[0], s.at[1] + s.in[1]] : s.at)] : null));
    runs.push({ points: run.flatMap((s) => s.at), closed: false, controls });
    run = [];
  };
  for (const s of stops) {
    if (s.jump) close();
    run.push(s);
  }
  close();
  const table = lengthTable(runs, 2);
  return stops.map((_, i) => lengthAtAnchor(table, i));
}

/**
 * One pass's keys for an `<animateMotion>` along path data `d`, from 0 to `pass` ms: a key at each of the path's
 * points, timed by how far along the path it is, so the track, paced by stop, moves at one speed as SMIL's default
 * `calcMode` does. Null, warned, where the path draws nothing.
 */
export function motionPathKeys(el: Element, d: string, pass: number, warn: Warn): ClipKey[] | null {
  const name = nameOf(el);
  const mode = el.getAttribute('calcMode') ?? 'paced';
  if (el.hasAttribute('keyPoints') || mode === 'discrete' || mode === 'spline') {
    warn(`${name} sets keyPoints or a calcMode of ${mode}, which the import does not carry along a path; it moves at one speed`);
  }
  const stops = stopsOf(d, name, warn);
  if (!stops) {
    warn(`${name} has a path that draws nothing`);
    return null;
  }
  const at = distancesOf(stops);
  const total = at[at.length - 1];
  return stops.map((s, i): ClipKey => {
    const handles = s.in || s.out ? { ...(s.in ? { in: s.in } : {}), ...(s.out ? { out: s.out } : {}) } : undefined;
    return { t: total > 0 ? (at[i] / total) * pass : 0, value: s.at, ...(handles ? { handles } : {}) };
  });
}

/** Warns where `el` turns its target along the path, which the import does not do. */
export function warnMotionTurn(el: Element, warn: Warn): void {
  const rotate = el.getAttribute('rotate')?.trim();
  if (rotate && rotate !== '0') warn(`${nameOf(el)} turns its target as it moves (rotate="${rotate}"), which the import does not carry; it moves without turning`);
}
