import { afterEach, describe, expect, it, vi } from 'vitest';
import { getPaintDrawKind, imageLoader, registerPaintDrawKindLoader, registerProgram, WeaselRenderer, type ShaderProgramHandle } from '@weasel-js/renderer';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { createScene } from '../../../core/scene/scene';
import { asNodeId, type RectPose, type Scene } from '../../../core/scene/types';
import { createFrameWriter } from '../wire/frameWriter';
import type { AnimationOp, FromWorker, ToWorker, WireAnimation } from '../wire/protocol';
import { registerNodeShape } from '../../shapeTrait/NodeShape';
import { hostSceneRender, type RenderPort } from './serveSceneRender';
import type { WorkerAnimation } from '../animations/workerAnimations';

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
let made = 0;
const stops: (() => void)[] = [];
/** Animator calls as the page sends them: numbered in order, made at time 0. */
const calls = (...ops: AnimationOp[]): WireAnimation[] => ops.map((op) => ({ n: ++made, at: { time: 0 }, op }));

/** A worker host on a port the test speaks for the page, painting through a recorded context. */
function host(animations: Record<string, WorkerAnimation> = {}, shaders?: readonly ShaderProgramHandle[]) {
  const recorder = createGLRecorder();
  const canvas = Object.assign(new EventTarget(), {
    width: 0, height: 0, getContext: () => recorder.gl,
  }) as unknown as OffscreenCanvas;
  let listener: (e: MessageEvent) => void = () => {};
  const out: FromWorker[] = [];
  const port: RenderPort = {
    postMessage: (m) => { out.push(m as FromWorker); },
    addEventListener: (_type, fn) => { listener = fn; },
  };
  const stop = hostSceneRender(port, { animations, ...(shaders ? { shaders } : {}) });
  stops.push(stop);
  const send = (msg: ToWorker) => listener({ data: msg } as MessageEvent);
  send({ type: 'init', canvas, width: 20, height: 20, dpr: 1 });
  const scene = createScene<object, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    initial: [{ id: asNodeId('a'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 5, height: 5 }, data: {} }],
  });
  const writer = createFrameWriter();
  let frames = 0;
  const frame = (extra: Partial<Extract<ToWorker, { type: 'frame' }>> = {}) => send({
    ...writer.write({ scene: scene as unknown as Scene<unknown, string, unknown>, view: VIEW, width: 20, height: 20, dpr: 1 }),
    id: ++frames, at: { time: 0 }, ...extra,
  });
  return { send, frame, out, canvas, stop };
}

afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  vi.restoreAllMocks();
});

function workerLodScene() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const pose = { x: 0, y: 0, width: 20, height: 20 };
  const group = scene.add({ id: asNodeId('chart'), kind: 'group', layer: 'main', pose, data: { chart: true } });
  for (const id of ['left', 'right']) {
    scene.add({ id: asNodeId(id), kind: 'mark', layer: 'main', parent: group, pose, data: { chartMark: true } });
  }
  return scene as unknown as Scene<unknown, string, unknown>;
}

function watchWorkerLodMarks() {
  const painted: string[] = [];
  stops.push(registerNodeShape({
    id: 'test:worker-lod-chart',
    matches: (node) => (node.data as { chart?: boolean } | null)?.chart === true,
    paint: () => [],
    ladder: {
      rungs: [
        { id: 'summary', fromPx: 0, children: 'skip', keeps: (_node, ids, reads) => ids.filter((id) => reads.selected.includes(id)), paint: () => [] },
        { id: 'full', fromPx: 50 },
      ],
    },
  }, { priority: 'high' }));
  stops.push(registerNodeShape({
    id: 'test:worker-lod-mark',
    matches: (node) => (node.data as { chartMark?: boolean } | null)?.chartMark === true,
    paint: (node) => { painted.push(node.id); return []; },
  }, { priority: 'high' }));
  return () => painted.splice(0);
}

describe('hostSceneRender', () => {
  it('paints the selected children a worker rung keeps and clears them with the selection', () => {
    const take = watchWorkerLodMarks();
    const { send } = host();
    const scene = workerLodScene();
    const writer = createFrameWriter();
    let id = 0;
    const paint = (selected: readonly string[]) => {
      send({ ...writer.write({ scene, view: VIEW, width: 20, height: 20, dpr: 1, selected }), id: ++id });
      return take();
    };
    expect(paint(['left'])).toEqual(['left']);
    expect(paint(['right'])).toEqual(['right']);
    expect(paint([])).toEqual([]);
  });

  it('resets hysteresis for a replacement scene and keeps it when the same scene resyncs', () => {
    const take = watchWorkerLodMarks();
    const { send, out } = host();
    const writer = createFrameWriter();
    let id = 0;
    const paint = (scene: Scene<unknown, string, unknown>, z: number) => {
      const view = { ...VIEW, scale: { x: z, y: z } };
      send({ ...writer.write({ scene, view, width: 20, height: 20, dpr: 1 }), id: ++id });
      return take();
    };
    const first = workerLodScene();
    expect(paint(first, 1)).toEqual([]);
    writer.lost();
    expect(paint(first, 3)).toEqual([]);

    const replacement = workerLodScene();
    const epoch = writer.replaceScene();
    expect(paint(replacement, 3)).toEqual(['left', 'right']);
    expect(out.at(-1)).toMatchObject({ type: 'drawn', sceneEpoch: epoch, painted: true });
    writer.lost();
    expect(paint(replacement, 2)).toEqual(['left', 'right']);
  });

  it('posts dirty when a renderer-only paint loader resolves', async () => {
    const { out } = host();
    out.length = 0;
    const id = 'test:worker-late-paint';
    const off = registerPaintDrawKindLoader(id, async () => ({ id, bind: () => null }));
    try {
      expect(getPaintDrawKind(id)).toBeUndefined();
      await vi.waitFor(() => expect(out).toContainEqual({ type: 'dirty' }));
    } finally {
      off();
    }
  });

  it('reports worker paint costs only on frames that request timing', () => {
    const { frame, out, stop } = host();
    try {
      frame({ timed: true });
      expect(out.at(-1)).toMatchObject({
        type: 'drawn', id: 1, painted: true,
        timing: { buildMs: expect.any(Number), dispatchMs: expect.any(Number), drawCalls: expect.any(Number) },
      });
      frame();
      expect(out.at(-1)).toEqual({ type: 'drawn', id: 2, painted: true });
    } finally {
      stop();
    }
  });

  it("paints with the level of detail the page's frame names, and stops when it clears it", () => {
    const render = vi.spyOn(WeaselRenderer.prototype, 'render');
    const { send } = host();
    const scene = createScene<object, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      initial: [
        { id: asNodeId('g'), kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 4, height: 4 }, data: {} },
        { id: asNodeId('a'), kind: 'mark', layer: 'main', parent: asNodeId('g'), pose: { x: 0, y: 0, width: 2, height: 2 }, data: {} },
        { id: asNodeId('b'), kind: 'mark', layer: 'main', parent: asNodeId('g'), pose: { x: 2, y: 2, width: 2, height: 2 }, data: {} },
      ],
    });
    const writer = createFrameWriter();
    let id = 0;
    const paint = (lod?: { collapseBelowPx: number }) => {
      send({
        ...writer.write({ scene: scene as unknown as Scene<unknown, string, unknown>, view: VIEW, width: 20, height: 20, dpr: 1, ...(lod ? { lod } : {}) }),
        id: ++id, at: { time: 0 },
      });
      return render.mock.calls.at(-1)![0];
    };
    const full = paint();
    const collapsed = paint({ collapseBelowPx: 24 });
    expect(collapsed).not.toEqual(full);
    expect(paint()).toEqual(full);
  });

  it('paints a frame whose animator calls name a program nothing registered, and runs the calls after it', () => {
    const render = vi.spyOn(WeaselRenderer.prototype, 'render');
    const played = vi.fn();
    const { frame, out } = host({ glow: () => { played(); } });
    frame({ animations: calls({ op: 'play', id: 1, key: 'nope' }, { op: 'play', id: 2, key: 'glow' }) });
    expect(played).toHaveBeenCalledTimes(1);
    expect(render).toHaveBeenCalledTimes(1);
    expect(out).toContainEqual({ type: 'drawn', id: 1, painted: true, taken: expect.any(Number), lod: { replace: true } });
    expect(out).toContainEqual({ type: 'error', message: expect.stringMatching(/nope/) });
  });

  it('runs animator calls that arrived before the scene loaded once it has', () => {
    const played = vi.fn();
    const { send, frame, out } = host({ glow: () => { played(); } });
    send({ type: 'frame', id: 99, at: { time: 0 }, scene: { removed: ['x'] }, animations: calls({ op: 'play', id: 1, key: 'glow' }) });
    expect(out).toContainEqual({ type: 'drawn', id: 99, lost: true, taken: expect.any(Number) });
    expect(played).not.toHaveBeenCalled();
    frame();
    expect(played).toHaveBeenCalledTimes(1);
  });

  it('reports every animator call in a frame that failed, not only the first', () => {
    const { frame, out } = host();
    frame({ animations: calls({ op: 'play', id: 1, key: 'nope' }, { op: 'play', id: 2, key: 'gone' }) });
    expect(out.filter((m) => m.type === 'error')).toEqual([
      { type: 'error', message: expect.stringMatching(/nope/) },
      { type: 'error', message: expect.stringMatching(/gone/) },
    ]);
  });

  it('answers a snapshot it could not take with nothing', async () => {
    vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('lost')));
    const { send, out, canvas } = host();
    Object.assign(canvas, { width: 20, height: 20 });
    send({ type: 'snapshot', id: 3 });
    await new Promise((r) => setTimeout(r, 0));
    vi.unstubAllGlobals();
    expect(out).toContainEqual({ type: 'snapshot', id: 3, bitmap: null });
  });

  it('says it is ready once it holds the canvas, and answers a ping', () => {
    const { send, out } = host();
    expect(out[0]).toEqual({ type: 'ready' });
    send({ type: 'ping', id: 7 });
    expect(out.at(-1)).toEqual({ type: 'pong', id: 7, painting: true });
  });

  it('reports a canvas it cannot open a context on as fatal, and is never ready', () => {
    const out: FromWorker[] = [];
    let listener: (e: MessageEvent) => void = () => {};
    stops.push(hostSceneRender({ postMessage: (m) => { out.push(m as FromWorker); }, addEventListener: (_t, fn) => { listener = fn; } }));
    const canvas = Object.assign(new EventTarget(), { width: 0, height: 0, getContext: () => null }) as unknown as OffscreenCanvas;
    listener({ data: { type: 'init', canvas, width: 20, height: 20, dpr: 1 } } as MessageEvent);
    expect(out).toEqual([{ type: 'error', message: expect.any(String), fatal: true }]);
  });

  it('answers an id read that threw with no ids', () => {
    vi.spyOn(WeaselRenderer.prototype, 'renderIds').mockImplementation(() => { throw new Error('lost'); });
    const { send, frame, out } = host();
    frame();
    send({ type: 'readIds', id: 4, rect: { x: 0, y: 0, width: 2, height: 2 } });
    expect(out).toContainEqual({ type: 'ids', id: 4, ids: null });
  });

  it('paints without a shader that will not register, as the page does', async () => {
    vi.spyOn(WeaselRenderer.prototype, 'registerProgramAsync').mockRejectedValue(new Error('bad glsl'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const render = vi.spyOn(WeaselRenderer.prototype, 'render');
    const { frame } = host({}, [{ id: 'broken' } as ShaderProgramHandle]);
    frame();
    expect(render).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith(expect.stringContaining('broken'), expect.any(Error)));
  });

  it('asks for one more frame after a paint that threw, as the page loop retries one, and not for a second', () => {
    let throws = 2;
    vi.spyOn(WeaselRenderer.prototype, 'render').mockImplementation(() => {
      if (throws-- > 0) throw new Error('bad node');
    });
    const { frame, out } = host();
    const dirties = () => out.filter((m) => m.type === 'dirty').length;
    frame();
    expect(out).toContainEqual({ type: 'error', message: 'bad node' });
    expect(dirties()).toBe(1);
    frame();
    expect(dirties()).toBe(1);
    frame();
    throws = 1;
    frame();
    expect(dirties()).toBe(2);
  });

  it('redraws for shader replacements used by this host', () => {
    const source = (alpha: number) => ({ glsl: { frag: `#version 300 es
precision highp float;
out vec4 o;
void main() { o = vec4(${alpha.toFixed(1)}); }` } });
    const shader = registerProgram('worker-shader-refresh', source(1));
    const { frame, out, stop } = host({}, [shader]);
    frame();
    out.length = 0;
    registerProgram('worker-shader-unrelated', source(1));
    expect(out).toEqual([]);
    registerProgram(shader.id, source(0), { replace: true });
    expect(out).toEqual([{ type: 'dirty' }]);
    stop();
    out.length = 0;
    registerProgram(shader.id, source(1), { replace: true });
    expect(out).toEqual([]);
  });

  it('asks for a frame when a node shape registers in the worker after it started painting', () => {
    const { frame, out } = host();
    frame();
    const before = out.filter((m) => m.type === 'dirty').length;
    const off = registerNodeShape({ id: 'test:late', matches: () => false, paint: () => [] });
    off();
    expect(out.filter((m) => m.type === 'dirty').length).toBe(before + 2);
  });

  it('answers a frame whose scene delta threw as lost, still takes the rest of it, and asks for one retry', () => {
    const resize = vi.spyOn(WeaselRenderer.prototype, 'resize');
    const played = vi.fn();
    const { send, frame, out } = host({ glow: () => { played(); } });
    frame();
    const bad = (id: number) => send({
      type: 'frame', id, at: { time: 0 },
      scene: { nodes: [{ id: 'b', kind: 'mark', layer: 'nowhere', pose: {}, data: {} } as never], order: ['a', 'b'] },
      view: VIEW, size: { width: 30, height: 30, dpr: 1 }, animations: calls({ op: 'play', id, key: 'glow' }),
    });
    bad(2);
    expect(out).toContainEqual(expect.objectContaining({ type: 'drawn', id: 2, lost: true, taken: expect.any(Number) }));
    expect(out.filter((m) => m.type === 'error')).toHaveLength(1);
    expect(resize).toHaveBeenCalledWith({ width: 30, height: 30, dpr: 1 });
    // The play waits for the scene it was asked on.
    expect(played).not.toHaveBeenCalled();
    expect(out.filter((m) => m.type === 'dirty')).toHaveLength(1);
    bad(3);
    expect(out.filter((m) => m.type === 'dirty')).toHaveLength(1);
    expect(played).not.toHaveBeenCalled();
    frame();
    expect(played).toHaveBeenCalledTimes(2);
  });

  it('holds a play on a refused scene, but runs the steering queued ahead of it at once', () => {
    const seen: string[] = [];
    const { send, frame } = host({
      spin: ({ animator, scene }) => {
        seen.push(scene.get(asNodeId('a')) ? 'a' : 'none');
        return animator.tween({ from: 0, to: 1, ms: 1000, onTick: () => {}, onCancel: () => seen.push('canceled') });
      },
    });
    frame({ animations: calls({ op: 'play', id: 1, key: 'spin' }) });
    send({
      type: 'frame', id: 50, at: { time: 0 },
      scene: { nodes: [{ id: 'b', kind: 'mark', layer: 'nowhere', pose: {}, data: {} } as never], order: ['a', 'b'] },
      animations: calls({ op: 'cancel', id: 1 }, { op: 'play', id: 2, key: 'spin' }),
    });
    expect(seen).toEqual(['a', 'canceled']);
    frame();
    expect(seen).toEqual(['a', 'canceled', 'a']);
  });

  it('stops hearing the realm and lets go of its renderer once stopped', () => {
    const dispose = vi.spyOn(WeaselRenderer.prototype, 'dispose');
    const { frame, out, stop } = host();
    frame();
    stop();
    expect(dispose).toHaveBeenCalledTimes(1);
    const before = out.length;
    const off = registerNodeShape({ id: 'test:after-stop', matches: () => false, paint: () => [] });
    off();
    expect(out).toHaveLength(before);
  });

  it('ignores what a port with no removeEventListener delivers after the stop, and says nothing', async () => {
    const bitmapClosed = vi.fn();
    vi.stubGlobal('createImageBitmap', () => Promise.resolve({ close: bitmapClosed } as unknown as ImageBitmap));
    const { send, frame, out, canvas, stop } = host();
    Object.assign(canvas, { width: 20, height: 20 });
    frame();
    send({ type: 'snapshot', id: 5 });
    stop();
    const before = out.length;
    send({ type: 'init', canvas, width: 20, height: 20, dpr: 1 });
    send({ type: 'ping', id: 1 });
    await new Promise((r) => setTimeout(r, 0));
    vi.unstubAllGlobals();
    expect(out).toHaveLength(before);
    // The snapshot that landed after the stop answers nobody, and is closed.
    expect(bitmapClosed).toHaveBeenCalledTimes(1);
  });

  it.each([false, true])('routes late image replies across a host restart (%s)', async (oldFirst) => {
    const events = new EventTarget();
    const out: FromWorker[] = [];
    const port: RenderPort = {
      addEventListener: (type, listener) => events.addEventListener(type, listener as EventListener),
      removeEventListener: (type, listener) => events.removeEventListener(type, listener as EventListener),
      postMessage: (msg) => { out.push(msg as FromWorker); },
    };
    const take = () => {
      const request = out.pop();
      if (request?.type !== 'image') throw new Error('expected image request');
      const bitmap = { close: vi.fn() } as unknown as ImageBitmap;
      return { bitmap, reply: () => events.dispatchEvent(new MessageEvent('message', {
        data: { type: 'image', id: request.id, src: request.src, bitmap },
      })) };
    };
    const stopOld = hostSceneRender(port);
    stops.push(stopOld);
    const old = imageLoader()('old-host.svg').catch(() => null);
    const stale = take();
    stopOld();
    const stopNew = hostSceneRender(port);
    stops.push(stopNew);
    const current = imageLoader()('new-host.svg');
    const fresh = take();
    if (oldFirst) stale.reply();
    fresh.reply();
    if (!oldFirst) stale.reply();
    expect(await old).toBeNull();
    expect(await current).toBe(fresh.bitmap);
    expect(stale.bitmap.close).toHaveBeenCalledTimes(1);
    expect(fresh.bitmap.close).not.toHaveBeenCalled();
  });

  it('starts a port that needs starting once it listens', async () => {
    const start = vi.fn();
    hostSceneRender({ postMessage: () => {}, addEventListener: () => {}, start })();
    expect(start).toHaveBeenCalledTimes(1);
    const channel = new MessageChannel();
    const stop = hostSceneRender(channel.port1 as unknown as RenderPort);
    const pong = new Promise<unknown>((resolve) => { channel.port2.onmessage = (e) => resolve(e.data); });
    channel.port2.postMessage({ type: 'ping', id: 9 });
    expect(await pong).toEqual({ type: 'pong', id: 9, painting: false });
    stop();
    channel.port1.close();
    channel.port2.close();
  });

  it('cancels what its animations run once stopped, and asks for no frame after', () => {
    const canceled = vi.fn();
    const { frame, out, stop } = host({
      spin: ({ animator }) => animator.tween({ from: 0, to: 1, ms: 1000, onTick: () => {}, onCancel: canceled }),
    });
    frame({ animations: calls({ op: 'play', id: 1, key: 'spin' }) });
    const before = out.length;
    stop();
    expect(canceled).toHaveBeenCalledTimes(1);
    expect(out).toHaveLength(before);
  });

  it('has no snapshot before a frame paints, nor once a resize emptied the canvas and the paint after failed', async () => {
    const created = vi.fn(async () => ({ close() {} }) as unknown as ImageBitmap);
    vi.stubGlobal('createImageBitmap', created);
    const { send, frame, out, canvas } = host();
    Object.assign(canvas, { width: 20, height: 20 });
    send({ type: 'snapshot', id: 1 });
    frame();
    send({ type: 'snapshot', id: 2 });
    vi.spyOn(WeaselRenderer.prototype, 'render').mockImplementation(() => { throw new Error('bad node'); });
    frame({ size: { width: 30, height: 30, dpr: 1 } });
    send({ type: 'snapshot', id: 3 });
    await new Promise((r) => setTimeout(r, 0));
    vi.unstubAllGlobals();
    expect(out).toContainEqual({ type: 'snapshot', id: 1, bitmap: null });
    expect(out).toContainEqual({ type: 'snapshot', id: 2, bitmap: expect.anything() });
    expect(out).toContainEqual({ type: 'snapshot', id: 3, bitmap: null });
  });

  it('samples nothing once a frame took inputs and did not paint, but still reads an untiled frame\'s ids', () => {
    const renderIds = vi.spyOn(WeaselRenderer.prototype, 'renderIds').mockImplementation(() => null as never);
    const { send, frame, out } = host();
    frame();
    const lost = vi.spyOn(WeaselRenderer.prototype, 'isContextLost').mockReturnValue(true);
    frame({ alpha: [['a', 0.5]] });
    lost.mockReturnValue(false);
    send({ type: 'sample', id: 4, point: { x: 1, y: 1 } });
    expect(out).toContainEqual({ type: 'color', id: 4, rgba: null });
    send({ type: 'readIds', id: 5, rect: { x: 0, y: 0, width: 2, height: 2 } });
    expect(renderIds).toHaveBeenCalledTimes(1);
    expect(renderIds.mock.calls[0]?.[2]).toMatchObject({ drawnPrograms: true });
  });

  it('samples at its own pixel ratio, and a ghosted node where the scene holds it', () => {
    const seen: { dpr: number | undefined; x: number }[] = [];
    const drawOne = ((node: { id: string }, pose: { x: number }) => {
      if (node.id === 'a') seen.push({ dpr: (globalThis as { devicePixelRatio?: number }).devicePixelRatio, x: pose.x });
      return [];
    }) as never;
    const recorder = createGLRecorder();
    const canvas = Object.assign(new EventTarget(), { width: 0, height: 0, getContext: () => recorder.gl }) as unknown as OffscreenCanvas;
    let listener: (e: MessageEvent) => void = () => {};
    const out: FromWorker[] = [];
    stops.push(hostSceneRender({ postMessage: (m) => { out.push(m as FromWorker); }, addEventListener: (_t, fn) => { listener = fn; } }, { drawOne }));
    const send = (msg: ToWorker) => listener({ data: msg } as MessageEvent);
    send({ type: 'init', canvas, width: 20, height: 20, dpr: 2 });
    const scene = createScene<object, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      initial: [{ id: asNodeId('a'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 5, height: 5 }, data: {} }],
    });
    const writer = createFrameWriter();
    scene.overrides.subscribe(() => writer.overridesChanged());
    scene.overrides.set(asNodeId('a'), { pose: { x: 9, y: 0, width: 5, height: 5 } });
    send({ ...writer.write({ scene: scene as unknown as Scene<unknown, string, unknown>, view: VIEW, width: 20, height: 20, dpr: 2 }), id: 1, at: { time: 0 } });
    expect(seen.at(-1)).toEqual({ dpr: 2, x: 9 });
    // Another host in the worker painted at another density since.
    (globalThis as { devicePixelRatio?: number }).devicePixelRatio = 3;
    seen.length = 0;
    send({ type: 'sample', id: 3, point: { x: 1, y: 1 } });
    expect(seen[0]).toEqual({ dpr: 2, x: 9 });
    (globalThis as { devicePixelRatio?: number }).devicePixelRatio = 2;
    // A frame that hides the node for the page to ghost: a sample reads it where the scene holds it.
    send({ ...writer.write({ scene: scene as unknown as Scene<unknown, string, unknown>, view: VIEW, width: 20, height: 20, dpr: 2, ghosts: [['a', 1]] }), id: 2, at: { time: 0 } });
    (globalThis as { devicePixelRatio?: number }).devicePixelRatio = 3;
    seen.length = 0;
    send({ type: 'sample', id: 4, point: { x: 1, y: 1 } });
    expect(seen[0]).toEqual({ dpr: 2, x: 0 });
  });

  it('keeps the alphas of the scene it shows when a reset to another is refused', () => {
    const render = vi.spyOn(WeaselRenderer.prototype, 'render');
    const { send, frame } = host();
    frame();
    const plain = render.mock.calls.at(-1)![0];
    frame({ alpha: [['a', 0.5]] });
    const dimmed = render.mock.calls.at(-1)![0];
    expect(dimmed).not.toEqual(plain);
    // A nested pose the worker's composition reads as NaN: the load refuses it and keeps the scene it had.
    const refused = {
      version: 2, systemLayers: [{ id: 'main' }],
      nodes: [
        { id: 'g', kind: 'group', layer: 'main', parent: null, children: ['c'], pose: { x: 0, y: 0, width: 50, height: 50 }, data: {} },
        { id: 'c', kind: 'mark', layer: 'main', parent: 'g', pose: { cx: 5, cy: 5, width: 2, height: 2 }, data: {} },
      ],
    };
    send({ type: 'frame', id: 40, at: { time: 0 }, scene: { reset: refused as never }, alpha: [['a', 1]] });
    expect(render.mock.calls.at(-1)![0]).toEqual(dimmed);
  });

  it('reads nothing of a canvas a resize emptied, a lost context holds, or a restored one shows before its repaint', async () => {
    vi.stubGlobal('createImageBitmap', async () => ({ close() {} }) as unknown as ImageBitmap);
    const renderIds = vi.spyOn(WeaselRenderer.prototype, 'renderIds').mockImplementation(() => ({ data: new Uint32Array(1) }) as never);
    const { send, frame, out, canvas } = host();
    Object.assign(canvas, { width: 20, height: 20 });
    let asked = 100;
    /** Each read of the canvas, answered: whether it found the frame. */
    const reads = async () => {
      const ids = ++asked, color = ++asked, shot = ++asked;
      send({ type: 'readIds', id: ids, rect: { x: 0, y: 0, width: 2, height: 2 } });
      send({ type: 'sample', id: color, point: { x: 1, y: 1 } });
      send({ type: 'snapshot', id: shot });
      await new Promise((r) => setTimeout(r, 0));
      const answer = (id: number) => out.find((m) => 'id' in m && m.id === id && m.type !== 'drawn');
      return {
        ids: (answer(ids) as { ids: unknown }).ids !== null,
        color: (answer(color) as { rgba: unknown }).rgba !== null,
        snapshot: (answer(shot) as { bitmap: unknown }).bitmap !== null,
      };
    };
    const none = { ids: false, color: false, snapshot: false };
    frame();
    expect((await reads()).ids).toBe(true);
    const render = vi.spyOn(WeaselRenderer.prototype, 'render').mockImplementationOnce(() => { throw new Error('bad node'); });
    frame({ size: { width: 30, height: 30, dpr: 1 } });
    renderIds.mockClear();
    expect(await reads()).toEqual(none);
    expect(renderIds).not.toHaveBeenCalled();
    render.mockRestore();
    frame();
    expect((await reads()).ids).toBe(true);
    vi.spyOn(WeaselRenderer.prototype, 'render').mockImplementationOnce(() => { throw new Error('bad draw'); });
    frame();
    expect(await reads()).toEqual(none);
    frame();
    expect((await reads()).ids).toBe(true);
    const lost = vi.spyOn(WeaselRenderer.prototype, 'isContextLost').mockReturnValue(true);
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(await reads()).toEqual(none);
    lost.mockReturnValue(false);
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(await reads()).toEqual(none);
    frame();
    expect((await reads()).ids).toBe(true);
    vi.unstubAllGlobals();
  });

  it('runs an animator call the page sends again once, and says which it took in, held ones among them', () => {
    const played = vi.fn();
    const { send, frame, out } = host({ glow: () => { played(); } });
    const glow = calls({ op: 'play', id: 1, key: 'glow' });
    frame({ animations: glow });
    // Its answer was lost: the page sends it again with the next frame.
    frame({ animations: glow });
    expect(played).toHaveBeenCalledTimes(1);
    expect(out.filter((m) => m.type === 'drawn').map((m) => (m as { taken?: number }).taken)).toEqual([glow[0]!.n, glow[0]!.n]);
    // Held for a refused scene, a play still counts as taken in, and runs once the scene lands.
    const held = calls({ op: 'play', id: 2, key: 'glow' });
    send({
      type: 'frame', id: 60, at: { time: 0 }, animations: held,
      scene: { nodes: [{ id: 'b', kind: 'mark', layer: 'nowhere', pose: {}, data: {} } as never], order: ['a', 'b'] },
    });
    expect(played).toHaveBeenCalledTimes(1);
    expect(out.at(-1)).toMatchObject({ type: 'drawn', id: 60, lost: true, taken: held[0]!.n });
    frame({ animations: [...held, ...calls({ op: 'cancel', id: 2 })] });
    expect(played).toHaveBeenCalledTimes(2);
  });

  it('says which frames painted', () => {
    const { send, frame, out } = host();
    send({ type: 'frame', id: 70, at: { time: 0 } });
    expect(out.at(-1)).toEqual({ type: 'drawn', id: 70 });
    vi.spyOn(WeaselRenderer.prototype, 'render').mockImplementationOnce(() => { throw new Error('bad node'); });
    frame();
    expect(out.filter((m) => m.type === 'drawn').at(-1)).not.toHaveProperty('painted');
    frame();
    expect(out.filter((m) => m.type === 'drawn').at(-1)).toMatchObject({ painted: true });
  });

  it('closes an outstanding image reply after stop with or without listener removal', async () => {
    for (const removable of [true, false]) {
      const listeners: ((e: MessageEvent) => void)[] = [];
      const requests: FromWorker[] = [];
      const port: RenderPort = {
        postMessage: (msg) => { requests.push(msg as FromWorker); },
        addEventListener: (type, fn) => { if (type === 'message') listeners.push(fn); },
        ...(removable ? { removeEventListener: (type, fn) => { if (type === 'message') listeners.splice(listeners.indexOf(fn), 1); } } : {}),
      };
      const stop = hostSceneRender(port);
      stops.push(stop);
      const pending = imageLoader()('late.svg').catch(() => null);
      const request = requests[0];
      if (request?.type !== 'image') throw new Error('expected image request');
      stop();
      const bitmap = { close: vi.fn() } as unknown as ImageBitmap;
      for (const fn of [...listeners]) fn({ data: { ...request, bitmap } } as MessageEvent);
      expect(bitmap.close).toHaveBeenCalledTimes(1);
      expect(await pending).toBeNull();
      expect(listeners).toHaveLength(removable ? 0 : 1);
    }
  });

  it('stops when the page closes its port', async () => {
    const channel = new MessageChannel();
    const removed: string[] = [];
    const stop = hostSceneRender({
      postMessage: (m) => channel.port1.postMessage(m),
      addEventListener: (type, fn) => channel.port1.addEventListener(type, fn as never),
      removeEventListener: (type, fn) => { removed.push(type); channel.port1.removeEventListener(type, fn as never); },
      start: () => channel.port1.start(),
    });
    channel.port2.close();
    await vi.waitFor(() => expect(removed).toEqual(['close', 'message']));
    stop();
    expect(removed).toEqual(['close', 'message']);
    channel.port1.close();
  });
});
