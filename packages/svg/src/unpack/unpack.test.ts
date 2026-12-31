import { describe, it, expect, vi } from 'vitest';
import type { SvgNode } from '../types';
import { svgNodesToKitDrafts } from './unpack';
import { unpackSvgFiles } from './unpackFiles';
import { parseSvg } from '../read/parse';
import { RIGID_POSE_COMPOSITION, type IngestCtx } from '@weasel-js/core';
import { getMarker } from '@weasel-js/stroke';
import { INHERIT } from '@weasel-js/paint';
import type { Op } from '@weasel-js/history';
import { INITIAL_TEXT_FILL } from '../paint/readPaint';

const rectNode = (x: number, y: number, w: number, h: number, extra: Record<string, unknown> = {}): SvgNode => ({
  kind: 'path',
  path: { kind: 'rect', x, y, width: w, height: h },
  fill: { kind: 'solid', color: '#ff0000' },
  ...extra,
} as SvgNode);

function seq(): () => string {
  let n = 0;
  return () => `d${++n}`;
}

type InsertedNode = {
  id: string; kind: string; layer: string;
  pose: { x: number; y: number; width: number; height: number; rotation?: number };
  data: Record<string, unknown>; parent: string | null;
};

function ctx(overrides: Partial<IngestCtx> = {}) {
  let minted = 0;
  const batches: { ops: InsertedNode[]; label?: string }[] = [];
  const c = {
    point: null,
    viewportWorldRect: () => ({ x: 0, y: 0, width: 800, height: 600 }),
    insert: { commit: vi.fn() },
    applyOps: (ops: Op[], label?: string) => {
      batches.push({
        ops: ops.map((op) => (op.args as { node: InsertedNode }).node),
        label,
      });
    },
    scene: { layers: [{ id: 'main' }], mintId: () => `svg-${minted++}`, composition: RIGID_POSE_COMPOSITION, registry: {} } as never,
    selection: {} as never,
    deps: {},
    ...overrides,
  } as unknown as IngestCtx;
  return { c, batches };
}

describe('svgNodesToKitDrafts', () => {
  it('maps a path node to a leaf draft with kit-native {path, fill} data', () => {
    const drafts = svgNodesToKitDrafts([rectNode(10, 20, 30, 40)], seq());
    expect(drafts).toHaveLength(1);
    const d = drafts[0];
    expect(d.kind).toBe('mark');
    if (d.kind !== 'mark') return;
    expect(d.parentId).toBeNull();
    expect(d.pose).toEqual({ x: 10, y: 20, width: 30, height: 40 });
    expect(d.data.path).toEqual({ kind: 'rect', x: 10, y: 20, width: 30, height: 40 });
    expect(d.data.fill).toEqual({ paint: { color: '#ff0000' } });
    expect(d.data.stroke).toBeUndefined();
  });

  it("maps SVG's fill=none to an explicit null fill, and a stroke to a Stroke", () => {
    const drafts = svgNodesToKitDrafts([rectNode(0, 0, 10, 10, {
      fill: { kind: 'none' },
      stroke: { paint: { kind: 'solid', color: '#00ff00' }, width: 3 },
    })], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    // `null`, not absent: absent takes the painter's default fill, which is
    // not what `fill="none"` asked for.
    expect(d.data.fill).toBeNull();
    expect(d.data.stroke).toEqual({ paint: { color: '#00ff00' }, width: 3 });
  });

  it('carries a stroke that paints no line but carries a marker, with no paint, so its head is drawn', () => {
    const drafts = svgNodesToKitDrafts([rectNode(0, 0, 10, 10, {
      stroke: { paint: { kind: 'none' }, width: 2, markerEnd: 'arrow' },
    })], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect(d.data.stroke).toEqual({ width: 2, markerEnd: 'arrow' });
  });

  it('drops a stroke that paints nothing and carries no marker', () => {
    const drafts = svgNodesToKitDrafts([rectNode(0, 0, 10, 10, { stroke: { paint: { kind: 'none' }, width: 2 } })], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect(d.data.stroke).toBeUndefined();
  });

  it('carries element rotation onto the pose', () => {
    const drafts = svgNodesToKitDrafts([rectNode(0, 0, 10, 10, { rotation: Math.PI / 4 })], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect(d.pose.rotation).toBeCloseTo(Math.PI / 4);
  });

  it('maps a text node to a leaf with {text, style} data', () => {
    const drafts = svgNodesToKitDrafts([{
      kind: 'text', x: 5, y: 6, width: 100, height: 20,
      text: 'hello', style: { fontSize: 14 },
    } as SvgNode], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect(d.data.text).toBe('hello');
    expect(d.data.style).toEqual({ fontSize: 14 });
    expect(d.pose).toEqual({ x: 5, y: 6, width: 100, height: 20 });
  });

  it("carries a text node's verticalAlign onto the leaf, where kit:text reads it", () => {
    const drafts = svgNodesToKitDrafts([{
      kind: 'text', x: 0, y: 0, width: 100, height: 60, text: 'hi', verticalAlign: 'center',
    } as SvgNode], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect(d.data.verticalAlign).toBe('center');
  });

  it("carries a text node's fill, stroke and runs onto the leaf", () => {
    const drafts = svgNodesToKitDrafts([{
      kind: 'text', x: 5, y: 6, width: 100, height: 20,
      text: 'hi there',
      fill: { paint: { kind: 'solid', color: '#ff00ff' } },
      stroke: { paint: { kind: 'solid', color: '#0000ff' }, width: 2 },
      runs: [{ text: 'hi ' }, { text: 'there', bold: true }],
    } as SvgNode], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect(d.data.fill).toEqual({ paint: { kind: 'solid', color: '#ff00ff' } });
    expect(d.data.stroke).toEqual({ paint: { kind: 'solid', color: '#0000ff' }, width: 2 });
    expect(d.data.runs).toEqual([{ text: 'hi ' }, { text: 'there', bold: true }]);
  });

  it('writes black onto a text node that sets no fill, which SVG paints black', () => {
    const drafts = svgNodesToKitDrafts([{
      kind: 'text', x: 0, y: 0, width: 100, height: 20, text: 'hi',
    } as SvgNode], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect(d.data.fill).toEqual({ paint: { kind: 'solid', color: '#000000' } });
  });

  it("keeps a text node's fill=none as an explicit null", () => {
    const drafts = svgNodesToKitDrafts([{
      kind: 'text', x: 0, y: 0, width: 100, height: 20, text: 'hi', fill: null,
      stroke: { paint: { kind: 'solid', color: '#000' }, width: 1 },
    } as SvgNode], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect(d.data.fill).toBeNull();
  });

  it("rebases a text node's userSpaceOnUse gradient onto its own box", () => {
    const drafts = svgNodesToKitDrafts([{
      kind: 'text', x: 10, y: 20, width: 100, height: 40, text: 'hi',
      fill: { paint: {
        kind: 'linear-gradient', units: 'world',
        from: { x: 10, y: 20 }, to: { x: 110, y: 20 },
        stops: [{ offset: 0, color: '#000' }, { offset: 1, color: '#fff' }],
      } },
    } as SvgNode], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    const fill = (d.data.fill as { paint: { units: string; from: { x: number }; to: { x: number } } }).paint;
    expect(fill.units).toBe('bounds');
    expect(fill.from.x).toBeCloseTo(0);
    expect(fill.to.x).toBeCloseTo(1);
  });

  it("maps an image node to the kit:image painter's {image:{src}} data", () => {
    const drafts = svgNodesToKitDrafts([{
      kind: 'image', href: 'data:image/png;base64,AA==',
      x: 5, y: 6, width: 40, height: 30, opacity: 0.5, rotation: Math.PI / 2,
    } as SvgNode], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect(d.data.image).toEqual({ src: 'data:image/png;base64,AA==', opacity: 0.5 });
    expect(d.pose).toEqual({ x: 5, y: 6, width: 40, height: 30, rotation: Math.PI / 2 });
  });

  it("carries an image's source rect and flips onto data.image", () => {
    const drafts = svgNodesToKitDrafts([{
      kind: 'image', href: 'a.png', x: 0, y: 0, width: 10, height: 10,
      source: { x: 0.25, y: 0, width: 0.5, height: 1 }, flipX: true, flipY: true,
    } as SvgNode], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect(d.data.image).toEqual({
      src: 'a.png', source: { x: 0.25, y: 0, width: 0.5, height: 1 }, flipX: true, flipY: true,
    });
  });

  it('leaves an uncropped, unflipped image with no source or flip fields', () => {
    const drafts = svgNodesToKitDrafts([{
      kind: 'image', href: 'a.png', x: 0, y: 0, width: 10, height: 10,
    } as SvgNode], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect(d.data.image).toEqual({ src: 'a.png' });
  });

  it('groups become container drafts (parent-before-child, union-AABB pose)', () => {
    const drafts = svgNodesToKitDrafts([{
      kind: 'group',
      children: [rectNode(0, 0, 10, 10), rectNode(20, 20, 10, 10)],
    } as SvgNode], seq());
    expect(drafts).toHaveLength(3);
    const [g, a, b] = drafts;
    expect(g.kind).toBe('group');
    expect(g.pose).toEqual({ x: 0, y: 0, width: 30, height: 30 });
    expect(a.parentId).toBe(g.id);
    expect(b.parentId).toBe(g.id);
    // Parent-before-child ordering: the container precedes its members.
    expect(drafts.indexOf(g)).toBeLessThan(drafts.indexOf(a));
  });

  it('carries a bounds-relative gradient fill through as a Paint', () => {
    const paint = {
      kind: 'linear-gradient', units: 'bounds',
      from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }],
    };
    const drafts = svgNodesToKitDrafts([rectNode(0, 0, 10, 10, {
      fill: { kind: 'gradient', paint },
    })], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect(d.data.fill).toEqual({ paint });
  });

  it('normalizes a userSpaceOnUse gradient against the leaf box', () => {
    // Page-space geometry doesn't survive the fit-clamp and drop-point
    // placement that move the node out from under it.
    const drafts = svgNodesToKitDrafts([rectNode(20, 40, 10, 20, {
      fill: {
        kind: 'gradient',
        paint: {
          kind: 'linear-gradient', units: 'world',
          from: { x: 20, y: 40 }, to: { x: 30, y: 40 },
          stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }],
        },
      },
    })], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect(d.data.fill).toMatchObject({
      paint: { units: 'bounds', from: { x: 0, y: 0 }, to: { x: 1, y: 0 } },
    });
  });

  it('keeps a gradient STROKE as a paint', () => {
    const drafts = svgNodesToKitDrafts([rectNode(0, 0, 10, 10, {
      stroke: {
        paint: {
          kind: 'gradient',
          paint: {
            kind: 'linear-gradient',
            units: 'bounds',
            from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
            stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }],
          },
        },
        width: 2,
      },
    })], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect(d.data.stroke).toMatchObject({
      paint: { kind: 'linear-gradient' },
      width: 2,
    });
  });

  it('keeps dash, cap, join and miter limit', () => {
    const drafts = svgNodesToKitDrafts([rectNode(0, 0, 10, 10, {
      stroke: {
        paint: { kind: 'solid', color: '#00ff00' },
        width: 3, cap: 'round', join: 'bevel', dash: [4, 2], miterLimit: 8,
      },
    })], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect(d.data.stroke).toEqual({
      paint: { color: '#00ff00' },
      width: 3, cap: 'round', join: 'bevel', dash: [4, 2], miterLimit: 8,
    });
  });

  it('carries stroke-opacity onto the paint', () => {
    const drafts = svgNodesToKitDrafts([rectNode(0, 0, 10, 10, {
      stroke: { paint: { kind: 'solid', color: '#00ff00' }, width: 1, opacity: 0.5 },
    })], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect(d.data.stroke).toEqual({ paint: { color: '#00ff00', opacity: 0.5 }, width: 1 });
  });

  it('rebases a userSpaceOnUse gradient stroke onto the leaf box, as it does a fill', () => {
    // Otherwise the fit-clamp and drop placement move the geometry out from
    // under a paint still described in the source document's coordinates.
    const drafts = svgNodesToKitDrafts([rectNode(20, 40, 10, 10, {
      stroke: {
        paint: {
          kind: 'gradient',
          paint: {
            kind: 'linear-gradient',
            units: 'world',
            from: { x: 20, y: 40 }, to: { x: 30, y: 40 },
            stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }],
          },
        },
        width: 2,
      },
    })], seq());
    const d = drafts[0];
    if (d.kind !== 'mark') throw new Error('expected leaf');
    expect((d.data.stroke as { paint: unknown }).paint).toMatchObject({
      units: 'bounds', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
    });
  });
});

describe('unpackSvgFiles', () => {
  const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <rect x="10" y="10" width="30" height="20" fill="#ff0000"/>
    <g><rect x="60" y="60" width="20" height="20" fill="#00ff00"/></g>
  </svg>`;

  const asFile = (text: string, name = 'art.svg') =>
    new File([text], name, { type: 'image/svg+xml' });

  it('inserts one undoable batch: multi-root files wrap in a single container', async () => {
    const { c, batches } = ctx({ point: { x: 400, y: 300 } });
    await unpackSvgFiles([asFile(SVG)], c);
    expect(batches).toHaveLength(1);
    const nodes = batches[0].ops;
    // wrapper + rect leaf + <g> container + inner rect leaf
    expect(nodes).toHaveLength(4);
    const wrapper = nodes[0];
    expect(wrapper.kind).toBe('group');
    expect(wrapper.parent).toBeNull();
    for (const n of nodes.slice(1)) {
      // Every non-wrapper node hangs off the wrapper or the inner <g>.
      expect(n.parent).not.toBeNull();
    }
    expect(nodes.every((n) => n.layer === 'main')).toBe(true);
  });

  it('says a file that is not an SVG document failed to parse, and why, rather than that it held nothing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { c, batches } = ctx();
    await unpackSvgFiles([asFile('<svg xmlns="http://www.w3.org/2000/svg"><rect', 'broken.svg')], c);
    expect(batches).toHaveLength(0);
    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/"broken\.svg" failed to parse: SVG parse error/));
    warn.mockRestore();
  });

  it('keeps hidden content, flagged hidden on the node that hid it', async () => {
    const { c, batches } = ctx({ point: { x: 400, y: 300 } });
    await unpackSvgFiles([asFile(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <rect x="10" y="10" width="30" height="20"/>
      <g display="none"><rect x="60" y="60" width="20" height="20"/></g>
    </svg>`)], c);
    const nodes = batches[0].ops as (InsertedNode & { hidden?: boolean })[];
    expect(nodes).toHaveLength(4);
    expect(nodes.map((n) => n.hidden)).toEqual([undefined, undefined, true, undefined]);
  });

  it('centers the dropped subtree on the point (translate-only when it fits)', async () => {
    const { c, batches } = ctx({ point: { x: 400, y: 300 } });
    await unpackSvgFiles([asFile(SVG)], c);
    const wrapper = batches[0].ops[0];
    // Source union: (10,10)-(80,80) → 70×70 fits in 90% of 800×600 (scale 1).
    expect(wrapper.pose.width).toBeCloseTo(70);
    expect(wrapper.pose.height).toBeCloseTo(70);
    expect(wrapper.pose.x + wrapper.pose.width / 2).toBeCloseTo(400);
    expect(wrapper.pose.y + wrapper.pose.height / 2).toBeCloseTo(300);
  });

  it('stores each child in its container\'s frame', async () => {
    const twoRects = `<svg xmlns="http://www.w3.org/2000/svg">
      <rect x="10" y="10" width="20" height="20" fill="#ff0000"/>
      <rect x="60" y="60" width="20" height="20" fill="#00ff00"/>
    </svg>`;
    const { c, batches } = ctx({ point: { x: 400, y: 300 } });
    await unpackSvgFiles([asFile(twoRects)], c);
    const [wrapper, a, b] = batches[0].ops;
    expect(a.parent).toBe(wrapper.id);
    expect(a.pose).toMatchObject({ x: 0, y: 0 });
    expect(b.pose).toMatchObject({ x: 50, y: 50 });
  });

  it("sizes the wrapper around a rotated root by its axis-aligned box", async () => {
    const rotated = `<svg xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="100" height="20" transform="rotate(90 50 10)" fill="#ff0000"/>
      <rect x="45" y="0" width="10" height="10" fill="#00ff00"/>
    </svg>`;
    const { c, batches } = ctx({ point: { x: 400, y: 300 } });
    await unpackSvgFiles([asFile(rotated)], c);
    const wrapper = batches[0].ops[0];
    expect(wrapper.kind).toBe('group');
    expect(wrapper.pose.width).toBeCloseTo(20);
    expect(wrapper.pose.height).toBeCloseTo(100);
  });

  it('a single-root svg inserts without a synthesized wrapper', async () => {
    const oneRoot = `<svg xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="50" height="50" fill="#0000ff"/>
    </svg>`;
    const { c, batches } = ctx({ point: { x: 100, y: 100 } });
    await unpackSvgFiles([asFile(oneRoot)], c);
    const nodes = batches[0].ops;
    expect(nodes).toHaveLength(1);
    expect(nodes[0].kind).toBe('mark');
    expect(nodes[0].parent).toBeNull();
    expect(nodes[0].pose.x + nodes[0].pose.width / 2).toBeCloseTo(100);
  });

  it('fit-clamps an oversized svg to 90% of the viewport, preserving aspect', async () => {
    const big = `<svg xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="4000" height="1000" fill="#000"/>
    </svg>`;
    const { c, batches } = ctx();
    await unpackSvgFiles([asFile(big)], c);
    const leaf = batches[0].ops[0];
    expect(leaf.pose.width).toBeCloseTo(720);   // 800 * 0.9
    expect(leaf.pose.height).toBeCloseTo(180);  // aspect preserved
    // Centered on the viewport when point is null.
    expect(leaf.pose.x + leaf.pose.width / 2).toBeCloseTo(400);
    expect(leaf.pose.y + leaf.pose.height / 2).toBeCloseTo(300);
  });

  it('fit-clamp scales text fontSize alongside the poses', async () => {
    const big = `<svg xmlns="http://www.w3.org/2000/svg">
      <text x="0" y="800" font-size="40" fill="#000">hello</text>
      <rect x="0" y="0" width="4000" height="1000" fill="#000"/>
    </svg>`;
    const { c, batches } = ctx();
    await unpackSvgFiles([asFile(big)], c);
    const text = batches[0].ops.find((n) => typeof n.data.text === 'string')!;
    // 4000-wide union clamps to 720 (800 * 0.9), i.e. scale 0.18.
    expect((text.data.style as { fontSize: number }).fontSize).toBeCloseTo(40 * 0.18);
  });

  it('fit-clamp scales stroke widths, dashes, and letter spacing with the art', async () => {
    const big = `<svg xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="4000" height="1000" fill="#000"/>
      <path d="M0 0 L4000 0" stroke="#000" stroke-width="4" stroke-dasharray="8 4"/>
      <path d="M0 9 L4000 9" stroke="#000" stroke-width="4" vector-effect="non-scaling-stroke"/>
      <text x="0" y="800" font-size="40" letter-spacing="10" stroke="#000" stroke-width="2">hello</text>
    </svg>`;
    const { c, batches } = ctx();
    await unpackSvgFiles([asFile(big)], c);
    // 4000-wide union clamps to 720 (800 * 0.9), i.e. scale 0.18.
    const strokes = batches[0].ops
      .map((n) => n.data.stroke as { width: unknown; dash?: number[] } | undefined)
      .filter((st) => st !== undefined);
    expect(strokes).toHaveLength(3);
    expect(strokes[0].width).toBeCloseTo(0.72);
    expect(strokes[0].dash![0]).toBeCloseTo(1.44);
    expect(strokes[0].dash![1]).toBeCloseTo(0.72);
    expect(strokes[1].width).toEqual({ px: 4 });
    expect(strokes[2].width).toBeCloseTo(0.36);
    const text = batches[0].ops.find((n) => typeof n.data.text === 'string')!;
    expect((text.data.style as { letterSpacing: number }).letterSpacing).toBeCloseTo(1.8);
  });

  it('unscaled imports leave text data untouched', async () => {
    const small = `<svg xmlns="http://www.w3.org/2000/svg">
      <text x="0" y="20" font-size="40" fill="#000">hello</text>
    </svg>`;
    const { c, batches } = ctx();
    await unpackSvgFiles([asFile(small)], c);
    const text = batches[0].ops[0];
    expect((text.data.style as { fontSize: number }).fontSize).toBeCloseTo(40);
  });

  it('an unparseable file warns and produces no ops; others proceed', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { c, batches } = ctx({ point: { x: 0, y: 0 } });
    await unpackSvgFiles([asFile('this is not svg', 'junk.svg'), asFile(SVG)], c);
    expect(batches).toHaveLength(1);
    expect(warn).toHaveBeenCalled();
  });
});

describe('unpackSvgFiles — document markers', () => {
  it('gives a stroke the marker the file defines, and registers nothing', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
      + '<defs><marker id="head" refX="3" refY="2" orient="auto"><path d="M0 0 L3 2 L0 4 Z"/></marker></defs>'
      + '<path d="M10 10 L90 10" stroke="#000" marker-end="url(#head)"/></svg>';
    const { c, batches } = ctx();
    await unpackSvgFiles([new File([svg], 'a.svg', { type: 'image/svg+xml' })], c);
    const { markerEnd } = batches[0].ops[0].data.stroke as { markerEnd: { key: string; drawing: unknown } };
    expect(markerEnd.key).toMatch(/^head-/);
    expect(markerEnd.drawing).toMatchObject({ fill: { color: '#000000' } });
    expect(getMarker(markerEnd.key)).toBeUndefined();
  });
});

describe('svgNodesToKitDrafts — opacity', () => {
  const leafOf = (svg: string, index = 0) => {
    const d = svgNodesToKitDrafts(parseSvg(svg).nodes, seq()).filter((x) => x.kind === 'mark')[index];
    if (d?.kind !== 'mark') throw new Error('expected leaf');
    return d.data;
  };
  const doc = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;

  it("gives a <g>'s fill and stroke to its container, and its children that set none inherit, text included", () => {
    const svg = doc('<g fill="#ff0000" stroke="#0000ff"><rect width="10" height="10"/><text x="0" y="20">hi</text></g>');
    const group = svgNodesToKitDrafts(parseSvg(svg).nodes, seq()).find((x) => x.kind === 'group')!;
    expect(group.data.fill).toEqual({ paint: { color: '#ff0000' } });
    expect((group.data.stroke as { paint: unknown }).paint).toEqual({ color: '#0000ff' });
    expect(leafOf(svg, 0)).toMatchObject({ fill: INHERIT, stroke: INHERIT });
    expect(leafOf(svg, 1)).toMatchObject({ fill: INHERIT, stroke: INHERIT });
  });

  it('keeps fill-opacity on a solid fill', () => {
    const data = leafOf(doc('<rect width="10" height="10" fill="#ff0000" fill-opacity="0.5"/>'));
    expect(data.fill).toEqual({ paint: { color: '#ff0000', opacity: 0.5 } });
  });

  it("folds a path's element opacity into its fill and stroke", () => {
    const data = leafOf(doc(
      '<rect width="10" height="10" fill="#ff0000" fill-opacity="0.5" stroke="#000000" opacity="0.5"/>',
    ));
    expect(data.fill).toEqual({ paint: { color: '#ff0000', opacity: 0.25 } });
    expect((data.stroke as { paint: unknown }).paint).toEqual({ color: '#000000', opacity: 0.5 });
  });

  it("multiplies a group's opacity into every leaf under it", () => {
    const svg = doc('<g opacity="0.5"><g opacity="0.5">'
      + '<rect width="10" height="10" fill="#ff0000"/>'
      + '<image href="a.png" width="10" height="10" opacity="0.5"/>'
      + '</g></g>');
    expect(leafOf(svg, 0).fill).toEqual({ paint: { color: '#ff0000', opacity: 0.25 } });
    expect((leafOf(svg, 1).image as { opacity: number }).opacity).toBe(0.125);
  });

  it("gives text with an element opacity the default fill at that opacity", () => {
    const data = leafOf(doc('<text x="0" y="20" opacity="0.5">hi</text>'));
    expect(data.fill).toEqual({ paint: { ...INITIAL_TEXT_FILL.paint, opacity: 0.5 } });
  });

  it("leaves text with fill=none unfilled under an element opacity", () => {
    const data = leafOf(doc('<text x="0" y="20" fill="none" stroke="#000000" opacity="0.5">hi</text>'));
    expect(data.fill).toBeNull();
    expect((data.stroke as { paint: unknown }).paint).toMatchObject({ color: '#000000', opacity: 0.5 });
  });
});

describe('svgNodesToKitDrafts — document markers', () => {
  it('keeps them in the strokes of a bare node list too', () => {
    const parsed = parseSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
      + '<defs><marker id="tip" overflow="visible" refX="3" refY="2" orient="auto"><path d="M0 0 L3 2 L0 4 Z"/></marker></defs>'
      + '<path d="M10 10 L90 10" stroke="#000" marker-end="url(#tip)"/></svg>');
    const [d] = svgNodesToKitDrafts(parsed.nodes, seq());
    if (d.kind !== 'mark') throw new Error('expected leaf');
    const { markerEnd } = d.data.stroke as { markerEnd: { key: string; drawing: unknown } };
    expect(markerEnd.key).toMatch(/^tip-/);
    expect(markerEnd.drawing).toBeDefined();
    expect(getMarker(markerEnd.key)).toBeUndefined();
  });
});

describe('svgNodesToKitDrafts — consumer hooks', () => {
  it('hands nextId the node it is minting for, so a consumer can keep ids the document carries', () => {
    const g: SvgNode = { kind: 'group', meta: { app: { attrs: { id: 'kept' } } }, children: [rectNode(0, 0, 10, 10)] };
    let n = 0;
    const drafts = svgNodesToKitDrafts([g], (node) => node.meta?.app?.attrs?.id ?? `m${n++}`);
    expect(drafts.map((d) => d.id)).toEqual(['kept', 'm0']);
  });

  it('lowers a leaf through options.leaf, from the data it would have written', () => {
    const src = rectNode(0, 0, 10, 10, { opacity: 0.5, meta: { app: { attrs: { tag: 't' } } } });
    const drafts = svgNodesToKitDrafts([src], seq(), {
      leaf: (id, { data, pose }, source) => ({ id, tag: source.meta?.app?.attrs?.tag, fill: data.fill, w: pose.width }),
    });
    expect(drafts[0]).toMatchObject({
      kind: 'mark', id: 'd1', data: { id: 'd1', tag: 't', fill: { paint: { color: '#ff0000', opacity: 0.5 } }, w: 10 },
    });
  });

  it('leaves out a leaf options.leaf returns null for, and a group left empty by it', () => {
    const g: SvgNode = { kind: 'group', children: [rectNode(0, 0, 10, 10)] };
    expect(svgNodesToKitDrafts([g, rectNode(5, 5, 1, 1)], seq(), {
      leaf: (_id, { pose }) => (pose.x === 0 ? null : {}),
    }).map((d) => d.kind)).toEqual(['mark']);
  });

  it('keeps an empty group options.keepEmpty asks for, and the group holding it', () => {
    const marked: SvgNode = { kind: 'group', meta: { app: { attrs: { keep: '1' } } }, children: [] };
    const outer: SvgNode = { kind: 'group', children: [marked] };
    const keepEmpty = (g: { meta?: SvgNode['meta'] }) => g.meta?.app?.attrs?.keep === '1';
    expect(svgNodesToKitDrafts([outer, { kind: 'group', children: [] }], seq(), { keepEmpty })).toEqual([
      { kind: 'group', id: 'd1', parentId: null, pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} },
      { kind: 'group', id: 'd2', parentId: 'd1', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} },
    ]);
    expect(svgNodesToKitDrafts([outer], seq())).toEqual([]);
  });

  it('bounds a kept empty group beside drawn ones by the drawn ones alone', () => {
    const g: SvgNode = { kind: 'group', children: [{ kind: 'group', children: [] }, rectNode(10, 10, 5, 5)] };
    expect(svgNodesToKitDrafts([g], seq(), { keepEmpty: () => true })[0].pose).toEqual({ x: 10, y: 10, width: 5, height: 5 });
  });

  it("carries a text's and an image's transform onto the pose", () => {
    const { nodes } = parseSvg(
      '<svg xmlns="http://www.w3.org/2000/svg">'
      + '<text transform="scale(4 1)" x="0" y="10" font-size="10" data-weasel-width="40" data-weasel-height="12">Hi</text>'
      + '<image transform="skewX(45)" width="20" height="10" href="a.png"/></svg>',
    );
    const [text, image] = svgNodesToKitDrafts(nodes, seq());
    if (text.kind !== 'mark' || image.kind !== 'mark') throw new Error('expected leaves');
    expect(text.pose).toEqual({ x: 40, y: -6, width: 80, height: 24, transform: [2, 0, 0, 0.5] });
    expect(text.data.text).toBe('Hi');
    expect(image.pose).toMatchObject({ x: 5, y: 0, width: 20, height: 10 });
    image.pose.transform!
      .forEach((v, i) => expect(v).toBeCloseTo([1, 0, 1, 1][i], 9));
  });

  it("bounds a container by its stretched text's drawn box", () => {
    const g: SvgNode = {
      kind: 'group',
      children: [{ kind: 'text', x: 40, y: -6, width: 80, height: 24, text: 'Hi', transform: [2, 0, 0, 0.5] }],
    };
    expect(svgNodesToKitDrafts([g], seq())[0].pose).toEqual({ x: 0, y: 0, width: 160, height: 12 });
  });

  it("never gives a container its only child's rotation", () => {
    const g: SvgNode = { kind: 'group', children: [rectNode(0, 0, 10, 10, { rotation: 0.5 })] };
    expect(svgNodesToKitDrafts([g], seq())[0].pose).not.toHaveProperty('rotation');
  });

  it("bounds a container by its rotated leaf's axis-aligned box", () => {
    const g: SvgNode = { kind: 'group', children: [rectNode(0, 0, 100, 20, { rotation: Math.PI / 2 })] };
    const pose = svgNodesToKitDrafts([g], seq())[0].pose;
    expect(pose.x).toBeCloseTo(40);
    expect(pose.y).toBeCloseTo(-40);
    expect(pose.width).toBeCloseTo(20);
    expect(pose.height).toBeCloseTo(100);
  });
});

describe('svgNodesToKitDrafts stroke alignment', () => {
  it('keeps an inner or outer stroke aligned', () => {
    const stroke = { paint: { kind: 'solid' as const, color: '#000' }, width: 4, align: 'inner' as const };
    const [d] = svgNodesToKitDrafts([rectNode(0, 0, 10, 10, { stroke })], seq());
    expect(d!.data.stroke).toMatchObject({ width: 4, align: 'inner' });
  });
});
