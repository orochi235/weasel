import { describe, expect, it } from 'vitest';
import { commitOps, createScene, type RectPose } from '@weasel-js/core';
import type { ActionDeps } from '@weasel-js/routing';
import { withDiagramRegistry } from '../edge';
import { applyDiagramTheme } from '../theme/applyTheme';
import { forkTheme, setThemeValue } from '../theme/themeEdit';
import { DIAGRAM_THEMES } from '../theme/themes';
import { diagramScene } from '../fromData';
import { DIAGRAM_THEME_KEY, type DiagramTheme } from '../theme/types';
import { CONTAINER_STENCILS, addLane, containerBuild, lanesOf, releaseMembers } from './containerStencils';

const POOL = CONTAINER_STENCILS.find((s) => s.id === 'pool-rows')!;
const AT: RectPose = { x: 0, y: 0, width: 480, height: 240 };

function makeScene() {
  return createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() });
}

/** Paper with lane bodies told apart by their strokes; the shipped themes' share one. */
const STRIPED: DiagramTheme = {
  ...DIAGRAM_THEMES.paper!, id: 'striped',
  lane: {
    ...DIAGRAM_THEMES.paper!.lane,
    bodies: DIAGRAM_THEMES.paper!.lane.bodies.map((b, i) => ({
      ...b, stroke: ['#aa0000', '#00aa00'][i]!, text: ['#660000', '#006600'][i]!,
    })),
  },
};

const strokeOf = (scene: ReturnType<typeof makeScene>, id: string) =>
  (scene.get(id as never)!.data as { stroke: { paint: { color: string } } }).stroke.paint.color;
const fillOf = (scene: ReturnType<typeof makeScene>, id: string) =>
  (scene.get(id as never)!.data as { fill?: { paint: { color: string } } }).fill?.paint.color;

describe('containers in a theme', () => {
  it('builds a pool in the lane colors it is given: the header, then each lane body in turn', () => {
    const scene = makeScene();
    const { lane } = DIAGRAM_THEMES.paper!;
    let n = 0;
    const built = containerBuild(POOL, AT, { layer: 'main', newId: () => `p${n++}`, laneStyles: lane });
    commitOps({ scene } as unknown as ActionDeps, built.ops, 'Insert');
    expect(fillOf(scene, built.id)).toBe(lane.header.fill);
    const lanes = lanesOf(scene as never, built.id);
    expect(lanes).toHaveLength(2);
    // A lane draws no fill of its own; its stroke takes the body color.
    expect(lanes.map((id) => (scene.get(id)!.data as { stroke: { paint: { color: string } } }).stroke.paint.color))
      .toEqual([lane.bodies[0]!.stroke, lane.bodies[1 % lane.bodies.length]!.stroke]);
  });

  it('colors a lane added to a pool in a themed scene as a theme change would, in the same undo entry', () => {
    const scene = makeScene();
    let n = 0;
    const built = containerBuild(POOL, AT, { layer: 'main', newId: () => `p${n++}` });
    commitOps({ scene } as unknown as ActionDeps, built.ops, 'Insert');
    applyDiagramTheme(scene as never, DIAGRAM_THEMES.blueprint!);
    const entries = scene.historyIndex();
    const added = addLane(scene as never, built.id)!;
    expect(scene.historyIndex()).toBe(entries + 1);
    const before = JSON.stringify(scene.get(added as never)!.data);
    applyDiagramTheme(scene as never, DIAGRAM_THEMES.blueprint!);
    expect(JSON.stringify(scene.get(added as never)!.data)).toBe(before);
  });

  it('colors a lane added at the start of the stack by its place there, and restripes the lanes after it', () => {
    const scene = makeScene();
    let n = 0;
    const built = containerBuild(POOL, AT, { layer: 'main', newId: () => `p${n++}` });
    commitOps({ scene } as unknown as ActionDeps, built.ops, 'Insert');
    applyDiagramTheme(scene as never, STRIPED);
    addLane(scene as never, built.id, 0);
    const lanes = lanesOf(scene as never, built.id);
    const bodies = STRIPED.lane.bodies;
    expect(lanes.map((id) => strokeOf(scene, id))).toEqual(lanes.map((_, i) => bodies[i % bodies.length]!.stroke));
    expect(lanes.map((id) => fillOf(scene, id))).toEqual(lanes.map(() => undefined));
  });

  it('leaves a locked lane before the one it adds unwritten, title and all', () => {
    const scene = makeScene();
    let n = 0;
    const built = containerBuild(POOL, AT, { layer: 'main', newId: () => `p${n++}` });
    commitOps({ scene } as unknown as ActionDeps, built.ops, 'Insert');
    applyDiagramTheme(scene as never, DIAGRAM_THEMES.paper!);
    const [first] = lanesOf(scene as never, built.id);
    const own = scene.get(first!)!.data as { stroke: { paint: { color: string } } };
    scene.update(first!, { data: { ...own, stroke: { ...own.stroke, paint: { ...own.stroke.paint, color: '#123456' } } } } as never);
    scene.setLocked(first!, true);
    const data = scene.get(first!)!.data;
    const titleData = scene.get(`${first}/title` as never)!.data;
    expect(addLane(scene as never, built.id)).not.toBeNull();
    expect(scene.get(first!)!.data).toBe(data);
    expect(scene.get(`${first}/title` as never)!.data).toBe(titleData);
  });

  it('restripes the remaining lanes and titles when the first lane is released', () => {
    const scene = makeScene();
    let n = 0;
    const built = containerBuild(POOL, AT, { layer: 'main', newId: () => `p${n++}` });
    commitOps({ scene } as unknown as ActionDeps, built.ops, 'Insert');
    applyDiagramTheme(scene as never, STRIPED);
    addLane(scene as never, built.id);
    const [first, ...remaining] = lanesOf(scene as never, built.id);
    const styles = (ids: readonly string[]) => ids.map((id) => [strokeOf(scene, id), fillOf(scene, `${id}/title`)]);
    const before = styles(lanesOf(scene as never, built.id));
    releaseMembers(scene as never, first!);
    expect(styles(remaining)).toEqual(before.slice(0, 2));
    scene.undo();
    expect(styles(lanesOf(scene as never, built.id))).toEqual(before);
  });

  it('restripes the lanes after one added with a style of its own', () => {
    const scene = makeScene();
    let n = 0;
    const built = containerBuild(POOL, AT, { layer: 'main', newId: () => `p${n++}` });
    commitOps({ scene } as unknown as ActionDeps, built.ops, 'Insert');
    applyDiagramTheme(scene as never, STRIPED);
    const added = addLane(scene as never, built.id, 0, { fill: '#ff0000', stroke: '#00ff00', text: '#0000ff' })!;
    const later = lanesOf(scene as never, built.id).filter((id) => id !== added);
    const bodies = STRIPED.lane.bodies;
    expect(later.map((id) => strokeOf(scene, id))).toEqual(later.map((_, i) => bodies[(i + 1) % bodies.length]!.stroke));
    expect(strokeOf(scene, added)).toBe('#00ff00');
  });

  it('leaves a pool built in a theme as it is when that theme is applied', () => {
    const paper = DIAGRAM_THEMES.paper!;
    const specs = diagramScene({
      nodes: [{ id: 'n', lines: ['n'] }], edges: [],
      containers: [{ id: 'p', role: 'pool', label: 'Pool', lanes: [{ id: 'l1', label: 'One', members: ['n'] }, { id: 'l2', label: 'Two' }] }],
    }, { theme: paper });
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), initial: specs as never });
    scene.doc.set(DIAGRAM_THEME_KEY, 'paper');
    const before = new Map(scene.renderOrderNodes().map((n) => [n.id, n.data]));
    applyDiagramTheme(scene, paper);
    expect(new Map(scene.renderOrderNodes().map((n) => [n.id, n.data]))).toEqual(before);
  });

  it('keeps region titles at 13px in a theme of another size, and moves a cluster title', () => {
    const at12 = DIAGRAM_THEMES.paper!;
    const at16 = setThemeValue(forkTheme(at12), ['font', 'size'], 16);
    const build = (theme: DiagramTheme) => {
      const scene = createScene<unknown, 'main', RectPose>({
        systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(),
        initial: diagramScene({
          nodes: [{ id: 'n' }, { id: 'm' }, { id: 'k' }], edges: [],
          clusters: [{ id: 'g', members: ['k'], label: 'Cluster' }],
          containers: [
            { id: 'c', role: 'container', label: 'Container', members: ['m'] },
            { id: 'p', role: 'pool', label: 'Pool', lanes: [{ id: 'l1', label: 'One', members: ['n'] }] },
          ],
        }, { theme }) as never,
      });
      scene.doc.set(DIAGRAM_THEME_KEY, theme);
      return scene;
    };
    const titles = (scene: ReturnType<typeof build>) => Object.fromEntries(scene.renderOrderNodes()
      .map((n) => n.data as { text?: string; style?: { fontSize: number } })
      .filter((d) => ['Container', 'Pool', 'One', 'Cluster'].includes(d.text ?? '')).map((d) => [d.text, d.style!.fontSize]));
    const scene = build(at12);
    const cluster = titles(scene).Cluster!;
    applyDiagramTheme(scene, at16);
    expect(titles(scene)).toEqual({ Container: 13, Pool: 13, One: 13, Cluster: cluster + 4 });
    expect(titles(scene)).toEqual(titles(build(at16)));
  });

  it('drops the fill an earlier theme change gave a lane', () => {
    const scene = makeScene();
    let n = 0;
    const built = containerBuild(POOL, AT, { layer: 'main', newId: () => `p${n++}` });
    commitOps({ scene } as unknown as ActionDeps, built.ops, 'Insert');
    const [first] = lanesOf(scene as never, built.id);
    scene.update(first!, { data: { ...scene.get(first!)!.data, fill: { paint: { color: '#ffffff' } } } });
    applyDiagramTheme(scene as never, DIAGRAM_THEMES.paper!);
    expect(fillOf(scene, first!)).toBeUndefined();
  });
});
