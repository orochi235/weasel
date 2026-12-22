/**
 * What a CSF `play` function asserts with.
 *
 * A play runs in the test page beside the story, so it cannot import `vitest`,
 * whose entry only exists inside a test worker. This module assembles the same
 * `expect` vitest hands a test: chai carrying `@vitest/expect`'s jest-style
 * matchers.
 *
 * No jest-dom matchers. They install through `expect.extend`, which wants the
 * matcher state a test worker sets up, and there is none here — the call
 * throws at module scope. Assert on the DOM directly instead:
 * `expect(el.textContent).toBe(…)` for `toHaveTextContent`,
 * `expect(el).not.toBeNull()` for `toBeInTheDocument`.
 */
import { type Assertion, type ExpectStatic, JestAsymmetricMatchers, JestChaiExpect, JestExtend } from '@vitest/expect';
import * as chai from 'chai';

chai.use(JestExtend);
chai.use(JestChaiExpect);
chai.use(JestAsymmetricMatchers);

/** The asymmetric matchers that also have a negated form, under `expect.not`. */
export type NegatedMatcher = 'stringContaining' | 'objectContaining' | 'arrayContaining' | 'stringMatching' | 'closeTo' | 'schemaMatching';
/** The assertions and asymmetric matchers that work in a story page. */
export type PlayExpect = Pick<ExpectStatic, NegatedMatcher | 'any' | 'anything' | 'fail'> & {
  <T>(actual: T, message?: string): Assertion<void, T>;
  not: Pick<ExpectStatic['not'], NegatedMatcher>;
};

/** `expect`, with jest's matchers. */
export const expect = chai.expect as unknown as PlayExpect;

export { screen, waitFor, within } from '@testing-library/dom';
export { default as userEvent } from '@testing-library/user-event';
