import { describe, it, expect } from 'vitest';
import { createGLRecorder, recordedPaintTextures } from '@weasel-js/renderer/testing/glRecorder';
import { getPaintKind, listGradientKinds, listPaintKinds, withPaintKind } from '@weasel-js/paint-kinds';
import { paintToLocalUnits, paintToBoundsUnits } from '@weasel-js/renderer';
import { seedMeshPatch, isMeshGradientPaint, meshGradientXml, patchPoints, MESH_GRADIENT_KIND } from '@weasel-js/renderer/mesh';
import type { MeshGradientPaint } from '@weasel-js/renderer/mesh';
import { MESH_BAKE_SIZE } from '@weasel-js/renderer/mesh';
import '@weasel-js/paint-kinds/mesh';
import type { Paint } from '@weasel-js/paint';
import type { PaintBindContext } from '@weasel-js/renderer';

const BOX = { x: 10, y: 20, width: 200, height: 100 };

const entry = () => getPaintKind(MESH_GRADIENT_KIND)!;

function scaling(k: number) {
  return new Float32Array([k, 0, 0, 0, k, 0, 0, 0, 1]) as unknown as ReturnType<PaintBindContext['spaceInverse']>;
}

function bindContext(deviceScale = 1): {
  ctx: PaintBindContext;
  release: () => void;
  gl: WebGL2RenderingContext;
  calls: () => string[];
  argsOf: (name: string) => readonly unknown[][];
} {
  const rec = createGLRecorder();
  const releases: Array<() => void> = [];
  const ctx: PaintBindContext = {
    alpha: 1,
    spaceInverse: () => scaling(1),
    spaceToDevice: () => scaling(deviceScale),
    maxTextureSize: 16384,
    resources: { onRelease: (fn) => { releases.push(fn); } },
    ramp: () => ({ texture: { kind: 'texture' }, row: 0 }),
    ...recordedPaintTextures(rec.gl),
  };
  return {
    ctx,
    release: () => { for (const fn of releases.splice(0)) fn(); },
    gl: rec.gl,
    calls: () => rec.calls.map((c) => c.name),
    argsOf: (name) => rec.calls.filter((c) => c.name === name).map((c) => [...c.args]),
  };
}

describe('the mesh-gradient kind', () => {
  it('is registered, so an editor kind bar lists it', () => {
    expect(listPaintKinds().map((e) => e.id)).toContain(MESH_GRADIENT_KIND);
    expect(entry().label).toBe('Mesh');
  });

  it('seeds a patch from a color rather than a rectangle', () => {
    const seeded = entry().seed('#3fb08cff') as unknown as MeshGradientPaint;
    expect(isMeshGradientPaint(seeded as unknown as Paint)).toBe(true);
    expect(seeded.patches).toHaveLength(1);
    expect(seeded.patches[0].points).toHaveLength(12);
    expect(seeded.units).toBe('bounds');
    // The edges bow, so the seed is visibly a mesh.
    const straight = seeded.patches[0].points.every((p) => p.x === 0 || p.x === 1 || p.y === 0 || p.y === 1);
    expect(straight).toBe(false);
  });

  it('shows the first corner color, which is what a fallback swatch reads', () => {
    expect(entry().colorOf(seedMeshPatch('#123456ff') as unknown as Paint)).toBe('#123456ff');
  });

  it('round-trips through the pose frame and back', () => {
    const mesh = seedMeshPatch('#ff0000ff') as unknown as Paint;
    const posed = paintToLocalUnits(mesh, BOX) as unknown as MeshGradientPaint;
    expect(posed.units).toBe('local');
    expect(posed.patches[0].points[0]).toEqual({ x: 10, y: 20 });

    const back = paintToBoundsUnits(posed as unknown as Paint, BOX) as unknown as MeshGradientPaint;
    expect(back.units).toBe('bounds');
    const before = (mesh as unknown as MeshGradientPaint).patches[0].points;
    back.patches[0].points.forEach((p, i) => {
      expect(p.x).toBeCloseTo(before[i].x, 10);
      expect(p.y).toBeCloseTo(before[i].y, 10);
    });
  });

  it('writes a private-namespace def carrying every point in full', () => {
    const mesh = seedMeshPatch('#ff0000ff');
    const xml = meshGradientXml('grad0', mesh);
    expect(xml).toContain('<wzl:meshGradient id="grad0" gradientUnits="objectBoundingBox">');
    expect(xml).toContain('<wzl:patch points="');
    // Twelve points, so a reader never has to infer a shared edge.
    const points = /points="([^"]+)"/.exec(xml)![1].split(' ');
    expect(points).toHaveLength(12);
    const colors = /colors="([^"]+)"/.exec(xml)![1].split(';');
    expect(colors).toHaveLength(4);
    expect(colors[0]).toBe('#ff0000ff');
  });

  it('seeds four corners that differ, so switching kind is visible', () => {
    const seeded = entry().seed('#0fb5a8ff') as unknown as MeshGradientPaint;
    const colors = seeded.patches[0].colors;
    expect(colors[0]).toBe('#0fb5a8ff');
    expect(new Set(colors).size).toBe(4);
  });

  it('keeps a translucent seed translucent through the OKLCh shift', () => {
    const seeded = entry().seed('#0fb5a880') as unknown as MeshGradientPaint;
    for (const c of seeded.patches[0].colors) {
      expect(c).toMatch(/^#[0-9a-f]{6}80$/);
    }
  });

  it('names a non-default blend space in the def', () => {
    const mesh = { ...seedMeshPatch('#ff0000ff'), interpolate: 'oklch' as const };
    expect(meshGradientXml('grad0', mesh)).toContain('interpolate="oklch"');
    expect(meshGradientXml('grad0', { ...mesh, interpolate: 'rgb' })).not.toContain('interpolate=');
  });

  it('escapes an id and colors that hold XML markup', () => {
    const xml = meshGradientXml('A&"B', seedMeshPatch('#ff0000ff'));
    expect(xml).toContain('id="A&amp;&quot;B"');
    expect(new DOMParser().parseFromString(xml.replace(/wzl:/g, ''), 'application/xml')
      .getElementsByTagName('parsererror')).toHaveLength(0);
  });

  it('keeps a mesh far smaller than a millionth of a unit apart from a line', () => {
    const seed = seedMeshPatch('#ff0000ff');
    const tiny = { ...seed, units: 'local' as const, patches: seed.patches.map((p) => ({ ...p, points: patchPoints(p.points.map((q) => ({ x: q.x * 4e-7, y: q.y }))) })) };
    const xs = /points="([^"]+)"/.exec(meshGradientXml('g', tiny))![1].split(' ').map((pair) => Number(pair.split(',')[0]));
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(3e-7);
  });
});

describe('binding a mesh paint', () => {
  it('uploads the bake once and reuses it for the same paint', () => {
    const { ctx, calls } = bindContext();
    const mesh = seedMeshPatch('#ff0000ff') as unknown as Paint;

    expect(entry().bind!(ctx, mesh)).not.toBeNull();
    const first = calls().filter((n) => n === 'texImage2D').length;
    expect(first).toBe(1);

    entry().bind!(ctx, mesh);
    expect(calls().filter((n) => n === 'texImage2D').length).toBe(1);
  });

  const posedMesh = () => paintToLocalUnits(seedMeshPatch('#ff0000ff') as unknown as Paint, BOX);
  const uploadedSides = (argsOf: (name: string) => readonly unknown[][]) =>
    argsOf('texImage2D').map((args) => args[3]);

  it('sizes the bake from the device pixels the paint covers', () => {
    // The seed bows past its box, so the mesh is a little over 200 wide.
    const small = bindContext(1);
    entry().bind!(small.ctx, posedMesh());
    expect(uploadedSides(small.argsOf)).toEqual([256]);

    const large = bindContext(4);
    entry().bind!(large.ctx, posedMesh());
    expect(uploadedSides(large.argsOf)).toEqual([1024]);
  });

  it('reuses one bake while the node carrying a bounds-relative mesh moves', () => {
    const base = bindContext();
    let about: { x: number; y: number } | undefined;
    const ctx: PaintBindContext = { ...base.ctx, spaceInverse: (_units, at) => ((about = at && { x: at.x, y: at.y }), scaling(1)) };
    const source = seedMeshPatch('#ff0000ff') as unknown as Paint;

    entry().bind!(ctx, paintToLocalUnits(source, BOX));
    const first = about!;
    entry().bind!(ctx, paintToLocalUnits(source, { ...BOX, x: BOX.x + 50, y: BOX.y + 30 }));

    expect(base.argsOf('texImage2D')).toHaveLength(1);
    // The shared bake is measured from where this frame's mesh is, not the first one's.
    expect(about).toEqual({ x: first.x + 50, y: first.y + 30 });
  });

  it('bakes the same paint again at a new bucket, and reuses each bucket after', () => {
    let scale = 1;
    const { ctx, argsOf } = bindContext();
    const zooming: PaintBindContext = { ...ctx, spaceToDevice: () => scaling(scale) };
    const mesh = posedMesh();
    entry().bind!(zooming, mesh);
    scale = 1.05;
    entry().bind!(zooming, mesh);
    scale = 4;
    entry().bind!(zooming, mesh);
    scale = 1;
    entry().bind!(zooming, mesh);
    expect(uploadedSides(argsOf)).toEqual([256, 1024]);
  });

  it('frees every bake texture when the renderer releases its resources', () => {
    const { ctx, release, argsOf } = bindContext();
    const zooming = (k: number): PaintBindContext => ({ ...ctx, spaceToDevice: () => scaling(k) });
    const mesh = posedMesh();
    entry().bind!(zooming(1), mesh);
    entry().bind!(zooming(4), mesh);
    expect(argsOf('deleteTexture')).toHaveLength(0);
    release();
    expect(argsOf('deleteTexture')).toHaveLength(2);
    // A later draw bakes afresh rather than binding a freed texture.
    entry().bind!(zooming(1), mesh);
    expect(argsOf('texImage2D')).toHaveLength(3);
  });

  it('bakes at the default size when the paint cannot be measured on the device', () => {
    const { ctx, argsOf } = bindContext();
    const unmeasured: PaintBindContext = { ...ctx, spaceToDevice: () => null };
    entry().bind!(unmeasured, posedMesh());
    expect(uploadedSides(argsOf)).toEqual([MESH_BAKE_SIZE]);
  });

  it('clamps the bake, since a mesh is not a tile', () => {
    const { ctx, gl, argsOf } = bindContext();
    entry().bind!(ctx, seedMeshPatch('#ff0000ff') as unknown as Paint);
    const wraps = argsOf('texParameteri').filter(
      ([, name]) => name === gl.TEXTURE_WRAP_S || name === gl.TEXTURE_WRAP_T,
    );
    expect(wraps).toHaveLength(2);
    expect(wraps.every(([, , value]) => value === gl.CLAMP_TO_EDGE)).toBe(true);
  });

  it('declines a mesh with no drawable patch rather than painting a blank', () => {
    const { ctx } = bindContext();
    const empty = { kind: MESH_GRADIENT_KIND, patches: [] } as unknown as Paint;
    expect(entry().bind!(ctx, empty)).toBeNull();
  });

  it('declines when the paint space has no inverse', () => {
    const { ctx } = bindContext();
    const flattened: PaintBindContext = { ...ctx, spaceInverse: () => null };
    expect(entry().bind!(flattened, seedMeshPatch('#ff0000ff') as unknown as Paint)).toBeNull();
  });
});

describe('the mesh as a gradient kind', () => {
  const STOPS = [
    { offset: 0, color: '#ff0000ff' },
    { offset: 0.3, color: '#ffff00ff' },
    { offset: 1, color: '#0000ffff' },
  ];
  const LINEAR: Paint = {
    kind: 'linear-gradient',
    from: { x: 0, y: 0.5 },
    to: { x: 1, y: 0.5 },
    stops: STOPS,
    units: 'bounds',
    interpolate: 'oklch',
    opacity: 0.5,
  };
  const topEdge = (mesh: MeshGradientPaint) =>
    mesh.patches.map((p) => [p.points[0].x, p.points[3].x, ...p.colors]);

  it('is listed with the three stop gradients as a gradient kind', () => {
    expect(listGradientKinds().map((k) => k.id)).toEqual([
      'linear-gradient', 'radial-gradient', 'conic-gradient', MESH_GRADIENT_KIND,
    ]);
  });

  it('builds from a stop list as one patch per gap, so the ramp survives the switch', () => {
    const mesh = withPaintKind(LINEAR, MESH_GRADIENT_KIND) as unknown as MeshGradientPaint;
    expect(mesh.kind).toBe(MESH_GRADIENT_KIND);
    expect(mesh.units).toBe('bounds');
    expect(mesh.interpolate).toBe('oklch');
    expect(mesh.opacity).toBe(0.5);
    expect(topEdge(mesh)).toEqual([
      [0, 0.3, '#ff0000ff', '#ffff00ff', '#ffff00ff', '#ff0000ff'],
      [0.3, 1, '#ffff00ff', '#0000ffff', '#0000ffff', '#ffff00ff'],
    ]);
  });

  it('reads back as the stop list it was built from', () => {
    const mesh = withPaintKind(LINEAR, MESH_GRADIENT_KIND)!;
    const back = withPaintKind(mesh, 'linear-gradient') as { stops: unknown; interpolate?: string; opacity?: number };
    expect(back.stops).toEqual(STOPS);
    expect(back.interpolate).toBe('oklch');
    expect(back.opacity).toBe(0.5);
  });

  it('keeps the direction a hue goes through a mesh and back', () => {
    const mesh = withPaintKind({ ...LINEAR, hue: 'longer' } as Paint, MESH_GRADIENT_KIND)!;
    expect(withPaintKind(mesh, 'linear-gradient')).toMatchObject({ interpolate: 'oklch', hue: 'longer' });
  });

  it('reads a seeded mesh as its top edge, left to right', () => {
    const seed = seedMeshPatch('#ff0000ff');
    const back = withPaintKind(seed as unknown as Paint, 'radial-gradient') as { kind: string; stops: unknown };
    expect(back.kind).toBe('radial-gradient');
    expect(back.stops).toEqual([
      { offset: 0, color: seed.patches[0].colors[0] },
      { offset: 1, color: seed.patches[0].colors[1] },
    ]);
  });

  it('keeps geometry across a switch between two stop gradients', () => {
    const radial = withPaintKind(LINEAR, 'radial-gradient');
    expect(radial).toMatchObject({ kind: 'radial-gradient', center: { x: 0.5, y: 0.5 }, radius: 0.5 });
  });

  it('declines a paint that is not a gradient', () => {
    expect(withPaintKind({ kind: 'solid', color: '#fff' }, MESH_GRADIENT_KIND)).toBeUndefined();
  });
});
