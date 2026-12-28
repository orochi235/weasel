import { describe, expect, it } from 'vitest';
import { PathBuilder } from '@weasel-js/geom';
import { parseSvg, serializeSvg } from '../index';
import type { SvgPathNode, SvgStroke } from '../types';

const SQUARE = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).close().build();
const square = (stroke: SvgStroke): SvgPathNode => ({ kind: 'path', path: SQUARE, fill: { kind: 'none' }, stroke });
const written = (stroke: SvgStroke) => {
  const warnings: string[] = [];
  return { svg: serializeSvg([square(stroke)], { onWarn: (w) => warnings.push(w) }), warnings };
};
const ink = { kind: 'solid', color: '#000000' } as const;

describe('a screen-width stroke aligned off its edge', () => {
  it('draws an inner one as a non-scaling copy clipped to the path', () => {
    const { svg, warnings } = written({ paint: ink, width: { px: 4 }, align: 'inner' });
    expect(warnings).toEqual([]);
    const copy = (svg.match(/<path [^>]*>/g) ?? []).find((t) => t.includes('clip-path='))!;
    expect(copy).toContain('stroke-width="8"');
    expect(copy).toContain('vector-effect="non-scaling-stroke"');
    expect(svg).toMatch(/<clipPath id="[^"]+" wzl:role="stroke-outline">/);
  });

  it('draws an outer one as a non-scaling copy masked to outside the path', () => {
    const { svg } = written({ paint: ink, width: { px: 4 }, align: 'outer' });
    const copy = (svg.match(/<path [^>]*>/g) ?? []).find((t) => t.includes('mask='))!;
    expect(copy).toContain('vector-effect="non-scaling-stroke"');
    expect(svg).toContain('<mask ');
  });

  it('reads back as the one path with its stroke, the copy dropped', () => {
    for (const align of ['inner', 'outer'] as const) {
      const { nodes, warnings } = parseSvg(written({ paint: ink, width: { px: 4 }, align }).svg);
      expect(warnings).toEqual([]);
      expect(nodes).toHaveLength(1);
      expect((nodes[0] as SvgPathNode).stroke).toMatchObject({ width: { px: 4 }, align });
    }
  });

  it('outlines one with a nib, warning that its width scales with the SVG', () => {
    const { svg, warnings } = written({ paint: ink, width: { px: 4 }, align: 'inner', nib: { angle: 0, ratio: 0.5 } });
    expect(svg).not.toContain('clip-path=');
    expect(warnings.some((w) => w.includes('scales with the SVG'))).toBe(true);
  });
});

it('uses only filled contours to cut screen-width strokes', () => {
  const open = new PathBuilder().moveTo(0, 0).lineTo(40, 0).lineTo(40, 30).build();
  const path = { ...open, openFill: 'none' } as SvgPathNode['path'];
  const svg = (align: 'inner' | 'outer') => serializeSvg([{ ...square({ paint: ink, width: { px: 4 }, align }), path }]);
  expect(svg('inner')).not.toContain('stroke-width="8"');
  expect(svg('outer')).not.toContain('<mask ');
  expect(svg('outer')).toContain('stroke-width="8"');
});

it('warns about the dash phase of a clipped screen-width stroke', () => {
  const { svg, warnings } = written({ paint: ink, width: { px: 4 }, align: 'inner', dash: [5, 5] });
  expect(svg).toContain('vector-effect="non-scaling-stroke"');
  expect(warnings).toEqual([expect.stringContaining('dash phase is approximate')]);
});

it.each(['center', 'outer'] as const)('places a %s line stroke gradient in user space', (align) => {
  const path = new PathBuilder().moveTo(0, 0).lineTo(40, 0).build();
  const paint = {
    kind: 'gradient', paint: {
      kind: 'linear-gradient', units: 'bounds', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: [{ offset: 0, color: '#000' }, { offset: 1, color: '#fff' }],
    },
  } as const;
  const svg = serializeSvg([{ ...square({ paint: { ...paint, paint: { ...paint.paint, stops: [...paint.paint.stops] } }, width: { px: 4 }, align }), path }]);
  expect(svg).toMatch(/<linearGradient [^>]*gradientUnits="userSpaceOnUse"[^>]*x2="40"/);
});

it('pads an outer mask for the stroke reach when the path is scaled down', () => {
  const { svg } = written({ paint: ink, width: { px: 4 }, align: 'outer' });
  const mask = svg.match(/<mask [^>]+>/)?.[0];
  expect(Number(mask?.match(/\bx="([^"]+)"/)?.[1])).toBeLessThanOrEqual(-40000);
});
