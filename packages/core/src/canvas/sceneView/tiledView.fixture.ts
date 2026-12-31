/** A detached view of a scene drawn through a tile host on a fake baker, for tests of what its tiles show. */
import type { DrawCommand, TileTexture } from '@weasel-js/renderer';
import type { RectPose } from 'core/scene/types';
import type { View } from 'core/viewport/view';
import { createTileHost, type TileBaker } from 'core/layers/tileHost';
import type { TileOptions } from 'core/layers/tiles';
import type { PaintOverrides } from '../nodeDraw/paintOverrides';
import { createSceneViewTiles } from './sceneViewTiles';
import { sceneViewFrame } from './sceneViewRender';

export const SIZE = { width: 400, height: 300, dpr: 1 };

/** A baker whose tiles remember what was drawn into them. */
export function recordingBaker(): TileBaker & { drawn: Map<TileTexture, DrawCommand[]> } {
  const drawn = new Map<TileTexture, DrawCommand[]>();
  const keep = (cmds: readonly DrawCommand[], size: number): TileTexture => {
    const t: TileTexture = { kind: 'tile-texture', size };
    drawn.set(t, [...cmds]);
    return t;
  };
  return {
    drawn, generation: 0, idle: () => {},
    get bytes() { return drawn.size; },
    bake: keep,
    begin: (size) => {
      const all: DrawCommand[] = [];
      return { size, draw: (c) => { all.push(...c); return true; }, finish: () => keep(all, size), cancel: () => {} };
    },
    release: (t) => { drawn.delete(t); },
  };
}

/** Paints a node as a rect at its pose, so a frame reads back as the x of each. */
export const drawOne = (_node: unknown, pose: unknown): DrawCommand[] => {
  const p = pose as RectPose;
  return [{ kind: 'path', path: { kind: 'rect', x: p.x, y: p.y, width: p.width, height: p.height }, fill: { paint: { color: '#000' } } }];
};
export const paintBounds = (_node: unknown, pose: unknown) => pose as RectPose;

/** The x of every rect `cmds` draw, in order, a tile's quad standing for what was baked into it when `baker` is given. */
export const xsIn = (cmds: readonly DrawCommand[], baker?: ReturnType<typeof recordingBaker>): number[] => cmds.flatMap((c) => {
  if (c.kind === 'group') return xsIn(c.children, baker);
  if (c.kind === 'tile') return baker ? xsIn(baker.drawn.get(c.tile) ?? [], baker) : [];
  return c.kind === 'path' && c.path.kind === 'rect' ? [c.path.x] : [];
});

/** How many tile quads `cmds` draw. */
export const quadsIn = (cmds: readonly DrawCommand[]): number =>
  cmds.reduce((n, c) => n + (c.kind === 'group' ? quadsIn(c.children) : c.kind === 'tile' ? 1 : 0), 0);

/** A view of `scene` with `tiles`, baking everything it wants in a frame. */
export function tiledView(scene: unknown, tiles: Record<string, TileOptions>) {
  const baker = recordingBaker();
  let now = 0;
  const host = createTileHost(baker, { ms: Infinity, tiles: 1000 }, () => now);
  const kept = createSceneViewTiles();
  const paint: { alphaFor?: (id: string) => number; overrides?: PaintOverrides; drawOne?: never; paintBounds?: never } = {};
  const frame = (view: View = { x: 0, y: 0, scale: { x: 1, y: 1 } }, camera?: View | null): DrawCommand[] => {
    now += 1000;
    const tiled = kept.frame(host, tiles, { scene: scene as never, drawOne: drawOne as never, paintBounds: paintBounds as never, ...paint, ...(camera === undefined ? {} : { camera }) });
    const cmds = sceneViewFrame({
      scene: scene as never, view, ...SIZE, drawOne: drawOne as never, paintBounds: paintBounds as never, ...paint, tiled,
      ...(camera === undefined ? {} : { camera }),
    });
    host.endFrame();
    return cmds;
  };
  /** Frames until nothing is owed: the last one's commands. */
  const settle = (view?: View, camera?: View | null): DrawCommand[] => {
    for (let i = 0; i < 50; i++) {
      const out = frame(view, camera);
      if (!host.owesFrame()) return out;
    }
    throw new Error('the view never settled');
  };
  return { baker, host, kept, paint, frame, settle };
}
