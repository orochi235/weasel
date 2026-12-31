/** A change of rung over time: what each frame draws, what is hit meanwhile, and that it ends. */
import { describe, expect, it, vi } from 'vitest';
import type { DrawCommand } from '@weasel-js/renderer';
import { createScene } from 'core/scene/scene';
import { asNodeId, type RectPose } from 'core/scene/types';
import { buildSceneLayer } from '../sceneSlot/buildSceneLayer';
import { defaultDrawOne } from '../nodeDraw/defaultDrawOne';
import { createNodeShapes } from '../shapeTrait/nodeShapeRegistry';
import { registerNodeShape } from '../shapeTrait/NodeShape';
import { sceneToAdapter } from '../sceneAdapter/sceneAdapter';
import { scenePickIds } from '../pixelReads/scenePickIds';
import { buildSceneViewCommands } from '../sceneView/sceneViewRender';
import { wireSceneSlotToScene } from '../sceneSlot/sceneSlotWiring';
import { fadeShares } from './fade';
import type { Ladder } from './ladder';
import { createLodState, readingLodState, type LodState } from './lodState';
import { createLodWalk, type LadderNode, type LodOptions } from './lodWalk';

const view = (scale: number) => ({ x: 0, y: 0, scale: { x: scale, y: scale } });
const DIMS = { width: 100, height: 100, dpr: 1 };
const FADE: LodOptions = { collapseBelowPx: 24, fadeMs: 100 };

/** A group 10 units wide, 10 px at 1 and 80 at 8, over one mark; and a mark that only draws from 40 px up. */
function sceneOf() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const pose = { x: 0, y: 0, width: 10, height: 10 };
  scene.add({ id: asNodeId('g'), kind: 'group', layer: 'main', pose, data: {} });
  scene.add({ id: asNodeId('m'), kind: 'mark', layer: 'main', parent: asNodeId('g'), pose, data: {} });
  scene.add({ id: asNodeId('n'), kind: 'mark', layer: 'main', pose, data: {}, lod: [{ as: 'none', fromPx: 0 }, { as: 'full', fromPx: 40 }] });
  return scene;
}

/** What a view draws at time `now`: each node with its rung, the alpha on it and the node its pixels answer for. */
function frame(scene: ReturnType<typeof sceneOf>, state: LodState, scale: number, now: number, options: LodOptions = FADE, reduced = false) {
  const tag = (node: { id: string }, _p: never, _v: never, ctx?: { rung?: string }): DrawCommand[] =>
    [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: { kind: 'solid', color: `${node.id}:${ctx?.rung ?? 'full'}` } } }];
  const commands = buildSceneViewCommands(scene, view(scale), tag as never, undefined, undefined, undefined, undefined, undefined, 1, view(scale),
    { state, options, clock: { now, reducedMotion: () => reduced } });
  const out: Record<string, { alpha: number; hit: string | null }> = {};
  const walk = (cmds: readonly DrawCommand[], alpha: number, hit: string | null): void => {
    for (const c of cmds) {
      if (c.kind === 'group') walk(c.children, alpha * (c.alpha ?? 1), c.pickId === undefined ? hit : scenePickIds(scene).idOfPickId(c.pickId));
      else if (c.kind === 'path') out[(c.fill!.paint as { color: string }).color] = { alpha: Math.round(alpha * 100) / 100, hit };
    }
  };
  walk(commands, 1, null);
  return out;
}
const alphas = (drawn: ReturnType<typeof frame>) => Object.fromEntries(Object.entries(drawn).map(([k, v]) => [k, v.alpha]));

describe('a group folding to its box', () => {
  it('draws the box over its children, then takes them from under it, then stops', () => {
    const scene = sceneOf();
    const state = createLodState();
    frame(scene, state, 8, 0);
    expect(state.fading!()).toBe(false);
    expect(alphas(frame(scene, state, 1, 1000))).toEqual({ 'g:full': 1, 'm:full': 1, 'n:full': 1 });
    expect(alphas(frame(scene, state, 1, 1025))).toEqual({ 'g:full': 1, 'm:full': 1, 'g:box': 0.5, 'n:full': 0.75 });
    expect(alphas(frame(scene, state, 1, 1075))).toEqual({ 'g:full': 0.5, 'm:full': 0.5, 'g:box': 1, 'n:full': 0.25 });
    expect(state.fading!()).toBe(true);
    expect(alphas(frame(scene, state, 1, 1100))).toEqual({ 'g:box': 1 });
    expect(state.fading!()).toBe(false);
  });

  it('is hit as its box from the first frame, and what is going is not hit at all', () => {
    const scene = sceneOf();
    const state = createLodState();
    frame(scene, state, 8, 0);
    const drawn = frame(scene, state, 1, 1000);
    expect([drawn['m:full']!.hit, drawn['n:full']!.hit]).toEqual(['g', null]);
    expect([state.rungOf('g'), state.skips('g'), state.rungOf('n')]).toEqual(['box', true, 'none']);
  });

  it('turns round where it stands when the zoom goes back', () => {
    const scene = sceneOf();
    const state = createLodState();
    frame(scene, state, 8, 0);
    frame(scene, state, 1, 1000);
    const before = alphas(frame(scene, state, 1, 1070));
    const after = alphas(frame(scene, state, 8, 1070));
    expect(before['n:full']).toBeCloseTo(0.3, 5);
    expect(after['n:full']).toBeCloseTo(0.3, 5);
    frame(scene, state, 8, 1141);
    expect(state.fading!()).toBe(false);
  });

  it('keeps the same drawing on top through a change that turns back, and through a second', () => {
    const off = registerNodeShape({
      id: 'test:dotted', matches: (n) => n.id === 'p', paint: () => [],
      ladder: { rungs: [{ id: 'dot', fromPx: 0 }, { id: 'full', fromPx: 40 }] },
    });
    try {
      const scene = sceneOf();
      scene.add({ id: asNodeId('p'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
      const state = createLodState();
      const order = (drawn: ReturnType<typeof frame>, ...keys: string[]) => Object.keys(drawn).filter((k) => keys.includes(k));
      frame(scene, state, 8, 0);
      frame(scene, state, 1, 1000);
      const forward = frame(scene, state, 1, 1070);
      // The box, coming in, is drawn over the group's full drawing; the dot over the full one.
      expect(order(forward, 'g:full', 'g:box')).toEqual(['g:full', 'g:box']);
      expect(order(forward, 'p:full', 'p:dot')).toEqual(['p:full', 'p:dot']);
      const back = frame(scene, state, 8, 1070);
      expect(order(back, 'g:full', 'g:box')).toEqual(['g:full', 'g:box']);
      expect(order(back, 'p:full', 'p:dot')).toEqual(['p:full', 'p:dot']);
      // The new rung is what is hit: the box on top names nothing, and the child under it is its own.
      expect([back['g:box']!.hit, back['m:full']!.hit]).toEqual([null, 'm']);
      const again = frame(scene, state, 1, 1080);
      expect(order(again, 'g:full', 'g:box')).toEqual(['g:full', 'g:box']);
      expect(order(again, 'p:full', 'p:dot')).toEqual(['p:full', 'p:dot']);
      expect(alphas(again)['p:dot']).toBeCloseTo(alphas(back)['p:dot']!, 1);
    } finally {
      off();
    }
  });

  it('is drawn again as the last frame drew it by a reading walk, which moves nothing', () => {
    const off = registerNodeShape({
      id: 'test:dotted-replay', matches: (n) => n.id === 'p', paint: () => [],
      ladder: { rungs: [{ id: 'dot', fromPx: 0 }, { id: 'full', fromPx: 40 }] },
    });
    try {
      const scene = sceneOf();
      scene.add({ id: asNodeId('p'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
      const state = createLodState();
      frame(scene, state, 8, 0);
      frame(scene, state, 1, 1000);
      const shown = alphas(frame(scene, state, 1, 1025));
      const generation = state.generation!();
      const owed = vi.fn();
      const offOwed = state.subscribe!(owed);
      // Later clocks than the frame's: a replay draws the frame, not where the fade has got to since.
      const first = alphas(frame(scene, readingLodState(state), 1, 1060));
      const second = alphas(frame(scene, readingLodState(state), 1, 1090));
      offOwed();
      expect(first).toEqual(shown);
      expect(second).toEqual(shown);
      expect(shown['p:dot']).toBe(0.5);
      expect(shown['g:box']).toBe(0.5);
      expect([state.generation!(), owed.mock.calls.length, state.fading!()]).toEqual([generation, 0, true]);
      // The next real frame carries on from where the last one left it.
      expect(alphas(frame(scene, state, 1, 1075))['g:box']).toBe(1);
    } finally {
      off();
    }
  });

  it('does not start for a node that comes back into view', () => {
    const scene = sceneOf();
    const state = createLodState();
    frame(scene, state, 1, 0);
    expect(state.fading!()).toBe(false);
  });
});

describe('when a change fades', () => {
  const ladder = (fadeMs?: number): Ladder => ({ rungs: [{ id: 'dot', fromPx: 0 }, { id: 'full', fromPx: 50 }], ...(fadeMs === undefined ? {} : { fadeMs }) });
  /** Whether a node of `ladder` fades from its full rung to its dot. */
  const fades = (own: Ladder, options: LodOptions | undefined, reduced: boolean, clocked = true): boolean => {
    const shapes = createNodeShapes();
    shapes.register({ id: 'test:n', matches: () => true, paint: () => [], ladder: own });
    const state = createLodState();
    const at = (size: number, now: number) => {
      const walk = createLodWalk<LadderNode, unknown>({ shapes, dpr: 1, state, ...(options ? { options } : {}), ...(clocked ? { clock: { now, reducedMotion: () => reduced } } : {}) });
      const pick = walk.pick({ id: 'n' }, { x: 0, y: 0, width: size, height: size }, view(1));
      walk.end();
      return pick;
    };
    at(100, 0);
    return at(10, 10)?.fade !== undefined;
  };

  it('is when its ladder says so, unless the reader asks for reduced motion', () => {
    expect([fades(ladder(), undefined, false), fades(ladder(80), undefined, false), fades(ladder(80), undefined, true)]).toEqual([false, true, false]);
  });

  it('is as the view says over every ladder, reduced motion or not', () => {
    expect([fades(ladder(), { fadeMs: 80 }, true), fades(ladder(80), { fadeMs: 0 }, false)]).toEqual([true, false]);
  });

  it('is never in a render with no next frame', () => {
    expect(fades(ladder(80), { fadeMs: 80 }, false, false)).toBe(false);
  });
});

describe('a scene layer between two rungs', () => {
  it('asks for a frame until it settles, is drawn each one though kept, and bakes into a tile settled', () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(0);
    const scene = sceneOf();
    const state = createLodState();
    const wired = wireSceneSlotToScene({ drawOne: defaultDrawOne as never, cache: true, lod: FADE }, scene, undefined, undefined, state);
    const layer = buildSceneLayer(wired as never, sceneToAdapter(scene) as never, undefined, () => null, { id: 'scene:main', forLayer: 'main' });
    let asked = 0;
    const off = layer.subscribe!(() => { asked++; });
    const draw = (scale: number, at: number, dims = {}) => {
      now.mockReturnValue(at);
      asked = 0;
      return JSON.stringify(layer.draw(null, view(scale), { ...DIMS, ...dims }));
    };
    const kept = () => JSON.stringify(layer.deps!(null, view(1), DIMS)) === JSON.stringify(layer.deps!(null, view(1), DIMS))
      && JSON.stringify(layer.deps!(null, view(1), DIMS)) !== '[{}]';
    draw(8, 0);
    draw(1, 1000);
    expect([asked, kept()]).toEqual([1, false]);
    const mid = draw(1, 1025);
    expect(mid).toContain('"alpha":0.5');
    expect(draw(1, 1030, { bake: true })).not.toContain('alpha');
    draw(1, 1100);
    expect([asked, kept()]).toEqual([0, true]);
    off();
    now.mockRestore();
  });

  it('asks for a declared view’s fade too', () => {
    const state = createLodState();
    let asked = 0;
    state.subscribe!(() => { asked++; });
    const scene = sceneOf();
    frame(scene, state.within!('inset'), 8, 0);
    frame(scene, state.within!('inset'), 1, 10);
    expect(asked).toBe(1);
    expect(state.fading!()).toBe(false);
  });
});

it('shows two drawings with neither thinning the other below full', () => {
  for (let t = 0; t <= 1; t += 0.05) {
    const { old, fresh } = fadeShares(false, false, t);
    expect(Math.max(old, fresh)).toBe(1);
  }
  expect(fadeShares(true, true, 0.5)).toEqual({ old: 0, fresh: 0 });
});
