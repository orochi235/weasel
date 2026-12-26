import { describe, it, expect } from 'vitest';
import { PathBuilder } from '@weasel-js/geom';
import { parseSvg, serializeSvg } from '../index';
import type { SvgPathNode, SvgStroke } from '../types';

const WIDTHS = [2, 6];
const NIB = { angle: 0.5, ratio: 0.25 };

const node = (extra: Partial<SvgPathNode> = {}): SvgPathNode => ({
  kind: 'path',
  path: new PathBuilder().moveTo(0, 0).lineTo(100, 0).build(),
  fill: { kind: 'none' },
  stroke: { paint: { kind: 'solid', color: '#ff0000' }, width: 2, opacity: 0.5, vertexWidths: WIDTHS },
  ...extra,
});

describe('a variable-width stroke in SVG', () => {
  it('draws no native stroke and writes its outline filled in the stroke paint', () => {
    const svg = serializeSvg([node()]);
    expect(svg).toContain('xmlns:wzl="urn:weasel-js:svg"');
    const paths = svg.match(/<path [^>]*>/g)!;
    expect(paths).toHaveLength(2);
    expect(paths[0]).toContain('stroke-width="0"');
    expect(paths[0]).toContain('wzl:vertex-widths="2 6"');
    expect(paths[0]).toContain('wzl:stroke-width="2"');
    expect(paths[1]).toContain('fill="#ff0000"');
    expect(paths[1]).toContain('fill-opacity="0.5"');
    expect(paths[1]).toContain('wzl:role="stroke-outline"');
  });

  it('reads back as one path with its widths, the outline dropped', () => {
    const { nodes, warnings } = parseSvg(serializeSvg([node()]));
    expect(warnings).toEqual([]);
    expect(nodes).toHaveLength(1);
    const back = nodes[0] as SvgPathNode;
    expect(back.stroke?.width).toBe(2);
    expect(back.stroke?.vertexWidths).toEqual(WIDTHS);
  });

  it('keeps the join threshold between differing widths, and outlines with it', () => {
    const elbow = new PathBuilder().moveTo(0, 0).lineTo(50, 0).lineTo(50, 50).build();
    const at = (threshold?: number) => serializeSvg([node({
      path: elbow,
      stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, vertexWidths: [2, 2, 5], ...(threshold ? { varyingWidthJoinThreshold: threshold } : {}) },
    })]);
    const outlineOf = (svg: string) => /<path d="([^"]+)"[^>]*wzl:role="stroke-outline"/.exec(svg)![1];
    expect(outlineOf(at(3))).not.toBe(outlineOf(at()));
    const back = parseSvg(at(3)).nodes[0] as SvgPathNode;
    expect(back.stroke?.varyingWidthJoinThreshold).toBe(3);
  });

  it('keeps a { px } width', () => {
    const svg = serializeSvg([node({ stroke: { paint: { kind: 'solid', color: '#000' }, width: { px: 3 }, vertexWidths: WIDTHS } })]);
    const back = parseSvg(svg).nodes[0] as SvgPathNode;
    expect(back.stroke?.width).toEqual({ px: 3 });
  });

  it('turns and hides the outline with its path', () => {
    const svg = serializeSvg([node({ rotation: Math.PI / 2, hidden: true })]);
    const paths = svg.match(/<path [^>]*>/g)!;
    expect(paths[1]).toContain('transform="rotate(90');
    expect(paths[1]).toContain('display="none"');
  });

  it('puts a node opacity once, on a group holding the path and its outline', () => {
    const svg = serializeSvg([node({ opacity: 0.4 })]);
    expect(svg.match(/opacity="0.4"/g)).toHaveLength(1);
    expect(svg).toMatch(/<g opacity="0.4" wzl:role="stroke-group"><path [^>]*\/><path [^>]*stroke-outline"\/><\/g>/);
    const { nodes } = parseSvg(svg);
    expect(nodes).toHaveLength(1);
    expect(nodes[0]).toMatchObject({ kind: 'path', opacity: 0.4 });
    expect((nodes[0] as SvgPathNode).stroke?.vertexWidths).toEqual(WIDTHS);
  });

  it('keeps the group where an editor put a clip or metadata on it, and takes a fill set there', () => {
    const svg = serializeSvg([node({ id: 'p', opacity: 0.5 })]);
    const edited = (attrs: string, defs = '') => parseSvg(svg.replace('<g ', `${defs}<g ${attrs} `), { namespaces: { app: 'urn:app' } }).nodes;
    const clipped = edited('clip-path="url(#crop)"', '<clipPath id="crop"><rect width="50" height="50"/></clipPath>');
    expect(clipped).toMatchObject([{ kind: 'group', id: 'p', opacity: 0.5, clip: { kind: 'rect', width: 50 }, children: [{ kind: 'path' }] }]);
    expect(edited('xmlns:app="urn:app" app:note="a"')).toMatchObject([{ kind: 'group', id: 'p', children: [{ kind: 'path' }] }]);
    const plain = edited('');
    expect(plain).toMatchObject([{ kind: 'path', id: 'p', opacity: 0.5 }]);
    const inherited = parseSvg(svg.replace('<g ', '<g fill="#00ff00" ').replace(' fill="none"', '')).nodes;
    expect(inherited).toMatchObject([{ kind: 'path', fill: { color: '#00ff00' } }]);
    expect((inherited[0] as SvgPathNode).inherits?.fill).toBeUndefined();
  });

  it('draws a marker on the outline only, and reads it back onto the stroke', () => {
    const stroke = { paint: { kind: 'solid' as const, color: '#000' }, width: 2, vertexWidths: WIDTHS };
    const sized = serializeSvg([node({ stroke: { ...stroke, markerEnd: { key: 'arrow', size: 6 } } })]);
    const plain = serializeSvg([node({ stroke: { ...stroke, markerEnd: 'arrow' } })]);
    for (const out of [sized, plain]) {
      const body = out.replace(/<defs>[\s\S]*<\/defs>/, '');
      const paths = body.match(/<path [^>]*>/g)!;
      expect(paths.filter((p) => / marker-end=/.test(p))).toHaveLength(0);
      expect(paths[0]).toContain('wzl:marker-end="url(#');
    }
    const back = parseSvg(plain).nodes[0] as SvgPathNode;
    expect(back.stroke?.markerEnd).toBe('arrow');
  });

  it('draws the marker head into the outline', () => {
    const stroke = { paint: { kind: 'solid' as const, color: '#000' }, width: 2, vertexWidths: WIDTHS };
    const outlineOf = (svg: string) => svg.match(/<path d="([^"]*)"[^>]*stroke-outline/)![1];
    const bare = outlineOf(serializeSvg([node({ stroke })]));
    const headed = outlineOf(serializeSvg([node({ stroke: { ...stroke, markerEnd: 'arrow' } })]));
    expect(headed).not.toBe(bare);
  });

  it('writes a nib, and a per-vertex width left to the stroke width, and reads them back', () => {
    const svg = serializeSvg([node({ stroke: { paint: { kind: 'solid', color: '#000' }, width: 3, nib: NIB, vertexWidths: [4, NaN] } })]);
    expect(svg).toContain('wzl:nib="0.5 0.25"');
    expect(svg).toContain('wzl:vertex-widths="4 -"');
    const back = parseSvg(svg).nodes[0] as SvgPathNode;
    expect(back.stroke?.nib).toEqual(NIB);
    expect(back.stroke?.vertexWidths).toEqual([4, NaN]);
  });

  it('scales per-vertex widths with a transform the parser bakes in', () => {
    const svg = serializeSvg([node()]).replace('<path ', '<g transform="scale(2)"><path ').replace('</svg>', '</g></svg>');
    const back = parseSvg(svg).nodes[0];
    const path = (back.kind === 'group' ? back.children[0] : back) as SvgPathNode;
    expect(path.stroke?.vertexWidths).toEqual([4, 12]);
  });

  it('leaves a stroke of one width as SVG draws it', () => {
    const svg = serializeSvg([node({ stroke: { paint: { kind: 'solid', color: '#000' }, width: 2 } })]);
    expect(svg).not.toContain('stroke-outline');
    expect(svg).toContain('stroke-width="2"');
  });
  it('round-trips a vertexWidths pair beside a number and an unset entry', () => {
    const sided = [{ left: 1.5, right: 4 }, NaN, 6];
    const svg = serializeSvg([node({ path: new PathBuilder().moveTo(0, 0).lineTo(50, 0).lineTo(100, 0).build(), stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, vertexWidths: sided } })]);
    expect(svg).toContain('wzl:vertex-widths="1.5/4 - 6"');
    const back = parseSvg(svg).nodes[0] as SvgPathNode;
    expect(back.stroke?.vertexWidths).toEqual(sided);
  });
});

describe('a stroke aligned inside or outside its edge in SVG', () => {
  const SQUARE = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).close().build();
  const aligned = (align: 'inner' | 'center' | 'outer', extra: Partial<SvgStroke> = {}) =>
    node({ path: SQUARE, stroke: { paint: { kind: 'solid', color: '#000' }, width: 10, align, ...extra } });
  const outlineBox = (svg: string) => {
    const d = /<path d="([^"]*)"[^>]*wzl:role="stroke-outline"/.exec(svg)![1];
    const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    const xs = nums.filter((_, i) => i % 2 === 0);
    return [Math.min(...xs), Math.max(...xs)];
  };

  it('writes its outline on the side of the edge it sits, with no warning', () => {
    const warnings: string[] = [];
    const inner = serializeSvg([aligned('inner')], { onWarn: (w) => warnings.push(w) });
    const outer = serializeSvg([aligned('outer')], { onWarn: (w) => warnings.push(w) });
    expect(outlineBox(inner)).toEqual([0, 100]);
    expect(outlineBox(outer)).toEqual([-10, 110]);
    expect(warnings).toEqual([]);
  });

  it('reads its alignment back, the outline dropped', () => {
    const { nodes } = parseSvg(serializeSvg([aligned('outer')]));
    expect(nodes).toHaveLength(1);
    expect((nodes[0] as SvgPathNode).stroke).toMatchObject({ width: 10, align: 'outer' });
  });

  it('cuts a trimmed aligned stroke on its own side, as the canvas does', () => {
    const svg = serializeSvg([aligned('inner', { trim: { end: 0.25 } })]);
    const [lo, hi] = outlineBox(svg);
    expect(lo).toBeGreaterThanOrEqual(0);
    expect(hi).toBeLessThanOrEqual(100);
    expect(svg).toContain('stroke-width="0"');
  });

  it('leaves a centered stroke as SVG draws it', () => {
    expect(serializeSvg([aligned('center')])).not.toContain('stroke-outline');
  });

  // Taking the group's stroke would hand the path its stroke-width back,
  // drawing a centered stroke under the outline.
  it('keeps its zero native width when it inherits the stroke from its group', () => {
    const leaf = aligned('inner');
    const svg = serializeSvg([{ kind: 'group', stroke: leaf.stroke, children: [{ ...leaf, inherits: { stroke: true } }] }]);
    const path = /<path d="[^"]*"[^>]*wzl:stroke-align[^>]*>/.exec(svg)![0];
    expect(path).toContain('stroke-width="0"');
    expect(outlineBox(svg)).toEqual([0, 100]);
  });
});


describe('an outlined stroke with a box-relative gradient', () => {
  it('places the gradient on the path\'s box, not the outline\'s', () => {
    const rect = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).close().build();
    const svg = serializeSvg([{
      kind: 'path', path: rect, fill: { kind: 'none' },
      stroke: {
        width: 20, align: 'outer',
        paint: { kind: 'gradient', paint: { kind: 'linear-gradient', units: 'bounds', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }] } },
      },
    }]);
    const outline = svg.match(/<path [^>]*stroke-outline[^>]*>/)![0];
    const id = /fill="url\(#([^)]+)\)/.exec(outline)![1];
    const def = new RegExp(`<linearGradient id="${id}"[^>]*>`).exec(svg)![0];
    expect(def).toContain('gradientUnits="userSpaceOnUse"');
    expect(def).toContain('x1="0" y1="0" x2="100" y2="0"');
  });
});

describe('a trimmed variable-width stroke', () => {
  it('reads back with its trim, so the half it hides stays hidden', () => {
    for (const trim of [{ start: 0.5 }, { start: { length: 10 }, end: { anchor: 1 }, pace: 'anchor' as const }]) {
      const { nodes, warnings } = parseSvg(serializeSvg([node({ stroke: { ...node().stroke!, trim } })]));
      expect(warnings).toEqual([]);
      expect(nodes).toHaveLength(1);
      expect((nodes[0] as SvgPathNode).stroke?.trim).toEqual({ end: 1, ...trim, start: trim.start });
    }
  });
});

describe('a trimmed variable-width stroke with a marker, over two subpaths', () => {
  it('stays one stroke, trimmed by the whole path\'s window', () => {
    const path = new PathBuilder().moveTo(0, 0).lineTo(100, 0).moveTo(0, 50).lineTo(100, 50).build();
    const stroke: SvgStroke = {
      paint: { kind: 'solid', color: '#ff0000' }, width: 2, vertexWidths: [2, 6, 2, 6],
      markerEnd: { key: 'arrow', size: 4 }, trim: { start: 0.5 },
    };
    const { nodes } = parseSvg(serializeSvg([node({ path, stroke })]));
    const paths: SvgPathNode[] = [];
    const walk = (list: readonly (typeof nodes)[number][]): void => {
      for (const n of list) {
        if (n.kind === 'group') walk(n.children);
        else if (n.kind === 'path') paths.push(n);
      }
    };
    walk(nodes);
    expect(paths.map((p) => p.stroke?.trim)).toEqual([{ start: 0.5, end: 1 }]);
  });
});
