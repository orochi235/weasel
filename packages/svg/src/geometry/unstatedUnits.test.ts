import { describe, expect, it } from 'vitest';
import type { Paint } from '@weasel-js/paint';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgNode, SvgPaint, SvgPathNode } from '../types';
import { withTransformsBaked } from './bakeTransforms';

const STOPS = [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }];
const fillRead = (nodes: SvgNode[]): Paint => {
  let node = parseSvg(serializeSvg(nodes)).nodes[0]!;
  while (node.kind === 'group') node = node.children[0]!;
  return ((node as SvgPathNode).fill as Extract<SvgPaint, { kind: 'gradient' }>).paint;
};

describe.each([undefined, 'screen'] as const)('a gradient whose units are %s, which SVG places in user space', (units) => {
  it('lands where the written transform puts it once that transform is baked', () => {
    const paint = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 50, y: 0 }, stops: STOPS, ...(units ? { units } : {}) } as Paint;
    const tree: SvgNode[] = [{
      kind: 'group', transform: [1, 0, 0, 1, 100, 0],
      children: [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 50, height: 10 }, fill: { kind: 'gradient', paint } }],
    }];
    const want = { from: { x: 100, y: 0 }, to: { x: 150, y: 0 } };
    expect(fillRead(tree)).toMatchObject(want);
    expect(fillRead(withTransformsBaked(tree))).toMatchObject(want);
  });
});
