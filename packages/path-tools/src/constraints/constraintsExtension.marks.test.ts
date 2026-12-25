import { describe, expect, it } from 'vitest';
import { pathFromD, pathToAnchors, worldCoords, type AnchorSet, type PathConstraint, type PolygonPath } from '@weasel-js/geom';
import type { PathEditTarget } from '@weasel-js/core';
import { createConstraintsExtension } from './constraintsExtension';

const SCREEN = (p: { x: number; y: number }) => p;
const FILL = { paint: { kind: 'solid', color: '#000' } };

function targetOf(path: PolygonPath, constraints: PathConstraint[], data: object = {}): PathEditTarget {
  return { id: 'n', node: { pose: path, data: { ...data, constraints } }, path, anchors: pathToAnchors(path) as AnchorSet };
}

/** The constraint a click at `(x, y)` finds. */
const markAt = (target: PathEditTarget, x: number, y: number) => createConstraintsExtension().markAt!(target, SCREEN, { x, y });

/** The box round what each mark draws. */
function drawn(target: PathEditTarget) {
  return createConstraintsExtension().marks!({
    ...target, drawnPath: target.path, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, toScreen: SCREEN, isVisible: () => true, color: (role) => role.fallback, selected: null,
  }).map((mark) => {
    const coords = [...worldCoords((mark as unknown as { path: PolygonPath }).path)];
    const [xs, ys] = [0, 1].map((k) => coords.filter((_, i) => i % 2 === k));
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  });
}

describe('constraint marks on a path as drawn', () => {
  // A U whose anchors' centroid is in its notch, over the notch's edge from (70, 30) to (30, 30).
  const U = 'M0 0 L100 0 L100 100 L70 100 L70 30 L30 30 L30 100 L0 100';
  const notch: PathConstraint[] = [{ kind: 'horizontal', segment: [4, 5] }];
  const inFill = (d: string, data: object, openFill?: PolygonPath['openFill']) => {
    const path = { ...(pathFromD(d) as PolygonPath), ...(openFill ? { openFill } : {}) };
    const target = targetOf(path, notch, data);
    const [box] = drawn(target);
    const above = box.bottom < 30;
    expect(markAt(target, 50, above ? 18 : 42)).toBe(0);
    return above;
  };

  it('go inside the fill of an outline whether or not it is written closed', () => {
    expect(inFill(`${U} Z`, { fill: FILL })).toBe(true);
    expect(inFill(U, { fill: FILL })).toBe(true);
  });

  it('go by the anchors where no fill closes the outline', () => {
    expect(inFill(U, {})).toBe(false);
    expect(inFill(U, { fill: FILL }, 'none')).toBe(false);
  });

  it('take an open subpath beside a closed one as filled only where the path fills it', () => {
    const mixed = `${U} M200 0 L210 0 L210 10 Z`;
    expect(inFill(mixed, { fill: FILL })).toBe(true);
    // Neither side of the open outline's edge is filled, so the anchors decide.
    expect(inFill(mixed, { fill: FILL }, 'none')).toBe(false);
  });
});
