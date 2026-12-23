import { describe, it, expect } from 'vitest';
import { parseSvg } from './parse';
import { serializeSvg } from './serialize';
import { seedMeshPatch } from '@weasel-js/core/mesh';
import type { SvgNode } from './types';

const MESH = seedMeshPatch('#e2574cff');

function meshSquare(paint: unknown = MESH): SvgNode[] {
  return [{
    kind: 'path',
    path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 },
    fill: { kind: 'gradient', paint },
  } as unknown as SvgNode];
}

function paintOf(svg: string): Record<string, unknown> {
  const nodes = parseSvg(svg).nodes as unknown as { fill?: { paint?: Record<string, unknown> } }[];
  const paint = nodes[0].fill?.paint;
  if (!paint) throw new Error('no paint parsed');
  return paint;
}

describe('mesh gradients in SVG', () => {
  it('writes the kind own def, with the namespace declared', () => {
    const warnings: string[] = [];
    const svg = serializeSvg(meshSquare(), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual([]);
    expect(svg).toContain('xmlns:wzl="urn:weasel-js:svg"');
    expect(svg).toContain('<wzl:meshGradient id="grad0"');
    expect(svg).toContain('<wzl:patch points="');
  });

  it('carries a paint fallback, so a foreign viewer paints flat', () => {
    expect(serializeSvg(meshSquare())).toContain('fill="url(#grad0) #e2574c"');
  });

  it('round-trips every point and color', () => {
    const back = paintOf(serializeSvg(meshSquare())) as unknown as typeof MESH;
    expect(back.kind).toBe('mesh-gradient');
    expect(back.units).toBe('bounds');
    expect(back.patches).toHaveLength(1);
    expect(back.patches[0].colors).toEqual(MESH.patches[0].colors);
    back.patches[0].points.forEach((p, i) => {
      expect(p.x).toBeCloseTo(MESH.patches[0].points[i].x, 4);
      expect(p.y).toBeCloseTo(MESH.patches[0].points[i].y, 4);
    });
  });

  it('round-trips a screen-fixed or node-local mesh in its own space, not the world', () => {
    for (const units of ['screen', 'local', 'world'] as const) {
      expect(paintOf(serializeSvg(meshSquare({ ...MESH, units }))).units).toBe(units);
    }
    const { units: _u, ...unstated } = MESH;
    expect(paintOf(serializeSvg(meshSquare(unstated))).units).toBe('screen');
  });

  it('round-trips corner colors written in functional notation', () => {
    const colors = ['rgb(255, 0, 0)', 'oklch(0.7 0.1 30)', 'hsl(120 50% 50% / 0.5)', '#fff'];
    const mesh = { ...MESH, patches: [{ ...MESH.patches[0], colors }] };
    const back = paintOf(serializeSvg(meshSquare(mesh))) as unknown as typeof MESH;
    expect(back.patches[0].colors).toEqual(colors);
  });

  it('reads the space-separated colors of a file written before the separator was `;`', () => {
    const svg = serializeSvg(meshSquare()).replace(/colors="([^"]+)"/, (_, c: string) => `colors="${c.split(';').join(' ')}"`);
    expect((paintOf(svg) as unknown as typeof MESH).patches[0].colors).toEqual(MESH.patches[0].colors);
  });

  it('round-trips the blend space', () => {
    const svg = serializeSvg(meshSquare({ ...MESH, interpolate: 'oklch' }));
    expect(svg).toContain('interpolate="oklch"');
    expect(paintOf(svg).interpolate).toBe('oklch');
  });

  it('drops a patch whose point count is not a patch, and says so', () => {
    const svg = serializeSvg(meshSquare()).replace(/points="[^"]+"/, 'points="0,0 1,1"');
    expect(parseSvg(svg).warnings.join(' ')).toContain('wzl:patch');
  });

  it('drops a patch with a point missing a coordinate, and says so', () => {
    const svg = serializeSvg(meshSquare()).replace(/points="(\S+) /, 'points="10, ');
    expect(svg).toContain('points="10, ');
    const parsed = parseSvg(svg);
    expect(parsed.warnings.join(' ')).toContain('wzl:patch');
    expect((parsed.nodes[0] as { fill: unknown }).fill).toEqual({ kind: 'solid', color: '#e2574c' });
  });

  it('drops a patch with a color that does not parse, and says so', () => {
    const svg = serializeSvg(meshSquare()).replace(/colors="([^"]+)"/, 'colors="red;red;red;bogus"');
    const parsed = parseSvg(svg);
    expect(parsed.warnings.join(' ')).toContain("'bogus'");
    expect((parsed.nodes[0] as { fill: unknown }).fill).toEqual({ kind: 'solid', color: '#e2574c' });
  });

  it.each(['wzl', 'WZL'])('takes the fallback color for a mesh under %s bound to another namespace', (prefix) => {
    const svg = serializeSvg(meshSquare()).replaceAll('wzl:', `${prefix}:`)
      .replace('xmlns:wzl="urn:weasel-js:svg"', `xmlns:${prefix}="urn:other"`);
    expect((parseSvg(svg).nodes[0] as { fill: unknown }).fill).toEqual({ kind: 'solid', color: '#e2574c' });
  });

  it('takes the fallback color when every patch is unreadable', () => {
    const svg = serializeSvg(meshSquare()).replace(/points="[^"]+"/, 'points="0,0"');
    // Nothing left to model, so the reference resolves to nothing and the
    // fallback color beside it is what paints.
    const node = parseSvg(svg).nodes[0] as { fill: unknown };
    expect(node.fill).toEqual({ kind: 'solid', color: '#e2574c' });
  });
});
