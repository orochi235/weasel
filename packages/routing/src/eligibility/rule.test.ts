import { describe, expect, it } from 'vitest';
import { evaluate } from './rule';
import type { RuleCtx } from './ruleCtx';

const ctx = (zoom: number | undefined): RuleCtx => ({
  focused: false, selection: [], multiActive: false, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
  action: { kind: null, id: null }, hover: null, mode: 'normal', allowedCapabilities: new Set(), zoom,
});

describe('zoomAtLeast', () => {
  it('passes at or past its threshold and fails below it', () => {
    expect(evaluate({ zoomAtLeast: 2 }, ctx(2))).toBe(true);
    expect(evaluate({ zoomAtLeast: 2 }, ctx(1.5))).toBe(false);
  });

  it('fails for a zoom that is no number, as for no zoom', () => {
    expect(evaluate({ zoomAtLeast: 2 }, ctx(Number.NaN))).toBe(false);
    expect(evaluate({ zoomAtLeast: 2 }, ctx(undefined))).toBe(false);
  });
});
