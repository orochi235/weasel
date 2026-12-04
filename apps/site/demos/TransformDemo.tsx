import { SceneCanvas } from '@weasel-js/core';
import { createGridPreset } from '@weasel-js/guides';
import type { UnitSystem } from '@weasel-js/core';
import sceneJson from './data/transform.scene.json';
import { DemoStage } from './DemoStage';
import * as presets from '@weasel-js/editing/presets';

const W = 400, H = 300;
// Demo unit system: base is the pixel, but the demo speaks in "tiles" worth 20px.
const UNITS: UnitSystem = { base: 'px', units: { px: 1, tile: 20 } };
const CELL = { value: 1, unit: 'tile' } as const;
const GRID = createGridPreset({ spacing: CELL, unitSystem: UNITS, accentEvery: 5 });

export function TransformDemo() {
  return (
    <DemoStage width={W} height={H}>
      <SceneCanvas
        className="ckd-canvas"
        scene={sceneJson}
        features={[presets.pick, presets.move, presets.transform, GRID]}
        selection={{ mode: 'multiple', initial: ['b'] }}
        layers={{ selectionOverlay: { rotationHandle: true } }}
      />
    </DemoStage>
  );
}
