/**
 * Random draw-command trees for the culling property tests, and the oracle they check a cull against: every command
 * painting a point inside the view stays, and nothing is reordered or changed. Test-only.
 */
import * as fc from 'fast-check';
import { expect } from 'vitest';
import { mat3, type GlMat3, type Rect } from '@weasel-js/geom';
import { getMesh } from './cache/cache';
import { strokeMesh } from './cache/strokeMeshCache';
import type { DrawCommand, GroupDrawCommand } from './DrawCommand';
import { leavesUncovered } from './effects/compositeOp';
import { pathBox, type ScreenBox } from './paintedBounds';
import { resolveStrokeLengths, type StrokedPathCommand } from './strokeLengths';
import { affine, anyPath, meshPoints, rectPath, spread, type tally, type Pt } from './pbt.fixture';

const PAINT = { kind: 'solid' as const, color: '#000' };
export const IMAGE = {} as ImageBitmap;
const PROGRAM = { id: 'pbt-effect' } as never;

/** Center-aligned world strokes: what the ribbon cache builds is then exactly what draws. */
const plainStroke = fc.record({
  width: fc.double({ min: 0.25, max: 20, noNaN: true }),
  cap: fc.constantFrom('butt' as const, 'round' as const, 'square' as const),
  join: fc.constantFrom('miter' as const, 'round' as const, 'bevel' as const),
});

const leaf: fc.Arbitrary<DrawCommand> = fc.oneof(
  { weight: 3, arbitrary: fc.record({ path: anyPath, stroke: fc.option(plainStroke, { nil: undefined }) })
    .map(({ path, stroke }): DrawCommand => (stroke
      ? { kind: 'path', path, stroke: { ...stroke, paint: PAINT } }
      : { kind: 'path', path, fill: { paint: PAINT } })) },
  { weight: 2, arbitrary: fc.tuple(spread(-300, 300), spread(-300, 300), spread(-200, 200), spread(-200, 200))
    .map(([x, y, w, h]): DrawCommand => ({ kind: 'image', image: IMAGE, x, y, width: w, height: h })) },
  // A program with no source the renderer knows: it may draw anywhere.
  { weight: 1, arbitrary: fc.constant({ kind: 'shader', program: { id: 'pbt-unknown' }, bounds: { x: 0, y: 0, width: 1, height: 1 } } as unknown as DrawCommand) },
);

/** A transform keeping most of what it draws near the view, so both sides of the cut come up. */
export const near = fc.oneof(fc.constant(mat3.identity()), affine.map((m) => {
  const k = 1 / Math.max(1, Math.sqrt(Math.abs(m[0] * m[4] - m[1] * m[3])));
  return mat3.fromAffine([m[0] * k, m[1] * k, m[3] * k, m[4] * k, m[6] / 4, m[7] / 4]);
}));

const { tree: rawTree } = fc.letrec<{ tree: DrawCommand[]; node: DrawCommand }>((tie) => ({
  tree: fc.array(tie('node'), { maxLength: 4 }),
  node: fc.oneof(
    { depthSize: 'small', withCrossShrink: true },
    leaf,
    fc.record({
      children: tie('tree'),
      transform: fc.option(near, { nil: undefined }),
      clip: fc.option(rectPath, { nil: undefined }),
      composite: fc.option(fc.constantFrom('source-over' as const, 'xor' as const, 'destination-in' as const), { nil: undefined }),
      reach: fc.option(fc.oneof(fc.integer({ min: 0, max: 40 }), fc.constant(undefined)), { nil: null }),
      isolate: fc.option(fc.constant(true), { nil: undefined, freq: 2 }),
    }).map(({ children, transform, clip, composite, reach, isolate }): DrawCommand => ({
      kind: 'group', children,
      ...(isolate ? { isolate } : {}),
      ...(transform ? { transform } : {}),
      // A clip on an effects group bounds its output, which the oracle below does not model.
      ...(clip && reach === null ? { clip } : {}),
      ...(composite ? { composite } : {}),
      ...(reach !== null ? { effects: [{ program: PROGRAM, ...(reach === undefined ? {} : { reach }) }] } : {}),
    })),
  ),
}));

/** Each command tagged apart, so a group the cull copies is still told from its neighbors. */
export const tree = rawTree.map((cmds) => {
  let n = 0;
  const tag = (list: DrawCommand[]): DrawCommand[] => list.map((c): DrawCommand => {
    const tagged: DrawCommand & { pbt: number } = { ...c, pbt: n++ };
    if (tagged.kind === 'group') tagged.children = tag(tagged.children);
    return tagged;
  });
  return tag(cmds);
});

export const view: fc.Arbitrary<Rect> = fc.record({
  x: spread(-400, 200), y: spread(-400, 200),
  width: fc.oneof({ weight: 1, arbitrary: fc.constant(0) }, { weight: 4, arbitrary: spread(0, 600) }),
  height: fc.oneof({ weight: 1, arbitrary: fc.constant(0) }, { weight: 4, arbitrary: spread(0, 600) }),
});

type Tri = readonly [Pt, Pt, Pt];

/** Screen triangles `cmd` paints under `m`: the fill's or ribbon's triangles, an image's quad, and for a shader, which
 *  may paint anywhere, a point at the view's center. */
function painted(cmd: DrawCommand, m: GlMat3, rect: Rect): Tri[] {
  if (cmd.kind === 'shader') {
    const c = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    return [[c, c, c]];
  }
  let pts: Pt[] = [];
  let indices: ArrayLike<number> = [];
  if (cmd.kind === 'path') {
    const stroked = cmd.stroke ? resolveStrokeLengths(m, cmd as StrokedPathCommand) : null;
    const mesh = stroked?.cmd.stroke ? strokeMesh(cmd.path, stroked.cmd.stroke, undefined, stroked.spaces) : getMesh(cmd.path);
    pts = meshPoints(mesh);
    indices = mesh.indices;
  } else if (cmd.kind === 'image') {
    pts = [{ x: cmd.x, y: cmd.y }, { x: cmd.x + cmd.width, y: cmd.y }, { x: cmd.x + cmd.width, y: cmd.y + cmd.height }, { x: cmd.x, y: cmd.y + cmd.height }];
    indices = [0, 1, 2, 0, 2, 3];
  }
  const screen = pts.map((p) => { const [x, y] = mat3.transformPoint(m, p.x, p.y); return { x, y }; });
  const tris: Tri[] = [];
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const [a, b, c] = [screen[indices[i]], screen[indices[i + 1]], screen[indices[i + 2]]];
    if (a && b && c) tris.push([a, b, c]);
  }
  return tris;
}

const E = 1e-3;

/** `b` shrunk by `E` a side, so a meeting along an edge or within rounding claims nothing. */
const shrunk = (b: ScreenBox): ScreenBox => ({ minX: b.minX + E, minY: b.minY + E, maxX: b.maxX - E, maxY: b.maxY - E });
const isEmpty = (b: ScreenBox): boolean => !(b.maxX > b.minX && b.maxY > b.minY);
const meet = (a: ScreenBox, b: ScreenBox): ScreenBox => ({
  minX: Math.max(a.minX, b.minX), minY: Math.max(a.minY, b.minY), maxX: Math.min(a.maxX, b.maxX), maxY: Math.min(a.maxY, b.maxY),
});

/** Whether triangle `t` and the open box `b` share a point: no axis of either separates them. */
function triangleMeetsBox(t: Tri, b: ScreenBox): boolean {
  if (isEmpty(b)) return false;
  const xs = t.map((p) => p.x), ys = t.map((p) => p.y);
  if (Math.max(...xs) <= b.minX || Math.min(...xs) >= b.maxX || Math.max(...ys) <= b.minY || Math.min(...ys) >= b.maxY) return false;
  const corners = [[b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY]] as const;
  for (const [a, c] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]] as const) {
    const nx = c.y - a.y, ny = a.x - c.x;
    if (nx === 0 && ny === 0) continue;
    const along = (x: number, y: number) => nx * x + ny * y;
    const tri = t.map((p) => along(p.x, p.y));
    const box = corners.map(([x, y]) => along(x, y));
    if (Math.max(...tri) <= Math.min(...box) || Math.min(...tri) >= Math.max(...box)) return false;
  }
  return true;
}

/** What a command under these clips can paint into: `rect`, cut by the clips around the innermost effect and grown by
 *  how far effects spread it, then cut by every enclosing clip. Null where an effect's clips leave nothing of `rect`. */
function reachable(rect: Rect, clips: ScreenBox[], grow: number, outer: ScreenBox[]): ScreenBox | null {
  let region: ScreenBox = { minX: rect.x, minY: rect.y, maxX: rect.x + rect.width, maxY: rect.y + rect.height };
  for (const c of outer) region = meet(region, c);
  if (outer.length > 0 && isEmpty(shrunk(region))) return null;
  let target: ScreenBox = { minX: region.minX - grow, minY: region.minY - grow, maxX: region.maxX + grow, maxY: region.maxY + grow };
  for (const c of clips) target = meet(target, c);
  return shrunk(target);
}

/**
 * Whether something `cmd` paints lands inside `rect`, or within `grow` of it under an effect that spreads it. A
 * triangle counts only inside every enclosing clip's box, and what an effect spreads only inside the boxes of the clips
 * around that effect. A group whose composite clears or scales the destination where it paints nothing counts wherever
 * those boxes leave any of `rect`. A clip around an effects group bounds its output, never what is inside: this claims
 * less than the truth, never more.
 */
function paintsInside(
  cmd: DrawCommand, m: GlMat3, rect: Rect, dpr: number, clips: ScreenBox[] = [], grow = 0, outer: ScreenBox[] = [],
): boolean {
  if (cmd.kind === 'group') {
    const inner = cmd.transform ? mat3.multiply(m, cmd.transform) : m;
    const within = cmd.clip ? [...clips, pathBox(cmd.clip, undefined, inner)!] : clips;
    if (cmd.composite !== undefined && !leavesUncovered(cmd.composite)) {
      const target = reachable(rect, within, grow, outer);
      if (target !== null && !isEmpty(target)) return true;
    }
    if (cmd.effects && cmd.effects.length > 0) {
      grow += cmd.effects.every((e) => e.reach !== undefined) ? cmd.effects.reduce((n, e) => n + e.reach!, 0) / dpr : Infinity;
      outer = clips;
    }
    return cmd.children.some((c) => paintsInside(c, inner, rect, dpr, within, grow, outer));
  }
  const target = reachable(rect, clips, grow, outer);
  return target !== null && painted(cmd, m, rect).some((t) => triangleMeetsBox(t, target));
}

/** Check `out` is `cmds` with commands dropped and none reordered or changed, and that every command painting into
 *  `rect` stayed. */
export function checkCull(cmds: readonly DrawCommand[], out: readonly DrawCommand[], m: GlMat3, rect: Rect, dpr: number,
  t: ReturnType<typeof tally>): void {
  let j = 0;
  for (const cmd of cmds) {
    const got = out[j];
    const kept = got !== undefined && (got === cmd || (cmd.kind === 'group' && got.kind === 'group' && sameButChildren(cmd, got)));
    const must = paintsInside(cmd, m, rect, dpr);
    if (must) {
      t.count(cmd.kind === 'group' ? 'group must stay' : m[0] === 1 && m[4] === 1 && m[6] === 0 ? 'leaf must stay' : 'moved leaf must stay');
      expect(kept, `dropped ${JSON.stringify(cmd)}`).toBe(true);
    }
    if (!kept) { t.count('dropped'); continue; }
    j++;
    if (got !== cmd && cmd.kind === 'group' && got.kind === 'group') {
      expect(got.children.length).toBeGreaterThan(0);
      checkCull(cmd.children, got.children, cmd.transform ? mat3.multiply(m, cmd.transform) : m, rect, dpr, t);
    }
  }
  expect(j, 'extra or reordered commands').toBe(out.length);
}

function sameButChildren(a: GroupDrawCommand, b: GroupDrawCommand): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  keys.delete('children');
  return [...keys].every((k) => (a as never)[k] === (b as never)[k]);
}

export const dpr = fc.constantFrom(1, 2, 0.5, 3);
