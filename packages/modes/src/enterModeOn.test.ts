import { describe, it, expect, vi } from 'vitest';
import { createHistory } from '@weasel-js/history';
import { DEFAULT_MODES } from './presets/default';
import { canEnterModeOn, enterModeOn } from './enterModeOn';
import { createModeMachine } from './machine';

function fakeHistory() {
  return {
    beginJournal: vi.fn(() => ({ applyBatch: vi.fn(), commit: vi.fn(), cancel: vi.fn(), suspend: vi.fn() })),
    resumeJournal: vi.fn(),
    entries: () => ({ undo: [], redo: [] }),
  };
}
const machine = () => createModeMachine({ modes: DEFAULT_MODES, history: fakeHistory() as never });

describe('enterModeOn', () => {
  it('enters from normal', () => {
    const m = machine();
    enterModeOn(m, 'path-edit', 'p');
    expect(m.registry.current().id).toBe('path-edit');
    expect(m.getActiveTargetId()).toBe('p');
  });

  it('changes nothing on the target the mode is already on', () => {
    const m = machine();
    m.enterMode('path-edit', { targetId: 'p' });
    expect(() => enterModeOn(m, 'path-edit', 'p')).not.toThrow();
    expect(m.registry.current().id).toBe('path-edit');
    expect(m.getActiveTargetId()).toBe('p');
  });

  it('leaves another soft mode on the same target for the one asked for', () => {
    const m = machine();
    m.enterMode('text-edit', { targetId: 'p' });
    enterModeOn(m, 'path-edit', 'p');
    expect(m.registry.current().id).toBe('path-edit');
    expect(m.getActiveTargetId()).toBe('p');
  });

  it('leaves a soft mode on something else for the new one', () => {
    const m = machine();
    m.enterMode('text-edit', { targetId: 't' });
    enterModeOn(m, 'path-edit', 'p');
    expect(m.registry.current().id).toBe('path-edit');
    expect(m.getActiveTargetId()).toBe('p');
  });

  it('leaves a strict mode alone', () => {
    const m = machine();
    m.enterMode('crop', {});
    expect(() => enterModeOn(m, 'path-edit', 'p')).not.toThrow();
    expect(m.registry.current().id).toBe('crop');
  });

  it('refuses an unknown mode before leaving the open one', () => {
    const m = createModeMachine({ modes: DEFAULT_MODES, history: createHistory({}) });
    m.enterMode('path-edit', { targetId: 'p' });
    const journal = m.getActiveJournal()!;
    journal.applyOps([{ apply: () => {}, invert() { return this; } }], 'edit');
    expect(() => enterModeOn(m, 'gone', 'q')).toThrow('Unknown mode id: gone');
    expect(m.registry.current().id).toBe('path-edit');
    expect(m.getActiveTargetId()).toBe('p');
    expect(m.getActiveJournal()).toBe(journal);
    expect(journal.canUndo()).toBe(true);
  });

  it('has nothing to do from normal to normal, and leaves a soft mode for normal', () => {
    const m = machine();
    expect(canEnterModeOn(m, 'normal', 'p')).toBe(false);
    enterModeOn(m, 'path-edit', 'p');
    expect(canEnterModeOn(m, 'normal', 'p')).toBe(true);
    enterModeOn(m, 'normal', 'p');
    expect(m.registry.current().id).toBe('normal');
  });
});

describe('enterModeOn, when leaving the open mode makes a listener open another', () => {
  /** A machine in path-edit on `p` whose registry subscriber, hearing normal, runs `open` once. */
  function reopening(open: (m: ReturnType<typeof machine>) => void, times = 1) {
    const m = machine();
    m.enterMode('path-edit', { targetId: 'p' });
    let left = times;
    m.registry.subscribe(() => {
      if (m.registry.current().id !== 'normal' || left === 0) return;
      left--;
      open(m);
    });
    return m;
  }

  it('leaves the same mode opened on another target for the one asked for', () => {
    const m = reopening((at) => at.enterMode('text-edit', { targetId: 'other' }));
    enterModeOn(m, 'text-edit', 't');
    expect(m.registry.current().id).toBe('text-edit');
    expect(m.getActiveTargetId()).toBe('t');
  });

  it('leaves another soft mode it opened', () => {
    const m = reopening((at) => at.enterMode('path-edit', { targetId: 'q' }));
    enterModeOn(m, 'text-edit', 't');
    expect(m.registry.current().id).toBe('text-edit');
    expect(m.getActiveTargetId()).toBe('t');
  });

  it('keeps a strict mode it opened', () => {
    const m = reopening((at) => at.enterMode('crop', {}));
    expect(() => enterModeOn(m, 'text-edit', 't')).not.toThrow();
    expect(m.registry.current().id).toBe('crop');
  });

  it('keeps the mode asked for when the listener already opened it', () => {
    const m = reopening((at) => at.enterMode('text-edit', { targetId: 't' }));
    enterModeOn(m, 'text-edit', 't');
    expect(m.registry.current().id).toBe('text-edit');
    expect(m.getActiveTargetId()).toBe('t');
  });

  it('stops with enterMode\'s throw when the listener opens a mode every time', () => {
    const m = reopening((at) => at.enterMode('path-edit', { targetId: 'q' }), Infinity);
    expect(() => enterModeOn(m, 'text-edit', 't')).toThrow('Cannot enter mode "text-edit" while mode "path-edit" is active');
  });
});
