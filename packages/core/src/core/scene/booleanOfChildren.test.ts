/**
 * A boolean group with a single operand shows that operand's outline, in the
 * group's own paint, whatever its operation.
 */
import { describe, expect, it } from 'vitest';
import { PathBuilder, type Path } from '@weasel-js/geom';
import { booleanOfChildren } from './booleanOfChildren';
import { derivedPartsOf, pathFromParts } from './derivedParts';
import type { DerivedDep } from './nodeFnTypes';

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
