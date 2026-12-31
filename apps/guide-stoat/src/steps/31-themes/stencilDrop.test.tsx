import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  WeaselProvider, createScene, defaultCommitAdapter, type InsertDep, type PresetComponentProps,
} from '@weasel-js/core';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { ActionDeps } from '@weasel-js/routing';
import { useInsertDepSource } from '@weasel-js/editing';
import { BoxInsert as BoxInsert27 } from '../27-clipboard/BoxInsert';
import { dropStencilAction as drop27 } from '../27-clipboard/stencilDrop';
import { dropStencilAction as drop28 } from '../28-menus/stencilDrop';
import { BoxInsert as BoxInsert31 } from './BoxInsert';
import { dropStencilAction as drop31 } from './stencilDrop';
import { BoxInsert as BoxInsert36 } from '../36-large/BoxInsert';
import { BoxInsert as BoxInsert46 } from '../46-chart/BoxInsert';
import { dropStencilAction as drop46 } from '../46-chart/stencilDrop';
import { STOAT_SCENE } from '../27-clipboard/document';
import type { StoatData, StoatLayer } from '../27-clipboard/model';

afterEach(() => localStorage.clear());

type Box = (props: PresetComponentProps) => null;

/** A canvas's deps over a fresh Stoat document: the kit's `insert`, covered by Stoat's, and what Stoat's publishes
 *  beside it. */
function depsOf(BoxInsert: Box) {
  const scene = createScene<StoatData, StoatLayer>(STOAT_SCENE);
  const erased = scene as unknown as PresetComponentProps['scene'];
  let deps: ActionDeps = {};
  function Kit() {
    useInsertDepSource(erased, { applyOps: (ops, label) => { erased.applyBatch(ops, label ?? 'Insert', defaultCommitAdapter(erased)); } });
    useDepSource('insertInto', () => ({ get: () => null }));
    return null;
  }
  function Read() {
    const registry = useDepRegistry();
    const insert: InsertDep = { commit: (...args) => registry.get('insert')!.commit(...args) };
    deps = { insert, operands: { get: () => [], set: () => {} }, 'stoat.boxLanding': (at) => registry.get('stoat.boxLanding')!(at) };
    return null;
  }
  render(
    <WeaselProvider>
      <Kit />
      <BoxInsert {...({ scene: erased } as PresetComponentProps)} />
      <Read />
    </WeaselProvider>,
  );
  return { scene, deps };
}

/** Over the middle of the first page. */
const AT = { x: 300, y: 150 };
const MODS = { alt: false, shift: false, meta: false, ctrl: false };
const kinds = (overlay: unknown) => [overlay].flat().map((o) => (o as { kind: string }).kind);

describe.each([
  ['27', drop27, BoxInsert27], ['28', drop28, BoxInsert27], ['31', drop31, BoxInsert31],
  ['36', drop28, BoxInsert36], ['46', drop46, BoxInsert46],
] as const)("Chapter %s's stencil carry", (_chapter, action, BoxInsert) => {
  function carry() {
    const { scene, deps } = depsOf(BoxInsert as Box);
    if (action.invoker?.timing !== 'ongoing') throw new Error('Expected an ongoing drop');
    const handle = action.invoker.start({ world: AT, modifiers: MODS, deps, carry: { value: 'note' } } as never);
    const release = () => handle.onEnd?.({ world: AT, modifiers: MODS, deps } as never, 'commit');
    return { scene, overlay: () => handle.overlay?.(), release };
  }

  it('shows where the box lands, and lands it', () => {
    const { scene, overlay, release } = carry();
    expect(kinds(overlay())).toEqual(['insertPreview']);
    const before = scene.nodes.size;
    release();
    expect(scene.nodes.size).toBeGreaterThan(before);
  });

  it('shows the refusal on a locked boxes layer, and writes nothing, not even an undo entry', () => {
    const { scene, overlay, release } = carry();
    act(() => scene.setLayerLocked('boxes', true));
    expect(overlay()).toEqual([
      expect.objectContaining({ kind: 'polyline', role: 'refused' }),
      { kind: 'reason', at: AT, text: 'The boxes layer is locked' },
    ]);
    const nodes = scene.nodes.size;
    const entries = scene.historyEntries().length;
    release();
    expect(scene.nodes.size).toBe(nodes);
    expect(scene.historyEntries()).toHaveLength(entries);
  });

  it('switches between the two as the layer is locked and unlocked mid-carry', () => {
    const { scene, overlay } = carry();
    act(() => scene.setLayerLocked('boxes', true));
    expect(kinds(overlay())).toEqual(['polyline', 'reason']);
    act(() => scene.setLayerLocked('boxes', false));
    expect(kinds(overlay())).toEqual(['insertPreview']);
  });
});
