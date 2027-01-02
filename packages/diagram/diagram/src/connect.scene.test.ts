import { describe, it, expect, vi } from 'vitest';
import { createScene, pageRunOf, type Scene } from '@weasel-js/core';
import type { InvocationCtx } from '@weasel-js/routing';
import { commitEdgeToScene, DEFAULT_EDGE_STROKE } from './connect';
import { createConnectorTool } from './connectorTool';
import { DIAGRAM_EDGE, EDGE_DERIVE_PATH, ROUTERS, edgeDerivePath, withDiagramRegistry, type Router } from './edge';
import { diagramEdgeOf } from './edgeTrait';
import { pagedScene } from './offPage/pagedFixture';
import type { Port } from './types';

interface Data { diagram?: unknown }
interface Rect { x: number; y: number; width: number; height: number }

function sceneWithTwo(): Scene<Data, 'main', Rect> {
  const scene = createScene<Data, 'main', Rect>({ systemLayers: [{ id: 'main' }] });
  for (const [id, x] of [['a', 0], ['b', 300]] as const) {
    scene.add({
      id: id as never, kind: 'mark', layer: 'main',
      pose: { x, y: 0, width: 100, height: 40 }, data: { diagram: {} },
    });
  }
  return scene;
}

const from: Port = { id: 'e', nodeId: 'a', point: { x: 100, y: 20 }, normal: { x: 1, y: 0 } };
const to: Port = { id: 'w', nodeId: 'b', point: { x: 300, y: 20 }, normal: { x: -1, y: 0 } };

describe('commitEdgeToScene', () => {
  it('adds an edge that names both ends and depends on both nodes', () => {
    const scene = sceneWithTwo();
    commitEdgeToScene(
      { from, to, router: 'orthogonal' },
      { deps: { scene } } as unknown as InvocationCtx,
    );
    const edges = scene.renderOrderNodes().filter((n) => n.dependsOn !== undefined);
    expect(edges).toHaveLength(1);
    expect(edges[0]!.dependsOn).toEqual(['a', 'b']);
    expect(diagramEdgeOf(edges[0]!)).toEqual({
      from: { port: 'e' }, to: { port: 'w' }, router: 'orthogonal',
    });
  });

  it('leaves the new edge undoable in one step', () => {
    const scene = sceneWithTwo();
    const before = scene.renderOrderNodes().length;
    commitEdgeToScene({ from, to, router: 'straight' }, { deps: { scene } } as unknown as InvocationCtx);
    expect(scene.renderOrderNodes()).toHaveLength(before + 1);
    expect(scene.undo()).toBe(true);
    expect(scene.renderOrderNodes()).toHaveLength(before);
  });

  it('adds an edge in a paged scene to the page both ends are on, and one between pages to the page run', () => {
    const scene = pagedScene([
      { id: 'a', kind: 'mark', layer: 'main', pose: { x: 20, y: 20, width: 40, height: 30 }, data: { diagram: {} } },
      { id: 'b', kind: 'mark', layer: 'main', pose: { x: 120, y: 20, width: 40, height: 30 }, data: { diagram: {} } },
      { id: 'c', kind: 'mark', layer: 'main', pose: { x: 300, y: 20, width: 40, height: 30 }, data: { diagram: {} } },
    ]);
    const end = (nodeId: string) => ({ kind: 'body' as const, nodeId, point: { x: 0, y: 0 } });
    const ctx = { deps: { scene } } as unknown as InvocationCtx;
    commitEdgeToScene({ from: end('a'), to: end('b'), router: 'straight' }, ctx);
    commitEdgeToScene({ from: end('a'), to: end('c'), router: 'straight' }, ctx);
    const parents = scene.renderOrderNodes().filter((n) => n.dependsOn !== undefined).map((n) => n.parent);
    expect(parents).toEqual(['p1', pageRunOf(scene)]);
  });

  it('does nothing at all without a scene dep', () => {
    expect(() => commitEdgeToScene(
      { from, to, router: 'straight' },
      { deps: {} } as unknown as InvocationCtx,
    )).not.toThrow();
  });

  it('puts the edge on the layer its source node is on', () => {
    const scene = createScene<Data, 'main' | 'wires', Rect>({
      systemLayers: [{ id: 'main' }, { id: 'wires' }],
    });
    for (const [id, x] of [['a', 0], ['b', 300]] as const) {
      scene.add({
        id: id as never, kind: 'mark', layer: 'wires',
        pose: { x, y: 0, width: 100, height: 40 }, data: { diagram: {} },
      });
    }
    commitEdgeToScene({ from, to, router: 'straight' }, { deps: { scene } } as unknown as InvocationCtx);
    const edge = scene.renderOrderNodes().find((n) => n.dependsOn !== undefined)!;
    expect(edge.layer).toBe('wires');
  });

  it('gives the new edge a derivePath, so it paints', () => {
    // `dependsOn` alone makes an edge that re-resolves and draws nothing.
    const scene = sceneWithTwo();
    commitEdgeToScene({ from, to, router: 'straight' }, { deps: { scene } } as unknown as InvocationCtx);
    const edge = scene.renderOrderNodes().find((n) => n.dependsOn !== undefined)!;
    expect(edge.derivePath).toBe(EDGE_DERIVE_PATH);
  });

  it('round-trips the new edge through toJSON under its registry key', () => {
    // A function cannot be serialized, so the scene stores the key instead —
    // which it can only find through the registry the consumer wired.
    const scene = createScene<Data, 'main', Rect>({
      systemLayers: [{ id: 'main' }], registry: withDiagramRegistry<Rect>(),
    });
    for (const [id, x] of [['a', 0], ['b', 300]] as const) {
      scene.add({
        id: id as never, kind: 'mark', layer: 'main',
        pose: { x, y: 0, width: 100, height: 40 }, data: { diagram: {} },
      });
    }
    commitEdgeToScene({ from, to, router: 'straight' }, { deps: { scene } } as unknown as InvocationCtx);
    const serialized = scene.toJSON().nodes.find((n) => n.dependsOn !== undefined)!;
    expect(serialized.derivePathKey).toBe(DIAGRAM_EDGE);
  });

  it('writes a body end as an end naming no port, which routes to the facing port', () => {
    const scene = sceneWithTwo();
    commitEdgeToScene(
      { from, to: { kind: 'body', nodeId: 'b', point: { x: 350, y: 20 } }, router: 'straight' },
      { deps: { scene } } as unknown as InvocationCtx,
    );
    const edge = scene.renderOrderNodes().find((n) => n.dependsOn !== undefined)!;
    expect(edge.dependsOn).toEqual(['a', 'b']);
    expect(diagramEdgeOf(edge)!.to).toStrictEqual({});
    const deps = (['a', 'b'] as const).map((id) => {
      const node = scene.get(id as never)!;
      return { node, pose: node.pose };
    });
    const path = EDGE_DERIVE_PATH(edge, deps as never) as { coords: Float32Array };
    // `b`'s west side, the one facing `a`.
    expect([...path.coords].slice(-2)).toEqual([300, 20]);
  });

  it('draws the edge with DEFAULT_EDGE_STROKE, or with the stroke it is given', () => {
    const scene = sceneWithTwo();
    commitEdgeToScene({ from, to, router: 'straight' }, { deps: { scene } } as unknown as InvocationCtx);
    const stroke = { paint: { color: '#222' }, width: 1.5, markerEnd: 'arrow' as const };
    commitEdgeToScene({ from, to, router: 'straight' }, { deps: { scene } } as unknown as InvocationCtx, { stroke });
    const edges = scene.renderOrderNodes().filter((n) => n.dependsOn !== undefined);
    expect(edges.map((e) => (e.data as { stroke?: unknown }).stroke)).toEqual([DEFAULT_EDGE_STROKE, stroke]);
  });
});

describe('the connect action\'s edgeStroke option', () => {
  it.each([false, true])('reaches the default commit with source-specific defaults %s', (fromSource) => {
    const scene = sceneWithTwo();
    const participants = () => (['a', 'b'] as const).map((id) => ({ node: scene.get(id as never)!, pose: scene.get(id as never)!.pose }));
    const stroke = { paint: { color: '#333' }, width: 2 };
    const invoker = createConnectorTool<Rect>({
      participants,
      ...(fromSource ? {
        defaultsFrom: (from) => {
          expect(from.nodeId).toBe('a');
          return { router: 'straight', edgeStroke: stroke };
        },
      } : { edgeStroke: stroke }),
    }).actions![0]!.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const ctx = (x: number) => ({
      world: { x, y: 20 }, screen: { x, y: 20 }, modifiers: { alt: false, shift: false, meta: false, ctrl: false },
      deps: { scene }, drag: { start: { x: 50, y: 20 }, current: { x, y: 20 }, delta: { x: x - 50, y: 0 } },
    }) as unknown as InvocationCtx;
    const handle = invoker.start(ctx(50));
    handle.onMove!(ctx(350));
    if (fromSource) expect([...(handle.previewAdds?.() ?? [])][0]?.data).toMatchObject({ stroke });
    handle.onEnd!(ctx(350), 'commit');
    const edge = scene.renderOrderNodes().find((n) => n.dependsOn !== undefined)!;
    expect((edge.data as { stroke?: unknown }).stroke).toEqual(stroke);
    if (fromSource) expect(diagramEdgeOf(edge)?.router).toBe('straight');
  });
});

describe('the connect action\'s routers', () => {
  const wavy: Router = (req) => [req.from.point, { x: (req.from.point.x + req.to.point.x) / 2, y: 99 }, req.to.point];
  const routers = { ...ROUTERS, wavy };

  function connect(opts: Partial<Parameters<typeof createConnectorTool<Rect>>[0]>) {
    const scene = sceneWithTwo();
    const participants = () => (['a', 'b'] as const).map((id) => ({ node: scene.get(id as never)!, pose: scene.get(id as never)!.pose }));
    const invoker = createConnectorTool<Rect>({ participants, routers, router: 'wavy', ...opts }).actions![0]!.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const ctx = (x: number) => ({
      world: { x, y: 20 }, screen: { x, y: 20 }, modifiers: { alt: false, shift: false, meta: false, ctrl: false },
      deps: { scene }, drag: { start: { x: 50, y: 20 }, current: { x, y: 20 }, delta: { x: x - 50, y: 0 } },
    }) as unknown as InvocationCtx;
    const handle = invoker.start(ctx(50));
    handle.onMove!(ctx(350));
    handle.onEnd!(ctx(350), 'commit');
    return scene.renderOrderNodes().find((n) => n.dependsOn !== undefined)!;
  }

  it('commits an edge drawn with the edgeDerivePath it is given, as the preview drew it', () => {
    const derivePath = edgeDerivePath<Rect>({ routers });
    const edge = connect({ edgeDerivePath: derivePath });
    expect(edge.derivePath).toBe(derivePath);
    expect(diagramEdgeOf(edge)?.router).toBe('wavy');
  });

  it('warns in development when the commit cannot draw the routers the preview does', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      connect({ id: 'test.unmatchedRouters' });
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('edgeDerivePath'));
    } finally {
      warn.mockRestore();
    }
  });
});
