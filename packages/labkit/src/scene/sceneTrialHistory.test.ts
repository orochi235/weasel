import { createScene, type RectPose } from '@weasel-js/core';
import {
  createAddGuideOp,
  createRemoveGuideOp,
  createReplaceGuideOp,
  type Guide,
  type GuideStore,
} from '@weasel-js/guides';
import type { Op } from '@weasel-js/history';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TRIAL_EDIT_OP, TRIAL_GUIDES_OP } from '../trial/trialEditOp';
import type { TrialHistorySource } from '../trial/trialHistory';
import { editStamp } from '../undo/editStamp';
import { sceneTrialHistory, stampSceneEdits } from './sceneTrialHistory';

const POSE: RectPose = { x: 0, y: 0, width: 10, height: 10 };
const make = () => createScene<{ n: number }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('sceneTrialHistory', () => {
  it('stamps a scene edit after a mark made in the same millisecond', () => {
    vi.spyOn(Date, 'now').mockReturnValue(5_000_000);
    const scene = make();
    const stamps = new Map<number, number>();
    const stop = stampSceneEdits(scene, stamps);
    const source = sceneTrialHistory(scene, stamps);
    const mark = editStamp();
    scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n: 1 } });
    expect(source.undoStamp?.()).toBeGreaterThan(mark);
    scene.undo();
    expect(source.redoStamp?.()).toBeGreaterThan(mark);
    expect(editStamp()).toBeGreaterThan(source.redoStamp?.() ?? Number.POSITIVE_INFINITY);
    stop();
  });

  it("falls back to the scene's own timestamps for edits made before stamping began", () => {
    const scene = make();
    scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n: 1 } });
    const source = sceneTrialHistory(scene, new Map());
    expect(source.undoStamp?.()).toBe(scene.history.timestampAt(0));
  });

  it('drops what the scene could redo, keeping what it can undo', () => {
    const scene = make();
    scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n: 1 } });
    scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n: 2 } });
    scene.undo();
    const source = sceneTrialHistory(scene);
    source.dropRedo?.();
    expect(source.canRedo()).toBe(false);
    expect(source.canUndo()).toBe(true);
  });

  it('forgets the stamps of entries the scene no longer holds', () => {
    const scene = make();
    const stamps = new Map<number, number>();
    const stop = stampSceneEdits(scene, stamps);
    for (let n = 0; n < 200; n++) {
      scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n } });
      scene.undo();
    }
    expect(stamps.size).toBeLessThan(40);
    stop();
  });

  it('makes a batch one entry, a settings entry recorded in it included, folding a run under one key', () => {
    const scene = make();
    const source = sceneTrialHistory(scene);
    const settings = { n: 0 };
    const setting = (to: number) => {
      const from = settings.n;
      settings.n = to;
      const op = (a: number, b: number): Op => ({
        label: 'settings',
        apply: () => {
          settings.n = b;
        },
        invert: () => op(b, a),
      });
      return op(from, to);
    };
    source.batch?.(
      'config.change',
      () => {
        source.record(setting(1), 'config.change');
        scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n: 1 } });
      },
      { coalesceKey: 'k' },
    );
    source.batch?.(
      'config.change',
      () => {
        scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n: 2 } });
      },
      { coalesceKey: 'k' },
    );
    expect(scene.historyEntries()).toHaveLength(1);
    scene.undo();
    expect(scene.nodes.size).toBe(0);
    expect(settings.n).toBe(0);
    expect(scene.canUndo()).toBe(false);
    scene.redo();
    expect(scene.nodes.size).toBe(2);
    expect(settings.n).toBe(1);
  });

  it('restores into the same scene again, from a second source too, rebuilding with the latest', () => {
    const scene = make();
    const recorded: Op = {
      name: TRIAL_EDIT_OP,
      args: { n: 1 },
      label: 'settings',
      apply: () => {},
      invert: () => recorded,
    };
    sceneTrialHistory(scene).record(recorded, 'settings');
    const saved = sceneTrialHistory(scene).serialize?.();
    const undone: string[] = [];
    const rebuildAs = (who: string) => (): Op => ({
      label: 'settings',
      apply: () => {},
      invert: () => ({
        label: 'settings',
        apply: () => {
          undone.push(who);
        },
        invert: () => recorded,
      }),
    });
    const source = sceneTrialHistory(scene);
    source.restore?.(saved, rebuildAs('first'));
    expect(() => source.restore?.(saved, rebuildAs('first'))).not.toThrow();
    expect(() => sceneTrialHistory(scene).restore?.(saved, rebuildAs('second'))).not.toThrow();
    scene.undo();
    expect(undone).toEqual(['second']);
  });

  it('clears both stacks and their stamps, the settings entries included', () => {
    const scene = make();
    const stamps = new Map<number, number>();
    const stop = stampSceneEdits(scene, stamps);
    const source = sceneTrialHistory(scene, stamps);
    scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n: 1 } });
    source.record(
      {
        label: 'settings',
        apply: () => {},
        invert: () => ({ label: 'settings', apply: () => {}, invert: () => ({}) as Op }),
      },
      'settings',
    );
    scene.undo();
    expect(source.clear).toBeDefined();
    source.clear?.();
    expect(source.canUndo()).toBe(false);
    expect(source.canRedo()).toBe(false);
    expect(stamps.size).toBe(0);
    stop();
  });
  it('saves no guide or layer-list step, so the saved history restores', () => {
    const scene = make();
    scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n: 1 } });
    const guides: Op = {
      name: TRIAL_GUIDES_OP,
      sessionOnly: true,
      label: 'guides.change',
      apply: () => {},
      invert: () => guides,
    };
    sceneTrialHistory(scene).record(guides, 'guides.change');
    const saved = sceneTrialHistory(scene).serialize?.();
    const into = make();
    into.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n: 1 } });
    into.history.clear();
    expect(() => sceneTrialHistory(into).restore?.(saved, () => null)).not.toThrow();
    expect(into.historyEntries()).toHaveLength(1);
  });
  it('restores a saved history naming an op the scene no longer registers, keeping every other entry', () => {
    const scene = make();
    scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n: 1 } });
    const saved = sceneTrialHistory(scene).serialize?.() as {
      history: { undoStack: { forwardOps: { name?: string }[] }[] };
    };
    const renamed = structuredClone(saved);
    renamed.history.undoStack.push({
      ...structuredClone(renamed.history.undoStack[0]),
      id: 99,
      forwardOps: [{ name: 'gone:op', args: {} }],
      baseOps: [{ name: 'gone:op', args: {} }],
    } as never);
    const into = make();
    expect(() => sceneTrialHistory(into).restore?.(renamed, () => null)).not.toThrow();
    expect(into.historyEntries()).toHaveLength(2);
  });

  it('keeps its own entries and their stamps when the saved history is in a form it cannot read', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const scene = make();
    const stamps = new Map<number, number>();
    const stop = stampSceneEdits(scene, stamps);
    const source = sceneTrialHistory(scene, stamps);
    scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n: 1 } });
    const stamp = source.undoStamp?.();
    const saved = source.serialize?.() as { history: object; stamps: [number, number][] };
    source.restore?.(
      {
        history: { ...saved.history, form: -1 },
        stamps: saved.stamps.map(([id, at]) => [id, at + 1000]),
      },
      () => null,
    );
    expect(scene.historyEntries()).toHaveLength(1);
    expect(source.undoStamp?.()).toBe(stamp);
    stop();
  });
});

describe('guides edited inside a batch', () => {
  const guide = (offset: number): Guide => ({ id: 'g', axis: 'x', offset });
  function store(first: Guide[]): GuideStore {
    let guides = first;
    return {
      getGuides: () => guides,
      addGuide: (g, at = guides.length) => {
        const i = guides.findIndex((h) => h.id === g.id);
        guides = [...guides];
        guides.splice(i < 0 ? at : i, i < 0 ? 0 : 1, g);
      },
      removeGuide: (id) => {
        guides = guides.filter((g) => g.id !== id);
      },
    };
  }

  it.each([
    ['added', [], [guide(80)], (s: GuideStore) => createAddGuideOp(s, guide(80))],
    [
      'moved',
      [guide(80)],
      [guide(140)],
      (s: GuideStore) => createReplaceGuideOp(s, guide(80), guide(140)),
    ],
    ['removed', [guide(80)], [], (s: GuideStore) => createRemoveGuideOp(s, guide(80))],
  ])(
    'takes back and makes again a guide %s beside a scene edit, as one step',
    (_how, was, now, op) => {
      const scene = make();
      const source = sceneTrialHistory(scene);
      const guides = store(was);
      source.batch?.('config.change', () => {
        scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n: 1 } });
        const step = op(guides);
        step.apply(undefined);
        source.record(step, 'guides.change');
      });
      expect(scene.historyEntries()).toHaveLength(1);
      scene.undo();
      expect([guides.getGuides(), scene.nodes.size]).toEqual([was, 0]);
      scene.redo();
      expect([guides.getGuides(), scene.nodes.size]).toEqual([now, 1]);
    },
  );
});

describe('a journal open on the scene', () => {
  function setup() {
    vi.spyOn(Date, 'now').mockReturnValue(5_000_000);
    const scene = make();
    const stamps = new Map<number, number>();
    const stop = stampSceneEdits(scene, stamps);
    const source = sceneTrialHistory(scene, stamps);
    const add = (n: number) => scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n } });
    return { scene, source, add, stop };
  }
  const undoStamp = (s: TrialHistorySource) => s.undoStamp?.() ?? Number.NaN;
  const redoStamp = (s: TrialHistorySource) => s.redoStamp?.() ?? Number.NaN;

  it("orders the journal's edits against marks made before and after them, and once committed", () => {
    const { scene, source, add, stop } = setup();
    add(1);
    const before = editStamp();
    const journal = scene.history.beginJournal({ label: 'session' });
    expect(source.undoStamp?.()).toBeUndefined();
    add(2);
    const after = editStamp();
    expect(undoStamp(source)).toBeGreaterThan(before);
    expect(undoStamp(source)).toBeLessThan(after);
    scene.undo();
    expect(redoStamp(source)).toBeGreaterThan(before);
    expect(redoStamp(source)).toBeLessThan(after);
    scene.redo();
    journal.commit();
    expect(undoStamp(source)).toBeGreaterThan(after);
    scene.undo();
    expect(undoStamp(source)).toBeLessThan(before);
    stop();
  });

  it("stamps an outer journal's entries while one is open inside it", () => {
    const { scene, source, add, stop } = setup();
    scene.history.beginJournal({ label: 'outer' });
    const inner = scene.history.beginJournal({ label: 'inner' });
    add(1);
    const mark = editStamp();
    inner.commit();
    expect(undoStamp(source)).toBeGreaterThan(mark);
    stop();
  });

  it("drops the journal's redo, and the scene's under it, so neither comes back as it is canceled", () => {
    const { scene, source, add, stop } = setup();
    add(1);
    add(2);
    scene.undo();
    const journal = scene.history.beginJournal({ label: 'session' });
    add(3);
    scene.undo();
    expect(source.canRedo()).toBe(true);
    source.dropRedo?.();
    expect(source.canRedo()).toBe(false);
    journal.cancel();
    expect(source.canRedo()).toBe(false);
    expect(source.canUndo()).toBe(true);
    stop();
  });

  it("drops a suspended journal's redo, so resuming it brings none back", () => {
    const { scene, source, add, stop } = setup();
    const journal = scene.history.beginJournal({ label: 'session' });
    add(1);
    add(2);
    scene.undo();
    journal.suspend();
    source.dropRedo?.();
    scene.history.resumeJournal(journal);
    expect(source.canRedo()).toBe(false);
    expect(source.canUndo()).toBe(true);
    stop();
  });

  it('drops the redo of a journal opened inside another, suspended or active', () => {
    const { scene, source, add, stop } = setup();
    const outer = scene.history.beginJournal({ label: 'outer' });
    add(1);
    add(2);
    scene.undo();
    const inner = outer.beginJournal({ label: 'inner' });
    add(3);
    add(4);
    scene.undo();
    inner.suspend();
    source.dropRedo?.();
    expect(outer.canRedo()).toBe(false);
    outer.resumeJournal(inner);
    expect(inner.canRedo()).toBe(false);
    stop();
  });
});
