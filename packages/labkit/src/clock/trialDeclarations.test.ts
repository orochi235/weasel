import { describe, expect, it, vi } from 'vitest';
import type { LabStore } from '../state/store';
import { type TrialClockDeclaration, trialClockDeclarations } from './trialDeclarations';

const own = (duration: number): TrialClockDeclaration => ({ kind: 'own', spec: { duration } });

/** Two views of trial `t`, the second mounted after the first, which then renders again. */
function twoViews() {
  const declarations = trialClockDeclarations({} as LabStore);
  const [first, second] = [{}, {}];
  declarations.set('t', first, own(1));
  declarations.set('t', second, { kind: 'none' });
  declarations.set('t', first, own(3));
  return { declarations, first, second };
}

describe('trialClockDeclarations with two views of one trial', () => {
  it('shows the newer view, and the older one as it last stood once the newer is gone', () => {
    const { declarations, second } = twoViews();
    expect(declarations.get('t')).toEqual({ kind: 'none' });
    const heard = vi.fn();
    declarations.subscribe(heard);
    declarations.delete('t', second);
    expect(declarations.get('t')).toEqual(own(3));
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('leaves the newer view shown when the older goes, telling no one', () => {
    const { declarations, first, second } = twoViews();
    const heard = vi.fn();
    declarations.subscribe(heard);
    declarations.delete('t', first);
    expect(declarations.get('t')).toEqual({ kind: 'none' });
    expect(heard).not.toHaveBeenCalled();
    declarations.delete('t', second);
    expect(declarations.get('t')).toBeUndefined();
  });
});
