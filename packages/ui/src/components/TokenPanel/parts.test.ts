import { describe, expect, it } from 'vitest';
import { familyStepName, stepLabels } from './parts';

describe('stepLabels', () => {
  it('labels each name by what it adds to the names it shares segments with', () => {
    expect(stepLabels(['--radius-sm', '--radius-md', '--radius'])).toEqual(['sm', 'md', 'radius']);
  });

  it('shares fewer segments where a base name would take a sibling’s label', () => {
    expect(stepLabels(['--space-sm', '--space-sm-sm', '--space-sm-md'])).toEqual(['sm', 'sm-sm', 'sm-md']);
  });
});

describe('familyStepName', () => {
  it('names a step by its group where its name carries the group, and by its own name where it does not', () => {
    expect(familyStepName('gray', 'gray-100', '100')).toBe('gray 100');
    expect(familyStepName('gray', 'wzl-gray-100', '100')).toBe('gray 100');
    expect(familyStepName('palette', 'brand-primary', 'primary')).toBe('brand-primary');
    expect(familyStepName('gray', 'gray', 'gray')).toBe('gray');
  });
});
