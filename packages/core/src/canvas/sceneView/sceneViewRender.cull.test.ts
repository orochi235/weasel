import { describe, expect, it, vi } from 'vitest';
import { createScene } from 'core/scene/scene';
import { blur, type DrawCommand } from '@weasel-js/renderer';
import { buildSceneViewCommands, sceneViewFrame } from './sceneViewRender';
import { defaultDrawOne, defaultPaintBounds } from '../nodeDraw/defaultDrawOne';
import { translate } from '@weasel-js/geom';
import { OUTPUT_GRID_KEY } from 'core/scene/poseWrites/outputGrid';

type Pose = { x: number; y: number; width: number; height: number };

function world() {
  const scene = createScene<{ shape: 'rect' }, 'bg', Pose>({ systemLayers: [{ id: 'bg' }] });
  const inside = scene.add({ kind: 'mark', layer: 'bg', pose: { x: 50, y: 50, width: 20, height: 20 }, data: { shape: 'rect' } });
  const far = scene.add({ kind: 'mark', layer: 'bg', pose: { x: 5000, y: 50, width: 20, height: 20 }, data: { shape: 'rect' } });
  const drawOne = vi.fn(defaultDrawOne) as unknown as typeof defaultDrawOne;
  const painted = () => (drawOne as unknown as ReturnType<typeof vi.fn>).mock.calls.map(([n]) => (n as { id: string }).id);
  return { scene, inside, far, drawOne, painted };
}

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const FILL = { paint: { color: '#000' } };
const EXTRA: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 9000, y: 0, width: 1, height: 1 } };

describe('buildSceneViewCommands — cull', () => {
  it('does not paint a node its paint bounds put outside the view, and keeps extras', () => {
    const { scene, inside, drawOne, painted } = world();
    const [root] = buildSceneViewCommands(
      scene, VIEW, drawOne, [EXTRA], undefined, undefined, undefined,
      { width: 400, height: 300, dpr: 1, paintBounds: defaultPaintBounds },
    );
    expect(painted()).toEqual([inside]);
    expect((root as { children: DrawCommand[] }).children).toContain(EXTRA);
  });

  it('culls a node by the pose its output grid draws it at', () => {
    const scene = createScene<{ shape: 'rect' }, 'bg', Pose>({
      systemLayers: [{ id: 'bg' }],
      // Draws every node 40 units left of where it is stored.
      quantize: { drawn: ({ pose }) => ({ ...pose, x: pose.x - 40 }) },
      doc: { [OUTPUT_GRID_KEY]: { pitch: 1, origin: { x: 0, y: 0 } } },
    });
    const pulled = scene.add({ kind: 'mark', layer: 'bg', pose: { x: 410, y: 50, width: 20, height: 20 }, data: { shape: 'rect' } });
    const drawOne = vi.fn(defaultDrawOne) as unknown as typeof defaultDrawOne;
    buildSceneViewCommands(
      scene, VIEW, drawOne, undefined, undefined, undefined, undefined,
      { width: 400, height: 300, dpr: 1, paintBounds: defaultPaintBounds },
    );
    const painted = (drawOne as unknown as ReturnType<typeof vi.fn>).mock.calls;
    expect(painted.map(([n]) => (n as { id: string }).id)).toEqual([pulled]);
    expect(painted[0]![1]).toMatchObject({ x: 370 });
  });

  it('culls a node\'s own commands where its box runs off the view', () => {
    const scene = createScene<Record<string, never>, 'bg', Pose>({ systemLayers: [{ id: 'bg' }] });
    scene.add({ kind: 'mark', layer: 'bg', pose: { x: 350, y: 50, width: 400, height: 20 }, data: {} });
    scene.add({ kind: 'mark', layer: 'bg', pose: { x: 50, y: 50, width: 20, height: 20 }, data: {} });
    const bar = (x: number, p: Pose): DrawCommand => ({ kind: 'path', path: { kind: 'rect', x, y: p.y, width: 10, height: 10 }, fill: FILL });
    const drawOne = (_node: unknown, p: Pose): DrawCommand[] => [bar(p.x, p), bar(p.x + p.width - 10, p)];
    const count = (c: DrawCommand): number => (c.kind === 'group' ? c.children.reduce((n, k) => n + count(k), 0) : 1);
    const commands = buildSceneViewCommands(
      scene, VIEW, drawOne, undefined, undefined, undefined, undefined,
      { width: 400, height: 300, dpr: 1, paintBounds: (_n, p) => p },
    );
    expect(commands.reduce((n, c) => n + count(c), 0)).toBe(3);
  });

  it('culls the copies of a node that lies in the view', () => {
    const scene = createScene<{ shape: 'rect'; fill: typeof FILL }, 'bg', Pose>({ systemLayers: [{ id: 'bg' }] });
    const group = scene.add({ kind: 'group', layer: 'bg', pose: { x: 0, y: 0, width: 100, height: 100 }, data: {} as never, copiesFromPose: () => [translate(5000, 0)] });
    scene.add({ kind: 'mark', layer: 'bg', parent: group, pose: { x: 10, y: 10, width: 20, height: 20 }, data: { shape: 'rect', fill: FILL } });
    const count = (c: DrawCommand): number => (c.kind === 'group' ? c.children.reduce((n, k) => n + count(k), 0) : 1);
    const [root] = buildSceneViewCommands(
      scene, VIEW, defaultDrawOne, undefined, undefined, undefined, undefined,
      { width: 400, height: 300, dpr: 1, paintBounds: defaultPaintBounds },
    );
    expect(count(root!)).toBe(1);
  });

  it('paints every node when not asked to cull', () => {
    const { scene, inside, far, drawOne, painted } = world();
    buildSceneViewCommands(scene, VIEW, drawOne);
    expect(painted()).toEqual([inside, far]);
  });

  it('culls a blurred node by its reach at the density it paints at', () => {
    const scene = createScene<Record<string, never>, 'bg', Pose>({ systemLayers: [{ id: 'bg' }] });
    // 5 CSS pixels right of a 400-wide view; the blur reaches 6 device pixels.
    scene.add({ kind: 'mark', layer: 'bg', pose: { x: 405, y: 50, width: 20, height: 20 }, data: {} });
    const drawOne = (_node: unknown, p: Pose): DrawCommand[] => [{
      kind: 'group',
      effects: blur({ radius: 3 }),
      children: [{ kind: 'path', path: { kind: 'rect', x: p.x, y: p.y, width: p.width, height: p.height }, fill: FILL }],
    }];
    const blurs = (dpr: number): number => {
      let n = 0;
      const walk = (c: DrawCommand): void => {
        if (c.kind !== 'group') return;
        if (c.effects) n++;
        c.children.forEach(walk);
      };
      sceneViewFrame({ scene, view: VIEW, width: 400, height: 300, drawOne, cull: true, dpr }).forEach(walk);
      return n;
    };
    expect(blurs(1)).toBe(1);
    expect(blurs(2)).toBe(0);
  });
});
