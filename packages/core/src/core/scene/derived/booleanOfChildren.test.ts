/**
 * A boolean group with a single operand shows that operand's outline, in the
 * group's own paint, whatever its operation.
 */
import { describe, expect, it } from 'vitest';
import { PathBuilder, pathContainsPoint, type Path } from '@weasel-js/geom';
import { booleanOfChildren } from './booleanOfChildren';
import { derivedPartsOf, pathFromParts } from './derivedParts';
import type { DerivedDep } from '../nodeFields/nodeFnTypes';

const RED = { paint: { kind: 'solid', color: '#ff0000' } } as const;

/** An operand that derives `path`, which is what a dep's `path` holds; a node that derives none is read by its kind. */
const depOf = (path: Path): DerivedDep<unknown> =>
  ({ node: { kind: 'mark', dependsOn: ['src'], derivePath: 'kit:test' }, pose: {}, path } as unknown as DerivedDep<unknown>);

describe('booleanOfChildren with one operand', () => {
  it('paints in the group’s colors, not the operand’s parts', () => {
    const parts = pathFromParts([
      { path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: RED },
      { path: { kind: 'rect', x: 20, y: 0, width: 10, height: 10 }, fill: RED },
    ])!;
    const out = booleanOfChildren({ data: { boolean: 'union' } }, [depOf(parts)]);
    expect(out).not.toBeNull();
    expect(derivedPartsOf(out)).toBeUndefined();
  });

  it('keeps a subtract group’s sole open outline', () => {
    const open = new PathBuilder().setOpenFill('none').moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).build();
    expect(booleanOfChildren({ data: { boolean: 'subtract' } }, [depOf(open)])).toBe(open);
  });
});

it('uses the same regions as a drawn subtree, with own paint, clips, copies, and consuming children', () => {
  const rect = (x: number, y: number, width: number, height: number): Path => ({ kind: 'rect', x, y, width, height });
  const own = rect(0, 0, 10, 10);
  const clippedChild = rect(25, 0, 20, 10);
  const childClip = rect(20, 0, 15, 10);
  const consumed = rect(60, 0, 10, 10);
  const branch = {
    ...depOf(rect(22, 0, 2, 2)),
    node: { kind: 'mark', clipFromPose: () => childClip },
    children: [depOf(clippedChild)],
  } as unknown as DerivedDep<unknown>;
  const innerBoolean = {
    ...depOf(consumed), node: { kind: 'group', consumesChildren: true },
    children: [depOf(rect(80, 0, 10, 10))],
  } as unknown as DerivedDep<unknown>;
  const group = {
    ...depOf(own),
    node: { kind: 'group', copiesFromPose: () => [[1, 0, 0, 1, 0, 30]], clipFromPose: () => rect(20, 0, 50, 10) },
    children: [branch, innerBoolean],
  } as unknown as DerivedDep<unknown>;
  const result = booleanOfChildren({}, [group]);
  expect(result).not.toBeNull();
  for (const [x, y, drawn] of [
    [5, 5, true], [5, 35, false], [30, 5, true], [39, 5, false], [30, 35, true],
    [65, 5, true], [65, 35, true], [85, 5, false],
  ] as const) expect(pathContainsPoint(result!, x, y), `point ${x}, ${y}`).toBe(drawn);
});
