/**
 * A boolean group with a single operand shows that operand's outline, in the
 * group's own paint, whatever its operation.
 */
import { describe, expect, it } from 'vitest';
import { PathBuilder, type Path } from '@weasel-js/geom';
import { booleanOfChildren } from './booleanOfChildren';
import type { DerivedDep } from './nodeFnTypes';

const depOf = (path: Path): DerivedDep<unknown> =>
  ({ node: { kind: 'mark' }, pose: {}, path } as unknown as DerivedDep<unknown>);

describe('booleanOfChildren with one operand', () => {
  it('keeps a subtract group’s sole open outline', () => {
    const open = new PathBuilder().setOpenFill('none').moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).build();
    expect(booleanOfChildren({ data: { boolean: 'subtract' } }, [depOf(open)])).toBe(open);
  });
});
