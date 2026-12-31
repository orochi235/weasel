import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { WeaselProvider, worldPoseOf, type CanDropIntoDep, type PresetComponentProps } from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { NodeId } from '@weasel-js/routing';
import { BoxInsert } from './BoxInsert';
import { ID, createFirstScene } from './document';
import { STENCILS, insertStencil, stencilBoundsAt } from './stencils';

type StoatScene = ReturnType<typeof createFirstScene>;

/** Stoat's `insert` dep over `scene`, with `entered()` the group entered as each commit reads it. */
function depOver(scene: StoatScene, entered: () => NodeId | null = () => null) {
  const props = { scene } as unknown as PresetComponentProps;
  const { result } = renderHook(() => {
    useDepSource('insertInto', () => ({ get: entered }));
    return useDepRegistry();
  }, {
    wrapper: ({ children }) => <WeaselProvider><BoxInsert {...props} />{children}</WeaselProvider>,
  });
  return () => result.current.get('insert')!;
}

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

it('keeps a replayed box in the container its first commit pinned, after the group is left', () => {
  const scene = createFirstScene();
  const insert = depOver(scene);
  const ends = { start: { x: DRAWN.x, y: DRAWN.y }, end: { x: DRAWN.x + DRAWN.width, y: DRAWN.y + DRAWN.height } };
  let id: NodeId | null = null;
  act(() => { id = insert().commit(DRAWN, { kind: 'box', label: 'Again' }, { ...ends, parent: ID.group }, undefined) as NodeId | null; });
  expect(scene.get(id!)?.parent).toBe(ID.group);
  // A pinned container that is gone takes nothing, rather than sending the box elsewhere.
  act(() => { scene.remove(ID.group); });
  const count = scene.nodes.size;
  act(() => { id = insert().commit(DRAWN, { kind: 'box' }, { ...ends, parent: ID.group }, undefined) as NodeId | null; });
  expect(id).toBeNull();
  expect(scene.nodes.size).toBe(count);
});

it.each([
  ['across', { x: 250, y: 60, width: 80, height: 0 }],
  ['down', { x: 250, y: 60, width: 0, height: 50 }],
])('makes no box from a drag straight %s, and writes no entry', (_, bounds) => {
  const scene = createFirstScene();
  const insert = depOver(scene);
  const before = { nodes: scene.nodes.size, entries: scene.history.entries().undo.length };
  const ends = { start: { x: bounds.x, y: bounds.y }, end: { x: bounds.x + bounds.width, y: bounds.y + bounds.height } };
  let id: NodeId | null = null;
  act(() => { id = insert().commit(bounds, { kind: 'box' }, ends, undefined) as NodeId | null; });
  expect(id).toBeNull();
  expect({ nodes: scene.nodes.size, entries: scene.history.entries().undo.length }).toEqual(before);
});

it.each<[string, (scene: StoatScene) => void]>([
  ['locked', (scene) => scene.setLayerLocked('boxes', true)],
  ['hidden', (scene) => scene.setLayerVisible('boxes', false)],
])('lands no stencil, clicked or dropped, on a %s boxes layer, and throws nothing', (_, change) => {
  const scene = createFirstScene();
  const insert = depOver(scene);
  act(() => change(scene));
  const before = { nodes: scene.nodes.size, entries: scene.history.entries().undo.length };
  for (const at of [{ x: 300, y: 150 }, { x: 100, y: 100 }]) {
    let id: NodeId | null = null;
    expect(() => act(() => { id = insertStencil(insert(), undefined, STENCILS[0]!, stencilBoundsAt(at)); })).not.toThrow();
    expect(id).toBeNull();
  }
  expect({ nodes: scene.nodes.size, entries: scene.history.entries().undo.length }).toEqual(before);
});
