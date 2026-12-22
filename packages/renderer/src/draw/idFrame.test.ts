import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyColorMatrix } from '../state/colorMatrix';
import { IDENTITY_COLOR_MATRIX } from '../state/GroupState';
import { claimsFrom, composeMapping, type GroupMapping } from './idFrame';

/** `IDENTITY_COLOR_MATRIX` with `row` as its alpha row. */
const alphaRow = (row: readonly number[]) => new Float32Array([...IDENTITY_COLOR_MATRIX.slice(0, 15), ...row]);

/** Whether the shaders claim straight `rgba` under `owed`. */
function claims(rgba: readonly [number, number, number, number], minAlpha: number, owed?: GroupMapping): boolean {
  const m = owed?.colorMatrix ?? IDENTITY_COLOR_MATRIX;
  const x = rgba[3] + m[15] * rgba[0] + m[16] * rgba[1] + m[17] * rgba[2] + (m[18] - 1) * rgba[3];
  return rgba[3] > 0 && x >= claimsFrom(minAlpha, owed);
}

describe('the alpha an id is claimed from', () => {
  it('is minAlpha itself where no group owes anything', () => {
    expect([claimsFrom(0, undefined), claimsFrom(0.25, undefined)]).toEqual([0, 0.25]);
  });

  it('claims exactly where the mapped alpha reaches minAlpha and is not 0', async () => {
    const unit = fc.double({ min: 0, max: 1, noNaN: true });
    const coef = fc.double({ min: -2, max: 2, noNaN: true });
    await fc.assert(fc.property(
      fc.tuple(unit, unit, unit, fc.double({ min: 0.01, max: 1, noNaN: true })),
      fc.tuple(coef, coef, coef, coef, coef), unit, unit,
      (rgba, row, alpha, minAlpha) => {
        const owed = { alpha, colorMatrix: alphaRow(row) };
        const mapped = applyColorMatrix(owed.colorMatrix, ...rgba)[3] * alpha;
        // On the edge itself either answer is rounding.
        fc.pre(Math.abs(mapped - minAlpha) > 1e-5 && (mapped === 0 || mapped > 1e-5));
        expect(claims(rgba, minAlpha, owed)).toBe(mapped > 0 && mapped >= minAlpha);
      },
    ));
  });

  it('is out of reach under a group that shows nothing', () => {
    expect(claims([1, 1, 1, 1], 0, { alpha: 0, colorMatrix: IDENTITY_COLOR_MATRIX })).toBe(false);
  });

  it('composes nested groups as the group stack does, the inner one applied first', () => {
    const add = { alpha: 0.5, colorMatrix: alphaRow([0, 0, 0, 1, 0.5]) };
    const double = { alpha: 0.5, colorMatrix: alphaRow([0, 0, 0, 2, 0]) };
    expect(composeMapping(undefined, add)).toBe(add);
    const both = composeMapping(double, add);
    expect(both.alpha).toBe(0.25);
    expect([...both.colorMatrix.slice(15)]).toEqual([0, 0, 0, 2, 1]);
  });
});
