import { useMemo } from 'react';
import {
  asNodeId, RIGID_POSE_COMPOSITION, SceneCanvas, useScene, type GroupBoxData, type RectPose,
} from '@weasel-js/core';
import type { UnitScope } from '@weasel-js/quantity';
import { move, select, view } from '@weasel-js/editing/presets';
import { createGridPreset, sceneGridRegions } from '@weasel-js/guides';
import { solid, type Fill } from '@weasel-js/paint';
import { DemoStage } from './DemoStage';

interface Data extends GroupBoxData { fill?: Fill }

const ROOT: UnitScope = { system: { base: 'px', units: { px: 1 } } };
/** A millimeter is 4 px here. */
const MM: UnitScope = { system: { base: 'mm', units: { mm: 1 } }, scale: 4 };

const box = (x: number, y: number, width: number, height: number, rotation = 0): RectPose => ({ x, y, width, height, rotation });
/** The sub-assembly is turned 20°; its children are placed in its frame. */
const ASSEMBLY = asNodeId('assembly');
const NODES = [
  { id: ASSEMBLY, kind: 'group' as const, layer: 'default' as const, parent: null, units: MM, pose: box(210, 70, 200, 180, Math.PI / 9), data: { border: { paint: solid('#8aa0c0'), width: 1 } } },
  { id: asNodeId('inside'), kind: 'mark' as const, layer: 'default' as const, parent: ASSEMBLY, pose: box(40, 40, 48, 32), data: { fill: { paint: solid('#7fb069') } } },
  { id: asNodeId('outside'), kind: 'mark' as const, layer: 'default' as const, parent: null, pose: box(60, 120, 60, 40), data: { fill: { paint: solid('#e0a458') } } },
];

export function ScopedGridDemo() {
  const scene = useScene<Data, 'default'>({
    systemLayers: [{ id: 'default' }], initial: NODES, composition: RIGID_POSE_COMPOSITION,
  });
  const grid = useMemo(() => createGridPreset({
    spacing: 20,
    accentEvery: 5,
    // Every 2 mm inside a millimeter container, in place of every 20.
    scopes: { root: ROOT, spacing: () => 2 },
    regions: () => sceneGridRegions(scene, { root: ROOT }),
  }), [scene]);

  return (
    <DemoStage width={480} height={320}>
      <SceneCanvas
        className="ckd-canvas"
        features={[select, move, view, grid]}
        scene={scene}
      />
    </DemoStage>
  );
}
