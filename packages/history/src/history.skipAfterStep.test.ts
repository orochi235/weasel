/** `onSkip` is delivered once the step that met the skip has settled and been heard, so a callback may change the
 *  history without the step undoing what it did. */
import { describe, expect, it } from 'vitest';
import { createHistory, type History, type RebuildContext, type RestoreOptions, type SerializedHistoryEntry } from './history';
import type { Op } from './op';

type Cells = Record<string, number>;

const entry = (id: number, name: string): SerializedHistoryEntry =>
  ({ id, label: `e${id}`, forwardOps: [{ name, args: {} }], baseOps: [{ name, args: {} }] });

/** `w` rebuilds to a write of x; `soft` to one that, while `soft.degraded`, reports itself skipped and changes nothing;
 *  anything else restores as a placeholder. */
function restored(names: string[], onSkip: (history: History) => void, more: Partial<RestoreOptions> = {}) {
  const cells: Cells = { x: 0, y: 0 };
  const soft = { degraded: false };
  const warnings: string[] = [];
  const write = (key: string, to: number, from: number): Op => ({ apply() { cells[key] = to; }, invert: () => write(key, from, to) });
  const degrading = (context: RebuildContext, forward = true): Op => ({
    apply() {
      if (soft.degraded) {
        context.skipped('soft', {}, 'degraded');
        return 'noop';
      }
      cells.y = forward ? 1 : 0;
      return undefined;
    },
    invert: () => degrading(context, !forward),
  });
  const history: History = createHistory(cells, {
    debug: { log: () => {}, warn: (m) => warnings.push(m) },
    rebuildOp: (name, _args, context) => name === 'w' ? write('x', 1, 0) : name === 'soft' ? degrading(context) : null,
  });
  history.restore({ version: 1, undoStack: names.map((name, i) => entry(i + 1, name)), redoStack: [], nextEntryId: 9 } as never, {
    recovery: 'best-effort', onSkip: () => onSkip(history), ...more,
  });
  cells.x = names.includes('w') ? 1 : 0;
  cells.y = names.includes('soft') ? 1 : 0;
  return { cells, history, soft, warnings, write };
}

describe('onSkip, once the step has settled', () => {
  it('is heard after the step, and a clear it makes stays cleared', () => {
    const heard: string[] = [];
    const { history } = restored(['gone'], (h) => { heard.push('skip'); h.clear(); });
    history.observe((step) => heard.push(step.kind));
    history.undo();
    expect(heard).toEqual(['undo', 'skip', 'clear']);
    expect([history.undoDepth(), history.redoDepth()]).toEqual([0, 0]);
  });

  it('may step the history again', () => {
    let once = true;
    const { cells, history } = restored(['w', 'gone'], (h) => { if (once) { once = false; h.undo(); } });
    history.undo();
    expect([history.undoDepth(), history.redoDepth()]).toEqual([0, 2]);
    expect(cells.x).toBe(0);
  });

  it('may push, which retires the redo stack the step filled', () => {
    let pushed = false;
    const fixture = restored(['gone'], (h) => {
      if (pushed) return;
      pushed = true;
      h.apply(fixture.write('x', 5, 0), 'set');
    });
    fixture.history.undo();
    expect([fixture.history.undoDepth(), fixture.history.redoDepth()]).toEqual([1, 0]);
    expect(fixture.cells.x).toBe(5);
  });

  it('is heard for an op a rebuilt op reports skipped through its context', () => {
    const heard: string[] = [];
    const { history, soft } = restored(['soft'], () => heard.push('skip'));
    history.observe((step) => heard.push(step.kind));
    soft.degraded = true;
    history.undo();
    expect(heard).toEqual(['undo', 'skip']);
  });

  it('is heard after a session discard that steps past one', () => {
    const heard: string[] = [];
    const { history, soft } = restored(['soft'], () => heard.push('skip'));
    const session = history.beginSession();
    history.undo();
    history.observe((step) => heard.push(step.kind));
    soft.degraded = true;
    session.discard();
    expect(heard).toEqual(['discard', 'skip']);
  });

  it('logs a throw from the callback and leaves the step done', () => {
    const { history, warnings } = restored(['gone'], () => { throw new Error('listener broke'); });
    expect(() => history.undo()).not.toThrow();
    expect(history.redoDepth()).toBe(1);
    expect(warnings.join('\n')).toMatch(/onSkip callback threw.*listener broke/);
  });
});
