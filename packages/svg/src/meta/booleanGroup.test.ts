/**
 * A boolean group exports as the path it draws, with its children kept hidden
 * beside it for an import to rebuild it from.
 */
import { describe, expect, it } from 'vitest';
import {
  RIGID_POSE_COMPOSITION, booleanGroupFields, createScene, type IngestCtx, type RectPose,
} from '@weasel-js/core';
import { boundsOfPath, pathContainsPoint, type Path } from '@weasel-js/geom';
import type { Op } from '@weasel-js/history';
import { svgNodesFromKit, type SvgKitTree } from '../export/fromKit';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import { svgNodesToKitDrafts } from '../unpack/unpack';
import { unpackSvgFiles } from '../unpack/unpackFiles';
import type { SvgGroupNode, SvgPathNode } from '../types';

const RED = { paint: { kind: 'solid' as const, color: '#ff0000' } };
const rect = (x: number, y: number): Path => ({ kind: 'rect', x, y, width: 100, height: 100 });

/** A boolean group over a back square at (0, 0) and a front one at (50, 50). */
function makeScene(op: string, framedAt?: number, apart = 50) {
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const frame = framedAt === undefined
    ? null
    : scene.add({ kind: 'group', layer: 'main', pose: { x: framedAt, y: framedAt, width: 150, height: 150 }, data: {} });
  const group = scene.add({
    ...booleanGroupFields<RectPose>(), layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, parent: frame,
    data: { fill: RED, boolean: op },
  });
  for (const [x, y] of [[0, 0], [apart, apart]] as const) {
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: { x, y, width: 100, height: 100 }, data: { path: rect(x, y), fill: RED } });
  }
  return scene;
}

const exported = (op: string) => svgNodesFromKit(makeScene(op) as unknown as SvgKitTree);

describe('a boolean group in SVG', () => {
  it('writes the path it draws, then its children hidden, marked with the operation', () => {
    const [g] = exported('subtract') as SvgGroupNode[];
    const [self, operands] = g!.children as [SvgPathNode, SvgGroupNode];
    expect(self.kind).toBe('path');
    expect(pathContainsPoint(self.path, 25, 25)).toBe(true);
    expect(pathContainsPoint(self.path, 75, 75)).toBe(false);
    expect(boundsOfPath(self.path)).toMatchObject({ x: 0, y: 0, width: 100, height: 100 });
    expect(operands).toMatchObject({ kind: 'group', boolean: 'subtract', hidden: true });
    expect(operands.children).toHaveLength(2);
    const xml = serializeSvg([g!]);
    expect(xml).toMatch(/<g[^>]*data-weasel-boolean="subtract"[^>]*display="none"|<g[^>]*display="none"[^>]*data-weasel-boolean="subtract"/);
  });

  it('reads back as the boolean group, its children shown, even without keepHidden', () => {
    const xml = serializeSvg(exported('intersect'));
    for (const keepHidden of [false, true]) {
      let n = 0;
      const drafts = svgNodesToKitDrafts(parseSvg(xml, { keepHidden }), () => `n${n++}`);
      expect(drafts.map((d) => [d.kind, d.parentId])).toEqual([['mark', null], ['mark', 'n0'], ['mark', 'n0']]);
      expect(drafts[0]).toMatchObject({ boolean: 'intersect' });
      expect(drafts.slice(1).every((d) => !d.hidden)).toBe(true);
    }
  });

  it('places its result through a group above it that is a frame', () => {
    const [frame] = svgNodesFromKit(makeScene('subtract', 200) as unknown as SvgKitTree) as SvgGroupNode[];
    const self = (frame!.children[0] as SvgGroupNode).children[0] as SvgPathNode;
    expect(pathContainsPoint(self.path, 225, 225)).toBe(true);
    expect(pathContainsPoint(self.path, 275, 275)).toBe(false);
  });

  it('is read by another reader as the result alone: the operands are display="none"', () => {
    const parsed = parseSvg(serializeSvg(exported('union')));
    const [g] = parsed.nodes as SvgGroupNode[];
    expect(g!.children[1]).toMatchObject({ boolean: 'union', hidden: true });
  });

  it('round-trips when its result is empty: no path, then its operands', () => {
    const scene = makeScene('intersect', undefined, 200);
    const [g] = svgNodesFromKit(scene as unknown as SvgKitTree) as SvgGroupNode[];
    expect(g!.children.map((c) => c.kind)).toEqual(['group']);
    const parsed = parseSvg(serializeSvg([g!]));
    expect(parsed.warnings).toEqual([]);
    let n = 0;
    const drafts = svgNodesToKitDrafts(parsed, () => `n${n++}`);
    expect(drafts.map((d) => [d.kind, d.parentId])).toEqual([['mark', null], ['mark', 'n0'], ['mark', 'n0']]);
    expect(drafts[0]).toMatchObject({
      boolean: 'intersect', pose: { x: 0, y: 0, width: 300, height: 300 }, data: { fill: { paint: { color: '#ff0000' } } },
    });
    expect(drafts.slice(1).every((d) => !d.hidden)).toBe(true);
  });

  it('is ingested with its operands where they were drawn, since it is an envelope and not their frame', async () => {
    const xml = serializeSvg(exported('union'));
    let minted = 0;
    const nodes: { id: string; parent: string | null; pose: RectPose }[] = [];
    const ctx = {
      // The union spans (0, 0) to (150, 150): a drop at (175, 175) moves it 100 right and down, at full size.
      point: { x: 175, y: 175 },
      viewportWorldRect: () => ({ x: 0, y: 0, width: 10_000, height: 10_000 }),
      applyOps: (ops: Op[]) => nodes.push(...ops.map((op) => (op.args as { node: (typeof nodes)[number] }).node)),
      scene: { layers: [{ id: 'main' }], mintId: () => `svg-${minted++}`, composition: RIGID_POSE_COMPOSITION, registry: {} },
    } as unknown as IngestCtx;
    await unpackSvgFiles([new File([xml], 'a.svg', { type: 'image/svg+xml' })], ctx);
    const operands = nodes.filter((n) => n.parent === nodes[0]!.id);
    expect(operands.map((n) => [n.pose.x, n.pose.y])).toEqual([[100, 100], [150, 150]]);
  });
});
