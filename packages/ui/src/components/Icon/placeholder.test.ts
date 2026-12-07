import { afterEach, beforeEach, expect, it, vi, type MockInstance } from 'vitest';
import { warnMissing } from './placeholder';

let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

it('warns once per missing icon, forgetting the oldest past 256', () => {
  const refs = Array.from({ length: 300 }, (_, i) => `doc:missing-${i}`);
  for (const ref of refs) warnMissing(ref);
  warnMissing(refs[299]);
  expect(warn).toHaveBeenCalledTimes(300);
  warnMissing(refs[0]);
  expect(warn).toHaveBeenCalledTimes(301);
});
