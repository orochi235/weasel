import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import {
  WeaselProvider, worldPoseOf, type CanDropIntoDep, type InsertEnds, type InsertExtras, type PresetComponentProps,
} from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { NodeId } from '@weasel-js/routing';
import type { Rect } from '@weasel-js/geom';
import { BoxInsert } from './BoxInsert';
import { ID, createFirstScene } from './document';

const DRAWN = { x: 250, y: 60, width: 80, height: 50 };

/** Draws a box at `DRAWN`, on the first page, with `into` entered after the dep was made. */
function drawIn(
  into: NodeId | null, canDropInto?: CanDropIntoDep,
  { bounds = DRAWN, extras = { kind: 'box' }, ends }: { bounds?: Rect; extras?: InsertExtras; ends?: InsertEnds } = {},
) {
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
  act(() => { id = result.current.get('insert')!.commit(bounds, extras, ends, undefined) as NodeId | null; });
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

const ENDS: InsertEnds = { start: { x: 250, y: 60 }, end: { x: 330, y: 110 } };

it('declines a drag that spans no area, inserting nothing', () => {
  const flat = { ...DRAWN, height: 0 };
  const { scene, id } = drawIn(null, undefined, { bounds: flat, ends: { start: ENDS.start, end: { x: 330, y: 60 } } });
  expect(id).toBeNull();
  expect(scene.canUndo()).toBe(false);
});

it('lands a replay in the container it pins, not the group entered now', () => {
  const { scene, id } = drawIn(ID.group, undefined, { ends: { ...ENDS, parent: ID.page1 } });
  expect(scene.get(id)?.parent).toBe(ID.page1);
});

it('declines a replay whose pinned container is gone', () => {
  const { id } = drawIn(null, undefined, { ends: { ...ENDS, parent: 'gone' } });
  expect(id).toBeNull();
});

it('paints nothing for a fill or stroke set to None', () => {
  const { scene, id } = drawIn(null, undefined, { extras: { kind: 'box', style: { fill: null, stroke: null } } });
  const data = scene.get(id)?.data as { fill: { paint?: unknown }; stroke: { paint?: unknown; width: number } };
  expect(data.fill.paint).toBeUndefined();
  expect(data.stroke.paint).toBeUndefined();
  expect(data.stroke.width).toBe(2);
});
