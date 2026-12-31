import { useMemo } from 'react';
import {
  asNodeId, RIGID_POSE_COMPOSITION, SceneCanvas, useScene, type GroupBoxData, type RectPose,
} from '@weasel-js/core';
import { move, select, view } from '@weasel-js/editing/presets';
import { createGuidesLayer, createRulers, guideSnapSource, useGuides } from '@weasel-js/guides';
import { solid, type Fill } from '@weasel-js/paint';
import { METRIC_MM, type UnitScope } from '@weasel-js/quantity';
import { Rulers } from '@weasel-js/ui-canvas/components/Rulers';
import { DemoStage } from './DemoStage';

interface Data extends GroupBoxData { fill?: Fill }

/** The document is measured in points, 72 to the inch, and its rulers read inches alone: offered points, they would
 *  label any step a round number of points spans better. */
export const ROOT: UnitScope = { system: { base: 'pt', units: { in: 72 } } };
/** A millimeter part, drawn at half size. */
export const PART: UnitScope = { system: METRIC_MM, scale: 72 / 25.4, drawnAt: 0.5 };

const START = { x: -40, y: -40, scale: { x: 1, y: 1 } };

const box = (x: number, y: number, width: number, height: number): RectPose => ({ x, y, width, height, rotation: 0 });
const PART_ID = asNodeId('part');
const NODES = [
  { id: PART_ID, kind: 'group' as const, layer: 'default' as const, parent: null, units: PART, pose: { ...box(260, 90, 200, 160), transform: [0.5, 0, 0, 0.5] as const }, data: { border: { paint: solid('#8aa0c0'), width: 2 } } },
  { id: asNodeId('bolt'), kind: 'mark' as const, layer: 'default' as const, parent: PART_ID, pose: box(60, 60, 80, 40), data: { fill: { paint: solid('#7fb069') } } },
  { id: asNodeId('plate'), kind: 'mark' as const, layer: 'default' as const, parent: null, pose: box(70, 110, 120, 80), data: { fill: { paint: solid('#e0a458') } } },
];

export function RulersDemo() {
  const scene = useScene<Data, 'default'>({
    systemLayers: [{ id: 'default' }], initial: NODES, composition: RIGID_POSE_COMPOSITION,
  });
  const { addGuide, removeGuide, getGuides, subscribe } = useGuides();
  const { rulers, ambient, layers, snap } = useMemo(() => {
    const rulers = createRulers({ guides: { addGuide, removeGuide, getGuides }, root: ROOT });
    const guides = createGuidesLayer({ getGuides: () => rulers.settled(getGuides()), subscribe, extent: 'full' });
    return {
      rulers,
      ambient: [rulers.contribution],
      layers: { guides: { layer: guides, after: 'scene' } },
      snap: { sources: [guideSnapSource({ getGuides })] },
    };
  }, [addGuide, removeGuide, getGuides, subscribe]);

  return (
    <DemoStage width={520} height={340}>
      <SceneCanvas
        className="ckd-canvas"
        features={[select, move, view]}
        scene={scene}
        ambient={ambient}
        snap={snap}
        defaultView={START}
        layers={layers}
      />
      <Rulers rulers={rulers} />
    </DemoStage>
  );
}
