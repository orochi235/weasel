/**
 * The differential test's minimap: the view a minimap fits to a scene, held to what the painter draws of it. See
 * core's `canvas/testing/drawnScene.pbt.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { AUTO_POSE_DESCRIPTOR, type PoseDescriptor } from '@weasel-js/core';
import type { Rect } from '@weasel-js/geom';
import {
  buildDrawnSceneForTests as buildDrawnScene, drawnSpecFromForTests as drawnSpecFrom, itemsOfForTests as itemsOf, pbtRunsForTests as runs,
  pbtTallyForTests as tally, pbtTimeoutForTests as timeoutFor, roundedForTests as rounded, unionOfItemsForTests as unionOfItems,
  seenItemsForTests as seenItems, withoutForTests as without, type DrawnItemForTests as DrawnItem, type DrawnSpecForTests as DrawnSpec,
} from '@weasel-js/core/test-seams';
import { computeFitView, FALLBACK_FIT_VIEW } from './minimapMath';

const RUNS = 300;
const drawnSpec = fc.gen().map((g) => drawnSpecFrom((min, max) => g(fc.integer, { min, max })));
const DIMS = { width: 160, height: 120 };

const fitted = (scene: unknown, fit: 'scene' | 'live' | { kind: 'world'; rect: Rect }) =>
  computeFitView(scene as never, DIMS, fit as never, AUTO_POSE_DESCRIPTOR as PoseDescriptor<never>);
const line = (v: { x: number; y: number; scale: { x: number; y: number } }) => [v.x, v.y, v.scale.x, v.scale.y].map((n) => n.toFixed(6)).join(' ');

describe('a minimap', () => {
  it.each(['scene', 'live'] as const)('fits the union of what is drawn, cut to the clips above it, read as "%s"', async (fit) => {
    const seen = tally();
    await fc.assert(fc.property(drawnSpec, (full) => {
      const spec = without(full, 'grid');
      const doc = without(spec, 'lod', 'faded', ...(fit === 'scene' ? ['poseOverrides', 'hiddenOverrides'] as const : []));
      const painted = (s: DrawnSpec) => itemsOf(buildDrawnScene(s), s, { camera: null });
      // A group that paints nothing adds no box of its own here.
      const all = painted(doc);
      const own = all.filter((t) => t.part === 'self');
      const items = seenItems(spec, own);
      const rect = unionOfItems(items);
      const scene = buildDrawnScene(spec);
      const want = rect === null ? FALLBACK_FIT_VIEW : fitted(scene, { kind: 'world', rect });
      expect(line(fitted(scene, fit))).toBe(line(want));

      const differs = (what: string, of: readonly DrawnItem[]) => { if (rounded(unionOfItems(of)) !== rounded(rect)) seen.count(what); };
      differs('a group box counts', items.filter((t) => !spec.nodes[t.i]!.group || spec.nodes[t.i]!.consumes));
      differs('clips', own);
      const marks = (s: DrawnSpec) => seenItems(s, painted(s).filter((t) => t.part === 'self'));
      differs('detail ignored', marks({ ...doc, nodes: doc.nodes.map((n, i) => ({ ...n, lod: spec.nodes[i]!.lod })) }));
      differs('overrides ignored', marks({ ...doc, nodes: doc.nodes.map((n, i) => ({ ...n, poseOverride: spec.nodes[i]!.poseOverride })) }));
      differs('faded counts', items.filter((t) => !spec.nodes[t.i]!.faded));
      differs('copies', items.filter((t) => !t.copied));
      if (rect === null) seen.count('nothing');
    }), runs(RUNS));
    for (const w of ['a group box counts', 'detail ignored', 'faded counts', 'copies', 'clips', 'nothing', ...(fit === 'scene' ? ['overrides ignored'] : [])]) {
      expect(seen.get(w), `${w} in ${seen.dump()}`).toBeGreaterThan(0);
    }
  }, timeoutFor(RUNS, 60));
});
