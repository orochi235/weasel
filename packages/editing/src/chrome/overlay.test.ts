import { describe, expect, it } from 'vitest';
import type { PathDrawCommand } from '@weasel-js/renderer';
import {
  composeSelectionPose,
  createSelectionOverlayLayer,
  createSelectionOutlineLayer,
  createSelectionHandlesLayer,
} from './overlay';
import { asNodeId } from '@weasel-js/core/engine';
import { MULTI_RESIZE_TARGET_ID, createNodeShapes } from '@weasel-js/core';
import { circleForTests as circle, CIRCLE_POSE_DESCRIPTORForTests as CIRCLE_POSE_DESCRIPTOR, type CirclePoseForTests as CirclePose } from '@weasel-js/core/test-seams';

/**
 * Build `getChildren`/`isContainer` accessors from a flat `id -> direct
 * children` map. Ids present as keys are containers; everything else is a
 * leaf. Mirrors how a real caller wires `scene.childrenOf` /
 * `scene.get(id)?.kind === 'group'`.
 */
function makeContainerTree(children: Record<string, string[]>): {
  getChildren: (id: string) => readonly string[];
  isContainer: (id: string) => boolean;
} {
  return {
    getChildren: (id) => children[id] ?? [],
    isContainer: (id) => Object.prototype.hasOwnProperty.call(children, id),
  };
}

interface Pose {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
}

const DIMS = { width: 200, height: 200, dpr: 1 };

describe('composeSelectionPose', () => {
  const stored: Record<string, Pose> = {
    a: { x: 0, y: 0, width: 10, height: 10 },
    b: { x: 50, y: 50, width: 20, height: 20 },
  };
  const getStoredPose = (id: string) => stored[id];

  it('prefers move overlay over resize overlay and stored', () => {
    const movedA: Pose = { x: 100, y: 100, width: 10, height: 10 };
    const resize = { id: 'a', currentPose: { x: 200, y: 200, width: 30, height: 30 } };
    const resolve = composeSelectionPose<Pose>({
      moveOverlay: { poses: new Map([['a', movedA]]) },
      resizeOverlay: resize,
      getStoredPose,
    });
    expect(resolve('a')).toBe(movedA);
  });

  it('uses resize overlay when move overlay does not cover the id', () => {
    const resizePose: Pose = { x: 200, y: 200, width: 30, height: 30 };
    const resolve = composeSelectionPose<Pose>({
      moveOverlay: { poses: new Map() },
      resizeOverlay: { id: 'a', currentPose: resizePose },
      getStoredPose,
    });
    expect(resolve('a')).toBe(resizePose);
    // Different id falls through to stored.
    expect(resolve('b')).toBe(stored.b);
  });

  it('falls through to stored pose when both overlays absent', () => {
    const resolve = composeSelectionPose<Pose>({
      moveOverlay: null,
      resizeOverlay: null,
      getStoredPose,
    });
    expect(resolve('a')).toBe(stored.a);
    expect(resolve('b')).toBe(stored.b);
  });

  it('handles undefined overlay opts as falsy', () => {
    const resolve = composeSelectionPose<Pose>({ getStoredPose });
    expect(resolve('a')).toBe(stored.a);
  });
});

describe('composeSelectionPose with containers', () => {
  const stored: Record<string, Pose> = {
    a: { x: 0, y: 0, width: 10, height: 10 },
    b: { x: 50, y: 50, width: 20, height: 20 },
    c: { x: 100, y: 0, width: 5, height: 5 },
  };
  const getStoredPose = (id: string): Pose => stored[id];

  it('resolves a container to the union AABB of its leaf descendants (stale own pose ignored)', () => {
    // `c` is a container with a stale own pose; its leaves drive the result.
    const leaf: Record<string, Pose> = {
      a: { x: 0, y: 0, width: 10, height: 10 },
      b: { x: 20, y: 30, width: 10, height: 10 },
    };
    const stale: Record<string, Pose> = {
      ...leaf,
      c: { x: 999, y: 999, width: 1, height: 1 },
    };
    const { getChildren, isContainer } = makeContainerTree({ c: ['a', 'b'] });
    const resolve = composeSelectionPose<Pose>({
      getStoredPose: (id) => stale[id],
      getChildren,
      isContainer,
    });
    // Container resolves to the union envelope of a+b, not its stale own pose.
    expect(resolve('c')).toEqual({ x: 0, y: 0, width: 30, height: 40 });
    // A plain leaf resolves to its own pose.
    expect(resolve('a')).toBe(stale.a);
  });

  it('resolves a container around a rotated leaf\'s ink, not its pose box', () => {
    const leaf: Record<string, Pose> = {
      a: { x: 0, y: 0, width: 10, height: 10 },
      b: { x: 40, y: 0, width: 40, height: 10, rotation: Math.PI / 2 },
    };
    const { getChildren, isContainer } = makeContainerTree({ c: ['a', 'b'] });
    const resolve = composeSelectionPose<Pose>({
      getStoredPose: (id) => leaf[id],
      getChildren,
      isContainer,
    });
    // b turned a quarter turn spans y -15..25, past both edges of its own box.
    const out = resolve('c') as Pose;
    expect(out.y).toBeCloseTo(-15);
    expect(out.height).toBeCloseTo(40);
  });

  it('non-container id resolves identical to no-accessor behavior', () => {
    const { getChildren, isContainer } = makeContainerTree({ c: ['a', 'b'] });
    const resolve = composeSelectionPose<Pose>({ getStoredPose, getChildren, isContainer });
    expect(resolve('a')).toBe(stored.a);
    expect(resolve('b')).toBe(stored.b);
  });

  it('accessors not provided: id treated as a leaf even if it would be a container', () => {
    const stub: Pose = { x: -1, y: -1, width: 1, height: 1 };
    const resolve = composeSelectionPose<Pose>({
      getStoredPose: (id) => (id === 'c' ? stub : stored[id]),
    });
    expect(resolve('c')).toBe(stub);
  });

  it('nested container: union expands across all transitive leaves', () => {
    const { getChildren, isContainer } = makeContainerTree({
      inner: ['a', 'b'],
      outer: ['inner', 'c'],
    });
    const resolve = composeSelectionPose<Pose>({ getStoredPose, getChildren, isContainer });
    expect(resolve('outer')).toEqual({ x: 0, y: 0, width: 105, height: 70 });
  });

  it('move overlay precedence: union uses overlay pose for dragged leaves', () => {
    const { getChildren, isContainer } = makeContainerTree({ g1: ['a', 'b'] });
    const movedA: Pose = { x: 200, y: 200, width: 10, height: 10 };
    const resolve = composeSelectionPose<Pose>({
      moveOverlay: { poses: new Map([['a', movedA]]) },
      getStoredPose,
      getChildren,
      isContainer,
    });
    expect(resolve('g1')).toEqual({ x: 50, y: 50, width: 160, height: 160 });
  });

  it('resize overlay on a container: uses per-leaf overlay map when available', () => {
    const { getChildren, isContainer } = makeContainerTree({ g1: ['a', 'b'] });
    const overlayA: Pose = { x: 0, y: 0, width: 30, height: 30 };
    const overlayB: Pose = { x: 30, y: 30, width: 30, height: 30 };
    const resolve = composeSelectionPose<Pose>({
      resizeOverlay: {
        id: 'g1',
        currentPose: { x: 0, y: 0, width: 0, height: 0 },
        leafPoses: new Map([
          ['a', overlayA],
          ['b', overlayB],
        ]),
      },
      getStoredPose,
      getChildren,
      isContainer,
    });
    expect(resolve('g1')).toEqual({ x: 0, y: 0, width: 60, height: 60 });
  });

  it('resize overlay on a nested container reaches its parent, its subgroups, and its leaves', () => {
    const { getChildren, isContainer } = makeContainerTree({ outer: ['mid', 'c'], mid: ['inner'], inner: ['a', 'b'] });
    const overlayA: Pose = { x: 0, y: 0, width: 30, height: 30 };
    const overlayB: Pose = { x: 30, y: 30, width: 30, height: 30 };
    const resolve = composeSelectionPose<Pose>({
      resizeOverlay: {
        id: 'mid',
        currentPose: { x: 0, y: 0, width: 60, height: 60 },
        leafPoses: new Map([['a', overlayA], ['b', overlayB]]),
      },
      getStoredPose,
      getChildren,
      isContainer,
    });
    expect(resolve('mid')).toEqual({ x: 0, y: 0, width: 60, height: 60 });
    expect(resolve('inner')).toEqual({ x: 0, y: 0, width: 60, height: 60 });
    expect(resolve('outer')).toEqual({ x: 0, y: 0, width: 105, height: 60 });
    expect(resolve('b')).toBe(overlayB);
    expect(resolve('c')).toBe(stored.c);
  });

  it('resize overlay on a container without leafPoses falls back to stored', () => {
    const { getChildren, isContainer } = makeContainerTree({ g1: ['a', 'b'] });
    const resolve = composeSelectionPose<Pose>({
      resizeOverlay: {
        id: 'g1',
        currentPose: { x: 0, y: 0, width: 0, height: 0 },
      },
      getStoredPose,
      getChildren,
      isContainer,
    });
    expect(resolve('g1')).toEqual({ x: 0, y: 0, width: 70, height: 70 });
  });

  it('resize overlay on one leaf: a container over it unions the leaf as resized', () => {
    const { getChildren, isContainer } = makeContainerTree({ g1: ['a', 'b'] });
    const resolve = composeSelectionPose<Pose>({
      resizeOverlay: { id: 'a', currentPose: { x: 0, y: 0, width: 100, height: 100 } },
      getStoredPose,
      getChildren,
      isContainer,
    });
    expect(resolve('g1')).toEqual({ x: 0, y: 0, width: 100, height: 100 });
  });
});

describe('createSelectionOverlayLayer', () => {
  it('exposes the expected RenderLayer id/label', () => {
    const layer = createSelectionOverlayLayer<Pose>({
      getSelection: () => [],
      getPose: () => null,
    });
    expect(layer.id).toBe('selection-overlay');
    expect(typeof layer.label).toBe('string');
  });

  it('returns [] when selection is empty', () => {
    const layer = createSelectionOverlayLayer<Pose>({
      getSelection: () => [],
      getPose: () => ({ x: 0, y: 0, width: 10, height: 10 }),
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    expect(tree).toEqual([]);
  });

  it('getOutlineIds drives per-item outline pass independently of getSelection', () => {
    // Multi-mode setup: getSelection returns the synthetic union id (pose
    // looked up below); getOutlineIds returns the real members so the
    // outline pass strokes each one.
    const SYNTHETIC = '__multi__';
    const poses: Record<string, Pose> = {
      [SYNTHETIC]: { x: 0, y: 0, width: 100, height: 100 },
      a: { x: 10, y: 10, width: 20, height: 20 },
      b: { x: 60, y: 60, width: 20, height: 20 },
    };
    // Vary getOutlineIds across two layer configs and verify the count
    // delta — anything else (handles, etc.) is invariant since getSelection
    // is identical in both.
    const oneOutline = createSelectionOverlayLayer<Pose>({
      getSelection: () => [asNodeId(SYNTHETIC)],
      getOutlineIds: () => [asNodeId('a')],
      getPose: (id) => poses[id] ?? null,
      handles: { size: 8 },
    });
    const twoOutlines = createSelectionOverlayLayer<Pose>({
      getSelection: () => [asNodeId(SYNTHETIC)],
      getOutlineIds: () => [asNodeId('a'), asNodeId('b')],
      getPose: (id) => poses[id] ?? null,
      handles: { size: 8 },
    });
    const oneTree = oneOutline.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    const twoTree = twoOutlines.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    // Adding one more outline id should add exactly one more drawcommand.
    expect(twoTree.length - oneTree.length).toBe(1);
  });

  it('getOutlineIds draws when the handle pass has nothing to draw', () => {
    const outlined = (selection: string[], suppressed: string[]) => createSelectionOverlayLayer<Pose>({
      getSelection: () => selection.map(asNodeId),
      getOutlineIds: () => [asNodeId('a')],
      getSuppressedIds: () => new Set(suppressed),
      getPose: () => ({ x: 0, y: 0, width: 10, height: 10 }),
    }).draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS).length;
    expect(outlined([], [])).toBe(1);
    expect(outlined(['b'], ['b'])).toBe(1);
    expect(outlined([], ['a'])).toBe(0);
  });

  it('getOutlineIds defaults to getSelection when omitted', () => {
    const layer = createSelectionOverlayLayer<Pose>({
      getSelection: () => [asNodeId('a')],
      getPose: () => ({ x: 0, y: 0, width: 10, height: 10 }),
      handles: false,
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    // Outline pass only (handles disabled). One stroke for the selected id.
    expect(tree.filter((c) => c.kind === 'path').length).toBe(1);
  });

  describe('multi-union resolves from chromeState', () => {
    // The synthetic multi-resize id resolves to
    // `ChromeState.unionBounds` (the single owner of the union AABB) when the
    // draw envelope carries a `getChromeState` thunk. `getPose` deliberately
    // returns a faraway rect for the synthetic id so we can prove chromeState
    // wins over the construction-time resolver.
    const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const layer = createSelectionOverlayLayer<Pose>({
      getSelection: () => [asNodeId(MULTI_RESIZE_TARGET_ID)],
      getPose: (id) =>
        id === MULTI_RESIZE_TARGET_ID ? { x: 999, y: 999, width: 1, height: 1 } : null,
      handles: false, // outline pass only → one stroke whose rect we can read
    });

    it('resolves the synthetic id to chromeState.unionBounds when the envelope carries it', () => {
      const data = { getChromeState: () => ({ unionBounds: { x: 0, y: 0, width: 100, height: 100 } }) };
      const tree = layer.draw(data, VIEW, DIMS);
      const stroke = tree.find((c) => c.kind === 'path') as PathDrawCommand;
      expect(stroke).toBeDefined();
      const rect = stroke.path as { x: number; y: number; width: number };
      // The union (0,0,100×100), not getPose's faraway {999,999,1,1}.
      expect(rect.x).toBeLessThan(10);
      expect(rect.width).toBeGreaterThan(90);
    });

    it('falls back to getPose for the synthetic id when no chromeState rides the envelope', () => {
      const tree = layer.draw(undefined, VIEW, DIMS);
      const stroke = tree.find((c) => c.kind === 'path') as PathDrawCommand;
      expect(stroke).toBeDefined();
      const rect = stroke.path as { x: number };
      // getPose's faraway rect (x≈999) drives the outline — preserves the
      // pre-chromeState behavior for bare/test callers.
      expect(rect.x).toBeGreaterThan(900);
    });
  });

  describe('chrome-caps visibility gate', () => {
    // The data envelope SceneCanvas passes carries a `getIsVisible` thunk
    // alongside `getChromeState` / `getDebug`. Each of the three passes
    // gates on its canonical chrome id.
    const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const layer = createSelectionOverlayLayer<Pose>({
      getSelection: () => [asNodeId('a')],
      getPose: () => ({ x: 0, y: 0, width: 10, height: 10 }),
      handles: { size: 8 },
      rotationHandle: true,
    });
    const data = (allow: Set<string>) => ({
      getIsVisible: () => (id: string) => allow.has(id),
    });

    it('hides selection.outline when its rule reports false', () => {
      const withOutline = layer.draw(data(new Set([
        'selection.outline', 'selection.resize-handles', 'selection.rotation-handle',
      ])), VIEW, DIMS);
      const withoutOutline = layer.draw(data(new Set([
        'selection.resize-handles', 'selection.rotation-handle',
      ])), VIEW, DIMS);
      expect(withoutOutline.length).toBeLessThan(withOutline.length);
    });

    it('hides selection.resize-handles when its rule reports false', () => {
      const withHandles = layer.draw(data(new Set([
        'selection.outline', 'selection.resize-handles', 'selection.rotation-handle',
      ])), VIEW, DIMS);
      const withoutHandles = layer.draw(data(new Set([
        'selection.outline', 'selection.rotation-handle',
      ])), VIEW, DIMS);
      expect(withoutHandles.length).toBeLessThan(withHandles.length);
    });

    it('hides selection.rotation-handle when its rule reports false', () => {
      const withRot = layer.draw(data(new Set([
        'selection.outline', 'selection.resize-handles', 'selection.rotation-handle',
      ])), VIEW, DIMS);
      const withoutRot = layer.draw(data(new Set([
        'selection.outline', 'selection.resize-handles',
      ])), VIEW, DIMS);
      expect(withoutRot.length).toBeLessThan(withRot.length);
    });

    it('renders everything when no getIsVisible is wired (legacy callers)', () => {
      const legacy = layer.draw(undefined, VIEW, DIMS);
      const allOn = layer.draw(data(new Set([
        'selection.outline', 'selection.resize-handles', 'selection.rotation-handle',
      ])), VIEW, DIMS);
      expect(legacy.length).toBe(allOn.length);
    });
  });
});

describe("selection box from the scene's own painters", () => {
  it("sizes the box by a painter registered on the scene's shapes", () => {
    const shapes = createNodeShapes();
    shapes.register({
      id: 'test:halo',
      matches: (n) => (n.data as { halo?: boolean } | undefined)?.halo === true,
      paint: () => [],
      drawnBounds: (_n, p) => {
        const b = p as Pose;
        return { x: b.x - 20, y: b.y - 20, width: b.width + 40, height: b.height + 40 };
      },
    });
    const node = { id: asNodeId('a'), kind: 'mark', layer: 'main', data: { halo: true }, pose: { x: 0, y: 0, width: 10, height: 10 } };
    const layer = createSelectionOutlineLayer<Pose>({
      getSelection: () => [asNodeId('a')],
      getPose: () => node.pose,
      scene: { get: () => node as never, shapes },
      outline: { pad: 0 },
    });
    const cmd = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS)[0] as PathDrawCommand;
    expect(cmd.path).toMatchObject({ x: -20, y: -20, width: 50, height: 50 });
  });
});

describe('selection outline stroke', () => {
  it('passes every stroke field the consumer set through to the renderer', () => {
    const layer = createSelectionOutlineLayer<Pose>({
      getSelection: () => [asNodeId('a')],
      getPose: () => ({ x: 0, y: 0, width: 10, height: 10 }),
      outline: { dash: [4, 4], dashOffset: 2, miterLimit: 1, join: 'miter', pad: 3 },
    });
    const cmd = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS)[0] as PathDrawCommand;
    expect(cmd.stroke).toMatchObject({ dash: [4, 4], dashOffset: 2, miterLimit: 1, join: 'miter', width: 2 });
    expect(cmd.stroke).not.toHaveProperty('pad');
  });
});

describe('rotate badge on a target that cannot rotate', () => {
  const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const box = { x: 0, y: 0, width: 50, height: 50 };
  const state = (selection: string[], rotatable: Set<string>, multiActive = false) => ({
    selection,
    multiActive,
    unionBounds: multiActive ? box : null,
    boundsOf: () => box,
    canRotate: (id: string) => rotatable.has(id),
  });
  const layer = createSelectionHandlesLayer<Pose>({ handles: { size: 8 }, rotationHandle: true });
  const count = (s: ReturnType<typeof state>) => layer.draw({ getChromeState: () => s }, VIEW, DIMS).length;

  it('paints no badge on a single node whose pose cannot carry a rotation', () => {
    expect(count(state(['a'], new Set()))).toBeLessThan(count(state(['a'], new Set(['a']))));
  });

  it('paints no badge on a multi-selection holding one member that cannot rotate', () => {
    expect(count(state(['a', 'b'], new Set(['a']), true)))
      .toBeLessThan(count(state(['a', 'b'], new Set(['a', 'b']), true)));
  });
});

describe('a selected node the view folds into its container', () => {
  const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const box = { x: 0, y: 0, width: 50, height: 50 };
  const paint = (drawnAs: string | null, layer: ReturnType<typeof createSelectionOverlayLayer>) => layer.draw({
    getChromeState: () => ({ selection: ['a'], multiActive: false, unionBounds: null, boundsOf: () => box, drawnNow: () => () => drawnAs }),
  }, VIEW, DIMS).length;

  it('keeps its outline, and paints no handle and no rotate badge', () => {
    const outline = paint(null, createSelectionOutlineLayer({}));
    const overlay = createSelectionOverlayLayer({ rotationHandle: true });
    expect(outline).toBe(1);
    expect(paint(null, overlay)).toBe(outline);
    expect(paint('box', overlay)).toBeGreaterThan(outline);
  });
});

describe('createSelectionOutlineLayer', () => {
  it('emits one stroke path per selected id (screen-space, no group wrapper)', () => {
    const layer = createSelectionOutlineLayer<Pose>({
      getSelection: () => [asNodeId('a')],
      getPose: () => ({ x: 10, y: 20, width: 30, height: 40 }),
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    expect(tree).toHaveLength(1);
    expect(tree[0].kind).toBe('path');
    expect((tree[0] as PathDrawCommand).stroke).toBeDefined();
  });

  it('pads the outline outward on a flipped view', () => {
    const layer = createSelectionOutlineLayer<Pose>({
      getSelection: () => [asNodeId('a')],
      getPose: () => ({ x: 10, y: 20, width: 30, height: 40 }),
      outline: { paint: { kind: 'solid', color: '#000' }, width: 1, pad: 2 },
    });
    const view = { x: 0, y: 100, scale: { x: 1, y: -1 } };
    const [cmd] = layer.draw(undefined, view, DIMS) as PathDrawCommand[];
    const r = cmd!.path as { x: number; y: number; width: number; height: number };
    // World y 20..60 lands on screen y 80..40 under the flip.
    const top = Math.min(r.y, r.y + r.height);
    const bottom = Math.max(r.y, r.y + r.height);
    expect([r.x, r.x + r.width]).toEqual([8, 42]);
    expect([top, bottom]).toEqual([38, 82]);
  });

  it('returns [] when nothing is selected', () => {
    const layer = createSelectionOutlineLayer<Pose>({
      getSelection: () => [],
      getPose: () => ({ x: 0, y: 0, width: 1, height: 1 }),
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    expect(tree).toEqual([]);
  });
});

describe('createSelectionHandlesLayer', () => {
  it('emits 4 corner and 4 edge handles (fill + outline path each = 16 commands)', () => {
    const layer = createSelectionHandlesLayer<Pose>({
      getSelection: () => [asNodeId('a')],
      getPose: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    expect(tree).toHaveLength(16);
    expect(tree.every((c) => c.kind === 'path')).toBe(true);
  });

  it('leaves the edge handles off a side under six hit radii on screen, or when asked', () => {
    const draw = (width: number, resizeHandles?: { edges?: boolean; hitRadiusPx?: number }) =>
      createSelectionHandlesLayer<Pose>({
        getSelection: () => [asNodeId('a')],
        getPose: () => ({ x: 0, y: 0, width, height: 100 }),
        // The paint size never decides: only the hit radius does.
        handles: { size: 20 },
        ...(resizeHandles ? { resizeHandles } : {}),
      }).draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    expect(draw(47)).toHaveLength(8);
    expect(draw(48)).toHaveLength(16);
    expect(draw(59, { hitRadiusPx: 10 })).toHaveLength(8);
    expect(draw(60, { hitRadiusPx: 10 })).toHaveLength(16);
    expect(draw(100, { edges: false })).toHaveLength(8);
  });
});

describe('the outline and handles layers are the overlay layer, split', () => {
  // `createSelectionOverlayLayer` documents itself as equivalent to stacking
  // the two primitives, and consumers stack them on that promise.
  const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const OPTS = {
    getSelection: () => [asNodeId(MULTI_RESIZE_TARGET_ID)],
    getPose: (id: string) =>
      id === MULTI_RESIZE_TARGET_ID ? { x: 999, y: 999, width: 1, height: 1 } : null,
    handles: { size: 8 },
    rotationHandle: true,
  };
  const data = {
    getChromeState: () => ({ unionBounds: { x: 0, y: 0, width: 100, height: 100 } }),
  };

  it('stacking the two matches the wrapper, command for command', () => {
    const stacked = [
      ...createSelectionOutlineLayer<Pose>(OPTS).draw(data, VIEW, DIMS),
      ...createSelectionHandlesLayer<Pose>(OPTS).draw(data, VIEW, DIMS),
    ];
    const combined = createSelectionOverlayLayer<Pose>(OPTS).draw(data, VIEW, DIMS);
    expect(stacked).toEqual(combined);
  });

  it('both honor a chrome-caps gate on the envelope', () => {
    const gated = { getIsVisible: () => (id: string) => id === 'selection.outline' };
    expect(createSelectionHandlesLayer<Pose>(OPTS).draw(gated, VIEW, DIMS)).toEqual([]);
    expect(createSelectionOutlineLayer<Pose>(OPTS).draw(gated, VIEW, DIMS).length)
      .toBeGreaterThan(0);
  });

  it('both honor suppression', () => {
    const opts = { ...OPTS, getSuppressedIds: () => new Set([MULTI_RESIZE_TARGET_ID]) };
    expect(createSelectionOutlineLayer<Pose>(opts).draw(data, VIEW, DIMS)).toEqual([]);
    expect(createSelectionHandlesLayer<Pose>(opts).draw(data, VIEW, DIMS)).toEqual([]);
  });
});

describe('createSelectionOverlayLayer.draw', () => {
  it('emits outline + handles commands in a single flat list', () => {
    const layer = createSelectionOverlayLayer<Pose>({
      getSelection: () => [asNodeId('a')],
      getPose: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    // 1 outline + 8×2 handles = 17
    expect(tree).toHaveLength(17);
  });

  it('emits outline only when handles: false', () => {
    const layer = createSelectionOverlayLayer<Pose>({
      getSelection: () => [asNodeId('a')],
      getPose: () => ({ x: 0, y: 0, width: 100, height: 100 }),
      handles: false,
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    expect(tree).toHaveLength(1);
  });

  it('traces a rotated outline through its turned corners, padded off each edge', () => {
    interface RotPose extends Pose {
      rotation: number;
    }
    const layer = createSelectionOverlayLayer<RotPose>({
      getSelection: () => [asNodeId('a')],
      getPose: () => ({ x: 0, y: 0, width: 100, height: 100, rotation: Math.PI / 4 }),
      handles: false,
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS);
    expect(tree).toHaveLength(1);
    const cmd = tree[0] as PathDrawCommand;
    expect(cmd.path.kind).toBe('polygon');
    const c = (cmd.path as { coords: ArrayLike<number> }).coords;
    const ys = [c[1], c[3], c[5], c[7]];
    // Turned 45° the square's top corner sits 50·√2 above its center, and the
    // default 1px pad pushes a right-angle corner out by √2 more.
    expect(Math.min(...ys)).toBeCloseTo(50 - 50 * Math.SQRT2 - Math.SQRT2, 3);
  });

  it('traces the parallelogram a rotated target lands as under non-uniform zoom', () => {
    interface RotPose extends Pose {
      rotation: number;
    }
    const layer = createSelectionOverlayLayer<RotPose>({
      getSelection: () => [asNodeId('a')],
      getPose: () => ({ x: 0, y: 0, width: 100, height: 100, rotation: Math.PI / 4 }),
      handles: false,
      outline: { paint: { kind: 'solid', color: '#000' }, width: 2, pad: 0 },
    });
    const tree = layer.draw(undefined, { x: 0, y: 0, scale: { x: 4, y: 1 } }, DIMS);
    const c = ((tree[0] as PathDrawCommand).path as { coords: ArrayLike<number> }).coords;
    const xs = [c[0], c[2], c[4], c[6]];
    const ys = [c[1], c[3], c[5], c[7]];
    // Corners land at 4× the world x and 1× the world y.
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(4 * 100 * Math.SQRT2, 3);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(100 * Math.SQRT2, 3);
  });
});

describe('selection outline alignment', () => {
  it('leaves an upright outline\'s alignment to the renderer, which shifts the rect itself', () => {
    const layer = createSelectionOverlayLayer<Pose>({
      getSelection: () => [asNodeId('a')],
      getPose: () => ({ x: 0, y: 0, width: 100, height: 100 }),
      handles: false,
      outline: { paint: { kind: 'solid', color: '#000' }, width: 4, pad: 0, align: 'outer' },
    });
    const [cmd] = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS) as PathDrawCommand[];
    // Shifted here too, it would sit a second half-width out.
    expect(cmd.path).toMatchObject({ kind: 'rect', x: 0, y: 0, width: 100, height: 100 });
    expect(cmd.stroke?.align).toBe('outer');
  });
});

describe('selection handle alignment', () => {
  it('leaves a handle outline\'s alignment to the renderer, on the handle\'s own rect', () => {
    const layer = createSelectionOverlayLayer<Pose>({
      getSelection: () => [asNodeId('a')],
      getPose: () => ({ x: 0, y: 0, width: 100, height: 100 }),
      handles: { size: 8, outline: { paint: { kind: 'solid', color: '#000' }, width: 2, align: 'inner' } },
    });
    const cmds = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS) as PathDrawCommand[];
    // The selection outline has no alignment; every handle outline is inner.
    const handles = cmds.filter((c) => c.stroke?.align === 'inner');
    expect(handles.length).toBeGreaterThan(0);
    for (const c of handles) expect(c.path).toMatchObject({ kind: 'rect', width: 8, height: 8 });
  });
});

describe('composeSelectionPose — non-rect poses', () => {
  it('collapses a circle container to a circle through the descriptor', () => {
    const poses: Record<string, CirclePose> = { a: circle(0, 0, 10), b: circle(40, 0, 10) };
    const resolve = composeSelectionPose<CirclePose>({
      getStoredPose: (id) => poses[id]!,
      getChildren: (id) => (id === 'g' ? ['a', 'b'] : []),
      isContainer: (id) => id === 'g',
      poseDescriptor: CIRCLE_POSE_DESCRIPTOR,
    });
    expect(resolve('g')).toEqual(circle(20, 0, 10));
  });
});

describe('the colors the selection is drawn in', () => {
  const paintsOf = (data: unknown, style: { outline?: object; handles?: object } = {}) => {
    const layer = createSelectionOverlayLayer<Pose>({
      getSelection: () => [asNodeId('a')], getPose: () => ({ x: 0, y: 0, width: 100, height: 100 }), ...style,
    });
    const [outline, ...handles] = layer.draw(data, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS) as PathDrawCommand[];
    const colors = handles.flatMap((c) => [c.fill?.paint, c.stroke?.paint]).flatMap((p) => (p && 'color' in p ? [p.color] : []));
    return { outline: outline!.stroke!.paint, handles: [...new Set(colors)] };
  };
  const themed = (prefix: string) => ({ chromeColor: (role: { token: string }) => prefix + role.token });

  it('are asked of the canvas at each draw', () => {
    for (const prefix of ['dark', 'light']) {
      expect(paintsOf(themed(prefix))).toEqual({
        outline: { kind: 'solid', color: `${prefix}--wzl-canvas-selection` },
        handles: [`${prefix}--wzl-canvas-handle`, `${prefix}--wzl-canvas-handle-edge`],
      });
    }
  });

  it('give way to a style that names its own', () => {
    const paint = { kind: 'solid', color: '#010203' };
    expect(paintsOf(themed('x'), { outline: { paint }, handles: { fill: { paint }, outline: { paint, width: 1 } } }))
      .toEqual({ outline: paint, handles: ['#010203'] });
  });
});
