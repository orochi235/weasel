/**
 * A worker module registers the page's painters through `@weasel-js/core/render-worker` alone, and
 * the host it serves paints with them. The worker side imports only that entry.
 */
import { describe, expect, it, vi } from 'vitest';
import { WeaselRenderer } from '@weasel-js/renderer';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import {
  defaultDrawOne, defaultPaintBounds, hostSceneRender, registerNodeShape, type NodeShapeEntry, type PaintBoundsFn, type RenderPort,
} from './render-worker';
import * as canvasDefaults from '../canvas/nodeDraw/defaultDrawOne';
import { createScene } from '../core/scene/scene';
import { asNodeId, type RectPose, type Scene } from '../core/scene/types';
import { createFrameWriter } from '../canvas/renderWorker/wire/frameWriter';
import type { ToWorker } from '../canvas/renderWorker/wire/protocol';

describe('@weasel-js/core/render-worker', () => {
  it('paints a node with a painter the worker registered through the entry', () => {
    const render = vi.spyOn(WeaselRenderer.prototype, 'render');
    const painter: NodeShapeEntry<{ gem?: true }, RectPose> = {
      id: 'test:gem',
      matches: (node) => node.data?.gem === true,
      paint: (_node, pose) => [
        { kind: 'path', path: { kind: 'rect', ...pose }, fill: { paint: { kind: 'solid', color: '#123456' } } },
      ],
    };
    const off = registerNodeShape(painter as NodeShapeEntry);
    try {
      const recorder = createGLRecorder();
      const canvas = Object.assign(new EventTarget(), { width: 0, height: 0, getContext: () => recorder.gl }) as unknown as OffscreenCanvas;
      let listener: (e: MessageEvent) => void = () => {};
      const port: RenderPort = { postMessage: () => {}, addEventListener: (_type, fn) => { listener = fn; } };
      const stop = hostSceneRender(port);
      const send = (msg: ToWorker) => listener({ data: msg } as MessageEvent);
      send({ type: 'init', canvas, width: 20, height: 20, dpr: 1 });
      const scene = createScene<{ gem?: true }, 'main', RectPose>({
        systemLayers: [{ id: 'main' }],
        initial: [{ id: asNodeId('a'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 5, height: 5 }, data: { gem: true } }],
      });
      send({
        ...createFrameWriter().write({
          scene: scene as unknown as Scene<unknown, string, unknown>, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, width: 20, height: 20, dpr: 1,
        }),
        id: 1, at: { time: 0 },
      });
      expect(JSON.stringify(render.mock.calls.at(-1))).toContain('#123456');
      stop();
    } finally {
      off();
      render.mockRestore();
    }
  });

  it('exports the default painter together with its cull bounds, for a worker drawOne that wraps it', () => {
    expect(defaultDrawOne).toBe(canvasDefaults.defaultDrawOne);
    expect(defaultPaintBounds).toBe(canvasDefaults.defaultPaintBounds);
    const bounds: PaintBoundsFn<never, never> = defaultPaintBounds;
    expect(typeof bounds).toBe('function');
  });
});
