import { createScene, type RectPose } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import { sceneArrivalsOf } from './sceneArrivals';
import { sceneTrialHistory } from './sceneTrialHistory';

const POSE: RectPose = { x: 0, y: 0, width: 10, height: 10 };
const create = () =>
  createScene<{ n: number }, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    initial: [{ kind: 'mark', layer: 'main', data: { n: 0 }, pose: POSE }],
  });

/** A scene holding the document another tab saved, with none of its undo, and a journal open on it with one edit. */
function overAnOpenJournal(how: 'active' | 'suspended') {
  const other = create();
  other.add({ kind: 'mark', layer: 'main', data: { n: 9 }, pose: POSE });
  const saved = sceneTrialHistory(other).serialize?.();
  const scene = create();
  scene.loadState(other.toJSON());
  const source = sceneTrialHistory(scene);
  const journal = scene.history.beginJournal({ label: 'drag' });
  scene.add({ kind: 'mark', layer: 'main', data: { n: 10 }, pose: POSE });
  if (how === 'suspended') journal.suspend();
  return { scene, source, journal, saved };
}

const settled = () => new Promise<void>((resolve) => queueMicrotask(resolve));

describe('a saved undo arriving alone while a journal is open', () => {
  it.each(['active', 'suspended'] as const)(
    'waits for a %s journal, then restores once it is canceled',
    async (how) => {
      const { scene, source, journal, saved } = overAnOpenJournal(how);
      expect(() => source.restore?.(saved, () => null)).not.toThrow();
      expect(sceneArrivalsOf(scene).waiting()).toBe(false);
      expect(source.serialize?.()).toBe(saved);
      if (how === 'suspended') scene.history.resumeJournal(journal);
      journal.cancel();
      await settled();
      expect(scene.nodes.size).toBe(2);
      expect(scene.canUndo()).toBe(true);
      scene.undo();
      expect(scene.nodes.size).toBe(1);
    },
  );

  it.each(['active', 'suspended'] as const)(
    "is dropped when a %s journal commits, keeping the scene's own history",
    async (how) => {
      const { scene, source, journal, saved } = overAnOpenJournal(how);
      source.restore?.(saved, () => null);
      if (how === 'suspended') scene.history.resumeJournal(journal);
      journal.commit();
      await settled();
      expect(source.serialize?.()).not.toBe(saved);
      expect(scene.nodes.size).toBe(3);
      scene.undo();
      expect(scene.nodes.size).toBe(2);
      expect(scene.canUndo()).toBe(false);
    },
  );

  it('is dropped by an edit over a suspended journal, which is then canceled', async () => {
    const { scene, source, journal, saved } = overAnOpenJournal('suspended');
    source.restore?.(saved, () => null);
    scene.add({ kind: 'mark', layer: 'main', data: { n: 11 }, pose: POSE });
    scene.history.resumeJournal(journal);
    journal.cancel();
    await settled();
    expect(scene.nodes.size).toBe(3);
    scene.undo();
    expect(scene.nodes.size).toBe(2);
    expect(scene.canUndo()).toBe(false);
  });

  it('is dropped by dropRestore while it waits', async () => {
    const { scene, source, journal, saved } = overAnOpenJournal('active');
    source.restore?.(saved, () => null);
    sceneArrivalsOf(scene).dropRestore();
    expect(source.serialize?.()).not.toBe(saved);
    journal.cancel();
    await settled();
    expect(scene.canUndo()).toBe(false);
  });
});
