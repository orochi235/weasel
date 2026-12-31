/**
 * The differential test's ghosts: what the preview ghost of dragged nodes and the departure ghost of removed ones
 * draw, held to what the painter draws of the same nodes. See `drawnScene.pbt.test.ts`.
 *
 * A departure ghost keeps its ancestors' clips. Preview ghosts start outside those clips.
 * Neither ghost is swallowed by an ancestor's boolean or box paint.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { Rect } from '@weasel-js/geom';
import { tally } from 'interactions/actions/pbtScene.fixture';
import { intBox, nodeIdOf, runs, timeoutFor } from './pbt.fixture';
import { buildDrawnScene, dataOf, drawnSpecFrom, type DrawnSpec } from './drawnScene.fixture';
import { isOperand, itemsOf, lineOf, selfAndAbove, type DrawnItem } from './drawnItems.fixture';
import { departureGhostItems, previewGhostItems, sentAway } from './drawnGhosts.fixture';

const RUNS = 200;
const drawnSpec = fc.gen().map((g) => drawnSpecFrom((min, max) => g(fc.integer, { min, max })));

/** The `roots` under no other. */
const topsOf = (spec: DrawnSpec, roots: readonly number[]) =>
  roots.filter((r) => !selfAndAbove(spec, r).slice(1).some((k) => roots.includes(k)));

/** What the painter draws at and under `roots`, as a ghost starting there draws it. */
function fromRoots(spec: DrawnSpec, roots: readonly number[], seen: ReturnType<typeof tally>, keepClips = false): DrawnItem[] {
  // Above the top root nothing swallows it, and no rung draws in its place.
  const above = new Set(topsOf(spec, roots).flatMap((r) => selfAndAbove(spec, r).slice(1)));
  const opened = { ...spec, nodes: spec.nodes.map((n, i) => (above.has(i) ? { ...n, consumes: false, lod: null } : n)) };
  if ([...above].some((i) => spec.nodes[i]!.lod)) seen.count('rungs above a root');
  if (topsOf(spec, roots).some((r) => isOperand(spec, r))) seen.count('operand ghosted');
  return itemsOf(buildDrawnScene(opened), opened).flatMap((t) => {
    const root = selfAndAbove(spec, t.i).filter((k) => roots.includes(k)).at(-1);
    if (root === undefined) return [];
    const cut = selfAndAbove(spec, root).slice(1).filter((k) => spec.nodes[k]!.group && spec.nodes[k]!.clip).length;
    if (cut > 0) seen.count('clips above a root');
    return [keepClips ? t : { ...t, clips: t.clips.slice(cut) }];
  });
}

/** Both lists by layer, in order within one when a single root draws them, else in any order. */
function expectSameInk(spec: DrawnSpec, got: readonly DrawnItem[], want: readonly DrawnItem[], inOrder: boolean): void {
  for (const l of spec.layers) {
    const on = (items: readonly DrawnItem[]) => {
      // Ghost wrappers put layer transforms at the same depth as copy transforms.
      const lines = items.filter((t) => spec.nodes[t.i]!.layer === l.id).map((t) => lineOf({ ...t, copied: false }));
      return inOrder ? lines : lines.sort();
    };
    expect(on(got), `layer ${l.id}`).toEqual(on(want));
  }
}

/** Count which of what a ghost once got wrong `want` holds. */
function countFeatures(spec: DrawnSpec, want: readonly DrawnItem[], seen: ReturnType<typeof tally>): void {
  if (want.some((t) => t.copied)) seen.count('copied');
  if (want.some((t) => t.alpha === 0)) seen.count('faded');
  if (want.some((t) => t.part === 'over')) seen.count('over children');
  if (want.some((t) => t.shown)) seen.count('shown data');
  if (want.some((t) => spec.nodes[t.i]!.consumes)) seen.count('consumes');
  if (want.some((t) => spec.nodes[t.i]!.lod)) seen.count('rungs');
}
const COUNTED = ['in order', 'copied', 'faded', 'over children', 'shown data', 'consumes', 'rungs', 'operand ghosted', 'clips above a root', 'rungs above a root'];

describe('the preview ghost', () => {
  it('draws what the painter would with the dragged nodes where they are shown', async () => {
    const seen = tally();
    const drag = fc.array(fc.record({ at: fc.nat(), pose: intBox, recolor: fc.boolean() }), { minLength: 1, maxLength: 3 });
    await fc.assert(fc.property(drawnSpec, drag, (spec, drags) => {
      const moved = new Map(drags.map((d) => [d.at % spec.nodes.length, d]));
      const roots = [...moved.keys()];
      const shown = { ...spec, nodes: spec.nodes.map((n, i) => {
        const d = moved.get(i);
        return d ? { ...n, poseOverride: d.pose, dataOverride: d.recolor || n.dataOverride } : n;
      }) };
      const got = previewGhostItems(buildDrawnScene(spec), spec, new Map([...moved].map(([i, d]) => [
        nodeIdOf(i) as string, { pose: d.pose as Rect, data: d.recolor ? dataOf(spec.nodes[i]!, i, true) : null },
      ])));
      const want = fromRoots(shown, roots, seen);
      const one = topsOf(spec, roots).length === 1;
      expectSameInk(spec, got, want, one);
      if (want.length > 1) seen.count(one ? 'in order' : 'several');
      countFeatures(shown, want, seen);
    }), runs(RUNS));
    for (const w of [...COUNTED, 'several']) expect(seen.get(w), `${w} in ${seen.dump()}`).toBeGreaterThan(0);
  }, timeoutFor(RUNS, 60));
});

describe('the departure ghost', () => {
  it('draws what the painter drew of a node before it was removed', async () => {
    const seen = tally();
    await fc.assert(fc.property(drawnSpec, fc.nat(), (spec, at) => {
      const root = at % spec.nodes.length;
      const want = fromRoots(spec, [root], seen, true);
      const scene = buildDrawnScene(spec);
      const got = departureGhostItems(scene, spec, sentAway(scene, nodeIdOf(root)));
      expectSameInk(spec, got, want, true);
      if (want.length > 1) seen.count('in order');
      countFeatures(spec, want, seen);
    }), runs(RUNS));
    for (const w of COUNTED) expect(seen.get(w), `${w} in ${seen.dump()}`).toBeGreaterThan(0);
  }, timeoutFor(RUNS, 60));
});
