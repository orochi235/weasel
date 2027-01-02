import { describe, it, expect, vi } from 'vitest';
import {
  IDENTITY_POSE_COMPOSITION, createPageRun, createScene, pageIdOf, scenePoseFrame, type Scene,
} from '@weasel-js/core';
import { ActionDisabledReason, type InvocationCtx } from '@weasel-js/routing';
import { withDiagramRegistry } from './edge';
import { buildGraph } from './graph';
import { layered } from './layered';
import { planOf } from './layout';
import { LAYOUTS, applyLayout, createLayoutAction, layoutDiagram, layoutOf, layoutPoses } from './layoutAction';
import { sceneParticipants } from './portLayer';
import { routesOf } from './routeWrites';

interface Data { diagram?: unknown }
interface Rect { x: number; y: number; width: number; height: number; rotation?: number }

/** Where `chain` starts: scattered, so a layout has all three to move. */
const START: Readonly<Record<string, { x: number; y: number }>> = {
  a: { x: 500, y: 300 },
  b: { x: 0, y: 0 },
  c: { x: 900, y: 100 },
};

/** `a → b → c`. */
function chain(): Scene<Data, 'main', Rect> {
  const scene = createScene<Data, 'main', Rect>({ systemLayers: [{ id: 'main' }] });
  for (const id of ['a', 'b', 'c']) {
    scene.add({
      // `b` is a container so the cascade has something to carry.
      id: id as never, kind: id === 'b' ? 'group' : 'mark', layer: 'main',
      pose: { ...START[id]!, width: 100, height: 40 }, data: { diagram: {} },
    });
  }
  for (const [from, to] of [['a', 'b'], ['b', 'c']]) {
    scene.add({
      kind: 'mark', layer: 'main',
      pose: { x: 0, y: 0, width: 0, height: 0 },
      data: { diagram: { from: {}, to: {} } },
      dependsOn: [from, to] as never,
    });
  }
  return scene;
}

const graphOf = (scene: Scene<Data, 'main', Rect>) =>
  buildGraph<Rect>(sceneParticipants(scene as never));

describe('a layout in a paged scene', () => {
  const PAGES = [{ id: 'p1', width: 1000, height: 1000 }, { id: 'p2', width: 1000, height: 1000 }];
  /** Two shapes on each of two pages, joined on each, and `b1 → a2` between them carrying a bend of its own. */
  function paged() {
    const scene = createScene<Data, 'main', Rect>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() as never });
    createPageRun(scene as never, PAGES);
    const node = (id: string, page: string, x: number, y: number) =>
      scene.add({ id: id as never, kind: 'mark', layer: 'main', parent: page as never, pose: { x, y, width: 100, height: 40 }, data: { diagram: {} } });
    node('a1', 'p1', 300, 200); node('b1', 'p1', 60, 220);
    node('a2', 'p2', 500, 400); node('b2', 'p2', 100, 640);
    const edge = (id: string, from: string, to: string, page: string | null, extra: object = {}) => scene.add({
      id: id as never, kind: 'mark', layer: 'main', ...(page === null ? {} : { parent: page as never }), pose: { x: 0, y: 0, width: 0, height: 0 },
      data: { diagram: { from: {}, to: {}, ...extra } }, dependsOn: [from, to] as never,
    });
    edge('e1', 'a1', 'b1', 'p1'); edge('e2', 'a2', 'b2', 'p2');
    edge('far', 'b1', 'a2', null, { waypoints: [{ x: 700, y: 700 }], laidOut: [{ x: 700, y: 700 }] });
    return scene;
  }
  const poses = (scene: Scene<Data, 'main', Rect>) => ['a1', 'b1', 'a2', 'b2'].map((id) => scene.get(id as never)!.pose);

  it.each(['grid', 'layered', 'tree'])('lays each page out where its shapes are with %s, once, in one undo entry', (algorithm) => {
    const scene = paged();
    const before = poses(scene);
    const far = scene.get('far' as never)!.data;
    const at = scene.historyIndex();
    expect(layoutDiagram(scene, sceneParticipants<Rect>(scene as never), algorithm)).toBeGreaterThan(0);
    expect(scene.historyIndex()).toBe(at + 1);
    const [a1, b1, a2, b2] = poses(scene);
    // In each page's own frame: the corner its two shapes had.
    expect([Math.min(a1!.x, b1!.x), Math.min(a1!.y, b1!.y)]).toEqual([60, 200]);
    expect([Math.min(a2!.x, b2!.x), Math.min(a2!.y, b2!.y)]).toEqual([100, 400]);
    expect(['a1', 'b1', 'a2', 'b2'].map((id) => pageIdOf(scene as never, id as never))).toEqual(['p1', 'p1', 'p2', 'p2']);
    expect(scene.get('far' as never)!.data).toBe(far);
    expect(layoutDiagram(scene, sceneParticipants<Rect>(scene as never), algorithm)).toBe(0);
    scene.undo();
    expect(poses(scene)).toEqual(before);
  });
});

describe('layoutOf', () => {
  it('reads a key LAYOUTS holds, and anything else as layered', () => {
    expect(layoutOf('tree')).toBe(LAYOUTS.tree);
    for (const key of ['constructor', 'toString', 'nope']) expect(layoutOf(key)).toBe(layered);
  });
});

describe('applyLayout', () => {
  it('moves the whole diagram in one undo entry', () => {
    const scene = chain();
    const before = scene.historyEntries().length;
    expect(applyLayout(scene, layered(graphOf(scene)))).toBe(3);
    expect(scene.historyEntries().length).toBe(before + 1);

    const laid = ['a', 'b', 'c'].map((id) => scene.get(id as never)!.pose.y);
    expect(scene.undo()).toBe(true);
    expect(['a', 'b', 'c'].map((id) => scene.get(id as never)!.pose.y))
      .toEqual(['a', 'b', 'c'].map((id) => START[id]!.y));
    expect(laid[2]).toBeGreaterThan(laid[0]!);
  });

  it('writes nothing at all when the layout has nothing to do', () => {
    const scene = chain();
    applyLayout(scene, layered(graphOf(scene)));
    const settled = scene.historyEntries().length;
    expect(applyLayout(scene, layered(graphOf(scene)))).toBe(0);
    expect(scene.historyEntries().length).toBe(settled);
  });

  it('translates a pose rather than replacing it', () => {
    const scene = chain();
    scene.setPose('b' as never, { ...START['b']!, width: 100, height: 40, rotation: 0.5 });
    applyLayout(scene, layered(graphOf(scene)));
    const b = scene.get('b' as never)!.pose;
    expect(b.rotation).toBe(0.5);
    expect([b.width, b.height]).toEqual([100, 40]);
  });

  it('takes a container\'s children along in its frame, writing none of them', () => {
    const scene = chain();
    const label = scene.add({
      kind: 'mark', layer: 'main', parent: 'b' as never, pose: { x: 10, y: 10, width: 30, height: 12 }, data: {},
    });
    const before = scene.get(label)!.pose;
    applyLayout(scene, layered(graphOf(scene)));
    expect(scene.get(label)!.pose).toBe(before);
  });

  it('skips an id the scene no longer holds', () => {
    const scene = chain();
    const result = new Map([['gone', { x: 10, y: 10 }], ['a', { x: 10, y: 10 }]]);
    expect(applyLayout(scene, result)).toBe(1);
  });
});

describe('which nodes a layout holds, and where a named node lands', () => {
  /** Group `g` at the origin, holding `k` at (10, 10), `g` on `under` and `k` on `main`. */
  function framed(composition?: typeof IDENTITY_POSE_COMPOSITION) {
    const scene = createScene<Data, 'under' | 'main', Rect>({
      systemLayers: [{ id: 'under' }, { id: 'main' }], ...(composition ? { composition: composition as never } : {}),
    });
    scene.add({ id: 'g' as never, kind: 'group', layer: 'under', pose: { x: 0, y: 0, width: 200, height: 200 }, data: { diagram: {} } });
    scene.add({ id: 'k' as never, kind: 'mark', layer: 'main', parent: 'g' as never, pose: { x: 10, y: 10, width: 20, height: 20 }, data: { diagram: {} } });
    return scene;
  }
  const worldOf = (scene: Scene<Data, 'under' | 'main', Rect>, id: string) => scenePoseFrame(scene as never).world(id as never) as Rect;

  it('places a free child against the frame its held group really keeps', () => {
    const scene = framed();
    const out = layoutPoses(scene, new Map([['g', { x: 100, y: 0 }], ['k', { x: 300, y: 300 }]]), undefined, (id) => id === 'g');
    expect(out.has('g')).toBe(false);
    expect(out.get('k')).toMatchObject({ x: 300, y: 300 });
  });

  it('moves neither a group on a locked layer nor the child it holds', () => {
    const scene = framed();
    scene.setLayerLocked('under', true);
    expect(applyLayout(scene, new Map([['g', { x: 100, y: 0 }], ['k', { x: 300, y: 300 }]]))).toBe(0);
    expect(worldOf(scene, 'g')).toMatchObject({ x: 0, y: 0 });
    expect(worldOf(scene, 'k')).toMatchObject({ x: 10, y: 10 });
  });

  it('lands a child named at its own place there, rather than letting it ride its moved group', () => {
    const scene = framed();
    expect(applyLayout(scene, new Map([['g', { x: 100, y: 0 }], ['k', { x: 10, y: 10 }]]))).toBe(2);
    expect(worldOf(scene, 'g')).toMatchObject({ x: 100, y: 0 });
    expect(worldOf(scene, 'k')).toMatchObject({ x: 10, y: 10 });
    // Run again, it has nothing to do.
    expect(applyLayout(scene, new Map([['g', { x: 100, y: 0 }], ['k', { x: 10, y: 10 }]]))).toBe(0);
  });

  it('lands a child named at its own place there where its parent\'s move already carried it', () => {
    // Poses stored as world: a moved parent carries its child by writing it.
    const scene = framed(IDENTITY_POSE_COMPOSITION);
    applyLayout(scene, new Map([['g', { x: 100, y: 0 }], ['k', { x: 10, y: 10 }]]));
    expect(worldOf(scene, 'k')).toMatchObject({ x: 10, y: 10 });
  });

  it('carries no descendant another gesture holds', () => {
    const scene = framed(IDENTITY_POSE_COMPOSITION);
    const out = layoutPoses(scene, new Map([['g', { x: 100, y: 0 }]]), undefined, (id) => id === 'k');
    expect(out.has('g')).toBe(true);
    expect(out.has('k')).toBe(false);
  });

  it('moves no held node the result names', () => {
    const scene = framed();
    expect([...layoutPoses(scene, new Map([['g', { x: 100, y: 0 }]]), undefined, (id) => id === 'g').keys()]).toEqual([]);
  });
});

describe('routes', () => {
  /** `chain()` plus `a → c`, which spans `b`'s rank, and a label on it. */
  function spanning(): { scene: Scene<Data, 'main', Rect>; long: string; label: string } {
    const scene = chain();
    const long = scene.add({
      kind: 'mark', layer: 'main',
      pose: { x: 0, y: 0, width: 0, height: 0 },
      data: { diagram: { from: {}, to: {} } },
      dependsOn: ['a', 'c'] as never,
    });
    const label = scene.add({
      kind: 'mark', layer: 'main',
      pose: { x: 0, y: 0, width: 60, height: 16 },
      data: { diagram: { label: { at: 'mid' } } },
      dependsOn: [long] as never,
    });
    return { scene, long, label };
  }
  const lay = (scene: Scene<Data, 'main', Rect>): number => {
    const graph = graphOf(scene);
    const plan = planOf(layered, graph);
    return applyLayout(scene, plan.moves, { routes: routesOf(graph, plan) });
  };
  const trait = (scene: Scene<Data, 'main', Rect>, id: string) =>
    (scene.get(id as never)!.data as { diagram: Record<string, unknown> }).diagram;
  /** Halfway along the label's rank, between the route's first two waypoints. */
  const roomOf = (scene: Scene<Data, 'main', Rect>, long: string) => {
    const [a, b] = trait(scene, long)['waypoints'] as { x: number; y: number }[];
    return { near: { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 }, laidOut: true };
  };

  it('routes a long edge round the rank it crosses, and marks the route layout\'s', () => {
    const { scene, long } = spanning();
    lay(scene);
    const edge = trait(scene, long);
    // Two a rank: the label's, then `b`'s.
    expect(edge['waypoints']).toHaveLength(4);
    expect(edge['laidOut']).toEqual(edge['waypoints']);
    // Beside `b`, not through it.
    const b = scene.get('b' as never)!.pose;
    const x = (edge['waypoints'] as { x: number }[])[2]!.x;
    expect(x < b.x || x > b.x + b.width).toBe(true);
  });

  it('stations the label in the room left for it', () => {
    const { scene, long, label } = spanning();
    lay(scene);
    expect(trait(scene, label)['label']).toEqual({ at: roomOf(scene, long) });
  });

  it('writes nothing on a second run', () => {
    const { scene } = spanning();
    lay(scene);
    const settled = scene.historyEntries().length;
    expect(lay(scene)).toBe(0);
    expect(scene.historyEntries().length).toBe(settled);
  });

  it('leaves a route someone edited, and the label on it, alone', () => {
    const { scene, long, label } = spanning();
    lay(scene);
    const room = roomOf(scene, long);
    const mine = [{ x: -400, y: 0 }];
    scene.update(long as never, { data: { diagram: { ...trait(scene, long), waypoints: mine } } });
    scene.setPose('a' as never, { x: 900, y: 900, width: 100, height: 40 });
    lay(scene);
    expect(trait(scene, long)['waypoints']).toEqual(mine);
    expect(trait(scene, label)['label']).toEqual({ at: room });
  });

  it('takes its route back off an edge that no longer spans a rank', () => {
    const { scene, long, label } = spanning();
    lay(scene);
    // Without `b → c`, `c` sits a rank after `a`; without its label, `a → c`
    // gets no rank of the label's own between them, and spans nothing.
    scene.remove(scene.renderOrderNodes().find((n) => {
      const deps = (n as { dependsOn?: unknown }).dependsOn;
      return Array.isArray(deps) && deps[0] === 'b' && deps[1] === 'c';
    })!.id);
    scene.remove(label as never);
    lay(scene);
    expect(trait(scene, long)['waypoints']).toBeUndefined();
    expect(trait(scene, long)['laidOut']).toBeUndefined();
  });

  it('leaves a locked layer alone rather than throwing', () => {
    const { scene, long } = spanning();
    scene.setLayerLocked('main', true);
    expect(lay(scene)).toBe(0);
    expect(trait(scene, long)['waypoints']).toBeUndefined();
    expect(scene.get('a' as never)!.pose).toMatchObject(START['a']!);
  });

  it('takes layered\'s routes back when a layout that routes nothing runs', () => {
    const { scene, long, label } = spanning();
    lay(scene);
    const graph = graphOf(scene);
    const plan = planOf(LAYOUTS['tree']!, graph);
    applyLayout(scene, plan.moves, { routes: routesOf(graph, plan) });
    expect(trait(scene, long)['waypoints']).toBeUndefined();
    expect(trait(scene, long)['laidOut']).toBeUndefined();
    expect(trait(scene, label)['label']).toEqual({ at: 'mid' });
  });

  it('stations only the first label on an edge, the one it left room for', () => {
    const { scene, long, label } = spanning();
    const second = scene.add({
      kind: 'mark', layer: 'main',
      pose: { x: 0, y: 0, width: 60, height: 16 },
      data: { diagram: { label: { at: 'mid' } } },
      dependsOn: [long] as never,
    });
    lay(scene);
    expect(trait(scene, label)['label']).toEqual({ at: roomOf(scene, long) });
    expect(trait(scene, second)['label']).toEqual({ at: 'mid' });
  });

  it('leaves an edge someone routed out of the ranks it crosses, so a re-run moves nothing', () => {
    // `s → t` is bent by hand at x 500, between `l` at 0 and `r` at 1000 in
    // the rank it crosses. Placement packs `r` in toward `l`, past 500, so a
    // bend counted as the edge's place there would reorder the next run.
    const scene = createScene<Data, 'main', Rect>({ systemLayers: [{ id: 'main' }] });
    const at = { s: [500, 0], l: [0, 200], r: [1000, 200], t: [500, 400] } as const;
    for (const [id, [x, y]] of Object.entries(at)) {
      scene.add({ id: id as never, kind: 'mark', layer: 'main', pose: { x, y, width: 100, height: 40 }, data: { diagram: {} } });
    }
    const edge = (from: string, to: string, waypoints?: { x: number; y: number }[]) => scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
      data: { diagram: { from: {}, to: {}, ...(waypoints ? { waypoints } : {}) } },
      dependsOn: [from, to] as never,
    });
    edge('s', 'l'); edge('s', 'r'); edge('l', 't'); edge('r', 't');
    edge('s', 't', [{ x: 550, y: 200 }, { x: 550, y: 240 }]);
    lay(scene);
    expect(lay(scene)).toBe(0);
  });

  it('leaves a label put at an end where it is', () => {
    const { scene, label } = spanning();
    scene.update(label as never, { data: { diagram: { label: { at: 'end' } } } });
    lay(scene);
    expect(trait(scene, label)['label']).toEqual({ at: 'end' });
  });
});

describe('createLayoutAction', () => {
  const run = (action: ReturnType<typeof createLayoutAction>, scene: unknown): void => {
    const invoker = action.invoker as { run: (deps: InvocationCtx['deps']) => void };
    invoker.run({ scene } as InvocationCtx['deps']);
  };

  it('lays the scene out through the named algorithm', () => {
    const scene = chain();
    run(createLayoutAction<Rect>({
      source: sceneParticipants(scene as never),
      algorithm: 'tree',
    }), scene);
    expect(scene.get('c' as never)!.pose.y).toBeGreaterThan(scene.get('a' as never)!.pose.y);
  });

  it('takes a layout of the consumer\'s own', () => {
    const scene = chain();
    run(createLayoutAction<Rect>({
      source: sceneParticipants(scene as never),
      algorithm: () => new Map([['a', { x: 42, y: 99 }]]),
    }), scene);
    expect(scene.get('a' as never)!.pose).toMatchObject({ x: 42, y: 99 });
  });

  it('does nothing without a scene dep', () => {
    const scene = chain();
    const action = createLayoutAction<Rect>({ source: sceneParticipants(scene as never) });
    expect(() => run(action, undefined)).not.toThrow();
    expect(scene.get('a' as never)!.pose.y).toBe(START['a']!.y);
  });

  it('is disabled where the layout would move nothing: no graph, one laid out already, or every participant locked', () => {
    const empty = createScene<Data, 'main', Rect>({ systemLayers: [{ id: 'main' }] });
    expect(createLayoutAction<Rect>({ source: sceneParticipants(empty as never) }).enabled!({ scene: empty } as never))
      .toBe(ActionDisabledReason.NotApplicable);

    const scene = chain();
    const action = createLayoutAction<Rect>({ source: sceneParticipants(scene as never) });
    expect(action.enabled!({ scene } as never)).toBe(true);
    run(action, scene);
    expect(action.enabled!({ scene } as never)).toBe(ActionDisabledReason.NotApplicable);
    const entries = scene.historyIndex();
    run(action, scene);
    expect(scene.historyIndex()).toBe(entries);

    const locked = chain();
    for (const node of [...locked.renderOrderNodes()]) locked.setLocked(node.id, true);
    expect(createLayoutAction<Rect>({ source: sceneParticipants(locked as never) }).enabled!({ scene: locked } as never))
      .toBe(ActionDisabledReason.NotApplicable);
  });

  it('is disabled after a layout whose places the translate wrote to within rounding', () => {
    const scene = chain();
    const action = createLayoutAction<Rect>({
      source: sceneParticipants(scene as never),
      algorithm: () => new Map([['a', { x: 0.1, y: 0.3 }]]),
    });
    run(action, scene);
    expect(scene.get('a' as never)!.pose.x).not.toBe(0.1);
    expect(action.enabled!({ scene } as never)).toBe(ActionDisabledReason.NotApplicable);
  });

  it('runs the layout once for any number of enabled reads and the run after them, and again once the scene changes', () => {
    const scene = chain();
    const algorithm = vi.fn(() => new Map([['a', { x: 42, y: 99 }]]));
    const action = createLayoutAction<Rect>({ source: sceneParticipants(scene as never), algorithm });
    for (let i = 0; i < 3; i++) expect(action.enabled!({ scene } as never)).toBe(true);
    run(action, scene);
    expect(algorithm).toHaveBeenCalledTimes(1);
    expect(action.enabled!({ scene } as never)).toBe(ActionDisabledReason.NotApplicable);
    scene.setPose('a' as never, { x: 0, y: 0, width: 100, height: 40 });
    expect(action.enabled!({ scene } as never)).toBe(true);
    expect(algorithm).toHaveBeenCalledTimes(3);
  });

  it('ships layered, tree, force, chain, radial, and grid under stable keys', () => {
    expect(Object.keys(LAYOUTS).sort()).toEqual(['chain', 'force', 'grid', 'layered', 'radial', 'tree']);
  });
});
