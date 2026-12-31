import { describe, it, expect } from 'vitest';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import '@weasel-js/paint-kinds/mesh';
import { patchPoints, seedMeshPatch } from '@weasel-js/renderer/mesh';
import { registerNodeShape } from '@weasel-js/core';
import { boundsOfPath, rotateAboutPoint, type Path, poseFrameOf } from '@weasel-js/geom';
import { COLOR_SPACES } from '@weasel-js/paint';
import { svgNodesFromKit, type SvgKitPose } from '../export/fromKit';
import { applyMatrix, parseTransform } from '../geometry/transform';
import type { Matrix, SvgGroupNode, SvgNode, SvgPathNode } from '../types';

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

const centerOf = (path: Path): [number, number] => {
  const b = boundsOfPath(path);
  return [b.x + b.width / 2, b.y + b.height / 2];
};
type Point = { x: number; y: number };
const pointsOf = (fill: unknown): Point[] => (fill as { paint: typeof MESH }).paint.patches.flatMap((p) => [...p.points]);
const colorsOf = (fill: unknown) => (fill as { paint: typeof MESH }).paint.patches.map((p) => p.colors);
const expectPoints = (got: readonly Point[], want: readonly Point[]): void => {
  expect(got).toHaveLength(want.length);
  got.forEach((p, i) => { expect(p.x).toBeCloseTo(want[i].x, 3); expect(p.y).toBeCloseTo(want[i].y, 3); });
};

describe('a mesh gradient under a transform', () => {
  const leafOf = (nodes: readonly SvgNode[]): SvgPathNode => (nodes[0].kind === 'group' ? leafOf(nodes[0].children) : nodes[0] as SvgPathNode);
  const TRANSFORMS = ['translate(100 0)', 'rotate(30)', 'rotate(90)', 'skewX(20)', 'scale(-1 1)', 'scale(3 0.5)'];
  /** Where each point of the seed mesh, on the 10-unit square, lands. */
  const landed = (transform: string): Point[] => pointsOf({ paint: MESH }).map((p) => applyMatrix(parseTransform(transform), p.x * 10, p.y * 10));
  const inWorld = { ...MESH, units: 'world' as const, patches: MESH.patches.map((p) => ({ ...p, points: patchPoints(p.points.map((q) => ({ x: q.x * 10, y: q.y * 10 }))) })) };

  it.each(TRANSFORMS)('in user space, moves with the shape it fills under %s', (transform) => {
    const svg = serializeSvg(meshSquare(inWorld)).replace('<path ', `<path transform="${transform}" `);
    const leaf = leafOf(parseSvg(svg).nodes);
    const turn = leaf.rotation ? rotateAboutPoint(...centerOf(leaf.path), leaf.rotation) : [1, 0, 0, 1, 0, 0] as const;
    expectPoints(pointsOf(leaf.fill).map((p) => applyMatrix(turn as Matrix, p.x, p.y)), landed(transform));
    expect(colorsOf(leaf.fill)).toEqual(MESH.patches.map((p) => p.colors));
  });

  it.each(TRANSFORMS)('in user space, set on a group under %s, moves with what inherits it', (transform) => {
    const [def] = /<wzl:meshGradient[\s\S]*<\/wzl:meshGradient>/.exec(serializeSvg(meshSquare(inWorld)))!;
    const { nodes } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzl="urn:weasel-js:svg"><defs>${def}</defs><g fill="url(#grad0)" transform="${transform}"><path d="M0 0H10V10H0Z"/></g></svg>`);
    const group = nodes[0] as SvgGroupNode;
    expectPoints(pointsOf(group.fill), landed(transform));
    expectPoints(pointsOf(leafOf(nodes).fill), landed(transform));
  });

  it.each(TRANSFORMS)('sized to its shape, lands where its shape takes it under %s', (transform) => {
    const svg = serializeSvg(meshSquare()).replace(/(<path [^>]*)\/>/, `<g transform="${transform}">$1/></g>`);
    const leaf = leafOf(parseSvg(svg).nodes);
    const b = boundsOfPath(leaf.path);
    const { units } = (leaf.fill as unknown as { paint: typeof MESH }).paint;
    const drawn = pointsOf(leaf.fill).map((p) => (units === 'bounds' ? { x: b.x + p.x * b.width, y: b.y + p.y * b.height } : p));
    expectPoints(drawn, landed(transform));
  });

  it('in the document\'s space, stays put on a turned node a painter of the app\'s own draws', () => {
    const release = registerNodeShape<unknown, SvgKitPose>({
      id: 'test:mesh', matches: (node) => (node.kind as string) === 'mesh-blob',
      paint: (_node, pose) => [{ kind: 'path', path: { kind: 'rect', x: pose.x, y: pose.y, width: pose.width, height: pose.height }, fill: { paint: inWorld as never } }],
    });
    try {
      const pose = { x: 10, y: 20, width: 40, height: 20, rotation: 0.5 };
      const [out] = svgNodesFromKit({ roots: ['a'], childrenOf: () => [], get: () => ({ kind: 'mesh-blob', data: {}, pose }) });
      const frame = poseFrameOf(pose)!;
      expectPoints(pointsOf(leafOf([out!]).fill).map((p) => applyMatrix(frame as Matrix, p.x, p.y)), pointsOf({ paint: inWorld }));
    } finally {
      release();
    }
  });
});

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
    for (const interpolate of COLOR_SPACES.filter((space) => space !== 'rgb')) {
      const svg = serializeSvg(meshSquare({ ...MESH, interpolate }));
      expect(svg).toContain(`interpolate="${interpolate}"`);
      expect(paintOf(svg).interpolate).toBe(interpolate);
    }
    // One there is none of is drawn, and so written, as OKLab.
    expect(paintOf(serializeSvg(meshSquare({ ...MESH, interpolate: 'none such' }))).interpolate).toBe('oklab');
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
