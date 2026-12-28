/** Proofs `rulesExclusive` missed, as its property test shrank them. */
import { describe, expect, it } from 'vitest';
import { ALWAYS, NEVER, describeRule } from './rule';
import { ruleCanHoldIn, rulesExclusive } from './exclusive';

describe('rulesExclusive, shrunk', () => {
  it('proves a compound rule exclusive with its negation', () => {
    expect(rulesExclusive({ not: ALWAYS }, ALWAYS)).toBe(true);
    const both = { all: [{ mode: 'a' }, { focused: true }] };
    expect(rulesExclusive(both, { not: both })).toBe(true);
  });

  it('proves the never-rule exclusive with the always-rule', () => {
    expect(rulesExclusive(NEVER, ALWAYS)).toBe(true);
    expect(rulesExclusive(ALWAYS, NEVER)).toBe(true);
  });

  it('finds a proof in a part of either side when both are conjunctions', () => {
    expect(rulesExclusive(ALWAYS, { all: [{}, NEVER] })).toBe(true);
  });

  it('meets each alternative of one side with a different part of the other', () => {
    const a = { any: [{ focused: true }, { mode: 'x' }] };
    const b = { all: [{ focused: false }, { mode: 'y' }] };
    expect(rulesExclusive(a, b)).toBe(true);
    expect(rulesExclusive(b, a)).toBe(true);
  });

  it('proves a rule written in a roundabout way as the constant it is', () => {
    expect(rulesExclusive({ all: [{ not: { any: [ALWAYS] } }, {}] }, { any: [ALWAYS] })).toBe(true);
    expect(rulesExclusive({ all: [{ all: [NEVER] }] }, { focused: true })).toBe(true);
    expect(rulesExclusive({ not: { not: { focused: true } } }, { focused: false })).toBe(true);
  });
});

it('reads inherited tests in descriptions and exclusivity proofs', () => {
  class Focused { get focused() { return true; } }
  class Unfocused { get focused() { return false; } }
  const notFocused = { not: new Focused() };
  expect(rulesExclusive(notFocused, new Unfocused())).toBe(false);
  expect(describeRule(notFocused)).toBe('not(focused:true)');
});

it('does not rule out a negated inherited focus requirement in any mode', () => {
  class Focused { get focused() { return true; } }
  expect(ruleCanHoldIn({ not: new Focused() }, { id: 'normal', allowedCapabilities: new Set() })).toBe(true);
});

it.each([[['normal']], [['normal', 'draw']]])('describes a mode list without its absent exclusion (%s)', (modes) => {
  expect(describeRule({ mode: { in: modes, not: undefined } })).toBe(`mode:in(${modes.join('|')})`);
});
