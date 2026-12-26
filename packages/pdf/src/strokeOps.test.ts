import { PATH_L, PATH_M, type Path } from '@weasel-js/geom';
import { MAX_DASH_RUNS } from '@weasel-js/paint';
import type { DrawCommand } from '@weasel-js/renderer';
import { registerMarker } from '@weasel-js/stroke';
import { describe, expect, it } from 'vitest';
import { latin1 } from './latin1';
import { NO_FONTS } from './testing/noFonts';
import { writePdf } from './writePdf';

const line: Path = {
  kind: 'polygon',
  commands: Uint8Array.from([PATH_M, PATH_L]),
  coords: Float32Array.from([0, 0, 50, 0]),
  fillRule: 'nonzero',
};
const ink = { color: '#000000' };

async function content(commands: DrawCommand[]): Promise<string> {
  return (await render(commands)).content;
}

async function render(commands: DrawCommand[]) {
  const { bytes, skipped } = await writePdf([{ width: 100, height: 100, commands }], {
    fonts: NO_FONTS,
    compress: false,
  });
  const s = latin1(bytes);
  return { content: s.slice(s.indexOf('stream\n') + 7, s.indexOf('\nendstream')), skipped };
}

describe('writeStroke', () => {
  it('outlines a screen-width stroke in the metric of a nonuniform transform', async () => {
    const c = await content([{
      kind: 'group', transform: Float64Array.from([4, 0, 0, 0, 1, 0, 0, 0, 1]),
      children: [{ kind: 'path', path: line, stroke: { paint: ink, width: { px: 2 } } }],
    }]);
    expect(c).toMatch(/\nf\n/);
    expect(c).not.toMatch(/\nS\n/);
  });

  it('fills a square cap on a point stroke', async () => {
    const point = { ...line, coords: Float32Array.from([5, 5, 5, 5]) };
    const c = await content([{ kind: 'path', path: point, stroke: { paint: ink, width: 4, cap: 'square' } }]);
    expect(c).toMatch(/\nf\n/);
  });

  it('keeps positive dash intervals when the page precision is too coarse', async () => {
    const short = { ...line, coords: Float32Array.from([0, 0, 4, 0]) };
    const c = await content([{ kind: 'path', path: short, stroke: { paint: ink, dash: [0.00004, 0.00006] } }]);
    expect(c).toContain('[0.00004 0.00006] 0 d');
  });

  it('paints no stroke for a path with no commands', async () => {
    const empty: Path = { kind: 'polygon', commands: new Uint8Array(0), coords: new Float32Array(0), fillRule: 'nonzero' };
    const c = await content([{ kind: 'path', path: empty, stroke: { paint: { color: '#000' }, width: 1 } }]);
    expect(c).not.toMatch(/(^|\n)S\n/);
  });

  it('strokes a plain centered stroke natively', async () => {
    const c = await content([
      {
        kind: 'path',
        path: line,
        stroke: {
          paint: ink,
          width: 3,
          cap: 'round',
          join: 'bevel',
          dash: [4, 2],
        },
      },
    ]);
    expect(c).toContain('3 w\n');
    expect(c).toContain('1 J\n');
    expect(c).toContain('2 j\n');
    expect(c).toContain('4 M\n');
    expect(c).toContain('[4 2] 0 d\n');
    expect(c).toMatch(/\nS\n/);
  });

  it('writes a positive width too fine to write as the finest one, not as a zero-width hairline', async () => {
    const c = await content([{ kind: 'path', path: line, stroke: { paint: ink, width: 0.00001 } }]);
    expect(c).toContain('\n0.0001 w\n');
    expect(c).not.toContain('\n0 w\n');
  });

  it('drops and reports a path whose stroke width is NaN, fill and all', async () => {
    const { content: c, skipped } = await render([
      { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { paint: ink }, stroke: { paint: ink, width: NaN } },
    ]);
    expect(c).not.toMatch(/\n(f|S)\n/);
    expect(skipped).toEqual([{ kind: 'command', detail: 'path has a non-finite coordinate' }]);
  });

  it('writes the default caps and joins as butt and miter, with a miter limit when given', async () => {
    const c = await content([
      {
        kind: 'path',
        path: line,
        stroke: { paint: ink, width: 1, miterLimit: 10 },
      },
    ]);
    expect(c).toContain('0 J\n');
    expect(c).toContain('0 j\n');
    expect(c).toContain('10 M\n');
  });

  it('resolves a { px } width against the accumulated scale', async () => {
    const c = await content([
      {
        kind: 'group',
        transform: Float64Array.from([0.75, 0, 0, 0, 0.75, 0, 0, 0, 1]),
        children: [
          {
            kind: 'path',
            path: line,
            stroke: { paint: ink, width: { px: 2 }, dash: [3, 3] },
          },
        ],
      },
    ]);
    expect(c).toContain('2.6667 w\n');
    expect(c).toContain('[4 4] 0 d\n');
  });

  it('fills the outline of a stroke PDF cannot draw', async () => {
    const square: Path = { kind: 'rect', x: 10, y: 10, width: 40, height: 40 };
    for (const { path, stroke } of [
      { path: square, stroke: { paint: ink, width: 4, align: 'inner' as const } },
      { path: line, stroke: { paint: ink, width: 4, vertexWidths: [1, 3] } },
      { path: line, stroke: { paint: ink, width: 4, nib: { angle: 0, ratio: 0.5 } } },
    ]) {
      const c = await content([{ kind: 'path', path, stroke }]);
      expect(c, JSON.stringify(stroke)).not.toMatch(/\nS\n/);
      expect(c, JSON.stringify(stroke)).toContain('0 0 0 rg\n');
      expect(c, JSON.stringify(stroke)).toMatch(/\nf\n/);
    }
  });

  it('writes nothing for an inner stroke of an open line, whose outline is empty', async () => {
    const c = await content([{ kind: 'path', path: line, stroke: { paint: ink, width: 4, align: 'inner' } }]);
    expect(c).not.toMatch(/\n[fS]\n/);
  });

  it('reports vertexColors as approximated by the single paint', async () => {
    const { content: c, skipped } = await render([
      { kind: 'path', path: line, stroke: { paint: ink, width: 4, vertexColors: [1, 0, 0, 1, 0, 0, 1, 1] } },
    ]);
    expect(c).toMatch(/\nf\n/);
    expect(skipped.map((k) => k.detail)).toEqual(['stroke vertexColors approximated by a single paint']);
  });

  it('writes nothing for a zero-width stroke', async () => {
    const c = await content([{ kind: 'path', path: line, stroke: { paint: ink, width: 0 } }]);
    expect(c).not.toContain(' w\n');
    expect(c).not.toMatch(/\nS\n/);
  });

  it('resolves a { px } marker size against the accumulated scale', async () => {
    const inGroup = (size: number | { px: number }): DrawCommand => ({
      kind: 'group',
      transform: Float64Array.from([0.75, 0, 0, 0, 0.75, 0, 0, 0, 1]),
      children: [{ kind: 'path', path: line, stroke: { paint: ink, width: 2, markerEnd: { key: 'arrow', size } } }],
    });
    expect(await content([inGroup({ px: 12 })])).toBe(await content([inGroup(16)]));
  });

  it.each([
    ink,
    { kind: 'linear-gradient' as const, from: { x: 0, y: 0 }, to: { x: 50, y: 0 },
      stops: [{ offset: 0, color: '#000' }, { offset: 1, color: '#fff' }] },
  ])('builds a screen-sized marker with a metric inset under nonuniform scaling', async (paint) => {
    const c = await content([{
      kind: 'group',
      transform: Float64Array.from([3, 0, 0, 0, 1, 0, 0, 0, 1]),
      children: [{ kind: 'path', path: line, stroke: { paint, width: 1, markerEnd: { key: 'circle', size: { px: 12 } } } }],
    }]);
    expect(c).not.toMatch(/\nS\n/);
    const points = [...c.matchAll(/^(-?[\d.]+) (-?[\d.]+) [ml]$/gm)]
      .map((m) => [Number(m[1]), Number(m[2])] as const);
    expect(Math.max(...points.map(([x]) => x))).toBeCloseTo(50);
    expect(Math.max(...points.map(([, y]) => y))).toBeCloseTo(12, 0);
    expect(Math.min(...points.map(([, y]) => y))).toBeCloseTo(-12, 0);
  });

  it('draws a gradient stroke as a shaded outline', async () => {
    const c = await content([
      {
        kind: 'path',
        path: line,
        stroke: {
          paint: {
            kind: 'linear-gradient',
            from: { x: 0, y: 0 },
            to: { x: 50, y: 0 },
            stops: [
              { offset: 0, color: '#ff0000' },
              { offset: 1, color: '#0000ff' },
            ],
            units: 'local',
          },
          width: 4,
        },
      },
    ]);
    expect(c).toContain('W\nn\n');
    expect(c).toMatch(/\/\w+ sh\n/);
    expect(c).not.toMatch(/\nS\n/);
  });

  it('draws marker heads as their own commands', async () => {
    const plain = await content([{ kind: 'path', path: line, stroke: { paint: ink, width: 2 } }]);
    const marked = await content([
      {
        kind: 'path',
        path: line,
        stroke: { paint: ink, width: 2, markerEnd: 'arrow' },
      },
    ]);
    const fills = (s: string) => s.match(/\nf\n/g)?.length ?? 0;
    expect(fills(plain)).toBe(0);
    expect(fills(marked)).toBe(1);
  });

  it('strokes a headed line natively, stopped short of the head by its inset', async () => {
    const c = await content([{ kind: 'path', path: line, stroke: { paint: ink, width: 2, markerEnd: 'arrow' } }]);
    expect(c).toMatch(/\n0 0 m\n44 0 l\nS\n/);
  });

  it('decides a dash too fine to draw on the line its heads leave, as the renderer does', async () => {
    // Over the dash cap along all 50 units, under it along the 44 the arrow leaves.
    const v = 50 / (1.06 * MAX_DASH_RUNS);
    const c = await content([{ kind: 'path', path: line, stroke: { paint: ink, width: 2, dash: [v, v], markerEnd: 'arrow' } }]);
    expect(c).toMatch(/\] [\d.]+ d\n/);
  });

  it('writes dash lengths as PDF numbers and an all-zero dash as solid', async () => {
    const stroked = (dash: number[]) => content([{ kind: 'path', path: line, stroke: { paint: ink, width: 1, dash } }]);
    expect(await stroked([1 / 3, 2])).toContain('[0.3333 2] 0 d\n');
    expect(await stroked([0, 0])).not.toMatch(/ d\n/);
    expect(await stroked([5, -1])).not.toMatch(/ d\n/);
    expect(await stroked([1e-9, 1e-9])).not.toMatch(/ d\n/);
  });

  it('draws no stroke for a dash with a non-finite entry, as the renderer draws none, and keeps the fill', async () => {
    const square = { kind: 'rect' as const, x: 0, y: 0, width: 10, height: 10 };
    const { content: c, skipped } = await render([
      { kind: 'path', path: square, fill: { paint: ink }, stroke: { paint: ink, width: 1, dash: [4, NaN] } },
    ]);
    expect(c).not.toMatch(/\nS\n/);
    expect(c).toMatch(/\nf\n/);
    expect(skipped).toEqual([]);
  });

  it('writes a dash offset as the phase, wrapped into one cycle as the renderer reads it', async () => {
    const stroked = (dashOffset: number, dash = [4, 2]) =>
      content([{ kind: 'path', path: line, stroke: { paint: ink, width: 1, dash, dashOffset } }]);
    expect(await stroked(1.5)).toContain('[4 2] 1.5 d\n');
    expect(await stroked(-1)).toContain('[4 2] 5 d\n');
    expect(await stroked(13)).toContain('[4 2] 1 d\n');
    expect(await stroked(7, [3])).toContain('[3] 1 d\n');
    expect(await stroked(NaN)).toContain('[4 2] 0 d\n');
  });

  it('still draws the heads of a stroke whose dash draws no line, as the renderer does', async () => {
    const { content: c } = await render([
      { kind: 'path', path: line, stroke: { paint: ink, width: 1, dash: [4, NaN], markerEnd: 'arrow' } },
    ]);
    expect(c).not.toMatch(/\nS\n/);
    expect(c).toMatch(/\nf\n/);
  });

  it('draws the heads of a stroke that paints no line: one in its own color, and none in the line\'s', async () => {
    const dispose = registerMarker({
      id: 'test-pdf-own-color-dot',
      fill: { color: '#ff0000' },
      path: ({ size }) => ({
        kind: 'polygon', commands: Uint8Array.from([PATH_M, PATH_L, PATH_L, 4]),
        coords: Float32Array.from([0, 0, -size, -size, -size, size]), fillRule: 'nonzero',
      }),
    });
    try {
      const own = await content([{ kind: 'path', path: line, stroke: { width: 2, markerEnd: 'test-pdf-own-color-dot' } }]);
      expect(own).not.toMatch(/\nS\n/);
      expect(own.match(/\nf\n/g)?.length ?? 0).toBe(1);
      const lineColored = await content([{ kind: 'path', path: line, stroke: { width: 2, markerEnd: 'arrow' } }]);
      expect(lineColored).not.toMatch(/\n[Sf]\n/);
    } finally {
      dispose();
    }
  });

  it('paints a head with a part in its own paint apart from a shaded outline, whole, fill before outline', async () => {
    const tri = ({ size }: { size: number }): Path => ({
      kind: 'polygon', commands: Uint8Array.from([PATH_M, PATH_L, PATH_L, 4]),
      coords: Float32Array.from([0, 0, -2 * size, -size, -2 * size, size]), fillRule: 'nonzero',
    });
    const gradient = {
      kind: 'linear-gradient' as const, from: { x: 0, y: 0 }, to: { x: 50, y: 0 }, units: 'local' as const,
      stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }],
    };
    const red = { color: '#ff0000', opacity: 0.5 };
    const disposers = [
      registerMarker({ id: 'test-pdf-line-fill-own-ring', path: tri, outline: { width: 0.2, paint: red } }),
      registerMarker({ id: 'test-pdf-own-fill-line-ring', path: tri, fill: red, outline: { width: 0.2 } }),
      registerMarker({ id: 'test-pdf-no-fill-own-ring', path: tri, fill: 'none', outline: { width: 0.2, paint: red } }),
      registerMarker({ id: 'test-pdf-no-fill-no-ring', path: tri, fill: 'none', outline: { width: 0.2, paint: 'none' } }),
    ];
    try {
      const headed = (markerEnd: string) => content([{ kind: 'path', path: line, stroke: { paint: gradient, width: 2, markerEnd } }]);
      const shades = (c: string) => c.match(/ sh\n/g)?.length ?? 0;
      // The outline holds the ribbon alone; the head's part in the line's gradient is shaded with the head.
      const lineFill = await headed('test-pdf-line-fill-own-ring');
      expect(shades(lineFill)).toBe(2);
      const lastSolid = (c: string) => Math.max(c.lastIndexOf(' rg\n'), c.lastIndexOf(' RG\n'));
      expect(lineFill.lastIndexOf(' sh\n')).toBeLessThan(lastSolid(lineFill));
      // The head's own fill goes down before its outline in the line's gradient, as the renderer paints them.
      const ownFill = await headed('test-pdf-own-fill-line-ring');
      expect(shades(ownFill)).toBe(2);
      expect(ownFill.indexOf(' rg\n')).toBeGreaterThan(ownFill.indexOf(' sh\n'));
      expect(ownFill.indexOf(' rg\n')).toBeLessThan(ownFill.lastIndexOf(' sh\n'));
      // A ring in its own paint is not in the outline under it.
      const ownRing = await headed('test-pdf-no-fill-own-ring');
      const noRing = await headed('test-pdf-no-fill-no-ring');
      expect(ownRing.startsWith(noRing.slice(0, noRing.lastIndexOf(' sh\n')))).toBe(true);
      expect(ownRing).toMatch(/\nS\n|\nf\n/);
    } finally {
      for (const dispose of disposers) dispose();
    }
  });

  it('turns a head\'s own gradient with the head, resolved against its unplaced shape', async () => {
    const dispose = registerMarker({
      id: 'test-pdf-gradient-head',
      fill: { kind: 'linear-gradient', from: { x: 0, y: 0.5 }, to: { x: 1, y: 0.5 }, stops: [{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f' }] },
      path: ({ size }) => ({
        kind: 'polygon', commands: Uint8Array.from([PATH_M, PATH_L, PATH_L, 4]),
        coords: Float32Array.from([0, 0, -size, -size, -size, size]), fillRule: 'nonzero',
      }),
    });
    try {
      const down: Path = { ...line, coords: Float32Array.from([0, 0, 0, 50]) };
      const c = await content([{ kind: 'path', path: down, stroke: { paint: ink, width: 2, markerEnd: 'test-pdf-gradient-head' } }]);
      // The head's frame: turned a quarter, at the line's end.
      expect(c).toContain('\n0 1 -1 0 0 50 cm\n');
      expect(c).toMatch(/ sh\n/);
    } finally {
      dispose();
    }
  });
});

