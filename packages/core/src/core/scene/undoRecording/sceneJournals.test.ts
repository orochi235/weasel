import { describe, expect, it } from 'vitest';
import { createHistory, type Journal } from '@weasel-js/history';
import type { SceneHistoryEnv } from '../undo/historyFacade';
import { createSceneJournals } from './sceneJournals';

function journals() {
  const engine = createHistory({});
  let open: () => Journal | null = () => null;
  const env: SceneHistoryEnv = {
    engine,
    stackChange: (fn) => fn(),
    applying: (step) => step(),
    causing: (op) => op,
    replay: (_direction, step) => step(),
    restoring: (restore) => restore(),
    joinApplying: () => false,
    joinApplied: () => false,
    notify: () => {},
    refuseUntracked: () => {},
    refuseInBatch: () => {},
    runArrivalEdit: (ops, run) => run(ops),
    labeled: (_label, fn) => fn(),
    activeJournal: () => open(),
    batch: (_label, write) => write(),
    deliver: (listener, subscribe) => subscribe(listener),
  };
  const sj = createSceneJournals(env);
  open = sj.innermost;
  return sj;
}

describe('createSceneJournals', () => {
  it('forgets a journal its parent closed', () => {
    const sj = journals();
    const outer = sj.begin({ label: 'outer' });
    sj.begin({ label: 'inner' });
    outer.cancel();
    expect(sj.opened()).toEqual([]);
  });

  it('forgets a suspended journal inside one that cancelled', () => {
    const sj = journals();
    const outer = sj.begin({ label: 'outer' });
    sj.begin({ label: 'inner' }).suspend();
    outer.cancel();
    expect(sj.opened()).toEqual([]);
  });

  it('resumes a suspended journal inside an active one', () => {
    const sj = journals();
    const outer = sj.begin({ label: 'outer' });
    const inner = sj.begin({ label: 'inner' });
    inner.suspend();
    expect(sj.innermost()).toBe(outer);
    sj.resume(inner);
    expect(sj.innermost()).toBe(inner);
  });
});
