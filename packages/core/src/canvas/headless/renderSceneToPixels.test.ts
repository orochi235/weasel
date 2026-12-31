import { describe, it, expect, vi } from 'vitest';
import { createRasterSession, planPixelRender, renderSceneToPixels } from './renderSceneToPixels';
import { WeaselRenderer } from '@weasel-js/renderer';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { rotateAboutAabbCenter } from '../shapeTrait/poseRotation';
import type { DrawCommand } from '@weasel-js/renderer';
import type { Node, Scene } from 'core/scene/types';
import { createPoseOverrides } from 'core/scene/poseOverrides/poseOverrides';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composePose';

interface RectPose { x: number; y: number; width: number; height: number; rotation?: number }

function leaf(id: string, pose: RectPose, data: unknown): Node<unknown, 'default', RectPose> {
  return { id, kind: 'mark', layer: 'default', parent: null, pose, data } as unknown as Node<unknown, 'default', RectPose>;
}

/** Flat single-layer stand-in: every node is a root, nothing nests. The render
 *  path walks layers and parentage and reads through pose overrides, so all
 *  three have to be present. */
function fakeScene(nodes: Node<unknown, 'default', RectPose>[]): Scene<unknown, 'default', RectPose> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return {
    layers: [{ id: 'default', visible: true, locked: false }],
    nodes: byId,
    roots: nodes.map((n) => n.id),
    childrenOf: () => [],
    renderOrder: () => nodes.map((n) => n.id),
    renderOrderNodes: () => nodes,
    composition: IDENTITY_POSE_COMPOSITION,
    get: (id: string) => byId.get(id as unknown as (typeof nodes)[number]['id']),
    overrides: createPoseOverrides<RectPose>((id) => byId.get(id as unknown as (typeof nodes)[number]['id'])),
  } as unknown as Scene<unknown, 'default', RectPose>;
}

/** What the scene walk emitted for the fixture's one node. `planPixelRender`
 *  nests view group → layer group → per-node group. */
function soleNodeOutput(commands: readonly DrawCommand[]): DrawCommand {
  const layer = (commands[0] as unknown as { children: DrawCommand[] }).children[0];
  const nodeGroup = (layer as unknown as { children: DrawCommand[] }).children[0];
  return (nodeGroup as unknown as { children: DrawCommand[] }).children[0];
}

/** First command of `kind` anywhere in the tree. */
function findByKind(commands: readonly DrawCommand[], kind: string): DrawCommand | undefined {
  for (const c of commands) {
    if (c.kind === kind) return c;
    const kids = (c as unknown as { children?: DrawCommand[] }).children;
    if (kids) {
      const hit = findByKind(kids, kind);
      if (hit) return hit;
    }
  }
  return undefined;
}

const RECT = { x: 5, y: 10, width: 40, height: 20 };

describe('planPixelRender', () => {
  it('rounds output dims from rect × scale, per axis', () => {
    const p = planPixelRender({ scene: fakeScene([]), sourceRect: { x: 0, y: 0, width: 10.4, height: 5.5 }, scale: { x: 1, y: 1 } });
    expect(p.width).toBe(10);   // round(10.4)
    expect(p.height).toBe(6);   // round(5.5)
  });

  it('anisotropic scale lands in the view verbatim', () => {
    const p = planPixelRender({ scene: fakeScene([]), sourceRect: RECT, scale: { x: 3, y: 2 } });
    expect(p.view).toEqual({ x: 5, y: 10, scale: { x: 3, y: 2 } });
    expect(p.width).toBe(120);  // 40 × 3
    expect(p.height).toBe(40);  // 20 × 2
  });

  it('clamps output dims to a 1px minimum', () => {
    const p = planPixelRender({ scene: fakeScene([]), sourceRect: { x: 0, y: 0, width: 0.1, height: 0.1 }, scale: { x: 1, y: 1 } });
    expect(p.width).toBe(1);
    expect(p.height).toBe(1);
  });

  it('transparent by default: first command is the view group, no background fill', () => {
    const p = planPixelRender({ scene: fakeScene([]), sourceRect: RECT, scale: { x: 1, y: 1 } });
    expect(p.commands).toHaveLength(1);
    expect(p.commands[0].kind).toBe('group');
  });

  it('background parameter prepends a screen-space fill covering the output', () => {
    const p = planPixelRender({ scene: fakeScene([]), sourceRect: RECT, scale: { x: 2, y: 2 }, background: '#ffffff' });
    expect(p.commands[0]).toMatchObject({
      kind: 'path',
      path: { kind: 'rect', x: 0, y: 0, width: 80, height: 40 },
      fill: { paint: { kind: 'solid', color: '#ffffff' } },
    });
    expect(p.commands[1].kind).toBe('group');
  });

  it('resolveImage feeds the default drawOne — bitmap passes straight through (single resample)', () => {
    const bmp = { width: 500, height: 300, close() {} } as unknown as ImageBitmap;
    const scene = fakeScene([leaf('i', { x: 0, y: 0, width: 10, height: 10 }, { image: { src: 'big' } })]);
    const p = planPixelRender({ scene, sourceRect: RECT, scale: { x: 4, y: 4 }, resolveImage: () => bmp });
    const img = findByKind([p.commands[p.commands.length - 1]], 'image') as { image?: ImageBitmap } | undefined;
    // The ORIGINAL bitmap rides the command — no intermediate raster.
    expect(img?.image).toBe(bmp);
  });

  it('source-rect cropping: view origin offsets node coordinates', () => {
    const scene = fakeScene([leaf('r', { x: 5, y: 10, width: 1, height: 1 }, { fill: { paint: { color: '#000' } } })]);
    const p = planPixelRender({ scene, sourceRect: RECT, scale: { x: 1, y: 1 } });
    // Node at the rect origin renders at output (0,0): the group transform is
    // viewToMat3({x:5, y:10, scale:{x:1,y:1}}) — translation = (-5, -10).
    const g = p.commands[0] as unknown as { transform: number[] };
    expect(g.transform[6]).toBe(-5);
    expect(g.transform[7]).toBe(-10);
  });

  it('flips an axis whose scale is negative: size from the magnitude, origin at the far edge', () => {
    const p = planPixelRender({ scene: fakeScene([]), sourceRect: RECT, scale: { x: 3, y: -2 } });
    expect([p.width, p.height]).toEqual([120, 40]);
    // The rect's bottom edge (y = 30) is the output's top row.
    expect(p.view).toEqual({ x: 5, y: 30, scale: { x: 3, y: -2 } });
    const q = planPixelRender({ scene: fakeScene([]), sourceRect: RECT, scale: { x: -1, y: 1 } });
    expect([q.width, q.height]).toEqual([40, 20]);
    expect(q.view).toEqual({ x: 45, y: 10, scale: { x: -1, y: 1 } });
  });

  it('rejects a zero or non-finite scale and nonpositive dimensions', () => {
    expect(() => planPixelRender({ scene: fakeScene([]), sourceRect: { x: 0, y: 0, width: 0, height: 10 }, scale: { x: 1, y: 1 } })).toThrow();
    expect(() => planPixelRender({ scene: fakeScene([]), sourceRect: RECT, scale: { x: 0, y: 1 } })).toThrow();
    expect(() => planPixelRender({ scene: fakeScene([]), sourceRect: { ...RECT, height: -20 }, scale: { x: 1, y: 1 } })).toThrow();
    expect(() => planPixelRender({ scene: fakeScene([]), sourceRect: RECT, scale: { x: NaN, y: 1 } })).toThrow();
  });

  it('rejects a finite size and scale whose output is wider than a canvas can be', () => {
    const wide = { x: 0, y: 0, width: 1e300, height: 10 };
    expect(() => planPixelRender({ scene: fakeScene([]), sourceRect: wide, scale: { x: 1e10, y: 1 } })).toThrow(/at most/);
    expect(() => planPixelRender({ scene: fakeScene([]), sourceRect: RECT, scale: { x: 1e300, y: 1 } })).toThrow(/at most/);
  });

  it('keeps the screen transform it was planned with, for renderPlan to measure screen units in', () => {
    const screen = new Float32Array([2, 0, 0, 0, 2, 0, 7, 9, 1]) as never;
    const p = planPixelRender({ scene: fakeScene([]), sourceRect: RECT, scale: { x: 2, y: 2 }, pixelRatio: 2, screen });
    expect(p.screen).toBe(screen);
  });

  it('clips the scene to the source rect, at its own size, when a side of it rounds up, leaving the background whole', () => {
    const plan = (width: number, height: number) => planPixelRender({
      scene: fakeScene([leaf('a', { x: 0, y: 0, width: 50, height: 50 }, null)]),
      sourceRect: { x: 0, y: 0, width, height }, scale: { x: 1, y: 1 }, background: '#fff',
    }).commands;
    const [ground, scene] = plan(10.75, 5.25);
    expect(ground).toMatchObject({ kind: 'path', path: { width: 11, height: 5 } });
    expect(scene).toMatchObject({ kind: 'group', clip: { kind: 'rect', x: 0, y: 0, width: 10.75, height: 5.25 } });
    expect(plan(10.25, 5)[1]).not.toHaveProperty('clip');
  });

  it('honors pose rotation — a rotated node plans differently from an upright one', () => {
    const box = { x: 10, y: 20, width: 40, height: 20 };
    const upright = planPixelRender({ scene: fakeScene([leaf('r', box, { fill: { paint: { color: '#000' } } })]), sourceRect: RECT, scale: { x: 1, y: 1 } });
    const spun = planPixelRender({ scene: fakeScene([leaf('r', { ...box, rotation: Math.PI / 3 }, { fill: { paint: { color: '#000' } } })]), sourceRect: RECT, scale: { x: 1, y: 1 } });
    const childOf = (p: typeof upright) => soleNodeOutput(p.commands);
    expect(childOf(spun)).not.toEqual(childOf(upright));
    const wrap = childOf(spun) as unknown as { kind: string; transform: Float32Array };
    expect(wrap.kind).toBe('group');
    expect(Array.from(wrap.transform)).toEqual(Array.from(rotateAboutAabbCenter(10, 20, 40, 20, Math.PI / 3)));
  });

  it('honors alphaFor — a dimmed node plans differently from an opaque one', () => {
    const scene = fakeScene([leaf('r', { x: 10, y: 20, width: 40, height: 20 }, { fill: { paint: { color: '#000' } } })]);
    const opaque = planPixelRender({ scene, sourceRect: RECT, scale: { x: 1, y: 1 } });
    const dimmed = planPixelRender({ scene, sourceRect: RECT, scale: { x: 1, y: 1 }, alphaFor: () => 0.3 });
    const childOf = (p: typeof opaque) => soleNodeOutput(p.commands);
    expect(childOf(dimmed)).not.toEqual(childOf(opaque));
    expect(childOf(dimmed)).toMatchObject({ kind: 'group', alpha: 0.3 });
  });
});

describe('planPixelRender — annotation layers', () => {
  function annotatedScene() {
    const content = leaf('a', { x: 10, y: 20, width: 40, height: 20 }, { fill: { paint: { color: '#000' } } });
    const note = { ...leaf('n', { x: 10, y: 20, width: 40, height: 20 }, { fill: { paint: { color: '#f00' } } }), layer: 'notes' };
    const scene = fakeScene([content, note as typeof content]);
    return {
      ...scene,
      layers: [{ id: 'default', visible: true, locked: false }, { id: 'notes', visible: true, locked: false, annotation: true }],
    } as unknown as typeof scene;
  }
  const layerGroups = (commands: readonly DrawCommand[]) =>
    (commands[0] as unknown as { children: DrawCommand[] }).children;

  it('leaves an annotation layer out, as an export does', () => {
    const p = planPixelRender({ scene: annotatedScene(), sourceRect: RECT, scale: { x: 1, y: 1 } });
    expect(layerGroups(p.commands)).toHaveLength(1);
  });

  it('draws an annotation layer when asked to, as the canvas does', () => {
    const p = planPixelRender({ scene: annotatedScene(), sourceRect: RECT, scale: { x: 1, y: 1 }, annotations: true });
    expect(layerGroups(p.commands)).toHaveLength(2);
  });
});

describe('planPixelRender — layers', () => {
  function twoLayerScene() {
    const art = leaf('a', { x: 10, y: 20, width: 40, height: 20 }, { fill: { paint: { color: '#000' } } });
    const mark = { ...leaf('m', { x: 10, y: 20, width: 40, height: 20 }, { fill: { paint: { color: '#f00' } } }), layer: 'marks' };
    const notes = { ...leaf('n', { x: 0, y: 0, width: 4, height: 4 }, { fill: { paint: { color: '#00f' } } }), layer: 'notes' };
    const scene = fakeScene([art, mark as typeof art, notes as typeof art]);
    return {
      ...scene,
      layers: [
        { id: 'default', visible: true, locked: false },
        { id: 'marks', visible: true, locked: false },
        { id: 'notes', visible: true, locked: false, annotation: true },
      ],
    } as unknown as typeof scene;
  }
  const layerGroups = (commands: readonly DrawCommand[]) =>
    (commands[0] as unknown as { children: DrawCommand[] }).children;
  const nodeCount = (layer: DrawCommand) => (layer as unknown as { children: DrawCommand[] }).children.length;
  const plan = (extra: { layers?: string[]; annotations?: boolean }) =>
    planPixelRender({ scene: twoLayerScene(), sourceRect: RECT, scale: { x: 1, y: 1 }, ...extra });

  it('draws only the scene layer it names', () => {
    const groups = layerGroups(plan({ layers: ['scene:marks'] }).commands);
    expect(groups).toHaveLength(1);
    expect(nodeCount(groups[0])).toBe(1);
  });

  it('takes "scene" for every scene layer, annotation layers still left out', () => {
    expect(layerGroups(plan({ layers: ['scene'] }).commands)).toHaveLength(2);
    expect(layerGroups(plan({ layers: ['scene'], annotations: true }).commands)).toHaveLength(3);
  });

  it('throws on a name that matches no layer', () => {
    expect(() => plan({ layers: ['scene:mark'] })).toThrow(/matches none/);
  });
});

describe('renderSceneToPixels — GL execution (glRecorder)', () => {
  const recorderFactory = (rec: ReturnType<typeof createGLRecorder>) =>
    (w: number, h: number) => ({ width: w, height: h, getContext: () => rec.gl });

  it('sizes the viewport to the output grid and reads back the full rect', () => {
    const rec = createGLRecorder();
    renderSceneToPixels({ scene: fakeScene([]), sourceRect: RECT, scale: { x: 3, y: 2 }, createCanvas: recorderFactory(rec) });
    const viewport = rec.calls.find((c) => c.name === 'viewport');
    expect(viewport?.args).toEqual([0, 0, 120, 40]);
    const read = rec.calls.find((c) => c.name === 'readPixels');
    expect(read?.args.slice(0, 4)).toEqual([0, 0, 120, 40]);
  });

  it('flips rows: GL bottom-up becomes top-down output', () => {
    const rec = createGLRecorder();
    // Wrap the recorder gl so readPixels fills each GL row y with byte value y.
    const gl = new Proxy(rec.gl, {
      get(target, prop, receiver) {
        if (prop === 'readPixels') {
          return (_x: number, _y: number, w: number, h: number, _f: number, _t: number, out: Uint8Array) => {
            // Alpha pinned to 255 (opaque) so unpremultiply is a no-op here —
            // isolates row-flip behavior from the separate unpremultiply test below.
            for (let y = 0; y < h; y++) {
              for (let x = 0; x < w; x++) {
                const i = (y * w + x) * 4;
                out[i] = out[i + 1] = out[i + 2] = y;
                out[i + 3] = 255;
              }
            }
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as typeof rec.gl;
    const img = renderSceneToPixels({
      scene: fakeScene([]),
      sourceRect: { x: 0, y: 0, width: 2, height: 3 },
      scale: { x: 1, y: 1 },
      createCanvas: (w, h) => ({ width: w, height: h, getContext: () => gl }),
    });
    // GL row 2 (top of image) must land in output row 0.
    expect(img.data[0]).toBe(2);
    expect(img.data[2 * 2 * 4]).toBe(0); // output bottom row = GL row 0
  });

  it('unpremultiplies on readback', () => {
    const rec = createGLRecorder();
    const gl = new Proxy(rec.gl, {
      get(target, prop, receiver) {
        if (prop === 'readPixels') {
          return (_x: number, _y: number, w: number, h: number, _f: number, _t: number, out: Uint8Array) => {
            // Premultiplied half-transparent red everywhere: (128, 0, 0, 128).
            for (let i = 0; i < w * h * 4; i += 4) { out[i] = 128; out[i + 3] = 128; }
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as typeof rec.gl;
    const img = renderSceneToPixels({
      scene: fakeScene([]),
      sourceRect: { x: 0, y: 0, width: 1, height: 1 },
      scale: { x: 1, y: 1 },
      createCanvas: (w, h) => ({ width: w, height: h, getContext: () => gl }),
    });
    expect(Array.from(img.data)).toEqual([255, 0, 0, 128]);
  });

  it('performs ZERO devicePixelRatio reads (regression guard)', () => {
    let reads = 0;
    const original = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
    Object.defineProperty(window, 'devicePixelRatio', {
      configurable: true,
      get() { reads++; return 1; },
    });
    try {
      const rec = createGLRecorder();
      renderSceneToPixels({ scene: fakeScene([]), sourceRect: RECT, scale: { x: 2, y: 2 }, createCanvas: recorderFactory(rec) });
      expect(reads).toBe(0);
    } finally {
      if (original) Object.defineProperty(window, 'devicePixelRatio', original);
      else delete (window as { devicePixelRatio?: number }).devicePixelRatio;
    }
  });

  it('disposes the per-call renderer', () => {
    const rec = createGLRecorder();
    renderSceneToPixels({ scene: fakeScene([]), sourceRect: RECT, scale: { x: 1, y: 1 }, createCanvas: recorderFactory(rec) });
    expect(rec.calls.map((c) => c.name)).toContain('deleteProgram');
  });

  it('throws when WebGL2 is unavailable (jsdom default canvas)', () => {
    // vitest.setup.ts stubs getContext('webgl2') to null.
    expect(() =>
      renderSceneToPixels({ scene: fakeScene([]), sourceRect: RECT, scale: { x: 1, y: 1 } }),
    ).toThrow(/WebGL2 is unavailable/);
  });

  it('draws on a page canvas where an OffscreenCanvas will not open WebGL 2', () => {
    const rec = createGLRecorder();
    vi.stubGlobal('OffscreenCanvas', class {
      constructor(public width: number, public height: number) {}
      getContext(): null { return null; }
    });
    const setup = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = ((kind: string) => (kind === 'webgl2' ? rec.gl : null)) as HTMLCanvasElement['getContext'];
    try {
      const out = renderSceneToPixels({ scene: fakeScene([]), sourceRect: RECT, scale: { x: 1, y: 1 } });
      expect(out.width).toBe(RECT.width);
      expect(rec.calls.map((c) => c.name)).toContain('readPixels');
    } finally {
      HTMLCanvasElement.prototype.getContext = setup;
      vi.unstubAllGlobals();
    }
  });

  it('throws when both gl and createCanvas are supplied', () => {
    const rec = createGLRecorder();
    expect(() =>
      renderSceneToPixels({
        scene: fakeScene([]), sourceRect: RECT, scale: { x: 1, y: 1 },
        gl: rec.gl, createCanvas: recorderFactory(rec),
      }),
    ).toThrow(/mutually exclusive/);
  });
});

describe('createRasterSession', () => {
  it('draws text from font outlines at any size, as WeaselRendererOptions.textOutlineMinScreenSize says print does', () => {
    const rec = createGLRecorder();
    let minScreen: number | undefined;
    const spy = vi.spyOn(WeaselRenderer.prototype, 'renderIds').mockImplementation(function (this: WeaselRenderer) {
      minScreen = (this as unknown as { textOutlineMinScreenSize: number }).textOutlineMinScreenSize;
      return {} as never;
    });
    const session = createRasterSession({ gl: rec.gl });
    try {
      session.renderIds({ scene: fakeScene([]), sourceRect: RECT, scale: { x: 1, y: 1 } });
      expect(minScreen).toBe(0);
    } finally {
      session.dispose();
      spy.mockRestore();
    }
  });

  it('renderIds measures screen units at the plan\'s pixel ratio, as render does', () => {
    const rec = createGLRecorder();
    const spy = vi.spyOn(WeaselRenderer.prototype, 'renderIds').mockReturnValue({} as never);
    const session = createRasterSession({ gl: rec.gl });
    try {
      const args = { scene: fakeScene([]), sourceRect: RECT, scale: { x: 2, y: 2 }, pixelRatio: 2 };
      session.renderIds(args);
      expect(spy.mock.calls[0][2]?.screen).toEqual(planPixelRender(args).screen);
    } finally {
      session.dispose();
      spy.mockRestore();
    }
  });
});
