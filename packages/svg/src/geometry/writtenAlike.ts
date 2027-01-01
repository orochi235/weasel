/**
 * Whether what a file holds is what this package's writer would write: the test a marked `<g>` passes before it
 * is read back as the one node it was written from (a text frame, a group that paints its box). Each part is
 * compared as it draws, to the places `trimNumber` writes, so a part an editor has changed in any way the
 * draft would not keep leaves the group the group it now is.
 */
import { boundsOfPath, poseFrameOf, transformPath, type Path } from '@weasel-js/core';
import { getOwn } from '@weasel-js/registry';
import { asPolygonPath, invert, uniformScaleOf, worldCoords } from '@weasel-js/geom';
import { boxesAlike, withFrame } from './framedPath';
import { writtenSlack, type AxisSlack } from './writtenSlack';
import type { Matrix, SvgGroupNode, SvgNode, SvgPathNode } from '../types';

/** Whether two numbers that are not coordinates are one, written to six places and scaled by a written matrix. */
const close = (a: number, b: number): boolean =>
  (Number.isFinite(a) && Number.isFinite(b) ? Math.abs(a - b) <= 1e-5 * Math.max(1, Math.abs(a), Math.abs(b)) : Object.is(a, b));

/** Whether `read` draws as `written` does. A part's opacity of 1 is its having none. */
export function writtenAlike(written: SvgNode, read: SvgNode, shadowed = false): boolean {
  if (shadowed && written.kind === 'group' && read.kind === 'group') {
    const [writtenShadow, writtenFrame] = written.children;
    const [readShadow, readFrame] = read.children;
    if (written.children.length !== 2 || read.children.length !== 2) return false;
    const frameSlack = wider(slackOf(writtenFrame), slackOf(readFrame));
    const shadowSlack = wider(frameSlack, wider(slackOf(writtenShadow), slackOf(readShadow)));
    return groupPropertiesAlike(written, read, frameSlack)
      && nodesAlike(writtenFrame, readFrame, frameSlack)
      && nodesAlike(writtenShadow, readShadow, shadowSlack);
  }
  return nodesAlike(written, read, wider(slackOf(written), slackOf(read)));
}

function nodesAlike(written: SvgNode, read: SvgNode, slack: AxisSlack): boolean {
  if (!close(written.opacity ?? 1, read.opacity ?? 1)) return false;
  if (written.kind === 'group' && read.kind === 'group') {
    const { children: wk, opacity: _wo, ...w } = statedOf(written);
    const { children: rk, opacity: _ro, ...r } = statedOf(read);
    return wk.length === rk.length && wk.every((c, i) => nodesAlike(c, rk[i]!, slack)) && alike(w, r, slack);
  }
  if (written.kind === 'path' && read.kind === 'path') {
    const { frame: wf, opacity: _wo, ...w } = unturned(written);
    const { frame: rf, opacity: _ro, ...r } = unturned(read);
    return framesAlike(wf, rf) && alike(w, r, slack);
  }
  const { opacity: _wo, ...w } = written;
  const { opacity: _ro, ...r } = read;
  return alike(w, r, slack);
}

function groupPropertiesAlike(written: SvgGroupNode, read: SvgGroupNode, slack: AxisSlack): boolean {
  const { children: _wk, opacity: _wo, ...w } = statedOf(written);
  const { children: _rk, opacity: _ro, ...r } = statedOf(read);
  return close(written.opacity ?? 1, read.opacity ?? 1) && alike(w, r, slack);
}

const wider = (a: AxisSlack, b: AxisSlack): AxisSlack => ({ x: Math.max(a.x, b.x), y: Math.max(a.y, b.y) });

/** Parts placed from the same pose share the rounding of the matrix that sets it. */
function slackOf(n: SvgNode): AxisSlack {
  if (n.kind === 'group') return n.children.map(slackOf).reduce(wider, n.clip ? writtenSlack(boundsOfPath(n.clip)) : { x: 0, y: 0 });
  if (n.kind !== 'path') return writtenSlack(n, poseFrameOf(n));
  const back = n.frame && invert(n.frame);
  return back ? writtenSlack(boundsOfPath(transformPath(n.path, back)), n.frame) : writtenSlack(boundsOfPath(n.path), turnOf(n));
}

/** The matrix `n`'s `rotation` draws it under: a turn about the center of its path's box. */
function turnOf(n: SvgPathNode): Matrix | null {
  const { x, y, width, height } = boundsOfPath(n.path);
  return n.rotation ? poseFrameOf({ x, y, width, height, rotation: n.rotation }) : null;
}

/** `g` less the paint it takes from a group around it, which it does not write and each part of it states or takes for itself. */
function statedOf(g: SvgGroupNode): SvgGroupNode {
  if (!g.inherits) return g;
  const { inherits, fill, stroke, ...rest } = g;
  return { ...rest, ...(fill && !inherits.fill ? { fill } : {}), ...(stroke && !inherits.stroke ? { stroke } : {}) };
}

/** `n` with its `rotation` baked into its path and paints, as the element's `rotate(…)` about its path's box draws it. */
function unturned(n: SvgPathNode): SvgPathNode {
  if (!n.rotation) return n;
  const { rotation: _r, ...rest } = n;
  return withFrame(rest, turnOf(n)!);
}

/** A frame decides only how a stroke and a radial gradient stretch, which a uniform scale of it does not change:
 *  the content it frames is in the document's coordinates either way. */
function framesAlike(a: Matrix | undefined, b: Matrix | undefined): boolean {
  if (!a || !b) return a === b;
  const sa = uniformScaleOf(a);
  const sb = uniformScaleOf(b);
  return sa > 0 && sb > 0 && [0, 1, 2, 3].every((i) => close(a[i]! / sa, b[i]! / sb));
}

function pathsAlike(a: Path, b: Path, slack: AxisSlack): boolean {
  if (a.kind === 'rect' && b.kind === 'rect') return boxesAlike(a, b, slack);
  const p = asPolygonPath(a);
  const q = asPolygonPath(b);
  if (p.fillRule !== q.fillRule || p.openFill !== q.openFill || !alike(p.corners, q.corners)) return false;
  if (p.commands.length !== q.commands.length || !p.commands.every((c, i) => c === q.commands[i])) return false;
  const pc = worldCoords(p);
  const qc = worldCoords(q);
  return pc.length === qc.length && pc.every((v, i) => Math.abs(v - qc[i]!) <= (i % 2 === 0 ? slack.x : slack.y));
}

const PATH_KEYS = new Set(['path', 'clip']);

/** Deep equality of what a node holds, its numbers to the places written, and a path or a coordinate (`x`, `y`) to
 *  within `slack` where one is given; a key whose value is `undefined` is absent. */
function alike(a: unknown, b: unknown, slack?: AxisSlack, key?: string): boolean {
  if (typeof a === 'number' && typeof b === 'number') {
    return slack && (key === 'x' || key === 'y') ? Math.abs(a - b) <= slack[key] : close(a, b);
  }
  if (key !== undefined && slack && PATH_KEYS.has(key) && isPath(a) && isPath(b)) return pathsAlike(a, b, slack);
  const listA = ArrayBuffer.isView(a) || Array.isArray(a);
  const listB = ArrayBuffer.isView(b) || Array.isArray(b);
  if (listA || listB) {
    if (!listA || !listB) return false;
    const x = a as ArrayLike<unknown>;
    const y = b as ArrayLike<unknown>;
    if (x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) if (!alike(x[i], y[i], slack)) return false;
    return true;
  }
  if (a !== null && b !== null && typeof a === 'object' && typeof b === 'object') {
    const ra = a as Record<string, unknown>;
    const rb = b as Record<string, unknown>;
    const keys = new Set([...Object.keys(ra), ...Object.keys(rb)].filter((k) => getOwn(ra, k) !== undefined || getOwn(rb, k) !== undefined));
    const within = slack && paintSlack(ra, slack);
    for (const k of keys) {
      const same = k === 'units' && userSpaced(ra) && userSpaced(rb) ? unitsAsRead(ra.units) === unitsAsRead(rb.units) : alike(getOwn(ra, k), getOwn(rb, k), within, k);
      if (!same) return false;
    }
    return true;
  }
  return a === b;
}

const isPath = (v: unknown): v is Path => typeof v === 'object' && v !== null
  && ((v as Path).kind === 'rect' || (v as Path).kind === 'polygon');

/** A gradient whose units other than `bounds` are all written `userSpaceOnUse` (`gradients.ts`), which reads back as `world`. */
const userSpaced = (p: Record<string, unknown>): boolean =>
  p.kind === 'linear-gradient' || p.kind === 'radial-gradient' || p.kind === 'conic-gradient';

/** The slack of the coordinates `o` holds: `slack`, but for a paint in fractions of its box, whose own are no coordinates,
 *  and a linear gradient, whose end a frame's skew places from its whole length. */
function paintSlack(o: Record<string, unknown>, slack: AxisSlack): AxisSlack | undefined {
  if (o.units === 'bounds') return undefined;
  if (o.kind !== 'linear-gradient') return slack;
  const { from, to } = o as unknown as { from: AxisSlack; to: AxisSlack };
  const more = 1e-5 * Math.hypot(to.x - from.x, to.y - from.y);
  return { x: slack.x + more, y: slack.y + more };
}

const unitsAsRead = (units: unknown): unknown => (units === 'bounds' ? 'bounds' : 'world');
