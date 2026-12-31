import { describe, expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import type { Stroke } from '@weasel-js/paint';
import { documentSvgNodes } from '../export/documentSvgNodes';
import { svgNodesFromKit, type SvgKitTree, type SvgKitTreeNode } from '../export/fromKit';
import { parseSvg } from '../read/parse';
import { SCENE_META_NAMESPACES } from '../meta/sceneMeta';
import { serializeSvg } from './serialize';
import { svgNodesToKitDrafts } from '../unpack/unpack';
import type { SvgNode, SvgStroke, SvgTextNode } from '../types';

const write = (nodes: SvgNode[]) => {
  const warnings: string[] = [];
  return { svg: serializeSvg(nodes, { viewBox: { x: 0, y: 0, width: 100, height: 100 }, onWarn: (m) => warnings.push(m) }), warnings };
};
const RED = { kind: 'solid' as const, color: '#ff0000' };
const text = (extra: Partial<SvgTextNode>): SvgTextNode => ({ kind: 'text', x: 0, y: 0, width: 50, height: 20, text: 'Hi', ...extra });

const VARIED = 'a text stroke with per-vertex widths or a trim is written uniform and whole; viewers other than weasel draw it so, and weasel reads them back';

describe('a text stroke SVG cannot vary or trim', () => {
  const stroke: Stroke = { paint: RED, width: 2, vertexWidths: [1, { left: 2, right: 3 }], varyingWidthJoinThreshold: 2, trim: { start: 0.25, end: 1 } };

  it('is read back as it was, on the text and on a run, and is reported once', () => {
    const { svg, warnings } = write([text({ stroke }), text({ runs: [{ text: 'H', stroke }, { text: 'i' }] })]);
    expect(warnings).toEqual([VARIED]);
    const [whole, run] = parseSvg(svg).nodes as SvgTextNode[];
    expect(whole!.stroke).toMatchObject(stroke);
    expect(run!.runs![0]!.stroke).toMatchObject(stroke);
  });

  it('keeps them beside an alignment, whose copies draw without them', () => {
    const { svg } = write([text({ stroke: { ...stroke, align: 'inner' } })]);
    expect((parseSvg(svg).nodes[0] as SvgTextNode).stroke).toMatchObject({ ...stroke, align: 'inner' });
  });
});

describe('a group\'s stroke SVG cannot hold', () => {
  it('is reported, and its other parts written', () => {
    const stroke: SvgStroke = { paint: RED, width: 2, nib: { angle: 1, ratio: 0.5 } };
    const { svg, warnings } = write([{ kind: 'group', stroke, children: [] }]);
    expect(svg).toContain('stroke-width="2"');
    expect(warnings).toEqual(['a group\'s stroke is written without its per-vertex widths, nib, or trim; what takes the stroke from it states its own']);
  });
});

describe('what only an editor shows', () => {
  it('is reported of a text\'s caret and selection colors, once for all three', () => {
    expect(write([text({ style: { caretColor: 'red', selectionColor: 'red', selectionBackground: 'blue' } })]).warnings)
      .toEqual(['the colors of a text\'s caret and selection are not written; they show only while it is edited']);
  });
});

describe('vertex colors, wherever a stroke has them', () => {
  const colored: Stroke = { paint: RED, width: 1, vertexColors: [1, 0, 0, 1] };
  const tree = (nodes: Record<string, SvgKitTreeNode & { children?: string[] }>): SvgKitTree => ({
    roots: ['a'], get: (id) => nodes[id], childrenOf: (id) => nodes[id]?.children ?? [],
  });
  const pose = { x: 0, y: 0, width: 50, height: 20 };
  const said = (node: SvgKitTreeNode & { children?: string[] }) => {
    const out: string[] = [];
    const nodes = svgNodesFromKit(tree({ a: node }), { onWarn: (m) => out.push(m) });
    serializeSvg(nodes, { onWarn: (m) => out.push(m) });
    return [...new Set(out)].filter((m) => m.startsWith('per-anchor vertex colors'));
  };

  it('are reported of a text, a run of one, a group and its border', () => {
    expect(said({ kind: 'mark', pose, data: { text: 'Hi', stroke: colored } })).toHaveLength(1);
    expect(said({ kind: 'mark', pose, data: { text: 'Hi', runs: [{ text: 'Hi', stroke: colored }] } })).toHaveLength(1);
    expect(said({ kind: 'group', pose, data: { stroke: colored } })).toHaveLength(1);
    expect(said({ kind: 'group', pose, data: { border: colored } })).toHaveLength(1);
  });
});

describe('the smallest size a resize leaves a node', () => {
  const minSize = { width: 7, height: 8 };
  it.each([['mark', { shape: 'rect', fill: { paint: RED } }], ['mark', { image: { src: 'a.png' } }], ['mark', { text: 'Hi' }], ['group', {}]] as const)('reopens on a %s of %o', (kind, data) => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.untracked(() => {
      scene.add({ id: 'n', kind, layer: 'main', pose: { x: 0, y: 0, width: 40, height: 20 }, data: { ...data, minSize } } as never);
      if (kind === 'group') scene.add({ id: 'c', kind: 'mark', layer: 'main', parent: 'n', pose: { x: 0, y: 0, width: 9, height: 9 }, data: { shape: 'rect', fill: { paint: RED } } } as never);
    });
    const svg = serializeSvg(documentSvgNodes(scene as never), { namespaces: { ...SCENE_META_NAMESPACES } });
    let id = 0;
    expect((svgNodesToKitDrafts(parseSvg(svg).nodes, (() => `d${id++}`) as never)[0]!.data as { minSize?: unknown }).minSize).toEqual(minSize);
  });
});

describe('a draft', () => {
  it('keeps a text\'s fit', () => {
    const [draft] = svgNodesToKitDrafts([text({ fit: 'shrink' })], (() => 'a') as never);
    expect((draft!.data as { fit?: string }).fit).toBe('shrink');
  });
});
