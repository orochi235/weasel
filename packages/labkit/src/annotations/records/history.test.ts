/**
 * Undo across targets. Each target's marks live in their own scene, and each
 * scene owns its own undo stack — so "take back the last thing I did" is an
 * ordering question labkit has to answer, not something a single scene knows.
 */
import { createScene } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import { asHistoryScene, type HistoryScene, MarkHistory } from './history';
import { createMarkStore } from './store';
import type { AnnotationInit, AnnotationTargetInfo } from '../types';

const TARGETS: AnnotationTargetInfo[] = [
  { id: 'left', content: { width: 200, height: 100 } },
  { id: 'right', content: { width: 200, height: 100 } },
];

const MARK = {
  kind: 'rect',
  frac: { x: 0.1, y: 0.1, width: 0.2, height: 0.2 },
} satisfies Omit<AnnotationInit, 'target'>;

const store = () => createMarkStore({ targets: () => TARGETS });

describe('undo across targets', () => {
  it('takes back the last change wherever it was made', () => {
    const s = store();
    s.add({ ...MARK, target: 'left' });
    s.add({ ...MARK, target: 'right' });
    const third = s.add({ ...MARK, target: 'left' });

    expect(s.undo()).toBe(true);
    expect(s.get(third)).toBeUndefined();
    expect(s.query({ target: 'right' })).toHaveLength(1);

    // Now the most recent surviving change is on the *other* target.
    expect(s.undo()).toBe(true);
    expect(s.query({ target: 'right' })).toHaveLength(0);
    expect(s.query({ target: 'left' })).toHaveLength(1);
  });

  it('redoes in the reverse order, and bottoms out', () => {
    const s = store();
    s.add({ ...MARK, target: 'left' });
    s.add({ ...MARK, target: 'right' });

    expect(s.canUndo()).toBe(true);
    expect(s.canRedo()).toBe(false);
    s.undo();
    s.undo();
    expect(s.canUndo()).toBe(false);
    expect(s.undo()).toBe(false);
    expect(s.query()).toHaveLength(0);

    expect(s.redo()).toBe(true);
    expect(s.query({ target: 'left' })).toHaveLength(1);
    expect(s.redo()).toBe(true);
    expect(s.query({ target: 'right' })).toHaveLength(1);
    expect(s.canRedo()).toBe(false);
  });

  it('drops the redo stack when a new mark lands after an undo', () => {
    const s = store();
    s.add({ ...MARK, target: 'left' });
    s.undo();
    expect(s.canRedo()).toBe(true);
    s.add({ ...MARK, target: 'right' });
    expect(s.canRedo()).toBe(false);
  });

  it("drops another target's scene redo when a change lands, so its pane cannot redo it", () => {
    const s = store();
    s.add({ ...MARK, target: 'left' });
    s.add({ ...MARK, target: 'right' });
    s.undo();
    s.add({ ...MARK, target: 'left' });

    expect(s.canRedo()).toBe(false);
    expect(s.openScene('right').canRedo()).toBe(false);
    expect(s.openScene('right').redo()).toBe(false);
    expect(s.query({ target: 'right' })).toHaveLength(0);
  });

  it('undoes and redoes updates sharing a coalesce key across targets as one step', () => {
    const s = store();
    const left = s.add({ ...MARK, target: 'left' });
    const right = s.add({ ...MARK, target: 'right' });
    for (const width of [2, 3, 4]) {
      s.update(left, { width }, { coalesceKey: 'restyle:width' });
      s.update(right, { width }, { coalesceKey: 'restyle:width' });
    }
    s.update(left, { title: 'later' });

    s.undo();
    expect(s.get(left)?.title).toBeUndefined();
    s.undo();
    expect(s.get(left)?.width).toBeUndefined();
    expect(s.get(right)?.width).toBeUndefined();
    expect(s.query()).toHaveLength(2);

    s.redo();
    expect(s.get(left)?.width).toBe(4);
    expect(s.get(right)?.width).toBe(4);
  });

  it('keeps a change made after a keyed burst out of its step', () => {
    const s = store();
    const left = s.add({ ...MARK, target: 'left' });
    s.update(left, { width: 3 }, { coalesceKey: 'k' });
    s.add({ ...MARK, target: 'right' });
    s.undo();
    expect(s.query({ target: 'right' })).toHaveLength(0);
    expect(s.get(left)?.width).toBe(3);
  });

  it('takes back a keyed write made after another target changed before that change', () => {
    const s = store();
    const left = s.add({ ...MARK, target: 'left' });
    const right = s.add({ ...MARK, target: 'right' });
    s.update(left, { width: 3 }, { coalesceKey: 'k' });
    s.update(right, { title: 'between' });
    s.update(left, { width: 5 }, { coalesceKey: 'k' });

    s.undo();
    expect(s.get(left)?.width).toBe(3);
    expect(s.get(right)?.title).toBe('between');
  });

  it("keeps a keyed write made after a change elsewhere in the trial out of the earlier one's step", () => {
    const s = store();
    const left = s.add({ ...MARK, target: 'left' });
    s.update(left, { title: 'a' }, { coalesceKey: 'k' });
    // What a trial's own undoable change tells the marks.
    s.dropRedo();
    s.update(left, { title: 'ab' }, { coalesceKey: 'k' });

    s.undo();
    expect(s.get(left)?.title).toBe('a');
  });

  it('follows an undo driven from inside a pane, not just its own', () => {
    // A pane's own Cmd+Z calls scene.undo() directly. Tracking the ordering
    // off the subscribe callback alone would read that as one more change and
    // append to the undo stack, leaving redo dead.
    const s = store();
    s.add({ ...MARK, target: 'left' });
    s.openScene('left').undo();

    expect(s.query()).toHaveLength(0);
    expect(s.canRedo()).toBe(true);
    expect(s.canUndo()).toBe(false);
    expect(s.redo()).toBe(true);
    expect(s.query({ target: 'left' })).toHaveLength(1);
  });

  it("follows a redo driven from inside a pane, keeping another target's redo", () => {
    const s = store();
    s.add({ ...MARK, target: 'left' });
    s.add({ ...MARK, target: 'right' });
    s.undo();
    s.undo();
    s.openScene('left').redo();

    expect(s.query({ target: 'left' })).toHaveLength(1);
    expect(s.canRedo()).toBe(true);
    expect(s.redo()).toBe(true);
    expect(s.query({ target: 'right' })).toHaveLength(1);
    expect(s.canRedo()).toBe(false);
  });

  it('still drops the redo order when a change lands at the depth a redo would reach', () => {
    const s = store();
    s.add({ ...MARK, target: 'left' });
    s.add({ ...MARK, target: 'right' });
    s.undo();
    s.undo();
    s.add({ ...MARK, target: 'left' });
    expect(s.canRedo()).toBe(false);
  });
});

describe('the ordering over scenes whose history moves more than one step at a time', () => {
  /** Two scenes followed by one ordering, as a store wires them, `a` with the options given. */
  function pair(aLimit?: number) {
    const history = new MarkHistory();
    const make = (limit?: number) =>
      createScene<{ n: number }, 'marks'>({
        systemLayers: [{ id: 'marks' }],
        ...(limit !== undefined ? { historyLimit: limit } : {}),
      });
    const scenes = { a: make(aLimit), b: make() };
    for (const [target, scene] of Object.entries(scenes)) {
      history.track(target, asHistoryScene(scene));
      scene.subscribe(() => history.observe(target, asHistoryScene(scene)));
    }
    const at = (t: string): HistoryScene | undefined =>
      t === 'a' || t === 'b' ? asHistoryScene(scenes[t]) : undefined;
    let n = 0;
    const add = (t: 'a' | 'b') =>
      scenes[t].add({
        kind: 'mark',
        layer: 'marks',
        pose: { x: 0, y: 0, width: 1, height: 1 },
        data: { n: n++ },
      });
    const count = (t: 'a' | 'b') => scenes[t].renderOrderNodes().length;
    return { history, scenes, at, add, count };
  }

  it('takes back the newest edit first on a scene at its history limit', () => {
    const { history, at, add, count } = pair(1);
    add('a');
    add('b');
    add('a');
    expect(history.undo(at)).toBe(true);
    expect([count('a'), count('b')]).toEqual([1, 1]);
    expect(history.undo(at)).toBe(true);
    expect([count('a'), count('b')]).toEqual([1, 0]);
    expect(history.canUndo(at)).toBe(false);
  });

  it('redoes every entry a jump back crossed', () => {
    const { history, scenes, at, add, count } = pair();
    add('b');
    add('a');
    add('a');
    add('a');
    scenes.a.jumpToHistoryIndex(0);
    expect(count('a')).toBe(0);
    for (let i = 1; i <= 3; i++) {
      expect(history.redo(at)).toBe(true);
      expect(count('a')).toBe(i);
    }
    expect(history.canRedo(at)).toBe(false);
    // The order is whole again: undo walks back through a's edits, then b's.
    for (let i = 0; i < 3; i++) history.undo(at);
    expect([count('a'), count('b')]).toEqual([0, 1]);
    history.undo(at);
    expect(count('b')).toBe(0);
  });

  it('reads a prune as edits gone, not undone: nothing comes back to redo', () => {
    const { history, scenes, at, add, count } = pair();
    add('a');
    add('b');
    add('a');
    scenes.a.history.prune(Number.POSITIVE_INFINITY);
    expect(count('a')).toBe(2);
    expect(history.canRedo(at)).toBe(false);
    expect(history.toJSON().undoable.map((s) => s.target)).toEqual(['b']);
    expect(history.undo(at)).toBe(true);
    expect(count('b')).toBe(0);
    expect(history.toJSON().redoable.map((s) => s.target)).toEqual(['b']);
  });

  it('leaves the order alone on a notification that changes no entry', () => {
    const { history, scenes, at, add } = pair();
    const node = add('a');
    add('b');
    const before = history.toJSON();
    scenes.a.setSelection([node]);
    expect(history.toJSON()).toEqual(before);
    expect(history.canUndo(at)).toBe(true);
  });
});

describe('a direct scene undo between two keyed writes', () => {
  it('closes the group, so the later write is a step of its own', () => {
    const s = store();
    const left = s.add({ ...MARK, target: 'left' });
    const right = s.add({ ...MARK, target: 'right' });
    s.update(left, { width: 3 }, { coalesceKey: 'k' });
    s.update(right, { width: 3 }, { coalesceKey: 'k' });
    s.openScene('right').undo();
    s.update(left, { width: 5 }, { coalesceKey: 'k' });

    s.undo();
    expect(s.get(left)?.width).toBe(3);
    expect(s.get(right)?.width).toBeUndefined();
  });
});
