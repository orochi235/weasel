import { describe, it, expect } from 'vitest';
import { findScopedConflicts } from './conflicts';
import { activeModeOf } from '@weasel-js/modes';

const run = { timing: 'immediate', run: () => {} };
const onA = (id: string, eligible?: unknown) =>
  ({ id, label: id, defaultBinding: { kind: 'key', key: 'a' }, ...(eligible ? { eligible } : {}), invoker: run }) as never;
const owners = (c: ReturnType<typeof findScopedConflicts>) => c.map((x) => x.ownerIds.join(','));

describe('findScopedConflicts for a dispatcher with no rule context', () => {
  it('ties a gated binding with an ungated one, as registration order decides between them there', () => {
    const actions = [onA('exit', { mode: 'path-edit' }), onA('plain')];
    expect(findScopedConflicts({ registry: [], actions })).toEqual([]);
    expect(owners(findScopedConflicts({ registry: [], actions, ruleContext: false }))).toEqual(['exit,plain']);
  });

  it('ties two bindings whose rules never hold together, and bars no capability', () => {
    const modes = [activeModeOf({ id: 'a', allows: [] } as never)];
    const tagged = (id: string) => ({ id, eligibility: { always: true, capabilities: ['node.select'] }, bindings: [{ spec: { kind: 'key', key: 'a' }, actionId: id }] }) as never;
    expect(findScopedConflicts({ registry: [], ambient: [tagged('x'), tagged('y')], modes })).toEqual([]);
    expect(owners(findScopedConflicts({ registry: [], ambient: [tagged('x'), tagged('y')], modes, ruleContext: false }))).toEqual(['x,y']);
    const actions = [onA('one', { mode: 'focus' }), onA('two', { mode: 'review' })];
    expect(owners(findScopedConflicts({ registry: [], actions, ruleContext: false }))).toEqual(['one,two']);
  });
});
