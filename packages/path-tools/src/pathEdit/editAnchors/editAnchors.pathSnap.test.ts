import { describe, expect, it } from 'vitest';
import { pathFromD, type Affine, type PolygonPath } from '@weasel-js/geom';
import type { InvocationCtx, OngoingInvoker } from '@weasel-js/routing';
import { pathSnapSource } from '@weasel-js/core';
import {
  createEditAnchorsDepForTests as makeEditAnchorsDep, gridSnapSourceForTests as gridSource,
  sceneOfPathsForTests as sceneOfPaths, snapSessionDepForTests as sessionDep, stubDepsForTests as stubDeps,
} from '@weasel-js/core/test-seams';
import type { PathEditExtension, SnapDep, SnapSource } from '@weasel-js/core';
import { editAnchorsAction } from './editAnchors';

const square = pathFromD('M0 0 H100 V100 H0 Z') as PolygonPath;
const KEYS = { alt: false, ctrl: false, meta: false, shift: false };

/** Drag the square's anchor 2, at (100, 100), to `to`, snapping through `snap`
 *  when one is given; the committed path. */
function dragAnchor2To(
  to: { x: number; y: number },
  opts: {
    others?: string[]; snap?: boolean; sources?: SnapSource[]; shift?: boolean; ctrl?: boolean; via?: { x: number; y: number };
    /** Extensions on the drag, and a wheel turned after `via` for one to claim. */
    extensions?: PathEditExtension[]; wheel?: boolean;
  } = {},
): PolygonPath | null {
  const scene = sceneOfPaths([square, ...(opts.others ?? []).map((d) => pathFromD(d) as PolygonPath)]);
  const [editingId] = [...scene.nodes.keys()];
  const snap: SnapDep | undefined = opts.snap === false
    ? undefined
    : sessionDep(scene, opts.sources ?? [pathSnapSource({ kinds: { nearest: false } })]);
  let committed: PolygonPath | null = null;
  const dep = makeEditAnchorsDep({
    editingId: editingId!,
    getEditablePath: () => square,
    applyEdit: (_id, path) => { committed = path as PolygonPath; },
    ...(opts.extensions ? { extensions: opts.extensions } : {}),
  });
  const at = (x: number, y: number): InvocationCtx => ({
    world: { x, y },
    screen: { x, y },
    modifiers: { ...KEYS, shift: opts.shift === true, ctrl: opts.ctrl === true },
    deps: stubDeps({ selection: [editingId], editAnchors: dep, ...(snap ? { snap } : {}) }),
    drag: { start: { x: 100, y: 100 }, current: { x, y }, delta: { x: x - 100, y: y - 100 }, affordance: { kind: 'anchor:2' } },
  });
  const handle = (editAnchorsAction.invoker as OngoingInvoker).start(at(100, 100), undefined);
  if (opts.via) handle.onMove!(at(opts.via.x, opts.via.y));
  if (opts.wheel) handle.onWheel!({ ...at(opts.via?.x ?? 100, opts.via?.y ?? 100), wheel: { deltaX: 0, deltaY: -1, deltaZ: 0 } });
  handle.onMove!(at(to.x, to.y));
  handle.onEnd!(at(to.x, to.y), 'commit');
  return committed;
}

const anchor2 = (p: PolygonPath) => Array.from(p.coords).slice(4, 6);

describe('an anchor drag snapping', () => {
  it("lands on another of the path's anchors", () => {
    expect(anchor2(dragAnchor2To({ x: 3, y: 2 })!)).toEqual([0, 0]);
  });

  it('does not snap to where the dragged anchor began, nor to its own segments', () => {
    expect(anchor2(dragAnchor2To({ x: 100, y: 97 })!)).toEqual([100, 97]);
  });

  it("lands on another path's midpoint", () => {
    expect(anchor2(dragAnchor2To({ x: 203, y: 48 }, { others: ['M200 0 L200 100'] })!)).toEqual([200, 50]);
  });

  it('snaps back onto a target it began on, once dragged off it, which leaves nothing to commit', () => {
    expect(dragAnchor2To({ x: 102, y: 98 }, { others: ['M100 100 L200 200'], via: { x: 130, y: 130 } })).toBeNull();
  });

  it('is not snapped while Ctrl is held', () => {
    expect(anchor2(dragAnchor2To({ x: 113, y: 103 }, { sources: [gridSource(30)] })!)).toEqual([120, 90]);
    expect(anchor2(dragAnchor2To({ x: 113, y: 103 }, { sources: [gridSource(30)], ctrl: true })!)).toEqual([113, 103]);
  });

  it('offers no target at an anchor an extension starts moving mid-drag', () => {
    let follow = false;
    const drape: PathEditExtension = {
      id: 'drape',
      drag: () => ({
        weights: () => new Map<number, number>(follow ? [[1, 1]] : []),
        wheel: () => { follow = true; return true; },
      }),
    };
    expect(anchor2(dragAnchor2To({ x: 101, y: 1 }, { via: { x: 100, y: 103 }, wheel: true, extensions: [drape] })!))
      .toEqual([101, 1]);
  });

  it('holds to the axes through its press while Shift is held, with or without a snap dep', () => {
    expect(anchor2(dragAnchor2To({ x: 130, y: 103 }, { shift: true })!)).toEqual([130, 100]);
    expect(anchor2(dragAnchor2To({ x: 130, y: 103 }, { shift: true, snap: false })!)).toEqual([130, 100]);
  });
});

describe('an anchor drag snapping on a symmetric path', () => {
  const kite = pathFromD('M50 0 L80 40 L50 100 L20 40 Z') as PolygonPath;
  const ACROSS_50: Affine = [-1, 0, 0, 1, 100, 0];

  it("offers no target where the dragged anchor's image began, since the image moves too", () => {
    const scene = sceneOfPaths([kite]);
    const [editingId] = [...scene.nodes.keys()];
    let committed: PolygonPath | null = null;
    const dep = makeEditAnchorsDep({
      editingId: editingId!,
      getEditablePath: () => kite,
      applyEdit: (_id, path) => { committed = path as PolygonPath; },
    });
    const snap = sessionDep(scene, [pathSnapSource({ kinds: { nearest: false } })]);
    const at = (x: number, y: number): InvocationCtx => ({
      world: { x, y },
      screen: { x, y },
      modifiers: KEYS,
      deps: stubDeps({
        selection: [editingId], editAnchors: dep, snap, pathSymmetry: { transforms: () => [ACROSS_50] },
      }),
      drag: { start: { x: 80, y: 40 }, current: { x, y }, delta: { x: x - 80, y: y - 40 }, affordance: { kind: 'anchor:1' } },
    });
    const handle = (editAnchorsAction.invoker as OngoingInvoker).start(at(80, 40), undefined);
    handle.onMove!(at(22, 41));
    handle.onEnd!(at(22, 41), 'commit');
    expect(Array.from(committed!.coords).slice(2, 4)).toEqual([22, 41]);
  });
});
