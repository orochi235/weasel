/**
 * `<SceneViewCanvas tiles>` on a real renderer over a recording context: what its frames draw from,
 * when they stop, and what it frees.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { createEmitter } from '@weasel-js/registry';
import { getImageBitmap, releaseImage, setImageLoader, WeaselRenderer, type DrawCommand } from '@weasel-js/renderer';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { createScene } from 'core/scene/scene';
import { asNodeId as id, type RectPose } from 'core/scene/types';
import { cachedCanvasRenderer } from '../backend/canvasRenderer';
import { SceneViewCanvas } from './SceneViewCanvas';
import { quadsIn } from './tiledView.fixture';
import { tileHostOf } from './tileHosts';

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const TILES = { main: { tilePx: 64, fadeMs: 0 } };
const solid = (color: string) => ({ fill: { paint: { kind: 'solid' as const, color } } });
let drawn: DrawCommand[][] = [];

beforeEach(() => {
  const rec = createGLRecorder();
  HTMLCanvasElement.prototype.getContext = (function (this: HTMLCanvasElement, kind: string) {
    if (kind !== 'webgl2') return null;
    return new Proxy(rec.gl, { get: (gl, prop) => (prop === 'canvas' ? this : Reflect.get(gl, prop)) });
  }) as HTMLCanvasElement['getContext'];
  drawn = [];
  const real = WeaselRenderer.prototype.render;
  vi.spyOn(WeaselRenderer.prototype, 'render').mockImplementation(function (this: WeaselRenderer, ...args) {
    drawn.push(args[0] as DrawCommand[]);
    return real.apply(this, args);
  });
});
afterEach(() => { vi.restoreAllMocks(); });

const sceneOf = () => createScene<ReturnType<typeof solid>, 'main', RectPose>({
  systemLayers: [{ id: 'main' }],
  initial: [{ id: id('a'), kind: 'mark', layer: 'main', pose: { x: 10, y: 10, width: 30, height: 30 }, data: solid('#ff0000') }],
});
const frame = () => act(() => new Promise<void>((r) => requestAnimationFrame(() => r())));
/** Frames until the view asks for no more. */
async function settle() {
  for (let i = 0, n = -1; i < 200; i++) {
    if (n === drawn.length) return;
    n = drawn.length;
    await frame();
    await frame();
  }
  throw new Error('the view never stopped drawing');
}
const texts = () => JSON.stringify(drawn.at(-1));

describe('<SceneViewCanvas tiles>', () => {
  it('draws from tiles, then stops asking for frames', async () => {
    render(<SceneViewCanvas scene={sceneOf()} view={VIEW} width={100} height={80} dpr={1} tiles={TILES} />);
    await settle();
    expect(quadsIn(drawn.at(-1)!)).toBeGreaterThan(0);
    expect(texts()).not.toContain('"kind":"path"');
  });

  it('keeps tiles of its own beside another view of the scene, under a budget of its own', async () => {
    const scene = sceneOf();
    const { container } = render(<>
      <SceneViewCanvas scene={scene} view={VIEW} width={100} height={80} dpr={1} tiles={TILES} />
      <SceneViewCanvas scene={scene} view={VIEW} width={100} height={80} dpr={1} tiles={TILES} tileBudget={{ tiles: 0 }} />
    </>);
    await settle();
    const [one, two] = [...container.querySelectorAll('canvas')].map((c) => tileHostOf(cachedCanvasRenderer(c)!)!);
    expect(one!.stats().held).toBeGreaterThan(0);
    expect(two!.stats().held).toBe(0);
  });

  it('shows an edit and a pose override on the next frame', async () => {
    const scene = sceneOf();
    render(<SceneViewCanvas scene={scene} view={VIEW} width={100} height={80} dpr={1} tiles={TILES} />);
    await settle();
    act(() => { scene.setPose(id('a'), { x: 12, y: 10, width: 30, height: 30 }); });
    await frame();
    expect(texts()).toContain('"kind":"path"');
    await settle();
    expect(texts()).not.toContain('"kind":"path"');
    act(() => { scene.overrides.set(id('a'), { pose: { x: 14, y: 10, width: 30, height: 30 } }); });
    await frame();
    expect(texts()).toContain('"kind":"path"');
  });

  it('bakes again what alphaFor dims, as another function or when redrawOn says its answer moved', async () => {
    const scene = sceneOf();
    const moved = createEmitter();
    const source = { subscribe: moved.subscribe };
    let alpha = 1;
    const alphaFor = () => alpha;
    const view = (f: () => number) =>
      <SceneViewCanvas scene={scene} view={VIEW} width={100} height={80} dpr={1} tiles={TILES} alphaFor={f} redrawOn={[source]} />;
    const { rerender } = render(view(alphaFor));
    await settle();
    alpha = 0.5;
    act(() => { moved.emit(); });
    await frame();
    expect(texts()).toContain('"alpha":0.5');
    await settle();
    expect(texts()).not.toContain('"alpha":0.5');
    rerender(view(() => 0.25));
    await frame();
    expect(texts()).toContain('"alpha":0.25');
  });

  it('bakes again once an image its tiles may be missing has loaded', async () => {
    const { container } = render(<SceneViewCanvas scene={sceneOf()} view={VIEW} width={100} height={80} dpr={1} tiles={TILES} />);
    await settle();
    const { tiles } = cachedCanvasRenderer(container.querySelector('canvas')!)!;
    const bakes = [vi.spyOn(tiles, 'bake'), vi.spyOn(tiles, 'begin')];
    setImageLoader(() => Promise.resolve({ width: 1, height: 1, close: () => {} } as ImageBitmap));
    getImageBitmap('tiled-view-late.png');
    await act(async () => {});
    setImageLoader(null);
    await settle();
    expect(bakes.reduce((n, b) => n + b.mock.calls.length, 0)).toBeGreaterThan(0);
  });

  it('reads a released image again on its next frame, though its tiles hold the old picture', async () => {
    const loads: string[] = [];
    setImageLoader((src) => {
      loads.push(src);
      return Promise.resolve({ width: 4, height: 4, close: () => {} } as ImageBitmap);
    });
    const src = 'tiled-view-released.png';
    const scene = createScene<{ image: { src: string } }, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      initial: [{ id: id('a'), kind: 'mark', layer: 'main', pose: { x: 10, y: 10, width: 30, height: 30 }, data: { image: { src } } }],
    });
    const view = (x: number) =>
      <SceneViewCanvas scene={scene} view={{ ...VIEW, x }} width={100} height={80} dpr={1} tiles={TILES} />;
    const { container, rerender } = render(view(0));
    await settle();
    const { tiles } = cachedCanvasRenderer(container.querySelector('canvas')!)!;
    const bake = vi.spyOn(tiles, 'bake');
    rerender(view(1));
    await settle();
    expect(bake).not.toHaveBeenCalled();
    releaseImage(src);
    rerender(view(0));
    await settle();
    setImageLoader(null);
    expect(loads).toEqual([src, src]);
  });

  it('bakes again when the collapse size changes, and not for the same lod handed again', async () => {
    const scene = sceneOf();
    const view = (collapseBelowPx: number) =>
      <SceneViewCanvas scene={scene} view={VIEW} width={100} height={80} dpr={1} tiles={TILES} lod={{ collapseBelowPx }} />;
    const { container, rerender } = render(view(4));
    await settle();
    const { tiles } = cachedCanvasRenderer(container.querySelector('canvas')!)!;
    const bake = vi.spyOn(tiles, 'bake');
    rerender(view(4));
    await settle();
    expect(bake).not.toHaveBeenCalled();
    rerender(view(400));
    await settle();
    expect(bake).toHaveBeenCalled();
  });

  it('frees its tiles when it stops tiling, and with the view', async () => {
    const scene = sceneOf();
    const { container, rerender, unmount } = render(<SceneViewCanvas scene={scene} view={VIEW} width={100} height={80} dpr={1} tiles={TILES} />);
    await settle();
    const renderer = cachedCanvasRenderer(container.querySelector('canvas')!)!;
    expect(renderer.tiles.count).toBeGreaterThan(0);
    rerender(<SceneViewCanvas scene={scene} view={VIEW} width={100} height={80} dpr={1} />);
    await frame();
    expect(renderer.tiles.count).toBe(0);
    rerender(<SceneViewCanvas scene={scene} view={VIEW} width={100} height={80} dpr={1} tiles={TILES} />);
    await settle();
    expect(renderer.tiles.count).toBeGreaterThan(0);
    unmount();
    expect(renderer.tiles.count).toBe(0);
  });

  it('bakes its tiles again after its context is lost and comes back', async () => {
    const { container } = render(<SceneViewCanvas scene={sceneOf()} view={VIEW} width={100} height={80} dpr={1} tiles={TILES} />);
    await settle();
    const canvas = container.querySelector('canvas')!;
    const { tiles } = cachedCanvasRenderer(canvas)!;
    const before = tiles.generation;
    act(() => { canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true })); });
    act(() => { canvas.dispatchEvent(new Event('webglcontextrestored')); });
    await settle();
    expect(tiles.generation).toBeGreaterThan(before);
    expect(tiles.count).toBeGreaterThan(0);
    expect(quadsIn(drawn.at(-1)!)).toBeGreaterThan(0);
  });
});
