/** The order a scheme's own priorities give, whatever order it lists its tiles in. */
import { describe, expect, it } from 'vitest';
import { createPlaneScheme, type PlaneTileKey, type PlaneTileView, type TileScheme } from './scheme';
import { TilePyramid } from './pyramid';
import { TileStream } from './stream';

const plane = createPlaneScheme(256);
/** The plane scheme with the last ring tile it lists scored first of the ring. */
const scheme: TileScheme<PlaneTileKey, PlaneTileView> = {
  ...plane,
  wanted: (v, z) => plane.wanted(v, z).map((w, i, all) => (w.ring ? { ...w, priority: i === all.length - 1 ? 10 : 20 } : w)),
};
const view: PlaneTileView = { box: [300, 300, 310, 310], pxPerUnit: 1 };
const wanted = plane.wanted(view, 0).map((w) => plane.idOf(w.key));

describe('a scheme that scores its ring without sorting it', () => {
  it('has the pyramid bake the lowest priority first', () => {
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0,
    });
    const baked: string[] = [];
    // The screen's one tile, the level above's, and one of the ring.
    pyramid.run(view, 0, (k) => { baked.push(plane.idOf(k)); return 1; }, { ms: Infinity, tiles: 3, clock: () => 0 });
    expect(baked).toEqual([wanted[0], '-1/0/0', wanted.at(-1)]);
  });

  it('has the stream load the lowest priority first, and equal ones as listed', async () => {
    const started: string[] = [];
    const stream = new TileStream<PlaneTileKey, PlaneTileView, string>({
      scheme, level: 0, maxConcurrent: 1, load: async (k) => { started.push(plane.idOf(k)); return ''; }, release: () => {},
    });
    stream.update(view);
    for (let i = 0; i < 40 && stream.inFlight > 0; i++) await new Promise<void>((r) => setTimeout(r, 0));
    expect(started).toEqual([wanted[0], wanted.at(-1), ...wanted.slice(1, -1)]);
  });
});
