import { act, renderHook } from '@testing-library/react';
import { asNodeId, sceneToAdapter } from '@weasel-js/core';
import { expect, it } from 'vitest';
import { requireValue } from '../../testing/require';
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
  const hit = (node: string, doc: Document) => {
    const el = doc.createElement('div');
    el.className = 'lk-lens-hit';
    el.dataset.node = node;
    return el;
  };
  /** A press on `node`'s hit box, with `during` standing in for whatever the dispatcher does with it. */
  const press = (node: string, during = () => {}, doc = document) => {
    const target = hit(node, doc);
    act(() => {
      result.current.start({ target });
      during();
      result.current.end({ target });
    });
  };
  return { scene, focused, press, reports: result.current };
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

it('focuses the lens pressed in a portal in another window', () => {
  const { scene, focused, press } = setup();
  const frame = document.body.appendChild(document.createElement('iframe'));
  try {
    const doc = requireValue(frame.contentDocument);
    act(() => scene.setSelection([asNodeId('a:body'), asNodeId('b:body')]));
    focused.length = 0;
    press('b:body', () => {}, doc);
    expect(focused).toEqual(['b']);
  } finally {
    frame.remove();
  }
});

it('focuses the lens whose chrome is pressed, whatever is selected', () => {
  const { scene, focused, reports } = setup();
  act(() => scene.setSelection([asNodeId('a:body')]));
  focused.length = 0;
  const interior = document.createElement('div');
  interior.className = 'lk-lens-interior';
  interior.dataset.lens = 'b';
  const target = interior.appendChild(document.createElement('span'));
  act(() => {
    reports.start({ target });
    reports.end({ target });
  });
  expect(focused).toEqual(['b']);
});

it('focuses the lens a scene comes with selected', () => {
  const scene = createLensScene<null>();
  for (const lensId of ['a', 'b'])
    sceneToAdapter(scene).applyOps(
      addLensOps(scene, lensId, { body: { x: 100, y: 300 }, reticle: { x: 100, y: 100 } }),
      'lens',
    );
  scene.setSelection([asNodeId('a:body')]);
  const focused: (string | null)[] = [];
  renderHook(() => useFocusReports(scene, (id) => focused.push(id)));
  expect(focused).toEqual(['a']);
});

it('clears focus when a replacement scene has no selection', () => {
  const scene = createLensScene<null>();
  sceneToAdapter(scene).applyOps(
    addLensOps(scene, 'a', { body: { x: 100, y: 300 }, reticle: { x: 100, y: 100 } }),
    'lens',
  );
  scene.setSelection([asNodeId('a:body')]);
  const focused: (string | null)[] = [];
  const { rerender } = renderHook(
    ({ current }) => useFocusReports(current, (id) => focused.push(id)),
    { initialProps: { current: scene } },
  );
  rerender({ current: createLensScene<null>() });
  expect(focused).toEqual(['a', null]);
});
