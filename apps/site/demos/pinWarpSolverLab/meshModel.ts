/**
 * What the lab draws from a pin-warped node: its mesh at one step of the
 * solve, placed in world space, each triangle's area ratio, and the stretches
 * of outline whose triangle has turned over.
 */
import type { EditableShape } from '@weasel-js/core';
import { transformPoint } from '@weasel-js/geom';
import type { ArapStage } from '@weasel-js/geom/warp/pins';
import { resolvePathWarp } from '@weasel-js/path-tools';
import { solverTrace } from './solverTrace';

/**
 * A step of the solve, by its stage and round, so it names the same step in the solve a later pin drag makes;
 * `null`, or a step that solve does not take, is the last, the result.
 */
export type StepPick = { stage: ArapStage; round: number } | null;

export interface MeshModel {
  triangles: Uint32Array;
  /** Vertex positions at the step shown, in world space. */
  world: Float64Array;
  /** Each triangle's signed area at the step shown over its area at rest; see {@link turnedOver}. */
  ratio: Float64Array;
  /** Outline edges, as vertex pairs in the triangle's winding, with the triangle owning each. */
  outline: { a: number; b: number; tri: number }[];
  inverted: number;
  invertedOnOutline: number;
  /** Every step of the solve, and which one is shown. */
  steps: readonly { stage: ArapStage; round: number }[];
  index: number;
}

/** Whether a triangle with area ratio `ratio` has turned over: at or below 0, or not a number, as a non-finite vertex gives. */
export const turnedOver = (ratio: number): boolean => !(ratio > 0);

const doubleArea = (P: ArrayLike<number>, a: number, b: number, c: number) =>
  (P[2 * b] - P[2 * a]) * (P[2 * c + 1] - P[2 * a + 1]) - (P[2 * b + 1] - P[2 * a + 1]) * (P[2 * c] - P[2 * a]);

/** Edges only one triangle has: the outline, holes included. */
function outlineOf(T: Uint32Array, n: number): { a: number; b: number; tri: number }[] {
  const count = new Map<number, number>();
  const key = (a: number, b: number) => Math.min(a, b) * n + Math.max(a, b);
  for (let i = 0; i < T.length; i++) {
    const k = key(T[i], T[i - (i % 3) + ((i % 3) + 1) % 3]);
    count.set(k, (count.get(k) ?? 0) + 1);
  }
  const out: { a: number; b: number; tri: number }[] = [];
  for (let t = 0; t < T.length / 3; t++) {
    for (let e = 0; e < 3; e++) {
      const a = T[3 * t + e], b = T[3 * t + (e + 1) % 3];
      if (count.get(key(a, b)) === 1) out.push({ a, b, tri: t });
    }
  }
  return out;
}

const outlines = new WeakMap<Uint32Array, { a: number; b: number; tri: number }[]>();

/** The mesh `node`'s pin warp deforms, at step `pick` of the solve, or null when it holds no pin warp. */
export function meshModelOf(node: EditableShape | null | undefined, pick: StepPick): MeshModel | null {
  const resolved = resolvePathWarp(node);
  if (!resolved || resolved.held.warp.kind !== 'pin') return null;
  const trace = solverTrace(resolved.held.source, resolved.held.warp.pins);
  if (!trace) return null;
  const picked = pick ? trace.steps.findIndex((s) => s.stage === pick.stage && s.round === pick.round) : -1;
  const index = picked < 0 ? trace.steps.length - 1 : picked;
  const at = trace.steps[index].vertices;
  const { vertices: V, triangles: T } = trace.mesh;
  const n = V.length >> 1;
  let outline = outlines.get(T);
  if (!outline) { outline = outlineOf(T, n); outlines.set(T, outline); }
  const world = new Float64Array(2 * n);
  for (let i = 0; i < n; i++) {
    const [x, y] = transformPoint(resolved.toWorld, at[2 * i], at[2 * i + 1]);
    world[2 * i] = x; world[2 * i + 1] = y;
  }
  const ratio = new Float64Array(T.length / 3);
  let inverted = 0;
  for (let t = 0; t < ratio.length; t++) {
    const a = T[3 * t], b = T[3 * t + 1], c = T[3 * t + 2];
    const rest = doubleArea(V, a, b, c);
    ratio[t] = rest === 0 ? 1 : doubleArea(at, a, b, c) / rest;
    if (turnedOver(ratio[t])) inverted++;
  }
  const flipped = new Set(outline.filter((e) => turnedOver(ratio[e.tri])).map((e) => e.tri));
  const steps = trace.steps.map(({ stage, round }) => ({ stage, round }));
  return { triangles: T, world, ratio, outline, inverted, invertedOnOutline: flipped.size, steps, index };
}
