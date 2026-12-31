import { describe, it, expect } from 'vitest';
import { parseColor, solid, type Paint, type Stroke } from '@weasel-js/paint';
import { createScene, shapePathOf } from '@weasel-js/core';
import {
  boundsOfPath as boundsOf, pathFromD, pathThroughPoseFrame, type Path, type PolygonPath,
} from '@weasel-js/geom';
import { getMarker, registerMarker } from '@weasel-js/stroke';
import {
  svgImageFromKit, svgLeafFromKit, svgNodesFromKit, svgPaintFromKit, svgStrokeFromKit, type SvgKitTree, type SvgKitTreeNode,
} from './fromKit';
import { strokeDataFromSvg, svgNodesToKitDrafts } from '../unpack/unpack';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgGroupNode, SvgPathNode, SvgTextNode } from '../types';

const BOX = { x: 10, y: 20, width: 100, height: 50 };
const rect: Path = { kind: 'rect', x: 10, y: 20, width: 100, height: 50 };
const linear: Paint = {
  kind: 'linear-gradient', units: 'bounds',
  from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
  stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }],
};

describe('svgPaintFromKit', () => {
  it('writes null as none and a solid as a color carrying its opacity', () => {
    expect(svgPaintFromKit(null, BOX)).toEqual({ kind: 'none' });
    expect(svgPaintFromKit({ ...solid('#123456'), opacity: 0.5 }, BOX))
      .toEqual({ kind: 'solid', color: '#123456', opacity: 0.5 });
  });

  it('resolves a box-relative gradient into the box it is painted in', () => {
    const p = svgPaintFromKit(linear, BOX);
    if (p.kind !== 'gradient') throw new Error('expected gradient');
    expect(p.paint).toMatchObject({ from: { x: 10, y: 20 }, to: { x: 110, y: 20 } });
  });
});

describe('svgStrokeFromKit', () => {
  it('carries every structural field, and a marker with its size', () => {
    const stroke: Stroke = {
      paint: { ...solid('#000000'), opacity: 0.25 }, width: 3, cap: 'round', join: 'bevel',
      dash: [4, 2], miterLimit: 6, align: 'inner',
      markerStart: 'dot', markerEnd: { key: 'arrow', size: 2 },
    };
    expect(svgStrokeFromKit(stroke, BOX)).toEqual({
      paint: { kind: 'solid', color: '#000000', opacity: 0.25 }, width: 3, opacity: 0.25,
      cap: 'round', join: 'bevel', dash: [4, 2], miterLimit: 6, align: 'inner',
      markerStart: 'dot', markerEnd: { key: 'arrow', size: 2 },
    });
  });

  it('writes a stroke with no paint and a marker as stroke="none" with the marker, and reads it back', () => {
    const headed: Stroke = { width: 2, markerEnd: 'arrow' };
    const svg = svgStrokeFromKit(headed, BOX);
    expect(svg).toEqual({ paint: { kind: 'none' }, width: 2, markerEnd: 'arrow' });
    expect(strokeDataFromSvg(svg, BOX)).toEqual(headed);
    expect(svgStrokeFromKit({ width: 2 }, BOX)).toBeUndefined();
  });

  it('round-trips a marker size through export and import', () => {
    const line: Path = {
      kind: 'polygon', commands: new Uint8Array([0, 1]), coords: new Float32Array([0, 0, 50, 0]), fillRule: 'nonzero',
    };
    const stroke: Stroke = {
      paint: solid('#000000'), width: 2,
      markerStart: { key: 'arrow', size: { px: 12 } }, markerMid: 'arrow', markerEnd: { key: 'arrow', size: 3 },
    };
    const box = { x: 0, y: 0, width: 50, height: 0 };
    const out = serializeSvg([{ kind: 'path', path: line, fill: { kind: 'none' }, stroke: svgStrokeFromKit(stroke, box)! }]);
    const parsed = parseSvg(out);
    expect(parsed.warnings).toEqual([]);
    const back = strokeDataFromSvg((parsed.nodes[0] as SvgPathNode).stroke, box)!;
    expect(back.markerStart).toEqual({ key: 'arrow', size: { px: 12 } });
    expect(back.markerMid).toBe('arrow');
    expect(back.markerEnd).toEqual({ key: 'arrow', size: 3 });
  });

  it('keeps a sized reference to a marker the importing session never registered', () => {
    const tick = pathFromD('M0 0 L-2 1 L-2 -1 Z') as PolygonPath;
    const dispose = registerMarker({
      id: 'app:tick', fill: 'line',
      path: ({ size }) => ({ ...tick, coords: tick.coords.map((v) => v * size) }),
    });
    const line: Path = {
      kind: 'polygon', commands: new Uint8Array([0, 1]), coords: new Float32Array([0, 0, 50, 0]), fillRule: 'nonzero',
    };
    const stroke: Stroke = {
      paint: solid('#000000'), width: 2,
      markerStart: { key: 'app:tick', size: { px: 12 } }, markerEnd: { key: 'app:tick', size: 3 },
    };
    const box = { x: 0, y: 0, width: 50, height: 0 };
    const out = serializeSvg([{ kind: 'path', path: line, fill: { kind: 'none' }, stroke: svgStrokeFromKit(stroke, box)! }]);
    dispose();
    expect(getMarker('app:tick')).toBeUndefined();

    const parsed = parseSvg(out);
    expect(parsed.warnings).toEqual([]);
    const back = strokeDataFromSvg((parsed.nodes[0] as SvgPathNode).stroke, box)!;
    expect(back.markerStart).toMatchObject({ key: 'app:tick', size: { px: 12 } });
    expect(back.markerEnd).toMatchObject({ key: 'app:tick', size: 3 });
    expect(parsed.markers?.map((m) => m.id)).toEqual(['app:tick']);
    const unit = parsed.markers![0].path({ size: 1, stroke: {} }) as PolygonPath;
    expect(Array.from(unit.coords)).toEqual(Array.from(tick.coords).map((v) => expect.closeTo(v, 4)));
  });

  // Without its inset a filled head re-imports with the line running under it.
  it("keeps an unregistered marker's inset through a round trip", () => {
    const tick = pathFromD('M0 0 L-2 1 L-2 -1 Z') as PolygonPath;
    const dispose = registerMarker({
      id: 'app:inset-tick', fill: 'line', inset: 2,
      path: ({ size }) => ({ ...tick, coords: tick.coords.map((v) => v * size) }),
    });
    const line: Path = {
      kind: 'polygon', commands: new Uint8Array([0, 1]), coords: new Float32Array([0, 0, 50, 0]), fillRule: 'nonzero',
    };
    const stroke: Stroke = {
      paint: solid('#000000'), width: 2,
      markerStart: 'app:inset-tick', markerEnd: { key: 'app:inset-tick', size: 3 },
    };
    const box = { x: 0, y: 0, width: 50, height: 0 };
    const out = serializeSvg([{ kind: 'path', path: line, fill: { kind: 'none' }, stroke: svgStrokeFromKit(stroke, box)! }]);
    dispose();

    const parsed = parseSvg(out);
    expect(parsed.warnings).toEqual([]);
    expect(parsed.markers?.map((m) => m.inset)).toEqual([2, 2]);
  });

  it('writes no stroke for one with no paint or no width', () => {
    expect(svgStrokeFromKit(undefined, BOX)).toBeUndefined();
    expect(svgStrokeFromKit(null, BOX)).toBeUndefined();
    expect(svgStrokeFromKit({ width: 2 }, BOX)).toBeUndefined();
    expect(svgStrokeFromKit({ paint: solid('#000'), width: 0 }, BOX)).toBeUndefined();
  });

  it('defaults an unset width to 1', () => {
    expect(svgStrokeFromKit({ paint: solid('#000') }, BOX)?.width).toBe(1);
  });
});

describe('svgLeafFromKit', () => {
  it('draws an absent path fill the way kit:path does', () => {
    const bare = svgLeafFromKit({ path: rect }, BOX) as SvgPathNode;
    expect(bare.fill).toEqual({ kind: 'none' });
    const stroked = svgLeafFromKit({ path: rect, stroke: { paint: solid('#000'), width: 1 } }, BOX) as SvgPathNode;
    expect(stroked.fill).toEqual({ kind: 'none' });
  });

  it('bakes the pose into the path and carries rotation', () => {
    const node = svgLeafFromKit(
      { path: rect, fill: { paint: solid('#ff0000') } },
      { x: 0, y: 0, width: 20, height: 10, rotation: 0.5 },
    ) as SvgPathNode;
    expect(node.path).toEqual({ kind: 'rect', x: 0, y: 0, width: 20, height: 10 });
    expect(node.rotation).toBe(0.5);
  });

  it('writes a text leaf with its paint in the pose frame', () => {
    const node = svgLeafFromKit({
      text: 'hi', style: { fontSize: 20 }, verticalAlign: 'center',
      fill: { paint: linear }, runs: [{ text: 'hi', fill: { paint: linear } }],
    }, BOX) as SvgTextNode;
    expect(node).toMatchObject({
      kind: 'text', text: 'hi', style: { fontSize: 20 }, verticalAlign: 'center', ...BOX,
    });
    expect(node.fill).toMatchObject({ paint: { from: { x: 10, y: 20 }, units: 'local' } });
    expect(node.runs?.[0].fill).toMatchObject({ paint: { from: { x: 10, y: 20 }, units: 'local' } });
  });

  it('writes a text leaf with no fill, or one with no paint, as fill="none"', () => {
    expect((svgLeafFromKit({ text: 'hi' }, BOX) as SvgTextNode).fill).toBeNull();
    expect((svgLeafFromKit({ text: 'hi', fill: {} }, BOX) as SvgTextNode).fill).toBeNull();
  });

  it('writes a text leaf with a background as its box under its text, inset by its padding', () => {
    const node = svgLeafFromKit({ text: 'hi', background: { paint: solid('#ffee00') }, padding: 5 }, BOX) as SvgGroupNode;
    expect(node.kind).toBe('group');
    const [box, text] = node.children as [SvgPathNode, SvgTextNode];
    expect(box).toMatchObject({ kind: 'path', path: rect, fill: { kind: 'solid', color: '#ffee00' } });
    expect(text).toMatchObject({ kind: 'text', text: 'hi', x: 15, y: 25, width: 90, height: 40 });
  });

  it('spans a box-relative paint on padded text across the inset box, and one on its background across the whole', () => {
    const node = svgLeafFromKit({ text: 'hi', fill: { paint: linear }, background: { paint: linear }, padding: 5 }, BOX) as SvgGroupNode;
    const [box, text] = node.children as [SvgPathNode, SvgTextNode];
    expect(text.fill?.paint).toMatchObject({ from: { x: 15, y: 25 }, to: { x: 105, y: 25 } });
    expect(box.fill).toMatchObject({ paint: { from: { x: 10, y: 20 }, to: { x: 110, y: 20 } } });
  });

  it('writes a text leaf that clips as a text frame clipped to its box, its box unpainted', () => {
    const node = svgLeafFromKit({ text: 'hi', overflow: 'clip' }, BOX) as SvgGroupNode;
    expect(node).toMatchObject({ kind: 'group', textFrame: true, clip: rect });
    expect(node.children.map((c) => c.kind)).toEqual(['path', 'text']);
    expect((node.children[0] as SvgPathNode).fill).toEqual({ kind: 'none' });
  });

  it('clips a clipped text leaf\'s background with it', () => {
    const node = svgLeafFromKit({ text: 'hi', overflow: 'clip', background: { paint: solid('#ffee00') } }, BOX) as SvgGroupNode;
    expect(node.clip).toEqual(rect);
    expect(node.children.map((c) => c.kind)).toEqual(['path', 'text']);
  });

  it('turns a clipped text leaf\'s clip with its box', () => {
    const node = svgLeafFromKit({ text: 'hi', overflow: 'clip' }, { ...BOX, rotation: Math.PI / 2 }) as SvgGroupNode;
    // A quarter turn about (60, 45): the box is drawn 50 wide and 100 tall.
    expect(boundsOf(node.clip!)).toMatchObject({ x: expect.closeTo(35), y: expect.closeTo(-5), width: expect.closeTo(50), height: expect.closeTo(100) });
  });

  it('reads a clipped text leaf back as a clipped text frame', () => {
    const svg = serializeSvg([svgLeafFromKit({ text: 'hi', overflow: 'clip' }, BOX)!]);
    const [g] = parseSvg(svg).nodes as SvgGroupNode[];
    expect(g).toMatchObject({ kind: 'group', textFrame: true });
    expect(boundsOf(g.clip!)).toMatchObject(BOX);
    expect(g.children.map((c) => c.kind)).toEqual(['path', 'text']);
  });

  it("writes a text leaf's edge over its box and its shadow under it, outside the clip", () => {
    const node = svgLeafFromKit({
      text: 'hi', overflow: 'clip', background: { paint: solid('#ffee00') },
      edge: { width: 2, shade: 0.5 }, shadow: { x: 0, y: 3, blur: 6, alpha: 0.2 },
    }, BOX) as SvgGroupNode;
    const [shadow, framed] = node.children as [SvgGroupNode, SvgGroupNode];
    expect(node.clip).toBeUndefined();
    expect(shadow.kind).toBe('group');
    expect(shadow.children.length).toBeGreaterThan(1);
    // Layers of opaque coverage, stacking in even steps to whole inside, faded as one.
    expect(shadow.opacity).toBe(0.2);
    const layers = shadow.children as SvgGroupNode[];
    const fill = (layers[0]!.children[0] as SvgPathNode).fill as { kind: 'solid'; color: string; opacity?: number };
    expect(parseColor(fill.color)[3] * (fill.opacity ?? 1)).toBe(1);
    let left = 1;
    layers.forEach((l, k) => {
      left *= 1 - (l.opacity ?? 1);
      expect(1 - left).toBeCloseTo((k + 1) / layers.length, 10);
    });
    expect(framed.clip).toEqual(rect);
    expect(framed.children.map((c) => c.kind)).toEqual(['path', 'path', 'text']);
    const edge = framed.children[1] as SvgPathNode;
    expect(edge.fill).toEqual({ kind: 'none' });
    expect(edge.stroke).toMatchObject({ width: 2 });
  });

  it('writes an image leaf, and null for data no built-in painter draws', () => {
    expect(svgLeafFromKit({ image: { src: 'a.png' } }, BOX)).toMatchObject({ kind: 'image', href: 'a.png' });
    expect(svgLeafFromKit({}, BOX)).toBeNull();
  });

  it.each([
    { shape: 'rect' }, { shape: 'ellipse' }, { shape: 'polygon', sides: 5 }, { shape: 'star', points: 7 },
  ])('writes a $shape shape as the outline its painter draws in the box', (data) => {
    const fill = { paint: solid('#336699') };
    const node = svgLeafFromKit({ ...data, fill }, BOX) as SvgPathNode;
    expect(node.kind).toBe('path');
    expect(node.path).toEqual(shapePathOf(data, BOX));
    expect(node.fill).toEqual(svgPaintFromKit(fill.paint, BOX));
  });

  it('turns a shape with its pose, and leaves out a shape kind no painter draws', () => {
    expect(svgLeafFromKit({ shape: 'ellipse' }, { ...BOX, rotation: 0.5 })).toMatchObject({ kind: 'path', rotation: 0.5 });
    expect(svgLeafFromKit({ shape: 'blob' }, BOX)).toBeNull();
  });

  it.each([
    ['polygon', { shape: 'polygon', sides: 3 }], ['star', { shape: 'star', points: 5 }],
  ])('turns a %s whose outline is off its box\'s center about the box\'s center', (_name, data) => {
    const pose = { ...BOX, rotation: Math.PI / 2 };
    const node = svgLeafFromKit({ ...data, fill: { paint: linear } }, pose) as SvgPathNode;
    expect(node.rotation).toBeUndefined();
    expect(boundsOf(node.path)).toEqual(boundsOf(pathThroughPoseFrame(shapePathOf(data, pose)!, pose)));
    // The gradient runs down the turned box: from (85, -5) to (85, 95).
    expect(node.fill).toMatchObject({ paint: { from: { x: expect.closeTo(85), y: expect.closeTo(-5) }, to: { x: expect.closeTo(85), y: expect.closeTo(95) } } });
  });

  it('writes data with a paint and no shape as its box, as the canvas draws it', () => {
    expect(svgLeafFromKit({ fill: { paint: solid('#ff0000') } }, BOX)).toMatchObject({ kind: 'path', path: rect, fill: { kind: 'solid', color: '#ff0000' } });
    expect(svgLeafFromKit({ shape: 'blob', stroke: { paint: solid('#ff0000'), width: 2 } }, BOX)).toMatchObject({ path: rect, stroke: { width: 2 } });
  });

  it('leaves the turn of a centered outline on its element', () => {
    expect(svgLeafFromKit({ shape: 'polygon', sides: 6 }, { ...BOX, rotation: 1 })).toMatchObject({ rotation: 1 });
  });

  it('writes a path over an image in the same data, as the path painter claims the node first', () => {
    const path = { kind: 'rect', ...BOX } as const;
    expect(svgLeafFromKit({ path, image: { src: 'a.png' } }, BOX)).toMatchObject({ kind: 'path' });
  });
});

describe('svgNodesFromKit', () => {
  const tree: SvgKitTree<string> = {
    roots: ['g', 'c'],
    childrenOf: (id) => (id === 'g' ? ['a', 'b'] : []),
    get: (id) => {
      if (id === 'g') return { kind: 'group', data: {}, pose: BOX };
      const x = id === 'a' ? 0 : id === 'b' ? 20 : 40;
      return { kind: 'mark', data: { path: { kind: 'rect', x, y: 0, width: 10, height: 10 } }, pose: { x, y: 0, width: 10, height: 10 } };
    },
  };

  it('writes containers as groups and leaves in z-order', () => {
    const nodes = svgNodesFromKit(tree);
    expect(nodes.map((n) => n.kind)).toEqual(['group', 'path']);
    expect((nodes[0] as SvgGroupNode).children).toHaveLength(2);
  });

  it('walks only the roots it is given, and skips what include rejects', () => {
    expect(svgNodesFromKit(tree, { roots: ['c'] })).toHaveLength(1);
    const g = svgNodesFromKit(tree, { include: (id) => id !== 'a' })[0] as SvgGroupNode;
    expect(g.children).toHaveLength(1);
  });

  it('carries a join threshold through a round trip and says it leaves out vertex colors', () => {
    const warnings: string[] = [];
    const stroke: Stroke = { paint: solid('#000000'), width: 2, vertexWidths: [2, 5], varyingWidthJoinThreshold: 3, vertexColors: [0, 0, 0, 1, 1, 0, 0, 1] };
    const one: SvgKitTree<string> = {
      roots: ['m'], childrenOf: () => [],
      get: () => ({ kind: 'mark', data: { path: pathFromD('M0 0L10 0'), fill: null, stroke }, pose: { x: 0, y: 0, width: 10, height: 10 } }),
    };
    const nodes = svgNodesFromKit(one, { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(['per-anchor vertex colors are not written; the path takes its fill and stroke paint']);
    const back = parseSvg(serializeSvg(nodes)).nodes[0] as SvgPathNode;
    expect(strokeDataFromSvg(back.stroke, { x: 0, y: 0, width: 10, height: 10 })?.varyingWidthJoinThreshold).toBe(3);
  });

  it('gives a root below the top the paint its ancestors hand it, as the canvas does', () => {
    const rectData = { path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 } } as const;
    const nested: SvgKitTree<string> = {
      roots: ['g'],
      childrenOf: (id) => (id === 'g' ? ['h'] : id === 'h' ? ['m'] : []),
      get: (id) => {
        if (id === 'g') return { kind: 'group', data: { fill: { paint: solid('#ff0000') } }, pose: BOX };
        if (id === 'h') return { kind: 'group', parent: 'g', data: { fill: 'inherit' }, pose: BOX };
        return { kind: 'mark', parent: 'h', data: { ...rectData, fill: 'inherit' }, pose: { x: 0, y: 0, width: 10, height: 10 } };
      },
    } as SvgKitTree<string>;
    const [m] = svgNodesFromKit(nested, { roots: ['m'] }) as SvgPathNode[];
    expect(m.fill).toMatchObject({ kind: 'solid', color: '#ff0000' });
  });

  it('writes an inherited paint on a node at the top of a walk, since no group written above it carries it', () => {
    const nested: SvgKitTree<string> = {
      roots: ['g'],
      childrenOf: (id) => (id === 'g' ? ['h'] : id === 'h' ? ['m'] : []),
      get: (id) => {
        if (id === 'g') return { kind: 'group', data: { fill: { paint: solid('#ff0000') } }, pose: BOX };
        if (id === 'h') return { kind: 'group', parent: 'g', data: { fill: 'inherit' }, pose: BOX };
        return { kind: 'mark', parent: 'h', data: { path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: 'inherit' }, pose: { x: 0, y: 0, width: 10, height: 10 } };
      },
    } as SvgKitTree<string>;
    const leafBack = parseSvg(serializeSvg(svgNodesFromKit(nested, { roots: ['m'] }))).nodes[0] as SvgPathNode;
    expect(leafBack.fill).toMatchObject({ kind: 'solid', color: '#ff0000' });
    const groupBack = parseSvg(serializeSvg(svgNodesFromKit(nested, { roots: ['h'] }))).nodes[0] as SvgGroupNode;
    expect((groupBack.children[0] as SvgPathNode).fill).toMatchObject({ kind: 'solid', color: '#ff0000' });
  });

  it('writes a hidden node, leaf or group, with display="none" so it reads back hidden', () => {
    const hiding: SvgKitTree<string> = {
      ...tree,
      get: (id) => {
        const node = tree.get(id)!;
        return id === 'g' || id === 'c' ? { ...node, hidden: true } : node;
      },
    };
    const nodes = svgNodesFromKit(hiding, { leaf: (_id, node) => svgLeafFromKit(node.data as never, node.pose) });
    expect(nodes.map((n) => n.hidden)).toEqual([true, true]);
    expect((nodes[0] as SvgGroupNode).children.map((n) => n.hidden)).toEqual([undefined, undefined]);
    const back = parseSvg(serializeSvg(nodes), { keepHidden: true }).nodes;
    expect(back.map((n) => n.hidden)).toEqual([true, true]);
  });

  it('lets a leaf hook replace the lowering and a group hook decorate it', () => {
    const nodes = svgNodesFromKit(tree, {
      leaf: (id, node) => (id === 'c' ? null : svgLeafFromKit(node.data as never, node.pose)),
      group: (id, g) => ({ ...g, meta: { x: { attrs: { id } } } }),
    });
    expect(nodes).toHaveLength(1);
    expect((nodes[0] as SvgGroupNode).meta).toEqual({ x: { attrs: { id: 'g' } } });
  });

  it('round-trips a document through a scene back to the same SVG nodes', () => {
    const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 320">
      <rect x="30" y="40" width="140" height="90" fill="#7fb069" fill-opacity="0.5"/>
      <g><circle cx="290" cy="90" r="55" fill="#d4a574" stroke="#1a130d" stroke-width="4"/>
      <ellipse cx="300" cy="240" rx="80" ry="40" fill="none" stroke="#7ab8d4"
        stroke-width="6" stroke-dasharray="14 8" stroke-linecap="round"/></g>
    </svg>`;
    const parsed = parseSvg(source);
    let n = 0;
    const drafts = svgNodesToKitDrafts(parsed, () => `n${n++}`);
    const scene = createScene<Record<string, unknown>, 'default'>({ systemLayers: [{ id: 'default' }] });
    scene.loadState({
      version: 2,
      systemLayers: [{ id: 'default' }],
      nodes: drafts.map((d) => ({
        id: d.id, kind: d.kind, layer: 'default', pose: d.pose,
        data: d.kind === 'mark' ? d.data : {},
        ...(d.parentId ? { parent: d.parentId } : {}),
      })),
    } as never);
    const back = parseSvg(serializeSvg(svgNodesFromKit(scene))).nodes;
    expect(back).toEqual(parsed.nodes);
  });
});

describe('svgImageFromKit', () => {
  it('writes a kit:image leaf back as the SvgImageNode it was read from', () => {
    const original = parseSvg(serializeSvg([{
      kind: 'image', href: 'a.png', x: 5, y: 6, width: 40, height: 30,
      source: { x: 0.25, y: 0.5, width: 0.5, height: 0.25 }, flipX: true,
      opacity: 0.5, rotation: Math.PI / 4,
    }])).nodes;
    const [d] = svgNodesToKitDrafts(original, () => 'i');
    if (d.kind !== 'mark') throw new Error('expected leaf');
    const back = svgImageFromKit(
      d.data.image as Parameters<typeof svgImageFromKit>[0], d.pose,
    );
    expect(back).toEqual(original[0]);
    expect(parseSvg(serializeSvg([back])).nodes).toEqual(original);
  });

  it('carries the pose transform of an image and of a text back onto the node', () => {
    const original = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg">'
      + '<image transform="skewX(45)" width="20" height="10" href="a.png"/>'
      + '<text transform="scale(4 1)" fill="#000" x="0" y="10" font-size="10" data-weasel-width="40" data-weasel-height="12">Hi</text></svg>',
    ).nodes;
    const [image, text] = svgNodesToKitDrafts(original, () => 'i');
    if (image.kind !== 'mark' || text.kind !== 'mark') throw new Error('expected leaves');
    expect(svgLeafFromKit(image.data, image.pose)).toEqual(original[0]);
    expect(svgLeafFromKit(text.data, text.pose)).toEqual(original[1]);
  });

  it('bakes the pose transform of a path leaf into its geometry, paint, and stroke width', () => {
    const node = svgLeafFromKit(
      { path: rect, fill: { paint: linear }, stroke: { paint: solid('#000'), width: 2 } },
      { ...BOX, rotation: Math.PI / 2, transform: [4, 0, 0, 1] },
    ) as SvgPathNode;
    expect(node.rotation).toBeUndefined();
    // Stretched to 400 wide about the center (60, 45), then turned a quarter.
    const b = boundsOf(node.path);
    expect(b.x).toBeCloseTo(35);
    expect(b.y).toBeCloseTo(-155);
    expect(b.width).toBeCloseTo(50);
    expect(b.height).toBeCloseTo(400);
    const paint = (node.fill as { paint: { from: { x: number; y: number }; to: { x: number; y: number } } }).paint;
    expect(paint.from.x).toBeCloseTo(85);
    expect(paint.from.y).toBeCloseTo(-155);
    expect(paint.to.y).toBeCloseTo(245);
    expect(node.stroke?.width).toBeCloseTo(4);
  });

  it('writes a plain image without source, flips, opacity or rotation', () => {
    expect(svgImageFromKit({ src: 'a.png' }, { x: 1, y: 2, width: 3, height: 4 })).toEqual({
      kind: 'image', href: 'a.png', x: 1, y: 2, width: 3, height: 4,
    });
  });
});

describe('svgNodesFromKit with a composition that reads itself', () => {
  it('calls compose on its composition', () => {
    class Offset {
      constructor(readonly by: number) {}
      compose(parent: { x: number; y: number }, child: { x: number; y: number; width: number; height: number }) {
        return { ...child, x: parent.x + child.x + this.by, y: parent.y + child.y };
      }
    }
    const rect = { path: { kind: 'rect' as const, x: 0, y: 0, width: 1, height: 1 }, fill: { paint: { color: '#000000' } } };
    const nodes: Record<string, SvgKitTreeNode> = {
      p: { kind: 'mark', pose: { x: 10, y: 0, width: 1, height: 1 }, data: rect },
      c: { kind: 'mark', pose: { x: 5, y: 0, width: 1, height: 1 }, data: rect },
    };
    const tree: SvgKitTree = {
      roots: ['p'], childrenOf: (id) => (id === 'p' ? ['c'] : []), get: (id) => nodes[id], composition: new Offset(100) as never,
    };
    const [g] = svgNodesFromKit(tree) as SvgGroupNode[];
    const child = g!.children.at(-1) as SvgPathNode;
    expect(boundsOf(child.path).x).toBe(115);
  });
});

describe('svgNodesFromKit with a leaf callback under an inherited paint', () => {
  const nodes: Record<string, SvgKitTreeNode> = {
    g: { kind: 'group', pose: { x: 0, y: 0, width: 10, height: 10 }, data: { fill: { paint: { color: '#ff0000' } } } },
    c: { kind: 'mark', pose: { x: 0, y: 0, width: 10, height: 10 }, data: { path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: 'inherit' } },
  };
  const tree: SvgKitTree = { roots: ['g'], childrenOf: (id) => (id === 'g' ? ['c'] : []), get: (id) => nodes[id] };
  const rect = { kind: 'rect' as const, x: 0, y: 0, width: 10, height: 10 };

  it('keeps a paint of the callback\'s own', () => {
    const [g] = svgNodesFromKit(tree, { leaf: () => ({ kind: 'path', path: rect, fill: { kind: 'solid', color: '#0000ff' } }) }) as SvgGroupNode[];
    const child = g!.children[0] as SvgPathNode;
    expect(child.inherits?.fill).toBeUndefined();
    expect(serializeSvg([g!])).toContain('#0000ff');
  });

  it('still leaves the inherited paint it writes to the group', () => {
    const [g] = svgNodesFromKit(tree, { leaf: (_id, _n, up) => ({ kind: 'path', path: rect, fill: { kind: 'solid', color: (up.fill!.paint as { color: string }).color } }) }) as SvgGroupNode[];
    expect((g!.children[0] as SvgPathNode).inherits?.fill).toBe(true);
  });
});
