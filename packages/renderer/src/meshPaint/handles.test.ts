import { describe, it, expect } from 'vitest';
import { meshGuides, meshHandlePoints, meshHandles, moveMeshHandle, type MeshHandle } from './handles';
import { meshFromStops, meshStops, seedMeshPatch, type MeshGradientPaint } from './meshPaint';
import { evalPatch, patchPoints, type MeshPatch, type MeshPoint } from './surface';

/** A straight-edged square patch over `[x0, x0+1] × [0, 1]`, controls at the thirds. */
function square(x0 = 0): MeshPatch {
  const corners: MeshPoint[] = [
    { x: x0, y: 0 }, { x: x0 + 1, y: 0 }, { x: x0 + 1, y: 1 }, { x: x0, y: 1 },
  ];
  const points: MeshPoint[] = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    points.push(
      a,
      { x: a.x + (b.x - a.x) / 3, y: a.y + (b.y - a.y) / 3 },
      { x: a.x + (2 * (b.x - a.x)) / 3, y: a.y + (2 * (b.y - a.y)) / 3 },
    );
  }
  return { points: patchPoints(points), colors: ['#f00', '#0f0', '#00f', '#ff0'] };
}

/** The same square as a flat tensor patch, interior in PDF's order. */
function tensor(): MeshPatch {
  return {
    ...square(),
    points: patchPoints([
      ...square().points,
      { x: 1 / 3, y: 1 / 3 }, { x: 2 / 3, y: 1 / 3 },
      { x: 2 / 3, y: 2 / 3 }, { x: 1 / 3, y: 2 / 3 },
    ]),
  };
}

function mesh(...patches: MeshPatch[]): MeshGradientPaint {
  return { kind: 'mesh-gradient', patches, units: 'local' };
}

function handleAt(handles: readonly MeshHandle[], kind: MeshHandle['kind'], x: number, y: number): MeshHandle {
  const hit = handles.find((h) => h.kind === kind && Math.abs(h.at.x - x) < 1e-9 && Math.abs(h.at.y - y) < 1e-9);
  if (!hit) throw new Error(`no ${kind} handle at ${x},${y}`);
  return hit;
}

describe('meshHandles', () => {
  it('gives a Coons patch four corners and eight edge controls', () => {
    const handles = meshHandles(mesh(square()));
    expect(handles.filter((h) => h.kind === 'corner')).toHaveLength(4);
    expect(handles.filter((h) => h.kind === 'control')).toHaveLength(8);
    expect(handles.filter((h) => h.kind === 'interior')).toHaveLength(0);
  });

  it('adds the four interior points of a tensor patch', () => {
    const handles = meshHandles(mesh(tensor()));
    expect(handles.filter((h) => h.kind === 'interior')).toHaveLength(4);
  });

  it('merges the points two patches share into one handle', () => {
    // Two bands side by side share an edge: two corners and its two controls.
    const handles = meshHandles(mesh(square(0), square(1)));
    expect(handles.filter((h) => h.kind === 'corner')).toHaveLength(6);
    expect(handles.filter((h) => h.kind === 'control')).toHaveLength(14);
    expect(handleAt(handles, 'corner', 1, 0).refs).toHaveLength(2);
  });

  it('keeps two points of one patch apart when one is moved onto the other', () => {
    const before = meshHandles(mesh(square()));
    const first = before.find((h) => h.id === '0:1')!;
    const second = before.find((h) => h.id === '0:2')!;
    const after = meshHandles(moveMeshHandle(mesh(square()), first, second.at));
    expect(after.map((h) => h.id)).toEqual(before.map((h) => h.id));
    expect(after.every((h) => h.refs.length === 1)).toBe(true);
  });

  it('skips a patch that cannot be evaluated', () => {
    // A document can hold a patch its type refuses.
    const broken = { points: square().points.slice(0, 5), colors: square().colors } as unknown as MeshPatch;
    expect(meshHandles(mesh(broken))).toHaveLength(0);
  });

  it('gives every handle an id that survives the handle moving', () => {
    const before = meshHandles(mesh(square()));
    const corner = handleAt(before, 'corner', 1, 1);
    const after = meshHandles(moveMeshHandle(mesh(square()), corner, { x: 3, y: 4 }));
    expect(after.map((h) => h.id)).toEqual(before.map((h) => h.id));
  });
});

describe('moveMeshHandle', () => {
  it('moves a control point alone', () => {
    const m = mesh(square());
    const control = handleAt(meshHandles(m), 'control', 1 / 3, 0);
    const next = moveMeshHandle(m, control, { x: 0.3, y: -0.5 });
    expect(next.patches[0].points[1]).toEqual({ x: 0.3, y: -0.5 });
    expect(next.patches[0].points.filter((_, i) => i !== 1)).toEqual(square().points.filter((_, i) => i !== 1));
  });

  it('carries a corner’s two edge controls with it', () => {
    const m = mesh(square());
    const next = moveMeshHandle(m, handleAt(meshHandles(m), 'corner', 0, 0), { x: -1, y: -2 });
    const p = next.patches[0].points;
    expect(p[0]).toEqual({ x: -1, y: -2 });
    expect(p[1]).toEqual({ x: 1 / 3 - 1, y: -2 });
    // The control returning to corner 0 closes the walk, at index 11.
    expect(p[11].x).toBe(-1);
    expect(p[11].y).toBeCloseTo(1 / 3 - 2, 12);
    expect(p[4]).toEqual(square().points[4]);
  });

  it('carries the interior point nearest the corner in a tensor patch', () => {
    // Corner 1 is (1,0); its interior neighbor is the second trailing point, p12.
    const m = mesh(tensor());
    const next = moveMeshHandle(m, handleAt(meshHandles(m), 'corner', 1, 0), { x: 2, y: 0 });
    const p = next.patches[0].points;
    expect(p[13]).toEqual({ x: 2 / 3 + 1, y: 1 / 3 });
    expect(p[15]).toEqual(tensor().points[15]);
  });

  it('moves a shared corner in every patch so the mesh does not tear', () => {
    const m = mesh(square(0), square(1));
    const next = moveMeshHandle(m, handleAt(meshHandles(m), 'corner', 1, 1), { x: 1.5, y: 1.5 });
    expect(next.patches[0].points[6]).toEqual({ x: 1.5, y: 1.5 });
    expect(next.patches[1].points[9]).toEqual({ x: 1.5, y: 1.5 });
    // And the surfaces still meet along the shared edge.
    for (const t of [0.25, 0.5, 0.75]) {
      const a = evalPatch(next.patches[0], 1, t);
      const b = evalPatch(next.patches[1], 0, t);
      expect(a.x).toBeCloseTo(b.x, 9);
      expect(a.y).toBeCloseTo(b.y, 9);
    }
  });

  it('reshapes the painted surface', () => {
    const m = seedMeshPatch('#3366ccff');
    const handles = meshHandles(m);
    const before = evalPatch(m.patches[0], 0.5, 0.5);
    const next = moveMeshHandle(m, handles.find((h) => h.kind === 'corner')!, { x: -1, y: -1 });
    const after = evalPatch(next.patches[0], 0.5, 0.5);
    expect(after.x).toBeLessThan(before.x);
    expect(after.y).toBeLessThan(before.y);
  });

  it('leaves the input untouched and keeps colors, units and space', () => {
    const m: MeshGradientPaint = meshFromStops({ stops: ['#000', '#fff'], interpolate: 'oklch' });
    const snapshot = JSON.stringify(m);
    const next = moveMeshHandle(m, meshHandles(m)[0], { x: 9, y: 9 });
    expect(JSON.stringify(m)).toBe(snapshot);
    expect(next.units).toBe('bounds');
    expect(next.interpolate).toBe('oklch');
    expect(next.patches[0].colors).toEqual(m.patches[0].colors);
  });
});

describe('meshGuides', () => {
  it('draws each patch’s four edges as cubic control polygons', () => {
    const { edges } = meshGuides(mesh(square()));
    expect(edges).toHaveLength(4);
    const p = square().points;
    expect(edges[0]).toEqual([p[0], p[1], p[2], p[3]]);
    // The last edge closes the walk back onto corner 0.
    expect(edges[3]).toEqual([p[9], p[10], p[11], p[0]]);
  });

  it('draws an arm from each corner to each point it carries', () => {
    const { arms } = meshGuides(mesh(tensor()));
    // Two edge controls and one interior point per corner.
    expect(arms).toHaveLength(12);
    const p = tensor().points;
    expect(arms).toContainEqual([p[3], p[13]]);
    expect(arms).toContainEqual([p[9], p[15]]);
  });

  it('reads the stops of a mesh of 600,000 patches without overflowing the call stack', () => {
    const one = meshFromStops({ stops: ['#000000ff', '#ffffffff'] });
    const stops = meshStops({ ...one, patches: Array.from({ length: 600_000 }, () => one.patches[0]!) });
    expect(stops).toEqual([{ offset: 0, color: '#000000ff' }, { offset: 1, color: '#ffffffff' }]);
  });
});

describe('mesh handles along a seam', () => {
  /** `square(x0)` with both controls of the edge at `edge` (its first point's index) at that edge's midpoint. */
  function pinched(x0: number, edge: number): MeshPatch {
    const p = [...square(x0).points];
    const a = p[edge];
    const b = p[(edge + 3) % 12];
    p[edge + 1] = p[edge + 2] = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    return { ...square(x0), points: patchPoints(p) };
  }

  it('pairs coincident controls of a seam two patches walk in opposite directions end to end', () => {
    // The left patch walks the shared edge x=1 upward from index 3, the right one downward from index 9.
    const m = mesh(pinched(0, 3), pinched(1, 9));
    const nearBottom = meshHandles(m).find((h) => h.refs.some((r) => r.patch === 0 && r.index === 4))!;
    expect(nearBottom.refs).toEqual([{ patch: 0, index: 4 }, { patch: 1, index: 11 }]);
    const moved = moveMeshHandle(m, nearBottom, { x: 1.2, y: 0.3 });
    for (const t of [0.25, 0.5, 0.75]) {
      const left = evalPatch(moved.patches[0], 1, t);
      const right = evalPatch(moved.patches[1], 0, t);
      expect(left.x).toBeCloseTo(right.x, 12);
      expect(left.y).toBeCloseTo(right.y, 12);
    }
  });

  it('keeps distinct points apart far from the origin', () => {
    const far = (p: MeshPatch): MeshPatch => ({ ...p, points: patchPoints(p.points.map((q) => ({ x: q.x * 0.5 + 1e9, y: q.y * 0.5 }))) });
    expect(meshHandles(mesh(far(square(0)), far(square(1))))).toHaveLength(meshHandles(mesh(square(0), square(1))).length);
  });

  it('lists exactly the points moving a handle writes', () => {
    const m = mesh(square(0), square(1), tensor());
    for (const handle of meshHandles(m)) {
      const moved = moveMeshHandle(m, handle, { x: handle.at.x + 5, y: handle.at.y + 7 });
      const changed = m.patches.flatMap((p, patch) => p.points.flatMap((q, index) => (moved.patches[patch].points[index] === q ? [] : [`${patch}:${index}`])));
      expect(meshHandlePoints(m, handle).map((r) => `${r.patch}:${r.index}`).sort()).toEqual(changed.sort());
    }
  });

  it("carries a corner's controls by the step from where the mesh has it when a handle is reused", () => {
    const m = mesh(square());
    const corner = handleAt(meshHandles(m), 'corner', 0, 0);
    const once = moveMeshHandle(m, corner, { x: 10, y: 0 });
    const twice = moveMeshHandle(once, corner, { x: 11, y: 0 });
    expect(twice.patches[0].points[1].x).toBeCloseTo(m.patches[0].points[1].x + 11, 12);
  });
});

it('keeps coincident edge controls separate when the rest of the cubic differs', () => {
  const right = square(1);
  const paint = mesh(square(), { ...right, points: patchPoints(right.points.map((p, i) => i === 10 ? { ...p, x: 1.1 } : p)) });
  const handle = meshHandles(paint).find((h) => h.id === '0:4')!;
  expect(handle.refs).toHaveLength(1);
  expect(moveMeshHandle(paint, handle, { x: 0.9, y: 0.3 }).patches[1]).toEqual(paint.patches[1]);
});

it.each([false, true])('keeps differently spaced straight seams welded when reversed is %s', (reversed) => {
  const left = square();
  const right = square(1);
  const points = [...right.points];
  points[10] = { x: 1, y: 0.75 };
  points[11] = { x: 1, y: 0.25 };
  const second = reversed ? points : [points[0], ...points.slice(1).reverse()];
  const paint = mesh(left, { ...right, points: patchPoints(second) });
  const seam = (value: MeshGradientPaint) => {
    const l = value.patches[0].points.slice(3, 7);
    const r = value.patches[1].points;
    expect(l).toEqual(reversed ? [r[0], r[11], r[10], r[9]] : r.slice(0, 4));
  };
  const handles = meshHandles(paint);
  const corner = handleAt(handles, 'corner', 1, 0);
  const control = handleAt(handles, 'control', 1, 1 / 3);
  expect(control.refs).toHaveLength(2);
  expect(meshHandlePoints(paint, corner)).toContainEqual({ patch: 1, index: reversed ? 10 : 2 });
  const moved = moveMeshHandle(paint, corner, { x: 0.8, y: 0 });
  seam(moved);
  seam(moveMeshHandle(moved, control, { x: 1.2, y: 0.4 }));
  seam(moveMeshHandle(paint, control, { x: 0.8, y: 0.4 }));
});

it('keeps coincident tensor interiors independently editable', () => {
  expect(meshHandles(mesh(tensor(), tensor())).filter((h) => h.kind === 'interior')).toHaveLength(8);
});

it('skips a retained corner’s carried points when its patch disappears or becomes invalid', () => {
  const handle = handleAt(meshHandles(mesh(square(), square(3))), 'corner', 3, 0);
  for (const paint of [mesh(square()), mesh(square(), { ...square(3), points: [] } as unknown as MeshPatch)]) {
    expect(meshHandlePoints(paint, handle)).toEqual(handle.refs);
    expect(moveMeshHandle(paint, handle, { x: 4, y: 1 })).toEqual(paint);
  }
});

it('moves welded corner copies without separating coincident seam controls', () => {
  const left = square();
  const right = square(1);
  const points = [...right.points];
  points[0] = { ...points[0], x: 1 + 5e-10 };
  points[11] = left.points[4];
  const paint = mesh(left, { ...right, points: patchPoints(points) });
  const handle = handleAt(meshHandles(paint), 'corner', 1, 0);
  const moved = moveMeshHandle(paint, handle, { x: 1.5, y: 0.5 });
  expect(moved.patches[0].points[4]).toEqual(moved.patches[1].points[11]);
});
