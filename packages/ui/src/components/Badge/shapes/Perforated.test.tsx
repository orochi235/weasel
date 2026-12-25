import { describe, it, expect } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { Badge } from '../Badge';
import { badgeShapeRendering } from '../catalog';

function badge(params: { holeRadius?: number; holePitch?: number }, focused = false) {
  const { container } = render(
    <Badge shape="perforated" variant="outline" shapeParams={params} onClick={() => {}}>x</Badge>,
  );
  if (focused) fireEvent.focus(container.firstElementChild as HTMLElement);
  return container;
}

const holes = (params: { holeRadius?: number; holePitch?: number }) => [...badge(params).querySelectorAll('mask ellipse')];
const holeCount = (holePitch: number) => holes({ holeRadius: 0, holePitch }).length;

describe('perforated holes', () => {
  it('are the perforations effect over a square-cornered rectangle', () => {
    expect(badgeShapeRendering('perforated')).toBe('composed');
  });

  // jsdom lays the badge out at useSvgBox's 100 x 100 px default, 400 px round.
  it('space at least a pixel apart at a tiny pitch', () => {
    expect(holeCount(0.05)).toBe(400);
  });

  it('draw at a zero or negative pitch', () => {
    expect(holeCount(0)).toBe(400);
    expect(holeCount(-3)).toBe(400);
  });

  it('sit at least a hole apart in a straight line, round the corners too', () => {
    // A pitch of a diameter, 16 px, would set 25; two of them evenly about a corner sit 16 / √2 apart,
    // so it takes holes 16√2 px apart along the edge, which 17 round 400 px are and 18 are not.
    expect(holes({ holeRadius: 8, holePitch: 4 })).toHaveLength(17);
  });

  it('mask nothing of the outline stroke where no hole is', () => {
    const c = badge({ holeRadius: 0 });
    const rect = c.querySelector('mask rect')!;
    // The mask's white reaches past the outline, so the stroke's outer half survives.
    expect(Number(rect.getAttribute('x'))).toBeLessThan(0);
    expect(Number(rect.getAttribute('y'))).toBeLessThan(0);
    expect(Number(rect.getAttribute('width'))).toBeGreaterThan(100 - 2 * Number(rect.getAttribute('x')) - 1e-9);
  });
});

describe('a focused perforated badge', () => {
  it('draws its focus ring outside the body, unmasked by the body mask that would hide it', () => {
    const ring = badge({}, true).querySelector('.badge-focus')!;
    expect(ring).not.toBeNull();
    expect(ring.closest('[mask]')).toBeNull();
    const xs = (ring.getAttribute('d')!.match(/-?[\d.]+ -?[\d.]+/g) ?? []).map((p) => Number(p.split(' ')[0]));
    expect(Math.min(...xs)).toBeLessThan(0);
  });
});
