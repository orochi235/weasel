import { describe, expect, it } from 'vitest';
import { RECT_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import { asNodeId } from 'core/scene/types';
import { createScene } from 'core/scene/scene';
import { buildSceneViewCommands } from './sceneViewRender';
import { defaultDrawOne } from '../nodeDraw/defaultDrawOne';
import { scenePickSource } from '../picking/scenePickSource';
import { sceneShownToPose } from '../nodeDraw/derivedPath';
import { nodeAsShown } from 'core/scene/nodeState/nodeAsShown';
import type { DrawCommand } from '@weasel-js/renderer';
import { boundsOfPath, linePath, type Path } from '@weasel-js/geom';

type Layer = 'main';
interface Data { label: string }
const POSE = { x: 0, y: 0, width: 10, height: 10 };
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function setup() {
  const scene = createScene<Data, Layer>({ systemLayers: [{ id: 'main' }] });
  const id = scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { label: 'a' } });
  return { scene, id };
}

/** Every pose `drawOne` was called with, in walk order. */
function posesSeen(scene: ReturnType<typeof setup>['scene']): { x: number; y: number }[] {
  const seen: { x: number; y: number }[] = [];
  buildSceneViewCommands(scene, VIEW, (_node, pose) => {
    seen.push(pose as { x: number; y: number });
    return [];
  });
  return seen;
}

describe('buildSceneViewCommands — overrides', () => {
  it('resolves a proposed connector against proposed endpoints', () => {
    const { scene } = setup();
    const hold = scene.overrides.hold();
    const path = linePath({ x: 10, y: 0 }, { x: 50, y: 0 });
    hold.show([], [
      { id: 'a', kind: 'mark', layer: 'main', pose: { ...POSE, x: 10 }, data: { label: 'a' } },
      { id: 'b', kind: 'mark', layer: 'main', pose: { ...POSE, x: 50 }, data: { label: 'b' } },
      { id: 'edge', kind: 'mark', layer: 'main', pose: POSE, data: { label: 'edge' },
        dependsOn: [asNodeId('a'), asNodeId('b')], derivePath: (_node: unknown, deps: readonly unknown[]) => deps.every(Boolean) ? path : null },
    ]);
    const drawn: (Path | null | undefined)[] = [];
    buildSceneViewCommands(scene, VIEW, (node, _pose, _view, ctx) => {
      if (node.data.label === 'edge') drawn.push(ctx?.derivedPath);
      return [];
    });
    expect(drawn).toEqual([path]);
  });

  it('derives a proposed envelope from its children in a composing scene', () => {
    const scene = createScene<Data, Layer, typeof POSE>({
      systemLayers: [{ id: 'main' }], composition: RECT_POSE_COMPOSITION,
    });
    const parent = scene.add({ kind: 'group', layer: 'main', pose: { ...POSE, x: 100 }, data: { label: 'container' } });
    scene.overrides.hold().show([], [
      { id: 'envelope', kind: 'group', layer: 'main', parent, pose: POSE, data: { label: 'envelope' },
        dependsOn: 'children', derivePose: (_node, [child]) => child?.pose ?? null },
      { id: 'kid', kind: 'mark', layer: 'main', parent: 'envelope', pose: { ...POSE, x: 10 }, data: { label: 'kid' } },
    ]);
    const poses = new Map<string, number>();
    buildSceneViewCommands(scene, VIEW, (node, pose) => {
      poses.set(node.data.label, pose.x);
      return [];
    });
    expect(poses.get('envelope')).toBe(110);
    expect(poses.get('kid')).toBe(110);
  });

  it('passes shown data to the copying container', () => {
    const scene = createScene<{ offset: number }, Layer, typeof POSE>({ systemLayers: [{ id: 'main' }] });
    const seen: number[] = [];
    const parent = scene.add({
      kind: 'group', layer: 'main', pose: POSE, data: { offset: 100 },
      copiesFromPose: (_pose, node) => {
        seen.push(node.data.offset);
        return [[1, 0, 0, 1, node.data.offset, 0]];
      },
    });
    scene.add({ kind: 'mark', layer: 'main', parent, pose: POSE, data: { offset: 0 } });
    scene.overrides.set(parent, { data: () => ({ offset: 200 }) });
    buildSceneViewCommands(scene, VIEW, () => []);
    expect(seen).toEqual([200]);
  });

  it('paints the document pose with no override', () => {
    const { scene } = setup();
    expect(posesSeen(scene)).toEqual([POSE]);
  });

  it('paints the override pose when there is one', () => {
    const { scene, id } = setup();
    scene.overrides.set(id, { pose: { x: 60, y: 70, width: 10, height: 10 } });
    expect(posesSeen(scene)).toEqual([{ x: 60, y: 70, width: 10, height: 10 }]);
  });

  it('multiplies the override alpha into alphaFor rather than replacing it', () => {
    const { scene, id } = setup();
    scene.overrides.set(id, { alpha: 0.5 });

    const alphas: number[] = [];
    const collect = (cmd: DrawCommand): void => {
      const g = cmd as { kind: string; alpha?: number; children?: DrawCommand[] };
      if (typeof g.alpha === 'number') alphas.push(g.alpha);
      for (const child of g.children ?? []) collect(child);
    };
    const cmds = buildSceneViewCommands(
      scene,
      VIEW,
      () => [{ kind: 'rect', x: 0, y: 0, width: 1, height: 1, fill: { color: '#000' } } as unknown as DrawCommand],
      undefined,
      () => 0.4,
    );
    for (const cmd of cmds) collect(cmd);

    expect(alphas).toContain(0.2);
  });

  it.each([
    ['', false],
    [' beside a data override', true],
  ])('recomputes a memoized painter after an in-place mutation is committed%s', (_name, withData) => {
    const scene = createScene<{ shape: string; fill: { paint: { color: string } } }, Layer>({
      systemLayers: [{ id: 'main' }],
    });
    const id = scene.add({
      kind: 'mark', layer: 'main', pose: POSE,
      data: { shape: 'ellipse', fill: { paint: { color: '#abc' } } },
    });
    const shapeX = (): number | undefined => {
      let x: number | undefined;
      const find = (cmd: DrawCommand): void => {
        const c = cmd as { kind: string; path?: Path; children?: DrawCommand[] };
        if (c.kind === 'path' && c.path) x = boundsOfPath(c.path).x;
        for (const child of c.children ?? []) find(child);
      };
      for (const cmd of buildSceneViewCommands(scene, VIEW, defaultDrawOne)) find(cmd);
      return x;
    };
    const buffer = { x: 0, y: 0, width: 10, height: 10 };
    scene.overrides.set(id, withData ? { pose: buffer, data: (d) => ({ ...d, fill: { paint: { color: '#def' } } }) } : { pose: buffer });

    expect(shapeX()).toBeCloseTo(0);

    buffer.x = 120;
    scene.overrides.commit();

    expect(shapeX()).toBeCloseTo(120);
  });

  describe('a data override', () => {
    /** Every label `drawOne` was handed, in walk order. */
    const labelsSeen = (scene: ReturnType<typeof setup>['scene']): string[] => {
      const seen: string[] = [];
      buildSceneViewCommands(scene, VIEW, (node) => {
        seen.push((node.data as Data).label);
        return [];
      });
      return seen;
    };

    it('paints the data it shows, leaving the stored data alone', () => {
      const { scene, id } = setup();
      scene.overrides.set(id, { data: (d) => ({ ...d, label: `${d.label}!` }) });
      expect(labelsSeen(scene)).toEqual(['a!']);
      expect(scene.get(id)!.data.label).toBe('a');
    });

    it('shows a recorded write made while it is installed', () => {
      const { scene, id } = setup();
      scene.overrides.set(id, { data: (d) => ({ ...d, label: `${d.label}!` }) });
      scene.update(id, { data: { label: 'b' } });
      expect(labelsSeen(scene)).toEqual(['b!']);
    });

    it('applies once to a copy of a shown node, however it was copied', () => {
      const { scene, id } = setup();
      scene.overrides.set(id, { data: (d) => ({ ...d, label: `${d.label}!` }) });
      const shown = nodeAsShown(scene.overrides, scene.get(id)!);
      expect(nodeAsShown(scene.overrides, { ...shown, pose: { x: 1, y: 1, width: 1, height: 1 } }).data.label).toBe('a!');
      const handed: string[] = [];
      sceneShownToPose(scene, (n) => {
        handed.push(nodeAsShown(scene.overrides, n).data.label);
        return n.pose;
      })(scene.get(id)!);
      expect(handed).toEqual(['a!']);
    });

    it('hands picking the node as it shows', () => {
      const { scene, id } = setup();
      scene.overrides.set(id, { data: () => ({ label: 'shown' }) });
      expect(scenePickSource(scene).order().map((n) => (n as { data?: Data }).data?.label)).toEqual(['shown']);
    });
  });
});
