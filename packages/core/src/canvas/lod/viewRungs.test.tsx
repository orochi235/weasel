/**
 * Every view of a scene keeps the rung each of its nodes showed: a detached one, and one a render worker paints, which
 * also tells the page which nodes it collapsed.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { WeaselRenderer } from '@weasel-js/renderer';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { createScene } from 'core/scene/scene';
import { asNodeId, type RectPose } from 'core/scene/types';
import { createFrameWriter } from '../renderWorker/wire/frameWriter';
import type { FromWorker, ToWorker } from '../renderWorker/wire/protocol';
import { hostSceneRender, type RenderPort } from '../renderWorker/worker/serveSceneRender';
import { startSceneRenderWorker } from '../renderWorker/page/startSceneRenderWorker';
import { fakeCanvas, fakeWorker } from '../renderWorker/testing/fakeWorker';
import { SceneViewCanvas } from '../sceneView/SceneViewCanvas';
import { createLodSkips, createLodSkipsDiff, createLodSkipsJoiner, joinLodSkips } from './lodSkips';
import { createLodState } from './lodState';
import type { LodOptions } from './lodWalk';
import { rungsNow } from './rungsNow';

const view = (scale: number, x = 0) => ({ x, y: 0, scale: { x: scale, y: scale } });
const LOD = { collapseBelowPx: 24 };

/** A group 10 units wide, so 10 px at scale 1, holding one mark; and one that only draws from 40 px up. */
function sceneOf() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const pose = { x: 0, y: 0, width: 10, height: 10 };
  scene.add({ id: asNodeId('g'), kind: 'group', layer: 'main', pose, data: {} });
  scene.add({ id: asNodeId('m'), kind: 'mark', layer: 'main', parent: asNodeId('g'), pose, data: {} });
  scene.add({ id: asNodeId('n'), kind: 'mark', layer: 'main', pose, data: {}, lod: [{ as: 'none', fromPx: 0 }, { as: 'full', fromPx: 40 }] });
  return scene;
}

const frame = () => act(() => new Promise<void>((r) => requestAnimationFrame(() => r())));

beforeEach(() => {
  const rec = createGLRecorder();
  HTMLCanvasElement.prototype.getContext = (function (this: HTMLCanvasElement, kind: string) {
    if (kind !== 'webgl2') return null;
    return new Proxy(rec.gl, { get: (gl, prop) => (prop === 'canvas' ? this : Reflect.get(gl, prop)) });
  }) as HTMLCanvasElement['getContext'];
});
afterEach(() => { vi.restoreAllMocks(); });

describe('<SceneViewCanvas> level of detail', () => {
  it('holds each node’s rung through a zoom parked on a threshold, and records it for a pick', async () => {
    const lodState = createLodState();
    const scene = sceneOf();
    const at = (scale: number) => <SceneViewCanvas scene={scene} view={view(scale)} width={100} height={100} dpr={1} lod={LOD} lodState={lodState} />;
    const shown = render(at(4));
    const rungs = [lodState.rungOf('g')];
    // 10 units at 2.4 ± 10% straddles 24 px.
    for (const scale of [2.64, 2.16, 2.64, 2.16]) {
      shown.rerender(at(scale));
      await frame();
      rungs.push(lodState.rungOf('g'));
    }
    expect(new Set(rungs)).toEqual(new Set(['full']));
    shown.rerender(at(1));
    await frame();
    expect([lodState.rungOf('g'), lodState.collapsedAbove([{ id: 'g' }]), lodState.rungOf('n')]).toEqual(['box', 'g', 'none']);
  });

  it('fades a change of rung over frames, then stops drawing', async () => {
    let drawn = 0;
    vi.spyOn(WeaselRenderer.prototype, 'render').mockImplementation(() => { drawn++; });
    const lodState = createLodState();
    const scene = sceneOf();
    const at = (scale: number) => <SceneViewCanvas scene={scene} view={view(scale)} width={100} height={100} dpr={1} lod={{ ...LOD, fadeMs: 60 }} lodState={lodState} />;
    const shown = render(at(8));
    await frame();
    shown.rerender(at(1));
    await frame();
    expect(lodState.fading!()).toBe(true);
    for (let i = 0; i < 60 && lodState.fading!(); i++) await frame();
    expect(lodState.fading!()).toBe(false);
    await frame();
    const settled = drawn;
    await frame();
    await frame();
    expect(drawn).toBe(settled);
  });

  it('keeps two views of a scene apart', () => {
    const [a, b] = [createLodState(), createLodState()];
    const scene = sceneOf();
    render(<>
      <SceneViewCanvas scene={scene} view={view(1)} width={100} height={100} dpr={1} lod={LOD} lodState={a} />
      <SceneViewCanvas scene={scene} view={view(8)} width={100} height={100} dpr={1} lod={LOD} lodState={b} />
    </>);
    expect([a.rungOf('g'), b.rungOf('g')]).toEqual(['box', 'full']);
  });

  it('sends a worker its level of detail', async () => {
    const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
    proto.transferControlToOffscreen = () => ({});
    const w = fakeWorker();
    Object.assign(w.worker, { removeEventListener() {} });
    render(<SceneViewCanvas scene={sceneOf()} view={view(1)} width={100} height={100} dpr={1} lod={LOD} worker={() => w.worker} />);
    await frame();
    expect(w.posted.find((m) => m.type === 'frame')).toMatchObject({ lod: LOD });
  });
});

/** Whether the worker asked for another frame while it answered the last. */
let dirtied = false;

/** A worker host painting `sceneOf()`, with what it answered to each frame. */
function hosted(lod: LodOptions = LOD, reduced = false) {
  vi.spyOn(WeaselRenderer.prototype, 'render').mockImplementation(() => {});
  const canvas = Object.assign(new EventTarget(), { width: 0, height: 0, getContext: () => createGLRecorder().gl }) as unknown as OffscreenCanvas;
  let listener: (e: MessageEvent) => void = () => {};
  const out: FromWorker[] = [];
  const port: RenderPort = { postMessage: (m) => { out.push(m as FromWorker); }, addEventListener: (_t, fn) => { listener = fn; } };
  hostSceneRender(port);
  const send = (msg: ToWorker) => listener({ data: msg } as MessageEvent);
  send({ type: 'init', canvas, width: 100, height: 100, dpr: 1 });
  const scene = sceneOf();
  const writer = createFrameWriter();
  let id = 0;
  return (scale: number, x = 0) => {
    const from = out.length;
    send({
      ...writer.write({ scene: scene as never, view: view(scale, x), width: 100, height: 100, dpr: 1, cull: true, lod }),
      id: ++id, at: { time: 0 }, ...(reduced ? { reducedMotion: true } : {}),
    });
    dirtied = out.slice(from).some((m) => m.type === 'dirty');
    return out.filter((m) => m.type === 'drawn').at(-1) as Extract<FromWorker, { type: 'drawn' }>;
  };
}

describe('a render worker’s level of detail', () => {
  it('posts the nodes whose rung enters or leaves one other than full, the first frame whole, and nothing while they hold', () => {
    const frame = hosted();
    expect(frame(1).lod).toEqual({ replace: true, enter: [['g', 'box', true], ['n', 'none', true]] });
    expect(frame(1).lod).toBeUndefined();
    // 2.64 × 10 is past 24 but inside the dead band above it: the worker holds the box.
    expect(frame(2.64).lod).toBeUndefined();
    expect(frame(8).lod).toEqual({ leave: ['g', 'n'] });
    expect(frame(2.16).lod).toEqual({ enter: [['n', 'none', true]] });
  });

  it('publishes no rung from a frame that failed to paint, and the change with the next that paints', () => {
    const frame = hosted();
    expect(frame(8).lod).toEqual({ replace: true });
    vi.mocked(WeaselRenderer.prototype.render).mockImplementationOnce(() => { throw new Error('bad node'); });
    expect(frame(1).lod).toBeUndefined();
    expect(frame(1).lod).toEqual({ enter: [['g', 'box', true], ['n', 'none', true]] });
  });

  it('asks the page for frames while a change of rung fades, and for none after', () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(0);
    const frame = hosted({ ...LOD, fadeMs: 100 });
    const at = (ms: number, scale: number) => { now.mockReturnValue(ms); frame(scale); return dirtied; };
    expect([at(0, 8), at(10, 1), at(60, 1), at(110, 1), at(120, 1)]).toEqual([false, true, true, false, false]);
    now.mockRestore();
  });

  it('reaches the page with the frame it belongs to', () => {
    const w = fakeWorker();
    const client = startSceneRenderWorker(w.worker, fakeCanvas(), { scene: sceneOf(), view: view(1), width: 10, height: 10, dpr: 1 });
    expect(client.lodSkips?.()).toBeNull();
    client.sync();
    w.answer({ type: 'drawn', id: 1, painted: true, lod: { enter: [['g', 'box', true]] } });
    expect(client.lodSkips?.()?.rungOf('g')).toBe('box');
    w.answer({ type: 'drawn', id: 2, painted: true, lod: { leave: ['g'] } });
    expect(client.lodSkips?.()?.rungOf('g')).toBeUndefined();
  });

  it('has no record until a frame paints, even one that drew every node in full', () => {
    const w = fakeWorker();
    const client = startSceneRenderWorker(w.worker, fakeCanvas(), { scene: sceneOf(), view: view(1), width: 10, height: 10, dpr: 1 });
    client.sync();
    w.answer({ type: 'drawn', id: 1 });
    expect(client.lodSkips?.()).toBeNull();
    client.sync();
    w.answer({ type: 'drawn', id: 2, painted: true });
    expect(client.lodSkips?.()?.rungOf('g')).toBeUndefined();
    expect(client.lodSkips?.()).not.toBeNull();
  });

  it('decides what the page picks, over the rung a size reaches', () => {
    const drew = createLodSkips();
    // At 26 px the size alone says full, at 16 px box; the worker holds the other in each dead band.
    const at = (scale: number) => rungsNow(sceneOf(), { view: view(scale), dpr: 1, options: LOD, drew });
    expect([at(1.8).rungOf('g'), at(1.8).skips('g')]).toEqual(['full', false]);
    drew.apply({ enter: [['g', 'box', true]] });
    expect([at(2.6).rungOf('g'), at(2.6).collapsedAbove([{ id: 'g' }])]).toEqual(['box', 'g']);
  });

  it("takes the worker's rung for a node however it is drawn, but not through a layer now hidden", () => {
    const drew = createLodSkips();
    const scene = sceneOf();
    drew.apply({ enter: [['g', 'title', false]] });
    const at = () => rungsNow(scene, { view: view(1), dpr: 1, options: LOD, drew });
    expect([at().rungOf('g'), at().skips('g')]).toEqual(['title', false]);
    // Not named: full, whatever the size alone would say.
    expect([at().rungOf('n'), at().skips('n')]).toEqual(['full', false]);
    drew.apply({ enter: [['g', 'box', true]] });
    expect(at().collapsedAbove([{ id: 'g' }])).toBe('g');
    expect(rungsNow(scene, { view: view(1), dpr: 1, options: LOD, drew, layerIsPainted: () => false }).collapsedAbove([{ id: 'g' }])).toBeNull();
  });
});

describe('the collapsed nodes a worker reports', () => {
  it('are the record’s, frame after frame', () => {
    const state = createLodState();
    const diff = createLodSkipsDiff();
    const page = createLodSkips();
    const frames: Record<string, string>[] = [{ a: 'box', b: 'none', c: 'full' }, { a: 'none', b: 'none', c: 'box' }, { c: 'box' }, {}, { a: 'box' }];
    for (const picks of frames) {
      const rec = state.begin('scene');
      for (const [id, rung] of Object.entries(picks)) rec.record(id, { rung, skip: rung !== 'full' });
      rec.end();
      page.apply(diff.next(state));
      for (const id of ['a', 'b', 'c']) expect(page.rungOf(id)).toBe(picks[id] === 'full' ? undefined : picks[id]);
    }
  });

  it('come whole after a lost reply, replacing what the page held', () => {
    const state = createLodState();
    const diff = createLodSkipsDiff();
    const page = createLodSkips();
    const draw = (picks: Record<string, string>) => {
      const rec = state.begin('scene');
      for (const [id, rung] of Object.entries(picks)) rec.record(id, { rung, skip: rung !== 'full' });
      rec.end();
    };
    draw({ a: 'box' });
    page.apply(diff.next(state));
    draw({ b: 'box' });
    // This reply is lost: the page never hears that a left and b entered.
    diff.next(state);
    page.apply(diff.next(state, true));
    expect([page.rungOf('a'), page.rungOf('b')]).toEqual([undefined, 'box']);
  });

  it('are known only once every worker of a canvas has drawn', () => {
    const one = createLodSkips();
    one.apply({ enter: [['a', 'box', true]] });
    const two = createLodSkips();
    two.apply({ enter: [['b', 'none', true]] });
    expect(joinLodSkips([one, null])).toBeNull();
    expect(joinLodSkips([])).toBeNull();
    const both = joinLodSkips([one, two])!;
    expect(['a', 'b', 'c'].map((id) => both.rungOf(id))).toEqual(['box', 'none', undefined]);
  });
});

it('invalidates a joined generation when workers are added, moved, or removed', () => {
  const join = createLodSkipsJoiner();
  const one = createLodSkips();
  const two = createLodSkips();
  one.apply({ enter: [['g', 'box', true]] });
  two.apply({ enter: [['g', 'none', true]] });
  const alone = join([two])!;
  const both = join([one, two])!;
  const bothGeneration = both.generation();
  expect(both.rungOf('g')).toBe('box');
  expect(bothGeneration).not.toBe(alone.generation());
  expect(join([one, two])?.generation()).toBe(bothGeneration);
  const reversed = join([two, one])!;
  expect(reversed.generation()).not.toBe(bothGeneration);
  expect(reversed.rungOf('g')).toBe('none');
  expect(join([two])?.generation()).not.toBe(reversed.generation());
});
