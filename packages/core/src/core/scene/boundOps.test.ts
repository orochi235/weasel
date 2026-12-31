import { describe, expect, it } from 'vitest';
import type { Op } from '@weasel-js/history';
import { bindOpToAdapter } from './boundOps';

describe('bindOpToAdapter', () => {
  it('reads the args an op settles on when it applies, not those it had when bound', () => {
    const store = { value: 1 };
    let chosen: { from: number; to: number } | null = null;
    const op: Op = {
      name: 'setExternal',
      get args() { return chosen ?? {}; },
      apply: (adapter) => {
        const s = adapter as typeof store;
        chosen = { from: s.value, to: s.value + 1 };
        s.value = chosen.to;
      },
      invert: () => op,
    };
    const bound = bindOpToAdapter(op, store);
    bound.apply(undefined);
    expect(bound.args).toEqual({ from: 1, to: 2 });
  });
});
