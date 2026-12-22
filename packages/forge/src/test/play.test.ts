import { expect as verify, it } from 'vitest';
import { expect } from './play';

it('installs the advertised asymmetric matchers in the play page', () => {
  const negated = ['stringContaining', 'objectContaining', 'arrayContaining', 'stringMatching', 'closeTo', 'schemaMatching'] as const;
  for (const key of [...negated, 'any', 'anything', 'fail'] as const) verify(expect[key]).toBeTypeOf('function');
  for (const key of negated) verify(expect.not[key]).toBeTypeOf('function');
  verify(Object.hasOwn(expect, 'poll')).toBe(false);
});

// @ts-expect-error Play does not install Vitest's poll helper.
type Poll = typeof expect.poll;
// @ts-expect-error Play does not initialize Vitest's extension state.
type Extend = typeof expect.extend;
export type { Extend, Poll };
