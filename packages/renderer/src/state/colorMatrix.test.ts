import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { composeColorMatrix } from './colorMatrix';
import { IDENTITY_COLOR_MATRIX } from './identityColorMatrix';

const M = Array.from({ length: 20 }, (_, i) => i + 1);

describe('composeColorMatrix into a view overlapping an input', () => {
  // Another window's arrays are not instances of this one's `Float32Array`.
  it.each([['this window', Float32Array], ['another window', runInNewContext('Float32Array') as Float32ArrayConstructor]])(
    'reads each input whole before writing over it, for arrays made in %s', (_, Floats) => {
      const views = () => {
        const all = new Floats(21);
        all.set(M);
        return { input: all.subarray(0, 20), out: all.subarray(1, 21) };
      };
      const outer = views();
      expect(Array.from(composeColorMatrix(outer.input, IDENTITY_COLOR_MATRIX, outer.out))).toEqual(M);
      const inner = views();
      expect(Array.from(composeColorMatrix(IDENTITY_COLOR_MATRIX, inner.input, inner.out))).toEqual(M);
    });
});
