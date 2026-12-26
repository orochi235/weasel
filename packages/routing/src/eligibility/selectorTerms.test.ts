import { describe, expect, it } from 'vitest';
import { evaluate, type Rule } from './rule';
import { rulesExclusive } from './exclusive';
import type { RuleCtx } from './ruleCtx';

const ctx = (mode: string, tags: readonly string[]): RuleCtx => ({
  focused: false, selection: [], multiActive: false, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
  action: { kind: null, id: null }, hover: null, mode, allowedCapabilities: new Set(tags) as RuleCtx['allowedCapabilities'],
});

/** A selector as untyped input (JSON, plain JS) can write it: both object keys at once. */
const untyped = (r: object): Rule => r as Rule;

describe('a selector object carrying both keys', () => {
  it('ANDs a capability list with its exclusion', () => {
    const r = untyped({ capability: { in: ['scene.edit'], not: 'anchors.edit' } });
    expect(evaluate(r, ctx('normal', ['scene.edit']))).toBe(true);
    expect(evaluate(r, ctx('normal', ['scene.edit', 'anchors.edit']))).toBe(false);
  });

  it('ANDs a mode list with its exclusion', () => {
    const r = untyped({ mode: { in: ['normal', 'draw'], not: 'draw' } });
    expect(evaluate(r, ctx('normal', []))).toBe(true);
    expect(evaluate(r, ctx('draw', []))).toBe(false);
    expect(evaluate(r, ctx('present', []))).toBe(false);
  });

  it('is never proved exclusive with a rule that holds beside it', () => {
    const contradicts = untyped({ capability: { in: ['scene.edit'], not: 'scene.edit' } });
    // It holds nowhere, so it is exclusive with anything: a sound proof.
    expect(evaluate(contradicts, ctx('normal', ['scene.edit']))).toBe(false);
    const listAndNot = untyped({ capability: { in: ['scene.edit'], not: 'anchors.edit' } });
    const plain: Rule = { capability: 'scene.edit' };
    const at = ctx('normal', ['scene.edit']);
    expect(evaluate(listAndNot, at) && evaluate(plain, at)).toBe(true);
    expect(rulesExclusive(listAndNot, plain)).toBe(false);
    // And a proof where one exists: the exclusion meets a requirement.
    expect(rulesExclusive(listAndNot, { capability: 'anchors.edit' })).toBe(true);
  });

  it('reads an explicit undefined as no key', () => {
    const r = untyped({ mode: { in: ['normal'], not: undefined } });
    expect(evaluate(r, ctx('normal', []))).toBe(true);
    expect(rulesExclusive(r, { mode: 'normal' })).toBe(false);
  });
});
