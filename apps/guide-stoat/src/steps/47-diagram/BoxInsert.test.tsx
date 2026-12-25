import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import {
  WeaselProvider, useDepRegistry, useDepSource, worldPoseOf, type CanDropIntoDep, type NodeId, type PresetComponentProps,
} from '@weasel-js/core';
import { BoxInsert } from './BoxInsert';
import { ID, createFirstScene } from './document';

const DRAWN = { x: 250, y: 60, width: 80, height: 50 };

/** Draws a box at `DRAWN`, on the first page, with `into` entered after the dep was made. */
function drawIn(into: NodeId | null, canDropInto?: CanDropIntoDep) {
  const scene = createFirstScene();
  let entered: NodeId | null = null;
  const props = { scene } as unknown as PresetComponentProps;
  const { result } = renderHook(() => {
    useDepSource('insertInto', () => ({ get: () => entered }));
    useDepSource('canDropInto', () => canDropInto);
    return useDepRegistry();
  }, {
    wrapper: ({ children }) => <WeaselProvider><BoxInsert {...props} />{children}</WeaselProvider>,
  });
  entered = into;
  let id: NodeId | null = null;
  act(() => { id = result.current.get('insert')!.commit(DRAWN, { kind: 'box' }, undefined, undefined) as NodeId | null; });
  return { scene, id: id! };
}

it('draws a box into the group entered, where it was drawn, and undo removes it', () => {
  const { scene, id } = drawIn(ID.group);
  expect(scene.get(id)?.parent).toBe(ID.group);
  expect(worldPoseOf(scene, id)).toMatchObject(DRAWN);
  act(() => { scene.undo(); });
  expect(scene.get(id)).toBeUndefined();
});

it.each<[string, NodeId | null, CanDropIntoDep]>([
  ['no group is entered', null, () => true],
  ['the group entered refuses it', ID.group, (parent) => parent !== ID.group],
])('draws a box onto the page when %s', (_, into, canDropInto) => {
  const { scene, id } = drawIn(into, canDropInto);
  expect(scene.get(id)?.parent).toBe(ID.page1);
  expect(worldPoseOf(scene, id)).toMatchObject(DRAWN);
});
