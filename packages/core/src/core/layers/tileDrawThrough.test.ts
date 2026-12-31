import { describe, expect, it } from 'vitest';
import { pathContainsPoint, type Path, type View } from '@weasel-js/geom';
import type { DrawCommand, TileTexture } from '@weasel-js/renderer';
import type { TileBox } from '@weasel-js/tiles';
import { createTileHost, type TileBaker } from './tileHost';
import type { TileOptions } from './tiles';

const DIMS = { width: 400, height: 300, dpr: 1 };
const RECT: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 10, y: 10, width: 100, height: 100 }, fill: { paint: { color: 'red' } } };

/** A host baking `tiles` a frame, on a clock the test moves, with a damage feed it fills. */
function rig(tiles: number, more: TileOptions = {}) {
  let now = 0;
  const baker: TileBaker = {
    generation: 0, bytes: 0, idle: () => {}, release: () => {},
    bake: (_c, size) => ({ kind: 'tile-texture', size }),
    begin: (size) => ({ size, draw: () => true, cancel: () => {}, finish: (): TileTexture => ({ kind: 'tile-texture', size }) }),
  };
  const host = createTileHost(baker, { ms: Infinity, tiles }, () => now);
  const pending: TileBox[] = [];
  const opts: TileOptions = { tilePx: 64, fadeMs: 0, bounds: () => [0, 0, 2000, 2000], damage: { since: () => pending.splice(0) }, ...more };
  const frame = (view: View) => {
    const out = host.layerFrame('bg', opts, view, DIMS, () => [RECT], undefined);
    host.endFrame();
    return out;
  };
  return { host, frame, damage: (box: TileBox) => { pending.push(box); }, tick: (ms: number) => { now += ms; } };
}

type Quad = Extract<DrawCommand, { kind: 'tile' }>;
const quads = (out: readonly DrawCommand[]): Quad[] => out.flatMap((c) => (c.kind === 'tile' ? [c] : c.kind === 'group' ? quads(c.children) : []));
const clipOf = (out: DrawCommand[]): Path | undefined => out.flatMap((c) => (c.kind === 'group' && c.clip ? [c.clip as Path] : []))[0];

/** Level -1 held over the whole view, then one frame at level 0 baking a single spot: that spot's own quad. */
function halfBaked(r: ReturnType<typeof rig>): Quad {
  for (let f = 0; f < 300; f++) {
    r.frame({ x: 0, y: 0, scale: { x: 0.5, y: 0.5 } });
    r.tick(10_000);
    if (!r.host.owesFrame()) break;
  }
  expect(r.host.owesFrame()).toBe(false);
  const own = quads(r.frame({ x: 0, y: 0, scale: { x: 1, y: 1 } })).filter((q) => q.source?.width === 64);
  expect(own).toHaveLength(1);
  return own[0]!;
}

/** The center of the spot sharing a level -1 tile with `s`, diagonally across it. */
function across(s: Quad): [number, number] {
  const tx = Math.floor(s.x / 128) * 128, ty = Math.floor(s.y / 128) * 128;
  return [tx + (s.x === tx ? 96 : 32), ty + (s.y === ty ? 96 : 32)];
}

describe('an edit drawn live through its stale tiles', () => {
  it('measures what it covers in spots on screen, so a coarse stand-in for most of the screen draws no layer live', () => {
    const r = rig(1);
    const view = { x: 500, y: 500, scale: { x: 1, y: 1 } };
    for (let f = 0; f < 4; f++) r.frame(view);
    r.damage([700, 650, 704, 654]);
    r.frame(view);
    expect(r.host.stats().liveDraws).toBe(0);
  });

  it('draws live only over the spots the edited stand-in fills, not a clean finer tile inside it', () => {
    const r = rig(1);
    const s = halfBaked(r);
    const [cx, cy] = across(s);
    r.damage([cx - 2, cy - 2, cx + 2, cy + 2]);
    const out = r.frame({ x: 0, y: 0, scale: { x: 1, y: 1 } });
    const clip = clipOf(out);
    expect(clip).toBeDefined();
    expect(pathContainsPoint(clip!, cx, cy)).toBe(true);
    expect(pathContainsPoint(clip!, s.x + 32, s.y + 32)).toBe(false);
    expect(quads(out).some((q) => q.x === s.x && q.y === s.y && q.source?.width === 64)).toBe(true);
  });

  it('leaves both levels of a crossfade out of an edited spot, drawing live over it instead', () => {
    const r = rig(1000, { fadeMs: 1000 });
    const at = (s: number) => ({ x: 0, y: 0, scale: { x: s, y: s } });
    for (let f = 0; f < 5; f++) {
      r.frame(at(0.5));
      r.tick(10_000);
    }
    r.frame(at(1));
    r.tick(500);
    const over = (out: DrawCommand[]) => quads(out).filter((q) => q.x <= 96 && q.x + q.width > 96 && q.y <= 96 && q.y + q.height > 96);
    expect(over(r.frame(at(1)))).toHaveLength(2);
    r.damage([94, 94, 98, 98]);
    const out = r.frame(at(1));
    expect(over(out)).toHaveLength(0);
    expect(pathContainsPoint(clipOf(out)!, 96, 96)).toBe(true);
  });
});
