import { solid } from '@weasel-js/paint';
import { SceneCanvas, useScene } from '@weasel-js/core';
import { createGridPreset } from '@weasel-js/guides';
import type { Fill, RotatedPose } from '@weasel-js/core';
import { DemoStage } from './DemoStage';
import * as presets from '@weasel-js/editing/presets';

interface Rect extends RotatedPose {
  id: string;
  fill: Fill;
}

const W = 400, H = 300;
const GRID = createGridPreset({
  spacing: 20,
  style: { line: { paint: { kind: 'solid', color: '#3a3020' }, width: 1 } },
});

const INITIAL: Rect[] = [
  { id: 'a', x: 160, y: 100, width: 100, height: 60, rotation: Math.PI / 6, fill: { paint: solid('#7fb069') } },
];

const SELECTED = { mode: 'multiple', initial: ['a'] } as const;

export function ResizeSnapDemo() {
  const scene = useScene({ items: INITIAL });

  return (
    <DemoStage width={W} height={H}>
      <SceneCanvas
        features={[presets.select, presets.resize, GRID]}
        className="ckd-canvas"
        scene={scene}
        selection={SELECTED}
      />
    </DemoStage>
  );
}
