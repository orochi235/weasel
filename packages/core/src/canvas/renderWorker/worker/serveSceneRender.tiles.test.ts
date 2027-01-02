/** A render worker's tiled scene layers: what it bakes a frame, what it asks of the page, and what shows how soon. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WeaselRenderer, type DrawCommand } from '@weasel-js/renderer';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { createScene } from '../../../core/scene/scene';
import { asNodeId as id, type RectPose, type Scene } from '../../../core/scene/types';
import { quadsIn } from '../../sceneView/tiledView.fixture';
import { createFrameWriter } from '../wire/frameWriter';
import type { FromWorker, ToWorker } from '../wire/protocol';
import { hostSceneRender, type RenderPort } from './serveSceneRender';
import type { SceneRenderInputs } from '../page/startSceneRenderWorker';

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const SIZE = { width: 300, height: 200, dpr: 1 };
const TILES = { main: { tilePx: 64, fadeMs: 0 } };
const solid = (color: string) => ({ fill: { paint: { kind: 'solid' as const, color } } });

let drawn: DrawCommand[][] = [];
beforeEach(() => {
  drawn = [];
  vi.spyOn(WeaselRenderer.prototype, 'render').mockImplementation((cmds) => { drawn.push(cmds as DrawCommand[]); });
});
afterEach(() => { vi.restoreAllMocks(); });

type Data = ReturnType<typeof solid>;
const last = () => JSON.stringify(drawn.at(-1));
const live = () => last().includes('"kind":"path"');

/** A worker host and the page's half of its frames. */
function rig() {
  const recorder = createGLRecorder();
  const canvas = Object.assign(new EventTarget(), { width: 0, height: 0, getContext: () => recorder.gl }) as unknown as OffscreenCanvas;
  let listener: (e: MessageEvent) => void = () => {};
  const out: FromWorker[] = [];
  const port: RenderPort = { postMessage: (m) => { out.push(m as FromWorker); }, addEventListener: (_t, fn) => { listener = fn; } };
  const stop = hostSceneRender(port);
  const send = (data: ToWorker) => listener({ data } as MessageEvent);
  send({ type: 'init', canvas, ...SIZE });
  const scene = createScene<Data, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    initial: [{ id: id('a'), kind: 'mark', layer: 'main', pose: { x: 10, y: 10, width: 30, height: 30 }, data: solid('#ff0000') }],
  });
  const writer = createFrameWriter();
  scene.overrides.subscribe(() => writer.overridesChanged());
  const sent: ToWorker[] = [];
  let frames = 0;
  const frame = (more: Partial<SceneRenderInputs<unknown, string, unknown>> = { tiles: TILES }): FromWorker[] => {
    const from = out.length;
    const msg: ToWorker = {
      ...writer.write({ scene: scene as unknown as Scene<unknown, string, unknown>, view: VIEW, ...SIZE, ...more }), id: ++frames, at: { time: 0 },
    };
    sent.push(msg);
    send(msg);
    return out.slice(from);
  };
  /** Frames as the page would send them: one for each `dirty`. Answers how many. */
  const settle = (more?: Parameters<typeof frame>[0]): number => {
    for (let n = 1; n < 100; n++) if (!frame(more).some((m) => m.type === 'dirty')) return n;
    throw new Error('the worker never stopped asking');
  };
  return { scene, frame, settle, sent, send, out, stop };
}

describe('tiled scene layers in a render worker', () => {
  it('bakes a few tiles a frame, asking the page for the next, and stops once they are all in', () => {
    const w = rig();
    expect(w.frame({ tiles: TILES, tileBudget: { tiles: 2, ms: 1000 } })).toEqual([{ type: 'dirty' }, { type: 'drawn', id: 1, painted: true, lod: { replace: true } }]);
    expect(w.settle({ tiles: TILES, tileBudget: { tiles: 2, ms: 1000 } })).toBeGreaterThan(5);
    expect(quadsIn(drawn.at(-1)!)).toBeGreaterThan(0);
    expect(live()).toBe(false);
  });

  it('bakes its tiles again when the collapse size changes, and not for the same lod sent again', () => {
    const w = rig();
    const at = (collapseBelowPx: number) => ({ tiles: TILES, tileBudget: { tiles: 2, ms: 1000 }, lod: { collapseBelowPx } });
    w.settle(at(4));
    expect(w.settle(at(4))).toBe(1);
    expect(w.settle(at(400))).toBeGreaterThan(1);
  });

  it('is told of its tiles once, and tells the page nothing of them', () => {
    const w = rig();
    w.settle();
    const told = w.sent.filter((m) => 'tiles' in m);
    expect(told).toHaveLength(1);
    expect(told[0]).toMatchObject({ tiles: TILES });
    expect(new Set(w.out.map((m) => m.type))).toEqual(new Set(['ready', 'dirty', 'drawn']));
    expect(JSON.stringify(w.sent.at(-1)).length).toBeLessThan(100);
  });

  it('shows an edit, a pose override and a new alpha on the frame that carries each', () => {
    const w = rig();
    w.settle();
    w.scene.setPose(id('a'), { x: 12, y: 10, width: 30, height: 30 });
    w.frame();
    expect(live()).toBe(true);
    w.settle();
    expect(live()).toBe(false);
    w.scene.overrides.set(id('a'), { pose: { x: 14, y: 10, width: 30, height: 30 } });
    w.frame();
    expect(live()).toBe(true);
    w.settle();
    expect(live()).toBe(false);
    w.frame({ tiles: TILES, alphaFor: () => 0.5 });
    expect(last()).toContain('"alpha":0.5');
  });

  it('shows a node a gesture would add while it is proposed', () => {
    const w = rig();
    w.settle();
    const hold = w.scene.overrides.hold();
    hold.show([], [{ id: 'new', kind: 'mark', layer: 'main', pose: { x: 100, y: 100, width: 5, height: 5 }, data: solid('#00ff00') }]);
    w.frame();
    expect(live()).toBe(true);
    hold.show([], []);
    w.frame();
    expect(live()).toBe(false);
  });

  it('answers an id read from the layer\'s nodes, which its tiles do not name', () => {
    const renderIds = vi.spyOn(WeaselRenderer.prototype, 'renderIds').mockImplementation(() => null as never);
    const w = rig();
    w.settle();
    w.send({ type: 'readIds', id: 1, rect: { x: 0, y: 0, width: 5, height: 5 } });
    expect(JSON.stringify(renderIds.mock.calls[0]![0])).toContain('"pickId"');
  });

  it('answers no ids for a tiled frame once a frame took a newer scene and then did not paint', () => {
    const renderIds = vi.spyOn(WeaselRenderer.prototype, 'renderIds').mockImplementation(() => null as never);
    const w = rig();
    w.settle();
    vi.mocked(WeaselRenderer.prototype.render).mockImplementation(() => { throw new Error('bad node'); });
    w.scene.setPose(id('a'), { x: 50, y: 10, width: 30, height: 30 });
    w.frame();
    w.send({ type: 'readIds', id: 7, rect: { x: 0, y: 0, width: 5, height: 5 } });
    expect(renderIds).not.toHaveBeenCalled();
    expect(w.out).toContainEqual({ type: 'ids', id: 7, ids: null });
  });

  it('frees its tiles when the page stops tiling', () => {
    const w = rig();
    const bytes: number[] = [];
    vi.mocked(WeaselRenderer.prototype.render).mockImplementation(function (this: WeaselRenderer) { bytes.push(this.tiles.count); });
    w.settle();
    expect(bytes.at(-1)).toBeGreaterThan(0);
    w.frame({});
    expect(bytes.at(-1)).toBe(0);
  });
});
