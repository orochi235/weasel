import { SceneCanvas, useScene } from '@weasel-js/core';
import { resize, select } from '@weasel-js/editing/presets';
import { createGridPreset } from '@weasel-js/guides';
import { solid } from '@weasel-js/paint';
import { DemoStage } from './DemoStage';

const GRID = createGridPreset({ spacing: 20 });
const RECTS = [
  { id: 'a', x: 160, y: 100, width: 100, height: 60, rotation: Math.PI / 6, fill: { paint: solid('#7fb069') } },
];

export function ResizeSnapDemo() {
  const scene = useScene({ items: RECTS });

  return (
    <DemoStage width={400} height={300}>
      <SceneCanvas
        className="ckd-canvas"
        features={[select, resize, GRID]}
        scene={scene}
        selection={{ initial: ['a'] }}
      />
    </DemoStage>
  );
}
