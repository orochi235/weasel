import { describe, expect, it } from 'vitest';
import { stepLabels } from './parts';

describe('stepLabels', () => {
  it('labels each name by what it adds to the names it shares segments with', () => {
    expect(stepLabels(['--radius-sm', '--radius-md', '--radius'])).toEqual(['sm', 'md', 'radius']);
  });

  it('shares fewer segments where a base name would take a sibling’s label', () => {
    expect(stepLabels(['--space-sm', '--space-sm-sm', '--space-sm-md'])).toEqual(['sm', 'sm-sm', 'sm-md']);
  });
});
