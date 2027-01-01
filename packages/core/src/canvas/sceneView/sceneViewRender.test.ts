/**
 * Tests for the `renderSceneToCanvas` helper — step 1 of the detached
 * minimap spec. Covers the pure command-building seam directly and the
 * GL-side caching / resize behavior via a mocked `WeaselRenderer` (the
 * real renderer needs a WebGL2 context jsdom can't provide).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createScene } from 'core/scene/scene';
import type { Scene, Node } from 'core/scene/types';
import type { View } from 'core/viewport/view';
import type { DrawCommand, GroupDrawCommand } from '@weasel-js/renderer';
import { viewToMat3 } from '@weasel-js/geom';
import {
  buildSceneViewCommands,
  renderSceneToCanvas,
  __getCachedRendererForTest,
} from './sceneViewRender';
import { rotateAboutAabbCenter } from '../shapeTrait/poseRotation';
import { defaultDrawOne } from '../nodeDraw/defaultDrawOne';
import { nodeShapeEntries } from '../shapeTrait/NodeShape';

// ---------------------------------------------------------------------------
// Mock WeaselRenderer
// ---------------------------------------------------------------------------

const renderMock = vi.fn<(commands: DrawCommand[]) => void>();
const resizeMock = vi.fn<(dims: { width: number; height: number; dpr: number }) => void>();
const ctorSpy = vi.fn<(opts: unknown) => void>();

vi.mock('@weasel-js/renderer', async (importOriginal) => {
  return {
    ...(await importOriginal<typeof import('@weasel-js/renderer')>()),
    // Sizes the buffer as the real one does: the lease reads it back.
    WeaselRenderer: class {
      dpr = 1;
      private canvas: HTMLCanvasElement;
      constructor(opts: { canvas: HTMLCanvasElement; width: number; height: number; dpr: number }) {
        ctorSpy(opts);
        this.canvas = opts.canvas;
        this.size(opts);
      }
      render(commands: DrawCommand[]): void {
        renderMock(commands);
      }
      lastFrameStats() { return { retained: { composited: 0, declined: 0 } }; }
      resize(dims: { width: number; height: number; dpr: number }): void {
        resizeMock(dims);
        this.size(dims);
      }
      private size(dims: { width: number; height: number; dpr: number }): void {
        this.dpr = dims.dpr;
        this.canvas.width = Math.round(dims.width * dims.dpr);
        this.canvas.height = Math.round(dims.height * dims.dpr);
      }
    },
  };
});

// ---------------------------------------------------------------------------
// Types + helpers
// ---------------------------------------------------------------------------

type D = { color: string; fill?: { paint: { color: string } } };
type L = 'main';
type P = { x: number; y: number; width: number; height: number; rotation?: number };

function makeScene(): Scene<D, L, P> {
  const s = createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });
  s.batch('seed', () => {
    s.add({
      kind: 'mark',
      data: { color: '#f00' },
      layer: 'main',
      pose: { x: 10, y: 20, width: 30, height: 40 },
    });
    s.add({
      kind: 'mark',
      data: { color: '#0f0' },
      layer: 'main',
      pose: { x: 50, y: 60, width: 70, height: 80 },
    });
  });
  return s;
}

const drawOne = (node: Node<D, L, P>, pose: P, _view: View): DrawCommand[] => [{
  kind: 'path',
  path: { kind: 'rect', x: pose.x, y: pose.y, width: pose.width, height: pose.height },
  fill: { paint: { kind: 'solid', color: node.data.color } },
}];

const identityView: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

/**
 * Stub a jsdom HTMLCanvasElement to return a `WebGL2`-shaped context object
 * (the helper bails out when `gl.enable` isn't a function, so we only need
 * to satisfy that probe — the mocked WeaselRenderer doesn't touch GL).
 */
function makeCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const fakeGl = { enable: () => {} } as unknown as WebGL2RenderingContext;
  c.getContext = ((kind: string) => (kind === 'webgl2' ? fakeGl : null)) as HTMLCanvasElement['getContext'];
  return c;
}

beforeEach(() => {
  renderMock.mockClear();
  resizeMock.mockClear();
  ctorSpy.mockClear();
});

/**
 * Per-node wrapper groups for the one scene layer these fixtures declare.
 * `buildSceneViewCommands` nests view group → layer group → per-node group,
 * following `buildSceneTree`.
 */
function nodeGroupsOf(commands: DrawCommand[]): GroupDrawCommand[] {
  const layer = (commands[0] as GroupDrawCommand).children[0] as GroupDrawCommand;
  return layer.children as GroupDrawCommand[];
}

/** What a single-node fixture emitted for its one node. */
function soleNodeOutput(commands: DrawCommand[]): DrawCommand {
  return nodeGroupsOf(commands)[0].children[0];
}

// ---------------------------------------------------------------------------
// buildSceneViewCommands — pure
// ---------------------------------------------------------------------------

describe('buildSceneViewCommands', () => {
  it('emits one command per scene node, in render order, wrapped in a view-transform group', () => {
    const scene = makeScene();
    const calls: Array<{ id: string; pose: P }> = [];
    const trackedDrawOne = (n: Node<D, L, P>, p: P, v: View): DrawCommand[] => {
      calls.push({ id: n.id, pose: p });
      return drawOne(n, p, v);
    };

    const commands = buildSceneViewCommands(scene, identityView, trackedDrawOne);

    expect(commands).toHaveLength(1);
    const root = commands[0] as GroupDrawCommand;
    expect(root.kind).toBe('group');
    expect(root.transform).toEqual(viewToMat3(identityView));
    expect(nodeGroupsOf(commands)).toHaveLength(2);
    expect(calls).toHaveLength(2);
    expect(calls[0].pose).toEqual({ x: 10, y: 20, width: 30, height: 40 });
    expect(calls[1].pose).toEqual({ x: 50, y: 60, width: 70, height: 80 });
  });

  it('appends extra commands after scene commands inside the view group', () => {
    const scene = makeScene();
    const extra: DrawCommand[] = [{
      kind: 'path',
      path: { kind: 'rect', x: 0, y: 0, width: 5, height: 5 },
      stroke: { paint: { kind: 'solid', color: '#fff' }, width: 1 },
    }];

    const commands = buildSceneViewCommands(scene, identityView, drawOne, extra);
    const root = commands[0] as GroupDrawCommand;

    // One layer group, then the extras.
    expect(root.children).toHaveLength(2);
    expect(root.children[1]).toBe(extra[0]);
  });

  it('applies the view via viewToMat3 on the wrapping group', () => {
    const scene = makeScene();
    const view: View = { x: 100, y: 200, scale: { x: 0.5, y: 0.5 } };
    const commands = buildSceneViewCommands(scene, view, drawOne);
    const root = commands[0] as GroupDrawCommand;
    expect(Array.from(root.transform!)).toEqual(Array.from(viewToMat3(view)));
  });

  it('handles an empty scene by emitting a group with no children', () => {
    const scene = createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });
    const commands = buildSceneViewCommands(scene, identityView, drawOne);
    expect(nodeGroupsOf(commands)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// buildSceneViewCommands — parity with the main canvas's tree walk
// ---------------------------------------------------------------------------

type NestedL = 'main' | 'aux';
type NestedD = { color: string };

/** Container on `main` holding one child, plus a lone node on `aux` so layer
 *  visibility and container clipping can be exercised together. */
function makeNestedScene(): {
  scene: Scene<NestedD, NestedL, P>;
  containerId: string;
  childId: string;
  auxId: string;
} {
  const s = createScene<NestedD, NestedL, P>({
    systemLayers: [{ id: 'main' }, { id: 'aux' }],
  });
  let containerId = '';
  let childId = '';
  let auxId = '';
  s.batch('seed', () => {
    containerId = s.add({
      kind: 'group',
      data: { color: '#ccc' },
      layer: 'main',
      pose: { x: 100, y: 100, width: 200, height: 200 },
      clipFromPose: (p: P) => ({ kind: 'rect' as const, x: p.x, y: p.y, width: p.width, height: p.height }),
    });
    childId = s.add({
      kind: 'mark',
      data: { color: '#f00' },
      layer: 'main',
      parent: containerId as never,
      pose: { x: 110, y: 110, width: 20, height: 20 },
    });
    auxId = s.add({
      kind: 'mark',
      data: { color: '#00f' },
      layer: 'aux',
      pose: { x: 5, y: 5, width: 5, height: 5 },
    });
  });
  return { scene: s, containerId, childId, auxId };
}

const nestedDrawOne = (n: Node<NestedD, NestedL, P>, pose: P, _v: View): DrawCommand[] => [{
  kind: 'path',
  path: { kind: 'rect', x: pose.x, y: pose.y, width: pose.width, height: pose.height },
  fill: { paint: { kind: 'solid', color: n.data.color } },
}];

/** Every `fill.paint.color` reachable from `cmds`, in emission order. */
function paintedColors(cmds: readonly DrawCommand[]): string[] {
  const out: string[] = [];
  const walk = (list: readonly DrawCommand[]): void => {
    for (const c of list) {
      if (c.kind === 'group') walk((c as GroupDrawCommand).children ?? []);
      else {
        const paint = (c as { fill?: { paint?: { color?: string } } }).fill?.paint;
        if (paint?.color) out.push(paint.color);
      }
    }
  };
  walk(cmds);
  return out;
}

/** Every `clip` on any group reachable from `cmds`. */
function clipsIn(cmds: readonly DrawCommand[]): unknown[] {
  const out: unknown[] = [];
  const walk = (list: readonly DrawCommand[]): void => {
    for (const c of list) {
      if (c.kind !== 'group') continue;
      const g = c as GroupDrawCommand;
      if (g.clip) out.push(g.clip);
      walk(g.children ?? []);
    }
  };
  walk(cmds);
  return out;
}

describe('buildSceneViewCommands — scene-tree fidelity', () => {
  it('skips nodes on a hidden layer, as the main canvas does', () => {
    const { scene } = makeNestedScene();
    scene.setLayerVisible('aux', false);

    const colors = paintedColors(buildSceneViewCommands(scene, identityView, nestedDrawOne));

    expect(colors).not.toContain('#00f');
    expect(colors).toEqual(['#ccc', '#f00']);
  });

  it('paints a layer again once it is visible', () => {
    const { scene } = makeNestedScene();
    scene.setLayerVisible('aux', false);
    scene.setLayerVisible('aux', true);

    expect(paintedColors(buildSceneViewCommands(scene, identityView, nestedDrawOne)))
      .toContain('#00f');
  });

  it("clips a container's child by the container's clip", () => {
    const { scene } = makeNestedScene();

    const clips = clipsIn(buildSceneViewCommands(scene, identityView, nestedDrawOne));

    // The child carries the container's clip; the container's own paint does not.
    expect(clips).toEqual([{ kind: 'rect', x: 100, y: 100, width: 200, height: 200 }]);
  });

  it('leaves an unparented node unclipped', () => {
    const { scene } = makeNestedScene();
    scene.setLayerVisible('main', false);

    expect(clipsIn(buildSceneViewCommands(scene, identityView, nestedDrawOne))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// buildSceneViewCommands — parity with the main canvas's per-node wraps
// ---------------------------------------------------------------------------

/** Single-node scene so a per-node wrap is the sole child of the view group. */
function makeOneNodeScene(pose: P): Scene<D, L, P> {
  const s = createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });
  s.batch('seed', () => {
    s.add({ kind: 'mark', data: { color: '#f00' }, layer: 'main', pose });
  });
  return s;
}

const UNROTATED: P = { x: 10, y: 20, width: 30, height: 40 };
const ROTATED: P = { ...UNROTATED, rotation: Math.PI / 4 };

describe('buildSceneViewCommands — rotation and per-node alpha', () => {
  it('wraps a rotated node in a rotation group about its AABB center', () => {
    const commands = buildSceneViewCommands(makeOneNodeScene(ROTATED), identityView, drawOne);
    const child = soleNodeOutput(commands) as GroupDrawCommand;
    expect(child.kind).toBe('group');
    expect(Array.from(child.transform!)).toEqual(
      Array.from(rotateAboutAabbCenter(10, 20, 30, 40, Math.PI / 4)),
    );
    expect(child.children).toHaveLength(1);
    expect(child.children[0].kind).toBe('path');
  });

  it('leaves an unrotated node unwrapped — rotated output differs from unrotated', () => {
    const plain = buildSceneViewCommands(makeOneNodeScene(UNROTATED), identityView, drawOne);
    const spun = buildSceneViewCommands(makeOneNodeScene(ROTATED), identityView, drawOne);
    expect(soleNodeOutput(plain).kind).toBe('path');
    expect(soleNodeOutput(spun)).not.toEqual(soleNodeOutput(plain));
  });

  it('wraps a dimmed node in an alpha group', () => {
    const commands = buildSceneViewCommands(
      makeOneNodeScene(UNROTATED), identityView, drawOne, undefined, () => 0.25,
    );
    const child = soleNodeOutput(commands) as GroupDrawCommand;
    expect(child.kind).toBe('group');
    expect(child.alpha).toBe(0.25);
    expect(child.children[0].kind).toBe('path');
  });

  it('emits no wrapper for alpha 1', () => {
    const commands = buildSceneViewCommands(
      makeOneNodeScene(UNROTATED), identityView, drawOne, undefined, () => 1,
    );
    expect(soleNodeOutput(commands).kind).toBe('path');
  });

  it('nests alpha outside rotation, matching the main canvas', () => {
    const commands = buildSceneViewCommands(
      makeOneNodeScene(ROTATED), identityView, drawOne, undefined, () => 0.5,
    );
    const outer = soleNodeOutput(commands) as GroupDrawCommand;
    expect(outer.alpha).toBe(0.5);
    const inner = outer.children[0] as GroupDrawCommand;
    expect(Array.from(inner.transform!)).toEqual(
      Array.from(rotateAboutAabbCenter(10, 20, 30, 40, Math.PI / 4)),
    );
  });

  it('passes each node id to alphaFor', () => {
    const scene = makeScene();
    const seen: string[] = [];
    buildSceneViewCommands(scene, identityView, drawOne, undefined, (id) => {
      seen.push(id);
      return 1;
    });
    expect(seen).toEqual([...scene.renderOrder()]);
  });
});

// ---------------------------------------------------------------------------
// renderSceneToCanvas — GL plumbing
// ---------------------------------------------------------------------------

describe('renderSceneToCanvas', () => {
  it('dispatches the built command list to the renderer', () => {
    const scene = makeScene();
    const canvas = makeCanvas();

    renderSceneToCanvas({
      canvas, scene, view: identityView,
      width: 100, height: 80, drawOne, dpr: 1,
    });

    expect(renderMock).toHaveBeenCalledTimes(1);
    const dispatched = renderMock.mock.calls[0][0];
    const expected = buildSceneViewCommands(scene, identityView, drawOne);
    expect(dispatched).toEqual(expected);
  });

  it('culls to its own size, bounding defaultDrawOne without being told how', () => {
    const scene = makeScene();
    for (const id of scene.roots) scene.update(id, { data: { color: '#f00', fill: { paint: { color: '#f00' } } } });
    const canvas = makeCanvas();
    const painter = nodeShapeEntries().find((e) => e.id === 'kit:rect-fallback')!;
    const paint = vi.spyOn(painter, 'paint');
    // The second node starts at x 50, past this 40-wide view.
    renderSceneToCanvas({
      canvas, scene, view: identityView, width: 40, height: 30, drawOne: defaultDrawOne, dpr: 1, cull: true,
    });
    const rects: number[] = [];
    const walk = (c: DrawCommand): void => {
      if (c.kind === 'group') c.children.forEach(walk);
      else if (c.kind === 'path' && c.path.kind === 'rect') rects.push(c.path.x);
    };
    renderMock.mock.calls[0][0].forEach(walk);
    expect(rects).toEqual([10]);
    expect(paint).toHaveBeenCalledTimes(1);
    paint.mockRestore();
  });

  it('reuses the WeaselRenderer cached on the canvas across calls', () => {
    const scene = makeScene();
    const canvas = makeCanvas();

    renderSceneToCanvas({ canvas, scene, view: identityView, width: 100, height: 80, drawOne, dpr: 1 });
    const r1 = __getCachedRendererForTest(canvas);
    renderSceneToCanvas({ canvas, scene, view: identityView, width: 100, height: 80, drawOne, dpr: 1 });
    const r2 = __getCachedRendererForTest(canvas);

    expect(ctorSpy).toHaveBeenCalledTimes(1);
    expect(r1).toBeDefined();
    expect(r1).toBe(r2);
    expect(renderMock).toHaveBeenCalledTimes(2);
  });

  it('uses a separate renderer per canvas', () => {
    const scene = makeScene();
    const a = makeCanvas();
    const b = makeCanvas();

    renderSceneToCanvas({ canvas: a, scene, view: identityView, width: 100, height: 80, drawOne, dpr: 1 });
    renderSceneToCanvas({ canvas: b, scene, view: identityView, width: 60, height: 40, drawOne, dpr: 1 });

    expect(ctorSpy).toHaveBeenCalledTimes(2);
    expect(__getCachedRendererForTest(a)).not.toBe(__getCachedRendererForTest(b));
  });

  it('appends extra commands after scene commands in the dispatched group', () => {
    const scene = makeScene();
    const canvas = makeCanvas();
    const extra: DrawCommand[] = [{
      kind: 'path',
      path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 },
      fill: { paint: { kind: 'solid', color: '#000' } },
    }];

    renderSceneToCanvas({
      canvas, scene, view: identityView, width: 100, height: 80,
      drawOne, extraCommands: extra, dpr: 1,
    });

    const dispatched = renderMock.mock.calls[0][0];
    const root = dispatched[0] as GroupDrawCommand;
    // One layer group, then the extras.
    expect(root.children).toHaveLength(2);
    expect(root.children[1]).toBe(extra[0]);
  });

  it('resizes the renderer when canvas dims change between calls', () => {
    const scene = makeScene();
    const canvas = makeCanvas();

    renderSceneToCanvas({ canvas, scene, view: identityView, width: 100, height: 80, drawOne, dpr: 1 });
    expect(resizeMock).not.toHaveBeenCalled();

    renderSceneToCanvas({ canvas, scene, view: identityView, width: 200, height: 150, drawOne, dpr: 2 });

    expect(resizeMock).toHaveBeenCalledTimes(1);
    expect(resizeMock).toHaveBeenCalledWith({ width: 200, height: 150, dpr: 2 });

    // Same dims again → no further resize.
    renderSceneToCanvas({ canvas, scene, view: identityView, width: 200, height: 150, drawOne, dpr: 2 });
    expect(resizeMock).toHaveBeenCalledTimes(1);
  });

  it('passes DPR through to the renderer constructor', () => {
    const scene = makeScene();
    const canvas = makeCanvas();

    renderSceneToCanvas({
      canvas, scene, view: identityView, width: 100, height: 80, drawOne, dpr: 3,
    });

    expect(ctorSpy).toHaveBeenCalledTimes(1);
    const opts = ctorSpy.mock.calls[0][0] as { width: number; height: number; dpr: number };
    expect(opts.width).toBe(100);
    expect(opts.height).toBe(80);
    expect(opts.dpr).toBe(3);
  });

  it('is a silent no-op when the canvas has no WebGL2 context', () => {
    const scene = makeScene();
    const canvas = document.createElement('canvas');
    // No getContext stub → jsdom default returns null, helper should bail.
    canvas.getContext = (() => null) as HTMLCanvasElement['getContext'];

    expect(() => {
      renderSceneToCanvas({
        canvas, scene, view: identityView, width: 100, height: 80, drawOne, dpr: 1,
      });
    }).not.toThrow();

    expect(ctorSpy).not.toHaveBeenCalled();
    expect(renderMock).not.toHaveBeenCalled();
    expect(__getCachedRendererForTest(canvas)).toBeUndefined();
  });
});

describe('buildSceneViewCommands — per-view layer visibility', () => {
  // Keyed as `<SceneCanvas>` keys its scene layers, so one map serves both.
  const build = (
    scene: ReturnType<typeof makeNestedScene>['scene'],
    layers: { layerVisibility?: Record<string, boolean>; layerOrder?: readonly string[] },
  ) => paintedColors(
    buildSceneViewCommands(scene, identityView, nestedDrawOne, undefined, undefined, layers),
  );

  it('skips a layer this view hides', () => {
    const { scene } = makeNestedScene();
    expect(build(scene, { layerVisibility: { 'scene:aux': false } })).toEqual(['#ccc', '#f00']);
  });

  it('cannot show a layer the scene hides', () => {
    const { scene } = makeNestedScene();
    scene.setLayerVisible('aux', false);
    expect(build(scene, { layerVisibility: { 'scene:aux': true } })).not.toContain('#00f');
  });

  it('drops a scene layer a listed order leaves out', () => {
    const { scene } = makeNestedScene();
    expect(build(scene, { layerOrder: ['scene:main'] })).toEqual(['#ccc', '#f00']);
  });
});
