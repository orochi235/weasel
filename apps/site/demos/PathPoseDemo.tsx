import { asNodeId, IDENTITY_POSE_COMPOSITION, SceneCanvas, useScene } from '@weasel-js/core';
import { move, pick, transform } from '@weasel-js/editing/presets';
import { polygonFromPoints, type Path } from '@weasel-js/geom';
import { createGridPreset } from '@weasel-js/guides';
import { solid, type Fill, type Stroke } from '@weasel-js/paint';
import { DemoStage } from './DemoStage';

const GRID = createGridPreset({ spacing: 20 });

const OUTLINE = polygonFromPoints([
  { x: 80, y: 200 },
  { x: 200, y: 60 },
  { x: 320, y: 200 },
  { x: 260, y: 240 },
  { x: 140, y: 240 },
]);

export function PathPoseDemo() {
  const scene = useScene<{ fill: Fill; stroke: Stroke }, 'default', Path>({
    composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'default' }],
    initial: [{
      id: asNodeId('outline'),
      kind: 'mark',
      layer: 'default',
      pose: OUTLINE,
      data: { fill: { paint: solid('#7fb069') }, stroke: { paint: solid('#1a130d'), width: 1.5 } },
    }],
  });

  return (
    <DemoStage width={400} height={300}>
      <SceneCanvas
        features={[pick, move, transform, GRID]}
        className="ckd-canvas"
        scene={scene}
        selection={{ initial: ['outline'] }}
      />
    </DemoStage>
  );
}
