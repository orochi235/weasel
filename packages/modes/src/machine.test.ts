import { describe, it, expect, expectTypeOf } from 'vitest';
import { enterModeOn } from './enterModeOn';
import { createModeMachine } from './machine';
import { DEFAULT_MODES } from './presets/default';
import { createHistory, type Op } from '@weasel-js/history';

/** A history over one counter, and an edit that bumps it — sent to the open journal when there is
 *  one, the way the scene sends `applyBatch`. */
function counter(journalSoftModes?: () => boolean) {
  const state = { n: 0 };
  const add = (by: number): Op => ({ apply: () => { state.n += by; }, invert: () => add(-by) });
  const history = createHistory(state);
  const m = createModeMachine({
    modes: DEFAULT_MODES,
    history,
    ...(journalSoftModes ? { journalSoftModes } : {}),
  });
  const bump = (by: number): void => {
    const journal = m.getActiveJournal();
    if (journal) journal.applyOps([add(by)], 'bump');
    else history.applyOps([add(by)], 'bump');
  };
  return { state, history, m, bump };
}

describe('createModeMachine', () => {
  it('leaveMode closes a soft or a strict mode, keeping its work, and does nothing in normal', () => {
    const { state, history, m, bump } = counter();
    m.leaveMode();
    expect(m.registry.current().id).toBe('normal');
    m.enterMode('path-edit', { targetId: 'p' });
    bump(1);
    m.leaveMode();
    expect(m.registry.current().id).toBe('normal');
    expect(state.n).toBe(1);
    m.enterMode('free-transform', { targetId: 'p' });
    bump(10);
    m.leaveMode();
    expect(m.registry.current().id).toBe('normal');
    expect(state.n).toBe(11);
    expect(history.undoDepth()).toBe(2);
  });

  it('starts in normal mode with no active journal', () => {
    const { m } = counter();
    expect(m.registry.current().id).toBe('normal');
    expect(m.getActiveJournal()).toBe(null);
  });

  it('a soft mode opens a journal scoped to its target', () => {
    const { m } = counter();
    m.enterMode('path-edit', { targetId: 'path-1' });
    expect(m.registry.current().id).toBe('path-edit');
    expect(m.getActiveJournal()?.targetId).toBe('path-1');
    expect(m.getActiveTargetId()).toBe('path-1');
  });

  it('leaving a soft mode lands its session on the history as one step named for the mode', () => {
    const { state, history, m, bump } = counter();
    bump(1);
    m.enterMode('path-edit', { targetId: 'p' });
    bump(10);
    bump(100);
    m.getActiveJournal()!.undo();
    m.exitMode();
    expect(m.registry.current().id).toBe('normal');
    expect(m.getActiveJournal()).toBe(null);
    expect(m.getActiveTargetId()).toBe(null);
    expect(state.n).toBe(11);
    expect(history.entries().undo.map((e) => e.label)).toEqual(['bump', 'Path Edit']);
    history.undo();
    expect(state.n).toBe(1);
    history.redo();
    expect(state.n).toBe(11);
  });

  it('a session with no edits leaves nothing on the history', () => {
    const { history, m } = counter();
    m.enterMode('path-edit', { targetId: 'p' });
    m.exitMode();
    expect(history.undoDepth()).toBe(0);
  });

  it('re-entering the same target opens a fresh journal', () => {
    const { m, bump } = counter();
    m.enterMode('path-edit', { targetId: 'p' });
    bump(10);
    m.exitMode();
    m.enterMode('path-edit', { targetId: 'p' });
    expect(m.getActiveJournal()!.canUndo()).toBe(false);
  });

  it("discardMode takes back a soft mode's session and records nothing", () => {
    const { state, history, m, bump } = counter();
    bump(1);
    m.enterMode('path-edit', { targetId: 'p' });
    bump(10);
    m.discardMode();
    expect(state.n).toBe(1);
    expect(history.undoDepth()).toBe(1);
    expect(m.registry.current().id).toBe('normal');
  });

  it('commitMode lands a strict mode as one step; cancelMode takes it back', () => {
    const { state, history, m, bump } = counter();
    m.enterMode('free-transform', { targetId: 'sel' });
    bump(10);
    bump(100);
    m.commitMode();
    expect(history.entries().undo.map((e) => e.label)).toEqual(['Free Transform']);
    m.enterMode('free-transform', { targetId: 'sel' });
    bump(1000);
    m.cancelMode();
    expect(state.n).toBe(110);
    expect(history.undoDepth()).toBe(1);
  });

  it('leaves a strict mode only by commit or cancel, and a soft one only by exit or discard', () => {
    const { m } = counter();
    m.enterMode('free-transform', { targetId: 'sel' });
    m.exitMode();
    m.discardMode();
    expect(m.registry.current().id).toBe('free-transform');
    m.cancelMode();
    m.enterMode('path-edit', { targetId: 'p' });
    m.commitMode();
    m.cancelMode();
    expect(m.registry.current().id).toBe('path-edit');
  });

  it('enterMode while already in a mode throws', () => {
    const { m } = counter();
    m.enterMode('path-edit', { targetId: 'a' });
    expect(() => m.enterMode('free-transform', { targetId: 'b' })).toThrow();
  });

  it('an initial mode other than normal opens its session, so leaving it closes one', () => {
    const state = { n: 0 };
    const history = createHistory(state);
    const m = createModeMachine({ modes: DEFAULT_MODES, history, initial: 'free-transform', initialTargetId: 'sel' });
    expect(m.registry.current().id).toBe('free-transform');
    expect(m.getActiveTargetId()).toBe('sel');
    m.getActiveJournal()!.applyOps([{ apply: () => { state.n += 1; }, invert: () => ({ apply: () => { state.n -= 1; }, invert: () => { throw new Error(); } }) }], 'bump');
    m.cancelMode();
    expect(m.registry.current().id).toBe('normal');
    expect(state.n).toBe(0);
  });

  it('hands out its modes to read, with no way to set one behind the machine', () => {
    const { m } = counter();
    expect('setMode' in m.registry).toBe(false);
    expectTypeOf(m.registry).not.toHaveProperty('setMode');
  });

  it('enterMode("normal") is a no-op', () => {
    const { m } = counter();
    m.enterMode('normal', {});
    expect(m.getActiveJournal()).toBe(null);
  });
});

describe('soft modes with journalSoftModes off', () => {
  it('records each edit on the history and opens no journal', () => {
    const { state, history, m, bump } = counter(() => false);
    bump(1);
    m.enterMode('path-edit', { targetId: 'p' });
    expect(m.getActiveJournal()).toBe(null);
    expect(m.getActiveTargetId()).toBe('p');
    bump(10);
    bump(100);
    expect(history.undoDepth()).toBe(3);
    history.undo();
    expect(state.n).toBe(11);
    m.exitMode();
    expect(m.registry.current().id).toBe('normal');
    expect(history.undoDepth()).toBe(2);
  });

  it('discardMode takes back only the edits made since entering', () => {
    const { state, history, m, bump } = counter(() => false);
    bump(1);
    m.enterMode('path-edit', { targetId: 'p' });
    bump(10);
    bump(100);
    m.discardMode();
    expect(state.n).toBe(1);
    expect(history.undoDepth()).toBe(1);
    expect(m.registry.current().id).toBe('normal');
  });

  it('holds edits only once the open mode records one, in a session or in a journal', () => {
    const { m, bump } = counter(() => false);
    expect(m.holdsEdits()).toBe(false);
    m.enterMode('path-edit', { targetId: 'p' });
    expect(m.holdsEdits()).toBe(false);
    bump(1);
    expect(m.holdsEdits()).toBe(true);
    m.exitMode();
    expect(m.holdsEdits()).toBe(false);
    m.enterMode('free-transform', { targetId: 'sel' });
    expect(m.holdsEdits()).toBe(false);
    bump(1);
    expect(m.holdsEdits()).toBe(true);
    m.getActiveJournal()!.undo();
    expect(m.holdsEdits()).toBe(false);
  });

  it('discardMode takes back the edits a capped history evicted, as one entry', () => {
    const state = { n: 0 };
    const add = (by: number): Op => ({ apply: () => { state.n += by; }, invert: () => add(-by) });
    const history = createHistory(state, { historyLimit: 2 });
    const m = createModeMachine({ modes: DEFAULT_MODES, history, journalSoftModes: () => false });
    history.applyOps([add(1)], 'bump');
    m.enterMode('path-edit', { targetId: 'p' });
    for (const by of [10, 100, 1000]) history.applyOps([add(by)], 'bump');
    m.discardMode();
    expect(state.n).toBe(1);
    expect(history.undoDepth()).toBe(1);
    history.undo();
    expect(state.n).toBe(11);
  });

  it('still journals a strict mode', () => {
    const { m } = counter(() => false);
    m.enterMode('free-transform', { targetId: 'sel' });
    expect(m.getActiveJournal()).not.toBe(null);
  });

  it('discardMode takes back an edit that would coalesce into the entry made before the mode', () => {
    const { state, history, m } = counter(() => false);
    const add = (by: number): Op => ({ apply: () => { state.n += by; }, invert: () => add(-by) });
    const nudge = (by: number): void => {
      state.n += by;
      history.recordEntry([add(by)], 'nudge', { coalesceKey: 'nudge' });
    };
    nudge(1);
    m.enterMode('path-edit', { targetId: 'p' });
    nudge(10);
    m.discardMode();
    expect(state.n).toBe(1);
  });

  it('discardMode brings back an entry the mode coalesced into and then undid without the mode\'s edit', () => {
    const { state, history, m } = counter(() => false);
    const add = (by: number): Op => ({ apply: () => { state.n += by; }, invert: () => add(-by) });
    const nudge = (by: number): void => {
      state.n += by;
      history.recordEntry([add(by)], 'nudge', { coalesceKey: 'nudge' });
    };
    nudge(1);
    m.enterMode('path-edit', { targetId: 'p' });
    nudge(10);
    history.undo();
    m.discardMode();
    expect(state.n).toBe(1);
    history.undo();
    expect(state.n).toBe(0);
  });

  it('discardMode returns to the state at entry when the mode undid entries made before it', () => {
    const { state, m, bump, history } = counter(() => false);
    bump(1);
    bump(2);
    m.enterMode('path-edit', { targetId: 'p' });
    history.undo();
    history.undo();
    bump(10);
    m.discardMode();
    expect(state.n).toBe(3);
    history.undo();
    expect(state.n).toBe(1);
  });

  it('discardMode takes back a redo the mode made of an entry undone before it', () => {
    const { state, m, bump, history } = counter(() => false);
    bump(1);
    bump(2);
    history.undo();
    m.enterMode('path-edit', { targetId: 'p' });
    history.redo();
    m.discardMode();
    expect(state.n).toBe(1);
    history.redo();
    expect(state.n).toBe(3);
  });

  it('discardMode redoes the entries the mode undid, keeping them, and leaves its own edit off redo', () => {
    const { state, m, bump, history } = counter(() => false);
    bump(1);
    bump(2);
    const ids = history.entries().undo.map((e) => e.id);
    m.enterMode('path-edit', { targetId: 'p' });
    history.undo();
    history.undo();
    m.discardMode();
    expect(history.entries().undo.map((e) => e.id)).toEqual(ids);
    m.enterMode('path-edit', { targetId: 'p' });
    bump(10);
    history.undo();
    history.undo();
    m.discardMode();
    expect(state.n).toBe(3);
    expect(history.entries().undo.map((e) => e.id)).toEqual(ids);
    expect(history.canRedo()).toBe(false);
  });

  it('discardMode brings back lost entries that share a coalesce key as one entry each', () => {
    const state = { n: 0 };
    let t = 0;
    const history = createHistory(state, { now: () => t, coalesceWindowMs: 500 });
    const add = (by: number, coalesceKey?: string): Op => ({
      apply: () => { state.n += by; }, invert: () => add(-by, coalesceKey), ...(coalesceKey ? { coalesceKey } : {}),
    });
    const m = createModeMachine({ modes: DEFAULT_MODES, history, journalSoftModes: () => false });
    history.applyOps([add(1, 'nudge')], 'nudge');
    t = 1000;
    history.applyOps([add(2, 'nudge')], 'nudge');
    m.enterMode('path-edit', { targetId: 'p' });
    history.undo();
    history.undo();
    history.applyOps([add(10)], 'bump');
    m.discardMode();
    expect(state.n).toBe(3);
    expect(history.undoDepth()).toBe(2);
  });

  it('discardMode leaves nothing to redo, as it does with a journal', () => {
    for (const journal of [true, false]) {
      const { state, history, m, bump } = counter(() => journal);
      bump(1);
      m.enterMode('path-edit', { targetId: 'p' });
      bump(10);
      m.discardMode();
      expect(history.canRedo()).toBe(false);
      expect(state.n).toBe(1);
    }
  });
});

describe('attach and detach', () => {
  it('a detached machine opens in `initial` without touching the history, and records once attached', () => {
    const history = createHistory({});
    const m = createModeMachine({ modes: DEFAULT_MODES, history, initial: 'path-edit', initialTargetId: 'p', detached: true });
    expect(m.registry.current().id).toBe('path-edit');
    expect(m.getActiveTargetId()).toBe('p');
    expect(m.getActiveJournal()).toBeNull();
    expect(history.activeJournal?.()).toBeNull();
    m.attach();
    expect(m.getActiveJournal()).not.toBeNull();
  });

  it('detach lands the open journal on the history as one entry, keeping the mode, and attach opens a new one', () => {
    const { state, history, m, bump } = counter();
    m.enterMode('path-edit', { targetId: 'p' });
    bump(1);
    bump(2);
    m.detach();
    expect(m.registry.current().id).toBe('path-edit');
    expect(m.getActiveJournal()).toBeNull();
    expect(history.undoDepth()).toBe(1);
    bump(4);
    expect(history.undoDepth()).toBe(2);
    m.attach();
    bump(8);
    m.exitMode();
    expect(history.undoDepth()).toBe(3);
    expect(state.n).toBe(15);
  });

  it('a detached strict mode still commits and cancels', () => {
    const history = createHistory({});
    const m = createModeMachine({ modes: DEFAULT_MODES, history, detached: true });
    m.enterMode('crop', {});
    m.cancelMode();
    expect(m.registry.current().id).toBe('normal');
    m.enterMode('crop', {});
    m.commitMode();
    expect(m.registry.current().id).toBe('normal');
  });
});

describe('journals that refuse to open or close, and what listeners find', () => {
  it('a commit observer finds no active journal, so an edit it makes reaches the history', () => {
    const { state, history, m, bump } = counter();
    m.enterMode('crop', {});
    bump(1);
    let followed = false;
    history.subscribe(() => {
      if (followed) return;
      followed = true;
      expect(m.getActiveJournal()).toBeNull();
      bump(10);
    });
    m.commitMode();
    expect(state.n).toBe(11);
    expect(history.entries().undo.map((e) => e.label)).toEqual(['Crop', 'bump']);
  });

  it('an observer that moves the machine to another mode as one commits leaves that mode open', () => {
    const { history, m, bump } = counter();
    m.enterMode('path-edit', { targetId: 'p' });
    bump(1);
    const off = history.subscribe(() => { off(); enterModeOn(m, 'text-edit', 't'); });
    m.exitMode();
    expect(m.registry.current().id).toBe('text-edit');
    expect(m.getActiveJournal()?.targetId).toBe('t');
  });

  it('attach can be tried again once the journal in its way closes', () => {
    const history = createHistory({});
    const m = createModeMachine({ modes: DEFAULT_MODES, history, initial: 'crop', detached: true });
    const other = history.beginJournal({ label: 'other' });
    expect(() => m.attach()).toThrow('already active');
    other.cancel();
    m.attach();
    expect(m.getActiveJournal()).not.toBeNull();
  });

  it('closing a mode or detaching over a nested journal fails and can be tried again', () => {
    for (const [mode, close] of [
      ['path-edit', 'exitMode'], ['crop', 'commitMode'], ['crop', 'leaveMode'], ['crop', 'detach'],
    ] as const) {
      const { state, history, m, bump } = counter();
      m.enterMode(mode, { targetId: 'p' });
      const journal = m.getActiveJournal()!;
      bump(1);
      const child = journal.beginJournal({ label: 'child' });
      expect(() => m[close]()).toThrow('still active');
      expect(m.registry.current().id).toBe(mode);
      expect(m.getActiveJournal()).toBe(journal);
      child.cancel();
      m[close]();
      expect(m.getActiveJournal()).toBeNull();
      expect(history.activeJournal?.()).toBeNull();
      expect(history.undoDepth()).toBe(1);
      expect(state.n).toBe(1);
    }
  });
});
