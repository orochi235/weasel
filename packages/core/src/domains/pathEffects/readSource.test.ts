import { describe, it, expect } from 'vitest';
import { boundsOfPath, pathFromD, rectPath } from '@weasel-js/geom';
import { INHERIT } from '@weasel-js/paint';
import { sceneDepLookup } from 'canvas/nodeDraw/derivedPath';
import { derivedDepOf } from 'core/scene/posing/effectivePose';
import { operandOf } from 'core/scene/derived/booleanOfChildren';
import { createScene } from 'core/scene/scene';
import { RIGID_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import { asNodeId, type RectPose } from 'core/scene/types';
import { nodeShapesOf } from 'canvas/shapeTrait/nodeShapeRegistry';
import type { EffectItem } from 'core/scene/pathEffects/source';
import { effectParts } from 'core/scene/pathEffects/effects';
import { readEffectSource } from './readSource';

const BOX = { x: 0, y: 0, width: 100, height: 20 };
const RED = { paint: { kind: 'solid', color: '#f00' } } as const;
const BLUE = { color: '#00f', width: 2 } as const;
const BAR = pathFromD('M0 0 L1 0 L1 1 Z');

describe('readEffectSource', () => {
  it('reads a turned derived outline in the same frame as a boolean operand', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const source = scene.add({ kind: 'mark', layer: 'main', pose: BOX, data: {} });
    const id = scene.add({
      kind: 'mark', layer: 'main', pose: { ...BOX, rotation: Math.PI / 2 }, data: {},
      dependsOn: [source], derivePath: () => rectPath(0, 0, BOX.width, BOX.height),
    });
    for (const dep of [derivedDepOf(scene, id), sceneDepLookup(scene)(id)]) {
      const effect = readEffectSource(dep!);
      const outline = operandOf(dep!);
      for (const path of [effect?.world, outline]) {
        const bounds = boundsOfPath(path!);
        expect(bounds.width).toBeCloseTo(BOX.height);
        expect(bounds.height).toBeCloseTo(BOX.width);
      }
    }
  });

  it('applies only the own turn when the painted dependencies already include a parent turn', () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION,
    });
    const parent = scene.add({ kind: 'group', layer: 'main', pose: { ...BOX, rotation: Math.PI / 2 }, data: {} });
    const source = scene.add({ kind: 'mark', layer: 'main', parent, pose: BOX, data: {} });
    const id = scene.add({
      kind: 'mark', layer: 'main', parent, pose: { ...BOX, rotation: Math.PI / 2 }, data: {},
      dependsOn: [source], derivePath: (_node, [dep]) => {
        const pose = dep!.pose;
        return pose.rotation ? rectPath(40, -40, 20, 100) : rectPath(0, 0, 100, 20);
      },
    });
    const dep = sceneDepLookup(scene)(id)!;
    for (const path of [readEffectSource(dep)?.world, operandOf(dep)]) {
      const bounds = boundsOfPath(path!);
      expect(bounds.width).toBeCloseTo(BOX.width);
      expect(bounds.height).toBeCloseTo(BOX.height);
    }
  });

  it("lays a source's items in the paint it inherits", () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      initial: [{ id: asNodeId('t'), kind: 'mark', layer: 'main', pose: BOX, data: { beads: 1, fill: INHERIT, stroke: INHERIT } }],
    });
    nodeShapesOf(scene).register({
      id: 'test:beads',
      matches: (n) => typeof n.data === 'object' && n.data !== null && 'beads' in n.data,
      paint: () => [],
      effectItems: (n): EffectItem[] => {
        const d = n.data as { fill: never; stroke: never };
        return [{ length: 1, middle: 0, parts: [{ path: BAR, fill: d.fill, stroke: d.stroke }] }];
      },
    });
    const t = scene.get(asNodeId('t'))!;
    const inherited = { fill: RED, stroke: BLUE };
    const source = readEffectSource({ node: t, pose: t.pose, path: null, scene, inherited } as never);
    expect(source?.items?.()[0]!.parts[0]).toMatchObject({ fill: RED, stroke: BLUE });
    const spine = { world: pathFromD('M0 0 L10 0'), fill: null, stroke: null };
    expect(effectParts({ kind: 'textAlong' }, [source, spine])).toHaveLength(1);
    expect(effectParts({ kind: 'roughen', size: 1 }, [source])).toBeNull();
  });
});
