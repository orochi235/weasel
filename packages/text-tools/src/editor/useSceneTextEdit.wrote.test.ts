/** What `onEnd` says of an edit as it closes: whether it changed the scene. */
import { act, renderHook } from '@testing-library/react';
import { createScene } from '@weasel-js/core';
import { afterEach, expect, it } from 'vitest';
import { useSceneTextEdit } from './useSceneTextEdit';

const POSE = { x: 0, y: 0, width: 100, height: 20 };

function setup() {
  const scene = createScene<{ text?: string }, 'main', typeof POSE>({ systemLayers: [{ id: 'main' }] });
  for (const id of ['a', 'b']) scene.add({ id: id as never, kind: 'mark', layer: 'main', pose: POSE, data: { text: id } });
  const container = document.createElement('div');
  document.body.appendChild(container);
  const ends: [string, boolean][] = [];
  const { result } = renderHook(() => useSceneTextEdit(scene, container, { onEnd: (id, wrote) => { ends.push([id, wrote]); } }));
  const start = (id: string) => act(() => result.current.startEdit(id));
  const type = (text: string) => {
    const overlay = container.querySelector<HTMLElement>('div[contenteditable="true"]')!;
    overlay.textContent = text;
    act(() => { overlay.dispatchEvent(new Event('input', { bubbles: true })); });
  };
  return {
    scene, ends, start, type,
    commit: () => act(() => result.current.commitEdit()),
    cancel: () => act(() => result.current.cancelEdit()),
  };
}

afterEach(() => { document.body.innerHTML = ''; });

it('says a committed edit wrote', () => {
  const { ends, start, type, commit } = setup();
  start('a');
  type('typed');
  commit();
  expect(ends).toEqual([['a', true]]);
});

it('says an edit left as it was, or canceled, wrote nothing, after one that did', () => {
  const { scene, ends, start, type, commit, cancel } = setup();
  start('a');
  type('typed');
  commit();
  const entries = scene.historyEntries().length;
  start('a');
  commit();
  start('a');
  type('dropped');
  cancel();
  expect(ends.slice(1)).toEqual([['a', false], ['a', false]]);
  expect(scene.historyEntries()).toHaveLength(entries);
});

it('says so of each edit where one opening closes another', () => {
  const { ends, start, type, commit } = setup();
  start('a');
  type('typed');
  start('b');
  commit();
  expect(ends).toEqual([['a', true], ['b', false]]);
});

it('says an edit of a node locked meanwhile wrote nothing', () => {
  const { scene, ends, start, type, commit } = setup();
  start('a');
  type('typed');
  act(() => scene.setLocked('a' as never, true));
  commit();
  expect(ends).toEqual([['a', false]]);
});
