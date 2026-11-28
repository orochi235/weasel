import { act, renderHook } from '@testing-library/react';
import { asNodeId, sceneToAdapter } from '@weasel-js/core';
import { expect, it } from 'vitest';
import { addLensOps, createLensScene } from './lensScene';
import { useFocusReports } from './useFocusReports';

function setup() {
  const scene = createLensScene<null>();
  for (const [lensId, x] of [
    ['a', 100],
    ['b', 400],
  ] as const)
    sceneToAdapter(scene).applyOps(
      addLensOps(scene, lensId, { body: { x, y: 300 }, reticle: { x, y: 100 } }),
      'lens',
    );
  const focused: (string | null)[] = [];
  const { result } = renderHook(() => useFocusReports(scene, (id) => focused.push(id)));
  const hit = (node: string) => {
    const el = document.createElement('div');
    el.className = 'lk-lens-hit';
    el.dataset.node = node;
    return el;
  };
  /** A press on `node`'s hit box, with `during` standing in for whatever the dispatcher does with it. */
  const press = (node: string, during = () => {}) => {
    const target = hit(node);
    act(() => {
      result.current.start({ target });
      during();
      result.current.end({ target });
    });
  };
  return { scene, focused, press };
}

it('focuses the lens pressed in a selection of several, not the first selected', () => {
  const { scene, focused, press } = setup();
  act(() => scene.setSelection([asNodeId('a:body'), asNodeId('b:body')]));
  focused.length = 0;
  press('b:body');
  expect(focused).toEqual(['b']);
});

it('focuses the lens a press adds to the selection', () => {
  const { scene, focused, press } = setup();
  act(() => scene.setSelection([asNodeId('a:body')]));
  focused.length = 0;
  press('b:body', () => scene.setSelection([asNodeId('a:body'), asNodeId('b:body')]));
  expect(focused).toEqual(['b']);
});
