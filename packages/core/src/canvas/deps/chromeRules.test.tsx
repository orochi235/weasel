import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { always, defaultVisibilityRules, never, type VisibilityRules } from 'domains/chrome-caps';
import { useChromeRulesDep } from './chromeRules';

describe('useChromeRulesDep', () => {
  it('lays a rule set through the dep over the rules it is given, and keeps its identity', () => {
    const given: VisibilityRules = { 'path-edit.comb': never };
    const { result } = renderHook(({ rules }) => useChromeRulesDep(rules), { initialProps: { rules: given } });
    const dep = result.current.dep;
    expect(dep.get('path-edit.comb')).toBe(never);
    expect(dep.get('path-edit.fillets')).toBeUndefined();
    act(() => dep.set('path-edit.comb', always));
    expect(result.current.rules['path-edit.comb']).toBe(always);
    expect(result.current.dep.get('path-edit.comb')).toBe(always);
    expect(result.current.dep).toBe(dep);
  });

  it('reads a built-in rule and lets an action override it', () => {
    const { result } = renderHook(() => useChromeRulesDep({}));
    const dep = result.current.dep;
    expect(dep.get('selection.rotation-handle')).toBe(defaultVisibilityRules['selection.rotation-handle']);
    act(() => dep.set('selection.rotation-handle', never));
    expect(dep.get('selection.rotation-handle')).toBe(never);
  });

  it('reads no rule for an id named like an Object.prototype member', () => {
    const { result } = renderHook(() => useChromeRulesDep({}));
    expect(result.current.dep.get('hasOwnProperty')).toBeUndefined();
    expect(result.current.dep.get('constructor')).toBeUndefined();
  });
});
