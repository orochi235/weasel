/** A color sample reads the frame the canvas shows, the nodes that frame hid for the page to ghost at their committed alphas. */
import { describe, expect, it } from 'vitest';
import type { DrawCommand } from '@weasel-js/renderer';
import { createScene } from '../../../core/scene/scene';
import { asNodeId, type RectPose } from '../../../core/scene/types';
import type { AnyScene } from '../../../core/scene/anyScene';
import { createLodState } from '../../lod/lodState';
import { sampleFrame, type FrameHow, type Painting, type PaintedFrame } from './paintedFrame';
import type { SceneSampler } from './sampleScene';

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const scene = createScene<object, 'main', RectPose>({
  systemLayers: [{ id: 'main' }],
  initial: [{ id: asNodeId('a'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 5, height: 5 }, data: {} }],
}) as unknown as AnyScene;
const drawOne = (() => [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 5, height: 5 }, fill: { paint: { kind: 'solid', color: '#ff0000' } } }]) as never;

/** A painting whose last frame was painted with `ghosts`, and whose inputs since hold `now`, as a frame that has not
 *  painted yet leaves them. */
function paintingWith(ghosts: [string, number][] | null, now: [string, number][] | null): Painting {
  const inputs = { layers: {}, cull: false, lod: null, reducedMotion: false, extraCommands: undefined, ghosts, selected: [] };
  const last: PaintedFrame = { view: VIEW, size: { width: 20, height: 20, dpr: 1 }, inputs, movedPast: false };
  return {
    renderer: { isContextLost: () => false }, last, cleared: false, lodState: createLodState(),
    inputs: { ...inputs, tiles: null, tileBudget: null, ghosts: now },
  } as unknown as Painting;
}

/** The commands a sample of `painting` draws, and the nodes it reads where the scene holds them. */
function sampled(painting: Painting, alphaFor: (id: string) => number) {
  let built: DrawCommand[] = [];
  let ghosted: ReadonlySet<string> = new Set();
  const sampler: SceneSampler = {
    sample(reading, f, _point, g) { built = f.build(reading); ghosted = g; return null; },
    dispose() {},
  };
  const how: FrameHow & { alphaFor: (id: string) => number } = { drawOne, paintBounds: undefined, alphaFor, overrides: {} };
  sampleFrame(painting, scene, sampler, how, { type: 'sample', id: 1, point: { x: 1, y: 1 } });
  return { json: JSON.stringify(built), ghosted: [...ghosted] };
}

describe('sampleFrame', () => {
  it('reads a node the shown frame hid at its committed alpha, though the page has dropped it since', () => {
    // The drop, or a cancel: the page's next frame shows the node again, and has not painted.
    const { json, ghosted } = sampled(paintingWith([['a', 0.5]], null), (id) => (id === 'a' ? 0 : 1));
    expect(ghosted).toEqual(['a']);
    expect(json).toContain('"alpha":0.5');
    expect(json).toContain('#ff0000');
  });

  it('reads a node a drag has just started hiding as the shown frame drew it, before the frame that hides it', () => {
    const { json, ghosted } = sampled(paintingWith(null, [['a', 1]]), () => 1);
    expect(ghosted).toEqual([]);
    expect(json).toContain('#ff0000');
    expect(json).not.toContain('"alpha"');
  });
});
