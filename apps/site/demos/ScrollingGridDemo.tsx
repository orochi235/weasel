import { useState } from 'react';
import { SceneCanvas, asNodeId, createScene, RIGID_POSE_COMPOSITION } from '@weasel-js/core';
import type { GroupBoxData, RectPose } from '@weasel-js/core';
import { move, pick, view } from '@weasel-js/editing/presets';
import { tileGrid } from '@weasel-js/guides';
import { solid, type Fill } from '@weasel-js/paint';
import { DemoStage } from './DemoStage';

type Data = GroupBoxData & { fill?: Fill };

const GRID = asNodeId('grid');
const COLORS = ['#f5e3a3', '#e3a3f5', '#a3e3f5', '#a3f5c4', '#f5b8a3'];

function buildScene() {
  const scene = createScene<Data, 'default', RectPose>({
    systemLayers: [{ id: 'default' }],
    composition: RIGID_POSE_COMPOSITION,
    initial: [{
      id: GRID, kind: 'group', layer: 'default', clip: 'outline',
      pose: { x: 40, y: 30, width: 330, height: 200 },
      // The backing is the group's box, so it stays put while the tiles scroll.
      data: { background: { paint: solid('#fbf7ee') }, border: { paint: solid('#d4c4a8'), width: 1 } },
      // Tiles past the last cell take rows below it, which the clip hides until the wheel scrolls them in.
      layout: tileGrid<RectPose>({ cols: 3, rows: 2, gap: 10, overflow: 'scroll' }),
    }],
  });
  for (let i = 0; i < 14; i++) {
    scene.add({
      kind: 'mark', layer: 'default', parent: GRID,
      pose: { x: 0, y: 0, width: 90, height: 80 },
      data: { fill: { paint: solid(COLORS[i % COLORS.length]) } },
    });
  }
  return scene;
}

export function ScrollingGridDemo() {
  const [scene] = useState(buildScene);
  return (
    <DemoStage width={420} height={260}>
      <SceneCanvas className="ckd-canvas" features={[pick, move, view]} scene={scene} />
    </DemoStage>
  );
}
