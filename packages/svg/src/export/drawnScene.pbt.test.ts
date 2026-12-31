/**
 * The differential test's SVG: what a document export writes, held to what the painter draws of it. See core's
 * `canvas/testing/drawnScene.pbt.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { boundsOfPath, multiply, type Affine, type Rect } from '@weasel-js/geom';
import {
  buildDrawnSceneForTests as buildDrawnScene, carriedForTests as carried, drawnSpecFromForTests as drawnSpecFrom, itemsOfForTests as itemsOf,
  nodeOfColorForTests as nodeOfColor, pbtRunsForTests as runs, pbtTallyForTests as tally, pbtTimeoutForTests as timeoutFor,
  roundedForTests as rounded, seenItemsForTests as seenItems, withoutForTests as without, type DrawnSpecForTests as DrawnSpec,
} from '@weasel-js/core/test-seams';
import { selectionRegion } from '@weasel-js/export';
import { regionSvgNodes } from './regionSvgNodes';
import { sceneSvgNodes } from './sceneSvgWalk';
import { svgBoundsOf } from '../write/serializeBounds';
import type { SvgNode } from '../types';

const RUNS = 300;
const drawnSpec = fc.gen().map((g) => drawnSpecFrom((min, max) => g(fc.integer, { min, max })));

interface Written { i: number; box: Rect; clips: Rect[]; hidden: boolean }

/** Every box `nodes` fill, those under a hidden node included. */
function written(nodes: readonly SvgNode[]): Written[] {
  const out: Written[] = [];
  const visit = (n: SvgNode, m: Affine, clips: Rect[], above: boolean): void => {
    const hidden = above || (n as { hidden?: boolean }).hidden === true;
    if (n.kind === 'group') {
      const at = n.transform ? multiply(m, n.transform) : m;
      const cut = n.clip ? [...clips, carried(boundsOfPath(n.clip), at)] : clips;
      for (const c of n.children) visit(c, at, cut, hidden);
      return;
    }
    const who = n.kind === 'path' ? nodeOfColor((n.fill as { color?: string }).color) : null;
    if (who === null || n.kind !== 'path') throw new Error(`the export wrote something its nodes do not draw: ${JSON.stringify(n)}`);
    out.push({ i: who.i, box: carried(boundsOfPath(n.path), m), clips, hidden });
  };
  for (const n of nodes) visit(n, [1, 0, 0, 1, 0, 0], [], false);
  return out;
}

const lines = (items: readonly Pick<Written, 'i' | 'box' | 'clips'>[]) =>
  items.map((t) => `n${t.i} ${rounded(t.box)} [${t.clips.map((c) => rounded(c)).join(' | ')}]`).sort();

describe('a document export', () => {
  it('writes each node at each box the painter draws it, hidden ones marked', async () => {
    const seen = tally();
    await fc.assert(fc.property(drawnSpec, (spec) => {
      const painted = (s: DrawnSpec) => itemsOf(buildDrawnScene(s), s, { camera: null }).filter((t) => t.part === 'self');
      const doc = without(spec, 'annotations', 'lod', 'faded', 'poseOverrides', 'dataOverrides', 'hiddenOverrides', 'grid');
      const items = painted(doc);
      const out = written(sceneSvgNodes(buildDrawnScene(spec) as never, { roots: buildDrawnScene(spec).roots }));
      expect(lines(out.filter((t) => !t.hidden))).toEqual(lines(items));

      if (out.some((t) => t.hidden)) seen.count('hidden written');
      const differs = (what: string, s: DrawnSpec) => { if (lines(painted(s)).join() !== lines(items).join()) seen.count(what); };
      differs('annotations left out', { ...doc, layers: spec.layers });
      differs('overrides ignored', { ...doc, nodes: doc.nodes.map((n, i) => ({ ...n, poseOverride: spec.nodes[i]!.poseOverride })) });
      differs('detail ignored', { ...doc, nodes: doc.nodes.map((n, i) => ({ ...n, lod: spec.nodes[i]!.lod })) });
      differs('copies', without(doc, 'copies'));
      differs('clips', without(doc, 'clips'));
      differs('strays', without({ ...doc, layers: spec.layers }, 'strays', 'annotations'));
      if (items.some((t) => spec.nodes[t.i]!.faded)) seen.count('faded written');
    }), runs(RUNS));
    for (const w of ['hidden written', 'annotations left out', 'overrides ignored', 'detail ignored', 'copies', 'clips', 'strays', 'faded written']) {
      expect(seen.get(w), `${w} in ${seen.dump()}`).toBeGreaterThan(0);
    }
  }, timeoutFor(RUNS, 60));
});

describe('the box of a document export', () => {
  it('is the crop of everything in it, where every group paints its box', async () => {
    const seen = tally();
    await fc.assert(fc.property(drawnSpec, (full) => {
      const spec = without(full, 'bare');
      const scene = buildDrawnScene(spec);
      const nodes = sceneSvgNodes(scene as never, { roots: scene.roots });
      const crop = selectionRegion(scene as never, scene.roots);
      const box = svgBoundsOf(nodes);
      expect(rounded(crop ?? { x: 0, y: 0, width: 0, height: 0 })).toBe(rounded(box));
      seen.count(crop === null ? 'nothing' : 'something');
      if (rounded(svgBoundsOf(sceneSvgNodes(buildDrawnScene(without(spec, 'clips')) as never, { roots: scene.roots }))) !== rounded(box)) seen.count('clips');
    }), runs(RUNS));
    for (const w of ['something', 'nothing', 'clips']) expect(seen.get(w), `${w} in ${seen.dump()}`).toBeGreaterThan(0);
  }, timeoutFor(RUNS, 60));
});

describe('a region export', () => {
  it('writes everything painted in the region, and nothing the painter does not draw', async () => {
    const seen = tally();
    const q = fc.integer({ min: -150, max: 300 }).map((n) => n + 0.4);
    const side = fc.integer({ min: 1, max: 120 }).map((n) => n + 0.2);
    await fc.assert(fc.property(drawnSpec, q, q, side, side, (spec, x, y, width, height) => {
      const region = { x, y, width, height };
      const inside = (b: Rect) => b.x < x + width && x < b.x + b.width && b.y < y + height && y < b.y + b.height;
      const doc = without(spec, 'annotations', 'lod', 'faded', 'poseOverrides', 'dataOverrides', 'hiddenOverrides', 'grid');
      const items = itemsOf(buildDrawnScene(doc), doc, { camera: null }).filter((t) => t.part === 'self');
      const out = lines(written(regionSvgNodes(buildDrawnScene(spec) as never, region)).filter((t) => !t.hidden));
      const painted = new Set(lines(items));
      for (const l of out) expect(painted).toContain(l);
      for (const t of items) if (seenItems(doc, [t]).some((s) => inside(s.box))) {
        expect(out).toContain(lines([t])[0]);
        seen.count(t.copied ? 'a copy' : 'authored');
      }
      if (out.length < items.length) seen.count('some left out');
    }), runs(RUNS));
    for (const w of ['a copy', 'authored', 'some left out']) expect(seen.get(w), `${w} in ${seen.dump()}`).toBeGreaterThan(0);
  }, timeoutFor(RUNS, 60));
});
