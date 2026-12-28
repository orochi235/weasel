import { describe, it, expect } from 'vitest';
import { identity as affineIdentity } from '../affine';
import {
  aabbOfPoints,
  add,
  nearestPointOnLine,
  nearestPointOnSegment,
  nearestPointsRayLine,
  compose,
  cross,
  distance,
  dot,
  identity,
  intersectRayAabb,
  intersectRayPlane,
  invert,
  len,
  lerpPoint,
  distance2,
  lookAt,
  multiply,
  normalize,
  perspective,
  pointOnRay,
  quatConjugate,
  quatFromAxisAngle,
  quatMultiply,
  quatRotate,
  scale,
  sub,
  transformAabb,
  transformPoint,
  type Mat4,
  type Vec3,
} from './index';

function expectVecClose(a: Vec3, b: Vec3, digits = 6) {
  for (const axis of ['x', 'y', 'z'] as const) expect(a[axis]).toBeCloseTo(b[axis], digits);
}

function expectMatClose(a: Mat4, b: Mat4, digits = 6) {
  for (let i = 0; i < 16; i++) expect(a[i]).toBeCloseTo(b[i], digits);
}

describe('vector algebra', () => {
  it('adds, subtracts and scales componentwise', () => {
    expectVecClose(add({ x: 1, y: 2, z: 3 }, { x: 4, y: 5, z: 6 }), { x: 5, y: 7, z: 9 });
    expectVecClose(sub({ x: 4, y: 5, z: 6 }, { x: 1, y: 2, z: 3 }), { x: 3, y: 3, z: 3 });
    expectVecClose(scale({ x: 1, y: 2, z: 3 }, 2), { x: 2, y: 4, z: 6 });
  });

  it('computes dot, cross and length', () => {
    expect(dot({ x: 1, y: 2, z: 3 }, { x: 4, y: 5, z: 6 })).toBe(32);
    expectVecClose(cross({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: 1 });
    expect(len({ x: 3, y: 4, z: 0 })).toBe(5);
  });

  it('keeps the direction of a tiny vector', () => {
    expectVecClose(normalize({ x: 1e-10, y: 0, z: 0 }), { x: 1, y: 0, z: 0 });
    expectVecClose(normalize({ x: 0, y: 3e-200, z: 4e-200 }), { x: 0, y: 0.6, z: 0.8 });
    expectVecClose(normalize({ x: 0, y: 0, z: -5e-324 }), { x: 0, y: 0, z: -1 });
  });

  it('normalizes to unit length, and leaves a zero vector alone', () => {
    expectVecClose(normalize({ x: 0, y: 5, z: 0 }), { x: 0, y: 1, z: 0 });
    expectVecClose(normalize({ x: 0, y: 0, z: 0 }), { x: 0, y: 0, z: 0 });
  });
});

describe('perspective', () => {
  it('matches the textbook matrix at fov 90, square aspect', () => {
    const m = perspective(Math.PI / 2, 1, 1, 101);
    // f = 1 / tan(fov/2) = 1
    expect(m[0]).toBeCloseTo(1, 6);
    expect(m[5]).toBeCloseTo(1, 6);
    expect(m[10]).toBeCloseTo(-102 / 100, 6);
    expect(m[11]).toBeCloseTo(-1, 6);
    expect(m[14]).toBeCloseTo(-202 / 100, 6);
    expect(m[15]).toBeCloseTo(0, 6);
  });

  it('narrows x by the aspect ratio', () => {
    const square = perspective(Math.PI / 2, 1, 1, 100);
    const wide = perspective(Math.PI / 2, 2, 1, 100);
    expect(wide[0]).toBeCloseTo(square[0] / 2, 6);
    expect(wide[5]).toBeCloseTo(square[5], 6);
  });
});

describe('lookAt', () => {
  it('puts a target in front of the eye down -z', () => {
    const view = lookAt({ x: 0, y: 0, z: 5 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
    expectVecClose(transformPoint(view, { x: 0, y: 0, z: 0 }), { x: 0, y: 0, z: -5 });
  });

  it('keeps up pointing up', () => {
    const view = lookAt({ x: 0, y: 0, z: 5 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
    const above = transformPoint(view, { x: 0, y: 1, z: 0 });
    expect(above.y).toBeGreaterThan(0);
  });

  it('orients a tiny view the way it orients a unit one', () => {
    const tiny = lookAt({ x: 0, y: 0, z: 5e-10 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
    const unit = lookAt({ x: 0, y: 0, z: 5 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
    for (const i of [0, 1, 2, 4, 5, 6, 8, 9, 10]) expect(tiny[i]).toBeCloseTo(unit[i], 9);
  });

  it('has no orientation, and so no inverse, when up is parallel to the view to within rounding', () => {
    const view = lookAt({ x: 1e-13, y: 5, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
    expect(invert(view)).toBeNull();
  });
});

describe('matrix arithmetic', () => {
  it('multiplies by identity without change', () => {
    const m = perspective(1, 1.5, 0.1, 100);
    expectMatClose(multiply(m, identity()), m);
    expectMatClose(multiply(identity(), m), m);
  });

  it('inverts back to identity', () => {
    const m = multiply(
      perspective(1, 1.5, 0.1, 100),
      lookAt({ x: 3, y: 4, z: 5 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }),
    );
    const inv = invert(m);
    expect(inv).not.toBeNull();
    expectMatClose(multiply(m, inv!), identity(), 5);
  });

  it('returns null for a singular matrix', () => {
    const singular: Mat4 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    expect(invert(singular)).toBeNull();
  });

  it('inverts a uniformly tiny scale', () => {
    // Determinant 1e-16: an absolute floor calls this singular.
    const tiny: Mat4 = [1e-4, 0, 0, 0, 0, 1e-4, 0, 0, 0, 0, 1e-4, 0, 0, 0, 0, 1e-4];
    const inv = invert(tiny);
    expect(inv).not.toBeNull();
    expect(inv![0]).toBeCloseTo(1e4, 6);
    expectMatClose(multiply(tiny, inv!), identity(), 9);
  });

  it('inverts the cameras a 3D host builds, a deep frustum far off included', () => {
    for (const [near, far, d] of [[0.1, 1000, 10], [0.01, 1e5, 10], [1e-3, 1e6, 1e4]] as const) {
      const m = multiply(perspective(Math.PI / 4, 1.5, near, far), lookAt({ x: d, y: d / 2, z: d }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }));
      expect(invert(m), `near ${near}, far ${far}`).not.toBeNull();
    }
  });

  it('refuses a projection too ill-conditioned to invert, as the 2D invert does', () => {
    expect(invert(perspective(Math.PI / 4, 1, 1e-12, 1))).toBeNull();
  });

  it('refuses a scale too uneven to invert, as the 2D invert does', () => {
    expect(invert([1e6, 0, 0, 0, 0, 1e-7, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])).toBeNull();
  });

  it('inverts a far translation, which never costs an inverse its precision', () => {
    const m: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1e9, -1e9, 1e9, 1];
    const inv = invert(m);
    expect(inv).not.toBeNull();
    expect(inv![12]).toBeCloseTo(-1e9, 0);
  });

  it('rejects a large matrix whose determinant is cancellation', () => {
    const m: Mat4 = [
      1e6, 1e6, 0, 0,
      1e6, 1e6 + 1e-7, 0, 0,
      0, 0, 1e6, 0,
      0, 0, 0, 1e6,
    ];
    expect(invert(m)).toBeNull();
  });

  it('rejects a genuinely singular matrix at any magnitude', () => {
    const m: Mat4 = [1e6, 2e6, 0, 0, 2e6, 4e6, 0, 0, 0, 0, 1e6, 0, 0, 0, 0, 1e6];
    expect(invert(m)).toBeNull();
  });

  it('divides through a tiny w instead of dropping it', () => {
    // A far plane at 1e10 unprojects to w = 1e-10.
    const m = [...identity()] satisfies Mat4;
    m[15] = 1e-10;
    const p = transformPoint(m, { x: 1, y: 2, z: 3 });
    expectVecClose({ x: p.x / 1e10, y: p.y / 1e10, z: p.z / 1e10 }, { x: 1, y: 2, z: 3 });
  });

  it('composes position, rotation and scale', () => {
    const q = quatFromAxisAngle({ x: 0, y: 0, z: 1 }, Math.PI / 2);
    const m = compose({ x: 1, y: 2, z: 3 }, q, { x: 2, y: 2, z: 2 });
    // The x axis, scaled by 2 and turned a quarter turn about z, then translated.
    expectVecClose(transformPoint(m, { x: 1, y: 0, z: 0 }), { x: 1, y: 4, z: 3 }, 5);
  });
});

describe('intersectRayAabb', () => {
  const min: Vec3 = { x: -1, y: -1, z: -1 };
  const max: Vec3 = { x: 1, y: 1, z: 1 };

  it('hits a box dead ahead at the near face', () => {
    const t = intersectRayAabb({ origin: { x: 0, y: 0, z: 5 }, direction: { x: 0, y: 0, z: -1 } }, { min, max });
    expect(t).toBeCloseTo(4, 6);
  });

  it('misses a box off to the side', () => {
    expect(intersectRayAabb({ origin: { x: 5, y: 0, z: 5 }, direction: { x: 0, y: 0, z: -1 } }, { min, max })).toBeNull();
  });

  it('misses a box behind the ray', () => {
    expect(intersectRayAabb({ origin: { x: 0, y: 0, z: 5 }, direction: { x: 0, y: 0, z: 1 } }, { min, max })).toBeNull();
  });

  it('hits from inside the box at t=0', () => {
    const t = intersectRayAabb({ origin: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 0, z: -1 } }, { min, max });
    expect(t).toBeCloseTo(0, 6);
  });

  it('hits along a tiny, unnormalized direction', () => {
    const t = intersectRayAabb({ origin: { x: 0, y: 0, z: 5 }, direction: { x: 0, y: 0, z: -1e-10 } }, { min, max });
    expect(t).toBeCloseTo(4e10, -1);
  });

  it('hits along a slab boundary it runs parallel to', () => {
    const t = intersectRayAabb({ origin: { x: 1, y: 0, z: 5 }, direction: { x: 0, y: 0, z: -1 } }, { min, max });
    expect(t).toBeCloseTo(4, 6);
  });

  it('survives an axis-parallel ray that never enters a slab', () => {
    expect(intersectRayAabb({ origin: { x: 5, y: 0, z: 0 }, direction: { x: 0, y: 1, z: 0 } }, { min, max })).toBeNull();
  });
});

describe('intersectRayPlane', () => {
  it('hits the ground plane below the ray', () => {
    const t = intersectRayPlane({ origin: { x: 0, y: 5, z: 0 }, direction: { x: 0, y: -1, z: 0 } }, { x: 0, y: 1, z: 0 }, 0);
    expect(t).toBeCloseTo(5, 6);
  });

  it('hits along a tiny, unnormalized direction', () => {
    const t = intersectRayPlane({ origin: { x: 0, y: 5, z: 0 }, direction: { x: 0, y: -1e-10, z: 0 } }, { x: 0, y: 1, z: 0 }, 0);
    expect(t).toBeCloseTo(5e10, -1);
  });

  it('calls a ray parallel to within rounding parallel', () => {
    expect(
      intersectRayPlane({ origin: { x: 0, y: 5, z: 0 }, direction: { x: 1, y: -1e-13, z: 0 } }, { x: 0, y: 1, z: 0 }, 0),
    ).toBeNull();
  });

  it('returns null for a ray parallel to the plane', () => {
    expect(intersectRayPlane({ origin: { x: 0, y: 5, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, { x: 0, y: 1, z: 0 }, 0)).toBeNull();
  });

  it('returns null when the plane is behind the ray', () => {
    expect(intersectRayPlane({ origin: { x: 0, y: 5, z: 0 }, direction: { x: 0, y: 1, z: 0 } }, { x: 0, y: 1, z: 0 }, 0)).toBeNull();
  });
});
describe('transformAabb under a projection', () => {
  const viewProj = multiply(perspective(Math.PI / 2, 1, 0.1, 100), lookAt({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 1, z: 0 }));

  it('answers an infinite box when the box straddles the eye plane', () => {
    const box = transformAabb(viewProj, { min: { x: -1, y: -1, z: -5 }, max: { x: 1, y: 1, z: 5 } });
    expect(box.min).toEqual({ x: -Infinity, y: -Infinity, z: -Infinity });
    expect(box.max).toEqual({ x: Infinity, y: Infinity, z: Infinity });
  });

  it('bounds a box wholly in front of the eye', () => {
    const box = transformAabb(viewProj, { min: { x: -1, y: -1, z: -5 }, max: { x: 1, y: 1, z: -2 } });
    expect(box.max.x).toBeCloseTo(0.5, 9);
    expect(box.min.x).toBeCloseTo(-0.5, 9);
  });
});

describe('transformAabb', () => {
  const unit = {
    min: { x: -0.5, y: -0.5, z: -0.5 } as Vec3,
    max: { x: 0.5, y: 0.5, z: 0.5 } as Vec3,
  };

  it('translates a box without changing its size', () => {
    const box = transformAabb(
      compose({ x: 3, y: 0, z: -2 }, [0, 0, 0, 1], { x: 1, y: 1, z: 1 }),
      unit,
    );
    expect(box.min.x).toBeCloseTo(2.5, 9);
    expect(box.max.x).toBeCloseTo(3.5, 9);
    expect(box.max.z - box.min.z).toBeCloseTo(1, 9);
  });

  it('widens under rotation rather than rotating', () => {
    const spun = transformAabb(
      compose(
        { x: 0, y: 0, z: 0 },
        quatFromAxisAngle({ x: 0, y: 0, z: 1 }, Math.PI / 4),
        { x: 1, y: 1, z: 1 },
      ),
      unit,
    );
    expect(spun.max.x).toBeCloseTo(Math.SQRT1_2, 9);
    expect(spun.max.y).toBeCloseTo(Math.SQRT1_2, 9);
    expect(spun.max.z).toBeCloseTo(0.5, 9);
  });
});

describe('transformAabb of a box unbounded along an axis', () => {
  const slab = { min: { x: -1, y: -Infinity, z: -1 }, max: { x: 1, y: Infinity, z: 1 } };

  it('keeps the finite sides finite', () => {
    const at = compose({ x: 5, y: 7, z: 0 }, [0, 0, 0, 1], { x: 2, y: 1, z: 1 });
    expect(transformAabb(at, slab)).toEqual({ min: { x: 3, y: -Infinity, z: -1 }, max: { x: 7, y: Infinity, z: 1 } });
  });

  it('keeps its finite sides under a right-angle turn, which leaves rounding along them', () => {
    const turned = compose({ x: 0, y: 0, z: 0 }, quatFromAxisAngle({ x: 1, y: 0, z: 0 }, Math.PI / 2), { x: 1, y: 1, z: 1 });
    const { min, max } = transformAabb(turned, slab);
    expect([min.z, max.z, min.x, max.x]).toEqual([-Infinity, Infinity, -1, 1]);
    expect(min.y).toBeCloseTo(-1, 12);
    expect(max.y).toBeCloseTo(1, 12);
  });

  it('is unbounded along every axis the infinite side turns onto', () => {
    const turned = compose({ x: 0, y: 0, z: 0 }, quatFromAxisAngle({ x: 0, y: 0, z: 1 }, Math.PI / 4), { x: 1, y: 1, z: 1 });
    expect(transformAabb(turned, slab)).toEqual({ min: { x: -Infinity, y: -Infinity, z: -1 }, max: { x: Infinity, y: Infinity, z: 1 } });
  });

  it('ends at the vanishing point where a projection sees one side run off', () => {
    const viewProj = multiply(perspective(Math.PI / 2, 1, 0.1, 100), lookAt({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 1, z: 0 }));
    const box = transformAabb(viewProj, { min: { x: 1, y: 1, z: -Infinity }, max: { x: 2, y: 2, z: -2 } });
    expect(box.min.x).toBeCloseTo(0, 9);
    expect(box.max.x).toBeCloseTo(1, 9);
  });
});

describe('closest points', () => {
  it('pairs a skew ray and line along their common perpendicular', () => {
    const ray = { origin: { x: 0, y: 0, z: 0 }, direction: { x: 2, y: 0, z: 0 } };
    const r = nearestPointsRayLine(ray, { x: 3, y: 5, z: 3 }, { x: 0, y: 1, z: 1 });
    expectVecClose(r.onRay, { x: 3, y: 0, z: 0 });
    expectVecClose(r.onLine, { x: 3, y: 1, z: -1 });
    expect(r.t).toBeCloseTo(1.5, 9);
    expect(r.s).toBeCloseTo(-4, 9);
  });

  it('clamps the ray at its origin when the line lies behind it', () => {
    const ray = { origin: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } };
    const r = nearestPointsRayLine(ray, { x: -5, y: 0, z: 2 }, { x: 0, y: 1, z: 0 });
    expect(r.t).toBe(0);
    expectVecClose(r.onLine, { x: -5, y: 0, z: 2 });
  });

  it('pairs a parallel line with the ray origin', () => {
    const ray = { origin: { x: 1, y: 0, z: 0 }, direction: { x: 0, y: 0, z: 1 } };
    const r = nearestPointsRayLine(ray, { x: 4, y: 0, z: 9 }, { x: 0, y: 0, z: -3 });
    expect(r.t).toBe(0);
    expectVecClose(r.onRay, { x: 1, y: 0, z: 0 });
    expectVecClose(r.onLine, { x: 4, y: 0, z: 0 });
    for (const v of [r.t, r.s]) expect(Number.isFinite(v)).toBe(true);
  });

  it('clamps a segment at both ends', () => {
    const a = { x: 0, y: 0, z: 0 };
    const b = { x: 10, y: 0, z: 0 };
    expectVecClose(nearestPointOnSegment({ x: -3, y: 4, z: 0 }, a, b), a);
    expectVecClose(nearestPointOnSegment({ x: 13, y: 4, z: 0 }, a, b), b);
    expectVecClose(nearestPointOnSegment({ x: 6, y: 4, z: 1 }, a, b), { x: 6, y: 0, z: 0 });
    expectVecClose(nearestPointOnSegment({ x: 6, y: 4, z: 1 }, a, a), a);
  });

  it('projects onto an infinite line, unclamped', () => {
    expectVecClose(
      nearestPointOnLine({ x: -3, y: 4, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }),
      { x: -3, y: 0, z: 0 },
    );
  });

  it('measures, interpolates, and bounds points', () => {
    expect(distance({ x: 1, y: 2, z: 3 }, { x: 4, y: 6, z: 3 })).toBeCloseTo(5, 12);
    expect(distance2({ x: 1, y: 2, z: 3 }, { x: 4, y: 6, z: 3 })).toBe(25);
    expectVecClose(lerpPoint({ x: 0, y: 0, z: 0 }, { x: 4, y: 2, z: -2 }, 0.25), { x: 1, y: 0.5, z: -0.5 });
    expectVecClose(pointOnRay({ origin: { x: 1, y: 1, z: 1 }, direction: { x: 0, y: 2, z: 0 } }, 1.5), { x: 1, y: 4, z: 1 });
    const box = aabbOfPoints([{ x: 1, y: -2, z: 3 }, { x: -1, y: 5, z: 0 }]);
    expectVecClose(box!.min, { x: -1, y: -2, z: 0 });
    expectVecClose(box!.max, { x: 1, y: 5, z: 3 });
    expect(aabbOfPoints([])).toBeNull();
  });
});

describe('quaternions', () => {
  const qa = quatFromAxisAngle({ x: 0.3, y: 1, z: -0.2 }, 1.1);
  const qb = quatFromAxisAngle({ x: 1, y: -0.4, z: 0.5 }, -0.7);
  const v: Vec3 = { x: 0.8, y: -1.3, z: 2.1 };

  it('rotates as the matrix compose builds does', () => {
    expectVecClose(quatRotate(qa, v), transformPoint(compose({ x: 0, y: 0, z: 0 }, qa, { x: 1, y: 1, z: 1 }), v), 12);
  });

  it('multiplies to the rotation of b then a', () => {
    expectVecClose(quatRotate(quatMultiply(qa, qb), v), quatRotate(qa, quatRotate(qb, v)), 12);
  });

  it('undoes a rotation with its conjugate', () => {
    expectVecClose(quatRotate(quatConjugate(qa), quatRotate(qa, v)), v, 12);
  });
});

it('requires a fixed-size 3D matrix at the type boundary', () => {
  const accept = (matrix: Mat4) => matrix;
  const rejects = () => {
    // @ts-expect-error A 2D affine matrix has six components.
    accept(affineIdentity());
    // @ts-expect-error A general array does not guarantee sixteen components.
    accept(Array.from(identity()));
  };
  expect(rejects).toBeTypeOf('function');
  expect(accept(identity())).toHaveLength(16);
});
