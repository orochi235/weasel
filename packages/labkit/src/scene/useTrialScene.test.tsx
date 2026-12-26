import { act, renderHook } from '@testing-library/react';
import { createHistory, createScene, type RectPose } from '@weasel-js/core';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { sceneTrialHistory } from './sceneTrialHistory';
import { type SceneTrialState, useTrialScene } from './useTrialScene';

type State = SceneTrialState<{ n: number }, 'main', RectPose>;
const POSE: RectPose = { x: 0, y: 0, width: 10, height: 10 };
const create = () =>
  createScene<{ n: number }, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    initial: [{ kind: 'mark', layer: 'main', data: { n: 0 }, pose: POSE }],
  });

function useHarness() {
  const [state, setState] = useState<State>({ scene: null });
  const scene = useTrialScene({ state, setState }, create);
  return { state, setState, scene };
}

describe('useTrialScene', () => {
  it('leaves state.scene null when a Reset clears a scene that has history', () => {
    const { result } = renderHook(useHarness);
    act(() => {
      result.current.scene.add({ kind: 'mark', layer: 'main', data: { n: 1 }, pose: POSE });
    });
    expect(result.current.state.scene).not.toBeNull();
    act(() => result.current.setState({ scene: null }));
    expect(result.current.scene.nodes.size).toBe(1);
    expect(result.current.state.scene).toBeNull();
  });

  it('keeps an outside write as written, with its nodes, over a scene that has history', () => {
    const { result } = renderHook(useHarness);
    const other = create();
    other.add({ kind: 'mark', layer: 'main', data: { n: 1 }, pose: POSE });
    other.add({ kind: 'mark', layer: 'main', data: { n: 2 }, pose: POSE });
    const outside = other.toJSON();
    act(() => {
      result.current.scene.add({ kind: 'mark', layer: 'main', data: { n: 9 }, pose: POSE });
    });
    act(() => result.current.setState({ scene: outside }));
    expect(result.current.scene.nodes.size).toBe(3);
    expect(result.current.state.scene).toBe(outside);
  });

  it.each(['commit', 'cancel'] as const)(
    'loads an outside write that lands while a journal is open once the journal closes (%s)',
    async (close) => {
      const { result } = renderHook(useHarness);
      const other = create();
      other.add({ kind: 'mark', layer: 'main', data: { n: 1 }, pose: POSE });
      const outside = other.toJSON();
      const journal = result.current.scene.history.beginJournal({ label: 'drag' });
      act(() => {
        journal.applyOps([], 'drag');
      });
      act(() => result.current.setState({ scene: outside }));
      expect(result.current.scene.nodes.size).toBe(1);
      await act(async () => {
        journal[close]();
      });
      expect(result.current.scene.nodes.size).toBe(2);
      expect(result.current.state.scene).toBe(outside);
    },
  );

  /** What another tab saves: a scene of `n` edits past the opening one, with the undo for them. */
  function savedElsewhere(n: number) {
    const other = create();
    for (let i = 1; i <= n; i++)
      other.add({ kind: 'mark', layer: 'main', data: { n: i }, pose: POSE });
    return { scene: other.toJSON(), undo: sceneTrialHistory(other).serialize?.() };
  }

  /** A trial with one edit of its own and a journal open or suspended over it, as `outside` arrives. */
  function arriveMidJournal(how: 'active' | 'suspended') {
    const { result } = renderHook(useHarness);
    const { scene } = result.current;
    const source = sceneTrialHistory(scene);
    act(() => {
      scene.add({ kind: 'mark', layer: 'main', data: { n: 9 }, pose: POSE });
    });
    const journal = scene.history.beginJournal({ label: 'drag' });
    act(() => {
      scene.add({ kind: 'mark', layer: 'main', data: { n: 10 }, pose: POSE });
    });
    if (how === 'suspended') journal.suspend();
    const outside = savedElsewhere(3);
    act(() => result.current.setState({ scene: outside.scene }));
    source.restore?.(outside.undo, () => null);
    expect(scene.nodes.size).toBe(3);
    return { result, scene, source, journal, outside };
  }

  it.each([
    ['active', 'commit'],
    ['active', 'cancel'],
    ['suspended', 'commit'],
    ['suspended', 'cancel'],
  ] as const)(
    'loads an outside scene with its own undo once a journal that was %s ends in a %s',
    async (how, close) => {
      const { result, scene, source, journal, outside } = arriveMidJournal(how);
      expect(source.serialize?.()).toBe(outside.undo);
      await act(async () => {
        if (how === 'suspended') scene.history.resumeJournal(journal);
        journal[close]();
      });
      expect(scene.nodes.size).toBe(4);
      expect(result.current.state.scene).toBe(outside.scene);
      expect(source.serialize?.()).toEqual(outside.undo);
      act(() => void scene.undo());
      expect(scene.nodes.size).toBe(3);
    },
  );

  it('drops the undo waiting with an outside scene when a Reset arrives over it', async () => {
    const { result, scene, source, journal } = arriveMidJournal('active');
    act(() => result.current.setState({ scene: null }));
    expect(source.serialize?.()).toBeUndefined();
    await act(async () => journal.cancel());
    expect(scene.nodes.size).toBe(1);
    expect(scene.canUndo()).toBe(false);
  });

  it("waits on a journal the scene's accessor answers", async () => {
    const { result } = renderHook(useHarness);
    const { scene } = result.current;
    const journal = createHistory(undefined).beginJournal({ label: 'mode' });
    scene.setActiveJournalAccessor(() => (journal.isActive() ? journal : null));
    act(() => result.current.setState({ scene: savedElsewhere(2).scene }));
    expect(scene.nodes.size).toBe(1);
    await act(async () => journal.commit());
    expect(scene.nodes.size).toBe(3);
  });

  describe('saves a scene and undo that describe one document, mid-journal', () => {
    /** A trial with one committed edit of its own (two nodes), and what it saves now. */
    function trial() {
      const { result } = renderHook(useHarness);
      const { scene } = result.current;
      const source = sceneTrialHistory(scene);
      const add = (n: number) =>
        act(() => void scene.add({ kind: 'mark', layer: 'main', data: { n }, pose: POSE }));
      add(9);
      const save = () => ({ scene: result.current.state.scene, undo: source.serialize?.() });
      return { result, scene, add, save };
    }

    /** The saved pair restored into a fresh scene. */
    function reload(saved: { scene: State['scene']; undo: unknown }) {
      const fresh = create();
      if (saved.scene) fresh.loadState(saved.scene);
      sceneTrialHistory(fresh).restore?.(saved.undo, () => null);
      return fresh;
    }

    it.each([
      ['active', () => {}],
      ['suspended', (j: { suspend(): void }) => j.suspend()],
    ] as const)('with the journal %s, undoing the reload takes the journal back', (_, after) => {
      const { scene, add, save } = trial();
      const journal = scene.history.beginJournal({ label: 'drag' });
      add(10);
      add(11);
      after(journal);
      const fresh = reload(save());
      expect(fresh.nodes.size).toBe(4);
      fresh.undo();
      expect(fresh.nodes.size).toBe(2);
    });

    it('with a journal open inside another, undoing the reload takes both back', () => {
      const { scene, add, save } = trial();
      const outer = scene.history.beginJournal({ label: 'outer' });
      add(10);
      outer.beginJournal({ label: 'inner' });
      add(11);
      const fresh = reload(save());
      expect(fresh.nodes.size).toBe(4);
      fresh.undo();
      expect(fresh.nodes.size).toBe(2);
    });

    it('with an edit undone inside the journal, the reload holds the rest', () => {
      const { scene, add, save } = trial();
      scene.history.beginJournal({ label: 'drag' });
      add(10);
      add(11);
      act(() => void scene.undo());
      const fresh = reload(save());
      expect(fresh.nodes.size).toBe(3);
      fresh.undo();
      expect(fresh.nodes.size).toBe(2);
    });

    it.each([
      ['committed', 'commit', 3],
      ['canceled', 'cancel', 2],
    ] as const)('with the journal %s, the reload is the document it left', (_, close, size) => {
      const { scene, add, save } = trial();
      const journal = scene.history.beginJournal({ label: 'drag' });
      add(10);
      act(() => journal[close]());
      const fresh = reload(save());
      expect(fresh.nodes.size).toBe(size);
      fresh.undo();
      expect(fresh.nodes.size).toBe(size - 1);
    });

    it("leaves out a suspended journal's edits once it is canceled, after a parent edit saved them", () => {
      const { scene, add, save, result } = trial();
      const journal = scene.history.beginJournal({ label: 'drag' });
      add(10);
      act(() => journal.suspend());
      add(11);
      expect(result.current.state.scene?.nodes).toHaveLength(4);
      act(() => {
        scene.history.resumeJournal(journal);
        journal.cancel();
      });
      expect(result.current.state.scene?.nodes).toHaveLength(3);
      const fresh = reload(save());
      expect(fresh.nodes.size).toBe(3);
      fresh.undo();
      expect(fresh.nodes.size).toBe(2);
    });
  });
});

