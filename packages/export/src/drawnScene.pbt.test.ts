/**
 * The differential test's crop: the region a selection exports, held to what the painter draws of it. See core's
 * `canvas/testing/drawnScene.pbt.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  buildDrawnSceneForTests as buildDrawnScene, drawnSpecFromForTests as drawnSpecFrom, isOperandForTests as isOperand, itemsOfForTests as itemsOf,
  nodeIdOfForTests as nodeIdOf, pbtRunsForTests as runs, pbtTallyForTests as tally, pbtTimeoutForTests as timeoutFor, roundedForTests as rounded,
  seenItemsForTests as seenItems, selfAndAboveForTests as selfAndAbove, unionOfItemsForTests as unionOfItems, withoutForTests as without, type DrawnItemForTests as DrawnItem,
  type DrawnSpecForTests as DrawnSpec,
} from '@weasel-js/core/test-seams';
import { selectionRegion } from './selectionRegion';

const RUNS = 300;
const drawnSpec = fc.gen().map((g) => drawnSpecFrom((min, max) => g(fc.integer, { min, max })));

describe('the crop of a selection', () => {
  it('is the union of what is drawn at and under it, in every copy, cut to the clips above it', async () => {
    const seen = tally();
    await fc.assert(fc.property(drawnSpec, fc.array(fc.nat(), { minLength: 1, maxLength: 3 }), (spec, at) => {
      const ids = [...new Set(at.map((k) => k % spec.nodes.length))];
      // The document as an export reads it: no overrides, no annotation layers, every node at full detail, off the grid.
      const doc = without(spec, 'annotations', 'lod', 'faded', 'poseOverrides', 'dataOverrides', 'hiddenOverrides', 'grid');
      // An export paints as the kit does, with nothing over a group's children.
      const atOrUnder = (of: readonly DrawnItem[]) => of.filter((t) => t.part !== 'over' && selfAndAbove(spec, t.i).some((k) => ids.includes(k)));
      const under = (of: readonly DrawnItem[]) => seenItems(spec, atOrUnder(of));
      const items = under(itemsOf(buildDrawnScene(doc), doc, { camera: null }));
      const got = selectionRegion(buildDrawnScene(spec) as never, ids.map(nodeIdOf));
      expect(rounded(got)).toBe(rounded(unionOfItems(items)));

      const differs = (what: string, of: readonly DrawnItem[]) => { if (rounded(unionOfItems(of)) !== rounded(got)) seen.count(what); };
      const but = (s: DrawnSpec) => under(itemsOf(buildDrawnScene(s), s, { camera: null }));
      differs('annotations left out', but({ ...doc, layers: spec.layers }));
      differs('overrides ignored', but({ ...doc, nodes: doc.nodes.map((n, i) => ({ ...n, poseOverride: spec.nodes[i]!.poseOverride })) }));
      differs('detail ignored', but({ ...doc, nodes: doc.nodes.map((n, i) => ({ ...n, lod: spec.nodes[i]!.lod })) }));
      differs('faded counts', items.filter((t) => !spec.nodes[t.i]!.faded));
      differs('an unpainted group box counts', items.filter((t) => t.part !== 'frame'));
      differs('copies', items.filter((t) => !t.copied));
      differs('clips', atOrUnder(itemsOf(buildDrawnScene(doc), doc, { camera: null })));
      if (items.length === 0) seen.count('nothing');
      if (ids.some((i) => isOperand(spec, i))) seen.count('operand');
    }), runs(RUNS));
    for (const w of ['annotations left out', 'overrides ignored', 'detail ignored', 'faded counts', 'an unpainted group box counts', 'copies', 'clips', 'nothing', 'operand']) {
      expect(seen.get(w), `${w} in ${seen.dump()}`).toBeGreaterThan(0);
    }
  }, timeoutFor(RUNS, 60));
});
