import * as kernel from '@weasel-js/prefs-kernel';
import * as kernelInternal from '@weasel-js/prefs-kernel/internal';
import { expect, it } from 'vitest';
import * as schema from './index';
import * as internal from './internal';

it('re-exports every value of the kernel, or its own over it', () => {
  expect(Object.keys(kernel).filter((name) => !(name in schema))).toEqual([]);
  expect(Object.keys(kernelInternal).filter((name) => !(name in internal))).toEqual([]);
});
