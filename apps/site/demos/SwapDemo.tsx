import { asNodeId, SceneCanvas, useScene, WeaselProvider } from '@weasel-js/core';
import type { ActionTunings } from '@weasel-js/routing';
import * as groups from '@weasel-js/editing/groups';
import { move, pick, swap } from '@weasel-js/editing/presets';
import { solid, type Fill } from '@weasel-js/paint';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { DemoStage } from './DemoStage';

const SIZE = 90;
const TILES = ['#7fb069', '#d4a574', '#a48bd4', '#7ab8d4', '#d47a7a', '#e0c35c'].map((color, i) => ({
  id: asNodeId(`tile${i}`),
  kind: 'mark' as const,
  layer: 'default' as const,
  pose: { x: 40 + (i % 3) * (SIZE + 40), y: 30 + Math.floor(i / 3) * (SIZE + 30), width: SIZE, height: SIZE },
  data: { fill: { paint: solid(color) } },
}));

/** A drag held still over another tile for a second arms the swap. */
const TUNE: ActionTunings = { move: { params: { swapOnDrop: 'dwell' } } };

export function SwapDemo() {
  const scene = useScene<{ fill: Fill }, 'default'>({ systemLayers: [{ id: 'default' }], initial: TILES });
  return (
    <WeaselProvider>
      <div className="ckd-toolbar">
        <ActionBar group={groups.swap} />
      </div>
      <DemoStage width={460} height={260}>
        <SceneCanvas
          features={[pick, move, swap]}
          className="ckd-canvas"
          scene={scene}
          selection={{ mode: 'multiple' }}
          tune={TUNE}
        />
      </DemoStage>
    </WeaselProvider>
  );
}
