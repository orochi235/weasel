/**
 * Whether what a file holds is what this package's writer would write: the test a marked `<g>` passes before it
 * is read back as the one node it was written from (a text frame, a group that paints its box). Each part is
 * compared as it draws, to the places `trimNumber` writes, so a part an editor has changed in any way the
 * draft would not keep leaves the group the group it now is.
 */
import { boundsOfPath, type Path } from '@weasel-js/core';
import { getOwn } from '@weasel-js/registry';
import { asPolygonPath, uniformScaleOf, worldCoords } from '@weasel-js/geom';
import { withFrame } from './framedPath';
import type { Matrix, SvgGroupNode, SvgNode, SvgPathNode } from '../types';

/** Close enough that one is the other written to six places and read back, into float32 where a path holds it. */
const close = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-5 * Math.max(1, Math.abs(a), Math.abs(b));

/** Whether `read` draws as `written` does. A part's opacity of 1 is its having none. */
export function writtenAlike(written: SvgNode, read: SvgNode): boolean {
  if (written.kind !== read.kind || !close(written.opacity ?? 1, read.opacity ?? 1)) return false;
  if (written.kind === 'group' && read.kind === 'group') {
    const { children: wk, opacity: _wo, ...w } = statedOf(written);
    const { children: rk, opacity: _ro, ...r } = statedOf(read);
    return wk.length === rk.length && wk.every((c, i) => writtenAlike(c, rk[i]!)) && alike(w, r);
  }
  if (written.kind === 'path' && read.kind === 'path') {
    const { frame: wf, opacity: _wo, ...w } = unturned(written);
    const { frame: rf, opacity: _ro, ...r } = unturned(read);
    return framesAlike(wf, rf) && alike(w, r);
  }
  const { opacity: _wo, ...w } = written;
  const { opacity: _ro, ...r } = read;
  return alike(w, r);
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
  const { rotation, ...rest } = n;
  const b = boundsOfPath(n.path);
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const c = Math.cos(rotation);
  const s = Math.sin(rotation);
  return withFrame(rest, [c, s, -s, c, cx - cx * c + cy * s, cy - cx * s - cy * c]);
}

/** A frame decides only how a stroke and a radial gradient stretch, which a uniform scale of it does not change:
 *  the content it frames is in the document's coordinates either way. */
function framesAlike(a: Matrix | undefined, b: Matrix | undefined): boolean {
  if (!a || !b) return a === b;
  const sa = uniformScaleOf(a);
  const sb = uniformScaleOf(b);
  return sa > 0 && sb > 0 && [0, 1, 2, 3].every((i) => close(a[i]! / sa, b[i]! / sb));
}

function pathsAlike(a: Path, b: Path): boolean {
  if (a.kind === 'rect' && b.kind === 'rect') return close(a.x, b.x) && close(a.y, b.y) && close(a.width, b.width) && close(a.height, b.height);
  const p = asPolygonPath(a);
  const q = asPolygonPath(b);
  if (p.fillRule !== q.fillRule || p.openFill !== q.openFill || !alike(p.corners, q.corners)) return false;
  if (p.commands.length !== q.commands.length || !p.commands.every((c, i) => c === q.commands[i])) return false;
  const pc = worldCoords(p);
  const qc = worldCoords(q);
  return pc.length === qc.length && pc.every((v, i) => close(v, qc[i]!));
}

const PATH_KEYS = new Set(['path', 'clip']);

/** Deep equality of what a node holds, its numbers to the places written; a key whose value is `undefined` is absent. */
function alike(a: unknown, b: unknown, key?: string): boolean {
  if (typeof a === 'number' && typeof b === 'number') return close(a, b);
  if (key !== undefined && PATH_KEYS.has(key) && isPath(a) && isPath(b)) return pathsAlike(a, b);
  const listA = ArrayBuffer.isView(a) || Array.isArray(a);
  const listB = ArrayBuffer.isView(b) || Array.isArray(b);
  if (listA || listB) {
    if (!listA || !listB) return false;
    const x = a as ArrayLike<unknown>;
    const y = b as ArrayLike<unknown>;
    if (x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) if (!alike(x[i], y[i])) return false;
    return true;
  }
  if (a !== null && b !== null && typeof a === 'object' && typeof b === 'object') {
    const ra = a as Record<string, unknown>;
    const rb = b as Record<string, unknown>;
    const keys = new Set([...Object.keys(ra), ...Object.keys(rb)].filter((k) => getOwn(ra, k) !== undefined || getOwn(rb, k) !== undefined));
    for (const k of keys) {
      const same = k === 'units' && userSpaced(ra) && userSpaced(rb) ? unitsAsRead(ra.units) === unitsAsRead(rb.units) : alike(getOwn(ra, k), getOwn(rb, k), k);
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

const unitsAsRead = (units: unknown): unknown => (units === 'bounds' ? 'bounds' : 'world');
