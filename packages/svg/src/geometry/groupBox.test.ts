import { describe, expect, it } from 'vitest';
import { solid } from '@weasel-js/paint';
import { boundsOfPath, transformPath } from '@weasel-js/core';
import { svgNodesFromKit, type SvgKitTree, type SvgKitTreeNode } from '../export/fromKit';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import { svgNodesToKitDrafts } from '../unpack/unpack';
import { SCENE_META_PREFIX } from '../meta/sceneMeta';
import type { SvgGroupNode, SvgPathNode } from '../types';

const BOX = { x: 10, y: 20, width: 200, height: 100 };
const BG = { paint: solid('#fbf7ee') };
const BORDER = { paint: solid('#d4c4a8'), width: 2 };
const KID: SvgKitTreeNode = {
  kind: 'mark', data: { path: { kind: 'rect', x: 30, y: 40, width: 20, height: 20 }, fill: { paint: solid('#7fb069') } },
  pose: { x: 30, y: 40, width: 20, height: 20 },
};

function treeOf(group: Partial<SvgKitTreeNode>): SvgKitTree {
  const nodes: Record<string, SvgKitTreeNode> = { g: { kind: 'group', pose: BOX, data: {}, ...group }, kid: KID };
  return { roots: ['g'], childrenOf: (id) => (id === 'g' ? ['kid'] : []), get: (id) => nodes[id] };
}

function throughFile(group: Partial<SvgKitTreeNode>) {
  const svg = serializeSvg(svgNodesFromKit(treeOf(group)));
  let n = 0;
  return { svg, drafts: svgNodesToKitDrafts(parseSvg(svg), () => `n${n++}`) };
}

describe('a group that paints its box', () => {
  it('is written as a marked <g> holding its box, then its content', () => {
    const [g] = svgNodesFromKit(treeOf({ data: { background: BG, border: BORDER } })) as SvgGroupNode[];
    expect(g!.groupBox).toBe(true);
    const [box, content] = g!.children as [SvgPathNode, SvgGroupNode];
    expect(boundsOfPath(box.path)).toMatchObject(BOX);
    expect(box.fill).toMatchObject({ kind: 'solid', color: '#fbf7ee' });
    expect(box.stroke).toMatchObject({ width: 2 });
    expect(content.kind).toBe('group');
    expect(content.children).toHaveLength(1);
  });

  it('reads back as one group with its background, border, and box, holding its children', () => {
    const { svg, drafts } = throughFile({ data: { background: BG, border: BORDER } });
    expect(svg).toContain('data-weasel-group-box="true"');
    expect(drafts).toHaveLength(2);
    const [group, kid] = drafts;
    expect(group).toMatchObject({ kind: 'group', pose: BOX, data: { background: { paint: { color: '#fbf7ee' } }, border: { width: 2 } } });
    expect(group!.data).not.toHaveProperty('fill');
    expect(kid).toMatchObject({ kind: 'mark', parentId: group!.id });
  });

  it('reads back as one group where its pose skews it and its border runs inside', () => {
    const pose = { ...BOX, transform: [2, 0, 0.5, 1] as [number, number, number, number] };
    const { svg, drafts } = throughFile({ pose, data: { background: BG, border: { ...BORDER, align: 'inner' } } });
    expect(svg).toContain('role="stroke-outline"');
    expect(drafts.map((d) => d.kind)).toEqual(['group', 'mark']);
    expect(drafts[0]!.data).toMatchObject({ background: { paint: { color: '#fbf7ee' } }, border: { width: 2, align: 'inner' } });
  });

  it('keeps its clip on its content, so the clip does not cut its border', () => {
    const [g] = svgNodesFromKit(treeOf({ clip: 'outline', data: { background: BG, border: BORDER } })) as SvgGroupNode[];
    expect(g!.clip).toBeUndefined();
    expect((g!.children[1] as SvgGroupNode).clip).toBeDefined();
    const { drafts } = throughFile({ clip: 'outline', data: { background: BG, border: BORDER } });
    expect(drafts[0]).toMatchObject({ kind: 'group', clip: 'outline', pose: BOX });
  });

  it('keeps the paint its children inherit apart from its box', () => {
    const { drafts } = throughFile({ data: { border: BORDER, fill: { paint: solid('#123456') } } });
    expect(drafts[0]!.data).toMatchObject({ border: { width: 2 }, fill: { paint: { color: '#123456' } } });
    expect(drafts[0]!.data).not.toHaveProperty('background');
  });

  it('is kept with no children', () => {
    const tree: SvgKitTree = { roots: ['g'], childrenOf: () => [], get: () => ({ kind: 'group', pose: BOX, data: { background: BG } }) };
    const drafts = svgNodesToKitDrafts(parseSvg(serializeSvg(svgNodesFromKit(tree))), String);
    expect(drafts).toEqual([expect.objectContaining({ kind: 'group', pose: BOX })]);
  });

  it('reads a marked <g> something has since edited as the group it now is', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><g data-weasel-group-box="true">'
      + '<rect x="0" y="0" width="10" height="10" fill="#fff"/><rect x="20" y="0" width="10" height="10"/><rect x="40" y="0" width="10" height="10"/></g></svg>';
    const drafts = svgNodesToKitDrafts(parseSvg(svg), String);
    expect(drafts.filter((d) => d.kind === 'mark')).toHaveLength(3);
    expect(drafts[0]!.data).not.toHaveProperty('background');
  });

  it('writes an unpainted group as a plain <g>', () => {
    const [g] = svgNodesFromKit(treeOf({})) as SvgGroupNode[];
    expect(g!.groupBox).toBeUndefined();
    expect(g!.children).toHaveLength(1);
  });
});

describe('a marked group box whose box no longer draws as written', () => {
  /** The painted group written, its box changed by `edit`, then through a file. */
  function editedDrafts(edit: (box: SvgPathNode) => void, keepHidden = false) {
    const [g] = svgNodesFromKit(treeOf({ data: { background: BG, border: BORDER } })) as SvgGroupNode[];
    edit(g!.children[0] as SvgPathNode);
    let n = 0;
    return svgNodesToKitDrafts(parseSvg(serializeSvg([g!]), { keepHidden }), () => `n${n++}`);
  }
  const boxDraft = (drafts: ReturnType<typeof editedDrafts>) => drafts.find((d) => JSON.stringify(d.data).includes('#fbf7ee'))!;

  it('keeps a box with an opacity of its own as a child at that opacity', () => {
    const drafts = editedDrafts((box) => { box.opacity = 0.5; });
    expect(drafts[0]!.data).not.toHaveProperty('background');
    expect(boxDraft(drafts).kind).toBe('mark');
  });

  it('keeps a hidden box hidden, painting no background', () => {
    const drafts = editedDrafts((box) => { box.hidden = true; }, true);
    expect(drafts[0]!.data).not.toHaveProperty('background');
    expect(boxDraft(drafts)).toMatchObject({ kind: 'mark', hidden: true });
  });

  it('keeps a box reshaped to something its writer would not draw', () => {
    const drafts = editedDrafts((box) => {
      box.path = { kind: 'polygon', commands: new Uint8Array([0, 1, 1, 4]), coords: new Float32Array([10, 20, 210, 20, 110, 120]), fillRule: 'nonzero' };
    });
    expect(drafts[0]!.data).not.toHaveProperty('background');
    expect(boxDraft(drafts).kind).toBe('mark');
  });

  it('reads back a turned group\'s box at its turn', () => {
    const { drafts } = throughFile({ pose: { ...BOX, rotation: Math.PI / 6 }, data: { background: BG, border: BORDER } });
    expect(drafts).toHaveLength(2);
    expect(drafts[0]).toMatchObject({ kind: 'group', pose: { x: expect.closeTo(10, 4), y: expect.closeTo(20, 4), width: expect.closeTo(200, 4), rotation: expect.closeTo(Math.PI / 6, 6) } });
  });
});

describe('a painted group moved in a file whose scene metadata states its box', () => {
  const moved = (n: SvgPathNode, x: number): SvgPathNode => ({ ...n, path: transformPath(n.path, [1, 0, 0, 1, x, 0]) });
  it.each([['its background', 20, 0], ['its content', 0, 20], ['both', 20, 20]])('keeps %s where the file draws it', (_what, bg, content) => {
    const [g] = svgNodesFromKit(treeOf({ data: { background: BG } })) as SvgGroupNode[];
    const [box, inner] = g!.children as [SvgPathNode, SvgGroupNode];
    const edited: SvgGroupNode = {
      ...g!, meta: { [SCENE_META_PREFIX]: { attrs: { box: '10 20 200 100', 'box-content': '30 40 20 20' } } },
      children: [moved(box, bg), { ...inner, children: [moved(inner.children[0] as SvgPathNode, content)] }],
    };
    const [group, kid] = svgNodesToKitDrafts(parseSvg(serializeSvg([edited], { namespaces: { [SCENE_META_PREFIX]: 'urn:weasel-js:scene' } })), String);
    expect(group).toMatchObject({ pose: { x: 10 + bg, y: 20, width: 200, height: 100 }, data: { background: { paint: { color: '#fbf7ee' } } } });
    expect(kid!.pose).toMatchObject({ x: 30 + content, y: 40 });
  });
});

describe('a painted group whose border has per-vertex widths', () => {
  it.each([Infinity, 3])('keeps them and a join threshold of %s', (varyingWidthJoinThreshold) => {
    const { drafts } = throughFile({ data: { border: { ...BORDER, vertexWidths: [2, 6, 2, 6], varyingWidthJoinThreshold } } });
    expect(drafts[0]!.data).toMatchObject({ border: { vertexWidths: [2, 6, 2, 6], varyingWidthJoinThreshold } });
  });
});
