import { createScene } from '@weasel-js/core';
import { expect, it, vi } from 'vitest';
import { afterHistoryStep } from './historySteps';

it('follows steps in an already open journal and its nested journal', () => {
  const scene = createScene({ systemLayers: [{ id: 'main' }] });
  const outer = scene.history.beginJournal({ label: 'outer' });
  const settled = vi.fn();
  const dispose = afterHistoryStep(scene, settled);
  const inner = outer.beginJournal({ label: 'inner' });
  scene.add({ id: 'a' as never, kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 1, height: 1 } });
  scene.undo();
  expect(settled).toHaveBeenCalledTimes(1);
  scene.redo();
  expect(settled).toHaveBeenCalledTimes(2);
  inner.cancel();
  expect(settled).toHaveBeenCalledTimes(3);
  scene.add({ id: 'b' as never, kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 1, height: 1 } });
  outer.cancel();
  expect(settled).toHaveBeenCalledTimes(4);
  dispose();
});
