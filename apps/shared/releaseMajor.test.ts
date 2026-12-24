import { expect, it } from 'vitest';
import { majorOf } from './releaseMajor';

it('reads the major only from a complete release version', () => {
  for (const version of ['1.typo', '1.', '1.9', '1.9.4x']) {
    expect(majorOf(version)).toBeUndefined();
  }
  for (const version of ['1.9.4', '1.13.0-rc.0', '1.9.4+build.1']) {
    expect(majorOf(version)).toBe(1);
  }
});
