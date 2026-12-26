import { describe, expect, it } from 'vitest';
import type { DerivedDep, Path, RectPose } from '@weasel-js/core';

/** The two functions every step's `link.ts` derives a link with, from the two boxes it joins. */
interface StepLink {
  linkPath(link: unknown, ends: readonly DerivedDep<RectPose>[]): Path | null;
  linkPose(link: unknown, ends: readonly DerivedDep<RectPose>[]): RectPose | null;
}
const LINKS = Object.entries(import.meta.glob<StepLink>('./*/link.ts', { eager: true }))
  .map(([path, link]): [string, StepLink] => [path.split('/')[1]!, link]);

/** A box centered at (x, y), 120 by 80 unless given a size, as the scene hands a link its end. */
const boxAt = (x: number, y = 0, rotation = 0, width = 120, height = 80) => (
  { pose: { x: x - width / 2, y: y - height / 2, width, height, rotation } } as unknown as DerivedDep<RectPose>
);

/** Steps whose link, with no gap to draw in, takes a zero-size pose midway between its boxes' centers, so its
 *  selection frame stays where its boxes are. The rest answer `null` there, which leaves the link at the pose it
 *  stores. */
const HELD_IN_PLACE = new Set(['36-large']);

describe.each(LINKS)('%s', (step, { linkPath, linkPose }) => {
  /** What the step's link answers for its pose between boxes `apart` from each other on one level, with no gap. */
  const noGap = (apart: number) => (HELD_IN_PLACE.has(step) ? { x: apart / 2, y: 0, width: 0, height: 0 } : null);

  it.each([
    ['overlapping, each center outside the other', 90],
    ['touching', 120],
    ['on one spot', 0],
  ])('draws no link between boxes %s', (_, apart) => {
    expect(linkPath(null, [boxAt(0), boxAt(apart)])).toBeNull();
    expect(linkPose(null, [boxAt(0), boxAt(apart)])).toEqual(noGap(apart));
  });

  it("runs a level link across the gap between two boxes, to a turned box's own edge", () => {
    expect(linkPath(null, [boxAt(0), boxAt(130)])).not.toBeNull();
    expect(linkPose(null, [boxAt(0), boxAt(130)])).toEqual({ x: 60, y: 0, width: 10, height: 0 });
    // Turned a quarter, a box reaches 40 toward the other, so the gap is there at 110 apart and gone at 95.
    const turned = linkPose(null, [boxAt(0), boxAt(110, 0, Math.PI / 2)])!;
    expect(turned.x).toBeCloseTo(60);
    expect(turned.width).toBeCloseTo(10);
    expect(linkPath(null, [boxAt(0), boxAt(95, 0, Math.PI / 2)])).toBeNull();
    expect(linkPose(null, [boxAt(0), boxAt(95, 0, Math.PI / 2)])).toEqual(noGap(95));
  });

  it('ends a corner-to-corner link on the rounded corners, not on the square ones outside them', () => {
    const { x, y, width, height } = linkPose(null, [boxAt(0), boxAt(240, 160)])!;
    // On the circle of radius 10 around (50, 30), which rounds the corner at (60, 40).
    expect(Math.hypot(x - 50, y - 30)).toBeCloseTo(10);
    expect(x).toBeGreaterThan(50);
    expect(y).toBeGreaterThan(30);
    // The far end is the same distance in from the other box's corner.
    expect(x + width).toBeCloseTo(240 - x);
    expect(y + height).toBeCloseTo(160 - y);
  });

  it('meets the rounded corner of a turned box in that box\'s own frame', () => {
    // The first box turned a quarter: its corner toward the other is at (40, 60), rounded about (30, 50).
    const { x, y } = linkPose(null, [boxAt(0, 0, Math.PI / 2), boxAt(160, 240)])!;
    expect(Math.hypot(x - 30, y - 50)).toBeCloseTo(10);
  });

  it('ends a link on the outline a box is drawn with, its transform included', () => {
    // Drawn twice as wide about its center (0, 0): from -120 to 120.
    const wide = { pose: { x: -60, y: -40, width: 120, height: 80, transform: [2, 0, 0, 1] } } as unknown as DerivedDep<RectPose>;
    const { x, y } = linkPose(null, [wide, boxAt(400)])!;
    expect(x).toBeCloseTo(120);
    expect(y).toBeCloseTo(0);
    // A box past where the unstretched box ends, but inside where it is drawn, overlaps it: no line.
    expect(linkPath(null, [wide, boxAt(170)])).toBeNull();
  });

  it('links a box with no extent on one axis to a box level with it', () => {
    expect(linkPath(null, [boxAt(0, 0, 0, 100, 0), boxAt(300)])).not.toBeNull();
    expect(linkPath(null, [boxAt(0, 0, 0, 0, 100), boxAt(0, 300)])).not.toBeNull();
  });

  it('rounds a box smaller than twice the radius by half its smaller side', () => {
    // 12 by 12 is a circle of radius 6.
    const { x, y } = linkPose(null, [boxAt(0, 0, 0, 12, 12), boxAt(200, 200)])!;
    expect(Math.hypot(x, y)).toBeCloseTo(6);
  });
});
