import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  WeaselProvider, asNodeId, createScene, type InsertEnds, type InsertExtras, type PresetComponentProps, type RectPose,
} from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { NodeId } from '@weasel-js/routing';
import type { StoatData, StoatLayer } from '../18-picking/model';
import { BoxInsert as BoxInsert21 } from '../21-surfaces/BoxInsert';
import { BoxInsert as BoxInsert22 } from './BoxInsert';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const GROUP = asNodeId('group');
const DRAWN = { x: 120, y: 40, width: 60, height: 50 };

describe.each([['21', BoxInsert21], ['22', BoxInsert22]])("step %s's insert dep", (_step, BoxInsert) => {
  /** Stoat's insert dep over a scene holding one group, with `entered` as the entered group and `refuse` deciding
   *  whether a container turns an insert away. */
  function setup() {
    const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop', locked: true }, { id: 'boxes' }] });
    scene.add({ id: GROUP, kind: 'group', layer: 'boxes', pose: { x: 100, y: 20, width: 150, height: 150 }, data: { role: 'group' } });
    const state = { entered: null as NodeId | null, refuse: false };
    const props = { scene } as unknown as PresetComponentProps;
    const { result } = renderHook(() => {
      useDepSource('insertInto', () => ({ get: () => state.entered }));
      useDepSource('canDropInto', () => () => !state.refuse);
      return useDepRegistry();
    }, {
      wrapper: ({ children }) => <WeaselProvider><BoxInsert {...props} />{children}</WeaselProvider>,
    });
    const commit = (ends: InsertEnds, extras: Record<string, unknown> = {}) => {
      let id: NodeId | null = null;
      act(() => {
        const made = { kind: 'box', ...extras } as InsertExtras;
        id = result.current.get('insert')!.commit(DRAWN, made, ends, undefined) as NodeId | null;
      });
      return id as NodeId | null;
    };
    const boxes = () => scene.renderOrderNodes().filter((n) => n.data.role === 'box');
    return { scene, state, commit, boxes };
  }
  const ENDS = { start: { x: 120, y: 40 }, end: { x: 180, y: 90 } };

  it('draws a replay into the parent its first commit pinned, not the group entered now', () => {
    const { scene, commit } = setup();
    const id = commit({ ...ENDS, parent: GROUP });
    expect(scene.get(id!)?.parent).toBe(GROUP);
  });

  it('draws a replay pinned to the top of the tree there, with a group entered', () => {
    const { scene, state, commit } = setup();
    state.entered = GROUP;
    const id = commit({ ...ENDS, parent: null });
    expect(scene.get(id!)?.parent).toBeNull();
  });

  it.each([
    ['refuses the box', GROUP],
    ['is gone', asNodeId('gone')],
  ])('declines a replay whose pinned parent %s', (_how, parent) => {
    const { state, commit, boxes } = setup();
    state.refuse = parent === GROUP;
    expect(commit({ ...ENDS, parent })).toBeNull();
    expect(boxes()).toEqual([]);
  });

  it("paints a box in the insert's colors, a color set to None in none, and one it names none of in the preferences'", () => {
    const { scene, commit } = setup();
    const id = commit(ENDS, { style: { fill: { color: '#112233' }, stroke: null } });
    expect(scene.get(id!)?.data).toMatchObject({ fill: { paint: { color: '#112233' } }, stroke: { width: 2 } });
    expect((scene.get(id!)?.data as { stroke: object }).stroke).not.toHaveProperty('paint');
    const plain = commit(ENDS);
    expect(scene.get(plain!)?.data).toMatchObject({ fill: { paint: { color: '#fcbba1' } }, stroke: { paint: { color: '#de2d26' } } });
  });
});
