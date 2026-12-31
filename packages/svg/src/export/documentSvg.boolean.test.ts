/** A boolean group in a saved document and in a region export: its result drawn where the canvas draws it, its operands hidden under it. */
import { describe, expect, it } from 'vitest';
import { booleanGroupFields, type RectPose } from '@weasel-js/core';
import { pathContainsPoint, rectPath, type Path } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import { solidFill } from '@weasel-js/paint';
import { parseSvg } from '../read/parse';
import { exportRegionSvg } from './regionSvg';
import type { SvgGroupNode, SvgNode } from '../types';
import { contentOf, id, pagedScene, reopened, saved, type DocSpec } from '../testing/documentScene';

const PAGE = { id: 'p1', width: 400, height: 400 };

const square = (nodeId: string, at: number, parent: string): DocSpec => ({
  id: id(nodeId), kind: 'mark', layer: 'main', parent: id(parent),
  pose: { x: at, y: at, width: 100, height: 100 }, data: { path: rectPath(0, 0, 100, 100), fill: solidFill('#0000ff') },
});

/** A square at (0, 0) less one at (50, 50), inside a group framing it at (200, 200). */
const framedSubtract = () => pagedScene([PAGE], [
  { id: id('frame'), kind: 'group', layer: 'main', parent: null, pose: { x: 200, y: 200, width: 150, height: 150 }, data: {} },
  {
    ...booleanGroupFields<RectPose>(), id: id('b'), layer: 'main', parent: 'frame' as NodeId,
    pose: { x: 0, y: 0, width: 0, height: 0 }, data: { fill: solidFill('#ff0000'), boolean: 'subtract' },
  } as DocSpec,
  square('s1', 0, 'b'), square('s2', 50, 'b'),
]);

/** The group holding hidden operands, and the path drawn beside them. */
function booleanIn(svg: string): { result: Path; operands: SvgGroupNode } {
  const groups = (n: SvgNode): SvgGroupNode[] => (n.kind === 'group' ? [n, ...n.children.flatMap(groups)] : []);
  const holder = parseSvg(svg).nodes.flatMap(groups).find((g) => g.children.some((c) => c.kind === 'group' && c.boolean))!;
  const [result, operands] = holder.children as [{ path: Path }, SvgGroupNode];
  return { result: result.path, operands };
}

describe('a boolean group in an export', () => {
  it('draws its result through the frame above it, with its operands hidden, in a document and in a region', async () => {
    const scene = framedSubtract();
    for (const svg of [await saved(scene), await exportRegionSvg(scene, { x: 0, y: 0, ...PAGE })]) {
      const { result, operands } = booleanIn(svg);
      expect(pathContainsPoint(result, 225, 225)).toBe(true);
      expect(pathContainsPoint(result, 275, 275)).toBe(false);
      expect(operands).toMatchObject({ boolean: 'subtract', hidden: true });
      expect(operands.children).toHaveLength(2);
    }
  });

  it('reopens with its id, name, and lock where its result is empty', async () => {
    const scene = pagedScene([PAGE], [
      {
        ...booleanGroupFields<RectPose>(), id: id('b'), layer: 'main', parent: null, pose: { x: 0, y: 0, width: 0, height: 0 },
        data: { fill: solidFill('#ff0000'), boolean: 'intersect', label: 'Overlap' },
      } as DocSpec,
      square('s1', 0, 'b'), square('s2', 200, 'b'),
    ]);
    scene.setLocked(id('b'), true);
    const svg = await saved(scene);
    expect(svg.match(/ id="b"/g)).toHaveLength(1);
    const group = contentOf(reopened(svg)).find((n) => n!.consumesChildren)!;
    expect(group).toMatchObject({ locked: true, data: { boolean: 'intersect', label: 'Overlap' } });
  });

  it('reopens as the boolean group, its operands under it and shown', async () => {
    const back = reopened(await saved(framedSubtract()));
    const group = contentOf(back).find((n) => n!.consumesChildren)!;
    expect(group.data).toMatchObject({ boolean: 'subtract' });
    const kids = back.childrenOf(group.id);
    expect(kids).toHaveLength(2);
    expect(kids.every((k) => !back.get(k)!.hidden)).toBe(true);
  });
});
