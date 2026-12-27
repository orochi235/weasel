import { describe, expect, it } from 'vitest';
import { createScene, type RectPose, type Scene } from '@weasel-js/core';
import { EDGE_DERIVE_PATH, withDiagramRegistry } from '../edge';
import { installAvoidRouting } from './install';

type AvoidScene = Scene<unknown, 'main', RectPose>;

const box = (id: string, x: number, y: number, width = 100, height = 60) =>
  ({ id: id as never, kind: 'mark' as const, layer: 'main' as const, pose: { x, y, width, height }, data: { diagram: {} } });

describe('the avoid follower’s first frame of a drag', () => {
  it('previews the connector as the scene holds it now, not as a drag before left it', () => {
    const scene: AvoidScene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      registry: withDiagramRegistry(),
      initial: [box('a', 0, 0), box('b', 400, 0), {
        id: 'ab', kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
        data: { diagram: { from: {}, to: {}, router: 'avoid', route: [] } },
        dependsOn: ['a', 'b'], derivePath: EDGE_DERIVE_PATH,
      }] as never,
    });
    const { follower } = installAvoidRouting(scene, { frameBudgetMs: Infinity });
    const frame = new Map([['b', { x: 400, y: 200, width: 100, height: 60 }]]);
    follower.begin?.();
    expect(follower.preview(frame, new Map()).map((p) => p.id)).toEqual(['ab']);
    // That drag is cancelled; the connector is restyled; the next drag's first frame lands where the last one did.
    const node = scene.get('ab' as never)!;
    scene.update('ab' as never, { data: { ...(node.data as object), stroke: { width: 3 } } });
    follower.begin?.();
    const shown = follower.preview(frame, new Map()).find((p) => p.id === 'ab')!;
    expect((shown.data as { stroke?: unknown }).stroke).toEqual({ width: 3 });
  });

  it('previews again when a resize keeps the top-left corner but moves the far edges', () => {
    const scene: AvoidScene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      registry: withDiagramRegistry(),
      initial: [box('a', 0, 0), box('b', 400, 0), {
        id: 'ab', kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
        data: { diagram: { from: {}, to: {}, router: 'avoid', route: [] } },
        dependsOn: ['a', 'b'], derivePath: EDGE_DERIVE_PATH,
      }] as never,
    });
    const { follower } = installAvoidRouting(scene, { frameBudgetMs: Infinity });
    follower.begin?.();
    const first = follower.preview(new Map([['b', { x: 400, y: 200, width: 100, height: 60 }]]), new Map());
    const grown = follower.preview(new Map([['b', { x: 400, y: 200, width: 100, height: 400 }]]), new Map());
    expect(grown).not.toBe(first);
  });

  it('refreshes changed waypoints and keeps other preview data when reusing a route', () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      registry: withDiagramRegistry(),
      initial: [box('a', 0, 0), box('b', 400, 0), {
        id: 'ab', kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
        data: { diagram: { from: {}, to: {}, router: 'avoid' } },
        dependsOn: ['a', 'b'], derivePath: EDGE_DERIVE_PATH,
      }] as never,
    });
    const { follower } = installAvoidRouting(scene, { frameBudgetMs: Infinity });
    const frame = new Map([['b', { x: 400, y: 200, width: 100, height: 60 }]]);
    const preview = (y: number, width: number) => {
      const data = { stroke: { width }, diagram: { from: {}, to: {}, router: 'avoid', waypoints: [{ x: 250, y }] } };
      return follower.preview(frame, new Map([['ab', data]]))[0]?.data;
    };
    follower.begin?.();
    expect(preview(100, 1)).toMatchObject({ diagram: { route: expect.arrayContaining([{ x: 250, y: 100 }]) } });
    expect(preview(140, 2)).toMatchObject({ diagram: { route: expect.arrayContaining([{ x: 250, y: 140 }]) } });
    expect(preview(140, 3)).toMatchObject({
      stroke: { width: 3 },
      diagram: { route: expect.arrayContaining([{ x: 250, y: 140 }]) },
    });
  });

  it('routes again on a still frame once an edit elsewhere has changed the scene or locked the connector', () => {
    const scene: AvoidScene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      registry: withDiagramRegistry(),
      initial: [box('a', 0, 0), box('b', 400, 0), {
        id: 'ab', kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
        data: { diagram: { from: { port: 'e' }, to: { port: 'w' }, router: 'avoid', route: [] } },
        dependsOn: ['a', 'b'], derivePath: EDGE_DERIVE_PATH,
      }] as never,
    });
    const { follower } = installAvoidRouting(scene, { frameBudgetMs: Infinity });
    const frame = new Map([['b', { x: 500, y: 0, width: 100, height: 60 }]]);
    const shown = () => follower.preview(frame, new Map()).find((p) => p.id === 'ab')?.data as { diagram: { route: unknown[] } } | undefined;
    follower.begin?.();
    expect(shown()!.diagram.route).toEqual([]);
    scene.add(box('wall', 250, -100, 60, 260) as never);
    expect(shown()!.diagram.route.length).toBeGreaterThan(0);
    scene.setLocked('ab' as never, true);
    expect(shown()).toBeUndefined();
  });
});
