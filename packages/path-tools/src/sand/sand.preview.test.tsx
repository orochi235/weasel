import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { anchorsToPath, pathToAnchors, type PathConstraint, type PolygonPath } from '@weasel-js/geom';
import type { InvocationCtx, OngoingInvoker } from '@weasel-js/routing';
import { DepRegistryProvider, useDepRegistry } from '@weasel-js/routing/react';
import {
  IDENTITY_POSE_COMPOSITION, createScene, defaultCommitAdapter, type AnyScene, type EditAnchorsDep, type NodeId,
  type SelectionApi,
} from '@weasel-js/core';
import { useEditAnchorsDepSourceForTests as useEditAnchorsDepSource, type EditAnchorsStateRef } from '@weasel-js/core/test-seams';
import { createConstraintsExtension } from '../constraints/constraintsExtension';
import { sandAction } from './sand';

const N = 81;
type Data = {
  stroke: { width: number; vertexWidths: number[] };
  vertexColors: number[];
  skin: Record<string, number[]>;
  constraints: PathConstraint[];
};

/** A dense wave, every 5 units from 0 to 400, carrying a value per anchor in each per-anchor field. */
function setup() {
  const scene = createScene<Data, 'main', PolygonPath>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }] });
  const pose = anchorsToPath([Array.from({ length: N }, (_, i) => ({ x: i * 5, y: 20 * Math.sin(i / 8) }))], [false]);
  const id = scene.add({
    kind: 'mark', layer: 'main', pose,
    data: {
      stroke: { width: 2, vertexWidths: Array.from({ length: N }, (_, i) => 1 + i / 10) },
      vertexColors: Array.from({ length: N * 4 }, (_, k) => (k % 4 === 3 ? 1 : (k >> 2) / N)),
      skin: { hip: Array.from({ length: N }, (_, i) => i / (N - 1)) },
      constraints: [{ kind: 'fixed', anchor: N - 1 }],
    },
  });
  const extensions = [createConstraintsExtension()];
  let selected: ReadonlySet<number> = new Set();
  const state: EditAnchorsStateRef = {
    getEditingId: () => id,
    getStoredId: () => id,
    setEditingId: () => {},
    getSelectedAnchors: () => selected,
    setSelectedAnchors: (next) => { selected = next; },
    getMarquee: () => null,
    setMarquee: () => {},
    getSelectedMark: () => null,
    setSelectedMark: () => {},
    getExtensions: () => extensions,
    getHandleLocks: () => null,
    setHandleLocks: () => {},
  };
  const loose = scene as unknown as AnyScene;
  const adapter = {
    applyOps: (ops: Parameters<typeof scene.applyBatch>[0], label = '') => {
      scene.applyBatch(ops, label, defaultCommitAdapter(loose));
    },
  };
  const selection = { current: [id] as NodeId[] } as unknown as SelectionApi;
  const { result } = renderHook(() => {
    useEditAnchorsDepSource(loose, selection, adapter, state);
    return useDepRegistry();
  }, { wrapper: ({ children }: { children: ReactNode }) => createElement(DepRegistryProvider, null, children) });
  const dep = () => (result.current.get as (key: string) => EditAnchorsDep)('editAnchors');
  const at = (x: number, y: number): InvocationCtx => ({
    world: { x, y },
    screen: { x, y },
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: { editAnchors: dep(), view: { get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }) } } as never,
  });
  return { scene, id, at };
}

describe('a sand frame previews the data its release commits', () => {
  it('stroke widths, vertex colors, a skin and constraints, renumbered for the thinned path', () => {
    const { scene, id, at } = setup();
    const h = (sandAction.invoker as OngoingInvoker).start(at(100, 20 * Math.sin(100 / 40)), {
      params: { radiusPx: 60, tolerance: 0.5 },
    });
    const shownPose = h.previewPose!(id) as PolygonPath;
    const shown = h.previewData!(id)?.value as Data;
    expect(pathToAnchors(shownPose).anchors[0]!.length).toBeLessThan(N);
    h.onEnd!(at(100, 20 * Math.sin(100 / 40)), 'commit');
    const committed = scene.get(id)!.data;
    expect(pathToAnchors(scene.get(id)!.pose).anchors[0]!.length).toBe(pathToAnchors(shownPose).anchors[0]!.length);
    expect(committed.stroke.vertexWidths.length).toBeLessThan(N);
    expect(shown.stroke.vertexWidths).toEqual(committed.stroke.vertexWidths);
    expect(shown.vertexColors).toEqual(committed.vertexColors);
    expect(shown.skin).toEqual(committed.skin);
    expect(shown.constraints).toEqual(committed.constraints);
  });
});
