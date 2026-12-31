import { useState } from 'react';
import { HOME_VIEW, SceneCanvas, useScene } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import * as corePresets from '@weasel-js/core/presets';
import { solid, type Fill, type Stroke } from '@weasel-js/paint';
import num from '@weasel-js/theme/numeric.module.css';
import { Button } from '@weasel-js/ui/components/Button';
import { DemoStage } from './DemoStage';
import { fixedText } from './fixedText';

interface Rect { id: string; x: number; y: number; width: number; height: number; fill: Fill; stroke?: Stroke }

const EDGE = solid('#d4c4a8');

const RECTS: Rect[] = [
  // A `{ px }` width stays the same on screen at every zoom; a plain number is world units.
  { id: 'screen-pin', x: 130, y: 110, width: 120, height: 90, fill: { paint: solid('#7fb069') }, stroke: { paint: EDGE, width: { px: 2 } } },
  { id: 'world-pin', x: 290, y: 110, width: 120, height: 90, fill: { paint: solid('#a48bd4') }, stroke: { paint: EDGE, width: 2 } },
  // Out of sight at first, so panning finds something.
  { id: 'far-a', x: -180, y: -120, width: 80, height: 60, fill: { paint: solid('#d4a574') } },
  { id: 'far-b', x: 560, y: 360, width: 80, height: 60, fill: { paint: solid('#f0e0a8') } },
];

export function PanZoomDemo() {
  const scene = useScene({ items: RECTS });
  const [view, setView] = useState<View>(HOME_VIEW);

  return (
    <div className="ckd-demo">
      <div className="ckd-toolbar">
        <Button onClick={() => setView(HOME_VIEW)}>Reset view</Button>
        <span className={`ckd-readout ${num.numeric}`}>
          x {fixedText(view.x)}, y {fixedText(view.y)}, scale {view.scale.x.toFixed(2)}
        </span>
      </div>
      <DemoStage width={400} height={300}>
        <SceneCanvas
          features={[corePresets.view]}
          className="ckd-canvas"
          scene={scene}
          defaultActiveTool="hand"
          view={view}
          onViewChange={setView}
        />
      </DemoStage>
    </div>
  );
}
