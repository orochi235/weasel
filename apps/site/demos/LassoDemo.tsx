import { useState } from 'react';
import { pathNode, SceneCanvas, useScene, WeaselProvider } from '@weasel-js/core';
import { pick } from '@weasel-js/editing/presets';
import { ellipsePath } from '@weasel-js/geom';
import { solid } from '@weasel-js/paint';
import { createToolOptionValues } from '@weasel-js/routing';
import { ActiveToolOptionsBar } from '@weasel-js/ui/components/ToolOptionsBar';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { DemoStage } from './DemoStage';

const PALETTE = ['#7fb069', '#d4a574', '#a48bd4', '#7ab8d4', '#d47a7a', '#e8c547', '#5fad9a'];

const PEBBLES = Array.from({ length: 40 }, (_, i) => {
  const row = Math.floor(i / 8);
  const outline = ellipsePath({
    x: 20 + (i % 8) * 55 + (row % 2) * 18, y: 20 + row * 55,
    width: 30 + ((i * 7) % 25), height: 28 + ((i * 11) % 22),
  });
  return pathNode(`pebble${i}`, outline, { fill: { paint: solid(PALETTE[i % PALETTE.length]) } });
});

export function LassoDemo() {
  const scene = useScene({ systemLayers: [{ id: 'default' }], initial: PEBBLES });
  const [values] = useState(createToolOptionValues);

  return (
    <WeaselProvider>
      <div className="ckd-demo">
        <ToolPalette orientation="horizontal" />
        <ActiveToolOptionsBar values={values} />
        <DemoStage width={480} height={320}>
          <SceneCanvas
            className="ckd-canvas"
            scene={scene}
            selection={{ mode: 'multiple' }}
            features={[pick]}
            defaultActiveTool="lasso"
            toolOptionValues={values}
          />
        </DemoStage>
      </div>
    </WeaselProvider>
  );
}
