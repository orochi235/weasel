import { SceneCanvas } from '@weasel-js/core';
import { move, pick, transform } from '@weasel-js/editing/presets';
import { createGridPreset } from '@weasel-js/guides';
import sceneJson from './data/transform.scene.json';
import { DemoStage } from './DemoStage';

const GRID = createGridPreset({ spacing: 20, accentEvery: 5 });

export function TransformDemo() {
  return (
    <DemoStage width={400} height={300}>
      <SceneCanvas
        className="ckd-canvas"
        scene={sceneJson}
        features={[pick, move, transform, GRID]}
        selection={{ mode: 'multiple', initial: ['b'] }}
        layers={{ selectionOverlay: { rotationHandle: true } }}
      />
    </DemoStage>
  );
}
