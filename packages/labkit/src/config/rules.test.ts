import { describe, expect, it } from 'vitest';
import { titleCase } from './rules';

describe('titleCase', () => {
  it('splits camelCase at an accented capital as at a plain one', () => {
    expect(titleCase('duréeÉcoulée')).toBe('Durée écoulée');
    expect(titleCase('überGröße')).toBe('Über größe');
  });
});
