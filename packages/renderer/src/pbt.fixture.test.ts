import * as fc from 'fast-check';
import { PATH_L } from '@weasel-js/geom';
import { expect, it } from 'vitest';
import { polygonPath } from './pbt.fixture';

it('generates paths with both a stored origin and an implicit start', () => {
  const paths = fc.sample(polygonPath, { seed: 42, numRuns: 100 });
  expect(paths.some((path) => path.origin !== undefined && path.commands[0] === PATH_L)).toBe(true);
});
