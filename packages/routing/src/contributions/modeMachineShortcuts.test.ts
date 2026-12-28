import { describe, expect, it } from 'vitest';
import { createHistory } from '@weasel-js/history';
import { DEFAULT_MODES, activeModeOf, createModeMachine, type ModeDefinition } from '@weasel-js/modes';
import { reportRouteConflicts } from '../tools/routing/reflection/conflicts';
import type { Action } from '../interactions/actions/action';
import { createModeMachineShortcuts, type ModeMachineShortcutsOptions } from './modeShortcuts';

const machine = () => createModeMachine({ modes: DEFAULT_MODES, history: createHistory({}) });
const actionsOf = (m: ReturnType<typeof machine>, opts?: ModeMachineShortcutsOptions): readonly Action[] =>
  createModeMachineShortcuts(m, opts).actions ?? [];
const byId = (actions: readonly Action[], id: string): Action => actions.find((a) => a.id === id)!;
const enabled = (a: Action): unknown => (a.enabled as () => unknown)();
const run = (a: Action): void => (a.invoker as { run: (deps: never) => void }).run({} as never);

describe('createModeMachineShortcuts', () => {
  it('binds only the leaving keys without `target`', () => {
    const actions = actionsOf(machine());
    expect(actions.some((a) => a.id.endsWith('.entry'))).toBe(false);
    expect(actions.some((a) => a.id === 'mode.crop.commit')).toBe(true);
  });

  it('leaves inapplicable shortcuts from older mode declarations unbound', () => {
    const crop: ModeDefinition = { id: 'crop', kind: 'strict', allows: [], scoping: false };
    const soft: ModeDefinition = { id: 'soft', kind: 'soft', allows: [], scoping: false };
    const legacyCrop = { ...crop, exit: { shortcut: 'Escape' }, discard: { shortcut: 'Delete' }, commit: { shortcut: 'Enter' } };
    const legacySoft = { ...soft, commit: { shortcut: 'Enter' }, cancel: { shortcut: 'Escape' }, exit: { shortcut: 'q' } };
    const m = createModeMachine({ modes: [...DEFAULT_MODES.filter(({ id }) => id !== 'crop'), legacyCrop, legacySoft] as ModeDefinition[], history: createHistory({}) });
    expect(actionsOf(m).filter((a) => a.id.startsWith('mode.crop.') || a.id.startsWith('mode.soft.')).map((a) => a.id))
      .toEqual(['mode.crop.commit', 'mode.soft.exit']);
  });

  it('leaves shortcuts declared on a strict or soft resting mode unbound', () => {
    const modes: ModeDefinition[] = [
      { id: 'normal', kind: 'strict', allows: [], scoping: false, cancel: { shortcut: 'Escape' } },
      { id: 'normal', kind: 'soft', allows: [], scoping: false, exit: { shortcut: 'Escape' } },
    ];
    for (const mode of modes) {
      const m = createModeMachine({ modes: [mode], history: createHistory({}) });
      expect(actionsOf(m)).toEqual([]);
    }
  });

  it('enters a mode on the target `target` names, and lets the key fall through where it names none', () => {
    const m = machine();
    const actions = actionsOf(m, { target: (id) => (id === 'path-edit' ? 'p' : undefined) });
    const crop = byId(actions, 'mode.crop.entry');
    expect(enabled(crop)).not.toBe(true);
    const pathEdit = byId(actions, 'mode.path-edit.entry');
    expect(enabled(pathEdit)).toBe(true);
    run(pathEdit);
    expect(m.registry.current().id).toBe('path-edit');
    expect(m.getActiveTargetId()).toBe('p');
  });

  it('enters from normal mode only', () => {
    const m = machine();
    const actions = actionsOf(m, { target: () => null });
    m.enterMode('text-edit', { targetId: 't' });
    const crop = byId(actions, 'mode.crop.entry');
    expect(enabled(crop)).not.toBe(true);
    run(crop);
    expect(m.registry.current().id).toBe('text-edit');
  });

  it('enters from a resting mode declared strict, as the machine does', () => {
    const strictNormal: ModeDefinition = { id: 'normal', kind: 'strict', allows: [], scoping: false };
    const edit: ModeDefinition = { id: 'edit', kind: 'soft', allows: [], scoping: false, entry: { shortcut: 'e' } };
    const m = createModeMachine({ modes: [strictNormal, edit], history: createHistory({}) });
    const entry = byId(actionsOf(m, { target: () => null }), 'mode.edit.entry');
    expect(entry.eligible).toEqual({ mode: { in: ['normal'] } });
    expect(enabled(entry)).toBe(true);
    run(entry);
    expect(m.registry.current().id).toBe('edit');
  });

  it('commits a strict mode', () => {
    const m = machine();
    const actions = actionsOf(m);
    m.enterMode('crop', {});
    run(byId(actions, 'mode.crop.commit'));
    expect(m.registry.current().id).toBe('normal');
  });

  it('reports no route conflict for Enter, which enters path edit and commits two other modes', () => {
    const actions = actionsOf(machine(), { target: (id) => (id === 'crop' ? null : undefined) });
    expect(reportRouteConflicts({ registry: [], actions, modes: DEFAULT_MODES.map(activeModeOf) }, () => {})).toEqual([]);
  });
});
