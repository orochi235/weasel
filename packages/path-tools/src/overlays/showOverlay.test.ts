import { describe, expect, it } from 'vitest';
import type { ImmediateInvoker } from '@weasel-js/routing';
import { always, never, type ChromeRulesDep, type VisibilityRules } from '@weasel-js/core';
import { ALWAYS, NEVER } from '@weasel-js/routing';
import { curvatureCombPreset, filletPreset } from '../featurePresets';
import { showCombAction, showFilletsAction } from './showOverlay';

function rules(initial: VisibilityRules): ChromeRulesDep & { all: VisibilityRules } {
  const all: VisibilityRules = { ...initial };
  return { all, get: (id) => all[id], set: (id, rule) => { all[id] = rule; } };
}

const run = (a: { invoker?: unknown }, deps: unknown) => (a.invoker as ImmediateInvoker).run(deps as never, undefined);

describe('the overlay toggles', () => {
  it('flip a hidden overlay to always and back to never', () => {
    const dep = rules({ ...curvatureCombPreset.chromeRules });
    const deps = { chromeRules: dep };
    expect(showCombAction.active?.(deps as never)).toBe(false);
    run(showCombAction, deps);
    expect(dep.all['path-edit.comb']).toBe(always);
    expect(showCombAction.active?.(deps as never)).toBe(true);
    run(showCombAction, deps);
    expect(dep.all['path-edit.comb']).toBe(never);
  });

  it('read an overlay whose rule never passes as hidden, however the rule is written, and show it', () => {
    for (const rule of [NEVER, { any: [] }, never.and(always), { not: ALWAYS }]) {
      const dep = rules({ 'path-edit.comb': rule });
      expect(showCombAction.active?.({ chromeRules: dep } as never)).toBe(false);
      run(showCombAction, { chromeRules: dep });
      expect(dep.all['path-edit.comb']).toBe(always);
    }
  });

  it('read an overlay with no rule as shown, and hide it', () => {
    const dep = rules({});
    expect(showFilletsAction.active?.({ chromeRules: dep } as never)).toBe(true);
    run(showFilletsAction, { chromeRules: dep });
    expect(dep.all['path-edit.fillets']).toBe(never);
  });

  it('come with the overlay they toggle, in the pathOverlays group', () => {
    expect(curvatureCombPreset.actions).toContain(showCombAction);
    expect(filletPreset.actions).toContain(showFilletsAction);
    expect(showCombAction.id).toBe('pathEdit.show.comb');
    expect(showCombAction.group).toBe('pathOverlays');
  });

  it('are disabled with no chromeRules dep', () => {
    expect(showCombAction.enabled?.({} as never)).not.toBe(true);
  });
});
