import { StrictMode, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { createScene, type RectPose, type Scene, type TransformFollower } from '@weasel-js/core';
import { DepRegistryProvider, useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import type { DepRegistry } from '@weasel-js/routing';
import type { Point as Vec2 } from '@weasel-js/geom';
import { EDGE_DERIVE_PATH, withDiagramRegistry } from '../edge';
import type { DiagramEdge } from '../edgeTrait';
import { useAvoidRouting } from './useAvoidRouting';

type AvoidScene = Scene<unknown, 'main', RectPose>;

const box = (id: string, x: number, y: number, width = 100, height = 60) =>
  ({ id: id as never, kind: 'mark' as const, layer: 'main' as const, pose: { x, y, width, height }, data: { diagram: {} } });

/** Two boxes and a connector between them, with the scene's edit passes counted as they are added and removed. */
function load() {
  const scene: AvoidScene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    registry: withDiagramRegistry(),
    initial: [box('a', 0, 0), box('b', 400, 0), {
      id: 'ab', kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
      data: { diagram: { from: {}, to: {}, router: 'avoid', route: [] } },
      dependsOn: ['a', 'b'], derivePath: EDGE_DERIVE_PATH,
    }] as never,
  });
  const passes = { live: 0, added: 0 };
  const add = scene.addEditPass.bind(scene);
  scene.addEditPass = ((pass: never, opts: never) => {
    const remove = add(pass, opts);
    passes.live++;
    passes.added++;
    return () => {
      passes.live--;
      remove();
    };
  }) as typeof scene.addEditPass;
  return { scene, passes };
}

function Host({ scene, scale, onRegistry }: { scene: AvoidScene; scale?: number; onRegistry: (r: DepRegistry) => void }) {
  useAvoidRouting(scene, { frameBudgetMs: Infinity });
  useDepSource('view', () => (scale === undefined ? undefined : { get: () => ({ x: 0, y: 0, scale: { x: scale, y: scale } }) }) as never);
  onRegistry(useDepRegistry());
  return null;
}

/** One canvas's worth of `useAvoidRouting`: its own dep registry, and the follower it registered there. */
function mount(scene: AvoidScene, opts: { scale?: number; wrap?: (n: ReactNode) => ReactNode } = {}) {
  let registry!: DepRegistry;
  const tree = <DepRegistryProvider><Host scene={scene} scale={opts.scale} onRegistry={(r) => { registry = r; }} /></DepRegistryProvider>;
  const view = render(opts.wrap ? opts.wrap(tree) : tree);
  const follower = (): TransformFollower => {
    const all = registry.get('transformFollowers') as readonly TransformFollower[] | undefined;
    expect(all?.length).toBe(1);
    return all![0]!;
  };
  return { follower, unmount: view.unmount };
}

const routeOf = (scene: AvoidScene) => (scene.get('ab' as never)!.data as { diagram: DiagramEdge }).diagram.route;

function previewOf(follower: TransformFollower, pose: RectPose): readonly Vec2[] | undefined {
  follower.begin?.();
  const shown = follower.preview(new Map([['b', pose]]), new Map()).find((p) => p.id === 'ab');
  return (shown?.data as { diagram: DiagramEdge } | undefined)?.diagram.route;
}

const DOWN: RectPose = { x: 400, y: 200, width: 100, height: 60 };

describe('useAvoidRouting on two canvases showing one scene', () => {
  it('installs one edit pass, and a drag through either canvas’s follower previews the route the commit writes', () => {
    const { scene, passes } = load();
    const main = mount(scene);
    const overview = mount(scene);
    expect(passes.live).toBe(1);
    const fromMain = previewOf(main.follower(), DOWN);
    const fromOverview = previewOf(overview.follower(), DOWN);
    expect(fromMain?.length).toBeGreaterThan(0);
    expect(fromOverview).toEqual(fromMain);
    const depth = scene.historyEntries().length;
    scene.setPose('b' as never, DOWN);
    expect(scene.historyEntries().length).toBe(depth + 1);
    expect(routeOf(scene)).toEqual(fromMain);
  });

  it('leaves the other canvas routing when either unmounts, and removes the pass with the last', () => {
    for (const first of ['main', 'overview'] as const) {
      const { scene, passes } = load();
      const canvases = { main: mount(scene), overview: mount(scene) };
      const left = canvases[first === 'main' ? 'overview' : 'main'];
      canvases[first].unmount();
      expect(passes.live).toBe(1);
      const shown = previewOf(left.follower(), DOWN);
      expect(shown?.length).toBeGreaterThan(0);
      scene.setPose('b' as never, DOWN);
      expect(routeOf(scene)).toEqual(shown);
      left.unmount();
      expect(passes.live).toBe(0);
      const routed = routeOf(scene);
      scene.setPose('b' as never, { x: 400, y: -300, width: 100, height: 60 });
      expect(routeOf(scene)).toEqual(routed);
    }
  });

  it('gives each canvas’s follower the pixel size of its own view', () => {
    const { scene } = load();
    const fine = mount(scene, { scale: 1 });
    const coarse = mount(scene, { scale: 0.001 });
    const step = (follower: TransformFollower) => {
      follower.begin?.();
      const at = (x: number) => (follower.preview(new Map([['b', { ...DOWN, x }]]), new Map())[0]?.data as { diagram: DiagramEdge }).diagram.route;
      return [at(400), at(450)] as const;
    };
    const [fineFrom, fineTo] = step(fine.follower());
    expect(fineTo).not.toEqual(fineFrom);
    // A 50-unit move is under one of the coarse canvas's pixels (1000 units), so its follower keeps the last frame's route.
    const [coarseFrom, coarseTo] = step(coarse.follower());
    expect(coarseTo).toEqual(coarseFrom);
  });

  it('keeps one pass through StrictMode’s second mount and a scene change', () => {
    const one = load();
    const two = load();
    let registry!: DepRegistry;
    const tree = (scene: AvoidScene) => (
      <StrictMode><DepRegistryProvider><Host scene={scene} onRegistry={(r) => { registry = r; }} /></DepRegistryProvider></StrictMode>
    );
    const view = render(tree(one.scene));
    expect(one.passes.live).toBe(1);
    view.rerender(tree(two.scene));
    expect([one.passes.live, two.passes.live]).toEqual([0, 1]);
    const follower = (registry.get('transformFollowers') as readonly TransformFollower[])[0]!;
    const shown = previewOf(follower, DOWN);
    two.scene.setPose('b' as never, DOWN);
    expect(routeOf(two.scene)).toEqual(shown);
    view.unmount();
    expect(two.passes.live).toBe(0);
  });
});
